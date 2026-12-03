import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { createClassicPhysics, type ClassicPhysics } from '../core/classic-physics';
import { createNativeClassicWorld, type NativeClassicWorld } from '../core/native-classic-world';
import { createNativeFootballSession } from '../core/native-football-session';
import { nativeMapToArena, nativeMapToStaticArena } from '../core/native-map-session';
import { createNativeModeSession, type NativeClassicMode } from '../core/native-mode-session';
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
import { parseArgs, parsePositiveIntArg } from '../render/preview-shared';
import { LIVE_DRIFT_HTML } from './live-drift-ui';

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
  x: number;
  y: number;
  xv: number;
  yv: number;
  a: number;
  av: number;
}

interface DriftBall {
  x: number;
  y: number;
  xv: number;
  yv: number;
}

interface ResetPayload {
  map?: unknown;
  mode?: string;
  ga?: string;
  teamsEnabled?: boolean;
  roundsToWin?: number;
  seed?: number;
  ftu?: number;
  rc?: number;
  players?: DriftPlayer[];
  discs?: (DriftDisc | null)[];
  bodies?: DriftBody[];
  projectiles?: (DriftProjectile | null)[];
  ball?: DriftBall | null;
}

interface TickItem {
  tick: number;
  ftu?: number;
  fte?: number;
  rc?: number | null;
  inputs?: Record<string, number>;
  discs?: (DriftDisc | null)[];
  bodies?: DriftBody[];
  projectiles?: (DriftProjectile | null)[];
  ball?: DriftBall | null;
  rollbackToTick?: number;
}

interface DriftDiagnosis {
  tick: number;
  localTick: number;
  bonkFtu: number;
  localFtu: number;
  entityKind: 'disc' | 'body' | 'projectile' | 'ball';
  entityId: number | string;
  entityName: string;
  primaryField: string;
  bonkVal: number;
  localVal: number;
  suspectedCause: string;
  errorTrend: string;
  physicsFlags: string[];
  recentInputs: { tick: number; inputs: Record<number, number> }[];
}

interface ActiveRun {
  resetId: number;
  resetPayload: ResetPayload;
  session: NativeSession;
  mode: string;
  ga: string;
  mapName: string;
  seed: number;
  players: DriftPlayer[];
  physicsFlags: string[];
  inputHistory: Record<number, number>[];
  recordedTicks: {
    t: number;
    ftu: number;
    inputs: Record<number, number>;
    discs: (DriftDisc | null)[];
    bodies: DriftBody[];
    projectiles: (DriftProjectile | null)[];
  }[];
  localTick: number;
  worstMaxError: number;
  lastStepMaxError: number;
  prevStepMaxError: number;
  lastDiagnosis: DriftDiagnosis | null;
  lastMilestoneKey: string;
  lastMilestoneError: number;
  microOnsetTick: number | null;
  onsetTick: number | null;
  mapBodies: RenderMapBody[];
  ppm: number;
  checkpoints: Map<number, unknown>;
}

interface RenderShape {
  type: 'bx' | 'ci' | 'po';
  cx: number;
  cy: number;
  a: number;
  w?: number;
  h?: number;
  r?: number;
  v?: readonly (readonly [number, number])[];
  color?: number;
  np?: boolean;
  d?: boolean;
}

interface RenderMapBody {
  id: number;
  x: number;
  y: number;
  a: number;
  shapes: RenderShape[];
}

interface UiFrame {
  resetId: number;
  mapName: string;
  mode: string;
  ga: string;
  seed: number;
  ppm: number;
  tick: number;
  bonkFtu: number;
  localFtu: number;
  stepMaxError: number;
  worstMaxError: number;
  diagnosis: DriftDiagnosis | null;
  physicsFlags: string[];
  mapBodies: RenderMapBody[];
  bonk: {
    discs: (DriftDisc | null)[];
    bodies: DriftBody[];
    projectiles: (DriftProjectile | null)[];
    ball: DriftBall | null;
  };
  local: {
    discs: ({
      id: number;
      x: number;
      y: number;
      xv: number;
      yv: number;
      angle: number;
      radius: number;
      heavy: boolean;
      energy: number;
      swing?: { b: number; p: [number, number]; l: number };
    } | null)[];
    bodies: DriftBody[];
    projectiles: (DriftProjectile | null)[];
    ball: DriftBall | null;
  };
}

const MICRO_THRESHOLD = 1e-9;
const DRIFT_THRESHOLD = 1e-5;
const VALID_MODES = new Set<NativeClassicMode>(['b', 'ar', 'ard', 'v', 'sp', 'bs']);

function toTeam(team: unknown): NativeTeam {
  if (team === 0 || team === 1 || team === 2 || team === 3 || team === 4 || team === 5) return team;
  return 1;
}

function toPlayers(raw: DriftPlayer[] | undefined): NativeSessionPlayer[] {
  if (!Array.isArray(raw) || raw.length === 0) return [{ id: 0, team: 1 }];
  return raw.map((p) => ({
    id: Number(p.id),
    team: toTeam(p.team),
    ...(typeof p.name === 'string' ? { name: p.name } : {}),
  }));
}

function toInputs(raw: Record<string, number> | undefined): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const id = Number(k);
    if (Number.isInteger(id) && typeof v === 'number' && Number.isFinite(v)) {
      out[id] = v;
    }
  }
  return out;
}

function toCountdownTicks(ftu: number | undefined): 5 | 60 | 90 {
  if (ftu === 5 || ftu === 60 || ftu === 90) return ftu;
  return 90;
}

let pooledDynamicWorld: NativeClassicWorld | null = null;
let pooledClassicPhysics: ClassicPhysics | null = null;

function getPooledDynamicWorld(): NativeClassicWorld {
  if (!pooledDynamicWorld) {
    const inner = createNativeClassicWorld();
    pooledDynamicWorld = { step: inner.step, dispose: () => {} };
  }
  return pooledDynamicWorld;
}

function getPooledClassicPhysics(): ClassicPhysics {
  if (!pooledClassicPhysics) {
    const inner = createClassicPhysics();
    pooledClassicPhysics = {
      step: inner.step,
      stepWorld: inner.stepWorld,
      stepDetailed: inner.stepDetailed,
      dispose: () => {},
    };
  }
  return pooledClassicPhysics;
}

function resolveMatchedSeed(
  arenaSpawns: Parameters<typeof dealNativeSpawns>[0]['spawns'],
  players: NativeSessionPlayer[],
  initialSeed: number,
  teamsEnabled: boolean,
  discs: (DriftDisc | null)[] | undefined,
): number {
  const bonkCoords = (discs ?? []).filter((d): d is DriftDisc => d !== null).map((d) => ({ id: d.id, x: d.x, y: d.y }));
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

function createSessionFromReset(
  payload: ResetPayload,
  resolveSeed: boolean,
): { session: NativeSession; resolvedSeed: number } {
  const ga = payload.ga || 'b';
  const mode = payload.mode || 'b';
  const seed = typeof payload.seed === 'number' && Number.isFinite(payload.seed) ? payload.seed : 0;
  const players = toPlayers(payload.players);
  const roundsToWin =
    typeof payload.roundsToWin === 'number' && Number.isFinite(payload.roundsToWin) ? payload.roundsToWin : 3;

  if (ga === 'f' || mode === 'f') {
    return {
      session: createNativeFootballSession({ players, seed, roundsToWin }),
      resolvedSeed: seed,
    };
  }

  const teamsEnabled = Boolean(payload.teamsEnabled) || players.some((p) => p.team > 1);
  const classicMode: NativeClassicMode = VALID_MODES.has(mode as NativeClassicMode) ? (mode as NativeClassicMode) : 'b';
  const countdownTicks = toCountdownTicks(payload.ftu);

  if (classicMode === 'v') {
    const staticArena = nativeMapToStaticArena(payload.map);
    const resolvedSeed = resolveSeed
      ? resolveMatchedSeed(staticArena.spawns, players, seed, teamsEnabled, payload.discs)
      : seed;
    return {
      session: createNativeModeSession({
        arena: staticArena,
        players,
        seed: resolvedSeed,
        teamsEnabled,
        roundsToWin,
        countdownTicks,
        mode: classicMode,
        physicsFactory: getPooledClassicPhysics,
      }),
      resolvedSeed,
    };
  }

  const arena = nativeMapToArena(payload.map, classicMode);
  const resolvedSeed = resolveSeed
    ? resolveMatchedSeed(arena.spawns, players, seed, teamsEnabled, payload.discs)
    : seed;
  const session = createNativeSession({
    arena,
    players,
    seed: resolvedSeed,
    teamsEnabled,
    roundsToWin,
    countdownTicks,
    mode: classicMode,
    dynamicWorldFactory: getPooledDynamicWorld,
  } as NativeSessionOptions);
  return { session, resolvedSeed };
}

function collectPhysicsFlags(map: unknown): string[] {
  const flags: string[] = [];
  if (!map || typeof map !== 'object') return flags;
  const m = map as Record<string, unknown>;
  const phys = (m.physics && typeof m.physics === 'object' ? m.physics : null) as Record<string, unknown> | null;
  if (!phys) return flags;

  const bodies = Array.isArray(phys.bodies) ? phys.bodies : [];
  for (const rawBody of bodies) {
    if (!rawBody || typeof rawBody !== 'object') continue;
    const b = rawBody as Record<string, unknown>;
    const s = (b.s && typeof b.s === 'object' ? b.s : null) as Record<string, unknown> | null;
    if (s && typeof s.re === 'number' && s.re < 0 && !flags.includes(`neg-re(${s.re})`)) {
      flags.push(`neg-re(${s.re})`);
    }
    if (s && typeof s.fric === 'number' && s.fric < 0 && !flags.includes(`neg-fric(${s.fric})`)) {
      flags.push(`neg-fric(${s.fric})`);
    }
    const cf = (b.cf && typeof b.cf === 'object' ? b.cf : null) as Record<string, unknown> | null;
    if (cf && (cf.x || cf.y || cf.ct)) {
      const tag = `cf(${cf.x ?? 0},${cf.y ?? 0},ct=${cf.ct ?? 0})`;
      if (!flags.includes(tag)) flags.push(tag);
    }
    const fz = (b.fz && typeof b.fz === 'object' ? b.fz : null) as Record<string, unknown> | null;
    if (fz && fz.on && !flags.includes('fz')) flags.push('fz');
  }

  const joints = Array.isArray(phys.joints) ? phys.joints : [];
  const jointCounts = new Map<string, number>();
  for (const rawJoint of joints) {
    if (!rawJoint || typeof rawJoint !== 'object') continue;
    const t = String((rawJoint as Record<string, unknown>).type ?? '?');
    jointCounts.set(t, (jointCounts.get(t) ?? 0) + 1);
  }
  if (jointCounts.size > 0) {
    const summary = Array.from(jointCounts.entries())
      .map(([t, c]) => `${t}#${c}`)
      .join(',');
    flags.push(`joints(${summary})`);
  }

  const capZones = Array.isArray(m.capZones) ? m.capZones : [];
  if (capZones.length > 0) flags.push(`capZones(${capZones.length})`);
  return flags;
}

function getMapName(map: unknown): string {
  if (!map || typeof map !== 'object') return 'Football';
  const m = (map as Record<string, unknown>).m;
  if (m && typeof m === 'object' && typeof (m as Record<string, unknown>).n === 'string') {
    return (m as Record<string, unknown>).n as string;
  }
  return 'Custom';
}

interface MismatchCandidate {
  error: number;
  entityKind: DriftDiagnosis['entityKind'];
  entityId: number | string;
  entityName: string;
  primaryField: string;
  bonkVal: number;
  localVal: number;
}

function compareState(
  local: NativeSessionSnapshot,
  bonk: {
    ftu?: number;
    discs?: (DriftDisc | null)[];
    bodies?: DriftBody[];
    projectiles?: (DriftProjectile | null)[];
    ball?: DriftBall | null;
  },
  players: DriftPlayer[],
  map: unknown,
): { maxError: number; worst: MismatchCandidate | null } {
  let maxError = 0;
  let worst: MismatchCandidate | null = null;

  const check = (
    entityKind: DriftDiagnosis['entityKind'],
    entityId: number | string,
    entityName: string,
    primaryField: string,
    bonkVal: unknown,
    localVal: unknown,
  ) => {
    if (typeof bonkVal !== 'number' || typeof localVal !== 'number') return;
    if (!Number.isFinite(bonkVal) || !Number.isFinite(localVal)) return;
    const err = Math.abs(bonkVal - localVal);
    if (err > maxError) {
      maxError = err;
      worst = { entityKind, entityId, entityName, primaryField, bonkVal, localVal, error: err };
    }
  };

  const playerNames = new Map<number, string>();
  for (const p of players) {
    playerNames.set(p.id, p.name ? `P${p.id}(${p.name})` : `P${p.id}`);
  }

  const discs = bonk.discs ?? [];
  for (let i = 0; i < discs.length; i++) {
    const bd = discs[i];
    const ld = local.discs[bd?.id ?? i];
    if (!bd || !ld) continue;
    const name = playerNames.get(bd.id) ?? `P${bd.id}`;
    check('disc', bd.id, name, 'x', bd.x, ld.x);
    check('disc', bd.id, name, 'y', bd.y, ld.y);
    check('disc', bd.id, name, 'xv', bd.xv, ld.xv);
    check('disc', bd.id, name, 'yv', bd.yv, ld.yv);
    check('disc', bd.id, name, 'a', bd.a, ld.angle);
    check('disc', bd.id, name, 'av', bd.av, ld.angularVelocity);
    if (typeof bd.a1a === 'number') check('disc', bd.id, name, 'a1a', bd.a1a, ld.energy);
  }

  const mapBodies =
    map && typeof map === 'object' && (map as Record<string, unknown>).physics
      ? (((map as Record<string, unknown>).physics as Record<string, unknown>).bodies as unknown[])
      : [];
  const localBodies = local.physics?.bodies ?? [];
  for (const bb of bonk.bodies ?? []) {
    const lb = localBodies[bb.id];
    if (!lb) continue;
    const rawMeta = Array.isArray(mapBodies) ? (mapBodies[bb.id] as Record<string, unknown> | undefined) : undefined;
    const label =
      rawMeta?.s && typeof (rawMeta.s as Record<string, unknown>).n === 'string'
        ? ((rawMeta.s as Record<string, unknown>).n as string)
        : 'Unnamed';
    const name = `Body#${bb.id} (${label})`;
    check('body', bb.id, name, 'x', bb.x, lb.p[0]);
    check('body', bb.id, name, 'y', bb.y, lb.p[1]);
    check('body', bb.id, name, 'a', bb.a, lb.a);
    check('body', bb.id, name, 'xv', bb.xv, lb.lv[0]);
    check('body', bb.id, name, 'yv', bb.yv, lb.lv[1]);
    check('body', bb.id, name, 'av', bb.av, lb.av);
  }

  const localProj = local.projectiles ?? [];
  const bonkProj = bonk.projectiles ?? [];
  for (let i = 0; i < bonkProj.length; i++) {
    const bp = bonkProj[i];
    const lp = localProj[i];
    if (!bp || !lp) continue;
    const name = `Proj#${bp.id ?? i}`;
    check('projectile', bp.id ?? i, name, 'x', bp.x, lp.x);
    check('projectile', bp.id ?? i, name, 'y', bp.y, lp.y);
    check('projectile', bp.id ?? i, name, 'xv', bp.xv, lp.xv);
    check('projectile', bp.id ?? i, name, 'yv', bp.yv, lp.yv);
    check('projectile', bp.id ?? i, name, 'a', bp.a, lp.a);
    check('projectile', bp.id ?? i, name, 'av', bp.av, lp.av);
  }

  const footballState = (local as NativeSessionSnapshot & { football?: { ball?: DriftBall } }).football;
  if (bonk.ball && footballState?.ball) {
    check('ball', 'ball', 'Ball', 'x', bonk.ball.x, footballState.ball.x);
    check('ball', 'ball', 'Ball', 'y', bonk.ball.y, footballState.ball.y);
    check('ball', 'ball', 'Ball', 'xv', bonk.ball.xv, footballState.ball.xv);
    check('ball', 'ball', 'Ball', 'yv', bonk.ball.yv, footballState.ball.yv);
  }

  return { maxError, worst };
}

function classifyCause(worst: MismatchCandidate, bonkFtu: number, localFtu: number): string {
  if (bonkFtu !== localFtu) return 'ftu-countdown-desync';
  if (worst.entityKind === 'body') return 'dynamic-body-cf-joint-or-density';
  if (worst.entityKind === 'ball') return 'ball-physics-desync';
  if (worst.entityKind === 'projectile') return 'projectile-physics-desync';
  if (worst.primaryField === 'a1a') return 'heavy-or-ability-desync';
  return 'disc-kinematics-desync';
}

function classifyTrend(prevErr: number, curErr: number): string {
  if (prevErr <= MICRO_THRESHOLD && curErr > DRIFT_THRESHOLD) return 'sudden-spike';
  if (curErr > prevErr * 1.5 + 1e-6) return 'linear-accumulation';
  if (curErr > prevErr) return 'gradual-divergence';
  return 'steady';
}

function extractRenderMapBodies(state: NativeSessionSnapshot, ga: string): RenderMapBody[] {
  if (ga === 'f') return [];
  if (state.physics) {
    const out: RenderMapBody[] = [];
    const { bodies, fixtures, shapes } = state.physics;
    for (let id = 0; id < bodies.length; id++) {
      const b = bodies[id];
      if (!b) continue;
      const bodyShapes: RenderShape[] = [];
      for (const fxId of b.fx) {
        const fx = fixtures[fxId];
        if (!fx) continue;
        const sh = shapes[fx.sh];
        if (!sh) continue;
        if (sh.type === 'bx') {
          bodyShapes.push({
            type: 'bx',
            cx: sh.c[0],
            cy: sh.c[1],
            a: sh.a,
            w: sh.w,
            h: sh.h,
            color: fx.f,
            np: fx.np,
            d: fx.d,
          });
        } else if (sh.type === 'ci') {
          bodyShapes.push({
            type: 'ci',
            cx: sh.c[0],
            cy: sh.c[1],
            a: sh.a,
            r: sh.r,
            color: fx.f,
            np: fx.np,
            d: fx.d,
          });
        } else if (sh.type === 'po') {
          bodyShapes.push({
            type: 'po',
            cx: 0,
            cy: 0,
            a: 0,
            v: sh.v,
            color: fx.f,
            np: fx.np,
            d: fx.d,
          });
        }
      }
      out.push({ id, x: b.p[0], y: b.p[1], a: b.a, shapes: bodyShapes });
    }
    return out;
  }

  return state.platforms.map((p, idx) => ({
    id: p.bodyId ?? idx,
    x: p.bodyX ?? p.x,
    y: p.bodyY ?? p.y,
    a: p.bodyAngle ?? 0,
    shapes: [
      {
        type: p.shape === 'box' ? 'bx' : p.shape === 'circle' ? 'ci' : 'po',
        cx: p.localX ?? 0,
        cy: p.localY ?? 0,
        a: p.localAngle ?? p.angle,
        w: p.width,
        h: p.height,
        r: p.radius,
        v: p.vertices,
        color: p.color,
        d: p.lethal,
      },
    ],
  }));
}

function buildUiFrame(
  run: ActiveRun,
  localState: NativeSessionSnapshot,
  bonk: {
    tick: number;
    ftu: number;
    discs: (DriftDisc | null)[];
    bodies: DriftBody[];
    projectiles: (DriftProjectile | null)[];
    ball: DriftBall | null;
  },
): UiFrame {
  const localBodies: DriftBody[] = [];
  if (localState.physics) {
    for (let id = 0; id < localState.physics.bodies.length; id++) {
      const b = localState.physics.bodies[id];
      if (!b || (b.s.type !== 'd' && b.s.type !== 'k')) continue;
      localBodies.push({ id, x: b.p[0], y: b.p[1], a: b.a, xv: b.lv[0], yv: b.lv[1], av: b.av });
    }
  }
  const footballState = (localState as NativeSessionSnapshot & { football?: { ball?: DriftBall } }).football;
  return {
    resetId: run.resetId,
    mapName: run.mapName,
    mode: run.mode,
    ga: run.ga,
    seed: run.seed,
    ppm: run.ppm,
    tick: bonk.tick,
    bonkFtu: bonk.ftu,
    localFtu: localState.ftu,
    stepMaxError: run.lastStepMaxError,
    worstMaxError: run.worstMaxError,
    diagnosis: run.lastDiagnosis,
    physicsFlags: run.physicsFlags,
    mapBodies: run.mapBodies,
    bonk: {
      discs: bonk.discs,
      bodies: bonk.bodies,
      projectiles: bonk.projectiles,
      ball: bonk.ball,
    },
    local: {
      discs: localState.discs.map((d) =>
        d
          ? {
              id: d.id,
              x: d.x,
              y: d.y,
              xv: d.xv,
              yv: d.yv,
              angle: d.angle,
              radius: d.radius,
              heavy: d.heavy,
              energy: d.energy,
              swing: d.swing,
            }
          : null,
      ),
      bodies: localBodies,
      projectiles: (localState.projectiles ?? []).map((p, id) =>
        p ? { id, x: p.x, y: p.y, xv: p.xv, yv: p.yv, a: p.a, av: p.av } : null,
      ),
      ball: footballState?.ball ?? null,
    },
  };
}

function appendJsonl(filePath: string, record: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  void fs.promises.appendFile(filePath, JSON.stringify(record) + '\n', 'utf8').catch(() => {});
}

let lastReproWriteMs = 0;

function writeRepro(filePath: string, run: ActiveRun, force = false): void {
  const now = Date.now();
  if (!force && now - lastReproWriteMs < 2000) return;
  lastReproWriteMs = now;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const payload = {
    schema: 'bonk.rl.env.native-trace',
    version: 1,
    tps: 30,
    mode: run.mode,
    ga: run.ga,
    seed: run.seed,
    ftu: run.resetPayload.ftu ?? 90,
    map: run.resetPayload.map ?? null,
    players: run.players,
    ticks: run.recordedTicks.slice(),
  };
  void fs.promises.writeFile(filePath, JSON.stringify(payload), 'utf8').catch(() => {});
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const port = parsePositiveIntArg(args.port ?? process.env.PORT, 4321, 'port');
  const logDir = path.resolve(args['log-dir'] || 'logs/live-drift');
  const eventsPath = path.join(logDir, 'drift-events.jsonl');
  const reproPath = path.join(logDir, 'latest-repro.json');

  let nextResetId = 1;
  let activeRun: ActiveRun | null = null;
  let latestFrame: UiFrame | null = null;
  const sseClients = new Set<http.ServerResponse>();

  const broadcast = (payload: { frame?: UiFrame; event?: { kind: string; text: string } }) => {
    if (payload.frame) latestFrame = payload.frame;
    if (sseClients.size === 0) return;
    const msg = `data: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      client.write(msg);
    }
  };

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    const url = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(LIVE_DRIFT_HTML);
      return;
    }

    if (req.method === 'GET' && url === '/api/events') {
      res.socket?.setNoDelay(true);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      sseClients.add(res);
      if (latestFrame) {
        res.write(`data: ${JSON.stringify({ frame: latestFrame })}\n\n`);
      }
      req.on('close', () => sseClients.delete(res));
      return;
    }

    if (req.method === 'GET' && (url === '/api/summary' || url === '/health')) {
      sendJson(res, 200, {
        ok: true,
        active: Boolean(activeRun),
        resetId: activeRun?.resetId ?? 0,
        mapName: activeRun?.mapName ?? null,
        mode: activeRun?.mode ?? null,
        ga: activeRun?.ga ?? null,
        seed: activeRun?.seed ?? null,
        tick: activeRun?.localTick ?? 0,
        worstMaxError: activeRun?.worstMaxError ?? 0,
        lastStepMaxError: activeRun?.lastStepMaxError ?? 0,
        microOnsetTick: activeRun?.microOnsetTick ?? null,
        onsetTick: activeRun?.onsetTick ?? null,
        lastDiagnosis: activeRun?.lastDiagnosis ?? null,
      });
      return;
    }

    if (req.method === 'POST' && url === '/api/reset') {
      let payload: ResetPayload;
      try {
        payload = (await readJsonBody(req)) as ResetPayload;
      } catch (err) {
        sendJson(res, 400, { ok: false, error: `Invalid JSON: ${(err as Error).message}` });
        return;
      }

      if (activeRun) {
        activeRun.session.dispose();
        activeRun = null;
      }

      const resetId = nextResetId++;
      const mapName = getMapName(payload.map);
      const mode = payload.mode || 'b';
      const ga = payload.ga || 'b';

      try {
        const { session, resolvedSeed } = createSessionFromReset(payload, true);
        payload = { ...payload, seed: resolvedSeed };
        const players = toPlayers(payload.players).map((p) => ({
          id: p.id,
          team: p.team,
          ...(typeof p.name === 'string' ? { name: p.name } : {}),
        }));
        const initial = session.getState();
        const { maxError } = compareState(
          initial,
          {
            ftu: payload.ftu,
            discs: payload.discs,
            bodies: payload.bodies,
            projectiles: payload.projectiles,
            ball: payload.ball,
          },
          players,
          payload.map,
        );

        const ppm = ga === 'f' ? 11 : (initial.physics?.ppm ?? 12);
        const checkpoints = new Map<number, unknown>();
        const cp0 = saveNativeSessionCheckpoint(session);
        if (cp0) checkpoints.set(0, cp0);
        activeRun = {
          resetId,
          resetPayload: payload,
          session,
          mode,
          ga,
          mapName,
          seed: resolvedSeed,
          players,
          physicsFlags: collectPhysicsFlags(payload.map),
          inputHistory: [],
          recordedTicks: [],
          localTick: 0,
          worstMaxError: maxError,
          lastStepMaxError: maxError,
          prevStepMaxError: 0,
          lastDiagnosis: null,
          lastMilestoneKey: '',
          lastMilestoneError: 0,
          microOnsetTick: null,
          onsetTick: null,
          mapBodies: extractRenderMapBodies(initial, ga),
          ppm,
          checkpoints,
        };

        appendJsonl(eventsPath, {
          type: 'reset',
          resetId,
          timestamp: new Date().toISOString(),
          mapName,
          mode,
          ga,
          seed: activeRun.seed,
          ftu: payload.ftu ?? 90,
          players: players.length,
          dynamicBodies: Array.isArray(payload.bodies) ? payload.bodies.length : 0,
          initialMaxError: maxError,
        });
        writeRepro(reproPath, activeRun, true);
        broadcast({
          frame: buildUiFrame(activeRun, initial, {
            tick: 0,
            ftu: payload.ftu ?? 90,
            discs: payload.discs ?? [],
            bodies: payload.bodies ?? [],
            projectiles: payload.projectiles ?? [],
            ball: payload.ball ?? null,
          }),
          event: {
            kind: 'reset',
            text: `[reset #${resetId}] ${mapName} (${mode}/${ga}) initErr=${maxError.toExponential(2)}`,
          },
        });
        sendJson(res, 200, {
          ok: true,
          resetId,
          resolvedSeed: activeRun.seed,
          initialMaxError: maxError,
          local: buildUiFrame(activeRun, initial, {
            tick: 0,
            ftu: payload.ftu ?? 90,
            discs: payload.discs ?? [],
            bodies: payload.bodies ?? [],
            projectiles: payload.projectiles ?? [],
            ball: payload.ball ?? null,
          }).local,
          ppm,
        });
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        appendJsonl(eventsPath, {
          type: 'reset_error',
          resetId,
          timestamp: new Date().toISOString(),
          mapName,
          mode,
          ga,
          error,
        });
        sendJson(res, 400, { ok: false, error });
      }
      return;
    }

    if (req.method === 'POST' && url === '/api/ticks') {
      if (!activeRun) {
        sendJson(res, 400, { ok: false, error: 'Session not initialized' });
        return;
      }

      let body: { ticks?: TickItem[] };
      try {
        body = (await readJsonBody(req)) as { ticks?: TickItem[] };
      } catch (err) {
        sendJson(res, 400, { ok: false, error: `Invalid JSON: ${(err as Error).message}` });
        return;
      }

      const items = Array.isArray(body.ticks) ? body.ticks : [];
      const run = activeRun;
      const batchFrames: { state: NativeSessionSnapshot; item: TickItem; event?: { kind: string; text: string } }[] =
        [];

      for (const item of items) {
        if (typeof item.rollbackToTick === 'number' && item.rollbackToTick >= 0) {
          const target = Math.min(item.rollbackToTick, run.inputHistory.length);
          for (const k of Array.from(run.checkpoints.keys())) {
            if (k > target) run.checkpoints.delete(k);
          }
          run.inputHistory.length = target;
          run.recordedTicks.length = target;

          const exactCp = run.checkpoints.get(target);
          if (exactCp && restoreNativeSessionCheckpoint(run.session, exactCp)) {
            run.localTick = target;
          } else {
            let baseTick = 0;
            let baseCp: unknown = null;
            for (const [cpTick, cpVal] of run.checkpoints) {
              if (cpTick <= target && cpTick >= baseTick) {
                baseTick = cpTick;
                baseCp = cpVal;
              }
            }
            if (baseCp && restoreNativeSessionCheckpoint(run.session, baseCp)) {
              run.localTick = baseTick;
            } else {
              run.session.dispose();
              run.session = createSessionFromReset(run.resetPayload, false).session;
              run.localTick = 0;
            }
            for (let i = run.localTick; i < target; i++) {
              run.session.step(run.inputHistory[i]);
              run.localTick++;
              if (run.localTick % 32 === 0 || run.localTick >= target - 32) {
                const cp = saveNativeSessionCheckpoint(run.session);
                if (cp) run.checkpoints.set(run.localTick, cp);
              }
            }
          }
        }

        const stepInputs = toInputs(item.inputs);
        run.inputHistory.push(stepInputs);
        run.recordedTicks.push({
          t: item.tick,
          ftu: typeof item.ftu === 'number' ? item.ftu : -1,
          inputs: stepInputs,
          discs: item.discs ?? [],
          bodies: item.bodies ?? [],
          projectiles: item.projectiles ?? [],
        });

        const localState = run.session.step(stepInputs);
        run.localTick++;
        const cp = saveNativeSessionCheckpoint(run.session);
        if (cp) {
          run.checkpoints.set(run.localTick, cp);
          const staleTick = run.localTick - 64;
          if (staleTick > 0 && staleTick % 32 !== 0) run.checkpoints.delete(staleTick);
        }
        let itemEvent: { kind: string; text: string } | undefined;

        const { maxError, worst } = compareState(
          localState,
          { ftu: item.ftu, discs: item.discs, bodies: item.bodies, projectiles: item.projectiles, ball: item.ball },
          run.players,
          run.resetPayload.map,
        );

        run.prevStepMaxError = run.lastStepMaxError;
        run.lastStepMaxError = maxError;
        if (maxError > run.worstMaxError) run.worstMaxError = maxError;

        if (worst && maxError > MICRO_THRESHOLD) {
          const bonkFtu = typeof item.ftu === 'number' ? item.ftu : -1;
          const diagnosis: DriftDiagnosis = {
            tick: item.tick,
            localTick: run.localTick,
            bonkFtu,
            localFtu: localState.ftu,
            entityKind: worst.entityKind,
            entityId: worst.entityId,
            entityName: worst.entityName,
            primaryField: worst.primaryField,
            bonkVal: worst.bonkVal,
            localVal: worst.localVal,
            suspectedCause: classifyCause(worst, bonkFtu, localState.ftu),
            errorTrend: classifyTrend(run.prevStepMaxError, maxError),
            physicsFlags: run.physicsFlags,
            recentInputs: run.inputHistory
              .slice(-3)
              .map((inputs, idx) => ({ tick: run.localTick - Math.min(3, run.inputHistory.length) + idx + 1, inputs })),
          };
          run.lastDiagnosis = diagnosis;

          if (run.microOnsetTick === null) {
            run.microOnsetTick = item.tick;
            appendJsonl(eventsPath, {
              type: 'micro_drift_onset',
              resetId: run.resetId,
              timestamp: new Date().toISOString(),
              tick: item.tick,
              localTick: run.localTick,
              stepMaxError: maxError,
              diagnosis,
            });
            itemEvent = {
              kind: 'micro',
              text: `[micro t=${item.tick}] ${diagnosis.entityName}.${diagnosis.primaryField} err=${maxError.toExponential(2)}`,
            };
          }

          if (maxError > DRIFT_THRESHOLD && run.onsetTick === null) {
            run.onsetTick = item.tick;
            appendJsonl(eventsPath, {
              type: 'drift_onset',
              resetId: run.resetId,
              timestamp: new Date().toISOString(),
              tick: item.tick,
              localTick: run.localTick,
              stepMaxError: maxError,
              diagnosis,
            });
            writeRepro(reproPath, run);
            itemEvent = {
              kind: 'drift',
              text: `[drift_onset t=${item.tick}] ${diagnosis.entityName}.${diagnosis.primaryField} ${diagnosis.suspectedCause} err=${maxError.toExponential(2)}`,
            };
          } else {
            const key = `${diagnosis.entityKind}:${diagnosis.entityId}:${diagnosis.primaryField}:${diagnosis.suspectedCause}`;
            if (key !== run.lastMilestoneKey || maxError > run.lastMilestoneError * 2) {
              run.lastMilestoneKey = key;
              run.lastMilestoneError = maxError;
              appendJsonl(eventsPath, {
                type: 'drift_milestone',
                resetId: run.resetId,
                timestamp: new Date().toISOString(),
                tick: item.tick,
                localTick: run.localTick,
                stepMaxError: maxError,
                diagnosis,
              });
              writeRepro(reproPath, run);
              itemEvent = {
                kind: 'drift',
                text: `[milestone t=${item.tick}] ${diagnosis.entityName}.${diagnosis.primaryField} err=${maxError.toExponential(2)}`,
              };
            }
          }
        }
        batchFrames.push({ state: localState, item, ...(itemEvent ? { event: itemEvent } : {}) });
      }

      const emitSlice = batchFrames.length > 8 ? batchFrames.slice(-4) : batchFrames;
      for (const entry of emitSlice) {
        broadcast({
          frame: buildUiFrame(run, entry.state, {
            tick: entry.item.tick,
            ftu: typeof entry.item.ftu === 'number' ? entry.item.ftu : -1,
            discs: entry.item.discs ?? [],
            bodies: entry.item.bodies ?? [],
            projectiles: entry.item.projectiles ?? [],
            ball: entry.item.ball ?? null,
          }),
          ...(entry.event ? { event: entry.event } : {}),
        });
      }

      const lastEntry = batchFrames.length > 0 ? batchFrames[batchFrames.length - 1] : null;
      const localPayload = lastEntry
        ? buildUiFrame(run, lastEntry.state, {
            tick: lastEntry.item.tick,
            ftu: typeof lastEntry.item.ftu === 'number' ? lastEntry.item.ftu : -1,
            discs: lastEntry.item.discs ?? [],
            bodies: lastEntry.item.bodies ?? [],
            projectiles: lastEntry.item.projectiles ?? [],
            ball: lastEntry.item.ball ?? null,
          }).local
        : null;

      sendJson(res, 200, {
        ok: true,
        stepMaxError: run.lastStepMaxError,
        worstMaxError: run.worstMaxError,
        diagnosis: run.lastDiagnosis,
        ppm: run.ppm,
        local: localPayload,
      });
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Not found' });
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`Live drift server listening on http://127.0.0.1:${port}`);
    console.log(`Writing logs to ${logDir}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
