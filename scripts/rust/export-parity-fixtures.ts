import * as fs from 'node:fs';
import * as path from 'node:path';
import { safeSin, safeCos, safeTan, safeASin, safeACos, safeATan, safeATan2 } from '../../src/core/safe-trig';
import { PRNG } from '../../src/core/prng';
import { dealNativeSpawns, type NativeSpawn, type NativeSpawnPlayer } from '../../src/core/native-spawns';
import { createNativeClassicWorld } from '../../src/core/native-classic-world';
import { normalizeNativeMap, type NativeMapPhysics } from '../../src/core/native-map-state';
import { convertMapForRunner, type RunnerMode } from '../../src/render/canvas-runner';
import type { PhysicsDisc } from '../../src/core/classic-physics';

const OUT_DIR = path.resolve(process.cwd(), 'validation/rust');
fs.mkdirSync(OUT_DIR, { recursive: true });

const f64Buf = new ArrayBuffer(8);
const f64View = new DataView(f64Buf);

function f64Hex(v: number): string {
  f64View.setFloat64(0, v, false);
  return f64View.getBigUint64(0, false).toString(16).padStart(16, '0');
}

// 1. SafeTrig exact bit-level fixture
function exportSafeTrig(): void {
  const lines: string[] = ['# op arg1_hex arg2_hex result_hex'];
  const angles: number[] = [
    0,
    -0,
    1e-8,
    -1e-8,
    5e-8,
    -5e-8,
    1.5e-7,
    -1.5e-7,
    Math.PI / 6,
    -Math.PI / 6,
    Math.PI / 4,
    -Math.PI / 4,
    Math.PI / 3,
    Math.PI / 2,
    -Math.PI / 2,
    Math.PI,
    -Math.PI,
    2 * Math.PI,
  ];
  for (let i = -200; i <= 200; i++) angles.push(i * 0.037);

  for (const a of angles) {
    lines.push(`sin ${f64Hex(a)} ${f64Hex(0)} ${f64Hex(safeSin(a))}`);
    lines.push(`cos ${f64Hex(a)} ${f64Hex(0)} ${f64Hex(safeCos(a))}`);
    lines.push(`tan ${f64Hex(a)} ${f64Hex(0)} ${f64Hex(safeTan(a))}`);
    lines.push(`atan ${f64Hex(a)} ${f64Hex(0)} ${f64Hex(safeATan(a))}`);
  }

  for (let i = -100; i <= 100; i++) {
    const v = i / 100;
    lines.push(`asin ${f64Hex(v)} ${f64Hex(0)} ${f64Hex(safeASin(v))}`);
    lines.push(`acos ${f64Hex(v)} ${f64Hex(0)} ${f64Hex(safeACos(v))}`);
  }

  const coords = [-10, -1, -0.5, -0.0, 0.0, 0.5, 1, 10];
  for (const y of coords) {
    for (const x of coords) {
      lines.push(`atan2 ${f64Hex(y)} ${f64Hex(x)} ${f64Hex(safeATan2(y, x))}`);
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'safe_trig.txt'), lines.join('\n') + '\n', 'utf8');
  console.log(`wrote safe_trig.txt (${lines.length - 1} vectors)`);
}

// 2. PRNG exact bit-level fixture
function exportPrng(): void {
  const lines: string[] = ['# kind seed a b result'];
  const seeds = [0, 1, 42, 12345, 0xdeadbeef, 0xffffffff, -1, -123456];
  for (const seed of seeds) {
    const rng = new PRNG(seed);
    for (let i = 0; i < 16; i++) {
      lines.push(`next ${seed} 0 0 ${f64Hex(rng.next())} ${rng.getState()}`);
    }
  }
  const ranges: [number, number][] = [
    [0, 0],
    [0, 1],
    [0, 3],
    [0, 7],
    [0, 15],
    [-5, 5],
    [1, 6],
    [10, 19],
    [0, 99],
  ];
  for (const seed of [0, 7, 1337, 0x12345678]) {
    for (const [min, max] of ranges) {
      const rng = new PRNG(seed);
      for (let i = 0; i < 8; i++) {
        lines.push(`nextInt ${seed} ${min} ${max} ${rng.nextInt(min, max)} ${rng.getState()}`);
      }
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, 'prng.txt'), lines.join('\n') + '\n', 'utf8');
  console.log(`wrote prng.txt (${lines.length - 1} vectors)`);
}

// 3. Spawns parity fixture
function exportSpawns(): void {
  const scenarios: {
    name: string;
    seed: number;
    teamsEnabled: boolean;
    spawns: NativeSpawn[];
    players: NativeSpawnPlayer[];
  }[] = [
    {
      name: 'ffa_basic',
      seed: 42,
      teamsEnabled: false,
      spawns: [
        { x: -10, y: 0, xv: 0, yv: 0, priority: 1, ffa: true, red: true, blue: false, green: false, yellow: false },
        { x: 10, y: 0, xv: 0, yv: 0, priority: 1, ffa: true, red: false, blue: true, green: false, yellow: false },
        { x: 0, y: -5, xv: 1, yv: -2, priority: 2, ffa: true, red: true, blue: true, green: false, yellow: false },
      ],
      players: [
        { id: 0, team: 1 },
        { id: 1, team: 1 },
        { id: 5, team: 1 },
      ],
    },
    {
      name: 'teams_green_yellow_fallback',
      seed: 99,
      teamsEnabled: true,
      spawns: [
        { x: -12, y: 2, xv: 0, yv: 0, priority: 5, ffa: false, red: true, blue: false, green: false, yellow: false },
        { x: 12, y: 2, xv: 0, yv: 0, priority: 5, ffa: false, red: false, blue: true, green: false, yellow: false },
      ],
      players: [
        { id: 0, team: 2 },
        { id: 1, team: 3 },
        { id: 2, team: 4 }, // green -> red fallback
        { id: 3, team: 5 }, // yellow -> blue fallback
        { id: 4, team: 0, spectator: true },
      ],
    },
  ];
  const out = scenarios.map((sc) => ({
    ...sc,
    expected: dealNativeSpawns({
      spawns: sc.spawns,
      players: sc.players,
      seed: sc.seed,
      teamsEnabled: sc.teamsEnabled,
    }),
  }));
  fs.writeFileSync(path.join(OUT_DIR, 'spawns.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(`wrote spawns.json (${out.length} scenarios)`);
}

// 4. Classic world parity tick traces (pre-normalized maps + exact per-tick output)
function makeDiscs(conv: ReturnType<typeof convertMapForRunner>, count: number): PhysicsDisc[] {
  const spawns = conv.spawns.length > 0 ? conv.spawns : [{ x: 0, y: 0, xv: 0, yv: 0 }];
  return Array.from({ length: count }, (_, i) => {
    const sp = spawns[i % spawns.length]!;
    return {
      id: i,
      x: sp.x + Math.floor(i / spawns.length) * 2.5,
      y: sp.y,
      xv: sp.xv,
      yv: sp.yv,
      radius: 1,
      heavy: false,
      energy: 1000,
      alive: true,
      angle: 0,
      angularVelocity: 0,
      vt: 0,
      ds: 0,
      da: i % 2 === 0 ? 45 : 135,
      lhid: -1,
      lht: 0,
    };
  });
}

function makeInputs(discs: readonly (PhysicsDisc | undefined)[], mode: RunnerMode, tick: number): Record<number, number> {
  const out: Record<number, number> = {};
  for (const d of discs) {
    if (!d || !d.alive) continue;
    let bits = tick % 40 < 20 ? (d.id % 2 === 0 ? 2 : 1) : d.id % 2 === 0 ? 1 : 2;
    if (tick % 18 < 3) bits |= 4;
    if (tick % 35 >= 28 && tick % 35 < 33) bits |= 16;
    if (mode === 'sp' && tick % 30 >= 2 && tick % 30 < 22) bits |= 32;
    if ((mode === 'ar' || mode === 'ard') && tick % 25 >= 2 && tick % 25 < 16) bits |= 32;
    out[d.id] = bits;
  }
  return out;
}

function exportClassicTraces(): void {
  const cases: { name: string; mapFile: string; mode: RunnerMode; discCount: number; ticks: number }[] = [
    { name: 'simple_b', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'b', discCount: 2, ticks: 60 },
    { name: 'simple_bs', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'bs', discCount: 2, ticks: 40 },
    { name: 'simple_ar', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'ar', discCount: 2, ticks: 60 },
    { name: 'simple_ard', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'ard', discCount: 2, ticks: 60 },
    { name: 'simple_v', mapFile: 'maps/bonk_Simple_1v1_123.json', mode: 'v', discCount: 2, ticks: 60 },
    { name: 'grapple_simple_sp', mapFile: 'maps/top100/bonk_Grapple_1v1_Simple_96787.json', mode: 'sp', discCount: 2, ticks: 60 },
    { name: 'wdb_sp', mapFile: 'maps/bonk_WeiRd_DeAth_BalL__80622.json', mode: 'sp', discCount: 2, ticks: 60 },
    { name: 'rainbow_parkour_b', mapFile: 'maps/top100/bonk_Rainbow_Sky_Parkour_273173.json', mode: 'b', discCount: 2, ticks: 30 },
    { name: 'cars_b', mapFile: 'maps/top100/bonk_Not_as_Destructable_Cars_946701.json', mode: 'b', discCount: 2, ticks: 30 },
  ];

  const world = createNativeClassicWorld();
  const traces: unknown[] = [];
  for (const c of cases) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), c.mapFile), 'utf8'));
    const conv = convertMapForRunner(raw, path.basename(c.mapFile));
    const initialPhysics: NativeMapPhysics = { ...normalizeNativeMap(conv.source), ftu: -1 };
    const initialDiscs = makeDiscs(conv, c.discCount);
    const options = {
      mode: c.mode,
      fly: conv.fly,
      noCollision: conv.noCollision,
      quality: conv.quality,
      knownPlayerIds: initialDiscs.map((d) => d.id),
    };

    let physics = initialPhysics;
    let discs: (PhysicsDisc | undefined)[] = initialDiscs;
    let frame: any = { authoredCapZones: conv.authoredCapZones, projectiles: [] };
    const steps: unknown[] = [];
    for (let tick = 0; tick < c.ticks; tick++) {
      const inputs = makeInputs(discs, c.mode, tick);
      const res = world.step(physics, discs, inputs, options, frame);
      steps.push({
        tick,
        inputs,
        discs: res.discs,
        bodies: res.physics.bodies.map((b) => (b ? { p: b.p, a: b.a, lv: b.lv, av: b.av } : null)),
        projectiles: res.projectiles,
        capZones: res.capZones,
        hits: res.hits,
        deaths: res.deaths,
      });
      physics = res.physics;
      discs = res.discs;
      frame = { capZones: res.capZones, projectiles: res.projectiles };
    }

    traces.push({
      name: c.name,
      mapFile: c.mapFile,
      mode: c.mode,
      options,
      initialPhysics,
      authoredCapZones: conv.authoredCapZones,
      initialDiscs,
      steps,
    });
  }
  world.dispose();

  fs.writeFileSync(path.join(OUT_DIR, 'classic_world_traces.json'), JSON.stringify(traces) + '\n', 'utf8');
  const sizeKb = (fs.statSync(path.join(OUT_DIR, 'classic_world_traces.json')).size / 1024).toFixed(1);
  console.log(`wrote classic_world_traces.json (${cases.length} traces, ${sizeKb} KB)`);
}

exportSafeTrig();
exportPrng();
exportSpawns();
exportClassicTraces();
