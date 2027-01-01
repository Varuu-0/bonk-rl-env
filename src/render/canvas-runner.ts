/**
 * Interactive non-SVG HTML5 Canvas 2D map renderer & live native physics runner.
 *
 * Steps the real `NativeClassicWorld` (Box2D + SafeTrig) at 30 TPS on the server
 * and streams compact JSON snapshots over SSE to a fast `<canvas>` frontend with
 * keyboard controls, map picker, mode switching, pan/zoom, pause/step/reset.
 */
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import {
  createRustSession,
  NAPI_BODY_STRIDE,
  NAPI_CAP_ZONE_STRIDE,
  NAPI_DISC_META_STRIDE,
  NAPI_DISC_STRIDE,
  NAPI_PROJECTILE_STRIDE,
  NAPI_SHRINK_STRIDE,
  NAPI_SWING_STRIDE,
  type RustSession,
} from '../core/bonk-napi';
import {
  createNativeClassicWorld,
  type NativeClassicAuthoredCapZone,
  type NativeClassicCapZone,
  type NativeClassicWorld,
} from '../core/native-classic-world';
import { normalizeNativeMap, type NativeMapPhysics, type NativeMapSource } from '../core/native-map-state';
import { dealNativeSpawns, type NativeSpawn, type NativeTeam } from '../core/native-spawns';
import type { PhysicsDisc, PhysicsProjectile } from '../core/classic-physics';
import { parseArgs, parsePositiveIntArg } from './preview-shared';

export type RunnerMode = 'b' | 'sp' | 'bs' | 'ar' | 'ard' | 'v';

export interface RunnerSpawn {
  x: number;
  y: number;
  xv: number;
  yv: number;
  priority: number;
  ffa: boolean;
  red: boolean;
  blue: boolean;
  green: boolean;
  yellow: boolean;
  name: string;
}

export interface RunnerConvertedMap {
  title: string;
  author: string;
  dbid: number | null;
  ppm: number;
  source: NativeMapSource;
  spawns: RunnerSpawn[];
  authoredCapZones: NativeClassicAuthoredCapZone[];
  mode: RunnerMode;
  respawn: boolean;
  fly: boolean;
  noCollision: boolean;
  quality: 1 | 2;
}

function asNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function asBool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function asPair(v: unknown, fallback: [number, number] = [0, 0]): [number, number] {
  if (Array.isArray(v) && v.length >= 2) {
    return [asNum(v[0], fallback[0]), asNum(v[1], fallback[1])];
  }
  if (v && typeof v === 'object') {
    const rec = v as Record<string, unknown>;
    return [asNum(rec.x, fallback[0]), asNum(rec.y, fallback[1])];
  }
  return fallback;
}

function asMode(raw: unknown): RunnerMode {
  if (raw === 'b' || raw === 'sp' || raw === 'bs' || raw === 'ar' || raw === 'ard' || raw === 'v') {
    return raw;
  }
  return 'b';
}

function convertExportedShape(sh: any): Record<string, unknown> | null {
  if (!sh || typeof sh !== 'object') return null;
  const type = sh.type;
  const c = asPair(sh.c ?? sh.center);
  const a = asNum(sh.a ?? sh.angle);
  const sk = asBool(sh.sk ?? sh.shrink);

  if (type === 'bx') {
    return { type: 'bx', c, a, w: asNum(sh.w ?? sh.width, 20), h: asNum(sh.h ?? sh.height, 20), sk };
  }
  if (type === 'ci') {
    return { type: 'ci', c, a, r: Math.max(0.01, asNum(sh.r ?? sh.radius, 10)), sk };
  }
  if (type === 'po') {
    const verts = Array.isArray(sh.v ?? sh.vertices)
      ? (sh.v ?? sh.vertices).map((pt: unknown) => asPair(pt))
      : [];
    return { type: 'po', c, a, s: asNum(sh.s ?? sh.scale, 1), v: verts, sk };
  }
  if (type === 'ch') {
    const verts = Array.isArray(sh.v ?? sh.vertices)
      ? (sh.v ?? sh.vertices).map((pt: unknown) => asPair(pt))
      : [];
    return { type: 'ch', c, a, s: asNum(sh.s ?? sh.scale, 1), v: verts, l: asBool(sh.l ?? sh.loop), sk };
  }
  return null;
}

function convertExportedFixture(fx: any): Record<string, unknown> | null {
  if (!fx || typeof fx !== 'object') return null;
  return {
    sh: asNum(fx.sh ?? fx.shapeIndex, 0),
    n: asStr(fx.n ?? fx.name),
    fr: fx.fr !== undefined ? fx.fr : fx.friction !== undefined ? fx.friction : null,
    fp: fx.fp !== undefined ? fx.fp : fx.fricPlayers !== undefined ? fx.fricPlayers : null,
    re: fx.re !== undefined ? fx.re : fx.restitution !== undefined ? fx.restitution : null,
    de: fx.de !== undefined ? fx.de : fx.density !== undefined ? fx.density : null,
    f: asNum(fx.f ?? fx.color, 0x4f7cac),
    d: asBool(fx.d ?? fx.death),
    np: asBool(fx.np ?? fx.noPhysics),
    ng: asBool(fx.ng ?? fx.noGrapple),
    ig: asBool(fx.ig ?? fx.innerGrapple),
  };
}

function convertExportedBody(b: any): Record<string, unknown> | null {
  if (!b || typeof b !== 'object') return null;
  const cfRaw = b.cf ?? b.constantForce;
  const fzRaw = b.fz ?? b.forceZone;
  const surf = b.s && typeof b.s === 'object' ? b.s : b;
  const rawType = asStr(surf.type ?? b.type, 's');
  const type = rawType === 'd' || rawType === 'k' ? rawType : 's';

  return {
    p: asPair(b.p ?? b.position),
    a: asNum(b.a ?? b.angle),
    lv: asPair(b.lv ?? b.linearVelocity),
    av: asNum(b.av ?? b.angularVelocity),
    cf: cfRaw
      ? {
          x: asNum(cfRaw.x),
          y: asNum(cfRaw.y),
          ct: asNum(cfRaw.ct ?? cfRaw.torque),
          w: asBool(cfRaw.w ?? cfRaw.absolute, true),
        }
      : { x: 0, y: 0, ct: 0, w: true },
    fz: fzRaw
      ? {
          on: asBool(fzRaw.on),
          x: asNum(fzRaw.x),
          y: asNum(fzRaw.y),
          d: asBool(fzRaw.d),
          p: asBool(fzRaw.p),
          a: asBool(fzRaw.a),
          t: asNum(fzRaw.t),
          cf: asNum(fzRaw.cf),
        }
      : { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
    fx: Array.isArray(b.fx ?? b.fixtureIndices)
      ? (b.fx ?? b.fixtureIndices).filter((i: unknown) => typeof i === 'number')
      : [],
    s: {
      type,
      n: asStr(surf.n ?? surf.name),
      fric: asNum(surf.fric ?? surf.friction, 0.3),
      fricp: asBool(surf.fricp ?? surf.fricPlayers),
      re: asNum(surf.re ?? surf.restitution, 0.8),
      de: asNum(surf.de ?? surf.density, 0.3),
      ld: asNum(surf.ld ?? surf.linearDamping, 0),
      ad: asNum(surf.ad ?? surf.angularDamping, 0),
      fr: asBool(surf.fr ?? surf.fixedRotation),
      bu: asBool(surf.bu ?? surf.antiTunnel),
      f_c: asNum(surf.f_c ?? surf.collisionGroup, 1),
      f_p: asBool(surf.f_p ?? surf.collidesPlayers, true),
      f_1: asBool(surf.f_1 ?? surf.collidesGroup1, true),
      f_2: asBool(surf.f_2 ?? surf.collidesGroup2, true),
      f_3: asBool(surf.f_3 ?? surf.collidesGroup3, true),
      f_4: asBool(surf.f_4 ?? surf.collidesGroup4, true),
    },
  };
}

function convertExportedJoint(jt: any): Record<string, unknown> | null {
  if (!jt || typeof jt !== 'object') return null;
  const type = jt.type;
  const d = jt.d ?? jt.data ?? {};
  const ba = asNum(jt.ba ?? jt.bodyA, -1);
  const bb = asNum(jt.bb ?? jt.bodyB, -1);

  if (type === 'rv') {
    return {
      type: 'rv',
      ba,
      bb,
      aa: asPair(jt.aa ?? jt.anchorA),
      d: {
        la: asNum(jt.lowerAngle ?? d.la),
        ua: asNum(jt.upperAngle ?? d.ua),
        mmt: asNum(jt.maxMotorTorque ?? d.mmt),
        ms: asNum(jt.motorSpeed ?? d.ms),
        el: asBool(jt.enableLimit ?? d.el),
        em: asBool(jt.enableMotor ?? d.em),
        cc: asBool(jt.collideConnected ?? d.cc),
        bf: asNum(jt.breakForce ?? d.bf),
        dl: asBool(jt.deleteOnBreak ?? d.dl),
      },
    };
  }
  if (type === 'd') {
    return {
      type: 'd',
      ba,
      bb,
      aa: asPair(jt.aa ?? jt.anchorA),
      ab: asPair(jt.ab ?? jt.anchorB),
      d: {
        fh: asNum(jt.frequencyHz ?? d.fh),
        dr: asNum(jt.dampingRatio ?? d.dr),
        cc: asBool(jt.collideConnected ?? d.cc),
        bf: asNum(jt.breakForce ?? d.bf),
        dl: asBool(jt.deleteOnBreak ?? d.dl),
      },
    };
  }
  if (type === 'lpj') {
    const anchor = asPair(jt.anchorA, [asNum(jt.pax), asNum(jt.pay)]);
    const upper = jt.upperTranslation !== undefined ? asNum(jt.upperTranslation) : asNum(jt.plen);
    const lower = jt.lowerTranslation !== undefined ? asNum(jt.lowerTranslation) : -upper;
    return {
      type: 'lpj',
      ba,
      bb,
      pax: anchor[0],
      pay: anchor[1],
      pa: asNum(jt.angle ?? jt.pa),
      pf: asNum(jt.maxMotorForce ?? jt.pf),
      pl: lower,
      pu: upper,
      plen: Math.abs(upper),
      pms: asNum(jt.motorSpeed ?? jt.pms),
      d: {
        cc: asBool(jt.collideConnected ?? d.cc),
        bf: asNum(jt.breakForce ?? d.bf),
        dl: asBool(jt.deleteOnBreak ?? d.dl),
      },
    };
  }
  if (type === 'lsj') {
    const anchor = asPair(jt.anchorA, [asNum(jt.sax), asNum(jt.say)]);
    const slen = jt.length !== undefined && jt.length !== null ? asNum(jt.length) : asNum(jt.slen);
    return {
      type: 'lsj',
      ba,
      bb,
      sax: anchor[0],
      say: anchor[1],
      sf: asNum(jt.maxMotorForce ?? jt.sf),
      slen: Math.abs(slen),
      d: {
        cc: asBool(jt.collideConnected ?? d.cc),
        bf: asNum(jt.breakForce ?? d.bf),
        dl: asBool(jt.deleteOnBreak ?? d.dl),
      },
    };
  }
  if (type === 'g') {
    return {
      type: 'g',
      n: asStr(jt.n ?? jt.name),
      ja: asNum(jt.ja, -1),
      jb: asNum(jt.jb, -1),
      r: asNum(jt.ratio ?? jt.r, 1),
    };
  }
  if (type === 'p') {
    // Convert generic prismatic joint if present (rare JSON-only format).
    const axis = asPair(jt.axis ?? jt.axa, [1, 0]);
    const anchor = asPair(jt.anchorA ?? jt.aa);
    const upper = Math.abs(asNum(jt.upperTranslation ?? d.ut, 0));
    return {
      type: 'lpj',
      ba,
      bb,
      pax: anchor[0],
      pay: anchor[1],
      pa: Math.atan2(axis[1], axis[0]),
      pf: asNum(jt.maxMotorForce ?? d.mmf),
      pl: -upper,
      pu: upper,
      plen: upper,
      pms: asNum(jt.motorSpeed ?? d.ms),
      d: {
        cc: asBool(jt.collideConnected ?? d.cc),
        bf: asNum(jt.breakForce ?? d.bf),
        dl: asBool(jt.deleteOnBreak ?? d.dl),
      },
    };
  }
  return null;
}

/**
 * Accepts either a raw `NativeMap` JSON object or a `mapexporter.js` export JSON
 * and returns a normalized `NativeMapSource` bundle ready for `NativeClassicWorld`.
 */
export function convertMapForRunner(raw: Record<string, unknown>, fallbackName = 'map'): RunnerConvertedMap {
  const isExport = Array.isArray(raw.physicsBodies) && Array.isArray(raw.physicsShapes);
  const meta = (isExport ? raw.metadata : raw.m) as Record<string, unknown> | undefined;
  const settings = (isExport ? raw.settings : raw.s) as Record<string, unknown> | undefined;
  const phys = (raw.physics ?? {}) as Record<string, unknown>;
  const ppm = Math.max(1, asNum(phys.ppm, 12));

  let shapes: Array<Record<string, unknown> | null>;
  let fixtures: Array<Record<string, unknown> | null>;
  let bodies: Array<Record<string, unknown> | null>;
  let joints: Array<Record<string, unknown> | null>;
  let bro: number[];
  let ss: unknown[];

  if (isExport) {
    shapes = (raw.physicsShapes as any[]).map(convertExportedShape);
    fixtures = (Array.isArray(raw.physicsFixtures) ? raw.physicsFixtures : []).map(convertExportedFixture);
    bodies = (raw.physicsBodies as any[]).map(convertExportedBody);
    joints = (Array.isArray(raw.physicsJoints) ? raw.physicsJoints : []).map(convertExportedJoint);
    bro = Array.isArray(raw.bodyRenderOrder)
      ? raw.bodyRenderOrder.filter((i): i is number => typeof i === 'number' && !!bodies[i])
      : bodies.map((_, i) => i).filter((i) => !!bodies[i]);
    ss = Array.isArray(phys.ss) ? phys.ss : [];
  } else {
    shapes = Array.isArray(phys.shapes) ? phys.shapes.map(convertExportedShape) : [];
    fixtures = Array.isArray(phys.fixtures) ? phys.fixtures.map(convertExportedFixture) : [];
    bodies = Array.isArray(phys.bodies) ? phys.bodies.map(convertExportedBody) : [];
    joints = Array.isArray(phys.joints) ? phys.joints.map(convertExportedJoint) : [];
    bro = Array.isArray(phys.bro)
      ? phys.bro.filter((i): i is number => typeof i === 'number' && !!bodies[i])
      : bodies.map((_, i) => i).filter((i) => !!bodies[i]);
    ss = Array.isArray(phys.ss) ? phys.ss : [];
  }

  // Filter out any joints referencing missing bodies or invalid gear indices.
  joints = joints.map((jt) => {
    if (!jt) return null;
    if (jt.type === 'g') {
      const ja = jt.ja as number;
      const jb = jt.jb as number;
      if (ja < 0 || jb < 0 || !joints[ja] || !joints[jb]) return null;
      return jt;
    }
    const ba = jt.ba as number;
    const bb = jt.bb as number;
    if ((ba >= 0 && !bodies[ba]) || (bb >= 0 && !bodies[bb])) return null;
    if (ba < -1 || bb < -1 || (ba === -1 && bb === -1)) return null;
    return jt;
  });

  const rawSpawns = Array.isArray(raw.spawns) ? raw.spawns : [];
  const spawns: RunnerSpawn[] = rawSpawns
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s) => ({
      x: asNum(s.x),
      y: asNum(s.y),
      xv: asNum(s.xv ?? s.xVelocity),
      yv: asNum(s.yv ?? s.yVelocity),
      priority: Math.trunc(asNum(s.priority, 5)),
      ffa: asBool(s.f ?? s.ffa, false),
      red: asBool(s.r ?? s.red, false),
      blue: asBool(s.b ?? s.blue, false),
      green: asBool(s.gr ?? s.green, false),
      yellow: asBool(s.ye ?? s.yellow, false),
      name: asStr(s.n ?? s.name),
    }));

  const rawCaps = Array.isArray(raw.capZones) ? raw.capZones : [];
  const authoredCapZones: NativeClassicAuthoredCapZone[] = rawCaps
    .filter((z): z is Record<string, unknown> => !!z && typeof z === 'object')
    .map((z) => ({
      ty: asNum(z.ty ?? z.type, 1),
      l: Math.max(0, asNum(z.l ?? z.captureTime, 3)),
      i: asNum(z.i ?? z.fixtureIndex, -1),
      n: asStr(z.n ?? z.name),
    }))
    .filter((z) => z.i >= 0 && !!fixtures[z.i]);

  return {
    title: asStr(meta?.name ?? meta?.n, fallbackName),
    author: asStr(meta?.author ?? meta?.a, 'unknown'),
    dbid: typeof (meta?.dbid) === 'number' ? meta.dbid : null,
    ppm,
    source: {
      physics: { ppm, shapes, fixtures, bodies, joints, bro, ss },
    } as unknown as NativeMapSource,
    spawns,
    authoredCapZones,
    mode: asMode(meta?.mode ?? meta?.mo),
    respawn: asBool(settings?.re, false),
    fly: asBool(settings?.fl),
    noCollision: asBool(settings?.nc),
    quality: settings?.pq === 2 ? 2 : 1,
  };
}

export interface CanvasSnapshot {
  tick: number;
  round: number;
  fte: number;
  endReason: 'all-dead' | 'captured' | null;
  respawn: boolean;
  title: string;
  author: string;
  mapPath: string;
  mode: RunnerMode;
  paused: boolean;
  ppm: number;
  deaths: number;
  physics: {
    bodies: Array<{
      i: number;
      type: string;
      p: [number, number];
      a: number;
      fx: Array<{
        i: number;
        f: number;
        d: boolean;
        np: boolean;
        sh: {
          type: string;
          c: [number, number];
          a: number;
          w?: number;
          h?: number;
          r?: number;
          v?: Array<[number, number]>;
          l?: boolean;
        };
      }>;
      fz: boolean;
      fzVec?: [number, number];
    }>;
    joints: Array<{
      i: number;
      type: string;
      ba: number;
      bb: number;
      ax?: number;
      ay?: number;
    }>;
    bro: number[];
  };
  capZones: Array<{ i: number; ty: number; p: number; l: number; o: number }>;
  team: NativeTeam;
  chosenSpawnIndex: number | null;
  spawns: Array<{
    x: number;
    y: number;
    priority: number;
    ffa: boolean;
    red: boolean;
    blue: boolean;
    green: boolean;
    yellow: boolean;
  }>;
  disc: {
    x: number;
    y: number;
    xv: number;
    yv: number;
    angle: number;
    radius: number;
    energy: number;
    heavy: boolean;
    alive: boolean;
    ds?: number;
    da?: number;
    grappleMiss?: boolean;
    swing?: { b: number; p: [number, number]; l: number };
  } | null;
  projectiles: Array<{ x: number; y: number; a: number }>;
}

export class CanvasSimulation {
  private world: NativeClassicWorld;
  private readonly useRust: boolean;
  private rustSession: RustSession | null = null;
  private readonly rustActionBuf = new Uint8Array(1);
  private converted: RunnerConvertedMap;
  private initialPhysics: NativeMapPhysics;
  private physics: NativeMapPhysics;
  private discs: Array<PhysicsDisc | undefined> = [];
  private projectiles: Array<PhysicsProjectile | undefined> = [];
  private capZones: NativeClassicCapZone[] = [];
  private hasInitCapZones = false;
  private tickCount = 0;
  private roundCount = 1;
  private deathCount = 0;
  private fte = -1;
  private endReason: 'all-dead' | 'captured' | null = null;
  private mapPath = '';
  private seed = 1;
  private chosenSpawnIndex: number | null = null;
  public team: NativeTeam = 1;
  public paused = false;
  public inputBits = 0;
  public mode: RunnerMode = 'b';

  constructor(mapPath: string, converted: RunnerConvertedMap, modeOverride?: RunnerMode, useRust = false) {
    this.world = createNativeClassicWorld();
    this.useRust = useRust;
    this.mapPath = mapPath;
    this.converted = converted;
    this.mode = modeOverride ?? converted.mode;
    this.initialPhysics = normalizeNativeMap(converted.source);
    this.initialPhysics.ftu = -1;
    this.physics = this.initialPhysics;
    this.reset();
  }

  load(mapPath: string, converted: RunnerConvertedMap, modeOverride?: RunnerMode): void {
    this.mapPath = mapPath;
    this.converted = converted;
    this.mode = modeOverride ?? converted.mode;
    this.initialPhysics = normalizeNativeMap(converted.source);
    this.initialPhysics.ftu = -1;
    this.reset();
  }

  reset(keepRound = false): void {
    this.physics = normalizeNativeMap(this.converted.source);
    this.physics.ftu = -1;
    this.tickCount = 0;
    if (!keepRound) this.roundCount = 1;
    this.fte = -1;
    this.endReason = null;
    this.projectiles = [];
    this.capZones = [];
    this.hasInitCapZones = false;

    const ppm = this.converted.ppm;
    const worldSpawns: NativeSpawn[] = this.converted.spawns.map((s) => ({
      x: (s.x + 365) / ppm,
      y: (s.y + 250) / ppm,
      xv: s.xv,
      yv: s.yv,
      priority: s.priority,
      ffa: s.ffa,
      red: s.red,
      blue: s.blue,
      green: s.green,
      yellow: s.yellow,
    }));

    let sx = 365 / ppm;
    let sy = 250 / ppm;
    let sxv = 0;
    let syv = 0;
    this.chosenSpawnIndex = null;

    if (worldSpawns.length > 0) {
      try {
        const deal = dealNativeSpawns({
          spawns: worldSpawns,
          players: [{ id: 0, team: this.team }],
          seed: this.seed,
          teamsEnabled: this.team >= 2,
        });
        this.seed = deal.seed;
        const a = deal.assignments[0];
        if (a) {
          this.chosenSpawnIndex = a.spawnIndex;
          sx = a.x;
          sy = a.y;
          sxv = a.xv;
          syv = a.yv;
        }
      } catch {
        // If no spawn matches the selected team, fall back to the first authored spawn.
        const fallback = worldSpawns[0]!;
        this.chosenSpawnIndex = 0;
        sx = fallback.x;
        sy = fallback.y;
        sxv = fallback.xv;
        syv = fallback.yv;
      }
    }

    this.discs = [
      {
        id: 0,
        x: sx,
        y: sy,
        xv: sxv,
        yv: syv,
        angle: 0,
        angularVelocity: 0,
        radius: 1,
        energy: 1000,
        heavy: false,
        alive: true,
        lhid: -1,
        lht: 0,
        sx,
        sy,
        sxv,
        syv,
      },
    ];

    if (this.useRust) {
      this.initRustSession();
    } else {
      this.rustSession = null;
    }
  }

  private initRustSession(): void {
    const physics = normalizeNativeMap(this.converted.source);
    const arena = {
      ppm: physics.ppm,
      settings: {
        respawn: this.converted.respawn,
        noCollision: this.converted.noCollision,
        fly: this.converted.fly,
        quality: this.converted.quality,
      },
      spawns: this.converted.spawns.map((s) => ({
        x: (s.x + 365) / physics.ppm,
        y: (s.y + 250) / physics.ppm,
        xv: s.xv,
        yv: s.yv,
        priority: s.priority,
        ffa: s.ffa,
        red: s.red,
        blue: s.blue,
        green: s.green,
        yellow: s.yellow,
      })),
      physics,
      capZones: this.converted.authoredCapZones.map((cz) => ({
        ty: cz.ty,
        l: cz.l,
        i: cz.i,
        ...(cz.n !== undefined ? { n: cz.n } : {}),
      })),
    };
    const teamsEnabled = this.team >= 2;
    this.rustSession = createRustSession({
      arena,
      players: [{ id: 0, team: this.team, spectator: false, balance: 0 }],
      seed: this.seed >>> 0,
      mode: this.mode,
      teamsEnabled,
      roundsToWin: 999,
      countdownTicks: 5,
    });
  }

  step(): CanvasSnapshot {
    if (this.rustSession) {
      this.rustActionBuf[0] = this.inputBits & 0x3f;
      const rs = this.rustSession.stepCompact(this.rustActionBuf);
      this.tickCount = rs.tick;
      this.fte = rs.fte;
      this.roundCount = rs.rc + 1;
      this.physics.ftu = rs.ftu;

      const discMetaMap = new Map<
        number,
        { lhid: number; lht: number; sx: number; sy: number; sxv: number; syv: number }
      >();
      if (rs.discMeta && rs.discMeta.length >= NAPI_DISC_META_STRIDE) {
        for (let i = 0; i < rs.discMeta.length; i += NAPI_DISC_META_STRIDE) {
          discMetaMap.set(rs.discMeta[i]!, {
            lhid: rs.discMeta[i + 1]!,
            lht: rs.discMeta[i + 2]!,
            sx: rs.discMeta[i + 3]!,
            sy: rs.discMeta[i + 4]!,
            sxv: rs.discMeta[i + 5]!,
            syv: rs.discMeta[i + 6]!,
          });
        }
      }

      const swingMap = new Map<number, { b: number; p: [number, number]; l: number }>();
      if (rs.swings && rs.swings.length >= NAPI_SWING_STRIDE) {
        for (let i = 0; i < rs.swings.length; i += NAPI_SWING_STRIDE) {
          swingMap.set(rs.swings[i]!, {
            b: rs.swings[i + 1]!,
            p: [rs.swings[i + 2]!, rs.swings[i + 3]!],
            l: rs.swings[i + 4]!,
          });
        }
      }

      const discCount = rs.discs.length / NAPI_DISC_STRIDE;
      const nextDiscs: Array<PhysicsDisc | undefined> = [];
      for (let i = 0; i < discCount; i++) {
        const b = i * NAPI_DISC_STRIDE;
        const id = rs.discs[b]!;
        const prev = this.discs[id];
        const alive = rs.discs[b + 10] === 1;
        if (prev?.alive && !alive) this.deathCount++;
        const swing = swingMap.get(id);
        const meta = discMetaMap.get(id);
        nextDiscs[id] = {
          id,
          x: rs.discs[b + 1]!,
          y: rs.discs[b + 2]!,
          xv: rs.discs[b + 3]!,
          yv: rs.discs[b + 4]!,
          angle: rs.discs[b + 5]!,
          angularVelocity: rs.discs[b + 6]!,
          radius: rs.discs[b + 7]!,
          energy: rs.discs[b + 8]!,
          heavy: rs.discs[b + 9] === 1,
          alive,
          ds: rs.discs[b + 11]!,
          da: rs.discs[b + 12]!,
          vt: rs.discs[b + 13]!,
          lhid: meta?.lhid ?? prev?.lhid ?? -1,
          lht: meta?.lht ?? prev?.lht ?? 0,
          sx: meta?.sx ?? prev?.sx ?? rs.discs[b + 1]!,
          sy: meta?.sy ?? prev?.sy ?? rs.discs[b + 2]!,
          sxv: meta?.sxv ?? prev?.sxv ?? 0,
          syv: meta?.syv ?? prev?.syv ?? 0,
          ...(swing ? { swing } : {}),
        };
      }
      this.discs = nextDiscs;

      const bodyCount = rs.bodies.length / NAPI_BODY_STRIDE;
      for (let i = 0; i < bodyCount; i++) {
        const b = i * NAPI_BODY_STRIDE;
        const bid = rs.bodies[b]!;
        const target = this.physics.bodies[bid];
        if (target) {
          this.physics.bodies[bid] = {
            ...target,
            p: [rs.bodies[b + 1]!, rs.bodies[b + 2]!],
            a: rs.bodies[b + 3]!,
            lv: [rs.bodies[b + 4]!, rs.bodies[b + 5]!],
            av: rs.bodies[b + 6]!,
          };
        }
      }

      const projCount = rs.projectiles.length / NAPI_PROJECTILE_STRIDE;
      const nextProj: Array<PhysicsProjectile | undefined> = [];
      for (let i = 0; i < projCount; i++) {
        const b = i * NAPI_PROJECTILE_STRIDE;
        const pid = rs.projectiles[b]!;
        nextProj[pid] = {
          type: 'arrow',
          x: rs.projectiles[b + 1]!,
          y: rs.projectiles[b + 2]!,
          xv: rs.projectiles[b + 3]!,
          yv: rs.projectiles[b + 4]!,
          a: rs.projectiles[b + 5]!,
          av: rs.projectiles[b + 6]!,
          did: rs.projectiles[b + 7]!,
          fte: rs.projectiles[b + 8]!,
          team: rs.projectiles[b + 9]! as NativeTeam,
        };
      }
      this.projectiles = nextProj;

      if (rs.capZones) {
        const nextCapZones: NativeClassicCapZone[] = [];
        for (let i = 0; i < rs.capZones.length; i += NAPI_CAP_ZONE_STRIDE) {
          nextCapZones.push({
            ty: rs.capZones[i]!,
            p: rs.capZones[i + 1]!,
            l: rs.capZones[i + 2]!,
            i: rs.capZones[i + 3]!,
            o: rs.capZones[i + 4]!,
            ot: rs.capZones[i + 5]!,
            f: rs.capZones[i + 6]!,
          });
        }
        this.capZones = nextCapZones;
        this.hasInitCapZones = true;
      }

      if (rs.shrinkShapes) {
        const nextSs: Array<[number, number]> = [];
        for (let i = 0; i < rs.shrinkShapes.length; i += NAPI_SHRINK_STRIDE) {
          nextSs.push([rs.shrinkShapes[i]!, rs.shrinkShapes[i + 1]!]);
        }
        this.physics.ss = nextSs;
      }

      if (rs.aliveJoints && this.physics.joints.length > 0) {
        const aliveSet = new Set<number>(rs.aliveJoints);
        for (let ji = 0; ji < this.physics.joints.length; ji++) {
          if (this.physics.joints[ji] && !aliveSet.has(ji)) {
            this.physics.joints[ji] = undefined;
          }
        }
      }

      if (rs.matchComplete) {
        this.seed = (this.seed + 1) >>> 0;
        this.reset(true);
      }
      return this.snapshot();
    }

    const inputs: Record<number, number> = this.discs[0]?.alive ? { 0: this.inputBits } : {};
    const res = this.world.step(
      this.physics,
      this.discs,
      inputs,
      {
        simulate: true,
        quality: this.converted.quality,
        mode: this.mode,
        fly: this.converted.fly,
        noCollision: this.converted.noCollision,
        respawn: this.converted.respawn,
        teams: [this.team],
        teamCollision: this.team >= 2,
        knownPlayerIds: [0],
      },
      this.hasInitCapZones
        ? { capZones: this.capZones, projectiles: this.projectiles }
        : { authoredCapZones: this.converted.authoredCapZones, projectiles: this.projectiles },
    );

    this.physics = res.physics;
    this.discs = res.discs;
    this.projectiles = res.projectiles;
    this.capZones = res.capZones;
    this.hasInitCapZones = true;
    this.tickCount++;

    if (res.deaths.length > 0) {
      this.deathCount += res.deaths.length;
    }

    // Native Bonk.io round-end & restart conditions (mirrors native-session.ts):
    // 1. Capture zone completed (normal countdown finished or instant win).
    const captured =
      res.capZoneTeamGoals.length > 0 ||
      this.capZones.some((cz) => cz.ty === 1 && cz.l > 0 && cz.p >= cz.l);
    if (this.fte < 0 && captured) {
      this.fte = 90;
      this.endReason = 'captured';
    }

    // 2. Everyone is dead when respawn (settings.re) is disabled.
    const aliveCount = this.discs.filter((d) => d && d.alive).length;
    if (this.fte < 0 && !this.converted.respawn && aliveCount === 0) {
      this.fte = 90;
      this.endReason = 'all-dead';
    }

    // Advance the 90-tick (3s @ 30 TPS) post-round delay, then restart the map.
    if (this.fte >= 0) {
      if (this.fte === 0) {
        this.roundCount++;
        this.reset(true);
      } else {
        this.fte--;
      }
    }

    return this.snapshot();
  }

  snapshot(): CanvasSnapshot {
    const ppm = this.converted.ppm;
    const bodies: CanvasSnapshot['physics']['bodies'] = [];

    for (let i = 0; i < this.physics.bodies.length; i++) {
      const b = this.physics.bodies[i];
      if (!b) continue;
      const fxList: CanvasSnapshot['physics']['bodies'][number]['fx'] = [];
      for (const fxIdx of b.fx) {
        const fx = this.physics.fixtures[fxIdx];
        if (!fx) continue;
        const sh = this.physics.shapes[fx.sh];
        if (!sh) continue;
        const outSh: CanvasSnapshot['physics']['bodies'][number]['fx'][number]['sh'] = {
          type: sh.type,
          c: [sh.c[0], sh.c[1]],
          a: sh.a,
        };
        if (sh.type === 'bx') {
          outSh.w = sh.w;
          outSh.h = sh.h;
        } else if (sh.type === 'ci') {
          outSh.r = sh.r;
        } else if (sh.type === 'po') {
          outSh.v = sh.v.map((pt) => [pt[0], pt[1]]);
        } else if (sh.type === 'ch') {
          outSh.v = sh.v.map((pt) => [pt[0], pt[1]]);
          outSh.l = sh.l;
        }
        fxList.push({ i: fxIdx, f: fx.f, d: fx.d, np: fx.np, sh: outSh });
      }
      bodies.push({
        i,
        type: b.s.type,
        p: [Number(b.p[0].toFixed(4)), Number(b.p[1].toFixed(4))],
        a: Number(b.a.toFixed(4)),
        fx: fxList,
        fz: b.fz.on,
        ...(b.fz.on ? { fzVec: [b.fz.x, b.fz.y] as [number, number] } : {}),
      });
    }

    const joints: CanvasSnapshot['physics']['joints'] = [];
    for (let i = 0; i < this.physics.joints.length; i++) {
      const j = this.physics.joints[i];
      if (!j) continue;
      if (j.type === 'g') {
        joints.push({ i, type: 'g', ba: -1, bb: -1 });
      } else {
        const ax =
          j.type === 'rv' || j.type === 'd' || j.type === 'p' ? j.aa[0] : j.type === 'lpj' ? j.pax : j.sax;
        const ay =
          j.type === 'rv' || j.type === 'd' || j.type === 'p' ? j.aa[1] : j.type === 'lpj' ? j.pay : j.say;
        joints.push({ i, type: j.type, ba: j.ba, bb: j.bb, ax, ay });
      }
    }

    const d = this.discs[0];
    return {
      tick: this.tickCount,
      round: this.roundCount,
      fte: this.fte,
      endReason: this.endReason,
      respawn: this.converted.respawn,
      title: this.converted.title,
      author: this.converted.author,
      mapPath: this.mapPath,
      mode: this.mode,
      paused: this.paused,
      ppm,
      deaths: this.deathCount,
      physics: { bodies, joints, bro: [...this.physics.bro] },
      capZones: this.capZones.map((cz) => ({ i: cz.i, ty: cz.ty, p: cz.p, l: cz.l, o: cz.o })),
      team: this.team,
      chosenSpawnIndex: this.chosenSpawnIndex,
      spawns: this.converted.spawns.map((s) => ({
        x: (s.x + 365) / ppm,
        y: (s.y + 250) / ppm,
        priority: s.priority,
        ffa: s.ffa,
        red: s.red,
        blue: s.blue,
        green: s.green,
        yellow: s.yellow,
      })),
      disc: d
        ? {
            x: Number(d.x.toFixed(4)),
            y: Number(d.y.toFixed(4)),
            xv: Number(d.xv.toFixed(3)),
            yv: Number(d.yv.toFixed(3)),
            angle: Number(d.angle.toFixed(4)),
            radius: d.radius,
            energy: d.energy,
            heavy: d.heavy,
            alive: d.alive,
            ...(d.ds ? { ds: d.ds, da: d.da ?? 0 } : {}),
            ...(this.mode === 'sp' && !d.swing && (this.inputBits & 32) !== 0 ? { grappleMiss: true } : {}),
            swing: d.swing,
          }
        : null,
      projectiles: this.projectiles
        .filter((p): p is PhysicsProjectile => !!p)
        .map((p) => ({ x: Number(p.x.toFixed(4)), y: Number(p.y.toFixed(4)), a: Number(p.a.toFixed(4)) })),
    };
  }

  dispose(): void {
    this.world.dispose();
  }
}

export function listAvailableMaps(): string[] {
  const dirs = ['maps/top100', 'maps'];
  const out: string[] = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).sort()) {
      if (!name.toLowerCase().endsWith('.json') || name === 'manifest.json') continue;
      out.push(path.posix.join(dir, name));
    }
  }
  return out;
}

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function buildHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Bonk Canvas 2D Physics Runner</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#12151a;color:#e6edf3;font:13px/1.4 system-ui,-apple-system,sans-serif;overflow:hidden;height:100vh;display:flex;flex-direction:column}
  header{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#1a1f27;border-bottom:1px solid #2b323d;flex-wrap:wrap}
  header select,header button{background:#242b35;color:#e6edf3;border:1px solid #39424f;border-radius:6px;padding:5px 9px;font:inherit;cursor:pointer}
  header button:hover,header select:hover{border-color:#58a6ff}
  header button.active{background:#1f6feb;border-color:#58a6ff}
  #mapSelect{max-width:300px}
  .spacer{flex:1}
  .hud{font-family:ui-monospace,monospace;font-size:12px;color:#9fb0c4;display:flex;gap:12px}
  main{position:relative;flex:1;min-height:0}
  canvas{display:block;width:100%;height:100%;cursor:grab}
  canvas:active{cursor:grabbing}
  .help{position:absolute;bottom:10px;left:12px;background:rgba(18,21,26,0.82);border:1px solid #2b323d;border-radius:6px;padding:6px 10px;font-size:12px;color:#9fb0c4;pointer-events:none}
  .err{color:#ff7b72}
  .menu-wrap{position:relative}
  .menu{display:none;position:absolute;top:calc(100% + 6px);left:0;background:#1a1f27;border:1px solid #39424f;border-radius:8px;padding:8px 10px;min-width:210px;z-index:20;box-shadow:0 8px 24px rgba(0,0,0,0.45)}
  .menu.open{display:flex;flex-direction:column;gap:6px}
  .menu label{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;color:#e6edf3;user-select:none}
  .menu input{accent-color:#58a6ff;cursor:pointer}
</style>
</head>
<body>
<header>
  <strong>Bonk Canvas</strong>
  <select id="mapSelect" title="Select map"></select>
  <select id="modeSelect" title="Game mode">
    <option value="b">Classic (b)</option>
    <option value="sp">Grapple (sp)</option>
    <option value="bs">Bounce (bs)</option>
    <option value="ar">Arrows (ar)</option>
    <option value="ard">Death Arrows (ard)</option>
    <option value="v">VTOL (v)</option>
  </select>
  <select id="teamSelect" title="Team">
    <option value="1">FFA</option>
    <option value="2">Red</option>
    <option value="3">Blue</option>
    <option value="4">Green</option>
    <option value="5">Yellow</option>
  </select>
  <button id="pauseBtn">Pause</button>
  <button id="stepBtn">Step</button>
  <button id="resetBtn">Reset</button>
  <button id="camBtn">Fit Cam</button>
  <span class="menu-wrap">
    <button id="fxBtn" title="Toggle visual upgrades">Visuals ▾</button>
    <div id="fxMenu" class="menu">
      <label><input type="checkbox" id="fxPalette" checked> Bonk background</label>
      <label><input type="checkbox" id="fxClean" checked> Clean gameplay</label>
      <label><input type="checkbox" id="fxCap" checked> Cap-zone progress</label>
      <label><input type="checkbox" id="fxForce" checked> Force-zone arrows</label>
      <label><input type="checkbox" id="fxParticles" checked> Death particles</label>
      <label><input type="checkbox" id="fxStyle" checked> Styled disc &amp; grapple</label>
    </div>
  </span>
  <span class="spacer"></span>
  <span class="hud">
    <span id="meta">—</span>
    <span id="stats">tick 0 | deaths 0</span>
    <span id="err" class="err"></span>
  </span>
</header>
<main>
  <canvas id="c"></canvas>
  <div class="help">Move: <b>WASD / Arrows</b> · Heavy: <b>Shift / Space / X</b> · Grapple/Arrow: <b>Z / E</b> · Zoom: <b>Wheel</b> · Pan: <b>Drag</b> · Reset: <b>R</b></div>
</main>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const mapSelect = document.getElementById('mapSelect');
const modeSelect = document.getElementById('modeSelect');
const teamSelect = document.getElementById('teamSelect');
const pauseBtn = document.getElementById('pauseBtn');
const stepBtn = document.getElementById('stepBtn');
const resetBtn = document.getElementById('resetBtn');
const camBtn = document.getElementById('camBtn');
const fxBtn = document.getElementById('fxBtn');
const fxMenu = document.getElementById('fxMenu');
const metaEl = document.getElementById('meta');
const statsEl = document.getElementById('stats');
const errEl = document.getElementById('err');

const fx = {
  palette: true,
  clean: true,
  cap: true,
  force: true,
  particles: true,
  style: true,
};
const bindFx = (id, key) => {
  const el = document.getElementById(id);
  el.checked = fx[key];
  el.onchange = () => {
    fx[key] = el.checked;
    if (key === 'palette') { cachedBg = null; cachedArenaBg = null; }
    if (key === 'particles' && !fx.particles) particles.length = 0;
  };
};
bindFx('fxPalette', 'palette');
bindFx('fxClean', 'clean');
bindFx('fxCap', 'cap');
bindFx('fxForce', 'force');
bindFx('fxParticles', 'particles');
bindFx('fxStyle', 'style');
fxBtn.onclick = (e) => { e.stopPropagation(); fxMenu.classList.toggle('open'); };
window.addEventListener('click', (e) => { if (!fxMenu.contains(e.target) && e.target !== fxBtn) fxMenu.classList.remove('open'); });

let cachedBg = null;
let cachedBgW = 0;
let cachedBgH = 0;
let cachedArenaBg = null;
const particles = [];
let lastDiscPos = null;
let lastDeaths = 0;
let grappleExhausted = false;

function spawnDeathBurst(wx, wy, team) {
  if (!fx.particles) return;
  const teamColors = { 1: '#3b82f6', 2: '#ef4444', 3: '#3b82f6', 4: '#22c55e', 5: '#eab308' };
  const color = teamColors[team] || '#3b82f6';
  particles.push({ kind: 'ring', x: wx, y: wy, r: 0.9, maxR: 4.5, life: 0, maxLife: 0.45, color });
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
    const spd = 4 + Math.random() * 14;
    particles.push({
      kind: 'dot',
      x: wx, y: wy,
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      r: 0.18 + Math.random() * 0.22,
      life: 0, maxLife: 0.35 + Math.random() * 0.35,
      color: i % 3 === 0 ? '#ffffff' : color,
    });
  }
}

let prevSnap = null;
let snap = null;
let lastSnapTime = performance.now();
let tickIntervalMs = 1000 / 30;
let fpsFrames = 0;
let fpsLastTime = performance.now();
let renderFps = 0;
let cam = { cx: 365, cy: 250, zoom: 1.0 };
let autoFit = true;
let drag = null;
let lastBits = -1;
const keys = new Set();

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function getInterpolatedState(now) {
  if (!snap) return null;
  if (!prevSnap || snap.paused || prevSnap.tick >= snap.tick || prevSnap.mapPath !== snap.mapPath) {
    return snap;
  }
  const alpha = Math.max(0, Math.min(1, (now - lastSnapTime) / tickIntervalMs));
  const prevBodies = new Map();
  for (const b of prevSnap.physics.bodies) prevBodies.set(b.i, b);

  const bodies = snap.physics.bodies.map((b) => {
    const pb = prevBodies.get(b.i);
    if (!pb) return b;
    return {
      ...b,
      p: [lerp(pb.p[0], b.p[0], alpha), lerp(pb.p[1], b.p[1], alpha)],
      a: lerpAngle(pb.a, b.a, alpha),
    };
  });

  let disc = snap.disc;
  if (disc && prevSnap.disc && disc.alive && prevSnap.disc.alive) {
    const distSq = (disc.x - prevSnap.disc.x) ** 2 + (disc.y - prevSnap.disc.y) ** 2;
    // Skip interpolation across respawns / teleports.
    if (distSq < 16) {
      let da = disc.da;
      let ds = disc.ds;
      if (ds && prevSnap.disc.ds) {
        ds = lerp(prevSnap.disc.ds, ds, alpha);
        if (da !== undefined && prevSnap.disc.da !== undefined) {
          let diff = da - prevSnap.disc.da;
          while (diff > 180) diff -= 360;
          while (diff < -180) diff += 360;
          da = prevSnap.disc.da + diff * alpha;
        }
      }
      disc = {
        ...disc,
        x: lerp(prevSnap.disc.x, disc.x, alpha),
        y: lerp(prevSnap.disc.y, disc.y, alpha),
        angle: lerpAngle(prevSnap.disc.angle, disc.angle, alpha),
        ...(ds !== undefined ? { ds, da } : {}),
      };
    }
  }

  const projectiles = snap.projectiles.map((p, idx) => {
    const pp = prevSnap.projectiles[idx];
    if (!pp) return p;
    const dSq = (p.x - pp.x) ** 2 + (p.y - pp.y) ** 2;
    if (dSq > 16) return p;
    return { x: lerp(pp.x, p.x, alpha), y: lerp(pp.y, p.y, alpha), a: lerpAngle(pp.a, p.a, alpha) };
  });

  return {
    ...snap,
    physics: { ...snap.physics, bodies },
    disc,
    projectiles,
  };
}

function acceptSnapshot(next, resetInterp = false) {
  const now = performance.now();
  if (resetInterp || !snap || next.mapPath !== snap.mapPath || next.mode !== 'sp') {
    grappleExhausted = false;
  } else if (next.disc && next.disc.alive) {
    if (next.disc.energy <= 20) grappleExhausted = true;
    else if (next.disc.energy >= 500) grappleExhausted = false;
  }
  if (fx.particles) {
    if (resetInterp || !snap || next.mapPath !== snap.mapPath) {
      particles.length = 0;
      lastDeaths = next.deaths;
      lastDiscPos = next.disc ? [next.disc.x, next.disc.y] : null;
    } else {
      if (next.deaths > lastDeaths && lastDiscPos) {
        spawnDeathBurst(lastDiscPos[0], lastDiscPos[1], next.team);
      }
      lastDeaths = next.deaths;
      if (next.disc && next.disc.alive) lastDiscPos = [next.disc.x, next.disc.y];
    }
  } else {
    lastDeaths = next.deaths;
  }
  if (resetInterp || !snap || next.tick < snap.tick || next.mapPath !== snap.mapPath) {
    prevSnap = next;
  } else if (next.tick > snap.tick) {
    const dt = now - lastSnapTime;
    if (dt >= 5 && dt <= 250) {
      tickIntervalMs = tickIntervalMs * 0.8 + dt * 0.2;
    }
    prevSnap = snap;
  }
  snap = next;
  lastSnapTime = now;
  updateHud();
}

function hexColor(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '#4f7cac';
  return '#' + (n & 0xffffff).toString(16).padStart(6, '0');
}

function fitCamera() {
  if (!snap) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const ppm = snap.ppm;
  cam.cx = 365;
  cam.cy = 250;
  cam.zoom = Math.min((w * 0.96) / 730, (h * 0.94) / 500);
  autoFit = false;
}

let lastDrawTime = performance.now();
let userMovedCam = false;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
  canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!userMovedCam && snap) fitCamera();
}
window.addEventListener('resize', resize);
resize();

function worldToScreen(wx, wy, ppm) {
  const px = wx * ppm, py = wy * ppm;
  return [
    (px - cam.cx) * cam.zoom + canvas.clientWidth / 2,
    (py - cam.cy) * cam.zoom + canvas.clientHeight / 2,
  ];
}

function draw(now) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (fx.palette) {
    if (!cachedBg || cachedBgW !== w || cachedBgH !== h) {
      cachedBg = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.15, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      cachedBg.addColorStop(0, '#2a3d4b');
      cachedBg.addColorStop(1, '#1a2730');
      cachedBgW = w;
      cachedBgH = h;
    }
    ctx.fillStyle = cachedBg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#12151a';
    ctx.fillRect(0, 0, w, h);
  }

  const view = getInterpolatedState(now);
  if (!view) return;
  if (autoFit) fitCamera();
  const ppm = view.ppm;

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);

  // Strict 730x500 native map viewport clip in Clean Gameplay mode
  // (prevents oversized backgrounds/win zones from bleeding outside the arena).
  const arenaFill = fx.palette ? '#2c3e50' : '#1b222c';
  if (fx.clean) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 730, 500);
    ctx.clip();
    ctx.fillStyle = arenaFill;
    ctx.fillRect(0, 0, 730, 500);
  } else {
    ctx.fillStyle = arenaFill;
    ctx.fillRect(0, 0, 730, 500);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5 / cam.zoom;
    ctx.strokeRect(0, 0, 730, 500);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1 / cam.zoom;
    for (let x = 0; x <= 730; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 500); ctx.stroke(); }
    for (let y = 0; y <= 500; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(730, y); ctx.stroke(); }
  }

  const bodyMap = new Map();
  for (const b of view.physics.bodies) bodyMap.set(b.i, b);

  const capMap = fx.cap ? new Map(view.capZones.map(c => [c.i, c])) : null;
  const capSet = capMap ? null : new Set(view.capZones.map(c => c.i));

  // Bodies in NATIVE body render order: bro[0] is on TOP, bro[last] is BACK (background).
  const order = view.physics.bro.length > 0 ? view.physics.bro : view.physics.bodies.map(b => b.i);
  for (let oi = order.length - 1; oi >= 0; oi--) {
    const bi = order[oi];
    const b = bodyMap.get(bi);
    if (!b) continue;
    ctx.save();
    ctx.translate(b.p[0] * ppm, b.p[1] * ppm);
    ctx.rotate(b.a);

    for (const fxItem of b.fx) {
      const sh = fxItem.sh;
      const cz = capMap ? capMap.get(fxItem.i) : null;
      const isCap = cz ? true : (capSet ? capSet.has(fxItem.i) : false);
      ctx.save();
      if (sh.type !== 'po' && sh.type !== 'ch') {
        ctx.translate(sh.c[0] * ppm, sh.c[1] * ppm);
        ctx.rotate(sh.a);
      }
      ctx.fillStyle = hexColor(fxItem.f);
      // Native Bonk.io draws noPhysics (np) fixtures solid (alpha 1.0).
      ctx.globalAlpha = 1.0;

      if (sh.type === 'bx') {
        const bw = (sh.w || 0) * ppm, bh = (sh.h || 0) * ppm;
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
        if (cz && cz.l > 0 && cz.p > 0) {
          const frac = Math.min(1, cz.p / cz.l);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(-bw / 2, bh / 2 - bh * frac, bw, bh * frac);
        }
        if ((!fx.clean && fxItem.d) || (isCap && (!fx.clean || (cz && cz.p > 0)))) {
          ctx.strokeStyle = fxItem.d ? '#ff4d4f' : '#3fb950';
          ctx.lineWidth = (cz && cz.p > 0 ? 3.5 : 2.5) / cam.zoom;
          ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        }
      } else if (sh.type === 'ci') {
        const cr = (sh.r || 0) * ppm;
        ctx.beginPath();
        ctx.arc(0, 0, cr, 0, Math.PI * 2);
        ctx.fill();
        if (cz && cz.l > 0 && cz.p > 0) {
          const frac = Math.min(1, cz.p / cz.l);
          ctx.beginPath();
          ctx.arc(0, 0, cr * frac, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, 0, cr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5 / cam.zoom;
          ctx.stroke();
        }
        if ((!fx.clean && fxItem.d) || (isCap && (!fx.clean || (cz && cz.p > 0)))) {
          ctx.strokeStyle = fxItem.d ? '#ff4d4f' : '#3fb950';
          ctx.lineWidth = 2.5 / cam.zoom;
          ctx.stroke();
        }
      } else if ((sh.type === 'po' || sh.type === 'ch') && sh.v && sh.v.length > 0) {
        ctx.beginPath();
        sh.v.forEach((pt, idx) => {
          const px = pt[0] * ppm, py = pt[1] * ppm;
          if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        if (sh.type === 'po' || sh.l) ctx.closePath();
        if (sh.type === 'po') ctx.fill();
        else { ctx.strokeStyle = hexColor(fxItem.f); ctx.lineWidth = 2 / cam.zoom; ctx.stroke(); }
        if (sh.type === 'po' && ((!fx.clean && fxItem.d) || (isCap && (!fx.clean || (cz && cz.p > 0))))) {
          ctx.strokeStyle = fxItem.d ? '#ff4d4f' : (cz && cz.p > 0 ? '#ffffff' : '#3fb950');
          ctx.lineWidth = (cz && cz.p > 0 ? 3.5 : 2.5) / cam.zoom;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (fx.force && b.fz && b.fzVec) {
      const fxX = b.fzVec[0], fxY = b.fzVec[1];
      const mag = Math.hypot(fxX, fxY);
      if (mag > 0.001) {
        const ang = Math.atan2(fxY, fxX);
        const len = Math.min(28, 10 + mag * 0.45);
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2 / cam.zoom;
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.lineTo(len * 0.5, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(len * 0.5 + 4, 0);
        ctx.lineTo(len * 0.5 - 4, -4);
        ctx.lineTo(len * 0.5 - 4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (!fx.clean && b.fz) {
      ctx.strokeStyle = '#d29922';
      ctx.lineWidth = 1.5 / cam.zoom;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Spawns & Joints overlays (drawn on top of map bodies when Clean Gameplay is OFF)
  if (!fx.clean) {
    view.spawns.forEach((sp, idx) => {
      const sx = sp.x * ppm, sy = sp.y * ppm;
      const isActive = idx === view.chosenSpawnIndex;
      const tags = [];
      if (sp.ffa) tags.push('#cbd5e1');
      if (sp.red) tags.push('#ef4444');
      if (sp.blue) tags.push('#3b82f6');
      if (sp.green) tags.push('#22c55e');
      if (sp.yellow) tags.push('#eab308');
      if (tags.length === 0) tags.push('#64748b');

      const baseR = isActive ? 10 : 7;
      if (isActive) {
        ctx.beginPath();
        ctx.arc(sx, sy, baseR + 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.5 / cam.zoom;
        ctx.stroke();
      }
      const seg = (Math.PI * 2) / tags.length;
      tags.forEach((col, ti) => {
        ctx.beginPath();
        ctx.arc(sx, sy, baseR, ti * seg, (ti + 1) * seg);
        ctx.strokeStyle = col;
        ctx.globalAlpha = isActive ? 0.95 : 0.55;
        ctx.lineWidth = (isActive ? 2.5 : 1.75) / cam.zoom;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2 / cam.zoom;
    for (const j of view.physics.joints) {
      const ba = bodyMap.get(j.ba), bb = bodyMap.get(j.bb);
      if (ba && bb) {
        ctx.beginPath();
        ctx.moveTo(ba.p[0] * ppm, ba.p[1] * ppm);
        ctx.lineTo(bb.p[0] * ppm, bb.p[1] * ppm);
        ctx.stroke();
      } else if (ba && j.ax !== undefined && j.ay !== undefined) {
        ctx.beginPath();
        ctx.moveTo(ba.p[0] * ppm, ba.p[1] * ppm);
        ctx.lineTo(j.ax * ppm, j.ay * ppm);
        ctx.stroke();
      }
    }
  }

  // Grapple rope
  const d = view.disc;
  if (d && d.swing) {
    const b = bodyMap.get(d.swing.b);
    if (b) {
      const cos = Math.cos(b.a), sin = Math.sin(b.a);
      const ax = (b.p[0] + cos * d.swing.p[0] - sin * d.swing.p[1]) * ppm;
      const ay = (b.p[1] + sin * d.swing.p[0] + cos * d.swing.p[1]) * ppm;
      if (fx.style) {
        // Matches Bonk.io screenshot: sleek grey rope + hollow grey anchor ring (world-space width).
        ctx.strokeStyle = 'rgba(155,155,155,0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(d.x * ppm, d.y * ppm);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ax, ay, 3.8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(165,165,165,0.9)';
        ctx.lineWidth = 1.9;
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2 / cam.zoom;
        ctx.beginPath();
        ctx.moveTo(d.x * ppm, d.y * ppm);
        ctx.lineTo(ax, ay);
        ctx.stroke();
      }
    }
  }

  // Projectiles (arrows)
  for (const p of view.projectiles) {
    ctx.save();
    ctx.translate(p.x * ppm, p.y * ppm);
    ctx.rotate(p.a);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-0.5 * ppm, -0.15 * ppm, 1.0 * ppm, 0.3 * ppm);
    ctx.restore();
  }

  // Player disc (colored by Bonk.io team)
  if (d && d.alive) {
    const teamColors = { 1: '#3b82f6', 2: '#ef4444', 3: '#3b82f6', 4: '#22c55e', 5: '#eab308' };
    const dx = d.x * ppm, dy = d.y * ppm, r = d.radius * ppm;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(d.angle);
    if (fx.style) {
      const mode = view.mode;
      const energy = Math.max(0, Math.min(1000, d.energy));
      const isArrowMode = mode === 'ar' || mode === 'ard';
      const isGrappleMode = mode === 'sp';
      const isVtolMode = mode === 'v';
      const fillCol = teamColors[view.team] || '#3b82f6';

      // VTOL side wings (drawn behind disc, rotating with disc angle)
      if (isVtolMode) {
        const wingColors = { 1: '#1d4ed8', 2: '#3f0e0e', 3: '#1d4ed8', 4: '#14532d', 5: '#713f12' };
        ctx.fillStyle = wingColors[view.team] || '#3f0e0e';
        ctx.fillRect(-r * 1.24, -r * 0.2, r * 2.48, r * 0.4);
      }

      // Disc body
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = fillCol;
      ctx.fill();

      // Subtle inner bevel highlight
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.18, r * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();

      // Exact Bonk.io outer ring states (unrotated for radial recharge arcs)
      ctx.rotate(-d.angle);
      const lw = r * 0.16;
      const ringR = r + lw * 0.5;
      ctx.lineWidth = lw;

      // Grapple range circle (matches Bonk.io: only when server confirms nothing to grapple to)
      if (isGrappleMode && !d.swing && d.grappleMiss) {
        ctx.beginPath();
        ctx.arc(0, 0, 10 * ppm, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(200,200,200,0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (isArrowMode) {
        if (d.heavy) {
          // Heavy in Arrows does not run out: solid bright white ring
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.95)';
          ctx.stroke();
        } else if (energy >= 500) {
          // Arrow ready: subtle translucent grey-white full ring
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(200,200,200,0.45)';
          ctx.stroke();
        } else {
          // Arrow recharge: clockwise arc from top (-pi/2)
          const frac = Math.max(0.02, energy / 500);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.strokeStyle = 'rgba(200,200,200,0.5)';
          ctx.stroke();
        }
      } else if (isGrappleMode) {
        if (d.swing && energy >= 990) {
          // Active grapple at full energy: solid bright white ring
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.95)';
          ctx.stroke();
        } else if (d.swing && energy > 20) {
          // Active grapple draining: clockwise arc from top (-pi/2)
          const frac = Math.max(0.02, energy / 1000);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.strokeStyle = 'rgba(210,210,210,0.58)';
          ctx.stroke();
        } else if (grappleExhausted || energy <= 20 || (!d.swing && d.grappleMiss)) {
          // Exhausted (stays red until energy >= 500) or holding grapple out of range: muted red full ring
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(185,68,68,0.88)';
          ctx.stroke();
        } else if (d.heavy) {
          // Heavy + Grapple: bright white full ring
          const alpha = 0.35 + 0.6 * (energy / 1000);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,' + alpha.toFixed(3) + ')';
          ctx.stroke();
        } else if (energy < 500) {
          // Grapple recharge: clockwise arc from top (-pi/2)
          const frac = Math.max(0.02, energy / 500);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.strokeStyle = 'rgba(200,200,200,0.5)';
          ctx.stroke();
        } else {
          // Grapple ready, no heavy: subtle translucent grey-white full ring
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(200,200,200,0.42)';
          ctx.stroke();
        }
      } else {
        // Simple (b, bs) & VTOL (v): NO ring when not heavy!
        if (d.heavy) {
          const alpha = 0.32 + 0.63 * (energy / 1000);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,' + alpha.toFixed(3) + ')';
          ctx.stroke();
        }
      }
      ctx.rotate(d.angle);

      // Bonk.io Arrows bow draw: fixed bow & tracer; only string & arrow pull back.
      if (isArrowMode && d.ds && d.ds > 0) {
        const aimRad = ((d.da || 0) * Math.PI) / 180;
        const frac = Math.max(0, Math.min(1, d.ds / 30));
        const bowX = r * 1.1;
        const bowHalfSpan = r * 1.55;
        const tipX = bowX - r * 0.34;
        const pullX = r * (0.12 - 1.75 * frac);

        ctx.save();
        ctx.rotate(-d.angle + aimRad);

        // Fixed-length aim guideline extending forward along aim direction
        ctx.strokeStyle = 'rgba(200,200,200,0.45)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 5.2, 0);
        ctx.stroke();

        // Bowstring (top tip -> pulled arrow nock -> bottom tip)
        ctx.strokeStyle = 'rgba(225,225,225,0.65)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(tipX, -bowHalfSpan);
        ctx.lineTo(pullX, 0);
        ctx.lineTo(tipX, bowHalfSpan);
        ctx.stroke();

        // Curved recurve bow (#e5e5d2) with outward tip curls
        ctx.strokeStyle = '#e5e5d2';
        ctx.lineWidth = r * 0.17;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tipX - r * 0.06, -bowHalfSpan - r * 0.04);
        ctx.quadraticCurveTo(tipX + r * 0.18, -bowHalfSpan * 0.92, bowX + r * 0.2, -bowHalfSpan * 0.55);
        ctx.quadraticCurveTo(bowX + r * 0.34, 0, bowX + r * 0.2, bowHalfSpan * 0.55);
        ctx.quadraticCurveTo(tipX + r * 0.18, bowHalfSpan * 0.92, tipX - r * 0.06, bowHalfSpan + r * 0.04);
        ctx.stroke();

        // Dark-red arrow shaft pulling out the back of the disc with draw strength
        const arrowLen = r * 1.1;
        ctx.fillStyle = '#3d0909';
        ctx.fillRect(pullX, -r * 0.2, arrowLen, r * 0.4);

        ctx.restore();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = teamColors[view.team] || '#3b82f6';
      ctx.fill();
      ctx.lineWidth = (d.heavy ? 4 : 2) / cam.zoom;
      ctx.strokeStyle = d.heavy ? '#f97316' : '#ffffff';
      ctx.stroke();
    }
    // Orientation indicator (hidden in Styled mode to match Bonk.io)
    if (!fx.style) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.85, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5 / cam.zoom;
      ctx.stroke();
    }
    ctx.restore();

    // Energy bar above disc (only in unstyled debug mode; Styled mode uses the ring)
    if (!fx.style && d.energy < 1000) {
      const bw = r * 2.2, bh = 3.5 / cam.zoom;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(dx - bw / 2, dy - r - 8 / cam.zoom, bw, bh);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(dx - bw / 2, dy - r - 8 / cam.zoom, bw * Math.max(0, d.energy / 1000), bh);
    }
  }

  // Death burst particles (completely skipped when fx.particles is OFF)
  const frameDt = Math.min(0.05, Math.max(0.001, (now - lastDrawTime) / 1000));
  lastDrawTime = now;
  if (fx.particles && particles.length > 0) {
    const dt = frameDt;
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) { particles.splice(i, 1); continue; }
      const t = pt.life / pt.maxLife;
      ctx.globalAlpha = 1 - t;
      if (pt.kind === 'ring') {
        const rr = (pt.r + (pt.maxR - pt.r) * t) * ppm;
        ctx.beginPath();
        ctx.arc(pt.x * ppm, pt.y * ppm, rr, 0, Math.PI * 2);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = (3.5 * (1 - t)) / cam.zoom;
        ctx.stroke();
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        ctx.beginPath();
        ctx.arc(pt.x * ppm, pt.y * ppm, pt.r * ppm * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  if (fx.clean) {
    ctx.restore(); // end 730x500 viewport clip
  }

  ctx.restore();

  // Round-end restart banner (matches native 90-tick / 3s fte countdown)
  if (snap.fte >= 0) {
    const label = snap.endReason === 'captured' ? 'CAPTURED' : 'EVERYONE DIED';
    const secs = (snap.fte / 30).toFixed(1);
    ctx.save();
    ctx.fillStyle = 'rgba(18, 21, 26, 0.72)';
    const bw = 280, bh = 58;
    const bx = (w - bw) / 2, by = 22;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = snap.endReason === 'captured' ? '#3fb950' : '#ff4d4f';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#e6edf3';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, w / 2, by + 26);
    ctx.fillStyle = '#9fb0c4';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText('Restarting in ' + secs + 's...', w / 2, by + 46);
    ctx.restore();
  }
}

function loop(now) {
  fpsFrames++;
  if (now - fpsLastTime >= 500) {
    renderFps = Math.round((fpsFrames * 1000) / (now - fpsLastTime));
    fpsFrames = 0;
    fpsLastTime = now;
    if (snap) updateHud();
  }
  draw(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function computeBits() {
  let b = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) b |= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) b |= 2;
  if (keys.has('ArrowUp') || keys.has('KeyW')) b |= 4;
  if (keys.has('ArrowDown') || keys.has('KeyS')) b |= 8;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space') || keys.has('KeyX')) b |= 16;
  if (keys.has('KeyZ') || keys.has('KeyE')) b |= 32;
  return b;
}

function sendInput() {
  const bits = computeBits();
  if (bits === lastBits) return;
  lastBits = bits;
  fetch('/api/input', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ bits }),
  }).catch(() => {});
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR') { sendControl('reset'); return; }
  keys.add(e.code);
  sendInput();
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  sendInput();
});
window.addEventListener('blur', () => { keys.clear(); sendInput(); });

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  userMovedCam = true;
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  cam.zoom = Math.min(8, Math.max(0.15, cam.zoom * factor));
}, { passive: false });
canvas.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: cam.cx, cy: cam.cy }; });
window.addEventListener('mousemove', (e) => {
  if (!drag) return;
  userMovedCam = true;
  cam.cx = drag.cx - (e.clientX - drag.x) / cam.zoom;
  cam.cy = drag.cy - (e.clientY - drag.y) / cam.zoom;
});
window.addEventListener('mouseup', () => { drag = null; });

async function sendControl(action, extra = {}) {
  errEl.textContent = '';
  try {
    const res = await fetch('/api/control', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...extra }),
    });
    const j = await res.json();
    if (!res.ok) errEl.textContent = j.error || 'Error';
    else if (j.snapshot) acceptSnapshot(j.snapshot, action === 'reset' || action === 'mode');
  } catch (e) { errEl.textContent = String(e); }
}

pauseBtn.onclick = () => sendControl(snap?.paused ? 'resume' : 'pause');
stepBtn.onclick = () => sendControl('step');
resetBtn.onclick = () => sendControl('reset');
camBtn.onclick = () => { userMovedCam = false; fitCamera(); };
modeSelect.onchange = () => sendControl('mode', { mode: modeSelect.value });
teamSelect.onchange = () => sendControl('team', { team: Number(teamSelect.value) });
mapSelect.onchange = async () => {
  errEl.textContent = '';
  try {
    const res = await fetch('/api/load', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ map: mapSelect.value, mode: modeSelect.value }),
    });
    const j = await res.json();
    if (!res.ok) errEl.textContent = j.error || 'Load failed';
    else { autoFit = true; acceptSnapshot(j.snapshot, true); }
  } catch (e) { errEl.textContent = String(e); }
};

function updateHud() {
  if (!snap) return;
  pauseBtn.textContent = snap.paused ? 'Resume' : 'Pause';
  pauseBtn.classList.toggle('active', !!snap.paused);
  modeSelect.value = snap.mode;
  teamSelect.value = String(snap.team || 1);
  metaEl.textContent = snap.title + ' by ' + snap.author;
  statsEl.textContent = renderFps + ' fps | ' + (snap.actualTps ?? 30) + ' tps | round ' + (snap.round ?? 1) + ' | tick ' + snap.tick + ' | deaths ' + snap.deaths + (snap.respawn ? ' | re:on' : ' | re:off');
}

fetch('/api/maps').then(r => r.json()).then(data => {
  for (const m of data.maps) {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    if (m === data.current) opt.selected = true;
    mapSelect.appendChild(opt);
  }
});

const es = new EventSource('/events');
es.onmessage = (e) => {
  acceptSnapshot(JSON.parse(e.data));
};
</script>
</body>
</html>`;
}

function loadMapFile(mapPath: string): RunnerConvertedMap {
  const raw = JSON.parse(fs.readFileSync(mapPath, 'utf8')) as Record<string, unknown>;
  return convertMapForRunner(raw, path.basename(mapPath));
}

async function main(): Promise<void> {
  const rawArgv = process.argv.slice(2);
  const useRust = rawArgv.includes('--rust');
  const args = parseArgs(rawArgv.filter((a) => a !== '--rust'));
  const port = parsePositiveIntArg(args.port, 4174, 'port');
  const tps = parsePositiveIntArg(args.fps, 30, 'fps');
  const allMaps = listAvailableMaps();

  const initialMap = args.map || allMaps[0];
  if (!initialMap || !fs.existsSync(initialMap)) {
    throw new Error(`Map not found: ${initialMap ?? '(none)'}. Pass --map <path>`);
  }

  const modeArg = args.mode ? asMode(args.mode) : undefined;
  let currentMapPath = initialMap.replace(/\\/g, '/');
  const sim = new CanvasSimulation(currentMapPath, loadMapFile(currentMapPath), modeArg, useRust);

  const clients = new Set<http.ServerResponse>();
  let serverTps = tps;
  let tpsWindowStart = performance.now();
  let tpsWindowTicks = 0;

  const broadcast = (snap: CanvasSnapshot) => {
    const payload = `data: ${JSON.stringify({ ...snap, actualTps: serverTps })}\n\n`;
    for (const res of clients) {
      res.write(payload);
    }
  };

  // High-precision drift-free tick loop (zero physics changes).
  // Sleeps via setTimeout until ~16 ms before the deadline (beyond Windows'
  // 15.625 ms timer quantum), then finishes the final slice with setImmediate
  // for sub-millisecond cadence (~30.000 TPS, <1 ms jitter).
  const stepMs = 1000 / tps;
  let nextTickAt = performance.now() + stepMs;
  let stopped = false;
  let pendingTimeout: NodeJS.Timeout | null = null;
  let pendingImmediate: NodeJS.Immediate | null = null;

  const scheduleNext = (delayMs?: number) => {
    if (stopped) return;
    if (delayMs !== undefined && delayMs > 0) {
      pendingTimeout = setTimeout(tickLoop, delayMs);
    } else {
      pendingImmediate = setImmediate(tickLoop);
    }
  };

  const tickLoop = () => {
    pendingTimeout = null;
    pendingImmediate = null;
    if (stopped) return;

    const now = performance.now();
    if (sim.paused || clients.size === 0) {
      nextTickAt = now + stepMs;
      tpsWindowStart = now;
      tpsWindowTicks = 0;
      scheduleNext(16);
      return;
    }

    const rem = nextTickAt - now;
    if (rem > 16) {
      scheduleNext(Math.max(1, Math.floor(rem - 16)));
      return;
    }
    if (rem > 0) {
      scheduleNext(0);
      return;
    }

    // Prevent spiral of death after a long stall or breakpoint.
    if (now - nextTickAt > stepMs * 6) {
      nextTickAt = now;
    }
    let steps = 0;
    while (performance.now() >= nextTickAt && steps < 5) {
      try {
        const snap = sim.step();
        tpsWindowTicks++;
        const tNow = performance.now();
        if (tNow - tpsWindowStart >= 1000) {
          serverTps = Number(((tpsWindowTicks * 1000) / (tNow - tpsWindowStart)).toFixed(1));
          tpsWindowStart = tNow;
          tpsWindowTicks = 0;
        }
        broadcast(snap);
      } catch (err) {
        console.error('[canvas-runner] step error:', err);
        sim.paused = true;
        broadcast(sim.snapshot());
        break;
      }
      nextTickAt += stepMs;
      steps++;
    }

    const nextRem = nextTickAt - performance.now();
    if (nextRem > 16) {
      scheduleNext(Math.max(1, Math.floor(nextRem - 16)));
    } else {
      scheduleNext(0);
    }
  };
  scheduleNext(Math.max(1, Math.floor(stepMs - 16)));

  const html = buildHtml();

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? '/';
    if (req.method === 'GET' && url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && url === '/api/maps') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ maps: allMaps, current: currentMapPath }));
      return;
    }
    if (req.method === 'GET' && url === '/events') {
      res.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      });
      clients.add(res);
      res.write(`data: ${JSON.stringify(sim.snapshot())}\n\n`);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (req.method === 'POST' && url === '/api/input') {
      const body = await readJsonBody(req);
      const bits = Number(body.bits);
      if (Number.isInteger(bits) && bits >= 0 && bits <= 63) {
        sim.inputBits = bits;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
      return;
    }
    if (req.method === 'POST' && url === '/api/control') {
      const body = await readJsonBody(req);
      const action = String(body.action ?? '');
      try {
        if (action === 'pause') sim.paused = true;
        else if (action === 'resume') sim.paused = false;
        else if (action === 'reset') sim.reset();
        else if (action === 'step') sim.step();
        else if (action === 'mode') {
          sim.mode = asMode(body.mode);
          sim.reset();
        } else if (action === 'team') {
          const t = Number(body.team);
          if (t === 1 || t === 2 || t === 3 || t === 4 || t === 5) {
            sim.team = t;
            sim.reset();
          }
        }
        const snap = sim.snapshot();
        broadcast(snap);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, snapshot: snap }));
      } catch (err) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
      }
      return;
    }
    if (req.method === 'POST' && url === '/api/load') {
      const body = await readJsonBody(req);
      const target = String(body.map ?? '');
      if (!target || !allMaps.includes(target) || !fs.existsSync(target)) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: `Unknown map: ${target}` }));
        return;
      }
      try {
        const converted = loadMapFile(target);
        currentMapPath = target;
        const m = body.mode ? asMode(body.mode) : undefined;
        sim.load(currentMapPath, converted, m);
        sim.paused = false;
        const snap = sim.snapshot();
        broadcast(snap);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, snapshot: snap }));
      } catch (err) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
      }
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  process.on('SIGINT', () => {
    stopped = true;
    if (pendingTimeout) clearTimeout(pendingTimeout);
    if (pendingImmediate) clearImmediate(pendingImmediate);
    sim.dispose();
    server.close(() => process.exit(0));
  });

  server.listen(port, '127.0.0.1', () => {
    const engine = useRust ? 'Rust (bonk_napi)' : 'TypeScript';
    console.log(`Bonk Canvas 2D Physics Runner [${engine}]: http://127.0.0.1:${port} (map: ${currentMapPath}, mode: ${sim.mode})`);
  });
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
