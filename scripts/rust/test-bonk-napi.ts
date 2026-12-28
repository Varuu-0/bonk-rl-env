import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  createRustSession,
  createRustVecEnv,
  NAPI_BODY_STRIDE,
  NAPI_DISC_STRIDE,
  NAPI_OBS_DIM,
} from '../../src/core/bonk-napi';
import { normalizeNativeMap } from '../../src/core/native-map-state';
import { createNativeSession, type NativeDynamicArena, type NativeSessionPlayer } from '../../src/core/native-session';
import { convertMapForRunner } from '../../src/render/canvas-runner';

function loadDynamicArena(mapFile: string, respawn = true): NativeDynamicArena {
  const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', mapFile), 'utf8'));
  const conv = convertMapForRunner(raw, path.basename(mapFile));
  const physics = normalizeNativeMap(conv.source);
  return {
    ppm: physics.ppm,
    settings: {
      respawn,
      noCollision: conv.noCollision,
      fly: conv.fly,
      quality: conv.quality,
    },
    spawns: conv.spawns.map((sp) => ({
      x: (sp.x + 365) / physics.ppm,
      y: (sp.y + 250) / physics.ppm,
      xv: sp.xv,
      yv: sp.yv,
      priority: sp.priority,
      ffa: sp.ffa,
      red: sp.red,
      blue: sp.blue,
      green: sp.green,
      yellow: sp.yellow,
    })),
    physics,
    capZones: conv.authoredCapZones.map((cz) => ({
      ty: cz.ty,
      l: cz.l,
      i: cz.i,
      ...(cz.n !== undefined ? { n: cz.n } : {}),
    })),
  };
}

function nextRand(state: { s: number }): number {
  let x = state.s | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.s = x >>> 0;
  return state.s;
}

function assertExact(label: string, got: number, expected: number): void {
  if (!Object.is(got, expected)) {
    throw new Error(`${label} mismatch: rust=${got} ts=${expected}`);
  }
}

function verifyParity(
  name: string,
  mapFile: string,
  mode: 'b' | 'bs' | 'sp' | 'ar' | 'ard' | 'v',
  teamsEnabled: boolean,
  steps: number,
  seed: number,
): void {
  const arena = loadDynamicArena(mapFile, true);
  const players: NativeSessionPlayer[] = teamsEnabled
    ? [
        { id: 0, team: 2, balance: 0 },
        { id: 1, team: 3, balance: 0 },
      ]
    : [
        { id: 0, team: 1, balance: 0 },
        { id: 1, team: 1, balance: 0 },
      ];
  const ts = createNativeSession({
    arena,
    players,
    seed,
    mode,
    teamsEnabled,
    roundsToWin: 999,
    countdownTicks: 5,
  });
  const rs = createRustSession({
    arena,
    players,
    seed,
    mode,
    teamsEnabled,
    roundsToWin: 999,
    countdownTicks: 5,
  });

  const rng = { s: (seed * 97 + 13) >>> 0 };
  const maxMask = mode === 'sp' || mode === 'ar' || mode === 'ard' ? 63 : 31;
  const actions = new Uint8Array(2);

  for (let t = 0; t < steps; t++) {
    const a0 = nextRand(rng) & maxMask;
    const a1 = nextRand(rng) & maxMask;
    actions[0] = a0;
    actions[1] = a1;

    const tsState = ts.step({ 0: a0, 1: a1 });
    const rsState = rs.stepCompact(actions);

    assertExact(`${name}:t${t}.tick`, rsState.tick, tsState.tick);
    assertExact(`${name}:t${t}.ftu`, rsState.ftu, tsState.ftu);
    assertExact(`${name}:t${t}.fte`, rsState.fte, tsState.fte);
    assertExact(`${name}:t${t}.rc`, rsState.rc, tsState.rc);

    const discCount = rsState.discs.length / NAPI_DISC_STRIDE;
    for (let i = 0; i < discCount; i++) {
      const base = i * NAPI_DISC_STRIDE;
      const id = rsState.discs[base];
      const td = tsState.discs[id];
      if (!td) throw new Error(`${name}:t${t} missing TS disc ${id}`);
      assertExact(`${name}:t${t}.d${id}.x`, rsState.discs[base + 1], td.x);
      assertExact(`${name}:t${t}.d${id}.y`, rsState.discs[base + 2], td.y);
      assertExact(`${name}:t${t}.d${id}.xv`, rsState.discs[base + 3], td.xv);
      assertExact(`${name}:t${t}.d${id}.yv`, rsState.discs[base + 4], td.yv);
      assertExact(`${name}:t${t}.d${id}.angle`, rsState.discs[base + 5], td.angle);
      assertExact(`${name}:t${t}.d${id}.av`, rsState.discs[base + 6], td.angularVelocity);
      assertExact(`${name}:t${t}.d${id}.energy`, rsState.discs[base + 8], td.energy);
      assertExact(`${name}:t${t}.d${id}.ds`, rsState.discs[base + 11], td.ds);
      assertExact(`${name}:t${t}.d${id}.da`, rsState.discs[base + 12], td.da);
      assertExact(`${name}:t${t}.d${id}.vt`, rsState.discs[base + 13], td.vt);
    }

    const bodyCount = rsState.bodies.length / NAPI_BODY_STRIDE;
    for (let i = 0; i < bodyCount; i++) {
      const base = i * NAPI_BODY_STRIDE;
      const bid = rsState.bodies[base];
      const tb = tsState.physics.bodies[bid];
      if (!tb) throw new Error(`${name}:t${t} missing TS body ${bid}`);
      assertExact(`${name}:t${t}.b${bid}.px`, rsState.bodies[base + 1], tb.p[0]);
      assertExact(`${name}:t${t}.b${bid}.py`, rsState.bodies[base + 2], tb.p[1]);
      assertExact(`${name}:t${t}.b${bid}.a`, rsState.bodies[base + 3], tb.a);
      assertExact(`${name}:t${t}.b${bid}.lvx`, rsState.bodies[base + 4], tb.lv[0]);
      assertExact(`${name}:t${t}.b${bid}.lvy`, rsState.bodies[base + 5], tb.lv[1]);
      assertExact(`${name}:t${t}.b${bid}.av`, rsState.bodies[base + 6], tb.av);
    }
  }
  ts.dispose();
  console.log(`[PASS] ${name}: ${steps} steps 0-bit exact (RustSession vs TS)`);
}

function verifyVecEnv(): void {
  const arena = loadDynamicArena('maps/bonk_Simple_1v1_123.json', true);
  const env = createRustVecEnv({
    numEnvs: 64,
    maxPlayers: 2,
    mode: 'b',
    teamsEnabled: false,
    roundsToWin: 3,
    countdownTicks: 5,
    autoReset: true,
    numThreads: 4,
  });
  const count = env.loadMaps([JSON.stringify(arena)]);
  if (count !== 1) throw new Error(`expected 1 loaded map, got ${count}`);
  env.reset();

  const actions = new Uint8Array(64 * 2);
  const steps = 500;
  const start = performance.now();
  let lastObsLen = 0;
  for (let t = 0; t < steps; t++) {
    actions.fill(t & 15);
    const out = env.step(actions);
    lastObsLen = out.obs.length;
  }
  const elapsedSec = (performance.now() - start) / 1000;
  const sps = (64 * steps) / elapsedSec;
  if (lastObsLen !== 64 * 2 * NAPI_OBS_DIM) throw new Error(`unexpected obs len ${lastObsLen}`);
  console.log(`[PASS] RustVecEnv step: 64 envs x ${steps} steps in ${elapsedSec.toFixed(3)}s (${Math.round(sps).toLocaleString()} SPS)`);

  let threw = false;
  try {
    env.step(new Uint8Array(1));
  } catch {
    threw = true;
  }
  if (!threw) throw new Error('expected invalid actions length error');
  console.log('[PASS] RustVecEnv validation error check');
}

let failed = 0;
for (const [name, mapFile, mode, teams, steps, seed] of [
  ['simple_b', 'maps/bonk_Simple_1v1_123.json', 'b', false, 500, 11],
  ['simple_ar', 'maps/bonk_Simple_1v1_123.json', 'ar', false, 500, 44],
  ['simple_v', 'maps/bonk_Simple_1v1_123.json', 'v', false, 500, 66],
  ['wdb_sp_teams', 'maps/bonk_WeiRd_DeAth_BalL__80622.json', 'sp', true, 500, 77],
] as const) {
  try {
    verifyParity(name, mapFile, mode, teams, steps, seed);
  } catch (err) {
    failed++;
    console.error(`[FAIL] ${(err as Error).message}`);
  }
}
verifyVecEnv();
if (failed > 0) process.exit(1);
