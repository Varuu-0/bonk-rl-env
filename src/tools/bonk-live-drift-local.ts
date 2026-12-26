/**
 * Bonk.io In-Browser Drift Overlay (0ms local engine).
 *
 * Runs the bundled bonk-native-core physics engine inside the bonk.io page and
 * compares it against the real game on every physics tick. The native engine is
 * stepped with the same inputs the game just used, then disc, body, projectile,
 * ball and capture-zone state are compared. Mismatches are drawn on a canvas
 * overlay and summarised in a small HUD.
 *
 * Supported modes: Classic (b), Simple (bs), Grapple (sp), Arrow (ar),
 * Death Arrow (ard), VTOL (v) and Football (f).
 *
 * Contents
 *   SECTION 1  Types, contracts and constants
 *   SECTION 2  Local session creation and spawn-seed matching
 *   SECTION 3  Map and per-tick drift comparators
 *   SECTION 4  Entrypoint and runtime state
 *   SECTION 5  Bonk state and input extractors
 *   SECTION 6  Rollback fingerprinting and detection
 *   SECTION 7  Round lifecycle and per-tick step hook
 *   SECTION 8  alpha2s.js hook injection and standalone bootstrap
 *   SECTION 9  Canvas overlay renderer
 *   SECTION 10 Trace export, HUD mounting and public window API
 */

import { createNativeClassicWorld, type NativeClassicWorld } from '../core/native-classic-world';
import { createNativeFootballSession } from '../core/native-football-session';
import { nativeMapToArena } from '../core/native-map-session';
import { type NativeClassicMode } from '../core/native-mode-session';
import {
  createNativeSession,
  restoreNativeSessionCheckpoint,
  saveNativeSessionCheckpoint,
  type NativeSession,
  type NativeSessionOptions,
  type NativeSessionPlayer,
  type NativeSessionSnapshot,
  type NativeTeam,
} from '../core/native-session';
import { dealNativeSpawns } from '../core/native-spawns';

declare const unsafeWindow: (Window & Record<string, unknown>) | undefined;
declare const exportFunction:
  (<T extends Function>(fn: T, target: object, opts?: { defineAs?: string }) => T) | undefined;

// Compile-time types only. These describe the data read from the game and are
// erased from the built userscript.

interface DriftPlayer {
  id: number;
  team: number;
  name?: string;
}

interface DriftDisc {
  id: number;
  x: number;
  y: number;
  xv: number;
  yv: number;
  a: number;
  av: number;
  a1?: boolean;
  a2?: boolean;
  a1a?: number;
  team?: number;
  ds?: number;
  sx?: number;
  sy?: number;
  sxv?: number;
  syv?: number;
  swing?: { b: number; p: [number, number]; l: number } | null;
  alive?: boolean;
}

interface DriftBody {
  id: number;
  x: number;
  y: number;
  a: number;
  xv: number;
  yv: number;
  av: number;
}

interface DriftProjectile {
  id: number;
  did: number;
  x: number;
  y: number;
  xv: number;
  yv: number;
  a: number;
  av: number;
  fte: number;
  type: string;
  team: number;
}

interface DriftBall {
  x: number;
  y: number;
  xv: number;
  yv: number;
}

interface DriftCapZone {
  ty: number;
  p: number;
  l: number;
  i: number;
  o: number;
  ot: number;
  f: number;
}

interface ResetConfig {
  map: unknown;
  mode: string;
  ga: string;
  teamsEnabled: boolean;
  roundsToWin: number;
  seed: number;
  ftu: number;
  players: DriftPlayer[];
}

/*! ═════════════════════════════════════════════════════════════════════════════
 * SECTION 1: Types, contracts and constants
 *
 * The type block above this banner is erased from the bundle; the runtime
 * constants start here.
 * ═════════════════════════════════════════════════════════════════════════════ */
const VALID_MODES = new Set<NativeClassicMode>(['b', 'ar', 'ard', 'v', 'sp', 'bs']);
/** Key on the page window that marks this script as installed and exposes its API. */
const API_KEY = '__bonkLiveDriftLocal';

/*! ═════════════════════════════════════════════════════════════════════════════
 * SECTION 2: Local session creation and spawn-seed matching
 * Builds a native session that mirrors the live round, working out which spawn
 * seed the game used so players start from identical positions.
 * ═════════════════════════════════════════════════════════════════════════════ */
function toTeam(team: unknown): NativeTeam {
  if (team === 0 || team === 1 || team === 2 || team === 3 || team === 4 || team === 5) return team;
  return 1;
}

/** Map a raw countdown value onto one of the three countdowns the game uses. */
function toCountdownTicks(ftu: number): 5 | 60 | 90 {
  if (ftu === 5 || ftu === 60 || ftu === 90) return ftu;
  return 90;
}

let pooledDynamicWorld: NativeClassicWorld | null = null;

/** One Box2D world, created on first use and reused for every round. */
function getPooledDynamicWorld(): NativeClassicWorld {
  if (!pooledDynamicWorld) {
    const inner = createNativeClassicWorld();
    pooledDynamicWorld = { step: inner.step, dispose: () => {} };
  }
  return pooledDynamicWorld;
}

/**
 * Find the spawn seed the game used for this round. The game does not expose
 * it, so this deals spawns for the reported seed and then for seeds 0..100 until
 * the dealt positions line up with where the players actually are.
 */
function resolveMatchedSeed(
  arenaSpawns: Parameters<typeof dealNativeSpawns>[0]['spawns'],
  players: NativeSessionPlayer[],
  initialSeed: number,
  teamsEnabled: boolean,
  discs: (DriftDisc | null)[],
): number {
  const bonkCoords = discs.filter((d): d is DriftDisc => d !== null).map((d) => ({ id: d.id, x: d.x, y: d.y }));
  if (bonkCoords.length === 0) return initialSeed;

  const matchesSeed = (candSeed: number): number => {
    const plan = dealNativeSpawns({ spawns: arenaSpawns, players, seed: candSeed, teamsEnabled });
    let err = 0;
    for (const bc of bonkCoords) {
      const a = plan.assignments.find((entry) => entry.playerId === bc.id);
      if (!a) return Infinity;
      err = Math.max(err, Math.abs(bc.x - a.x), Math.abs(bc.y - a.y));
    }
    return err;
  };

  let bestSeed = initialSeed;
  let bestErr = matchesSeed(initialSeed);
  if (bestErr <= 1e-6) return bestSeed;

  for (let cand = 0; cand <= 100; cand++) {
    const err = matchesSeed(cand);
    if (err < bestErr) {
      bestErr = err;
      bestSeed = cand;
      if (bestErr <= 1e-9) break;
    }
  }
  return bestSeed;
}

/**
 * Create the native session for a round. Football uses its own session; every
 * other mode runs through the shared Classic session with the room's mode.
 */
function createLocalSession(
  cfg: ResetConfig,
  discs: (DriftDisc | null)[],
): { session: NativeSession; resolvedSeed: number } {
  const players: NativeSessionPlayer[] = (cfg.players.length > 0 ? cfg.players : [{ id: 0, team: 1 }]).map((p) => ({
    id: p.id,
    team: toTeam(p.team),
    ...(p.name ? { name: p.name } : {}),
  }));
  if (cfg.ga === 'f' || cfg.mode === 'f') {
    return {
      session: createNativeFootballSession({ players, seed: cfg.seed, roundsToWin: cfg.roundsToWin }),
      resolvedSeed: cfg.seed,
    };
  }
  const mode: NativeClassicMode = VALID_MODES.has(cfg.mode as NativeClassicMode)
    ? (cfg.mode as NativeClassicMode)
    : 'b';
  const teamsEnabled = cfg.teamsEnabled || players.some((p) => p.team > 1);
  const countdownTicks = toCountdownTicks(cfg.ftu);

  const arena = nativeMapToArena(cfg.map, mode);
  const resolvedSeed = resolveMatchedSeed(arena.spawns, players, cfg.seed, teamsEnabled, discs);
  const session = createNativeSession({
    arena,
    players,
    seed: resolvedSeed,
    teamsEnabled,
    roundsToWin: cfg.roundsToWin,
    countdownTicks,
    mode,
    dynamicWorldFactory: getPooledDynamicWorld,
  } as NativeSessionOptions);
  return { session, resolvedSeed };
}

/*! ═════════════════════════════════════════════════════════════════════════════
 * SECTION 3: Map and per-tick drift comparators
 * The two comparison functions that produce the drift numbers shown in the HUD.
 * ═════════════════════════════════════════════════════════════════════════════ */
/**
 * Compare the static map definition (shapes, fixtures, bodies, joints) against
 * the game's once per round. Returns the largest difference found.
 */
function compareMapPhysics(
  localPhys: NonNullable<NativeSessionSnapshot['physics']>,
  bonkPhysRaw: unknown,
): { maxError: number; summary: string; detail: string | null } {
  if (!bonkPhysRaw || typeof bonkPhysRaw !== 'object') {
    return { maxError: 0, summary: 'Map: no state.physics', detail: null };
  }
  const bp = bonkPhysRaw as Record<string, unknown>;
  let maxError = 0;
  let detail: string | null = null;

  const checkNum = (label: string, bv: unknown, lv: unknown) => {
    if (typeof bv !== 'number' || typeof lv !== 'number' || !Number.isFinite(bv) || !Number.isFinite(lv)) return;
    const err = Math.abs(bv - lv);
    if (err > maxError) {
      maxError = err;
      detail = `${label}: B=${bv.toFixed(4)} L=${lv.toFixed(4)}`;
    }
  };
  const checkEq = (label: string, bv: unknown, lv: unknown) => {
    if (bv !== lv && maxError < 1) {
      maxError = 1;
      detail = `${label}: B=${String(bv)} L=${String(lv)}`;
    }
  };

  checkNum('map.ppm', bp.ppm, localPhys.ppm);
  const bBro = Array.isArray(bp.bro) ? (bp.bro as number[]) : [];
  checkEq('map.bro.length', bBro.length, localPhys.bro.length);
  for (let i = 0; i < Math.min(bBro.length, localPhys.bro.length); i++) {
    checkEq(`map.bro[${i}]`, bBro[i], localPhys.bro[i]);
  }

  const bShapes = Array.isArray(bp.shapes) ? (bp.shapes as Record<string, unknown>[]) : [];
  checkEq('map.shapes.length', bShapes.length, localPhys.shapes.length);
  for (let i = 0; i < Math.min(bShapes.length, localPhys.shapes.length); i++) {
    const bs = bShapes[i];
    const ls = localPhys.shapes[i];
    if (!bs || !ls) continue;
    checkEq(`shape[${i}].type`, bs.type, ls.type);
    const bc = Array.isArray(bs.c) ? (bs.c as number[]) : [];
    checkNum(`shape[${i}].c[0]`, bc[0], ls.c[0]);
    checkNum(`shape[${i}].c[1]`, bc[1], ls.c[1]);
    if (ls.type === 'bx') {
      checkNum(`shape[${i}].a`, bs.a, ls.a);
      checkNum(`shape[${i}].w`, bs.w, ls.w);
      checkNum(`shape[${i}].h`, bs.h, ls.h);
    } else if (ls.type === 'ci') {
      checkNum(`shape[${i}].r`, bs.r, ls.r);
    } else if (ls.type === 'po') {
      const bv = Array.isArray(bs.v) ? (bs.v as number[][]) : [];
      checkEq(`shape[${i}].v.length`, bv.length, ls.v.length);
      for (let k = 0; k < Math.min(bv.length, ls.v.length); k++) {
        checkNum(`shape[${i}].v[${k}][0]`, bv[k]?.[0], ls.v[k]?.[0]);
        checkNum(`shape[${i}].v[${k}][1]`, bv[k]?.[1], ls.v[k]?.[1]);
      }
    }
  }

  const bFixtures = Array.isArray(bp.fixtures) ? (bp.fixtures as Record<string, unknown>[]) : [];
  checkEq('map.fixtures.length', bFixtures.length, localPhys.fixtures.length);
  for (let i = 0; i < Math.min(bFixtures.length, localPhys.fixtures.length); i++) {
    const bf = bFixtures[i];
    const lf = localPhys.fixtures[i];
    if (!bf || !lf) continue;
    checkEq(`fixture[${i}].sh`, bf.sh, lf.sh);
    checkEq(`fixture[${i}].d`, bf.d, lf.d);
    checkEq(`fixture[${i}].np`, bf.np, lf.np);
    checkNum(`fixture[${i}].fr`, bf.fr, lf.fr);
    checkNum(`fixture[${i}].re`, bf.re, lf.re);
    checkNum(`fixture[${i}].de`, bf.de, lf.de);
  }

  const bBodies = Array.isArray(bp.bodies) ? (bp.bodies as Record<string, unknown>[]) : [];
  checkEq('map.bodies.length', bBodies.length, localPhys.bodies.length);
  for (let i = 0; i < Math.min(bBodies.length, localPhys.bodies.length); i++) {
    const bb = bBodies[i];
    const lb = localPhys.bodies[i];
    if (!bb || !lb) continue;
    const bpVec = Array.isArray(bb.p) ? (bb.p as number[]) : [];
    const blv = Array.isArray(bb.lv) ? (bb.lv as number[]) : [];
    checkNum(`body[${i}].p[0]`, bpVec[0], lb.p[0]);
    checkNum(`body[${i}].p[1]`, bpVec[1], lb.p[1]);
    checkNum(`body[${i}].a`, bb.a, lb.a);
    checkNum(`body[${i}].lv[0]`, blv[0], lb.lv[0]);
    checkNum(`body[${i}].lv[1]`, blv[1], lb.lv[1]);
    checkNum(`body[${i}].av`, bb.av, lb.av);
    const bs = (bb.s && typeof bb.s === 'object' ? bb.s : null) as Record<string, unknown> | null;
    if (bs) {
      checkEq(`body[${i}].s.type`, bs.type, lb.s.type);
      checkNum(`body[${i}].s.fric`, bs.fric, lb.s.fric);
      checkNum(`body[${i}].s.re`, bs.re, lb.s.re);
      checkNum(`body[${i}].s.de`, bs.de, lb.s.de);
      checkEq(`body[${i}].s.f_c`, bs.f_c, lb.s.f_c);
    }
  }

  const bJoints = Array.isArray(bp.joints) ? (bp.joints as Record<string, unknown>[]) : [];
  checkEq('map.joints.length', bJoints.length, localPhys.joints.length);
  for (let i = 0; i < Math.min(bJoints.length, localPhys.joints.length); i++) {
    const bj = bJoints[i];
    const lj = localPhys.joints[i];
    if (!bj || !lj) continue;
    checkEq(`joint[${i}].type`, bj.type, lj.type);
    if (lj.type === 'g') {
      checkEq(`joint[${i}].ja`, bj.ja, lj.ja);
      checkEq(`joint[${i}].jb`, bj.jb, lj.jb);
      checkNum(`joint[${i}].r`, bj.r, lj.r);
    } else {
      checkEq(`joint[${i}].ba`, bj.ba, lj.ba);
      checkEq(`joint[${i}].bb`, bj.bb, lj.bb);
    }
  }

  return {
    maxError,
    summary:
      maxError <= 1e-9
        ? `Map OK (${localPhys.bodies.length}b/${localPhys.shapes.length}s/${localPhys.joints.length}j)`
        : `Map ERR: ${detail}`,
    detail,
  };
}

/**
 * Compare one tick: every disc, dynamic body, projectile, the football and the
 * capture zones. Returns the largest difference and the label of the worst field.
 */
function compareTick(
  local: NativeSessionSnapshot,
  bonk: {
    discs: (DriftDisc | null)[];
    bodies: DriftBody[];
    projectiles: (DriftProjectile | null)[];
    ball: DriftBall | null;
    capZones?: DriftCapZone[];
  },
): { maxError: number; diagnosis: string | null } {
  let maxError = 0;
  let diagnosis: string | null = null;

  const check = (label: string, bv: unknown, lv: unknown) => {
    if (typeof bv !== 'number' || typeof lv !== 'number' || !Number.isFinite(bv) || !Number.isFinite(lv)) return;
    const err = Math.abs(bv - lv);
    if (err > maxError) {
      maxError = err;
      diagnosis = `${label}: B=${bv.toFixed(4)} L=${lv.toFixed(4)}`;
    }
  };

  for (let i = 0; i < bonk.discs.length; i++) {
    const bd = bonk.discs[i];
    const ld = bd ? local.discs[bd.id] : undefined;
    if (!bd || !ld) continue;
    check(`P${bd.id}.x`, bd.x, ld.x);
    check(`P${bd.id}.y`, bd.y, ld.y);
    check(`P${bd.id}.xv`, bd.xv, ld.xv);
    check(`P${bd.id}.yv`, bd.yv, ld.yv);
    check(`P${bd.id}.a`, bd.a, ld.angle);
    check(`P${bd.id}.av`, bd.av, ld.angularVelocity);
    if (typeof bd.a1a === 'number') check(`P${bd.id}.a1a`, bd.a1a, ld.energy);
  }

  const localBodies = local.physics?.bodies ?? [];
  for (const bb of bonk.bodies) {
    const lb = localBodies[bb.id];
    if (!lb) continue;
    check(`B#${bb.id}.x`, bb.x, lb.p[0]);
    check(`B#${bb.id}.y`, bb.y, lb.p[1]);
    check(`B#${bb.id}.a`, bb.a, lb.a);
    check(`B#${bb.id}.xv`, bb.xv, lb.lv[0]);
    check(`B#${bb.id}.yv`, bb.yv, lb.lv[1]);
    check(`B#${bb.id}.av`, bb.av, lb.av);
  }

  const localProj = local.projectiles ?? [];
  for (let i = 0; i < bonk.projectiles.length; i++) {
    const bp = bonk.projectiles[i];
    const lp = localProj[i];
    if (!bp || !lp) continue;
    check(`Proj#${i}.x`, bp.x, lp.x);
    check(`Proj#${i}.y`, bp.y, lp.y);
    check(`Proj#${i}.xv`, bp.xv, lp.xv);
    check(`Proj#${i}.yv`, bp.yv, lp.yv);
    check(`Proj#${i}.a`, bp.a, lp.a);
    check(`Proj#${i}.av`, bp.av, lp.av);
  }

  const footballState = (local as NativeSessionSnapshot & { football?: { ball?: DriftBall } }).football;
  if (bonk.ball && footballState?.ball) {
    check('Ball.x', bonk.ball.x, footballState.ball.x);
    check('Ball.y', bonk.ball.y, footballState.ball.y);
    check('Ball.xv', bonk.ball.xv, footballState.ball.xv);
    check('Ball.yv', bonk.ball.yv, footballState.ball.yv);
  }

  const localZones = local.capZones ?? [];
  const bonkZones = bonk.capZones ?? [];
  for (let i = 0; i < Math.min(localZones.length, bonkZones.length); i++) {
    const bz = bonkZones[i];
    const lz = localZones[i];
    if (!bz || !lz) continue;
    check(`CapZone#${i}.p`, bz.p, lz.p);
    check(`CapZone#${i}.o`, bz.o, lz.o);
    check(`CapZone#${i}.ot`, bz.ot, lz.ot);
    check(`CapZone#${i}.f`, bz.f, lz.f);
  }

  return { maxError, diagnosis };
}

/*! ═════════════════════════════════════════════════════════════════════════════
 * SECTION 4: Entrypoint and runtime state
 * Installs once per page, then holds everything the script needs in `S`.
 * ═════════════════════════════════════════════════════════════════════════════ */
(function main() {
  const pageWin = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window) as Window & Record<string, unknown>;
  const pageDoc = pageWin.document || document;
  if (pageWin[API_KEY]) return;

  const S = {
    // ── UI and overlay toggles ──
    active: true,
    overlayEnabled: true,
    showStaticMap: false,

    // ── Round and rollback tracking ──
    roundActive: false,
    waitingForRoundStart: false,
    tick: 0,
    rc: null as number | null,
    lastFtu: null as number | null,
    lastStepFig: null as number | null,
    inRollbackReplay: false,
    pendingInputs: null as Record<number, number> | null,
    pendingFtu: null as number | null,
    pendingFromTick: 0,
    stateTickMap: typeof WeakMap === 'function' ? new WeakMap<object, number>() : null,
    committedStates: [] as { tick: number; ftu: number; fp: string }[],
    lastGs: null as Record<string, unknown> | null,
    lastMapObj: null as Record<string, unknown> | null,
    dynamicBodyIds: [] as number[],

    // ── Local engine and checkpoints ──
    session: null as NativeSession | null,
    resetCfg: null as ResetConfig | null,
    checkpoints: new Map<number, unknown>(),
    inputHistory: [] as Record<number, number>[],
    roundSeq: 0,

    // ── Latest frame and diagnostics ──
    localState: null as NativeSessionSnapshot | null,
    bonkFrame: null as {
      discs: (DriftDisc | null)[];
      bodies: DriftBody[];
      projectiles: (DriftProjectile | null)[];
      ball: DriftBall | null;
    } | null,
    ppm: 12,
    lastStepMaxError: 0,
    worstMaxError: 0,
    lastDiagnosis: '',
    mapStatus: 'Map: -',
    lastErrorMsg: '',
    recordedTrace: null as Record<string, unknown> | null,
    hookInstalled: false,
  };

  /*! ═════════════════════════════════════════════════════════════════════════════
   * SECTION 5: Bonk state and input extractors
   * Read players, discs, bodies, projectiles, the ball and capture zones out of
   * the game's raw state object. Inputs are packed into a 6-bit mask:
   * 1 = left, 2 = right, 4 = up, 8 = down, 16 = heavy/action, 32 = special/grapple
   * ═════════════════════════════════════════════════════════════════════════════ */
  function hasInputShape(entry: unknown): boolean {
    return (
      Boolean(entry) &&
      typeof entry === 'object' &&
      ('left' in (entry as object) ||
        'right' in (entry as object) ||
        'up' in (entry as object) ||
        'down' in (entry as object) ||
        'action' in (entry as object) ||
        'action2' in (entry as object) ||
        'heavy' in (entry as object) ||
        'special' in (entry as object))
    );
  }

  function findInputMap(state: Record<string, unknown>, arg1: unknown, arg2: unknown): Record<string, unknown> | null {
    for (const cand of [arg1, state.inputState, arg2]) {
      if (!cand || typeof cand !== 'object') continue;
      for (const val of Object.values(cand as Record<string, unknown>)) {
        if (hasInputShape(val)) return cand as Record<string, unknown>;
      }
    }
    return null;
  }

  function packPlayerInput(inp: Record<string, unknown> | null, disc: Record<string, unknown> | null): number {
    let mask = 0;
    if (inp && typeof inp === 'object') {
      if (inp.left) mask |= 1;
      if (inp.right) mask |= 2;
      if (inp.up) mask |= 4;
      if (inp.down) mask |= 8;
      if (inp.action || inp.heavy) mask |= 16;
      if (inp.action2 || inp.grapple || inp.special) mask |= 32;
    } else if (disc) {
      if (disc.a1 === true) mask |= 16;
      if (disc.a2 === true) mask |= 32;
    }
    return mask;
  }

  function extractInputs(state: Record<string, unknown>, arg1: unknown, arg2: unknown): Record<number, number> {
    const out: Record<number, number> = {};
    const src = findInputMap(state, arg1, arg2);
    const discs = (state.discs as unknown[]) || [];
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i] as Record<string, unknown> | null;
      if (!d) continue;
      const entry =
        (src && (src[i] as Record<string, unknown> | null)) || (d.inputState as Record<string, unknown> | null) || null;
      out[i] = packPlayerInput(entry, d);
    }
    return out;
  }

  function extractDiscs(state: Record<string, unknown>): (DriftDisc | null)[] {
    const discs = (state.discs as unknown[]) || [];
    return discs.map((raw, i) => {
      const d = raw as Record<string, unknown> | null;
      if (!d) return null;
      const sw = d.swing as { b?: number; p?: number[]; l?: number } | null;
      return {
        id: i,
        x: (d.x as number) ?? 0,
        y: (d.y as number) ?? 0,
        xv: (d.xv as number) ?? 0,
        yv: (d.yv as number) ?? 0,
        a: (d.a as number) ?? 0,
        av: (d.av as number) ?? 0,
        a1: d.a1 === true,
        a2: d.a2 === true,
        a1a: typeof d.a1a === 'number' ? d.a1a : undefined,
        team: d.team as number | undefined,
        ds: d.ds as number | undefined,
        sx: typeof d.sx === 'number' ? d.sx : undefined,
        sy: typeof d.sy === 'number' ? d.sy : undefined,
        sxv: typeof d.sxv === 'number' ? d.sxv : undefined,
        syv: typeof d.syv === 'number' ? d.syv : undefined,
        swing:
          sw && typeof sw.b === 'number' && Array.isArray(sw.p)
            ? { b: sw.b, p: [sw.p[0] ?? 0, sw.p[1] ?? 0], l: sw.l ?? 0 }
            : null,
        alive: true,
      };
    });
  }

  function extractPlayers(state: Record<string, unknown>): DriftPlayer[] {
    const out: DriftPlayer[] = [];
    const players = (state.players as unknown[]) || [];
    for (let i = 0; i < players.length; i++) {
      const p = players[i] as Record<string, unknown> | null;
      if (p) {
        out.push({
          id: i,
          team: typeof p.team === 'number' ? p.team : 1,
          name: (p.userName as string) || (p.name as string) || undefined,
        });
      }
    }
    if (out.length === 0 && Array.isArray(state.discs)) {
      for (let i = 0; i < state.discs.length; i++) {
        const d = state.discs[i] as Record<string, unknown> | null;
        if (d) out.push({ id: i, team: typeof d.team === 'number' ? d.team : 1 });
      }
    }
    return out;
  }

  function collectDynamicBodyIds(map: Record<string, unknown> | null, state: Record<string, unknown>): number[] {
    const ids = new Set<number>();
    const mapBodies = (map?.physics as { bodies?: unknown[] } | undefined)?.bodies ?? [];
    for (let i = 0; i < mapBodies.length; i++) {
      const b = mapBodies[i] as { s?: { type?: string } } | null;
      if (b?.s && (b.s.type === 'd' || b.s.type === 'k')) ids.add(i);
    }
    const stateBodies = (state.physics as { bodies?: unknown[] } | undefined)?.bodies ?? [];
    for (let i = 0; i < stateBodies.length; i++) {
      const b = stateBodies[i] as { type?: string; s?: { type?: string } } | null;
      if (b && (b.type === 'd' || b.type === 'k' || b.s?.type === 'd' || b.s?.type === 'k')) ids.add(i);
    }
    return Array.from(ids).sort((a, b) => a - b);
  }

  function extractBodies(state: Record<string, unknown>, bodyIds: number[]): DriftBody[] {
    const out: DriftBody[] = [];
    const bodies = (state.physics as { bodies?: unknown[] } | undefined)?.bodies;
    if (!Array.isArray(bodies) || bodyIds.length === 0) return out;
    for (const id of bodyIds) {
      const b = bodies[id] as { p?: number[]; a?: number; lv?: number[]; av?: number } | null;
      if (!b || !Array.isArray(b.p)) continue;
      out.push({
        id,
        x: b.p[0] ?? 0,
        y: b.p[1] ?? 0,
        a: b.a ?? 0,
        xv: Array.isArray(b.lv) ? (b.lv[0] ?? 0) : 0,
        yv: Array.isArray(b.lv) ? (b.lv[1] ?? 0) : 0,
        av: b.av ?? 0,
      });
    }
    return out;
  }

  function extractCapZones(state: Record<string, unknown>): DriftCapZone[] {
    const raw = Array.isArray(state.capZones) ? state.capZones : [];
    const out: DriftCapZone[] = [];
    for (let i = 0; i < raw.length; i++) {
      const z = raw[i] as Record<string, unknown> | null;
      if (!z) continue;
      out.push({
        ty: typeof z.ty === 'number' ? z.ty : 1,
        p: typeof z.p === 'number' ? z.p : 0,
        l: typeof z.l === 'number' ? z.l : 0,
        i: typeof z.i === 'number' ? z.i : 0,
        o: typeof z.o === 'number' ? z.o : -1,
        ot: typeof z.ot === 'number' ? z.ot : -1,
        f: typeof z.f === 'number' ? z.f : -1,
      });
    }
    return out;
  }

  function extractBall(state: Record<string, unknown>): DriftBall | null {
    const b = state.ball as { x?: number; y?: number; xv?: number; yv?: number } | null;
    if (b && typeof b.x === 'number') {
      return { x: b.x, y: b.y ?? 0, xv: b.xv ?? 0, yv: b.yv ?? 0 };
    }
    return null;
  }

  function extractProjectiles(state: Record<string, unknown>): (DriftProjectile | null)[] {
    const raw = Array.isArray(state.projectiles) ? state.projectiles : [];
    return raw.map((entry, i) => {
      const p = entry as Record<string, unknown> | null;
      if (!p || typeof p.x !== 'number') return null;
      return {
        id: i,
        did: typeof p.did === 'number' ? p.did : -1,
        x: p.x,
        y: (p.y as number) ?? 0,
        xv: (p.xv as number) ?? 0,
        yv: (p.yv as number) ?? 0,
        a: (p.a as number) ?? 0,
        av: (p.av as number) ?? 0,
        fte: typeof p.fte === 'number' ? p.fte : 0,
        type: (p.type as string) || 'arrow',
        team: typeof p.team === 'number' ? p.team : 1,
      };
    });
  }

  /*! ═════════════════════════════════════════════════════════════════════════════
   * SECTION 6: Rollback fingerprinting and detection
   * The game rewinds and re-simulates when late inputs arrive. Each game state
   * object gets a compact fingerprint so a repeated state can be recognised as
   * a rollback to an earlier tick.
   * ═════════════════════════════════════════════════════════════════════════════ */
  function stateFingerprint(state: Record<string, unknown>, bodyIds: number[]): string {
    const ftu = typeof state.ftu === 'number' ? state.ftu : -1;
    const fte = typeof state.fte === 'number' ? state.fte : -1;
    const rc = typeof state.rc === 'number' ? state.rc : 0;
    const parts = [String(ftu), String(fte), String(rc)];
    const discs = Array.isArray(state.discs) ? (state.discs as Record<string, unknown>[]) : [];
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i];
      if (!d) continue;
      parts.push(
        `${i}:${d.x ?? 0},${d.y ?? 0},${d.xv ?? 0},${d.yv ?? 0},${d.a ?? 0},${d.av ?? 0},${d.a1 ? 1 : 0},${d.a2 ? 1 : 0},${d.a1a ?? 0},${d.ds ?? 0},${d.da ?? 0}`,
      );
    }
    const bodies = (state.physics as { bodies?: unknown[] } | undefined)?.bodies;
    if (Array.isArray(bodies)) {
      for (let k = 0; k < Math.min(bodyIds.length, 4); k++) {
        const id = bodyIds[k];
        const b = bodies[id] as { p?: number[]; lv?: number[] } | null;
        if (!b || !Array.isArray(b.p)) continue;
        parts.push(`b${id}:${b.p[0] ?? 0},${b.p[1] ?? 0},${b.lv?.[0] ?? 0},${b.lv?.[1] ?? 0}`);
      }
    }
    const proj = Array.isArray(state.projectiles) ? state.projectiles : [];
    parts.push(`p${proj.length}`);
    return parts.join('|');
  }

  /** Work out which earlier tick the game has rolled back to, or null if it has not. */
  function findRollbackTick(
    state: Record<string, unknown>,
    curFig: number | null,
    curFtu: number,
    curFp: string,
  ): number | null {
    if (S.stateTickMap?.has(state)) return S.stateTickMap.get(state) ?? null;
    if (S.committedStates.length === 0 || S.pendingInputs === null) return null;
    const ftuRegressed = typeof S.pendingFtu === 'number' && S.pendingFtu >= 0 && curFtu > S.pendingFtu;
    const figRegressed = curFig !== null && S.lastStepFig !== null && curFig < S.lastStepFig;
    if (!ftuRegressed && !figRegressed) return null;
    const maxAllowedTick = S.inRollbackReplay ? S.pendingFromTick - 1 : S.pendingFromTick;
    if (maxAllowedTick < 0) return null;
    const minIdx = Math.max(0, S.committedStates.length - 300);
    for (let i = S.committedStates.length - 1; i >= minIdx; i--) {
      const entry = S.committedStates[i];
      if (entry.tick <= maxAllowedTick && entry.ftu === curFtu && entry.fp === curFp) return entry.tick;
    }
    if (ftuRegressed) {
      for (let i = S.committedStates.length - 1; i >= minIdx; i--) {
        const entry = S.committedStates[i];
        if (entry.tick <= maxAllowedTick && entry.ftu === curFtu) return entry.tick;
      }
    }
    return null;
  }

  /*! ═════════════════════════════════════════════════════════════════════════════
   * SECTION 7: Round lifecycle and per-tick step hook
   * Starts the local engine when a round begins, then runs it once for every
   * physics step the game takes.
   * ═════════════════════════════════════════════════════════════════════════════ */
  /** Create the local session for a new round and compare the opening state. */
  function startNewRound(state: Record<string, unknown>, gs: Record<string, unknown>): void {
    const map = (gs.map as Record<string, unknown> | null) || null;
    const ga = (gs.ga as string) || 'b';
    const mode = ga === 'f' ? 'f' : (gs.mo as string) || 'b';
    if (!map && ga !== 'f') {
      S.roundActive = false;
      S.lastErrorMsg = 'Waiting for map data';
      return;
    }

    if (S.session) {
      S.session.dispose();
      S.session = null;
    }

    S.lastMapObj = map;
    S.dynamicBodyIds = collectDynamicBodyIds(map, state);
    const players = extractPlayers(state);
    const discs = extractDiscs(state);
    const bodies = extractBodies(state, S.dynamicBodyIds);
    const projectiles = extractProjectiles(state);
    const ball = extractBall(state);

    const roundSeed = typeof state.seed === 'number' ? state.seed : typeof gs.seed === 'number' ? gs.seed : 0;
    const roundFtu = typeof state.ftu === 'number' ? state.ftu : 90;
    const teamsEnabled = Boolean(gs.tea) || players.some((p) => p.team > 1);

    let cfg: ResetConfig = {
      map,
      mode,
      ga,
      teamsEnabled,
      roundsToWin: typeof gs.wl === 'number' ? gs.wl : 3,
      seed: roundSeed,
      ftu: roundFtu,
      players,
    };

    try {
      const { session, resolvedSeed } = createLocalSession(cfg, discs);
      cfg = { ...cfg, seed: resolvedSeed };
      const initial = session.getState();
      const capZones = extractCapZones(state);
      const cmp = compareTick(initial, { discs, bodies, projectiles, ball, capZones });
      let mapErr = 0;
      if (initial.physics && state.physics) {
        const mapCmp = compareMapPhysics(initial.physics, state.physics);
        mapErr = mapCmp.maxError;
        S.mapStatus = mapCmp.summary;
        if (mapCmp.detail && cmp.maxError < mapCmp.maxError) {
          cmp.maxError = mapCmp.maxError;
          cmp.diagnosis = mapCmp.detail;
        }
      } else {
        S.mapStatus = ga === 'f' ? 'Map: Football pitch' : 'Map: Static arena';
      }

      S.roundSeq++;
      S.session = session;
      S.resetCfg = cfg;
      S.checkpoints = new Map();
      const cp0 = saveNativeSessionCheckpoint(session);
      if (cp0) S.checkpoints.set(0, cp0);
      S.inputHistory = [];
      S.localState = initial;
      S.bonkFrame = { discs, bodies, projectiles, ball };
      S.ppm = ga === 'f' ? 11 : (initial.physics?.ppm ?? 12);
      S.roundActive = true;
      S.waitingForRoundStart = false;
      S.tick = 0;
      S.lastStepMaxError = Math.max(cmp.maxError, mapErr);
      S.worstMaxError = Math.max(cmp.maxError, mapErr);
      S.lastDiagnosis = cmp.diagnosis || '';
      S.lastErrorMsg = '';
      S.pendingInputs = null;
      S.pendingFromTick = 0;
      S.inRollbackReplay = false;
      S.stateTickMap = typeof WeakMap === 'function' ? new WeakMap() : null;
      S.stateTickMap?.set(state, 0);
      S.committedStates = [{ tick: 0, ftu: roundFtu, fp: stateFingerprint(state, S.dynamicBodyIds) }];
      S.recordedTrace = {
        schema: 'bonk.rl.env.native-trace',
        version: 1,
        tps: 30,
        mode,
        ga,
        teamsEnabled,
        seed: cfg.seed,
        ftu: roundFtu,
        map,
        players,
        spawns: discs.filter(Boolean).map((d) => ({ id: d!.id, x: d!.sx ?? d!.x, y: d!.sy ?? d!.y })),
        ticks: [],
      };
    } catch (err) {
      S.roundActive = false;
      S.lastErrorMsg = err instanceof Error ? err.message : String(err);
    }
  }

  /**
   * Called by the game after every physics step with the new state and the inputs
   * that produced it. Handles rollbacks, round restarts, stepping the local
   * engine and recording the comparison for this tick.
   */
  function onStepHook(state: Record<string, unknown>, rawInputs: unknown, arg2OrGs: unknown, maybeGs?: unknown): void {
    try {
      if (!state || !Array.isArray(state.discs)) return;
      const arg2 = arguments.length >= 4 ? arg2OrGs : null;
      const gs = (arguments.length >= 4 ? maybeGs : arg2OrGs) as Record<string, unknown> | undefined;
      if (gs) S.lastGs = gs;

      const rc = typeof state.rc === 'number' ? state.rc : null;
      const ftu = typeof state.ftu === 'number' ? state.ftu : -1;
      const curFig = typeof pageWin.__bonkFig === 'number' ? (pageWin.__bonkFig as number) : null;
      const activeGs = gs || S.lastGs || {};
      const ga = (activeGs.ga as string) || 'b';
      const mapChanged = Boolean(activeGs.map && S.lastMapObj && activeGs.map !== S.lastMapObj);

      if (S.waitingForRoundStart) {
        const freshStart = mapChanged || (S.rc !== null && rc !== null && rc !== S.rc) || ftu >= 0;
        if (!freshStart) {
          S.rc = rc;
          S.lastFtu = ftu;
          S.lastStepFig = curFig;
          return;
        }
        S.waitingForRoundStart = false;
      }

      if (curFig !== null && S.lastStepFig !== null && curFig > S.lastStepFig) {
        S.inRollbackReplay = false;
      }

      let curFp: string | null = null;
      let rollbackTick: number | null = null;
      if (S.roundActive && !mapChanged && (S.rc === null || rc === null || rc === S.rc)) {
        curFp = stateFingerprint(state, S.dynamicBodyIds);
        rollbackTick = findRollbackTick(state, curFig, ftu, curFp);
      }

      if (rollbackTick !== null && S.session && S.resetCfg) {
        S.inRollbackReplay = true;
        S.tick = rollbackTick;
        while (S.committedStates.length > 0 && S.committedStates[S.committedStates.length - 1].tick > rollbackTick) {
          S.committedStates.pop();
        }
        const traceTicks = S.recordedTrace?.ticks as { t: number }[] | undefined;
        if (traceTicks) {
          while (traceTicks.length > 0 && traceTicks[traceTicks.length - 1].t > rollbackTick) {
            traceTicks.pop();
          }
        }
        for (const k of Array.from(S.checkpoints.keys())) {
          if (k > rollbackTick) S.checkpoints.delete(k);
        }
        S.inputHistory.length = Math.min(rollbackTick, S.inputHistory.length);

        const exactCp = S.checkpoints.get(rollbackTick);
        let st: NativeSessionSnapshot;
        if (exactCp && restoreNativeSessionCheckpoint(S.session, exactCp)) {
          st = S.session.getState();
        } else {
          let baseTick = 0;
          let baseCp: unknown = null;
          for (const [cpTick, cpVal] of S.checkpoints) {
            if (cpTick <= rollbackTick && cpTick >= baseTick) {
              baseTick = cpTick;
              baseCp = cpVal;
            }
          }
          if (baseCp && restoreNativeSessionCheckpoint(S.session, baseCp)) {
            st = S.session.getState();
          } else {
            S.session.dispose();
            const rebuilt = createLocalSession(S.resetCfg, []);
            S.session = rebuilt.session;
            baseTick = 0;
            st = S.session.getState();
          }
          for (let i = baseTick; i < S.inputHistory.length; i++) {
            st = S.session.step(S.inputHistory[i]);
            if ((i + 1) % 32 === 0 || i + 1 >= S.inputHistory.length - 32) {
              const cp = saveNativeSessionCheckpoint(S.session);
              if (cp) S.checkpoints.set(i + 1, cp);
            }
          }
        }
        S.localState = st;
        S.pendingInputs = extractInputs(state, rawInputs, arg2);
        S.pendingFtu = ftu;
        S.pendingFromTick = rollbackTick;
        S.rc = rc;
        S.lastFtu = ftu;
        S.lastStepFig = curFig;
        return;
      }

      const roundRestarted =
        !S.roundActive ||
        mapChanged ||
        (S.rc !== null && rc !== null && rc !== S.rc) ||
        (S.lastFtu !== null && S.lastFtu === -1 && ftu > 0);

      if (roundRestarted && ftu < 0 && ga !== 'f') {
        S.roundActive = false;
        S.waitingForRoundStart = true;
        S.lastMapObj = (activeGs.map as Record<string, unknown>) || null;
        S.rc = rc;
        S.lastFtu = ftu;
        S.pendingInputs = null;
        S.lastStepFig = curFig;
        return;
      }

      S.rc = rc;
      S.lastFtu = ftu;

      if (roundRestarted) {
        startNewRound(state, activeGs);
      } else if (S.pendingInputs !== null && S.session) {
        const discs = extractDiscs(state);
        const bodies = extractBodies(state, S.dynamicBodyIds);
        const projectiles = extractProjectiles(state);
        const ball = extractBall(state);
        const capZones = extractCapZones(state);
        const fp = curFp !== null ? curFp : stateFingerprint(state, S.dynamicBodyIds);

        S.tick++;
        const tickInputs = S.pendingInputs;
        S.inputHistory.push(tickInputs);
        const localState = S.session.step(tickInputs);
        const cp = saveNativeSessionCheckpoint(S.session);
        if (cp) {
          S.checkpoints.set(S.tick, cp);
          const staleTick = S.tick - 64;
          if (staleTick > 0 && staleTick % 32 !== 0) S.checkpoints.delete(staleTick);
        }
        S.localState = localState;
        S.bonkFrame = { discs, bodies, projectiles, ball };

        const cmp = compareTick(localState, { discs, bodies, projectiles, ball, capZones });
        S.lastStepMaxError = cmp.maxError;
        if (cmp.maxError > S.worstMaxError) S.worstMaxError = cmp.maxError;
        if (cmp.diagnosis) S.lastDiagnosis = `@t=${S.tick} ${cmp.diagnosis}`;

        S.stateTickMap?.set(state, S.tick);
        S.committedStates.push({ tick: S.tick, ftu, fp });
        if (S.committedStates.length > 600) S.committedStates.shift();

        if (S.recordedTrace) {
          (S.recordedTrace.ticks as unknown[]).push({
            t: S.tick,
            ftu,
            inputs: tickInputs,
            discs,
            bodies,
            projectiles,
          });
        }
      }

      S.pendingInputs = extractInputs(state, rawInputs, arg2);
      S.pendingFtu = ftu;
      S.pendingFromTick = S.tick;
      S.lastStepFig = curFig;
    } catch {
      /* never crash the game loop */
    }
  }

  if (typeof exportFunction === 'function') {
    exportFunction(onStepHook, pageWin, { defineAs: '__bonkLiveDriftLocalHook' });
  } else {
    pageWin.__bonkLiveDriftLocalHook = onStepHook;
  }

  /*! ═════════════════════════════════════════════════════════════════════════════
   * SECTION 8: alpha2s.js hook injection and standalone bootstrap
   * Rewrites the game's code as it loads so that each physics step also calls
   * onStepHook. Three anchors are patched: the frame counter (so the script can
   * see the game's tick number), the Classic step function and the Football step
   * function. A fallback intercepts the alpha2s.js <script> tag if no other
   * injector is installed.
   * ═════════════════════════════════════════════════════════════════════════════ */
  if (!Array.isArray(pageWin.bonkCodeInjectors)) pageWin.bonkCodeInjectors = [];
  const injectors = pageWin.bonkCodeInjectors as ((code: string) => string)[];

  /** Patch the game source so each physics step reports to this script. */
  function localDriftInjector(code: string): string {
    if (typeof code !== 'string' || code.includes('__bonkLiveDriftLocalHook')) return code;
    try {
      const fm = code.match(/\[[A-Za-z0-9$_]{3}\[[0-9]{1,3}\] \- 30\]/);
      if (fm) {
        const figVar = fm[0].split(' ')[0].slice(1);
        const first = code.indexOf(figVar + '++;');
        if (first !== -1) {
          code =
            code.slice(0, first) +
            figVar +
            '++;window.__bonkFig=' +
            figVar +
            ';' +
            code.slice(first + figVar.length + 3);
        }
      }
    } catch {
      // ignore fig injection failure
    }

    const hookSnippet =
      '{try{if(window.__bonkLiveDriftLocalHook)window.__bonkLiveDriftLocalHook(arguments[0],arguments[1],arguments[2],arguments[4]);}catch(e){}}';
    const sm = code.match(/[A-Za-z]\[[A-Za-z0-9$_]{3}(\[[0-9]{1,3}\]){2}\]={discs/);
    if (sm) {
      code = code.replace(sm[0], hookSnippet + sm[0]);
      S.hookInstalled = true;
    }
    const fmMatch = code.match(/=\[\];if\(\![A-Za-z0-9$_]\[[A-Za-z0-9$_]{3}\[[0-9]{1,3}\]\[[0-9]{1,3}\]\]\)\{/);
    if (fmMatch) {
      const parts = fmMatch[0].split(';');
      code = code.replace(fmMatch[0], parts[0] + ';' + hookSnippet + parts[1]);
      S.hookInstalled = true;
    }
    return code;
  }

  if (typeof exportFunction === 'function') {
    injectors.push(exportFunction(localDriftInjector, pageWin));
  } else {
    injectors.push(localDriftInjector);
  }

  /** Fetch alpha2s.js ourselves, run it through the injectors, then hand the patched code to the page. */
  function installStandaloneBootstrap(): void {
    const head = pageDoc.head as (HTMLHeadElement & { __bonkDriftLocalAppendHook?: boolean }) | null;
    if (!head || head.__bonkDriftLocalAppendHook) return;
    head.__bonkDriftLocalAppendHook = true;
    const origAppend = head.appendChild.bind(head);
    head.appendChild = function <T extends Node>(node: T): T {
      const script = node as unknown as HTMLScriptElement & { __bonkDriftLocalIntercepted?: boolean };
      if (
        !script ||
        script.tagName !== 'SCRIPT' ||
        typeof script.src !== 'string' ||
        !script.src.includes('alpha2s.js') ||
        script.__bonkDriftLocalIntercepted
      ) {
        return origAppend(node);
      }
      script.__bonkDriftLocalIntercepted = true;
      const url = script.src + '?';
      script.removeAttribute('src');
      void (async () => {
        try {
          const resp = await pageWin.fetch(url, { credentials: 'same-origin' });
          let code = await resp.text();
          for (const inj of (pageWin.bonkCodeInjectors as ((c: string) => string)[]) || []) {
            if (typeof inj === 'function') code = inj(code);
          }
          script.textContent = code;
          script.dispatchEvent(new Event('load'));
          origAppend(node);
        } catch {
          script.src = url;
          origAppend(node);
        }
      })();
      return node;
    };
  }

  if (pageDoc.head) installStandaloneBootstrap();
  else {
    new MutationObserver((_, obs) => {
      if (!pageDoc.head) return;
      obs.disconnect();
      installStandaloneBootstrap();
    }).observe(pageDoc, { childList: true, subtree: true });
  }

  /*! ═════════════════════════════════════════════════════════════════════════════
   * SECTION 9: Canvas overlay renderer
   * Draws the local engine's discs, bodies and projectiles over the game canvas,
   * highlighting anything that has drifted from the real game.
   * ═════════════════════════════════════════════════════════════════════════════ */
  // HUD elements and the overlay canvas.
  let hudEl: HTMLDivElement | null = null;
  let statusEl: HTMLElement | null = null;
  let mapEl: HTMLElement | null = null;
  let errEl: HTMLElement | null = null;
  let diagEl: HTMLElement | null = null;
  let overlayCanvas: HTMLCanvasElement | null = null;
  let overlayCtx: CanvasRenderingContext2D | null = null;
  let cachedTarget: HTMLCanvasElement | null = null;
  let cachedRect: { left: number; top: number; width: number; height: number } | null = null;
  let rectCheckedAt = 0;
  let lastDrawKey = '';

  /** Locate the game canvas and its on-screen rectangle, refreshing at most every 500ms. */
  function refreshGameCanvasAndRect(
    now: number,
    force: boolean,
  ): { left: number; top: number; width: number; height: number } | null {
    if (!cachedTarget || !cachedTarget.isConnected) {
      const canvases = pageDoc.querySelectorAll('canvas');
      let best: HTMLCanvasElement | null = null;
      let bestArea = 0;
      for (let i = 0; i < canvases.length; i++) {
        const c = canvases[i];
        if (!c || c === overlayCanvas) continue;
        const r = c.getBoundingClientRect();
        const area = r.width * r.height;
        if (area > bestArea && r.width >= 200 && r.height >= 150) {
          bestArea = area;
          best = c;
          cachedRect = { left: r.left, top: r.top, width: r.width, height: r.height };
          rectCheckedAt = now;
        }
      }
      cachedTarget = best;
      if (best && typeof ResizeObserver === 'function') {
        new ResizeObserver(() => {
          rectCheckedAt = 0;
        }).observe(best);
      }
    }
    if (!cachedTarget) return null;
    if (force || !cachedRect || now - rectCheckedAt >= 250) {
      const r = cachedTarget.getBoundingClientRect();
      cachedRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      rectCheckedAt = now;
    }
    return cachedRect;
  }

  /** One animation frame: update the HUD text and redraw the overlay if anything changed. */
  function renderLoop(now: number): void {
    if (hudEl) {
      if (statusEl) {
        const text = S.waitingForRoundStart
          ? 'WAITING FOR NEXT ROUND'
          : S.roundActive
            ? `LOCKED 0ms (t=${S.tick})`
            : S.lastErrorMsg
              ? `ERR: ${S.lastErrorMsg}`
              : 'WAITING FOR MATCH';
        if (statusEl.textContent !== text) {
          statusEl.textContent = text;
          statusEl.style.color = S.waitingForRoundStart
            ? '#fbbf24'
            : S.roundActive
              ? '#4ade80'
              : S.lastErrorMsg
                ? '#f87171'
                : '#94a3b8';
        }
      }
      if (errEl) {
        const text = `maxErr: ${S.worstMaxError.toExponential(2)}`;
        if (errEl.textContent !== text) {
          errEl.textContent = text;
          errEl.style.color = S.worstMaxError <= 1e-9 ? '#4ade80' : S.worstMaxError <= 1e-5 ? '#fbbf24' : '#f87171';
        }
      }
      if (diagEl && diagEl.textContent !== S.lastDiagnosis) {
        diagEl.textContent = S.lastDiagnosis;
        diagEl.style.display = S.lastDiagnosis ? 'block' : 'none';
      }
      if (mapEl && mapEl.textContent !== S.mapStatus) {
        mapEl.textContent = S.mapStatus;
        mapEl.style.color = S.mapStatus.startsWith('Map ERR') ? '#f87171' : '#38bdf8';
      }
    }

    if (overlayCanvas && overlayCtx) {
      if (!S.overlayEnabled || !S.roundActive || !S.localState) {
        if (overlayCanvas.style.display !== 'none') overlayCanvas.style.display = 'none';
        lastDrawKey = '';
      } else {
        const rect = refreshGameCanvasAndRect(now, lastDrawKey === '');
        if (!rect) {
          if (overlayCanvas.style.display !== 'none') overlayCanvas.style.display = 'none';
          lastDrawKey = '';
        } else {
          const drawKey = `${S.roundSeq}:${S.tick}:${S.showStaticMap ? 1 : 0}:${rect.left}:${rect.top}:${rect.width}:${rect.height}`;
          if (drawKey !== lastDrawKey) {
            lastDrawKey = drawKey;
            const dpr = pageWin.devicePixelRatio || 1;
            const pxW = Math.max(1, Math.round(rect.width * dpr));
            const pxH = Math.max(1, Math.round(rect.height * dpr));
            if (overlayCanvas.width !== pxW || overlayCanvas.height !== pxH) {
              overlayCanvas.width = pxW;
              overlayCanvas.height = pxH;
            }
            overlayCanvas.style.display = 'block';
            overlayCanvas.style.left = `${rect.left}px`;
            overlayCanvas.style.top = `${rect.top}px`;
            overlayCanvas.style.width = `${rect.width}px`;
            overlayCanvas.style.height = `${rect.height}px`;

            const ctx = overlayCtx;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, rect.width, rect.height);

            const scaleRatio = Math.min(rect.width / 730, rect.height / 500);
            const originX = (rect.width - 730 * scaleRatio) / 2;
            const originY = (rect.height - 500 * scaleRatio) / 2;
            const worldScale = S.ppm * scaleRatio;
            const toSx = (wx: number) => originX + wx * worldScale;
            const toSy = (wy: number) => originY + wy * worldScale;

            const st = S.localState;
            const bonk = S.bonkFrame;

            if (st.physics) {
              for (let id = 0; id < st.physics.bodies.length; id++) {
                const b = st.physics.bodies[id];
                if (!b) continue;
                const isDynamic = b.s.type === 'd' || b.s.type === 'k';
                if (!isDynamic && !S.showStaticMap) continue;
                const strokeColor = isDynamic ? '#f59e0b' : '#38bdf8';
                for (const fxId of b.fx) {
                  const fx = st.physics.fixtures[fxId];
                  const sh = fx ? st.physics.shapes[fx.sh] : undefined;
                  if (!sh) continue;
                  ctx.save();
                  ctx.translate(toSx(b.p[0]), toSy(b.p[1]));
                  ctx.rotate(b.a);
                  ctx.strokeStyle = fx?.d ? '#ef4444' : strokeColor;
                  ctx.lineWidth = isDynamic ? 2 : 1.4;
                  ctx.setLineDash([5, 3]);
                  if (sh.type === 'bx') {
                    ctx.translate(sh.c[0] * worldScale, sh.c[1] * worldScale);
                    ctx.rotate(sh.a);
                    ctx.strokeRect(
                      (-sh.w * worldScale) / 2,
                      (-sh.h * worldScale) / 2,
                      sh.w * worldScale,
                      sh.h * worldScale,
                    );
                  } else if (sh.type === 'ci') {
                    ctx.translate(sh.c[0] * worldScale, sh.c[1] * worldScale);
                    ctx.beginPath();
                    ctx.arc(0, 0, sh.r * worldScale, 0, Math.PI * 2);
                    ctx.stroke();
                  } else if (sh.type === 'po' && sh.v.length >= 3) {
                    ctx.beginPath();
                    ctx.moveTo(sh.v[0][0] * worldScale, sh.v[0][1] * worldScale);
                    for (let k = 1; k < sh.v.length; k++) {
                      ctx.lineTo(sh.v[k][0] * worldScale, sh.v[k][1] * worldScale);
                    }
                    ctx.closePath();
                    ctx.stroke();
                  }
                  ctx.restore();
                }
              }
            }

            for (let i = 0; i < st.discs.length; i++) {
              const ld = st.discs[i];
              if (!ld) continue;
              const sx = toSx(ld.x);
              const sy = toSy(ld.y);
              const r = (ld.radius || 1) * worldScale;
              ctx.save();
              ctx.translate(sx, sy);
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 2.4;
              ctx.setLineDash([5, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
              if (ld.heavy) {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 1.6;
                ctx.stroke();
              }
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(ld.angle) * r, Math.sin(ld.angle) * r);
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.fillStyle = '#fbbf24';
              ctx.font = 'bold 11px ui-monospace,monospace';
              ctx.fillText(`L:P${ld.id}`, r + 4, -r + 4);
              ctx.restore();

              const bd = bonk?.discs.find((d) => d && d.id === ld.id);
              if (bd && Math.hypot(ld.x - bd.x, ld.y - bd.y) > 1e-3) {
                ctx.save();
                ctx.strokeStyle = '#f43f5e';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(toSx(bd.x), toSy(bd.y));
                ctx.lineTo(sx, sy);
                ctx.stroke();
                ctx.restore();
              }
            }

            for (const lp of st.projectiles ?? []) {
              if (!lp) continue;
              ctx.save();
              ctx.translate(toSx(lp.x), toSy(lp.y));
              ctx.rotate(lp.a);
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(-9, 0);
              ctx.lineTo(9, 0);
              ctx.lineTo(4, -4);
              ctx.moveTo(9, 0);
              ctx.lineTo(4, 4);
              ctx.stroke();
              ctx.restore();
            }

            const ball = (st as NativeSessionSnapshot & { football?: { ball?: DriftBall } }).football?.ball;
            if (ball) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(toSx(ball.x), toSy(ball.y), 0.7 * worldScale, 0, Math.PI * 2);
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 2.4;
              ctx.setLineDash([4, 3]);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }
    }
    pageWin.requestAnimationFrame(renderLoop);
  }

  /*! ═════════════════════════════════════════════════════════════════════════════
   * SECTION 10: Trace export, HUD mounting and public window API
   * Saves the recorded round as JSON, builds the HUD, and exposes the script on
   * the page window for other tools.
   * ═════════════════════════════════════════════════════════════════════════════ */
  /** Download everything recorded for the current round as a JSON trace file. */
  function downloadTrace(): void {
    if (!S.recordedTrace) return;
    const blob = new Blob([JSON.stringify(S.recordedTrace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = pageDoc.createElement('a');
    a.href = url;
    a.download = 'bonk-live-drift-local-trace.json';
    (pageDoc.body || pageDoc.documentElement).appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }

  /** Create the HUD and overlay canvas, wire up their buttons, and start the render loop. */
  function mountUi(): void {
    if (hudEl || !pageDoc.body) return;
    if (pageWin === pageWin.top && pageDoc.getElementById('maingameframe')) return;

    overlayCanvas = pageDoc.createElement('canvas');
    overlayCanvas.id = '__bldl_overlay_canvas';
    overlayCanvas.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:999990;display:none;';
    pageDoc.body.appendChild(overlayCanvas);
    overlayCtx = overlayCanvas.getContext('2d');

    hudEl = pageDoc.createElement('div');
    hudEl.id = '__bldl_hud';
    hudEl.style.cssText =
      'position:fixed;top:8px;right:8px;z-index:999999;background:rgba(15,23,42,0.92);' +
      'color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px 10px;' +
      'font:11px/1.4 ui-monospace,Consolas,monospace;display:flex;flex-direction:column;gap:5px;min-width:220px;';
    hudEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;font-weight:700">' +
      '<span>Local Engine (0ms)</span><span id="__bldl_err">maxErr: 0</span></div>' +
      '<div id="__bldl_status" style="color:#94a3b8">WAITING FOR MATCH</div>' +
      '<div id="__bldl_map" style="color:#38bdf8;font-size:10px">Map: -</div>' +
      '<div id="__bldl_diag" style="display:none;color:#fbbf24;word-break:break-word"></div>' +
      '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
      '<button id="__bldl_overlay" style="cursor:pointer;background:#1e293b;color:#fbbf24;border:1px solid #475569;border-radius:4px;padding:2px 6px">Overlay: ON</button>' +
      '<button id="__bldl_mapbtn" style="cursor:pointer;background:#1e293b;color:#38bdf8;border:1px solid #475569;border-radius:4px;padding:2px 6px">Map: OFF</button>' +
      '<button id="__bldl_dl" style="cursor:pointer;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px 6px">Trace JSON</button>' +
      '</div>';
    pageDoc.body.appendChild(hudEl);

    statusEl = hudEl.querySelector('#__bldl_status') as HTMLElement | null;
    mapEl = hudEl.querySelector('#__bldl_map') as HTMLElement | null;
    errEl = hudEl.querySelector('#__bldl_err') as HTMLElement | null;
    diagEl = hudEl.querySelector('#__bldl_diag') as HTMLElement | null;
    const overlayBtn = hudEl.querySelector('#__bldl_overlay') as HTMLButtonElement;
    overlayBtn.addEventListener('click', () => {
      S.overlayEnabled = !S.overlayEnabled;
      lastDrawKey = '';
      overlayBtn.textContent = S.overlayEnabled ? 'Overlay: ON' : 'Overlay: OFF';
    });
    const mapBtn = hudEl.querySelector('#__bldl_mapbtn') as HTMLButtonElement;
    mapBtn.addEventListener('click', () => {
      S.showStaticMap = !S.showStaticMap;
      lastDrawKey = '';
      mapBtn.textContent = S.showStaticMap ? 'Map: ON' : 'Map: OFF';
    });
    pageWin.addEventListener('resize', () => {
      rectCheckedAt = 0;
    });
    hudEl.querySelector('#__bldl_dl')!.addEventListener('click', downloadTrace);
    pageWin.requestAnimationFrame(renderLoop);
  }

  if (pageDoc.body) mountUi();
  else pageDoc.addEventListener('DOMContentLoaded', mountUi, { once: true });

  pageWin[API_KEY] = { state: S, downloadTrace };
})();
