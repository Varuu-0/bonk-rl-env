# RL_ENV Tracker

Status and verification record for **`bonk-native-core`** (`main`). This file tracks what currently exists in the rebuilt native-only repository: the native Bonk physics engine, map codec, and map-rendering pipeline.

> [!NOTE]
> The former RL/environment layer (`BonkEnvironment`, Python Gymnasium client, reward functions, worker pools, ZeroMQ/IPC, and `benchmarks/`) was intentionally removed in the native-only rebuild. Historical pre-rebuild RL benchmarks and audit logs from October 2026 remain in git history (prior to `fa2ee83`) and are not current runtime claims.

## Executive Status Dashboard

| Metric                            | Current State                                                                                                                           |
| :-------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| Package                           | `bonk-native-core@0.1.0` (`private: true`, TypeScript source package via `tsx`)                                                         |
| Branch                            | `main`                                                                                                                                  |
| Typecheck                         | **PASS** (`npm run typecheck` — `tsc --noEmit`, exit 0)                                                                                 |
| Formatting                        | **PASS** (`npm run format:check` — Prettier)                                                                                            |
| Unit & Integration Suite          | **PASS** (`npm test` — 22 files, 275 tests passed, incl. real-client `native-mode-vtol` / `native-mode-arrow` differentials)             |
| Focused Physics / Render Suites   | **PASS** (`npm run test:physics`: 31/31; `npm run test:render`: 33/33)                                                                  |
| Native Mode Differential          | **PASS** (`npm run test:native-modes` — 73/73 scenarios, 6,754 ticks, 291,657 comparisons, max error 0, negative controls detected)     |
| Native LPJ/LSJ Joint Differential | **PASS** (`npm run test:native-map-joints` — 16/16 scenarios, 1,920 ticks, 227,290 comparisons, max error 0, negative control detected) |
| RL Environment / IPC / Benchmarks | **REMOVED** (intentionally deleted for future rebuild from clean native core)                                                           |

## Active Capability & Verification Matrix

| Area                       | Scope                                                                                                               | Active Files                                                                                                                   | Verification Command & Evidence                                                                                                                      | Status                                  |
| :------------------------- | :------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------- |
| Public Facade              | Standalone native physics & rendering entrypoint (no RL/IPC exports)                                                | `src/index.ts`                                                                                                                 | `npm test` (`tests/unit/public-api.test.ts`, 2/2)                                                                                                    | **PASS**                                |
| Box2D & SafeTrig           | Isolated GJ-modified Box2D instance + native SafeTrig math + `TPS=30`                                               | `src/core/backend.ts`, `src/core/safe-trig.ts`, `src/vendor/box2d.ts`, `src/shared/units.ts`                                   | `npm test` (`tests/unit/safe-trig.test.ts`, `tests/unit/prng.test.ts`, `tests/unit/seed-determinism.test.ts`)                                        | **PASS**                                |
| Static Classic Physics     | Bounded static `b`, `bs`, `ar`, `ard`, `sp`, `v` physics step vs `alpha2s.raw.js`                                   | `src/core/classic-physics.ts`                                                                                                  | `npm run test:native-modes` (73/73, max error 0); `npm run test:physics` (31/31)                                                                     | **PASS (bounded slice)**                |
| Dynamic World & Map Joints | Unified `NativeWorld`, `NativeClassicWorld` (all 6 Classic modes `b`/`sp`/`bs`/`ar`/`ard`/`v`), normalization, `rv`/`d`/`p`/`lpj`/`lsj` joints, force zones, cap zones | `src/core/native-classic-world.ts`, `src/core/native-world.ts`, `src/core/native-map-state.ts`                                 | `npm run test:native-map-joints` (16/16, max error 0); `tests/unit/native-world.test.ts`, `native-classic-world.test.ts`, `native-map-state.test.ts` | **PASS (bounded slice)**                |
| Native Sessions & Spawns   | Match/round lifecycle, countdown, scoring, elimination, spawn dealing, mode sessions                                | `src/core/native-session.ts`, `src/core/native-map-session.ts`, `src/core/native-mode-session.ts`, `src/core/native-spawns.ts` | `npm test` (`native-session` / `native-map-session` / `native-dynamic-map-session` / `native-spawns` unit suites)                                    | **PASS**                                |
| Football Mode (`f`)        | Standalone `FootballPhysics` + session adapter                                                                      | `src/core/football-physics.ts`, `src/core/native-football-session.ts`                                                          | Typecheck clean; former environment/football comparator archived in `validation/archive/native-history/`                                             | **CORE RETAINED (comparator archived)** |
| Map Codec                  | Strict decoders/validators for Bonk database v1–v15, legacy, and PSON map formats                                   | `src/core/native-map-codec.ts`                                                                                                 | `npm test` (`tests/unit/native-map-codec.test.ts`, 56/56); `validation/native/map-codec-validation.md`                                               | **PASS**                                |
| Map Rendering & Preview    | World/screen math, map geometry, sim layer, snapshot ring, SVG rasterizer, CLI/live preview                         | `src/render/*.ts`                                                                                                              | `npm run test:render` (33/33); `tests/unit/preview-cli.test.ts` (8/8); `npm run preview -- --map maps/bonk_Simple_1v1_123.json --ticks 1`            | **PASS**                                |
| Live-Drift & Checkpoints     | Side-by-side in-browser local engine vs. live client, overlay UI, and serialized session checkpoints                   | `src/tools/bonk-live-drift-local.ts`, `src/tools/live-drift-server.ts`, `src/tools/live-drift-ui.ts`, `Webscripts/bonk-live-drift-local.user.js`, `saveNativeSessionCheckpoint` / `restoreNativeSessionCheckpoint` in `src/core/native-map-session.ts` | `npm run preview:live`; `npm run drift:live`; `npm run build:drift-userscript` (typecheck clean; unit coverage via `tests/unit/native-map-session.test.ts` checkpoint round-trip) | **PASS (tooling)**                     |

## Removed RL / Environment Surface

The following components from the previous tracker are **no longer present** in this repository and are not tested or claimed:

- `src/core/environment.ts`, `src/env/`, `src/core/physics-engine.ts`, `src/core/map-adapter.ts`
- `src/core/worker-pool.ts`, `src/core/worker.ts`, `src/ipc/`, `src/server.ts`, `src/main.ts`
- `src/telemetry/`, `src/types/`, `src/config/`, `src/utils/`
- `python/` (Gymnasium env, reward functions, Python tests/benchmarks)
- `benchmarks/` (sustained throughput and stability matrices)
- `tests/e2e/`, environment/IPC/worker integration tests, and legacy environment comparators (archived under `validation/archive/native-history/`)

## Retained Validation Artifacts (`validation/native/`)

### Active Native-Core Receipts

- `validation/native/native-mode-all-final-v6.json` (`pass: true`, max error `0`) — canonical native mode differential receipt
- `validation/native/native-lpj-lsj-v3.json` (`pass: true`, max error `0`) — canonical LPJ/LSJ map-joint differential receipt
- `validation/native/map-codec-validation.md`, `map-codec-corpus.json`, `map-codec-results.json`, `map-codec-test-results.json` — map codec corpus and validation evidence

> Both active differential runners (`compare-native-modes.cjs` and `compare-native-lpj-lsj.cjs`) require local gitignored reference artifacts (`.deobf/alpha2s.raw.js`, `.local-artifacts/native-reference/Box2DModuleGJMod.js`, `.local-artifacts/native-reference/SafeTrig.js`) and fail explicitly with `BLOCKED` if missing.

### Historical Environment Receipts (Preserved for Audit Only)

These files remain in `validation/native/` for provenance, but they reference removed `BonkEnvironment` APIs and do **not** represent fresh verification of the rebuilt repository:

- `validation/native/native-environment-final-v6.json`
- `validation/native/native-mode-environment-final-v8.json`
- `validation/native/native-mode-dynamic-map-v4.json`
