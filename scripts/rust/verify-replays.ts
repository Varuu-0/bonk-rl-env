/**
 * Real-world Bonk.io replay parity & stress verifier using public Bonkverse replays.
 *
 * Fetches (and caches) real human replays across all 7 modes (b, bs, sp, ar, ard, v, f),
 * decodes their binary `inputs` stream (`u16 BE count` + `count * 7B (u16 pid, u32 tick, u8 bits)`),
 * and checks 0-bit TS <-> Rust (`bonk_napi`) parity across every tick from `startingState` to `es`.
 *
 * When `--alpha2s` is passed, runs 3-way verification (`alpha2s.raw.js` <-> TypeScript <-> Rust)
 * against the hash-pinned original client spans via `validation/native/raw-physics-oracle.cjs`
 * and `validation/native/raw-football-oracle.cjs` (fails closed with exit code 2 if any pinned
 * artifact is missing).
 *
 * Performance features:
 *   1. Parallel worker processes (`--workers=N`, default min(8, CPUs)) on cache misses.
 *   2. Per-tick IEEE-754 bit-exact hash caches:
 *      - TS mode:      `<cacheDir>/ts_hashes/*.tsh` (`TSH2`)
 *      - alpha2s mode: `<cacheDir>/alpha2s_hashes/*.a2h` (`A2H1`)
 *      Any hash mismatch automatically re-runs that single replay in live lockstep to pinpoint
 *      the exact diverging field.
 *
 * Usage:
 *   npx tsx scripts/rust/verify-replays.ts [--per-mode=15] [--cache-dir=<dir>] [--offline] [--workers=8] [--no-ts-cache] [--alpha2s] [--raw=<path>] [--box2d=<path>] [--safe-trig=<path>]
 */
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  createRustClassicWorld,
  createRustFootballSessionFromState,
  NAPI_BODY_STRIDE,
  NAPI_DISC_STRIDE,
  NAPI_FOOTBALL_DISC_STRIDE,
  NAPI_PROJECTILE_STRIDE,
} from '../../src/core/bonk-napi';
import {
  createFootballPhysics,
  type FootballInput,
  type FootballPlayer,
  type FootballState,
} from '../../src/core/football-physics';
import {
  createNativeClassicWorld,
  type NativeClassicCapZone,
  type NativeClassicWorldOptions,
} from '../../src/core/native-classic-world';
import type { NativeMapPhysics } from '../../src/core/native-map-codec';
import type { PhysicsDisc, PhysicsProjectile } from '../../src/core/native-physics-world';

const ROOT = path.resolve(__dirname, '../..');
const MODES = ['b', 'bs', 'sp', 'ar', 'ard', 'v', 'f'] as const;
const HASH_MAGIC = 0x54534832; // "TSH2"
const ALPHA2S_HASH_MAGIC = 0x41324831; // "A2H1"
const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK64 = 0xffffffffffffffffn;

type Bucket =
  | 'PASS_TS_RS_0BIT'
  | 'PASS_ALPHA2S_TS_RS_0BIT'
  | 'PASS_TS_STRESS_ONLY'
  | 'SKIP_ADMIN_INPUTS'
  | 'SKIP_BAD_INPUT_HEADER'
  | 'SKIP_EMPTY_PLAYERS'
  | 'CRASH_TS'
  | 'CRASH_RS'
  | 'CRASH_ALPHA2S'
  | 'NAN_OR_INF'
  | 'MISMATCH_TS_RS'
  | 'MISMATCH_ALPHA2S';

interface DecodedInputEvent {
  pid: number;
  tick: number;
  bits: number;
}

interface AdminInputEvent {
  playersLeft?: number[];
  playersJoined?: Array<{ id: number; t: number }>;
  pc?: number;
}

interface ReplayFailure {
  bucket: Bucket;
  mode: string;
  cycle: number;
  id: number;
  url: string;
  detail: string;
}

interface WorkerSummary {
  countsByMode: Record<string, Record<Bucket, number>>;
  failures: ReplayFailure[];
  totalSteps: number;
  cacheHits: number;
  cacheMisses: number;
}

interface ArgConfig {
  perMode: number;
  cacheDir: string;
  offline: boolean;
  workers: number;
  noTsCache: boolean;
  workerIdx: number | null;
  alpha2s: boolean;
  uniqueMaps: boolean;
  rawPath: string;
  box2dPath: string;
  safeTrigPath: string;
}

interface CachedHashes {
  steps: number;
  hashes: Uint32Array;
}

interface ClassicOracleLike {
  step(...args: unknown[]): any;
  dispose(): void;
}

interface FootballOracleLike {
  step(...args: unknown[]): any;
  dispose(): void;
}

const requireCjs = createRequire(__filename);
let cachedClassicOracle: ClassicOracleLike | null = null;
let cachedFootballOracle: FootballOracleLike | null = null;

function getClassicOracle(cfg: ArgConfig): ClassicOracleLike {
  if (!cachedClassicOracle) {
    const { createOracle } = requireCjs(path.join(ROOT, 'validation/native/raw-physics-oracle.cjs')) as {
      createOracle: (opts: { rawPath: string; physicsPath: string; trigPath: string }) => ClassicOracleLike;
    };
    cachedClassicOracle = createOracle({
      rawPath: cfg.rawPath,
      physicsPath: cfg.box2dPath,
      trigPath: cfg.safeTrigPath,
    });
  }
  return cachedClassicOracle;
}

function getFootballOracle(cfg: ArgConfig): FootballOracleLike {
  if (!cachedFootballOracle) {
    const { createFootballOracle } = requireCjs(
      path.join(ROOT, 'validation/native/raw-football-oracle.cjs'),
    ) as {
      createFootballOracle: (opts: { rawPath: string; physicsPath: string; trigPath: string }) => FootballOracleLike;
    };
    cachedFootballOracle = createFootballOracle({
      rawPath: cfg.rawPath,
      physicsPath: cfg.box2dPath,
      trigPath: cfg.safeTrigPath,
    });
  }
  return cachedFootballOracle;
}

function emptyCounts(): Record<Bucket, number> {
  return {
    PASS_TS_RS_0BIT: 0,
    PASS_ALPHA2S_TS_RS_0BIT: 0,
    PASS_TS_STRESS_ONLY: 0,
    SKIP_ADMIN_INPUTS: 0,
    SKIP_BAD_INPUT_HEADER: 0,
    SKIP_EMPTY_PLAYERS: 0,
    CRASH_TS: 0,
    CRASH_RS: 0,
    CRASH_ALPHA2S: 0,
    NAN_OR_INF: 0,
    MISMATCH_TS_RS: 0,
    MISMATCH_ALPHA2S: 0,
  };
}

function parseArgs(): ArgConfig {
  let perMode = 15;
  let cacheDir = path.resolve('.cache', 'replays');
  let offline = false;
  let workers = Math.min(8, Math.max(1, os.cpus().length));
  let noTsCache = false;
  let workerIdx: number | null = null;
  let alpha2s = false;
  let uniqueMaps = false;
  let rawPath = process.env.BONK_RAW_REFERENCE_FILE ?? path.join(ROOT, '.deobf/alpha2s.raw.js');
  let box2dPath =
    process.env.BOX2D_REFERENCE_FILE ?? path.join(ROOT, '.local-artifacts/native-reference/Box2DModuleGJMod.js');
  let safeTrigPath =
    process.env.SAFETRIG_REFERENCE_FILE ?? path.join(ROOT, '.local-artifacts/native-reference/SafeTrig.js');

  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--per-mode=')) perMode = Math.max(1, Number(arg.slice('--per-mode='.length)));
    else if (arg.startsWith('--cache-dir=')) cacheDir = path.resolve(arg.slice('--cache-dir='.length));
    else if (arg === '--offline') offline = true;
    else if (arg.startsWith('--workers=')) workers = Math.max(1, Number(arg.slice('--workers='.length)));
    else if (arg === '--no-ts-cache') noTsCache = true;
    else if (arg.startsWith('--worker-idx=')) workerIdx = Number(arg.slice('--worker-idx='.length));
    else if (arg === '--alpha2s') alpha2s = true;
    else if (arg === '--unique-maps') uniqueMaps = true;
    else if (arg.startsWith('--raw=')) rawPath = path.resolve(arg.slice('--raw='.length));
    else if (arg.startsWith('--box2d=')) box2dPath = path.resolve(arg.slice('--box2d='.length));
    else if (arg.startsWith('--safe-trig=')) safeTrigPath = path.resolve(arg.slice('--safe-trig='.length));
  }
  return {
    perMode,
    cacheDir,
    offline,
    workers,
    noTsCache,
    workerIdx,
    alpha2s,
    uniqueMaps,
    rawPath,
    box2dPath,
    safeTrigPath,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function sameBits(a: number, b: number): boolean {
  if (a === b) return true;
  return Number.isNaN(a) && Number.isNaN(b);
}

// Reusable 64-bit IEEE-754 bit extractor for exact FNV-1a hashing.
const _f64 = new Float64Array(1);
const _u32 = new Uint32Array(_f64.buffer);

class TickHasher {
  private h = FNV_OFFSET;

  reset(): void {
    this.h = FNV_OFFSET;
  }

  pushInt(v: number): void {
    const u = v >>> 0;
    this.h = ((this.h ^ BigInt(u & 0xff)) * FNV_PRIME) & MASK64;
    this.h = ((this.h ^ BigInt((u >>> 8) & 0xff)) * FNV_PRIME) & MASK64;
    this.h = ((this.h ^ BigInt((u >>> 16) & 0xff)) * FNV_PRIME) & MASK64;
    this.h = ((this.h ^ BigInt((u >>> 24) & 0xff)) * FNV_PRIME) & MASK64;
  }

  pushF64(v: number): void {
    // Normalize -0.0 -> +0.0 and NaN -> canonical quiet NaN to match `sameBits`.
    _f64[0] = v === 0 ? 0 : Number.isNaN(v) ? Number.NaN : v;
    this.pushInt(_u32[0]);
    this.pushInt(_u32[1]);
  }

  finishLo(): number {
    return Number(this.h & 0xffffffffn) >>> 0;
  }

  finishHi(): number {
    return Number((this.h >> 32n) & 0xffffffffn) >>> 0;
  }
}

function hashCachePath(cacheDir: string, replayFile: string, alpha2s: boolean): string {
  const base = path.basename(replayFile, '.json');
  return alpha2s
    ? path.join(cacheDir, 'alpha2s_hashes', `${base}.a2h`)
    : path.join(cacheDir, 'ts_hashes', `${base}.tsh`);
}

function readHashCache(
  file: string,
  expectedMagic: number,
  expectedSteps: number,
  allowShorter: boolean,
): CachedHashes | null {
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file);
    if (raw.length < 8) return null;
    const magic = raw.readUInt32LE(0);
    const steps = raw.readUInt32LE(4);
    if (magic !== expectedMagic) return null;
    if (allowShorter ? steps > expectedSteps : steps !== expectedSteps) return null;
    if (raw.length !== 8 + steps * 8) return null;
    const hashes = new Uint32Array(steps * 2);
    for (let i = 0; i < hashes.length; i++) {
      hashes[i] = raw.readUInt32LE(8 + i * 4);
    }
    return { steps, hashes };
  } catch {
    return null;
  }
}

function writeHashCache(file: string, magic: number, steps: number, hashes: Uint32Array): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const buf = Buffer.allocUnsafe(8 + steps * 8);
  buf.writeUInt32LE(magic, 0);
  buf.writeUInt32LE(steps, 4);
  for (let i = 0; i < steps * 2; i++) {
    buf.writeUInt32LE(hashes[i], 8 + i * 4);
  }
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buf);
  try {
    fs.renameSync(tmp, file);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // ignore race if another worker wrote the same file
    }
  }
}

function decodeInputStream(b64: string): DecodedInputEvent[] | null {
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 2) return null;
  const count = buf.readUInt16BE(0);
  if (2 + count * 7 !== buf.length) return null;
  const events: DecodedInputEvent[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const o = 2 + i * 7;
    events[i] = {
      pid: buf.readUInt16BE(o),
      tick: buf.readUInt32BE(o + 2),
      bits: buf[o + 6],
    };
  }
  return events;
}

function bitsToFootballInput(bits: number): FootballInput {
  return {
    left: (bits & 1) !== 0,
    right: (bits & 2) !== 0,
    up: (bits & 4) !== 0,
    down: (bits & 8) !== 0,
    action: (bits & 16) !== 0,
    action2: (bits & 32) !== 0,
  };
}

function hasBadFloat(v: unknown): boolean {
  return typeof v === 'number' && !Number.isFinite(v);
}

function checkDiscsFinite(discs: readonly (PhysicsDisc | undefined | null)[]): string | null {
  for (const d of discs) {
    if (!d) continue;
    if (
      hasBadFloat(d.x) ||
      hasBadFloat(d.y) ||
      hasBadFloat(d.xv) ||
      hasBadFloat(d.yv) ||
      hasBadFloat(d.angle) ||
      hasBadFloat(d.angularVelocity)
    ) {
      return `disc ${d.id} non-finite`;
    }
  }
  return null;
}

function hashFootballTs(h: TickHasher, st: FootballState, activeIndices: number[]): void {
  h.reset();
  h.pushF64(st.ball.x);
  h.pushF64(st.ball.y);
  h.pushF64(st.ball.xv);
  h.pushF64(st.ball.yv);
  for (const idx of activeIndices) {
    const d = st.discs[idx];
    if (!d) continue;
    h.pushInt(st.players[idx]!.id);
    h.pushF64(d.x);
    h.pushF64(d.y);
    h.pushF64(d.xv);
    h.pushF64(d.yv);
  }
}

function hashFootballAlpha2s(
  h: TickHasher,
  orig: any,
  players: Array<FootballPlayer | undefined>,
  activeIndices: number[],
): void {
  h.reset();
  h.pushF64(orig.ball.x);
  h.pushF64(orig.ball.y);
  h.pushF64(orig.ball.xv);
  h.pushF64(orig.ball.yv);
  for (const idx of activeIndices) {
    const d = orig.discs[idx];
    if (!d) continue;
    h.pushInt(players[idx]!.id);
    h.pushF64(d.x);
    h.pushF64(d.y);
    h.pushF64(d.xv);
    h.pushF64(d.yv);
  }
}

function hashFootballRs(
  h: TickHasher,
  rs: { ball: Float64Array; discs: Float64Array },
  players: Array<FootballPlayer | undefined>,
  activeIndices: number[],
): void {
  h.reset();
  h.pushF64(rs.ball[0]);
  h.pushF64(rs.ball[1]);
  h.pushF64(rs.ball[2]);
  h.pushF64(rs.ball[3]);
  for (const idx of activeIndices) {
    const pid = players[idx]!.id;
    for (let i = 0; i < rs.discs.length; i += NAPI_FOOTBALL_DISC_STRIDE) {
      if (Math.round(rs.discs[i]) === pid) {
        h.pushInt(pid);
        h.pushF64(rs.discs[i + 1]);
        h.pushF64(rs.discs[i + 2]);
        h.pushF64(rs.discs[i + 3]);
        h.pushF64(rs.discs[i + 4]);
        break;
      }
    }
  }
}

function hashClassicTs(
  h: TickHasher,
  discs: readonly (PhysicsDisc | undefined)[],
  physics: NativeMapPhysics,
  projectiles: readonly (PhysicsProjectile | undefined)[],
): void {
  h.reset();
  h.pushInt(0x1111);
  for (let id = 0; id < discs.length; id++) {
    const d = discs[id];
    if (!d || !d.alive) continue;
    h.pushInt(d.id);
    h.pushF64(d.x);
    h.pushF64(d.y);
    h.pushF64(d.xv);
    h.pushF64(d.yv);
    h.pushF64(d.angle ?? 0);
    h.pushF64(d.angularVelocity ?? 0);
  }
  h.pushInt(0x2222);
  for (let bi = 0; bi < physics.bodies.length; bi++) {
    const b = physics.bodies[bi];
    if (!b) continue;
    h.pushInt(bi);
    h.pushF64(b.p[0]);
    h.pushF64(b.p[1]);
    h.pushF64(b.a);
  }
  h.pushInt(0x3333);
  for (let pi = 0; pi < projectiles.length; pi++) {
    const p = projectiles[pi];
    if (!p) continue;
    h.pushInt(pi);
    h.pushF64(p.x);
    h.pushF64(p.y);
    h.pushF64(p.xv);
    h.pushF64(p.yv);
  }
}

function hashClassicAlpha2s(h: TickHasher, orig: any): void {
  h.reset();
  h.pushInt(0x1111);
  const discs = orig.discs ?? [];
  for (let id = 0; id < discs.length; id++) {
    const d = discs[id];
    if (!d) continue;
    h.pushInt(id);
    h.pushF64(d.x);
    h.pushF64(d.y);
    h.pushF64(d.xv);
    h.pushF64(d.yv);
    h.pushF64(d.a ?? 0);
    h.pushF64(d.av ?? 0);
  }
  h.pushInt(0x2222);
  const bodies = orig.physics?.bodies ?? [];
  for (let bi = 0; bi < bodies.length; bi++) {
    const b = bodies[bi];
    if (!b) continue;
    h.pushInt(bi);
    h.pushF64(b.p[0]);
    h.pushF64(b.p[1]);
    h.pushF64(b.a);
  }
  h.pushInt(0x3333);
  const projectiles = orig.projectiles ?? [];
  for (let pi = 0; pi < projectiles.length; pi++) {
    const p = projectiles[pi];
    if (!p) continue;
    h.pushInt(pi);
    h.pushF64(p.x);
    h.pushF64(p.y);
    h.pushF64(p.xv);
    h.pushF64(p.yv);
  }
}

function hashClassicRs(
  h: TickHasher,
  rs: { discs: Float64Array; bodies: Float64Array; projectiles: Float64Array },
): void {
  h.reset();
  // Sort alive discs by id to match sparse TS / alpha2s array order.
  const discOffsets: Array<[number, number]> = [];
  for (let i = 0; i < rs.discs.length; i += NAPI_DISC_STRIDE) {
    if (rs.discs[i + 10] === 1) {
      discOffsets.push([Math.round(rs.discs[i]), i]);
    }
  }
  discOffsets.sort((a, b) => a[0] - b[0]);
  h.pushInt(0x1111);
  for (const [id, i] of discOffsets) {
    h.pushInt(id);
    h.pushF64(rs.discs[i + 1]);
    h.pushF64(rs.discs[i + 2]);
    h.pushF64(rs.discs[i + 3]);
    h.pushF64(rs.discs[i + 4]);
    h.pushF64(rs.discs[i + 5]);
    h.pushF64(rs.discs[i + 6]);
  }
  h.pushInt(0x2222);
  for (let i = 0; i < rs.bodies.length; i += NAPI_BODY_STRIDE) {
    h.pushInt(Math.round(rs.bodies[i]));
    h.pushF64(rs.bodies[i + 1]);
    h.pushF64(rs.bodies[i + 2]);
    h.pushF64(rs.bodies[i + 3]);
  }
  h.pushInt(0x3333);
  for (let i = 0; i < rs.projectiles.length; i += NAPI_PROJECTILE_STRIDE) {
    h.pushInt(Math.round(rs.projectiles[i]));
    h.pushF64(rs.projectiles[i + 1]);
    h.pushF64(rs.projectiles[i + 2]);
    h.pushF64(rs.projectiles[i + 3]);
    h.pushF64(rs.projectiles[i + 4]);
  }
}

function mapKeyFromReplayWrap(mode: string, wrap: any): string {
  if (mode === 'f') {
    return `replay:${String(wrap?.id ?? '')}`;
  }
  if (wrap?.mapid != null && String(wrap.mapid) !== '') {
    return `id:${String(wrap.mapid)}`;
  }
  if (wrap?.decoded?.mid != null && String(wrap.decoded.mid) !== '') {
    return `id:${String(wrap.decoded.mid)}`;
  }
  if (wrap?.decoded?.mn) {
    return `name:${String(wrap.decoded.mn).trim().toLowerCase()}`;
  }
  return `replay:${String(wrap?.id ?? '')}`;
}

function mapKeyFromSearchItem(
  mode: string,
  uniqueMaps: boolean,
  it: { id: string | number; mapid?: string | number | null; mapname?: string | null },
): string {
  if (!uniqueMaps || mode === 'f') {
    return `replay:${String(it.id)}`;
  }
  if (it.mapid != null && String(it.mapid) !== '') {
    return `id:${String(it.mapid)}`;
  }
  if (it.mapname && String(it.mapname).trim() !== '') {
    return `name:${String(it.mapname).trim().toLowerCase()}`;
  }
  return `replay:${String(it.id)}`;
}

async function fetchReplays(cfg: ArgConfig): Promise<string[]> {
  fs.mkdirSync(cfg.cacheDir, { recursive: true });
  if (!cfg.offline) {
    const existingFiles = fs.readdirSync(cfg.cacheDir).filter((f) => f.endsWith('.json'));
    for (const mode of MODES) {
      const seenMaps = new Set<string>();
      let collectedCount = 0;
      for (const f of existingFiles) {
        if (!f.startsWith(`${mode}_`)) continue;
        try {
          const wrap = JSON.parse(fs.readFileSync(path.join(cfg.cacheDir, f), 'utf8'));
          const key = cfg.uniqueMaps ? mapKeyFromReplayWrap(mode, wrap) : `replay:${String(wrap?.id ?? f)}`;
          if (!seenMaps.has(key)) {
            seenMaps.add(key);
            collectedCount++;
          }
        } catch {
          // ignore unreadable cache entries
        }
      }

      const fetchWithBackoff = async (url: string, label: string): Promise<Response | null> => {
        for (let attempt = 0; attempt < 5; attempt++) {
          const res = await fetch(url);
          if (res.status !== 429) return res;
          const retryAfter = Number(res.headers.get('retry-after'));
          const waitMs =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 60_000)
              : Math.min(5_000 * 2 ** attempt, 60_000);
          console.warn(
            `HTTP 429 for ${label}; backing off ${(waitMs / 1000).toFixed(1)}s (attempt ${attempt + 1}/5)...`,
          );
          await sleep(waitMs);
        }
        return null;
      };

      const scopes = mode === 'f' ? [''] : ['&cycle=6', ''];
      let rateLimited = false;
      for (const cycleParam of scopes) {
        if (collectedCount >= cfg.perMode || rateLimited) break;
        for (let page = 1; page <= 100 && collectedCount < cfg.perMode; page++) {
          const url = `https://replays.bonkverse.io/api/search?guests=include&mode=${mode}${cycleParam}&page=${page}`;
          const res = await fetchWithBackoff(url, `search mode=${mode} page=${page}`);
          if (!res) {
            console.warn(`Search HTTP 429 persisted for mode=${mode} page=${page}; stopping fetch.`);
            rateLimited = true;
            break;
          }
          if (!res.ok) {
            console.warn(`Search failed for mode=${mode} page=${page}: HTTP ${res.status}`);
            break;
          }
          const data = (await res.json()) as {
            pageSize?: number;
            results?: Array<{ id: string | number; cycle?: number; mapid?: string | number | null; mapname?: string | null }>;
          };
          const items = data.results ?? [];
          if (items.length === 0) break;

          for (const it of items) {
            if (collectedCount >= cfg.perMode) break;
            const resolvedCycle = it.cycle ?? (mode === 'f' ? 5 : 6);
            const mapKey = mapKeyFromSearchItem(mode, cfg.uniqueMaps, it);
            if (seenMaps.has(mapKey)) continue;
            const fp = path.join(cfg.cacheDir, `${mode}_${resolvedCycle}_${it.id}.json`);
            if (fs.existsSync(fp)) {
              seenMaps.add(mapKey);
              collectedCount++;
              continue;
            }
            const rres = await fetchWithBackoff(
              `https://replays.bonkverse.io/api/replay/${it.id}?cycle=${resolvedCycle}`,
              `replay ${mode}/${resolvedCycle}/${it.id}`,
            );
            if (!rres) {
              console.warn(`Replay HTTP 429 persisted for ${mode}/${resolvedCycle}/${it.id}; stopping fetch.`);
              rateLimited = true;
              break;
            }
            if (rres.ok) {
              fs.writeFileSync(fp, await rres.text());
              seenMaps.add(mapKey);
              collectedCount++;
            } else {
              console.warn(`Replay fetch failed ${mode}/${resolvedCycle}/${it.id}: HTTP ${rres.status}`);
            }
            await sleep(200);
          }
          if (rateLimited || items.length < (data.pageSize ?? 20)) break;
          await sleep(250);
        }
      }
      console.log(`  mode=${mode}: ${collectedCount} replays (${seenMaps.size} unique keys)`);
      if (rateLimited) break;
    }
  }
  return fs
    .readdirSync(cfg.cacheDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => path.join(cfg.cacheDir, f));
}

function replayFootball(
  wrap: any,
  events: DecodedInputEvent[],
  cacheFile: string,
  useCache: boolean,
  cfg: ArgConfig,
): { bucket: Bucket; steps: number; detail: string; cacheHit: boolean } {
  const r = wrap.decoded;
  const st = r.startingState;
  const es = Math.max(0, Number(r.es ?? 0));
  const players: Array<FootballPlayer | undefined> = (st.players ?? []).map((p: any) =>
    p ? { id: p.id, team: p.team } : undefined,
  );
  const activeIndices = players.map((p, idx) => (p ? idx : -1)).filter((idx) => idx >= 0);
  if (activeIndices.length === 0) {
    return { bucket: 'SKIP_EMPTY_PLAYERS', steps: 0, detail: 'no players in startingState', cacheHit: false };
  }

  const byTick = new Map<number, DecodedInputEvent[]>();
  for (const ev of events) {
    const arr = byTick.get(ev.tick);
    if (arr) arr.push(ev);
    else byTick.set(ev.tick, [ev]);
  }

  const initState: FootballState = {
    scores: [...(st.scores ?? [0, 0, 0, 0])] as [number, number, number, number],
    goalHeight: Number(st.goalHeight ?? 13),
    borderThickness: Number(st.borderThickness ?? 5),
    borderThicknessXInner: Number(st.borderThicknessXInner ?? 25),
    borderThicknessYInner: Number(st.borderThicknessYInner ?? 70),
    ppm: Number(st.ppm ?? 11),
    fte: Number(st.fte ?? -1),
    ftu: Number(st.ftu ?? 120),
    lscr: Number(st.lscr ?? -1),
    ni: Boolean(st.ni ?? false),
    ball: { ...st.ball },
    players,
    seed: Number(st.seed ?? 1) >>> 0,
    discs: (st.discs ?? []).map((d: any) => (d ? { ...d } : undefined)),
    sts: Array.isArray(st.sts) ? structuredClone(st.sts) : [],
    ...(st.rc === undefined || st.rc === null ? {} : { rc: Number(st.rc) }),
  };

  let rsSession: ReturnType<typeof createRustFootballSessionFromState>;
  try {
    rsSession = createRustFootballSessionFromState(initState);
  } catch (e: any) {
    return { bucket: 'CRASH_RS', steps: 0, detail: `init: ${e?.message ?? e}`, cacheHit: false };
  }

  const expectedMagic = cfg.alpha2s ? ALPHA2S_HASH_MAGIC : HASH_MAGIC;
  const cached = useCache ? readHashCache(cacheFile, expectedMagic, es, true) : null;
  const hasher = new TickHasher();
  const adminInputs: Array<AdminInputEvent | null | undefined> = Array.isArray(r.adminInputs)
    ? r.adminInputs
    : [];

  // Fast path: verify Rust directly against cached per-tick hashes.
  if (cached) {
    const currentBits = new Map<number, number>();
    let liveIndices = activeIndices.slice();
    for (const idx of liveIndices) currentBits.set(players[idx]!.id, 0);
    let maxSlot = players.length;
    let hashMismatch = false;
    for (let tick = 0; tick < cached.steps; tick++) {
      const adminEv = adminInputs[tick] ?? null;
      const tickEvents = byTick.get(tick);
      if (tickEvents) {
        for (const ev of tickEvents) {
          if (currentBits.has(ev.pid)) currentBits.set(ev.pid, ev.bits & 63);
        }
      }
      if (adminEv?.playersLeft?.length) {
        rsSession.setPlayersLeft(Uint32Array.from(adminEv.playersLeft));
      }
      if (adminEv?.playersJoined?.length) {
        for (const { id, t } of adminEv.playersJoined) {
          if (t === 2 || t === 3) {
            rsSession.joinPlayer(id, t);
            maxSlot = Math.max(maxSlot, id + 1);
            currentBits.set(id, 0);
          }
        }
      }
      const rsInputs = new Uint8Array(maxSlot);
      for (const idx of liveIndices) {
        const p = players[idx];
        if (p) rsInputs[idx] = currentBits.get(p.id) ?? 0;
      }
      let rs: ReturnType<typeof rsSession.stepCompact>;
      try {
        rs = rsSession.stepCompact(rsInputs);
      } catch (e: any) {
        return { bucket: 'CRASH_RS', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: true };
      }
      if (adminEv?.playersLeft?.length) {
        const leftSet = new Set(adminEv.playersLeft);
        liveIndices = liveIndices.filter((idx) => {
          const p = players[idx];
          return p !== undefined && !leftSet.has(p.id);
        });
      }
      hashFootballRs(hasher, rs, players, liveIndices);
      if (hasher.finishLo() !== cached.hashes[tick * 2] || hasher.finishHi() !== cached.hashes[tick * 2 + 1]) {
        hashMismatch = true;
        break;
      }
    }
    if (!hashMismatch) {
      return {
        bucket: cfg.alpha2s ? 'PASS_ALPHA2S_TS_RS_0BIT' : 'PASS_TS_RS_0BIT',
        steps: cached.steps,
        detail: '',
        cacheHit: true,
      };
    }
    // Re-run in live lockstep below to get the exact field diff.
    rsSession = createRustFootballSessionFromState(initState);
  }

  const tsPhys = createFootballPhysics();
  let tsState = initState;
  const footballOracle = cfg.alpha2s ? getFootballOracle(cfg) : null;
  let origState: any = null;
  if (footballOracle) {
    origState = structuredClone(st);
    origState.discs = (origState.discs ?? []).map((d: any) => (d === null ? undefined : d));
    origState.players = (origState.players ?? []).map((p: any) => (p === null ? undefined : p));
    if (!Array.isArray(origState.sts)) origState.sts = [];
  }

  const newHashes = new Uint32Array(es * 2);
  const currentBits = new Map<number, number>();
  let liveIndices = activeIndices.slice();
  for (const idx of liveIndices) currentBits.set(players[idx]!.id, 0);
  let maxSlot = players.length;

  for (let tick = 0; tick < es; tick++) {
    const adminEv = adminInputs[tick] ?? null;
    const tickEvents = byTick.get(tick);
    if (tickEvents) {
      for (const ev of tickEvents) {
        if (currentBits.has(ev.pid)) currentBits.set(ev.pid, ev.bits & 63);
      }
    }
    if (adminEv?.playersLeft?.length) {
      rsSession.setPlayersLeft(Uint32Array.from(adminEv.playersLeft));
      tsState = { ...tsState, playersLeft: adminEv.playersLeft };
    }
    if (adminEv?.playersJoined?.length) {
      for (const { id, t } of adminEv.playersJoined) {
        if (t === 2 || t === 3) {
          rsSession.joinPlayer(id, t);
          maxSlot = Math.max(maxSlot, id + 1);
          currentBits.set(id, 0);
        }
      }
    }
    const tsInputs: Record<number, FootballInput> = {};
    const rsInputs = new Uint8Array(maxSlot);
    for (const idx of liveIndices) {
      const b = currentBits.get(players[idx]!.id) ?? 0;
      tsInputs[idx] = bitsToFootballInput(b);
      rsInputs[idx] = b;
    }

    if (footballOracle) {
      const origInputs = Array.from({ length: maxSlot }, (_, idx) =>
        bitsToFootballInput(players[idx] ? (currentBits.get(players[idx]!.id) ?? 0) : 0),
      );
      try {
        origState = footballOracle.step(origState, origInputs, adminEv, 30, null, 1);
      } catch (e: any) {
        return { bucket: 'CRASH_ALPHA2S', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: false };
      }
    }

    try {
      tsState = tsPhys.step(tsState, tsInputs);
    } catch (e: any) {
      return { bucket: 'CRASH_TS', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: false };
    }
    if (
      hasBadFloat(tsState.ball.x) ||
      hasBadFloat(tsState.ball.y) ||
      hasBadFloat(tsState.ball.xv) ||
      hasBadFloat(tsState.ball.yv)
    ) {
      return { bucket: 'NAN_OR_INF', steps: tick, detail: `tick ${tick}: ball non-finite`, cacheHit: false };
    }

    let rs: ReturnType<typeof rsSession.stepCompact>;
    try {
      rs = rsSession.stepCompact(rsInputs);
    } catch (e: any) {
      return { bucket: 'CRASH_RS', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: false };
    }
    if (adminEv?.playersLeft?.length) {
      const leftSet = new Set(adminEv.playersLeft);
      liveIndices = liveIndices.filter((idx) => {
        const p = players[idx];
        return p !== undefined && !leftSet.has(p.id);
      });
    }
    if (
      !sameBits(rs.ball[0], tsState.ball.x) ||
      !sameBits(rs.ball[1], tsState.ball.y) ||
      !sameBits(rs.ball[2], tsState.ball.xv) ||
      !sameBits(rs.ball[3], tsState.ball.yv)
    ) {
      return {
        bucket: 'MISMATCH_TS_RS',
        steps: tick,
        detail: `tick ${tick} ball TS=(${tsState.ball.x},${tsState.ball.y}) RS=(${rs.ball[0]},${rs.ball[1]})`,
        cacheHit: false,
      };
    }
    for (const idx of liveIndices) {
      const td = tsState.discs[idx];
      if (!td) continue;
      let found = false;
      for (let i = 0; i < rs.discs.length; i += NAPI_FOOTBALL_DISC_STRIDE) {
        if (Math.round(rs.discs[i]) === players[idx]!.id) {
          found = true;
          if (
            !sameBits(rs.discs[i + 1], td.x) ||
            !sameBits(rs.discs[i + 2], td.y) ||
            !sameBits(rs.discs[i + 3], td.xv) ||
            !sameBits(rs.discs[i + 4], td.yv)
          ) {
            return {
              bucket: 'MISMATCH_TS_RS',
              steps: tick,
              detail: `tick ${tick} disc[${idx}] TS=(${td.x},${td.y},${td.xv},${td.yv}) RS=(${rs.discs[i + 1]},${rs.discs[i + 2]},${rs.discs[i + 3]},${rs.discs[i + 4]})`,
              cacheHit: false,
            };
          }
          break;
        }
      }
      if (!found) {
        return { bucket: 'MISMATCH_TS_RS', steps: tick, detail: `tick ${tick} disc[${idx}] missing in Rust`, cacheHit: false };
      }
    }

    if (footballOracle) {
      if (
        !sameBits(origState.ball.x, rs.ball[0]) ||
        !sameBits(origState.ball.y, rs.ball[1]) ||
        !sameBits(origState.ball.xv, rs.ball[2]) ||
        !sameBits(origState.ball.yv, rs.ball[3])
      ) {
        return {
          bucket: 'MISMATCH_ALPHA2S',
          steps: tick,
          detail: `tick ${tick} ball A2S=(${origState.ball.x},${origState.ball.y},${origState.ball.xv},${origState.ball.yv}) TS=(${tsState.ball.x},${tsState.ball.y},${tsState.ball.xv},${tsState.ball.yv}) RS=(${rs.ball[0]},${rs.ball[1]},${rs.ball[2]},${rs.ball[3]})`,
          cacheHit: false,
        };
      }
      for (const idx of liveIndices) {
        const ad = origState.discs[idx];
        const td = tsState.discs[idx];
        if (!ad) continue;
        for (let i = 0; i < rs.discs.length; i += NAPI_FOOTBALL_DISC_STRIDE) {
          if (Math.round(rs.discs[i]) === players[idx]!.id) {
            if (
              !sameBits(ad.x, rs.discs[i + 1]) ||
              !sameBits(ad.y, rs.discs[i + 2]) ||
              !sameBits(ad.xv, rs.discs[i + 3]) ||
              !sameBits(ad.yv, rs.discs[i + 4])
            ) {
              return {
                bucket: 'MISMATCH_ALPHA2S',
                steps: tick,
                detail: `tick ${tick} disc[${idx}] A2S=(${ad.x},${ad.y},${ad.xv},${ad.yv}) TS=(${td?.x},${td?.y},${td?.xv},${td?.yv}) RS=(${rs.discs[i + 1]},${rs.discs[i + 2]},${rs.discs[i + 3]},${rs.discs[i + 4]})`,
                cacheHit: false,
              };
            }
            break;
          }
        }
      }
      hashFootballAlpha2s(hasher, origState, players, liveIndices);
    } else {
      hashFootballTs(hasher, tsState, liveIndices);
    }
    newHashes[tick * 2] = hasher.finishLo();
    newHashes[tick * 2 + 1] = hasher.finishHi();
  }

  if (useCache) writeHashCache(cacheFile, expectedMagic, es, newHashes);
  return {
    bucket: cfg.alpha2s ? 'PASS_ALPHA2S_TS_RS_0BIT' : 'PASS_TS_RS_0BIT',
    steps: es,
    detail: '',
    cacheHit: false,
  };
}

function replayClassic(
  wrap: any,
  events: DecodedInputEvent[],
  cacheFile: string,
  useCache: boolean,
  cfg: ArgConfig,
): { bucket: Bucket; steps: number; detail: string; cacheHit: boolean } {
  const r = wrap.decoded;
  const st = r.startingState;
  const gs = r.gameSettings ?? {};
  const ms = st.ms ?? {};
  const mode = (gs.mo ?? 'b') as 'b' | 'bs' | 'sp' | 'ar' | 'ard' | 'v';
  const es = Math.max(0, Number(r.es ?? 0));
  const maxBits = mode === 'sp' || mode === 'ar' || mode === 'ard' ? 63 : 31;

  const rawPlayers = (st.players ?? []).filter(Boolean) as Array<{ id: number; team: number }>;
  if (rawPlayers.length === 0) {
    return { bucket: 'SKIP_EMPTY_PLAYERS', steps: 0, detail: 'no players in startingState', cacheHit: false };
  }

  const byTick = new Map<number, DecodedInputEvent[]>();
  for (const ev of events) {
    const arr = byTick.get(ev.tick);
    if (arr) arr.push(ev);
    else byTick.set(ev.tick, [ev]);
  }

  const teamsEnabled = Boolean(gs.tea);
  const maxPid = Math.max(...rawPlayers.map((p) => p.id), 0);
  const teamsArr: number[] = new Array(maxPid + 1).fill(1);
  const balancesArr: number[] = new Array(maxPid + 1).fill(0);
  const balArr: number[] = Array.isArray(gs.bal) ? gs.bal : [];
  for (const p of rawPlayers) {
    teamsArr[p.id] = p.team;
    balancesArr[p.id] = Number(balArr[p.id] ?? 0);
  }
  // In alpha2s, disc-disc team collision reads startingState.discs[i].team
  // (the active-round team), which can differ from players[i].team after a
  // lobby/mid-round team switch.
  for (let idx = 0; idx < (st.discs ?? []).length; idx++) {
    const d = st.discs[idx];
    if (!d) continue;
    const id = d.id ?? idx;
    if (typeof d.team === 'number' && id >= 0) {
      teamsArr[id] = d.team;
    }
  }

  const initPhysics: NativeMapPhysics = {
    ...structuredClone(st.physics),
    ftu: Number(st.ftu ?? -1),
  };
  const initDiscs: (PhysicsDisc | undefined)[] = (st.discs ?? []).map((d: any, idx: number) => {
    if (!d) return undefined;
    const id = d.id ?? idx;
    const bal = balancesArr[id] ?? 0;
    const radius = 1 + Math.max(Math.min(bal / 100, 1), -0.95);
    const out: any = {
      id,
      x: d.x,
      y: d.y,
      xv: d.xv,
      yv: d.yv,
      angle: d.a ?? 0,
      angularVelocity: d.av ?? 0,
      radius,
      energy: d.a1a ?? 1000,
      heavy: Boolean(d.a1 ?? false),
      alive: true,
      ds: d.ds ?? 0,
      da: d.da ?? 270,
      lhid: d.lhid ?? -1,
      lht: d.lht ?? 0,
      vt: d.vt ?? 0,
      ni: Boolean(d.ni ?? false),
    };
    if (d.sx !== undefined) out.sx = d.sx;
    if (d.sy !== undefined) out.sy = d.sy;
    if (d.sxv !== undefined) out.sxv = d.sxv;
    if (d.syv !== undefined) out.syv = d.syv;
    if (d.swing) out.swing = structuredClone(d.swing);
    return out;
  });
  const initProjectiles: (PhysicsProjectile | undefined)[] = Array.isArray(st.projectiles)
    ? st.projectiles.map((p: any) => (p ? structuredClone(p) : undefined))
    : [];
  const initCapZones: NativeClassicCapZone[] = Array.isArray(st.capZones)
    ? structuredClone(st.capZones)
    : [];

  const options: NativeClassicWorldOptions = {
    mode,
    teamCollision: teamsEnabled,
    teams: teamsArr,
    balances: balancesArr,
    knownPlayerIds: rawPlayers.map((p) => p.id),
    quality: ms.pq === 2 ? 2 : 1,
    fly: Boolean(ms.fl),
    noCollision: Boolean(ms.nc),
    respawn: Boolean(ms.re),
    radialBounds: true,
    deltaMs: 30,
    stepScale: 1,
  };

  let rsWorld: ReturnType<typeof createRustClassicWorld>;
  try {
    rsWorld = createRustClassicWorld({
      physics: initPhysics,
      discs: initDiscs,
      projectiles: initProjectiles,
      capZones: initCapZones,
      options,
    });
  } catch (e: any) {
    return { bucket: 'CRASH_RS', steps: 0, detail: `init: ${e?.message ?? e}`, cacheHit: false };
  }

  const expectedMagic = cfg.alpha2s ? ALPHA2S_HASH_MAGIC : HASH_MAGIC;
  const cached = useCache ? readHashCache(cacheFile, expectedMagic, es, true) : null;
  const hasher = new TickHasher();
  const adminInputs: Array<AdminInputEvent | null | undefined> = Array.isArray(r.adminInputs)
    ? r.adminInputs
    : [];

  // Fast path: verify Rust directly against cached per-tick hashes.
  if (cached) {
    const currentBits = new Map<number, number>();
    for (const p of rawPlayers) currentBits.set(p.id, 0);
    const aliveIds = new Set<number>();
    for (const d of initDiscs) if (d) aliveIds.add(d.id);
    let fastMaxPid = maxPid;

    let hashMismatch = false;
    for (let tick = 0; tick < cached.steps; tick++) {
      const adminEv = adminInputs[tick] ?? null;
      if (adminEv?.pc === 2) break;
      const tickEvents = byTick.get(tick);
      if (tickEvents) {
        for (const ev of tickEvents) {
          if (currentBits.has(ev.pid)) currentBits.set(ev.pid, ev.bits & maxBits);
        }
      }
      if (adminEv?.playersLeft?.length) {
        rsWorld.disconnectPlayers(Uint32Array.from(adminEv.playersLeft));
        for (const leftId of adminEv.playersLeft) {
          currentBits.delete(leftId);
          aliveIds.delete(leftId);
        }
      }
      if (adminEv?.playersJoined?.length) {
        for (const { id, t } of adminEv.playersJoined) {
          fastMaxPid = Math.max(fastMaxPid, id);
          const bal = Number(balArr[id] ?? 0);
          currentBits.set(id, 0);
          rsWorld.joinPlayer(id, t, bal);
        }
      }
      const rsActions = new Uint8Array(fastMaxPid + 1);
      for (const id of aliveIds) rsActions[id] = currentBits.get(id) ?? 0;

      let rs: ReturnType<typeof rsWorld.stepCompact>;
      try {
        rs = rsWorld.stepCompact(rsActions);
      } catch (e: any) {
        return { bucket: 'CRASH_RS', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: true };
      }

      aliveIds.clear();
      for (let i = 0; i < rs.discs.length; i += NAPI_DISC_STRIDE) {
        if (rs.discs[i + 10] === 1) aliveIds.add(Math.round(rs.discs[i]));
      }

      hashClassicRs(hasher, rs);
      if (hasher.finishLo() !== cached.hashes[tick * 2] || hasher.finishHi() !== cached.hashes[tick * 2 + 1]) {
        hashMismatch = true;
        break;
      }
    }
    if (!hashMismatch) {
      return {
        bucket: cfg.alpha2s ? 'PASS_ALPHA2S_TS_RS_0BIT' : 'PASS_TS_RS_0BIT',
        steps: cached.steps,
        detail: '',
        cacheHit: true,
      };
    }
    // Re-run in live lockstep below to report the exact field diff.
    rsWorld = createRustClassicWorld({
      physics: initPhysics,
      discs: initDiscs,
      projectiles: initProjectiles,
      capZones: initCapZones,
      options,
    });
  }

  let physics = initPhysics;
  let discs = initDiscs;
  let projectiles = initProjectiles;
  let capZones = initCapZones;
  let liveMaxPid = maxPid;
  const knownPlayerIds = [...(options.knownPlayerIds ?? [])];
  const world = createNativeClassicWorld();
  const classicOracle = cfg.alpha2s ? getClassicOracle(cfg) : null;
  let origState: any = null;
  let origGameSettings: any = null;
  if (classicOracle) {
    origState = structuredClone(st);
    if (!Array.isArray(origState.projectiles)) origState.projectiles = [];
    if (!Array.isArray(origState.capZones)) origState.capZones = [];
    if (!Array.isArray(origState.discDeaths)) origState.discDeaths = [];
    origGameSettings = structuredClone(gs);
    if (!Array.isArray(origGameSettings.bal)) origGameSettings.bal = [];
  }

  const newHashes = new Uint32Array(es * 2);
  const currentBits = new Map<number, number>();
  for (const p of rawPlayers) currentBits.set(p.id, 0);
  let stepsChecked = es;

  for (let tick = 0; tick < es; tick++) {
    const adminEv = adminInputs[tick] ?? null;
    // Bonkverse replays set gameSettings.map = null, so stop before round rollover (fte === 0 or pc === 2).
    if ((classicOracle && origState.fte === 0) || adminEv?.pc === 2) {
      stepsChecked = tick;
      break;
    }

    const tickEvents = byTick.get(tick);
    if (tickEvents) {
      for (const ev of tickEvents) {
        if (currentBits.has(ev.pid)) currentBits.set(ev.pid, ev.bits & maxBits);
      }
    }
    const leftIds = adminEv?.playersLeft?.length ? adminEv.playersLeft : undefined;
    if (leftIds) {
      rsWorld.disconnectPlayers(Uint32Array.from(leftIds));
      for (const leftId of leftIds) {
        currentBits.delete(leftId);
      }
    }
    if (adminEv?.playersJoined?.length) {
      for (const { id, t } of adminEv.playersJoined) {
        if (id > liveMaxPid) {
          liveMaxPid = id;
          while (teamsArr.length <= liveMaxPid) teamsArr.push(1);
          while (balancesArr.length <= liveMaxPid) balancesArr.push(0);
        }
        teamsArr[id] = t;
        balancesArr[id] = Number(balArr[id] ?? 0);
        currentBits.set(id, 0);
        if (!knownPlayerIds.includes(id)) knownPlayerIds.push(id);
        rsWorld.joinPlayer(id, t, balancesArr[id]);
      }
      options.knownPlayerIds = knownPlayerIds;
    }
    const leftSet = leftIds ? new Set(leftIds) : null;
    const actions: Record<number, number> = {};
    const rsActions = new Uint8Array(liveMaxPid + 1);
    for (const d of discs) {
      if (d && !leftSet?.has(d.id)) {
        const b = currentBits.get(d.id) ?? 0;
        actions[d.id] = b;
        rsActions[d.id] = b;
      }
    }

    if (classicOracle) {
      const origInputs = Array.from({ length: liveMaxPid + 1 }, (_, pid) =>
        bitsToFootballInput(currentBits.get(pid) ?? 0),
      );
      try {
        origState = classicOracle.step(origState, origInputs, adminEv, 30, origGameSettings, 1, false, undefined);
      } catch (e: any) {
        return { bucket: 'CRASH_ALPHA2S', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: false };
      }
    }

    try {
      const res = world.step(physics, discs, actions, options, {
        projectiles,
        capZones,
        ...(leftIds ? { playersLeft: leftIds } : {}),
      });
      physics = res.physics;
      discs = [...res.discs];
      projectiles = [...res.projectiles];
      capZones = [...res.capZones];
    } catch (e: any) {
      return { bucket: 'CRASH_TS', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: false };
    }

    const bad = checkDiscsFinite(discs);
    if (bad) {
      return { bucket: 'NAN_OR_INF', steps: tick, detail: `tick ${tick}: ${bad}`, cacheHit: false };
    }

    let rs: ReturnType<typeof rsWorld.stepCompact>;
    try {
      rs = rsWorld.stepCompact(rsActions);
    } catch (e: any) {
      return { bucket: 'CRASH_RS', steps: tick, detail: `tick ${tick}: ${e?.message ?? e}`, cacheHit: false };
    }

    // 1. Compare TS vs Rust bit-for-bit.
    for (let i = 0; i < rs.discs.length; i += NAPI_DISC_STRIDE) {
      const id = Math.round(rs.discs[i]);
      const alive = rs.discs[i + 10] === 1;
      const td = discs[id];
      if (!alive || !td) continue;
      if (
        !sameBits(rs.discs[i + 1], td.x) ||
        !sameBits(rs.discs[i + 2], td.y) ||
        !sameBits(rs.discs[i + 3], td.xv) ||
        !sameBits(rs.discs[i + 4], td.yv) ||
        !sameBits(rs.discs[i + 5], td.angle ?? 0) ||
        !sameBits(rs.discs[i + 6], td.angularVelocity ?? 0)
      ) {
        return {
          bucket: 'MISMATCH_TS_RS',
          steps: tick,
          detail: `tick ${tick} disc[${id}] TS=(${td.x},${td.y},${td.xv},${td.yv}) RS=(${rs.discs[i + 1]},${rs.discs[i + 2]},${rs.discs[i + 3]},${rs.discs[i + 4]})`,
          cacheHit: false,
        };
      }
    }

    for (let i = 0; i < rs.bodies.length; i += NAPI_BODY_STRIDE) {
      const bi = Math.round(rs.bodies[i]);
      const tb = physics.bodies[bi];
      if (!tb) continue;
      if (
        !sameBits(rs.bodies[i + 1], tb.p[0]) ||
        !sameBits(rs.bodies[i + 2], tb.p[1]) ||
        !sameBits(rs.bodies[i + 3], tb.a)
      ) {
        return {
          bucket: 'MISMATCH_TS_RS',
          steps: tick,
          detail: `tick ${tick} body[${bi}] TS=(${tb.p[0]},${tb.p[1]},${tb.a}) RS=(${rs.bodies[i + 1]},${rs.bodies[i + 2]},${rs.bodies[i + 3]})`,
          cacheHit: false,
        };
      }
    }

    for (let i = 0; i < rs.projectiles.length; i += NAPI_PROJECTILE_STRIDE) {
      const pi = Math.round(rs.projectiles[i]);
      const tp = projectiles[pi];
      if (!tp) continue;
      if (
        !sameBits(rs.projectiles[i + 1], tp.x) ||
        !sameBits(rs.projectiles[i + 2], tp.y) ||
        !sameBits(rs.projectiles[i + 3], tp.xv) ||
        !sameBits(rs.projectiles[i + 4], tp.yv)
      ) {
        return {
          bucket: 'MISMATCH_TS_RS',
          steps: tick,
          detail: `tick ${tick} proj[${pi}] mismatch`,
          cacheHit: false,
        };
      }
    }

    // 2. Compare alpha2s vs Rust bit-for-bit when enabled.
    if (classicOracle) {
      const rsDiscById = new Map<number, number>();
      for (let i = 0; i < rs.discs.length; i += NAPI_DISC_STRIDE) {
        if (rs.discs[i + 10] === 1) rsDiscById.set(Math.round(rs.discs[i]), i);
      }
      const origDiscs = origState.discs ?? [];
      const maxDiscLen = Math.max(origDiscs.length, discs.length);
      for (let id = 0; id < maxDiscLen; id++) {
        const ad = origDiscs[id];
        const ri = rsDiscById.get(id);
        const origAlive = Boolean(ad);
        const rsAlive = ri !== undefined;
        if (origAlive !== rsAlive) {
          const td = discs[id];
          return {
            bucket: 'MISMATCH_ALPHA2S',
            steps: tick,
            detail: `tick ${tick} disc[${id}].alive A2S=${origAlive} TS=${Boolean(td && td.alive)} RS=${rsAlive}`,
            cacheHit: false,
          };
        }
        if (!origAlive || ri === undefined) continue;
        if (
          !sameBits(ad.x, rs.discs[ri + 1]) ||
          !sameBits(ad.y, rs.discs[ri + 2]) ||
          !sameBits(ad.xv, rs.discs[ri + 3]) ||
          !sameBits(ad.yv, rs.discs[ri + 4]) ||
          !sameBits(ad.a ?? 0, rs.discs[ri + 5]) ||
          !sameBits(ad.av ?? 0, rs.discs[ri + 6])
        ) {
          const td = discs[id];
          return {
            bucket: 'MISMATCH_ALPHA2S',
            steps: tick,
            detail: `tick ${tick} disc[${id}] A2S=(${ad.x},${ad.y},${ad.xv},${ad.yv},${ad.a ?? 0},${ad.av ?? 0}) TS=(${td?.x},${td?.y},${td?.xv},${td?.yv},${td?.angle ?? 0},${td?.angularVelocity ?? 0}) RS=(${rs.discs[ri + 1]},${rs.discs[ri + 2]},${rs.discs[ri + 3]},${rs.discs[ri + 4]},${rs.discs[ri + 5]},${rs.discs[ri + 6]})`,
            cacheHit: false,
          };
        }
      }

      const origBodies = origState.physics?.bodies ?? [];
      for (let i = 0; i < rs.bodies.length; i += NAPI_BODY_STRIDE) {
        const bi = Math.round(rs.bodies[i]);
        const ab = origBodies[bi];
        if (!ab) continue;
        if (
          !sameBits(ab.p[0], rs.bodies[i + 1]) ||
          !sameBits(ab.p[1], rs.bodies[i + 2]) ||
          !sameBits(ab.a, rs.bodies[i + 3])
        ) {
          const tb = physics.bodies[bi];
          return {
            bucket: 'MISMATCH_ALPHA2S',
            steps: tick,
            detail: `tick ${tick} body[${bi}] A2S=(${ab.p[0]},${ab.p[1]},${ab.a}) TS=(${tb?.p[0]},${tb?.p[1]},${tb?.a}) RS=(${rs.bodies[i + 1]},${rs.bodies[i + 2]},${rs.bodies[i + 3]})`,
            cacheHit: false,
          };
        }
      }

      const origProjs = origState.projectiles ?? [];
      for (let i = 0; i < rs.projectiles.length; i += NAPI_PROJECTILE_STRIDE) {
        const pi = Math.round(rs.projectiles[i]);
        const ap = origProjs[pi];
        if (!ap) continue;
        if (
          !sameBits(ap.x, rs.projectiles[i + 1]) ||
          !sameBits(ap.y, rs.projectiles[i + 2]) ||
          !sameBits(ap.xv, rs.projectiles[i + 3]) ||
          !sameBits(ap.yv, rs.projectiles[i + 4])
        ) {
          const tp = projectiles[pi];
          return {
            bucket: 'MISMATCH_ALPHA2S',
            steps: tick,
            detail: `tick ${tick} proj[${pi}] A2S=(${ap.x},${ap.y},${ap.xv},${ap.yv}) TS=(${tp?.x},${tp?.y},${tp?.xv},${tp?.yv}) RS=(${rs.projectiles[i + 1]},${rs.projectiles[i + 2]},${rs.projectiles[i + 3]},${rs.projectiles[i + 4]})`,
            cacheHit: false,
          };
        }
      }

      hashClassicAlpha2s(hasher, origState);
    } else {
      hashClassicTs(hasher, discs, physics, projectiles);
    }
    newHashes[tick * 2] = hasher.finishLo();
    newHashes[tick * 2 + 1] = hasher.finishHi();
  }

  if (useCache) writeHashCache(cacheFile, expectedMagic, stepsChecked, newHashes);
  return {
    bucket: cfg.alpha2s ? 'PASS_ALPHA2S_TS_RS_0BIT' : 'PASS_TS_RS_0BIT',
    steps: stepsChecked,
    detail: '',
    cacheHit: false,
  };
}

function runFiles(files: string[], cfg: ArgConfig): WorkerSummary {
  const countsByMode: Record<string, Record<Bucket, number>> = {};
  const failures: ReplayFailure[] = [];
  let totalSteps = 0;
  let cacheHits = 0;
  let cacheMisses = 0;
  const useCache = !cfg.noTsCache;

  for (const fp of files) {
    const wrap = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const r = wrap.decoded;
    const mode: string = r?.gameSettings?.mo ?? '?';
    const cycle = Number(wrap.cycle ?? 0);
    const id = Number(wrap.id ?? 0);
    const url = `https://replays.bonkverse.io/watch/${cycle}/${id}`;

    if (!countsByMode[mode]) countsByMode[mode] = emptyCounts();
    const counts = countsByMode[mode];

    const events = decodeInputStream(r?.inputs ?? '');
    if (!events) {
      counts.SKIP_BAD_INPUT_HEADER++;
      failures.push({ bucket: 'SKIP_BAD_INPUT_HEADER', mode, cycle, id, url, detail: 'invalid inputs buffer' });
      continue;
    }

    const cf = hashCachePath(cfg.cacheDir, fp, cfg.alpha2s);
    const res =
      mode === 'f'
        ? replayFootball(wrap, events, cf, useCache, cfg)
        : replayClassic(wrap, events, cf, useCache, cfg);
    counts[res.bucket]++;
    totalSteps += res.steps;
    if (res.cacheHit) cacheHits++;
    else cacheMisses++;
    if (
      res.bucket !== 'PASS_TS_RS_0BIT' &&
      res.bucket !== 'PASS_ALPHA2S_TS_RS_0BIT' &&
      res.bucket !== 'PASS_TS_STRESS_ONLY'
    ) {
      failures.push({ bucket: res.bucket, mode, cycle, id, url, detail: res.detail });
    }
  }

  return { countsByMode, failures, totalSteps, cacheHits, cacheMisses };
}

function mergeSummaries(parts: WorkerSummary[]): WorkerSummary {
  const countsByMode: Record<string, Record<Bucket, number>> = {};
  const failures: ReplayFailure[] = [];
  let totalSteps = 0;
  let cacheHits = 0;
  let cacheMisses = 0;
  for (const part of parts) {
    totalSteps += part.totalSteps;
    cacheHits += part.cacheHits;
    cacheMisses += part.cacheMisses;
    failures.push(...part.failures);
    for (const [mode, c] of Object.entries(part.countsByMode)) {
      if (!countsByMode[mode]) countsByMode[mode] = emptyCounts();
      const dst = countsByMode[mode];
      for (const k of Object.keys(dst) as Bucket[]) {
        dst[k] += c[k];
      }
    }
  }
  return { countsByMode, failures, totalSteps, cacheHits, cacheMisses };
}

async function runParallel(files: string[], cfg: ArgConfig): Promise<WorkerSummary> {
  const uncachedCount = cfg.noTsCache
    ? files.length
    : files.filter((fp) => !fs.existsSync(hashCachePath(cfg.cacheDir, fp, cfg.alpha2s))).length;

  // When all reference hashes are already cached, Rust verifies everything in-process in < 2s
  // without paying child-process startup cost.
  if (cfg.workers <= 1 || uncachedCount === 0) {
    return runFiles(files, cfg);
  }

  const workerCount = Math.min(cfg.workers, files.length);
  const tsxCli = path.resolve(__dirname, '../../node_modules/tsx/dist/cli.mjs');
  const results = await Promise.all(
    Array.from({ length: workerCount }, (_, idx) => {
      const args = [
        tsxCli,
        __filename,
        '--offline',
        `--cache-dir=${cfg.cacheDir}`,
        `--workers=${workerCount}`,
        `--worker-idx=${idx}`,
        ...(cfg.noTsCache ? ['--no-ts-cache'] : []),
        ...(cfg.alpha2s
          ? [
              '--alpha2s',
              `--raw=${cfg.rawPath}`,
              `--box2d=${cfg.box2dPath}`,
              `--safe-trig=${cfg.safeTrigPath}`,
            ]
          : []),
      ];
      return new Promise<WorkerSummary>((resolve, reject) => {
        const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => (stdout += d.toString()));
        child.stderr.on('data', (d) => (stderr += d.toString()));
        child.once('close', (code) => {
          const line = stdout
            .trim()
            .split(/\r?\n/)
            .reverse()
            .find((l) => l.startsWith('__REPLAY_WORKER__'));
          if (line) {
            resolve(JSON.parse(line.slice('__REPLAY_WORKER__'.length)) as WorkerSummary);
          } else {
            reject(new Error(`worker ${idx} exited (${code}): ${stderr.trim() || stdout.trim()}`));
          }
        });
      });
    }),
  );

  return mergeSummaries(results);
}

async function main(): Promise<void> {
  const cfg = parseArgs();

  if (cfg.alpha2s) {
    for (const [label, file] of [
      ['raw', cfg.rawPath],
      ['box2d', cfg.box2dPath],
      ['safe-trig', cfg.safeTrigPath],
    ] as const) {
      if (!fs.existsSync(file)) {
        console.error(
          JSON.stringify(
            {
              schema: 'bonk-rl-env.replay-alpha2s-verification',
              status: 'BLOCKED',
              missing: { label, file },
            },
            null,
            2,
          ),
        );
        process.exit(2);
      }
    }
  }

  if (cfg.workerIdx !== null) {
    const allFiles = fs
      .readdirSync(cfg.cacheDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => path.join(cfg.cacheDir, f));
    const slice = allFiles.filter((_, i) => i % cfg.workers === cfg.workerIdx);
    const summary = runFiles(slice, cfg);
    process.stdout.write(`__REPLAY_WORKER__${JSON.stringify(summary)}\n`);
    return;
  }

  const t0 = performance.now();
  console.log(
    `Fetching/reading replays (per-mode=${cfg.perMode}, workers=${cfg.workers}, alpha2s=${cfg.alpha2s}, cache=${!cfg.noTsCache}, dir=${cfg.cacheDir})...`,
  );
  const files = await fetchReplays(cfg);
  console.log(`Loaded ${files.length} replay files.`);

  const summary = await runParallel(files, cfg);
  const wallSec = ((performance.now() - t0) / 1000).toFixed(2);
  const cacheLabel = cfg.alpha2s ? 'alpha2s hash cache' : 'TS hash cache';

  console.log('\n=== REPLAY PARITY & STRESS SUMMARY ===');
  const sorted = Object.fromEntries(
    Object.entries(summary.countsByMode).sort(([a], [b]) => a.localeCompare(b)),
  );
  console.table(sorted);

  const uniqueByMode = new Map<string, { total: number; keys: Set<string>; dupes: number }>();
  for (const fp of files) {
    try {
      const wrap = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const mode: string = wrap?.decoded?.gameSettings?.mo ?? '?';
      const key = mapKeyFromReplayWrap(mode, wrap);
      let entry = uniqueByMode.get(mode);
      if (!entry) {
        entry = { total: 0, keys: new Set<string>(), dupes: 0 };
        uniqueByMode.set(mode, entry);
      }
      entry.total++;
      if (entry.keys.has(key)) entry.dupes++;
      else entry.keys.add(key);
    } catch {
      // ignore
    }
  }
  const uniqueReport = Array.from(uniqueByMode.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([m, u]) => `${m}=${u.keys.size}/${u.total} (dupes=${u.dupes})`)
    .join(', ');
  console.log(`Unique maps per mode: ${uniqueReport}`);
  console.log(
    `Total steps simulated: ${summary.totalSteps.toLocaleString()} in ${wallSec}s (${cacheLabel}: ${summary.cacheHits} hits, ${summary.cacheMisses} misses)`,
  );
  console.log(`Failures / non-pass buckets: ${summary.failures.length}`);
  if (summary.failures.length > 0) {
    console.log('\n=== SAMPLE FAILURES BY BUCKET ===');
    const seen = new Map<string, number>();
    for (const f of summary.failures) {
      const k = `${f.bucket}:${f.mode}`;
      const n = seen.get(k) ?? 0;
      if (n < 20) {
        console.log(`- [${f.bucket}] ${f.mode} ${f.url} :: ${f.detail}`);
        seen.set(k, n + 1);
      }
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
