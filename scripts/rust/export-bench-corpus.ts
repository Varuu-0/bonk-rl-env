/**
 * Exports a stratified real-map benchmark corpus from `maps/top100/*.json` into
 * pre-normalized `SessionArena` JSON files readable directly by `bonk-core`'s
 * `bench --suite=real` runner (`arena_json::parse_session_arena_json`).
 *
 * Buckets (matching the real-map complexity tiers):
 *   - light:   1-5 active physics fixtures, 0 joints, no active force zones / shrink
 *   - typical: 6-39 active physics fixtures or 1-19 joints (no heavy flags)
 *   - heavy:   40+ active physics fixtures, or 20+ joints, or active force zones / shrink
 *
 * Usage:
 *   npx tsx scripts/rust/export-bench-corpus.ts [--maps-dir=maps/top100] [--out-dir=.cache/bench_corpus] [--per-bucket=12]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { NativeDynamicArena } from '../../src/core/native-session';
import { normalizeNativeMap, type NativeMapPhysics } from '../../src/core/native-map-state';
import { convertMapForRunner } from '../../src/render/canvas-runner';
import type { NativeSpawn } from '../../src/core/native-spawns';

interface ManifestEntry {
  file: string;
  source: string;
  bucket: 'light' | 'typical' | 'heavy';
  activeFixtures: number;
  bodies: number;
  joints: number;
  hasForceZone: boolean;
  hasShrink: boolean;
  hasCapZone: boolean;
  quality: 1 | 2;
}

function getArg(prefix: string, fallback: string): string {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

function convertSpawnsToWorld(
  spawns: ReturnType<typeof convertMapForRunner>['spawns'],
  ppm: number,
): NativeSpawn[] {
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

function pickSpread<T>(sorted: T[], count: number): T[] {
  if (sorted.length <= count) return sorted;
  if (count <= 1) return [sorted[Math.floor(sorted.length / 2)]];
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i * (sorted.length - 1)) / (count - 1));
    out.push(sorted[idx]);
  }
  return out;
}

function main() {
  const mapsDir = path.resolve(process.cwd(), getArg('--maps-dir=', 'maps/top100'));
  const outDir = path.resolve(process.cwd(), getArg('--out-dir=', '.cache/bench_corpus'));
  const perBucket = Math.max(1, Number(getArg('--per-bucket=', '12')));

  fs.mkdirSync(outDir, { recursive: true });
  const files = fs
    .readdirSync(mapsDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const buckets: Record<'light' | 'typical' | 'heavy', Array<{ entry: ManifestEntry; arena: NativeDynamicArena }>> = {
    light: [],
    typical: [],
    heavy: [],
  };

  let skipped = 0;
  for (const name of files) {
    const full = path.join(mapsDir, name);
    try {
      const raw = JSON.parse(fs.readFileSync(full, 'utf8'));
      const conv = convertMapForRunner(raw, name);
      if (conv.spawns.length === 0 || !conv.spawns.some((sp) => sp.ffa)) {
        skipped++;
        continue;
      }
      const physics: NativeMapPhysics = normalizeNativeMap(conv.source);
      const bodies = physics.bodies.filter(Boolean).length;
      const activeFixtures = physics.fixtures.filter((f) => f && !f.np).length;
      const joints = physics.joints.filter(Boolean).length;
      const hasForceZone = physics.bodies.some((b) => Boolean(b?.fz?.on));
      const hasShrink = physics.shapes.some((s) => Boolean(s?.sk));
      const hasCapZone = conv.authoredCapZones.length > 0;
      const bucket: 'light' | 'typical' | 'heavy' =
        activeFixtures >= 40 || joints >= 20 || hasForceZone || hasShrink
          ? 'heavy'
          : activeFixtures <= 5 && joints === 0
            ? 'light'
            : 'typical';

      const arena: NativeDynamicArena = {
        ppm: physics.ppm,
        settings: {
          respawn: false,
          noCollision: conv.noCollision,
          fly: conv.fly,
          quality: conv.quality,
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

      const safeName = name.replace(/[^a-zA-Z0-9_.-]/g, '_');
      buckets[bucket].push({
        entry: {
          file: safeName,
          source: name,
          bucket,
          activeFixtures,
          bodies,
          joints,
          hasForceZone,
          hasShrink,
          hasCapZone,
          quality: conv.quality,
        },
        arena,
      });
    } catch {
      skipped++;
    }
  }

  const manifest: ManifestEntry[] = [];
  for (const b of ['light', 'typical', 'heavy'] as const) {
    buckets[b].sort((a, c) =>
      a.entry.activeFixtures !== c.entry.activeFixtures
        ? a.entry.activeFixtures - c.entry.activeFixtures
        : a.entry.joints - c.entry.joints || a.entry.source.localeCompare(c.entry.source),
    );
    const chosen = pickSpread(buckets[b], perBucket);
    for (const item of chosen) {
      fs.writeFileSync(path.join(outDir, item.entry.file), JSON.stringify(item.arena));
      manifest.push(item.entry);
    }
    console.log(
      `bucket=${b}: available=${buckets[b].length}, exported=${chosen.length}`,
    );
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(
      {
        version: 1,
        sourceDir: path.relative(process.cwd(), mapsDir).replace(/\\/g, '/'),
        perBucket,
        skipped,
        entries: manifest,
      },
      null,
      2,
    ),
  );
  console.log(`Wrote ${manifest.length} normalized maps + manifest.json to ${outDir} (skipped=${skipped})`);
}

main();
