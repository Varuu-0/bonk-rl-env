/**
 * Cross-platform one-command wrapper for `bonk-core`'s Rust benchmark suites.
 *
 * - `npm run bench:quick`: fast ~18s regression check (`--suite=quick`)
 * - `npm run bench:real`:  4-tier realistic benchmark (`--suite=real`):
 *     1. Auto-exports `.cache/bench_corpus` from `maps/top100` if missing.
 *     2. Auto-uses `.cache/replays` for Tier 2 if present.
 *     3. Runs `cargo run --release -p bonk-core --features json --example bench`
 *        with `--ab --json=.cache/bench-real.json` (forwards any extra args).
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2);
const suiteArg = args.find((a) => a.startsWith('--suite='))?.slice('--suite='.length) ?? 'quick';
const extraArgs = args.filter((a) => !a.startsWith('--suite='));

function run(cmd: string, cmdArgs: string[]): number {
  const res = spawnSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
  return res.status ?? 1;
}

if (suiteArg === 'real') {
  const corpusDir = path.join(ROOT, '.cache', 'bench_corpus');
  const manifestPath = path.join(corpusDir, 'manifest.json');
  if (!extraArgs.some((a) => a.startsWith('--maps-dir=')) && !fs.existsSync(manifestPath)) {
    console.log('[bench:real] Exporting stratified map corpus to .cache/bench_corpus...');
    const code = run('npx', [
      'tsx',
      'scripts/rust/export-bench-corpus.ts',
      '--maps-dir=maps/top100',
      '--out-dir=.cache/bench_corpus',
      '--per-bucket=12',
    ]);
    if (code !== 0) process.exit(code);
  }
  const hasJson = extraArgs.some((a) => a.startsWith('--json='));
  const hasAb = extraArgs.includes('--ab');
  const benchArgs = [
    'run',
    '--manifest-path',
    'rust/Cargo.toml',
    '-p',
    'bonk-core',
    '--features',
    'json',
    '--example',
    'bench',
    '--release',
    '--',
    '--suite=real',
    ...(hasAb ? [] : ['--ab']),
    ...(hasJson ? [] : ['--json=.cache/bench-real.json']),
    ...extraArgs,
  ];
  process.exit(run('cargo', benchArgs));
} else {
  const benchArgs = [
    'run',
    '--manifest-path',
    'rust/Cargo.toml',
    '-p',
    'bonk-core',
    '--features',
    'json',
    '--example',
    'bench',
    '--release',
    '--',
    ...extraArgs,
  ];
  process.exit(run('cargo', benchArgs));
}
