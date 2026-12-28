import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  createNativeSession,
  saveNativeSessionCheckpoint,
  restoreNativeSessionCheckpoint,
  type NativeDynamicArena,
  type NativeSessionOptions,
  type NativeSessionPlayer,
  type NativeStaticArena,
} from '../../src/core/native-session';
import { normalizeNativeMap, type NativeMapPhysics } from '../../src/core/native-map-state';
import { convertMapForRunner } from '../../src/render/canvas-runner';
import type { NativeSpawn } from '../../src/core/native-spawns';

const OUT_PATH = path.resolve(process.cwd(), 'validation/rust/session_traces.json');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

function convertSpawnsToWorld(spawns: ReturnType<typeof convertMapForRunner>['spawns'], ppm: number): NativeSpawn[] {
  return spawns.map((sp) => ({
    x: (sp.x + 365) / ppm,
    y: (sp.y + 250) / ppm,
    xv: sp.xv,
    yv: sp.yv,
    priority: sp.priority,
    ffa: sp.ffa,
    red: sp.red,
    blue: sp.blue,
    green: sp.green,
    yellow: sp.yellow,
  }));
}

function makeDynamicArenaFromMap(mapFile: string, overrides?: Partial<NativeDynamicArena['settings']>): NativeDynamicArena {
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), mapFile), 'utf8'));
  const conv = convertMapForRunner(raw, path.basename(mapFile));
  const physics: NativeMapPhysics = normalizeNativeMap(conv.source);
  return {
    ppm: physics.ppm,
    settings: {
      respawn: overrides?.respawn ?? false,
      noCollision: overrides?.noCollision ?? conv.noCollision,
      fly: overrides?.fly ?? conv.fly,
      quality: overrides?.quality ?? conv.quality,
    },
    spawns: convertSpawnsToWorld(conv.spawns, physics.ppm),
    physics,
    capZones: conv.authoredCapZones.map((cz) => ({
      ty: cz.ty,
      l: cz.l,
      i: cz.i,
      ...(cz.n !== undefined ? { n: cz.n } : {}),
    })),
  };
}

function makeBasicStaticArena(opts?: {
  respawn?: boolean;
  noCollision?: boolean;
  fly?: boolean;
  quality?: 1 | 2;
  floorWidth?: number;
  withLethal?: boolean;
  withCircleAndPoly?: boolean;
}): NativeStaticArena {
  const ppm = 15;
  const floorWidth = opts?.floorWidth ?? 24;
  const platforms: NativeStaticArena['platforms'][number][] = [
    {
      id: 0,
      bodyId: 0,
      shape: 'box',
      x: 365 / ppm,
      y: 300 / ppm,
      width: floorWidth,
      height: 2,
      angle: 0,
      color: 0x333333,
      friction: 0.5,
      restitution: 0.0,
      lethal: false,
    },
  ];
  if (opts?.withLethal) {
    platforms.push({
      id: 1,
      bodyId: 1,
      shape: 'box',
      x: 365 / ppm + 8,
      y: 300 / ppm - 1.5,
      width: 3,
      height: 3,
      angle: 0,
      color: 0xff0000,
      friction: 0.5,
      restitution: 0.0,
      lethal: true,
    });
  }
  if (opts?.withCircleAndPoly) {
    platforms.push({
      id: 2,
      bodyId: 2,
      shape: 'circle',
      x: 365 / ppm - 6,
      y: 300 / ppm - 2,
      radius: 1.5,
      angle: 0,
      color: 0x00ff00,
      friction: 0.4,
      restitution: 0.5,
      lethal: false,
    });
    platforms.push({
      id: 3,
      bodyId: 2,
      shape: 'polygon',
      x: 365 / ppm - 6,
      y: 300 / ppm - 2,
      angle: 0,
      vertices: [
        [-1, -1],
        [1, -1],
        [0, 1],
      ],
      color: 0x0000ff,
      friction: 0.4,
      restitution: 0.2,
      lethal: false,
      bodyX: 365 / ppm - 6,
      bodyY: 300 / ppm - 2,
      bodyAngle: 0,
      localX: 2,
      localY: -0.5,
      localAngle: 0.25,
    });
    // Adjust id 2 to carry matching explicit body transform for shared body 2.
    platforms[platforms.length - 2] = {
      ...platforms[platforms.length - 2]!,
      bodyX: 365 / ppm - 6,
      bodyY: 300 / ppm - 2,
      bodyAngle: 0,
      localX: 0,
      localY: 0,
      localAngle: 0,
    };
  }
  return {
    ppm,
    settings: {
      respawn: opts?.respawn ?? false,
      noCollision: opts?.noCollision ?? false,
      fly: opts?.fly ?? false,
      quality: opts?.quality ?? 2,
    },
    spawns: [
      { x: 365 / ppm - 4, y: 260 / ppm, xv: 0, yv: 0, priority: 5, ffa: true, red: true, blue: false, green: false, yellow: false },
      { x: 365 / ppm + 4, y: 260 / ppm, xv: 0, yv: 0, priority: 5, ffa: true, red: false, blue: true, green: false, yellow: false },
    ],
    platforms,
  };
}

function makeTimedCapZoneArena(): NativeDynamicArena {
  const ppm = 15;
  const cx = 365 / ppm;
  const cy = 250 / ppm;
  const physics: NativeMapPhysics = {
    ppm,
    shapes: [
      { type: 'bx', w: 30, h: 2, c: [0, 0], a: 0, sk: false },
      { type: 'bx', w: 4, h: 4, c: [0, 0], a: 0, sk: false },
    ],
    fixtures: [
      { sh: 0, n: 'floor', fr: 0.5, fp: false, re: 0.0, de: null, f: 0, d: false, np: false, ng: false, ig: false },
      { sh: 1, n: 'cap', fr: 0.0, fp: false, re: 0.0, de: null, f: 0, d: false, np: false, ng: false, ig: false },
    ],
    bodies: [
      {
        s: { type: 's', n: 'floor', fric: 0.5, fricp: false, re: 0.0, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true },
        p: [cx, cy + 4],
        a: 0,
        lv: [0, 0],
        av: 0,
        cf: { x: 0, y: 0, w: true, ct: 0 },
        fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
        fx: [0],
      },
      {
        s: { type: 's', n: 'cap', fric: 0, fricp: false, re: 0, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true },
        p: [cx - 5, cy + 1],
        a: 0,
        lv: [0, 0],
        av: 0,
        cf: { x: 0, y: 0, w: true, ct: 0 },
        fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
        fx: [1],
      },
    ],
    joints: [],
    bro: [0, 1],
    ss: [],
  };
  return {
    ppm,
    settings: { respawn: false, noCollision: false, fly: false, quality: 2 },
    spawns: [
      { x: cx - 5, y: cy + 1, xv: 0, yv: 0, priority: 5, ffa: true, red: true, blue: false, green: false, yellow: false },
      { x: cx + 6, y: cy + 1, xv: 0, yv: 0, priority: 5, ffa: true, red: false, blue: true, green: false, yellow: false },
    ],
    physics,
    capZones: [{ ty: 1, l: 0.1, i: 1, n: 'TimedCap' }],
  };
}

function makeInstantTeamGoalArena(): NativeDynamicArena {
  const ppm = 15;
  const cx = 365 / ppm;
  const cy = 250 / ppm;
  const physics: NativeMapPhysics = {
    ppm,
    shapes: [
      { type: 'bx', w: 30, h: 2, c: [0, 0], a: 0, sk: false },
      { type: 'bx', w: 6, h: 2, c: [0, 0], a: 0, sk: false },
      { type: 'ci', r: 1.5, c: [0, 0], a: 0, sk: false },
    ],
    fixtures: [
      { sh: 0, n: 'floor', fr: 0.5, fp: false, re: 0.0, de: null, f: 0, d: false, np: false, ng: false, ig: false },
      { sh: 1, n: 'goal', fr: 0.0, fp: false, re: 0.0, de: null, f: 0, d: false, np: false, ng: false, ig: false },
      { sh: 2, n: 'ball', fr: 0.1, fp: false, re: 0.5, de: 1, f: 0, d: false, np: false, ng: false, ig: false },
    ],
    bodies: [
      {
        s: { type: 's', n: 'floor', fric: 0.5, fricp: false, re: 0, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true },
        p: [cx, cy + 5],
        a: 0,
        lv: [0, 0],
        av: 0,
        cf: { x: 0, y: 0, w: true, ct: 0 },
        fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
        fx: [0],
      },
      {
        s: { type: 's', n: 'goal', fric: 0, fricp: false, re: 0, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true },
        p: [cx, cy + 1],
        a: 0,
        lv: [0, 0],
        av: 0,
        cf: { x: 0, y: 0, w: true, ct: 0 },
        fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
        fx: [1],
      },
      {
        s: { type: 'd', n: 'ball', fric: 0.1, fricp: false, re: 0.5, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true },
        p: [cx, cy - 3],
        a: 0,
        lv: [0, 5],
        av: 0,
        cf: { x: 0, y: 0, w: true, ct: 0 },
        fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
        fx: [2],
      },
    ],
    joints: [],
    bro: [0, 1, 2],
    ss: [],
  };
  return {
    ppm,
    settings: { respawn: false, noCollision: false, fly: false, quality: 2 },
    spawns: [
      { x: cx - 8, y: cy + 2, xv: 0, yv: 0, priority: 5, ffa: true, red: true, blue: false, green: false, yellow: false },
      { x: cx + 8, y: cy + 2, xv: 0, yv: 0, priority: 5, ffa: true, red: false, blue: true, green: false, yellow: false },
    ],
    physics,
    capZones: [{ ty: 2, l: 0, i: 1, n: 'RedGoal' }],
  };
}

function slimState(st: ReturnType<ReturnType<typeof createNativeSession>['getState']>) {
  return {
    tick: st.tick,
    roundTick: st.roundTick,
    seed: st.seed,
    ftu: st.ftu,
    fte: st.fte,
    rl: st.rl,
    rc: st.rc,
    lscr: st.lscr,
    winner: st.winner,
    draw: st.draw,
    scores: st.scores.map((s) => (s === undefined ? null : s)),
    discs: st.discs.map((d) => (d === undefined ? null : d)),
    bodies: st.physics?.bodies.map((b) => (b ? { p: b.p, a: b.a, lv: b.lv, av: b.av } : null)) ?? [],
    capZones: st.capZones ?? [],
    projectiles: (st.projectiles ?? []).map((p) => (p === undefined ? null : p)),
    discDeaths: st.discDeaths,
    phase: st.phase,
    matchComplete: st.matchComplete,
    roundResult: st.roundResult,
    lastRoundResult: st.lastRoundResult,
  };
}

interface ScenarioConfig {
  name: string;
  options: Omit<NativeSessionOptions, 'physicsFactory' | 'dynamicWorldFactory'>;
  maxTicks: number;
  inputAt: (tick: number, st: ReturnType<ReturnType<typeof createNativeSession>['getState']>) => Record<number, number>;
  checkpointTick?: number;
  stopWhen?: (tick: number, st: ReturnType<ReturnType<typeof createNativeSession>['getState']>) => boolean;
  extraPostMatchTicks?: number;
}

function runScenario(cfg: ScenarioConfig) {
  const session = createNativeSession(cfg.options);
  const initialState = slimState(session.getState());
  const steps: {
    tick: number;
    inputs: Record<number, number>;
    state: ReturnType<typeof slimState>;
    events: ReturnType<typeof session.getEvents>;
  }[] = [];

  let savedCp: unknown = null;
  let checkpointReplay: typeof steps = [];
  let postMatchLeft = cfg.extraPostMatchTicks ?? 0;

  for (let tick = 0; tick < cfg.maxTicks; tick++) {
    const cur = session.getState();
    const inputs = cfg.inputAt(tick, cur);
    const step = session.stepWithEvents(inputs);
    steps.push({
      tick,
      inputs,
      state: slimState(step.state),
      events: step.events,
    });
    if (cfg.checkpointTick !== undefined && tick === cfg.checkpointTick) {
      savedCp = saveNativeSessionCheckpoint(session);
    }
    if (cfg.stopWhen?.(tick, step.state)) {
      break;
    }
    if (step.state.matchComplete) {
      if (postMatchLeft <= 0) break;
      postMatchLeft--;
    }
  }

  if (savedCp !== null && cfg.checkpointTick !== undefined) {
    if (!restoreNativeSessionCheckpoint(session, savedCp)) {
      throw new Error(`checkpoint restore failed for ${cfg.name}`);
    }
    for (let k = 0; k < 10; k++) {
      const idx = cfg.checkpointTick + 1 + k;
      if (idx >= steps.length) break;
      const inputs = steps[idx]!.inputs;
      const step = session.stepWithEvents(inputs);
      checkpointReplay.push({
        tick: idx,
        inputs,
        state: slimState(step.state),
        events: step.events,
      });
    }
  }

  session.dispose();
  return {
    name: cfg.name,
    options: cfg.options,
    initialState,
    steps,
    checkpointTick: cfg.checkpointTick ?? null,
    checkpointReplay,
  };
}

const scenarios: ScenarioConfig[] = [
  {
    name: 'ffa_static_oob_rollover_complete',
    options: {
      arena: makeBasicStaticArena({ floorWidth: 16, withCircleAndPoly: true }),
      players: [
        { id: 0, team: 1, balance: 0 },
        { id: 1, team: 1, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 42,
      teamsEnabled: false,
      roundsToWin: 2,
      countdownTicks: 5,
      mode: 'b',
    },
    maxTicks: 600,
    checkpointTick: 12,
    extraPostMatchTicks: 2,
    inputAt: (_tick, st) => {
      if (st.ftu >= 0) return {};
      const out: Record<number, number> = {};
      // In round 0 player 1 drives off right; in round 1 player 0 drives off right (so player 1 wins 2-0? No, keep pushing player 0 off right in round 1 too!).
      if (st.rc === 0) {
        if (st.discs[0]?.alive) out[0] = 0;
        if (st.discs[1]?.alive) out[1] = 2;
      } else {
        if (st.discs[0]?.alive) out[0] = 2;
        if (st.discs[1]?.alive) out[1] = 0;
      }
      return out;
    },
  },
  {
    name: 'teams_static_fallback_and_scoring',
    options: {
      arena: makeBasicStaticArena({ floorWidth: 16 }),
      players: [
        { id: 0, team: 2, balance: 0 },
        { id: 1, team: 3, balance: 0 },
        { id: 2, team: 4, balance: 0 }, // green -> red fallback
        { id: 3, team: 5, balance: 0 }, // yellow -> blue fallback
        { id: 4, team: 0, spectator: true, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 99,
      teamsEnabled: true,
      roundsToWin: 1,
      countdownTicks: 5,
      mode: 'b',
    },
    maxTicks: 260,
    inputAt: (_tick, st) => {
      if (st.ftu >= 0) return {};
      const out: Record<number, number> = {};
      if (st.discs[0]?.alive) out[0] = 2; // red right off edge
      if (st.discs[2]?.alive) out[2] = 2; // green right off edge
      if (st.discs[1]?.alive) out[1] = 0;
      if (st.discs[3]?.alive) out[3] = 0;
      return out;
    },
  },
  {
    name: 'static_respawn_and_death_aging',
    options: {
      arena: makeBasicStaticArena({ floorWidth: 16, respawn: true, withLethal: true }),
      players: [
        { id: 0, team: 1, balance: 0 },
        { id: 2, team: 1, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 7,
      teamsEnabled: false,
      roundsToWin: 3,
      countdownTicks: 5,
      mode: 'b',
    },
    maxTicks: 170,
    checkpointTick: 60,
    inputAt: (tick, st) => {
      if (st.ftu >= 0) return {};
      return {
        0: 0,
        2: tick < 80 ? 2 : 0, // hit lethal box / OOB, respawn, then age death record past f=90
      };
    },
  },
  {
    name: 'dynamic_timed_cap_zone',
    options: {
      arena: makeTimedCapZoneArena(),
      players: [
        { id: 0, team: 1, balance: 0 },
        { id: 1, team: 1, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 123,
      teamsEnabled: false,
      roundsToWin: 1,
      countdownTicks: 5,
      mode: 'b',
    },
    maxTicks: 120,
    inputAt: () => ({ 0: 0, 1: 0 }),
  },
  {
    name: 'dynamic_instant_team_goal',
    options: {
      arena: makeInstantTeamGoalArena(),
      players: [
        { id: 0, team: 2, balance: 0 },
        { id: 1, team: 3, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 55,
      teamsEnabled: true,
      roundsToWin: 1,
      countdownTicks: 5,
      mode: 'b',
    },
    maxTicks: 120,
    inputAt: () => ({ 0: 0, 1: 0 }),
  },
  {
    name: 'dynamic_ard_draw_fire_and_kill',
    options: {
      arena: makeDynamicArenaFromMap('maps/bonk_Simple_1v1_123.json'),
      players: [
        { id: 0, team: 1, balance: 0 },
        { id: 1, team: 1, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 12,
      teamsEnabled: false,
      roundsToWin: 1,
      countdownTicks: 5,
      mode: 'ard',
    },
    maxTicks: 160,
    inputAt: (_tick, st) => {
      if (st.ftu >= 0) return {};
      const d0 = st.discs[0];
      const d1 = st.discs[1];
      if (!d0?.alive || !d1?.alive) return {};
      // Recharge from 500 -> 1000 takes 50 active ticks; da starts at 270.
      // Holding left/right while drawing shifts da by ±5 deg/tick (18 ticks -> 180 or 0 deg).
      const rt = st.roundTick;
      if (rt < 58) return { 0: 0, 1: 0 };
      const aimBit = d1.x > d0.x ? 2 : 1;
      if (rt < 85) return { 0: 32 | aimBit, 1: 0 };
      return { 0: 0, 1: 0 };
    },
  },
  {
    name: 'dynamic_ar_nonlethal_and_energy',
    options: {
      arena: makeDynamicArenaFromMap('maps/bonk_Simple_1v1_123.json'),
      players: [
        { id: 0, team: 1, balance: 0 },
        { id: 1, team: 1, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 19,
      teamsEnabled: false,
      roundsToWin: 3,
      countdownTicks: 5,
      mode: 'ar',
    },
    maxTicks: 80,
    inputAt: (_tick, st) => {
      if (st.ftu >= 0) return {};
      const rt = st.roundTick;
      if (rt >= 30 && rt < 45) return { 0: 32 | 2, 1: 0 };
      return { 0: 0, 1: 0 };
    },
  },
  {
    name: 'dynamic_sp_grapple_swing',
    options: {
      arena: makeDynamicArenaFromMap('maps/top100/bonk_Grapple_1v1_Simple_96787.json'),
      players: [
        { id: 0, team: 1, balance: 0 },
        { id: 1, team: 1, balance: 0 },
      ] as NativeSessionPlayer[],
      seed: 77,
      teamsEnabled: false,
      roundsToWin: 3,
      countdownTicks: 5,
      mode: 'sp',
    },
    maxTicks: 90,
    inputAt: (_tick, st) => {
      if (st.ftu >= 0) return {};
      const rt = st.roundTick;
      return {
        0: rt >= 2 && rt < 45 ? 32 | 2 : 1,
        1: rt >= 5 && rt < 30 ? 32 | 4 | 1 : 0,
      };
    },
  },
];

const results = scenarios.map(runScenario);
for (const r of results) {
  const last = r.steps[r.steps.length - 1]!.state;
  const totalDeaths = r.steps.reduce((acc, s) => acc + s.events.deaths.length, 0);
  const totalRespawns = r.steps.reduce((acc, s) => acc + s.events.respawns.length, 0);
  const totalCapContacts = r.steps.reduce((acc, s) => acc + s.events.capZoneContacts.length, 0);
  const totalGoals = r.steps.reduce((acc, s) => acc + s.events.capZoneTeamGoals.length, 0);
  const maxProj = r.steps.reduce((acc, s) => Math.max(acc, s.state.projectiles.filter(Boolean).length), 0);
  const rollovers = r.steps.filter((s) => s.events.newRound).length;
  console.log(
    `${r.name}: steps=${r.steps.length} rc=${last.rc} complete=${last.matchComplete} scores=${JSON.stringify(last.scores)} deaths=${totalDeaths} respawns=${totalRespawns} rollovers=${rollovers} capContacts=${totalCapContacts} goals=${totalGoals} maxProj=${maxProj} cpReplay=${r.checkpointReplay.length}`,
  );
}

fs.writeFileSync(OUT_PATH, JSON.stringify(results) + '\n', 'utf8');
const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
console.log(`wrote ${OUT_PATH} (${results.length} scenarios, ${kb} KB)`);
