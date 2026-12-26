/**
 * Fetch, filter, decode, and export the top N maps from bonk.io using the
 * repository's native map codec and Webscripts/mapexporter.js extractMap.
 *
 * Uses rotating HTTPS-capable proxies from a free-proxy-list JSON file by
 * default (HTTP CONNECT and SOCKS5 implemented on Node built-ins; no extra
 * dependencies). Direct requests are disabled unless --direct is passed.
 */

import * as fs from 'node:fs';
import * as http from 'node:http';
import * as https from 'node:https';
import * as net from 'node:net';
import * as path from 'node:path';
import * as tls from 'node:tls';
import {
  decodeLegacyNativeMapPayload,
  decodeNativeMapDatabasePayload,
  type NativeMap,
} from '../src/core/native-map-codec';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { extractMap } = require('../Webscripts/mapexporter.js') as {
  extractMap: (state: unknown, opts?: { capZoneTimeInTicks?: boolean }) => Record<string, unknown>;
};

export type SourceKind = 'b1-best' | 'b1-search' | 'b2-search' | 'b2-fresh' | 'picks' | 'hot';
export type HotGameMode = 'hot' | 'ard' | 'sp';
export type OutputSort = 'rank' | 'score' | 'upvotes' | 'ratio' | 'newest' | 'none';

export interface RawProxyEntry {
  proxy?: string;
  protocol?: string;
  ip?: string;
  port?: number;
  alive?: boolean;
  ssl?: boolean;
  anonymity?: string;
  uptime?: number;
  timeout?: number;
  average_timeout?: number;
}

export interface NormalizedProxy {
  url: string;
  protocol: 'http' | 'socks5';
  host: string;
  port: number;
  ssl: boolean;
  anonymity: string;
  uptime: number;
  timeoutMs: number;
  // Runtime health state
  attempts: number;
  successes: number;
  failures: number;
  consecutiveFailures: number;
  cooldownUntil: number;
  dead: boolean;
  lastError: string | null;
}

export interface RawMapListEntry {
  source: SourceKind;
  dbv: 1 | 2;
  id: number | null;
  name: string;
  author: string;
  date: string;
  modifiedDate: string | null;
  vu: number;
  vd: number;
  pub: boolean;
  score: number | null;
  leveldata: string;
  remix?: {
    id: number | null;
    name: string;
    author: string;
    db: number | null;
  };
}

export interface CliOptions {
  source: SourceKind;
  limit: number;
  outDir: string;
  proxiesPath: string;
  direct: boolean;
  concurrency: number;
  timeoutMs: number;
  maxAttemptsPerRequest: number;
  maxPages: number;
  // API search params
  search: string;
  sort: 'ctr' | 'id' | 'best' | 'newest';
  searchAuthor: boolean;
  searchName: boolean;
  hotness: number;
  hotMode: HotGameMode;
  // Client-side filters
  filterRegex: RegExp | null;
  minUpvotes: number;
  minScore: number;
  minVotes: number;
  maxDownvoteRatio: number;
  excludeIds: Set<number>;
  mode: string | null;
  sortOut: OutputSort;
  validOnly: boolean;
  help: boolean;
}

export const DEFAULT_PROXIES_PATH = process.env.BONK_PROXIES_PATH ?? '';
export const DEFAULT_OUT_DIR = 'maps/top100';
export const BONK2_HOST = 'bonk2.io';
export const BONK2_PORT = 443;

const ANONYMITY_RANK: Record<string, number> = {
  elite: 3,
  anonymous: 2,
  transparent: 1,
};

export function sanitizeFilename(name: string, id: number | null, fallbackIndex: number): string {
  const safe = (name || 'map').replace(/[^a-z0-9_-]/gi, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const suffix = id != null && Number.isFinite(id) ? String(id) : `idx${fallbackIndex}`;
  return `bonk_${safe || 'map'}_${suffix}.json`;
}

/**
 * Matches Bonk's client-side `decodeUrlParams` (alpha2s.deobf.js).
 */
export function decodeUrlParams(params: string): Record<string, string | string[]> {
  const mapList: Record<string, string | string[]> = {};
  if (!params) return mapList;

  const qPos = params.indexOf('?');
  const start = qPos >= 0 ? qPos + 1 : 0;
  const hPos = params.indexOf('#', start);
  const body = hPos >= 0 ? params.slice(start, hPos) : params.slice(start);

  for (const rawParam of body.split('&')) {
    if (!rawParam) continue;
    const param = rawParam.split('+').join(' ');
    const eqPos = param.indexOf('=');
    const rawName = eqPos > -1 ? param.slice(0, eqPos) : param;
    let value = '';
    if (eqPos > -1) {
      try {
        value = decodeURIComponent(param.slice(eqPos + 1));
      } catch {
        value = param.slice(eqPos + 1);
      }
    }
    const open = rawName.indexOf('[');
    if (open === -1) {
      let key = rawName;
      try {
        key = decodeURIComponent(rawName);
      } catch {
        // leave raw
      }
      mapList[key] = value;
    } else {
      const close = rawName.indexOf(']', open);
      const subKeyRaw = close > open ? rawName.slice(open + 1, close) : '';
      let key = rawName.slice(0, open);
      let subKey = subKeyRaw;
      try {
        key = decodeURIComponent(key);
        subKey = decodeURIComponent(subKeyRaw);
      } catch {
        // leave raw
      }
      if (!Array.isArray(mapList[key])) {
        mapList[key] = [];
      }
      const arr = mapList[key] as string[];
      if (!subKey) {
        arr.push(value);
      } else {
        const idx = Number(subKey);
        if (Number.isInteger(idx) && idx >= 0) {
          arr[idx] = value;
        }
      }
    }
  }
  return mapList;
}

export function rankProxies(entries: RawProxyEntry[]): NormalizedProxy[] {
  const out: NormalizedProxy[] = [];
  const seen = new Set<string>();

  for (const e of entries) {
    if (e.alive === false) continue;
    const proto = (e.protocol || '').toLowerCase();
    if (proto !== 'http' && proto !== 'socks5') continue;
    // Free HTTP proxies without SSL support reject HTTPS CONNECT tunnels (400/403).
    if (e.ssl === false) continue;

    let host = e.ip || '';
    let port = Number(e.port);
    let url = e.proxy || '';
    if (url) {
      try {
        const parsed = new URL(url);
        host = parsed.hostname;
        port = Number(parsed.port || (proto === 'http' ? 80 : 1080));
      } catch {
        // fall back to ip/port fields
      }
    }
    if (!host || !Number.isInteger(port) || port <= 0 || port > 65535) continue;
    if (!url) url = `${proto}://${host}:${port}`;
    if (seen.has(url)) continue;
    seen.add(url);

    const timeoutMs = Number.isFinite(e.timeout)
      ? Math.max(50, Number(e.timeout))
      : Number.isFinite(e.average_timeout)
        ? Math.max(50, Number(e.average_timeout))
        : 5000;

    out.push({
      url,
      protocol: proto,
      host,
      port,
      ssl: e.ssl !== false,
      anonymity: (e.anonymity || 'unknown').toLowerCase(),
      uptime: Number.isFinite(e.uptime) ? Number(e.uptime) : 0,
      timeoutMs,
      attempts: 0,
      successes: 0,
      failures: 0,
      consecutiveFailures: 0,
      cooldownUntil: 0,
      dead: false,
      lastError: null,
    });
  }

  out.sort((a, b) => {
    const anonDiff = (ANONYMITY_RANK[b.anonymity] ?? 0) - (ANONYMITY_RANK[a.anonymity] ?? 0);
    if (anonDiff !== 0) return anonDiff;
    // Prefer higher uptime, then lower latency.
    const upDiff = b.uptime - a.uptime;
    if (Math.abs(upDiff) > 0.5) return upDiff;
    return a.timeoutMs - b.timeoutMs;
  });

  return out;
}

export function loadProxyList(filePath: string): NormalizedProxy[] {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as
    | RawProxyEntry[]
    | { proxies?: RawProxyEntry[] };
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.proxies) ? raw.proxies : [];
  return rankProxies(list);
}

export class ProxyPool {
  readonly proxies: NormalizedProxy[];
  private cursor = 0;

  constructor(proxies: NormalizedProxy[]) {
    this.proxies = proxies;
  }

  get size(): number {
    return this.proxies.length;
  }

  next(): NormalizedProxy | null {
    const n = this.proxies.length;
    if (n === 0) return null;
    const now = Date.now();

    // First pass: prefer live, non-cooldown proxies with prior success or untried.
    for (let i = 0; i < n; i++) {
      const idx = (this.cursor + i) % n;
      const p = this.proxies[idx]!;
      if (p.dead) continue;
      if (p.cooldownUntil > now) continue;
      this.cursor = (idx + 1) % n;
      return p;
    }

    // Second pass: allow non-dead proxies whose cooldown hasn't expired (soonest first).
    let best: NormalizedProxy | null = null;
    for (const p of this.proxies) {
      if (p.dead) continue;
      if (!best || p.cooldownUntil < best.cooldownUntil) {
        best = p;
      }
    }
    return best;
  }

  reportSuccess(proxy: NormalizedProxy): void {
    proxy.attempts++;
    proxy.successes++;
    proxy.consecutiveFailures = 0;
    proxy.cooldownUntil = 0;
    proxy.lastError = null;
  }

  reportFailure(proxy: NormalizedProxy, error: string): void {
    proxy.attempts++;
    proxy.failures++;
    proxy.consecutiveFailures++;
    proxy.lastError = error;
    if (proxy.consecutiveFailures >= 3 && proxy.successes === 0) {
      proxy.dead = true;
      return;
    }
    const backoffMs = Math.min(60_000, 1_500 * 2 ** (proxy.consecutiveFailures - 1));
    proxy.cooldownUntil = Date.now() + backoffMs;
  }

  stats(): {
    total: number;
    tried: number;
    succeeded: number;
    failed: number;
    dead: number;
    workingProxies: Array<{ url: string; successes: number; failures: number }>;
  } {
    const workingProxies = this.proxies
      .filter((p) => p.successes > 0)
      .sort((a, b) => b.successes - a.successes)
      .map((p) => ({ url: p.url, successes: p.successes, failures: p.failures }));
    return {
      total: this.proxies.length,
      tried: this.proxies.filter((p) => p.attempts > 0).length,
      succeeded: this.proxies.reduce((acc, p) => acc + p.successes, 0),
      failed: this.proxies.reduce((acc, p) => acc + p.failures, 0),
      dead: this.proxies.filter((p) => p.dead).length,
      workingProxies,
    };
  }
}

function readHttpResponseBody(res: http.IncomingMessage, maxBytes = 20 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    res.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        res.destroy(new Error(`Response exceeded ${maxBytes} bytes`));
        return;
      }
      chunks.push(chunk);
    });
    res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    res.on('error', reject);
  });
}

function openHttpConnectTunnel(
  proxy: NormalizedProxy,
  targetHost: string,
  targetPort: number,
  timeoutMs: number,
): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (err: Error | null, socket?: net.Socket) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(socket!);
    };

    const req = http.request({
      host: proxy.host,
      port: proxy.port,
      method: 'CONNECT',
      path: `${targetHost}:${targetPort}`,
      timeout: timeoutMs,
      headers: {
        Host: `${targetHost}:${targetPort}`,
        'User-Agent': 'Mozilla/5.0',
      },
    });

    req.on('connect', (res, socket, head) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        done(new Error(`HTTP CONNECT ${res.statusCode}`));
        return;
      }
      if (head && head.length > 0) {
        socket.unshift(head);
      }
      done(null, socket);
    });

    req.on('timeout', () => {
      req.destroy(new Error(`CONNECT timeout after ${timeoutMs}ms`));
    });
    req.on('close', () => done(new Error('CONNECT closed before response')));
    req.on('error', (err) => done(err));
    req.end();
  });
}

function openSocks5Tunnel(
  proxy: NormalizedProxy,
  targetHost: string,
  targetPort: number,
  timeoutMs: number,
): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let stage: 'greeting' | 'connect' = 'greeting';
    let buf = Buffer.alloc(0);

    const socket = net.connect({ host: proxy.host, port: proxy.port });
    const cleanup = () => {
      socket.removeAllListeners('data');
      socket.removeAllListeners('timeout');
    };
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      socket.destroy();
      reject(err);
    };

    socket.setTimeout(timeoutMs, () => fail(new Error(`SOCKS5 timeout after ${timeoutMs}ms`)));
    socket.on('error', fail);
    socket.on('close', () => fail(new Error('SOCKS5 socket closed before connect')));
    socket.on('connect', () => {
      // VER=5, NMETHODS=1, METHOD=0 (no auth)
      socket.write(Buffer.from([0x05, 0x01, 0x00]));
    });

    socket.on('data', (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === 'greeting') {
        if (buf.length < 2) return;
        if (buf[0] !== 0x05 || buf[1] !== 0x00) {
          fail(new Error(`SOCKS5 auth rejected (${buf[0]}, ${buf[1]})`));
          return;
        }
        buf = buf.subarray(2);
        stage = 'connect';
        const hostBuf = Buffer.from(targetHost, 'utf8');
        const req = Buffer.alloc(4 + 1 + hostBuf.length + 2);
        req[0] = 0x05; // VER
        req[1] = 0x01; // CONNECT
        req[2] = 0x00; // RSV
        req[3] = 0x03; // ATYP=DOMAINNAME
        req[4] = hostBuf.length;
        hostBuf.copy(req, 5);
        req.writeUInt16BE(targetPort, 5 + hostBuf.length);
        socket.write(req);
      }

      if (stage === 'connect') {
        if (buf.length < 4) return;
        if (buf[0] !== 0x05 || buf[1] !== 0x00) {
          fail(new Error(`SOCKS5 connect failed (rep=${buf[1]})`));
          return;
        }
        const atyp = buf[3];
        let needLen = 0;
        if (atyp === 0x01) needLen = 4 + 4 + 2;
        else if (atyp === 0x04) needLen = 4 + 16 + 2;
        else if (atyp === 0x03) {
          if (buf.length < 5) return;
          needLen = 4 + 1 + buf[4]! + 2;
        } else {
          fail(new Error(`SOCKS5 unknown atyp=${atyp}`));
          return;
        }
        if (buf.length < needLen) return;
        const remainder = buf.subarray(needLen);
        settled = true;
        cleanup();
        if (remainder.length > 0) socket.unshift(remainder);
        resolve(socket);
      }
    });
  });
}

function httpsRequestOverSocket(
  socket: net.Socket,
  host: string,
  method: 'GET' | 'POST',
  urlPath: string,
  body: string | null,
  timeoutMs: number,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err: Error | null, res?: { status: number; body: string }) => {
      if (settled) return;
      settled = true;
      if (err) {
        tlsSocket.destroy();
        reject(err);
      } else {
        resolve(res!);
      }
    };

    const tlsSocket = tls.connect({
      socket,
      servername: host,
      ALPNProtocols: ['http/1.1'],
    });

    const timer = setTimeout(() => {
      finish(new Error(`TLS/HTTP timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    tlsSocket.on('error', (err) => {
      clearTimeout(timer);
      finish(err);
    });
    tlsSocket.on('close', () => {
      clearTimeout(timer);
      finish(new Error('TLS socket closed before HTTP response'));
    });

    const headers: Record<string, string | number> = {
      Host: host,
      Accept: 'application/json, text/plain, */*',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Connection: 'close',
    };
    if (body !== null) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    }

    const req = https.request(
      {
        host,
        path: urlPath,
        method,
        headers,
        createConnection: () => tlsSocket,
      },
      async (res) => {
        try {
          const text = await readHttpResponseBody(res);
          clearTimeout(timer);
          tlsSocket.destroy();
          finish(null, { status: res.statusCode ?? 0, body: text });
        } catch (err) {
          clearTimeout(timer);
          finish(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    req.on('error', (err) => {
      clearTimeout(timer);
      finish(err);
    });
    if (body !== null) req.write(body);
    req.end();
  });
}

function directHttpsRequest(
  host: string,
  port: number,
  method: 'GET' | 'POST',
  urlPath: string,
  body: string | null,
  timeoutMs: number,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string | number> = {
      Host: host,
      Accept: 'application/json, text/plain, */*',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Connection: 'close',
    };
    if (body !== null) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    }

    const req = https.request(
      { host, port, path: urlPath, method, headers, timeout: timeoutMs },
      async (res) => {
        try {
          const text = await readHttpResponseBody(res);
          resolve({ status: res.statusCode ?? 0, body: text });
        } catch (err) {
          reject(err);
        }
      },
    );
    req.on('timeout', () => req.destroy(new Error(`Direct timeout after ${timeoutMs}ms`)));
    req.on('close', () => reject(new Error('Direct request closed before response')));
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function fetchWithPool(
  pool: ProxyPool | null,
  direct: boolean,
  method: 'GET' | 'POST',
  urlPath: string,
  formBody: string | null,
  timeoutMs: number,
  maxAttempts: number,
): Promise<string> {
  if (direct) {
    const res = await directHttpsRequest(BONK2_HOST, BONK2_PORT, method, urlPath, formBody, timeoutMs);
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} for ${urlPath}`);
    }
    return res.body;
  }
  if (!pool || pool.size === 0) {
    throw new Error('No HTTPS-capable proxies loaded. Pass --proxies <file> or explicitly pass --direct.');
  }

  let lastErr: Error | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const proxy = pool.next();
    if (!proxy) break;
    try {
      const socket =
        proxy.protocol === 'http'
          ? await openHttpConnectTunnel(proxy, BONK2_HOST, BONK2_PORT, timeoutMs)
          : await openSocks5Tunnel(proxy, BONK2_HOST, BONK2_PORT, timeoutMs);
      const res = await httpsRequestOverSocket(socket, BONK2_HOST, method, urlPath, formBody, timeoutMs);
      if (res.status < 200 || res.status >= 300) {
        throw new Error(`HTTP ${res.status}`);
      }
      if (!res.body || res.body.trim().length === 0) {
        throw new Error('Empty response body');
      }
      pool.reportSuccess(proxy);
      return res.body;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastErr = new Error(`${proxy.url}: ${msg}`);
      pool.reportFailure(proxy, msg);
      // Small jitter before retrying another proxy.
      await new Promise((r) => setTimeout(r, 50 + Math.floor(Math.random() * 150)));
    }
  }
  throw lastErr ?? new Error(`All ${maxAttempts} proxy attempts failed for ${urlPath}`);
}

export function parseBonk1ListResponse(rawJson: string, source: SourceKind): RawMapListEntry[] {
  const parsed = JSON.parse(rawJson) as { r?: string; e?: string; maps?: string };
  if (parsed.r !== 'success') {
    throw new Error(`Bonk 1 API returned r=${parsed.r ?? 'unknown'} e=${parsed.e ?? ''}`);
  }
  if (typeof parsed.maps !== 'string') return [];

  const params = decodeUrlParams(parsed.maps);
  const count = Number.parseInt(String(params.cant ?? '0'), 10);
  if (!Number.isFinite(count) || count <= 0) return [];

  const entries: RawMapListEntry[] = [];
  for (let i = 0; i < count; i++) {
    const leveldata = String(params[`leveldata${i}`] ?? '');
    if (!leveldata) continue;
    const rawId = Number.parseInt(String(params[`mapid${i}`] ?? ''), 10);
    const vu = Number.parseInt(String(params[`thumbsup${i}`] ?? '0'), 10);
    const vd = Number.parseInt(String(params[`thumbsdown${i}`] ?? '0'), 10);
    const rawScore = params[`score${i}`] !== undefined ? Number(params[`score${i}`]) : null;
    entries.push({
      source,
      dbv: 1,
      id: Number.isFinite(rawId) ? rawId : null,
      name: String(params[`mapname${i}`] ?? ''),
      author: String(params[`authorname${i}`] ?? ''),
      date: String(params[`creationdate${i}`] ?? ''),
      modifiedDate: params[`modifieddate${i}`] ? String(params[`modifieddate${i}`]) : null,
      vu: Number.isFinite(vu) ? vu : 0,
      vd: Number.isFinite(vd) ? vd : 0,
      pub: String(params[`public${i}`] ?? '0') === '1',
      score: rawScore !== null && Number.isFinite(rawScore) ? rawScore : null,
      leveldata,
    });
  }
  return entries;
}

export function parseBonk2ListResponse(rawJson: string, source: SourceKind): RawMapListEntry[] {
  const parsed = JSON.parse(rawJson) as {
    r?: string;
    e?: string;
    maps?: Array<Record<string, unknown>>;
  };
  if (parsed.r !== 'success') {
    throw new Error(`Bonk 2 API returned r=${parsed.r ?? 'unknown'} e=${parsed.e ?? ''}`);
  }
  if (!Array.isArray(parsed.maps)) return [];

  const entries: RawMapListEntry[] = [];
  for (const item of parsed.maps) {
    if (!item || typeof item !== 'object') continue;
    const leveldata = typeof item.leveldata === 'string' ? item.leveldata : '';
    if (!leveldata) continue;
    const rawId = Number.parseInt(String(item.id ?? item.mapid ?? ''), 10);
    const vu = Number.parseInt(String(item.vu ?? item.thumbsup ?? '0'), 10);
    const vd = Number.parseInt(String(item.vd ?? item.thumbsdown ?? '0'), 10);
    const remixId = item.remixid !== undefined ? Number.parseInt(String(item.remixid), 10) : null;
    const remixDb = item.remixdb !== undefined ? Number.parseInt(String(item.remixdb), 10) : null;
    entries.push({
      source,
      dbv: 2,
      id: Number.isFinite(rawId) ? rawId : null,
      name: String(item.name ?? item.mapname ?? ''),
      author: String(item.authorname ?? ''),
      date: String(item.publisheddate ?? item.creationdate ?? ''),
      modifiedDate: item.modifieddate ? String(item.modifieddate) : null,
      vu: Number.isFinite(vu) ? vu : 0,
      vd: Number.isFinite(vd) ? vd : 0,
      pub: item.published === undefined ? true : Number(item.published) === 1 || item.published === true,
      score: null,
      leveldata,
      remix:
        item.remixname || item.remixauthor || (remixId != null && Number.isFinite(remixId))
          ? {
              id: remixId != null && Number.isFinite(remixId) ? remixId : null,
              name: String(item.remixname ?? ''),
              author: String(item.remixauthor ?? ''),
              db: remixDb != null && Number.isFinite(remixDb) ? remixDb : null,
            }
          : undefined,
    });
  }
  return entries;
}

export function decodeAndExtractMap(entry: RawMapListEntry): {
  nativeMap: NativeMap;
  exported: Record<string, unknown>;
} {
  let nativeMap: NativeMap;
  if (entry.dbv === 1) {
    try {
      nativeMap = decodeLegacyNativeMapPayload(entry.leveldata);
    } catch {
      nativeMap = decodeNativeMapDatabasePayload(entry.leveldata);
    }
  } else {
    try {
      nativeMap = decodeNativeMapDatabasePayload(entry.leveldata);
    } catch {
      nativeMap = decodeLegacyNativeMapPayload(entry.leveldata);
    }
  }

  // Merge authoritative list metadata (mirrors alpha2s add1Maps / addHot / addPicks).
  nativeMap.m.n = entry.name || nativeMap.m.n;
  nativeMap.m.a = entry.author || nativeMap.m.a;
  if (entry.id != null) nativeMap.m.dbid = entry.id;
  if (entry.date) nativeMap.m.date = entry.date;
  nativeMap.m.vu = entry.vu;
  nativeMap.m.vd = entry.vd;
  nativeMap.m.dbv = entry.dbv;
  nativeMap.m.pub = entry.pub;
  if (entry.remix) {
    if (entry.remix.id != null) nativeMap.m.rxid = entry.remix.id;
    if (entry.remix.name) nativeMap.m.rxn = entry.remix.name;
    if (entry.remix.author) nativeMap.m.rxa = entry.remix.author;
    if (entry.remix.db != null) nativeMap.m.rxdb = entry.remix.db;
  }

  const exported = extractMap(nativeMap);
  return { nativeMap, exported };
}

export function deduplicateEntries(entries: RawMapListEntry[]): RawMapListEntry[] {
  const seen = new Set<string>();
  const out: RawMapListEntry[] = [];
  for (const e of entries) {
    const key = e.id != null ? `id:${e.id}:${e.dbv}` : `na:${e.name.toLowerCase()}|${e.author.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

export function applyEntryFilters(entries: RawMapListEntry[], opts: CliOptions): RawMapListEntry[] {
  return entries.filter((e) => {
    if (e.id != null && opts.excludeIds.has(e.id)) return false;
    if (opts.filterRegex && !opts.filterRegex.test(e.name) && !opts.filterRegex.test(e.author)) {
      return false;
    }
    const totalVotes = e.vu + e.vd;
    const score = e.vu - e.vd;
    if (e.vu < opts.minUpvotes) return false;
    if (score < opts.minScore) return false;
    if (totalVotes < opts.minVotes) return false;
    if (opts.maxDownvoteRatio < 1 && totalVotes > 0 && e.vd / totalVotes > opts.maxDownvoteRatio) {
      return false;
    }
    return true;
  });
}

export function sortEntries(entries: RawMapListEntry[], sortOut: OutputSort): RawMapListEntry[] {
  if (sortOut === 'rank' || sortOut === 'none') return entries;
  const copy = [...entries];
  if (sortOut === 'score') {
    copy.sort((a, b) => b.vu - b.vd - (a.vu - a.vd));
  } else if (sortOut === 'upvotes') {
    copy.sort((a, b) => b.vu - a.vu);
  } else if (sortOut === 'ratio') {
    const ratio = (e: RawMapListEntry) => (e.vu + e.vd > 0 ? e.vu / (e.vu + e.vd) : 0);
    copy.sort((a, b) => ratio(b) - ratio(a) || b.vu - a.vu);
  } else if (sortOut === 'newest') {
    copy.sort((a, b) => b.date.localeCompare(a.date));
  }
  return copy;
}

export function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    source: 'b1-best',
    limit: 100,
    outDir: DEFAULT_OUT_DIR,
    proxiesPath: DEFAULT_PROXIES_PATH,
    direct: false,
    concurrency: 4,
    timeoutMs: 12_000,
    maxAttemptsPerRequest: 25,
    maxPages: 12,
    search: '',
    sort: 'ctr',
    searchAuthor: true,
    searchName: true,
    hotness: 7,
    hotMode: 'hot',
    filterRegex: null,
    minUpvotes: 0,
    minScore: -Infinity,
    minVotes: 0,
    maxDownvoteRatio: 1,
    excludeIds: new Set(),
    mode: null,
    sortOut: 'rank',
    validOnly: true,
    help: false,
  };

  const nextVal = (i: number, flag: string): string => {
    if (i + 1 >= argv.length) throw new Error(`Missing value for ${flag}`);
    return argv[i + 1]!;
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--source') {
      const v = nextVal(i++, a) as SourceKind;
      if (!['b1-best', 'b1-search', 'b2-search', 'b2-fresh', 'picks', 'hot'].includes(v)) {
        throw new Error(`Invalid --source: ${v}`);
      }
      opts.source = v;
    } else if (a === '--limit') opts.limit = Math.max(1, Number.parseInt(nextVal(i++, a), 10));
    else if (a === '--out') opts.outDir = nextVal(i++, a);
    else if (a === '--proxies') opts.proxiesPath = nextVal(i++, a);
    else if (a === '--direct' || a === '--no-proxy') opts.direct = true;
    else if (a === '--concurrency') opts.concurrency = Math.max(1, Number.parseInt(nextVal(i++, a), 10));
    else if (a === '--timeout-ms') opts.timeoutMs = Math.max(1000, Number.parseInt(nextVal(i++, a), 10));
    else if (a === '--max-attempts') opts.maxAttemptsPerRequest = Math.max(1, Number.parseInt(nextVal(i++, a), 10));
    else if (a === '--max-pages') opts.maxPages = Math.max(1, Number.parseInt(nextVal(i++, a), 10));
    else if (a === '--search') opts.search = nextVal(i++, a);
    else if (a === '--sort') {
      const v = nextVal(i++, a) as CliOptions['sort'];
      if (!['ctr', 'id', 'best', 'newest'].includes(v)) throw new Error(`Invalid --sort: ${v}`);
      opts.sort = v;
    } else if (a === '--author-only') {
      opts.searchAuthor = true;
      opts.searchName = false;
    } else if (a === '--name-only') {
      opts.searchAuthor = false;
      opts.searchName = true;
    } else if (a === '--hotness') opts.hotness = Math.min(7, Math.max(1, Number.parseInt(nextVal(i++, a), 10)));
    else if (a === '--hot-mode') {
      const v = nextVal(i++, a) as HotGameMode;
      if (!['hot', 'ard', 'sp'].includes(v)) throw new Error(`Invalid --hot-mode: ${v}`);
      opts.hotMode = v;
    } else if (a === '--filter') opts.filterRegex = new RegExp(nextVal(i++, a), 'i');
    else if (a === '--min-upvotes') opts.minUpvotes = Number(nextVal(i++, a));
    else if (a === '--min-score') opts.minScore = Number(nextVal(i++, a));
    else if (a === '--min-votes') opts.minVotes = Number(nextVal(i++, a));
    else if (a === '--max-downvote-ratio') opts.maxDownvoteRatio = Number(nextVal(i++, a));
    else if (a === '--exclude-ids') {
      for (const idStr of nextVal(i++, a).split(',')) {
        const id = Number.parseInt(idStr.trim(), 10);
        if (Number.isFinite(id)) opts.excludeIds.add(id);
      }
    } else if (a === '--mode') opts.mode = nextVal(i++, a).trim();
    else if (a === '--sort-out') {
      const v = nextVal(i++, a) as OutputSort;
      if (!['rank', 'score', 'upvotes', 'ratio', 'newest', 'none'].includes(v)) {
        throw new Error(`Invalid --sort-out: ${v}`);
      }
      opts.sortOut = v;
    } else if (a === '--include-invalid') opts.validOnly = false;
    else {
      throw new Error(`Unknown flag: ${a}`);
    }
  }

  return opts;
}

function printHelp(): void {
  console.log(`Usage: npx tsx scripts/fetch-bonk-top100.ts [options]

Sources:
  --source <name>         b1-best (default), b1-search, b2-search, b2-fresh, picks, hot
  --search <query>        Required for b1-search / b2-search
  --sort <sort>           API sort: ctr|id (b1-search) or best|newest (b2-search)
  --author-only           Search author names only
  --name-only             Search map names only
  --hotness <1-7>         Hotness level for --source hot (1=newest, 7=top rated; default: 7)
  --hot-mode <mode>       hot|ard|sp for --source hot (default: hot)

Filters:
  --limit <n>             Target number of exported maps (default: 100)
  --filter <regex>        Case-insensitive regex on map name or author
  --min-upvotes <n>       Minimum thumbs-up count
  --min-score <n>         Minimum (upvotes - downvotes)
  --min-votes <n>         Minimum (upvotes + downvotes)
  --max-downvote-ratio <r> Maximum vd / (vu + vd), e.g. 0.25
  --exclude-ids <csv>     Comma-separated map IDs to skip
  --mode <mode>           Filter decoded map metadata.mode (e.g. b, ar, ard, sp)
  --sort-out <sort>       rank (default), score, upvotes, ratio, newest, none

Networking & Output:
  --proxies <path>        Proxy JSON file (default: ${DEFAULT_PROXIES_PATH})
  --direct                Bypass proxies and connect directly to bonk2.io
  --concurrency <n>       Parallel page requests (default: 4)
  --timeout-ms <ms>       Per-attempt proxy/TLS timeout (default: 12000)
  --max-attempts <n>      Max proxy retries per page (default: 25)
  --max-pages <n>         Max 32-map pages to fetch (default: 12)
  --out <dir>             Output directory (default: ${DEFAULT_OUT_DIR})
`);
}

async function fetchSourcePages(
  opts: CliOptions,
  pool: ProxyPool | null,
): Promise<{ entries: RawMapListEntry[]; pagesFetched: number }> {
  if (opts.source === 'picks') {
    const raw = await fetchWithPool(
      pool,
      opts.direct,
      'GET',
      '/scripts/hotmaps/picks.txt',
      null,
      opts.timeoutMs,
      opts.maxAttemptsPerRequest,
    );
    return { entries: parseBonk2ListResponse(raw, 'picks'), pagesFetched: 1 };
  }

  if (opts.source === 'hot') {
    const urlPath = `/scripts/hotmaps/cache3_${opts.hotness}_${opts.hotMode}.txt`;
    const raw = await fetchWithPool(
      pool,
      opts.direct,
      'GET',
      urlPath,
      null,
      opts.timeoutMs,
      opts.maxAttemptsPerRequest,
    );
    return { entries: parseBonk2ListResponse(raw, 'hot'), pagesFetched: 1 };
  }

  if ((opts.source === 'b1-search' || opts.source === 'b2-search') && !opts.search) {
    throw new Error(`--search <query> is required for --source ${opts.source}`);
  }

  const pageSize = 32;
  const needPages = Math.min(opts.maxPages, Math.ceil((opts.limit * 1.4) / pageSize));
  const initialBatch = Math.max(1, needPages);

  const fetchOnePage = async (pageIdx: number): Promise<RawMapListEntry[]> => {
    const startingfrom = pageIdx * pageSize;
    let urlPath = '/scripts/map_b1_getbest.php';
    let body = `startingfrom=${startingfrom}`;
    let isBonk1 = true;

    if (opts.source === 'b1-search') {
      urlPath = '/scripts/map_b1_getsearch.php';
      const params = new URLSearchParams({
        searchsort: opts.sort === 'id' || opts.sort === 'newest' ? 'id' : 'ctr',
        searchauthor: opts.searchAuthor ? 'true' : '',
        searchmapname: opts.searchName ? 'true' : '',
        startingfrom: String(startingfrom),
        searchstring: opts.search,
      });
      body = params.toString();
    } else if (opts.source === 'b2-search') {
      urlPath = '/scripts/map_getsearch.php';
      isBonk1 = false;
      const params = new URLSearchParams({
        searchsort: opts.sort === 'newest' || opts.sort === 'id' ? 'newest' : 'best',
        searchauthor: opts.searchAuthor ? 'true' : 'false',
        searchmapname: opts.searchName ? 'true' : 'false',
        startingfrom: String(startingfrom),
        searchstring: opts.search,
      });
      body = params.toString();
    } else if (opts.source === 'b2-fresh') {
      urlPath = '/scripts/map_getfresh.php';
      isBonk1 = false;
    }

    const raw = await fetchWithPool(
      pool,
      opts.direct,
      'POST',
      urlPath,
      body,
      opts.timeoutMs,
      opts.maxAttemptsPerRequest,
    );
    return isBonk1 ? parseBonk1ListResponse(raw, opts.source) : parseBonk2ListResponse(raw, opts.source);
  };

  // Bounded worker pool for parallel page fetches.
  const results: Array<RawMapListEntry[] | null> = new Array(initialBatch).fill(null);
  let nextPage = 0;
  let pagesFetched = 0;

  const workers = Array.from({ length: Math.min(opts.concurrency, initialBatch) }, async () => {
    while (true) {
      const pageIdx = nextPage++;
      if (pageIdx >= initialBatch) break;
      const pageEntries = await fetchOnePage(pageIdx);
      results[pageIdx] = pageEntries;
      pagesFetched++;
      console.log(`[top100] Page ${pageIdx + 1} (offset ${pageIdx * pageSize}): ${pageEntries.length} maps`);
    }
  });
  await Promise.all(workers);

  const all: RawMapListEntry[] = [];
  for (const r of results) {
    if (r) all.push(...r);
  }

  // If filters removed too many maps, sequentially pull extra pages up to maxPages.
  let filteredCount = applyEntryFilters(deduplicateEntries(all), opts).length;
  let extraPage = initialBatch;
  while (filteredCount < opts.limit && extraPage < opts.maxPages) {
    const more = await fetchOnePage(extraPage++);
    pagesFetched++;
    if (more.length === 0) break;
    all.push(...more);
    filteredCount = applyEntryFilters(deduplicateEntries(all), opts).length;
  }

  return { entries: all, pagesFetched };
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const startedAt = Date.now();
  let pool: ProxyPool | null = null;
  if (!opts.direct) {
    const ranked = loadProxyList(opts.proxiesPath);
    pool = new ProxyPool(ranked);
    console.log(
      `[top100] Loaded ${pool.size} HTTPS-capable proxies from ${opts.proxiesPath} ` +
        `(top: ${ranked.slice(0, 3).map((p) => `${p.protocol}://${p.host}:${p.port}`).join(', ')})`,
    );
  } else {
    console.log('[top100] --direct enabled: connecting directly to bonk2.io');
  }

  console.log(`[top100] Fetching source=${opts.source} limit=${opts.limit} concurrency=${opts.concurrency}...`);
  const { entries: rawEntries, pagesFetched } = await fetchSourcePages(opts, pool);
  const deduped = deduplicateEntries(rawEntries);
  const preFiltered = sortEntries(applyEntryFilters(deduped, opts), opts.sortOut);

  fs.mkdirSync(opts.outDir, { recursive: true });

  const exportedMaps: Array<{
    rank: number;
    file: string;
    id: number | null;
    name: string;
    author: string;
    date: string;
    dbv: number;
    mode: string | null;
    vu: number;
    vd: number;
    score: number;
    ratio: number | null;
    shapes: number;
    bodies: number;
    joints: number;
    spawns: number;
    capZones: number;
  }> = [];
  const decodeFailures: Array<{ id: number | null; name: string; error: string }> = [];

  for (const entry of preFiltered) {
    if (exportedMaps.length >= opts.limit) break;
    try {
      const { exported } = decodeAndExtractMap(entry);
      const meta = (exported.metadata ?? {}) as Record<string, unknown>;
      const mode = typeof meta.mode === 'string' && meta.mode.length > 0 ? meta.mode : null;
      if (opts.mode && mode !== opts.mode) continue;

      const rank = exportedMaps.length + 1;
      const fileName = sanitizeFilename(entry.name, entry.id, rank);
      const outPath = path.join(opts.outDir, fileName);
      fs.writeFileSync(outPath, JSON.stringify(exported, null, 2), 'utf8');

      const totalVotes = entry.vu + entry.vd;
      exportedMaps.push({
        rank,
        file: fileName,
        id: entry.id,
        name: entry.name,
        author: entry.author,
        date: entry.date,
        dbv: entry.dbv,
        mode,
        vu: entry.vu,
        vd: entry.vd,
        score: entry.vu - entry.vd,
        ratio: totalVotes > 0 ? Number((entry.vu / totalVotes).toFixed(4)) : null,
        shapes: Array.isArray(exported.physicsShapes) ? exported.physicsShapes.length : 0,
        bodies: Array.isArray(exported.physicsBodies) ? exported.physicsBodies.length : 0,
        joints: Array.isArray(exported.physicsJoints) ? exported.physicsJoints.length : 0,
        spawns: Array.isArray(exported.spawns) ? exported.spawns.length : 0,
        capZones: Array.isArray(exported.capZones) ? exported.capZones.length : 0,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      decodeFailures.push({ id: entry.id, name: entry.name, error: msg });
      if (!opts.validOnly) {
        console.warn(`[top100] Decode failed for ${entry.id ?? '?'} "${entry.name}": ${msg}`);
      }
    }
  }

  const elapsedMs = Date.now() - startedAt;
  const manifest = {
    generatedAt: new Date().toISOString(),
    elapsedMs,
    source: opts.source,
    direct: opts.direct,
    filters: {
      limit: opts.limit,
      search: opts.search || null,
      sort: opts.sort,
      sortOut: opts.sortOut,
      filter: opts.filterRegex ? opts.filterRegex.source : null,
      minUpvotes: opts.minUpvotes,
      minScore: Number.isFinite(opts.minScore) ? opts.minScore : null,
      minVotes: opts.minVotes,
      maxDownvoteRatio: opts.maxDownvoteRatio,
      mode: opts.mode,
      excludeIds: [...opts.excludeIds],
    },
    counts: {
      pagesFetched,
      rawFetched: rawEntries.length,
      deduped: deduped.length,
      afterPreFilter: preFiltered.length,
      exported: exportedMaps.length,
      decodeFailures: decodeFailures.length,
    },
    proxyStats: pool ? pool.stats() : null,
    decodeFailures,
    maps: exportedMaps,
  };

  const manifestPath = path.join(opts.outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  console.log(
    `[top100] Done in ${(elapsedMs / 1000).toFixed(2)}s: exported ${exportedMaps.length}/${opts.limit} maps ` +
      `(raw=${rawEntries.length}, deduped=${deduped.length}, decodeFailures=${decodeFailures.length}) -> ${manifestPath}`,
  );
  if (pool) {
    const ps = pool.stats();
    console.log(
      `[top100] Proxy stats: tried=${ps.tried}/${ps.total} ok=${ps.succeeded} fail=${ps.failed} dead=${ps.dead}`,
    );
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`[top100] Fatal: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
