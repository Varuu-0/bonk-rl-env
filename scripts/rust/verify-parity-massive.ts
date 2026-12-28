/**
 * Parallel live lockstep 0-bit parity verifier (TypeScript vs bonk_napi Rust).
 *
 * Splits each of the 8 core scenarios (b, bs, sp, ar, ard, v, wdb_sp_teams, football_f)
 * into seeded chunks across Node worker_threads. Each player executes realistic
 * random key-press + hold combos (holding a chord for 1..24 ticks before changing).
 *
 * Usage:
 *   npx tsx scripts/rust/verify-parity-massive.ts [--steps-per-test=1000000] [--chunks=4]
 */
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  createRustFootballSession,
  createRustSession,
  NAPI_BODY_STRIDE,
  NAPI_DISC_STRIDE,
  NAPI_FOOTBALL_DISC_STRIDE,
  NAPI_PROJECTILE_STRIDE,
} from '../../src/core/bonk-napi';
import { createFootballPhysics, createFootballState, type FootballInput } from '../../src/core/football-physics';
import { normalizeNativeMap } from '../../src/core/native-map-state';
import {
  createNativeSession,
  type NativeDynamicArena,
  type NativeSessionPlayer,
} from '../../src/core/native-session';
import { convertMapForRunner } from '../../src/render/canvas-runner';

interface ScenarioDef {
  name: string;
  kind: 'classic' | 'football';
  mapFile?: string;
  mode?: 'b' | 'bs' | 'sp' | 'ar' | 'ard' | 'v';
  teamsEnabled?: boolean;
}

interface WorkerPayload {
  scenario: ScenarioDef;
  chunkIdx: number;
  seed: number;
  steps: number;
}

interface WorkerResult {
  name: string;
  chunkIdx: number;
  steps: number;
  elapsedMs: number;
  ok: boolean;
  error?: string;
}

const SCENARIOS: ScenarioDef[] = [
  { name: 'simple_b', kind: 'classic', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'b' },
  { name: 'simple_bs', kind: 'classic', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'bs' },
  {
    name: 'grapple_sp',
    kind: 'classic',
    mapFile: 'maps/top100/bonk_Grapple_1v1_Simple_96787.json',
    mode: 'sp',
  },
  { name: 'simple_ar', kind: 'classic', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'ar' },
  { name: 'simple_ard', kind: 'classic', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'ard' },
  { name: 'simple_v', kind: 'classic', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'v' },
  {
    name: 'wdb_sp_teams',
    kind: 'classic',
    mapFile: 'maps/bonk_WeiRd_DeAth_BalL__80622.json',
    mode: 'sp',
    teamsEnabled: true,
  },
  { name: 'football_f', kind: 'football' },
];

const _f64 = new Float64Array(2);
const _u32 = new Uint32Array(_f64.buffer);

function sameBits(a: number, b: number): boolean {
  if (a === b) return true;
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  return false;
}

function assertBits(label: string, got: number, exp: number): void {
  if (!sameBits(got, exp)) {
    _f64[0] = got;
    _f64[1] = exp;
    const gh = `${_u32[1].toString(16).padStart(8, '0')}${_u32[0].toString(16).padStart(8, '0')}`;
    const eh = `${_u32[3].toString(16).padStart(8, '0')}${_u32[2].toString(16).padStart(8, '0')}`;
    throw new Error(`${label}: got=${got} (0x${gh}) exp=${exp} (0x${eh}) diff=${Math.abs(got - exp)}`);
  }
}

class Rng {
  s: number;
  constructor(seed: number) {
    this.s = (seed >>> 0) || 0x12345678;
  }
  nextU32(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s;
  }
  nextRange(n: number): number {
    return this.nextU32() % n;
  }
}

/** Realistic key-press + hold combo generator per player. */
class HoldComboGen {
  private readonly rng: Rng;
  private readonly bits: number[];
  private readonly hold: number[];
  private readonly hasSecondary: boolean;

  constructor(seed: number, playerCount: number, hasSecondary: boolean) {
    this.rng = new Rng(seed);
    this.bits = new Array(playerCount).fill(0);
    this.hold = new Array(playerCount).fill(0);
    this.hasSecondary = hasSecondary;
  }

  sample(out: Uint8Array): void {
    for (let i = 0; i < this.bits.length; i++) {
      if (this.hold[i] <= 0) {
        const r = this.rng.nextU32();
        let b = 0;
        // Horizontal chord (left or right, rarely neither).
        const h = r & 7;
        if (h < 3) b |= 1; // left
        else if (h < 6) b |= 2; // right
        // Vertical chord (up or down).
        const v = (r >>> 3) & 7;
        if (v < 3) b |= 4; // up / jump
        else if (v === 3) b |= 8; // down
        // Heavy / action1.
        if (((r >>> 6) & 3) === 0) b |= 16;
        // Secondary / action2 (grapple / arrow draw / football brake).
        if (this.hasSecondary && ((r >>> 8) & 1) === 0) b |= 32;
        this.bits[i] = b;
        // Hold combo for 1..24 ticks.
        this.hold[i] = 1 + ((r >>> 12) % 24);
      }
      this.hold[i]--;
      out[i] = this.bits[i];
    }
  }
}

function loadArena(mapFile: string): NativeDynamicArena {
  const root = path.resolve(__dirname, '../..');
  const raw = JSON.parse(fs.readFileSync(path.join(root, mapFile), 'utf8'));
  const conv = convertMapForRunner(raw, path.basename(mapFile));
  const physics = normalizeNativeMap(conv.source);
  return {
    ppm: physics.ppm,
    settings: {
      respawn: true,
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

function bitsToFootballInput(b: number): FootballInput {
  return {
    left: (b & 1) !== 0,
    right: (b & 2) !== 0,
    up: (b & 4) !== 0,
    down: (b & 8) !== 0,
    action: (b & 16) !== 0,
    action2: (b & 32) !== 0,
  };
}

function runWorker(payload: WorkerPayload): WorkerResult {
  const t0 = performance.now();
  const { scenario, chunkIdx, seed, steps } = payload;
  try {
    if (scenario.kind === 'football') {
      const players: Array<{ id: number; team: 2 | 3 }> = [
        { id: 0, team: 2 },
        { id: 1, team: 3 },
      ];
      const tsPhys = createFootballPhysics();
      let tsState = createFootballState(players, seed);
      const rs = createRustFootballSession({ players, seed });
      const gen = new HoldComboGen(seed ^ 0x9e3779b9, 2, true);
      const actions = new Uint8Array(2);

      for (let t = 0; t < steps; t++) {
        gen.sample(actions);
        tsState = tsPhys.step(tsState, {
          0: bitsToFootballInput(actions[0]),
          1: bitsToFootballInput(actions[1]),
        });
        const rsStep = rs.stepCompact(actions);

        const tag = `${scenario.name}#${chunkIdx}:t${t}`;
        assertBits(`${tag}.ftu`, rsStep.ftu, tsState.ftu);
        assertBits(`${tag}.fte`, rsStep.fte, tsState.fte);
        assertBits(`${tag}.lscr`, rsStep.lscr, tsState.lscr);
        assertBits(`${tag}.scoreR`, rsStep.scoreRed, tsState.scores[2]);
        assertBits(`${tag}.scoreB`, rsStep.scoreBlue, tsState.scores[3]);
        assertBits(`${tag}.ball.x`, rsStep.ball[0], tsState.ball.x);
        assertBits(`${tag}.ball.y`, rsStep.ball[1], tsState.ball.y);
        assertBits(`${tag}.ball.xv`, rsStep.ball[2], tsState.ball.xv);
        assertBits(`${tag}.ball.yv`, rsStep.ball[3], tsState.ball.yv);

        const dc = rsStep.discs.length / NAPI_FOOTBALL_DISC_STRIDE;
        for (let i = 0; i < dc; i++) {
          const base = i * NAPI_FOOTBALL_DISC_STRIDE;
          const id = rsStep.discs[base];
          const td = tsState.discs[id];
          if (!td) throw new Error(`${tag} missing TS football disc ${id}`);
          assertBits(`${tag}.d${id}.x`, rsStep.discs[base + 1], td.x);
          assertBits(`${tag}.d${id}.y`, rsStep.discs[base + 2], td.y);
          assertBits(`${tag}.d${id}.xv`, rsStep.discs[base + 3], td.xv);
          assertBits(`${tag}.d${id}.yv`, rsStep.discs[base + 4], td.yv);
          assertBits(`${tag}.d${id}.kick`, rsStep.discs[base + 6], td.kickReady ? 1 : 0);
        }
      }
      tsPhys.dispose();
    } else {
      const mode = scenario.mode!;
      const teamsEnabled = scenario.teamsEnabled ?? false;
      const arena = loadArena(scenario.mapFile!);
      const players: NativeSessionPlayer[] = teamsEnabled
        ? [
            { id: 0, team: 2, spectator: false, balance: 0 },
            { id: 1, team: 3, spectator: false, balance: 0 },
          ]
        : [
            { id: 0, team: 1, spectator: false, balance: 0 },
            { id: 1, team: 1, spectator: false, balance: 0 },
          ];
      let roundSeed = seed;
      const createBoth = (s: number) => {
        const ts = createNativeSession({
          arena,
          players,
          seed: s,
          mode,
          teamsEnabled,
          roundsToWin: 999,
          countdownTicks: 5,
        });
        const rs = createRustSession({
          arena,
          players,
          seed: s,
          mode,
          teamsEnabled,
          roundsToWin: 999,
          countdownTicks: 5,
        });
        return { ts, rs };
      };
      let { ts, rs } = createBoth(roundSeed);
      const hasSecondary = mode === 'sp' || mode === 'ar' || mode === 'ard';
      const gen = new HoldComboGen(seed ^ 0x85ebca6b, 2, hasSecondary);
      const actions = new Uint8Array(2);

      for (let t = 0; t < steps; t++) {
        gen.sample(actions);
        const tsState = ts.step({ 0: actions[0], 1: actions[1] });
        const rsState = rs.stepCompact(actions);

        const tag = `${scenario.name}#${chunkIdx}:t${t}`;
        assertBits(`${tag}.tick`, rsState.tick, tsState.tick);
        assertBits(`${tag}.ftu`, rsState.ftu, tsState.ftu);
        assertBits(`${tag}.fte`, rsState.fte, tsState.fte);
        assertBits(`${tag}.rc`, rsState.rc, tsState.rc);

        const dc = rsState.discs.length / NAPI_DISC_STRIDE;
        for (let i = 0; i < dc; i++) {
          const base = i * NAPI_DISC_STRIDE;
          const id = rsState.discs[base];
          const td = tsState.discs[id];
          if (!td) throw new Error(`${tag} missing TS disc ${id}`);
          assertBits(`${tag}.d${id}.x`, rsState.discs[base + 1], td.x);
          assertBits(`${tag}.d${id}.y`, rsState.discs[base + 2], td.y);
          assertBits(`${tag}.d${id}.xv`, rsState.discs[base + 3], td.xv);
          assertBits(`${tag}.d${id}.yv`, rsState.discs[base + 4], td.yv);
          assertBits(`${tag}.d${id}.a`, rsState.discs[base + 5], td.angle);
          assertBits(`${tag}.d${id}.av`, rsState.discs[base + 6], td.angularVelocity);
          assertBits(`${tag}.d${id}.e`, rsState.discs[base + 8], td.energy);
          assertBits(`${tag}.d${id}.ds`, rsState.discs[base + 11], td.ds);
          assertBits(`${tag}.d${id}.da`, rsState.discs[base + 12], td.da);
          assertBits(`${tag}.d${id}.vt`, rsState.discs[base + 13], td.vt);
        }

        const bc = rsState.bodies.length / NAPI_BODY_STRIDE;
        for (let i = 0; i < bc; i++) {
          const base = i * NAPI_BODY_STRIDE;
          const bid = rsState.bodies[base];
          const tb = tsState.physics.bodies[bid];
          if (!tb) throw new Error(`${tag} missing TS body ${bid}`);
          assertBits(`${tag}.b${bid}.px`, rsState.bodies[base + 1], tb.p[0]);
          assertBits(`${tag}.b${bid}.py`, rsState.bodies[base + 2], tb.p[1]);
          assertBits(`${tag}.b${bid}.a`, rsState.bodies[base + 3], tb.a);
          assertBits(`${tag}.b${bid}.lvx`, rsState.bodies[base + 4], tb.lv[0]);
          assertBits(`${tag}.b${bid}.lvy`, rsState.bodies[base + 5], tb.lv[1]);
          assertBits(`${tag}.b${bid}.av`, rsState.bodies[base + 6], tb.av);
        }

        const pc = rsState.projectiles.length / NAPI_PROJECTILE_STRIDE;
        for (let i = 0; i < pc; i++) {
          const base = i * NAPI_PROJECTILE_STRIDE;
          const pid = rsState.projectiles[base];
          const tp = tsState.projectiles[pid];
          if (!tp) throw new Error(`${tag} missing TS projectile ${pid}`);
          assertBits(`${tag}.p${pid}.x`, rsState.projectiles[base + 1], tp.x);
          assertBits(`${tag}.p${pid}.y`, rsState.projectiles[base + 2], tp.y);
          assertBits(`${tag}.p${pid}.xv`, rsState.projectiles[base + 3], tp.xv);
          assertBits(`${tag}.p${pid}.yv`, rsState.projectiles[base + 4], tp.yv);
          assertBits(`${tag}.p${pid}.a`, rsState.projectiles[base + 5], tp.a);
        }

        if (tsState.matchComplete) {
          roundSeed = (roundSeed + 1) >>> 0;
          ts.dispose();
          ({ ts, rs } = createBoth(roundSeed));
        }
      }
      ts.dispose();
    }
    return {
      name: scenario.name,
      chunkIdx,
      steps,
      elapsedMs: performance.now() - t0,
      ok: true,
    };
  } catch (err) {
    return {
      name: scenario.name,
      chunkIdx,
      steps,
      elapsedMs: performance.now() - t0,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function parseArg(prefix: string, fallback: number): number {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (!hit) return fallback;
  const v = Number(hit.slice(prefix.length));
  if (!Number.isFinite(v) || v <= 0) throw new Error(`Invalid arg: ${hit}`);
  return Math.floor(v);
}

async function runMain(): Promise<void> {
  const stepsPerTest = parseArg('--steps-per-test=', 1_000_000);
  const chunks = parseArg('--chunks=', 4);
  const baseSteps = Math.floor(stepsPerTest / chunks);
  const remSteps = stepsPerTest - baseSteps * chunks;

  const jobs: WorkerPayload[] = [];
  SCENARIOS.forEach((scenario, si) => {
    for (let c = 0; c < chunks; c++) {
      jobs.push({
        scenario,
        chunkIdx: c,
        seed: (1000 + si * 997 + c * 131) >>> 0,
        steps: baseSteps + (c === chunks - 1 ? remSteps : 0),
      });
    }
  });

  const totalSteps = jobs.reduce((acc, j) => acc + j.steps, 0);
  console.log(
    `Launching ${jobs.length} worker threads across ${SCENARIOS.length} scenarios (${stepsPerTest.toLocaleString()} steps/test, ${totalSteps.toLocaleString()} total)...`,
  );
  const t0 = performance.now();

  const tsxCli = path.resolve(__dirname, '../../node_modules/tsx/dist/cli.mjs');
  const results = await Promise.all(
    jobs.map(
      (payload) =>
        new Promise<WorkerResult>((resolve) => {
          const child = spawn(
            process.execPath,
            [tsxCli, __filename, `--worker=${JSON.stringify(payload)}`],
            { stdio: ['ignore', 'pipe', 'pipe'] },
          );
          let stdout = '';
          let stderr = '';
          child.stdout.on('data', (d) => (stdout += d.toString()));
          child.stderr.on('data', (d) => (stderr += d.toString()));
          child.once('close', () => {
            const line = stdout
              .trim()
              .split(/\r?\n/)
              .reverse()
              .find((l) => l.startsWith('__RESULT__'));
            if (line) {
              resolve(JSON.parse(line.slice('__RESULT__'.length)) as WorkerResult);
            } else {
              resolve({
                name: payload.scenario.name,
                chunkIdx: payload.chunkIdx,
                steps: payload.steps,
                elapsedMs: 0,
                ok: false,
                error: stderr.trim() || stdout.trim() || 'worker exited without result',
              });
            }
          });
        }),
    ),
  );

  const wallSec = (performance.now() - t0) / 1000;
  let failed = 0;
  const byScenario = new Map<string, { ok: number; fail: number; steps: number; maxMs: number }>();
  for (const r of results) {
    const cur = byScenario.get(r.name) ?? { ok: 0, fail: 0, steps: 0, maxMs: 0 };
    if (r.ok) cur.ok++;
    else {
      cur.fail++;
      failed++;
      console.error(`[FAIL] ${r.name}#${r.chunkIdx}: ${r.error}`);
    }
    cur.steps += r.steps;
    cur.maxMs = Math.max(cur.maxMs, r.elapsedMs);
    byScenario.set(r.name, cur);
  }

  console.log('\n=== Lockstep 0-Bit Parity Summary ===');
  for (const [name, s] of byScenario) {
    const tag = s.fail === 0 ? 'EXACT' : 'FAIL ';
    console.log(
      `[${tag}] ${name.padEnd(14)} steps=${s.steps.toLocaleString().padStart(10)}  chunks=${s.ok}/${s.ok + s.fail}  slowest=${(s.maxMs / 1000).toFixed(1)}s`,
    );
  }
  console.log(
    `\nTOTAL: ${totalSteps.toLocaleString()} live steps checked in ${wallSec.toFixed(1)}s (${Math.round(totalSteps / wallSec).toLocaleString()} SPS) — ${failed} chunk failures`,
  );
  if (failed > 0) process.exit(1);
}

const workerArg = process.argv.find((a) => a.startsWith('--worker='));
if (workerArg) {
  const payload = JSON.parse(workerArg.slice('--worker='.length)) as WorkerPayload;
  const res = runWorker(payload);
  process.stdout.write(`__RESULT__${JSON.stringify(res)}\n`);
} else {
  runMain().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
