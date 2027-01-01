# Status & Architecture

Current architecture boundary and verification status for **`bonk-native-core`** (`main`).

## Architecture Boundary

- `src/index.ts` exports the public native physics, map codec, and rendering API.
- Native maps are decoded/validated in `src/core/native-map-codec.ts`, normalized in `src/core/native-map-state.ts`, and simulated via `NativeClassicWorld` (`b`/`sp`/`bs`/`ar`/`ard`/`v`) or `FootballPhysics` (`f`).
- Rendering (`src/render/`) consumes native map geometry and optional simulation snapshots, including the interactive Canvas 2D runner (`src/render/canvas-runner.ts`).
- Differential harnesses under `validation/native/` compare isolated physics and map-joint behavior against hash-pinned original routines (see [PROVENANCE.md](PROVENANCE.md)).

### Explicitly Excluded

This package intentionally excludes any Gymnasium/RL environment wrapper, worker pools, IPC/ZeroMQ, Python integration, reward/training code, or environment server. Those belong in a separate layer built on top of this core.

## Verification Status

| Metric | Current State |
| --- | --- |
| Package | `bonk-native-core@0.1.0` (`private: true`, TypeScript via `tsx`) |
| Typecheck | **PASS** (`npm run typecheck` — `tsc --noEmit`) |
| Formatting | **PASS** (`npm run format:check` — Prettier) |
| Unit & Integration Suite | **PASS** (`npm test` — 24 files, 285 tests passed) |
| Rust Unit & Parity Tests | **PASS** (`cargo test -p bonk-box2d -p bonk-core --release` — 26/26 passed, 0 warnings) |
| Community Map & Edge-Case Audit | **PASS** (`89` maps × `6` modes = **534/534**, `heavy_97fx` **6/6**, synthetic edge cases **5/5** — 0 failures) |
| Real Replay 3-Way Parity | **PASS** (`alpha2s` ↔ TS ↔ Rust — **9,827/9,828** valid playable unique replays across `10,003` fetched, `3,955,023` ticks, `0` `MISMATCH_ALPHA2S`, `0` Rust/alpha2s crashes, `0` `NaN`/`Inf`; `sp/6/474321` only V8 vs Windows UCRT `sin`/`cos` at `3.6e+50` rad; 130 empty-player skips, 45 malformed-metadata TS rejections) |
| Rust Benchmark Peak | **PASS** (`1.46M` 1T / **`7.67M` 8T** on `simple_bs`; `16.20M` steps in `17.96s` at commit `a23971b`) |
| Native Mode Differential | **PASS** (`npm run test:native-modes` — 73/73 scenarios, max error 0) |
| Native LPJ/LSJ Joint Differential | **PASS** (`npm run test:native-map-joints` — 16/16 scenarios, max error 0) |
| Native Football Differential | **PASS** (`npm run test:native-football` & `tests/unit/native-mode-football.test.ts`) |
| Native Unified Differential | `npm run test:native-unified` (`validation/native/compare-native-unified.cjs`) |

## Capability Matrix

| Area | Primary Files | Notes |
| --- | --- | --- |
| Public Facade | `src/index.ts` | Standalone native physics & rendering exports |
| Embedding API & Codecs | `rust/crates/bonk-core/src/api_json.rs`, `docs/EMBEDDING.md` | Raw Bonk map normalization, JSON snapshot/event codecs, bit-exact checkpoint save/restore, and Football JSON codecs |
| Python & Node.js Bindings | `rust/crates/bonk-py/`, `rust/crates/bonk-napi/`, `src/core/bonk-napi.ts` | `BonkSession`, `FootballSession`, `BonkVecEnv` (with `read_extras_into`, world-space grapple anchors, PEP 561 `.pyi` stubs), `FootballVecEnv`; `RustSession`, `RustFootballSession`, `RustClassicWorld`, `RustVecEnv` + typed JSON helpers |
| Box2D & SafeTrig | `src/core/backend.ts`, `src/core/safe-trig.ts`, `src/vendor/box2d.ts`, `src/shared/units.ts` | Isolated GJ-modified Box2D instance + `TPS = 30` |
| Static Classic Physics | `src/core/classic-physics.ts` | Bounded static `b`/`bs`/`ar`/`ard`/`sp`/`v` step |
| Dynamic Classic World | `src/core/native-classic-world.ts`, `src/core/native-world.ts`, `src/core/native-map-state.ts` | Unified dynamic world, `rv`/`d`/`p`/`lpj`/`lsj` joints, force/cap zones |
| Sessions & Spawns | `src/core/native-session.ts`, `src/core/native-map-session.ts`, `src/core/native-mode-session.ts`, `src/core/native-spawns.ts` | Round lifecycle, scoring, elimination, checkpoints |
| Football Mode (`f`) | `src/core/football-physics.ts`, `src/core/native-football-session.ts` | Standalone Football physics & session adapter |
| Map Codec | `src/core/native-map-codec.ts` | Strict Bonk database v1–v15, legacy, and PSON decoders |
| Rendering & Canvas Runner | `src/render/*.ts` | Geometry, snapshots, SVG preview, and live Canvas 2D runner (`npm run play:canvas`) |
| Map Datasets & Scraping | `scripts/fetch-bonk-top100.ts`, `maps/top100/`, `maps/by-mode/`, `maps/bonk1/` | Bonk 2 Top Rated (`89` active arenas), `1,431` mode-specific replay arenas (`b`/`bs`/`sp`/`ar`/`ard`/`v`), and `100` Bonk 1 maps (`b1-best`) |
| Live-Drift Tooling | `src/tools/*`, `Webscripts/bonk-live-drift-local.user.js` | Side-by-side comparison server, overlay UI, userscript bundler |

## Retained Validation Receipts (`validation/native/`)

- `native-mode-all-final-v6.json` — canonical native mode differential receipt
- `native-lpj-lsj-v3.json` — canonical LPJ/LSJ map-joint differential receipt
- `native-unified-v1.json` — unified world differential receipt
- `map-codec-validation.md`, `map-codec-corpus.json`, `map-codec-results.json`, `map-codec-test-results.json` — decoder corpus & evidence
- Historical audit receipts kept for provenance only: `native-environment-final-v6.json`, `native-mode-environment-final-v8.json`, `native-mode-dynamic-map-v4.json`

> Differential runners require the pinned reference artifacts listed in [PROVENANCE.md](PROVENANCE.md) and fail explicitly with `BLOCKED` if missing.
