<div align="center">

# 🛠️ Scripts & Command Reference

**Complete CLI surface for testing, live Canvas 2D previews, differential validation, map scraping, and Rust parity.**

![npm](https://img.shields.io/badge/runner-npm%20%2B%20tsx-CB3837?style=for-the-badge&logo=npm&logoColor=white)
![Rust](https://img.shields.io/badge/rust%20tooling-scripts%2Frust%2F-DEA584?style=for-the-badge&logo=rust&logoColor=black)

<br />

[**Development & Testing**](#development--testing) · [**Oracle Validation**](#differential-oracle-validation) · [**Runners & Tooling**](#runners--tooling) · [**Rust Port Scripts**](#rust-port-scripts-scriptsrust)

</div>

---

> [!NOTE]
> [`package.json`](../package.json) is the source of truth for npm scripts. Rust fixture exporters, binding verifiers, and the 32-worker lockstep runner live under `scripts/rust/`.

## Development & Testing

| Command | Description |
| :--- | :--- |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm test` | Run all 24 Vitest unit and integration suites (`285` tests) |
| `npm run test:physics` | Focused physics, world, spawn, and session unit suites |
| `npm run test:render` | Map geometry, render math, snapshot ring, and sim-layer integration suites |
| `npm run format:check` | Check Prettier formatting across changed files |
| `npm run format:fix` | Auto-format repository files with Prettier |

## Differential Oracle Validation

| Command | Description |
| :--- | :--- |
| `npm run test:native-modes` | Compare all 6 Classic modes (`b`, `bs`, `sp`, `ar`, `ard`, `v`) against pinned `alpha2s` |
| `npm run test:native-map-joints` | Compare `lpj` / `lsj` joint maps against pinned `alpha2s` |
| `npm run test:native-football` | Compare Football (`f`) physics against pinned `alpha2s` |
| `npm run test:native-unified` | End-to-end dynamic map + mode session differential check |

> [!IMPORTANT]
> Differential suites require the hash-pinned reference artifacts documented in [`docs/PROVENANCE.md`](../docs/PROVENANCE.md) and [`validation/native/README.md`](../validation/native/README.md), failing closed with `BLOCKED` if absent.

## Runners & Tooling

| Command | Backing Script | Purpose |
| :--- | :--- | :--- |
| `npm run play:canvas` | `src/render/canvas-runner.ts` | Live 30 TPS HTML5 Canvas 2D server at `http://127.0.0.1:4174` (pass `-- --rust` to step via `bonk_napi`) |
| `npm run preview -- --map <map.json>` | `src/render/preview.ts` | Render static SVG preview frames to disk |
| `npm run preview:live -- --map <map.json>` | `src/render/preview-server.ts` | Serve live-updating SVG preview over HTTP |
| `npm run drift:live` | `src/tools/live-drift-server.ts` | Serve the live-drift browser comparison overlay |
| `npm run build:drift-userscript` | `scripts/build-live-drift-local.ts` | Bundle `Webscripts/bonk-live-drift-local.user.js` |
| `npm run fetch:top100 -- [options]` | `scripts/fetch-bonk-top100.ts` | Fetch, decode, and export Top Rated Bonk 2 maps (`--help` for flags) |
| `npx tsx scripts/generate-constants-manifest.ts` | `scripts/generate-constants-manifest.ts` | Regenerate `reference/manifests/backend-constants.json` |

## Rust Port Scripts (`scripts/rust/`)

| Script | Invocation | Purpose |
| :--- | :--- | :--- |
| `rust/verify-replays.ts` | `npx tsx scripts/rust/verify-replays.ts --per-mode=200 --unique-maps --alpha2s --workers=8` | 3-way `alpha2s` ↔ TS ↔ Rust real-replay verifier across all 7 modes with hash caching |
| `rust/run-bench.ts` | `npm run bench:quick` / `npm run bench:real` | One-command wrapper for `bonk-core`'s quick and 4-tier realistic benchmark suites |
| `rust/export-bench-corpus.ts` | `npx tsx scripts/rust/export-bench-corpus.ts [--out-dir=.cache/bench_corpus]` | Exports a stratified `light` / `typical` / `heavy` real-map corpus from `maps/top100` |
| `rust/update-bench-docs.mjs` | `node scripts/rust/update-bench-docs.mjs docs/assets/bench-latest.json` | Regenerates `docs/assets/perf-bench-tui.svg` and the `rust/README.md` benchmark table from JSON |
| `rust/verify-parity-massive.ts` | `npx tsx scripts/rust/verify-parity-massive.ts [--steps-per-test=1000000] [--chunks=4]` | Multi-worker live lockstep `0-bit` verifier comparing TypeScript vs `bonk_napi` across all 8 scenarios with random 1–24 tick press+hold combos |
| `rust/test_bonk_py.py` | `.venv\Scripts\python.exe scripts/rust/test_bonk_py.py` | Verifies `bonk_py` parity (`max f32 diff = 0`), `1T` vs `4T` determinism, and Rayon `step_into` SPS |
| `rust/test-bonk-napi.ts` | `npx tsx scripts/rust/test-bonk-napi.ts` | Verifies `RustSession` (`b`, `ar`, `v`, `wdb_sp`) 0-bit parity and `RustVecEnv` batch throughput |
| `rust/export-parity-fixtures.ts` | `npx tsx scripts/rust/export-parity-fixtures.ts` | Exports `safe_trig.txt`, `prng.txt`, `spawns.json`, and `classic_world_traces.json` to `validation/rust/` |
| `rust/export-session-fixtures.ts` | `npx tsx scripts/rust/export-session-fixtures.ts` | Exports `session_traces.json` to `validation/rust/` |
| `rust/export-football-fixtures.ts` | `npx tsx scripts/rust/export-football-fixtures.ts` | Exports `football_traces.json` to `validation/rust/` |
