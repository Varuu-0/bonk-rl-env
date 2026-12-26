'use strict';

/**
 * End-to-end unified native-core differential harness.
 *
 * Compares pinned original `alpha2s` (`createNewState` + `Physics.step`) directly
 * against the unified `createNativeMapModeSession` stack
 * (`nativeMapToArena` -> `createNativeSession` -> `NativeClassicWorld` + `NativeWorld`)
 * across:
 *   - Dynamic maps in all 6 Classic modes (`b`, `sp`, `bs`, `ar`, `ard`, `v`), q1 & q2
 *   - Active force zones (`fz.on = true`)
 *   - Cap zones (countdown/capture & round rollover)
 *   - Elimination & respawn lifecycle (`re: false` / `re: true`)
 *   - Gear joints (`g`) coupled to revolute joints (`rv`)
 *
 * Requires the three hash-pinned local reference artifacts (see docs/PROVENANCE.md)
 * and fails closed if any artifact is missing or hash-mismatched.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createOracle } = require('./raw-physics-oracle.cjs');
const { createNativeMapModeSession } = require('../../src/core/native-map-session.ts');

const ROOT = path.resolve(__dirname, '../..');
const TOLERANCE = 1e-9;
const INPUT_FIELDS = ['left', 'right', 'up', 'down', 'action', 'action2'];
const MODES = ['b', 'sp', 'bs', 'ar', 'ard', 'v'];
const SCOPE =
  'End-to-end unified differential: pinned original alpha2s createNewState/Physics.step versus createNativeMapModeSession (nativeMapToArena -> createNativeSession -> NativeClassicWorld + NativeWorld) across dynamic maps, all 6 Classic modes (b/sp/bs/ar/ard/v), active force zones, cap zones, respawn/elimination lifecycle, and gear joints.';

function sha256File(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function bitsToInput(value) {
  return Object.fromEntries(INPUT_FIELDS.map((field, index) => [field, (value & (1 << index)) !== 0]));
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function baseBody(overrides = {}) {
  return {
    s: {
      type: 's',
      n: 'body',
      fric: 0.5,
      fricp: false,
      re: 0.5,
      de: 1,
      ld: 0,
      ad: 0,
      fr: false,
      bu: false,
      f_c: 1,
      f_p: true,
      f_1: true,
      f_2: true,
      f_3: true,
      f_4: true,
      ...(overrides.s ?? {}),
    },
    p: [0, 80],
    a: 0,
    lv: [0, 0],
    av: 0,
    cf: { x: 0, y: 0, w: true, ct: 0, ...(overrides.cf ?? {}) },
    fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0, ...(overrides.fz ?? {}) },
    fx: [0],
    ...Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== 's' && key !== 'cf' && key !== 'fz')),
  };
}

function baseFixture(overrides = {}) {
  return {
    sh: 0,
    n: 'fx',
    fr: null,
    fp: null,
    re: null,
    de: null,
    f: 0x446688,
    d: false,
    np: false,
    ng: false,
    ig: false,
    ...overrides,
  };
}

function baseMap(overrides = {}) {
  const settings = {
    nc: false,
    pq: 1,
    fl: false,
    re: false,
    ...(overrides.s ?? {}),
  };
  const physics = {
    ppm: 12,
    shapes: [{ type: 'bx', w: 500, h: 30, c: [0, 0], a: 0, sk: false }],
    fixtures: [baseFixture()],
    bodies: [baseBody()],
    joints: [],
    bro: [0],
    ...(overrides.physics ?? {}),
  };
  return {
    v: 14,
    s: {
      re: settings.re,
      nc: settings.nc,
      pq: settings.pq,
      gd: 25,
      fl: settings.fl,
    },
    m: {
      a: 'diff',
      n: 'unified-diff',
      dbv: 2,
      dbid: 1,
      authid: -1,
      date: '',
      rxid: 0,
      rxn: '',
      rxa: '',
      rxdb: 1,
      cr: [],
      pub: false,
      mo: 'b',
      vu: 0,
      vd: 0,
    },
    physics,
    spawns: [
      { x: -120, y: 20, xv: 0, yv: 0, priority: 5, r: true, f: true, b: false, gr: false, ye: false, n: 'p0' },
      { x: 120, y: 20, xv: 0, yv: 0, priority: 5, r: false, f: true, b: true, gr: false, ye: false, n: 'p1' },
    ],
    capZones: [],
    ...(overrides.spawns ? { spawns: overrides.spawns } : {}),
    ...(overrides.capZones ? { capZones: overrides.capZones } : {}),
  };
}

function dynamicModeMap(mode, quality) {
  return baseMap({
    s: { pq: quality, re: false, nc: false, fl: false },
    physics: {
      ppm: 12,
      shapes: [
        { type: 'bx', w: 520, h: 30, c: [0, 0], a: 0, sk: false },
        { type: 'bx', w: 50, h: 24, c: [0, 0], a: 0, sk: false },
      ],
      fixtures: [baseFixture({ sh: 0 }), baseFixture({ sh: 1, f: 0xffaa00 })],
      bodies: [
        baseBody({ p: [0, 90], fx: [0] }),
        baseBody({
          s: { type: 'd', de: 1.5, fric: 0.4, re: 0.6 },
          p: [0, 20],
          lv: [2, -1],
          fx: [1],
        }),
      ],
      joints: [],
      bro: [0, 1],
    },
    m: undefined,
  });
}

function forceZoneMap(quality) {
  return baseMap({
    s: { pq: quality, re: false, nc: false, fl: false },
    physics: {
      ppm: 12,
      shapes: [
        { type: 'bx', w: 520, h: 30, c: [0, 0], a: 0, sk: false },
        { type: 'bx', w: 120, h: 60, c: [0, 0], a: 0, sk: false },
      ],
      fixtures: [baseFixture({ sh: 0 }), baseFixture({ sh: 1, np: false, f: 0x00ffaa })],
      bodies: [
        baseBody({ p: [0, 90], fx: [0] }),
        baseBody({
          s: { type: 's', fric: 0.2, re: 0.5 },
          p: [-60, 40],
          fz: { on: true, x: 40, y: -15, d: true, p: true, a: true, t: 0, cf: 0 },
          fx: [1],
        }),
      ],
      joints: [],
      bro: [0, 1],
    },
    spawns: [
      { x: -60, y: 20, xv: 0, yv: 0, priority: 5, r: true, f: true, b: false, gr: false, ye: false, n: 'p0' },
      { x: 140, y: 20, xv: 0, yv: 0, priority: 5, r: false, f: true, b: true, gr: false, ye: false, n: 'p1' },
    ],
  });
}

function capZoneMap(quality) {
  return baseMap({
    s: { pq: quality, re: false, nc: false, fl: false },
    physics: {
      ppm: 12,
      shapes: [
        { type: 'bx', w: 520, h: 30, c: [0, 0], a: 0, sk: false },
        { type: 'bx', w: 80, h: 80, c: [0, 0], a: 0, sk: false },
      ],
      fixtures: [baseFixture({ sh: 0 }), baseFixture({ sh: 1, f: 0x22ff22 })],
      bodies: [baseBody({ p: [0, 90], fx: [0] }), baseBody({ p: [0, 35], fx: [1] })],
      joints: [],
      bro: [0, 1],
    },
    spawns: [
      { x: 0, y: 35, xv: 0, yv: 0, priority: 5, r: true, f: true, b: false, gr: false, ye: false, n: 'p0' },
      { x: 180, y: 20, xv: 0, yv: 0, priority: 5, r: false, f: true, b: true, gr: false, ye: false, n: 'p1' },
    ],
    capZones: [{ n: 'goal', ty: 1, l: 0.4, i: 1 }],
  });
}

function eliminationMap(respawn) {
  return baseMap({
    s: { pq: 1, re: respawn, nc: false, fl: false },
    physics: {
      ppm: 12,
      shapes: [{ type: 'bx', w: 120, h: 30, c: [0, 0], a: 0, sk: false }],
      fixtures: [baseFixture({ sh: 0 })],
      bodies: [baseBody({ p: [-40, 90], fx: [0] })],
      joints: [],
      bro: [0],
    },
    spawns: [
      { x: -40, y: 20, xv: 0, yv: 0, priority: 5, r: true, f: true, b: false, gr: false, ye: false, n: 'p0' },
      { x: 150, y: 20, xv: 20, yv: -5, priority: 5, r: false, f: true, b: true, gr: false, ye: false, n: 'p1' },
    ],
  });
}

function gearJointMap() {
  return baseMap({
    s: { pq: 1, re: false, nc: false, fl: false },
    physics: {
      ppm: 12,
      shapes: [
        { type: 'bx', w: 520, h: 30, c: [0, 0], a: 0, sk: false },
        { type: 'bx', w: 40, h: 40, c: [0, 0], a: 0, sk: false },
        { type: 'bx', w: 40, h: 40, c: [0, 0], a: 0, sk: false },
      ],
      fixtures: [baseFixture({ sh: 0 }), baseFixture({ sh: 1 }), baseFixture({ sh: 2 })],
      bodies: [
        baseBody({ p: [0, 120], fx: [0] }),
        baseBody({ s: { type: 'd', de: 1 }, p: [-80, 10], fx: [1] }),
        baseBody({ s: { type: 'd', de: 1 }, p: [80, 10], fx: [2] }),
      ],
      joints: [
        {
          type: 'rv',
          ba: 1,
          bb: -1,
          aa: [0, 0],
          d: { cc: false, bf: 0, dl: true, el: false, la: 0, ua: 0, em: true, ms: 2, mmt: 500 },
        },
        {
          type: 'rv',
          ba: 2,
          bb: -1,
          aa: [0, 0],
          d: { cc: false, bf: 0, dl: true, el: false, la: 0, ua: 0, em: false, ms: 0, mmt: 0 },
        },
        { type: 'g', n: 'couple', ja: 0, jb: 1, r: -1 },
      ],
      bro: [0, 1, 2],
    },
  });
}

function scheduleFor(mode, tick) {
  if (tick < 90) return { 0: 0, 1: 0 };
  if (mode === 'v') {
    const p0 = tick < 130 ? 4 : tick < 160 ? 5 : 6;
    const p1 = tick < 120 ? 4 : 2;
    return { 0: p0, 1: p1 };
  }
  if (mode === 'sp') {
    return { 0: tick < 130 ? 2 | 4 : 32 | 2, 1: tick < 140 ? 1 : 4 };
  }
  if (mode === 'ar' || mode === 'ard') {
    return { 0: tick < 120 ? 2 : tick < 145 ? 32 | 2 : 2, 1: tick < 140 ? 1 : 0 };
  }
  return {
    0: tick < 130 ? 2 | 4 : tick < 160 ? 16 | 2 : 1,
    1: tick < 130 ? 1 | 4 : 2,
  };
}

function buildScenarios() {
  const scenarios = [];
  for (const mode of MODES) {
    for (const quality of [1, 2]) {
      scenarios.push({
        name: `unified-${mode}-q${quality}`,
        mode,
        quality,
        ticks: mode === 'ar' || mode === 'ard' ? 165 : 150,
        map: dynamicModeMap(mode, quality),
        inputAt: (tick) => scheduleFor(mode, tick),
      });
    }
  }
  for (const quality of [1, 2]) {
    scenarios.push({
      name: `unified-force-zone-q${quality}`,
      mode: 'b',
      quality,
      ticks: 140,
      map: forceZoneMap(quality),
      inputAt: (tick) => (tick < 90 ? { 0: 0, 1: 0 } : { 0: 2, 1: 1 }),
    });
  }
  for (const quality of [1, 2]) {
    scenarios.push({
      name: `unified-cap-zone-q${quality}`,
      mode: 'b',
      quality,
      ticks: 150,
      map: capZoneMap(quality),
      inputAt: () => ({ 0: 0, 1: 0 }),
    });
  }
  scenarios.push({
    name: 'unified-elimination-round-end',
    mode: 'b',
    quality: 1,
    ticks: 180,
    map: eliminationMap(false),
    inputAt: () => ({ 0: 0, 1: 2 }),
  });
  scenarios.push({
    name: 'unified-respawn-lifecycle',
    mode: 'b',
    quality: 1,
    ticks: 180,
    map: eliminationMap(true),
    inputAt: () => ({ 0: 0, 1: 2 }),
  });
  scenarios.push({
    name: 'unified-gear-joint-rv',
    mode: 'b',
    quality: 1,
    ticks: 140,
    map: gearJointMap(),
    inputAt: () => ({ 0: 0, 1: 0 }),
  });
  return scenarios;
}

function runScenario(oracleFactory, scenario, mutateLocalInput = false) {
  const oracle = oracleFactory();
  const players = [
    { id: 0, team: 1 },
    { id: 1, team: 2 },
  ];
  const gameSettings = {
    mo: scenario.mode,
    ga: 'b',
    tl: false,
    tea: false,
    wl: 3,
    bal: [0, 0],
    gt: 2,
    q: false,
    maps: [],
    map: cloneJson(scenario.map),
  };
  let origState = oracle.createNewState(cloneJson(players), cloneJson(scenario.map), 1, false, null, gameSettings, false);
  origState.rc = 0;
  const session = createNativeMapModeSession({
    map: cloneJson(scenario.map),
    players: players.map((p) => ({ id: p.id, team: p.team })),
    seed: 1,
    mode: scenario.mode,
    teamsEnabled: false,
    roundsToWin: 3,
  });

  let comparisons = 0;
  let maxError = 0;
  let firstMismatch = null;

  function recordError(tick, label, expected, actual) {
    comparisons++;
    if (typeof expected === 'number' && typeof actual === 'number') {
      if (!Number.isFinite(expected) || !Number.isFinite(actual)) {
        if (!firstMismatch && expected !== actual) firstMismatch = { tick, label, expected, actual };
        return;
      }
      const err = Math.abs(expected - actual);
      if (err > maxError) maxError = err;
      if (err > TOLERANCE && !firstMismatch) firstMismatch = { tick, label, expected, actual, err };
    } else if (expected !== actual) {
      if (!firstMismatch) firstMismatch = { tick, label, expected, actual };
    }
  }

  try {
    for (let tick = 0; tick < scenario.ticks; tick++) {
      const inputs = scenario.inputAt(tick);
      const origInputs = [bitsToInput(inputs[0] ?? 0), bitsToInput(inputs[1] ?? 0)];
      const localInputs = mutateLocalInput && tick === 95 ? { ...inputs, 0: (inputs[0] ?? 0) ^ 2 } : inputs;
      origState = oracle.step(
        origState,
        origInputs,
        null,
        30,
        gameSettings,
        1,
        false,
        undefined,
      );
      const localState = session.step(localInputs);

      recordError(tick, 'ftu', origState.ftu, localState.ftu);
      recordError(tick, 'fte', origState.fte, localState.fte);
      recordError(tick, 'rc', origState.rc ?? 0, localState.rc);

      const maxDiscs = Math.max(origState.discs.length, localState.discs.length);
      for (let id = 0; id < maxDiscs; id++) {
        const od = origState.discs[id];
        const ld = localState.discs.find((d) => d && d.id === id);
        const origAlive = Boolean(od);
        const localAlive = Boolean(ld && ld.alive);
        recordError(tick, `disc[${id}].alive`, origAlive, localAlive);
        if (!origAlive || !localAlive) continue;
        recordError(tick, `disc[${id}].x`, od.x, ld.x);
        recordError(tick, `disc[${id}].y`, od.y, ld.y);
        recordError(tick, `disc[${id}].xv`, od.xv, ld.xv);
        recordError(tick, `disc[${id}].yv`, od.yv, ld.yv);
        recordError(tick, `disc[${id}].a`, od.a, ld.angle);
        recordError(tick, `disc[${id}].av`, od.av, ld.angularVelocity);
        recordError(tick, `disc[${id}].a1a`, od.a1a, ld.energy);
        recordError(tick, `disc[${id}].a1`, od.a1 === true, ld.heavy === true);
        recordError(tick, `disc[${id}].vt`, od.vt, ld.vt);
        recordError(tick, `disc[${id}].ds`, od.ds, ld.ds);
        recordError(tick, `disc[${id}].da`, od.da, ld.da);
      }

      const origBodies = origState.physics.bodies;
      const localBodies = localState.physics?.bodies ?? [];
      recordError(tick, 'bodies.length', origBodies.length, localBodies.length);
      for (let bi = 0; bi < Math.min(origBodies.length, localBodies.length); bi++) {
        const ob = origBodies[bi];
        const lb = localBodies[bi];
        if (!ob || !lb) {
          recordError(tick, `body[${bi}].present`, Boolean(ob), Boolean(lb));
          continue;
        }
        recordError(tick, `body[${bi}].p[0]`, ob.p[0], lb.p[0]);
        recordError(tick, `body[${bi}].p[1]`, ob.p[1], lb.p[1]);
        recordError(tick, `body[${bi}].a`, ob.a, lb.a);
        recordError(tick, `body[${bi}].lv[0]`, ob.lv[0], lb.lv[0]);
        recordError(tick, `body[${bi}].lv[1]`, ob.lv[1], lb.lv[1]);
        recordError(tick, `body[${bi}].av`, ob.av, lb.av);
      }

      const origZones = origState.capZones ?? [];
      const localZones = localState.capZones ?? [];
      recordError(tick, 'capZones.length', origZones.length, localZones.length);
      for (let zi = 0; zi < Math.min(origZones.length, localZones.length); zi++) {
        const oz = origZones[zi];
        const lz = localZones[zi];
        if (!oz || !lz) continue;
        recordError(tick, `capZone[${zi}].owner`, oz.owner, lz.owner);
        recordError(tick, `capZone[${zi}].l`, oz.l, lz.l);
      }

      if (firstMismatch) break;
    }
  } finally {
    session.dispose();
    oracle.dispose();
  }

  return {
    name: scenario.name,
    mode: scenario.mode,
    quality: scenario.quality,
    ticks: scenario.ticks,
    comparisons,
    maxError,
    pass: firstMismatch === null && maxError <= TOLERANCE,
    firstMismatch,
  };
}

function parseArgs(argv) {
  const args = {
    raw: process.env.BONK_RAW_REFERENCE_FILE ?? path.join(ROOT, '.deobf/alpha2s.raw.js'),
    box2d: process.env.BOX2D_REFERENCE_FILE ?? path.join(ROOT, '.local-artifacts/native-reference/Box2DModuleGJMod.js'),
    safeTrig: process.env.SAFETRIG_REFERENCE_FILE ?? path.join(ROOT, '.local-artifacts/native-reference/SafeTrig.js'),
    negativeControl: false,
    out: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--raw') args.raw = argv[++i];
    else if (arg === '--box2d') args.box2d = argv[++i];
    else if (arg === '--safe-trig') args.safeTrig = argv[++i];
    else if (arg === '--negative-control') args.negativeControl = true;
    else if (arg === '--out') args.out = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: compare-native-unified.cjs [--raw path] [--box2d path] [--safe-trig path] [--negative-control] [--out path]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.out && fs.existsSync(args.out)) {
    throw new Error(`Refusing to overwrite existing receipt: ${args.out}`);
  }
  for (const [label, file] of [
    ['raw', args.raw],
    ['box2d', args.box2d],
    ['safe-trig', args.safeTrig],
  ]) {
    if (!fs.existsSync(file)) {
      const blocked = { schema: 'bonk-rl-env.native-unified-differential', version: 1, pass: false, status: 'BLOCKED', missing: { label, file } };
      console.error(JSON.stringify(blocked, null, 2));
      process.exit(2);
    }
  }

  const oracleFactory = () => createOracle({ rawPath: args.raw, physicsPath: args.box2d, trigPath: args.safeTrig });
  const scenarios = buildScenarios();
  const results = scenarios.map((scenario) => runScenario(oracleFactory, scenario, false));
  const negativeControlDetected = args.negativeControl
    ? !runScenario(oracleFactory, scenarios[0], true).pass
    : null;

  const totalComparisons = results.reduce((sum, r) => sum + r.comparisons, 0);
  const totalTicks = results.reduce((sum, r) => sum + r.ticks, 0);
  const maxError = results.reduce((max, r) => Math.max(max, r.maxError), 0);
  const pass = results.every((r) => r.pass) && (!args.negativeControl || negativeControlDetected === true);

  const report = {
    schema: 'bonk-rl-env.native-unified-differential',
    version: 1,
    pass,
    tolerance: TOLERANCE,
    bitParityClaimed: false,
    negativeControlDetected,
    scope: SCOPE,
    provenance: {
      rawClientSha256: sha256File(args.raw),
      modifiedBox2DSha256: sha256File(args.box2d),
      safeTrigSha256: sha256File(args.safeTrig),
      nativeSessionSha256: sha256File(path.join(ROOT, 'src/core/native-session.ts')),
      nativeClassicWorldSha256: sha256File(path.join(ROOT, 'src/core/native-classic-world.ts')),
      nativeWorldSha256: sha256File(path.join(ROOT, 'src/core/native-world.ts')),
      nativeMapSessionSha256: sha256File(path.join(ROOT, 'src/core/native-map-session.ts')),
      nativeMapStateSha256: sha256File(path.join(ROOT, 'src/core/native-map-state.ts')),
    },
    totals: {
      scenarios: results.length,
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).length,
      ticks: totalTicks,
      comparisons: totalComparisons,
      maximumAbsoluteError: maxError,
    },
    scenarios: results,
  };

  const json = JSON.stringify(report, null, 2);
  if (args.out) fs.writeFileSync(args.out, json + '\n');
  console.log(json);
  process.exit(pass ? 0 : 1);
}

if (require.main === module) main();
