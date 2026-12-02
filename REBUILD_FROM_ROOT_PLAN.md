# Rebuild From Root Plan

## Goal

Rebuild the project around one authoritative native simulation runtime and the already-verified map/rendering path. Remove legacy simulation, historical experiment clutter, duplicate entrypoints, and optional tooling only after the replacement runtime has a green contract suite.

This plan is intentionally staged. The repository is currently a dirty working tree with valuable receipts, tests, maps, and user changes. Do not mass-delete first: each deletion wave must follow a passing replacement checkpoint and a review of imports.

## Target architecture

```text
src/
  app/                 public application facade and configuration
  simulation/          native-only world, modes, sessions, map codec
  maps/                canonical map loading, validation, geometry conversion
  rendering/           verified map geometry and render snapshot pipeline
  transport/           worker pool and optional IPC boundary
  contracts/           public types, actions, observations, units
  main.ts              one supported CLI entrypoint

maps/                  supported native map fixtures/corpus
validation/            only current canonical receipts and harnesses
scripts/               only build, test, format, and release commands
tests/                 contract, simulation, rendering, and transport tests
```

The exact directory names can be chosen during implementation; the important rule is that no runtime module imports a legacy backend or compatibility shim.

## Core files to preserve and migrate

### Native simulation

- `src/core/native-classic-world.ts`
- `src/core/native-world.ts`
- `src/core/native-map-session.ts`
- `src/core/native-map-state.ts`
- `src/core/native-session.ts`
- `src/core/native-mode-session.ts`
- `src/core/native-football-session.ts`
- `src/core/native-map-codec.ts`
- `src/core/native-spawns.ts`
- `src/core/classic-physics.ts`
- `src/core/football-physics.ts`
- `src/core/safe-trig.ts`
- `src/core/prng.ts`
- `src/vendor/box2d.ts` and its provenance record

### Verified map/rendering path

- `src/render/map-geometry.ts`
- `src/render/render-math.ts`
- `src/render/render-sampler.ts`
- `src/render/render-wiring.ts`
- `src/render/sim-layer.ts`
- `src/render/snapshot-ring.ts`
- `src/render/svg-rasterizer.ts`
- the required preview module(s), after import tracing
- `maps/` canonical native fixtures and map documentation

### Public runtime contracts to redesign, not delete blindly

- `src/core/action-codec.ts`
- `src/core/action-validation.ts`
- `src/core/player-input.ts`
- `src/core/environment.ts` (replace dual-backend selection with native-only construction)
- `src/env/bonk-env.ts`
- `src/env/env-manager.ts`
- `src/core/worker-pool.ts`, `src/core/worker.ts`, `src/core/worker-loader.js`
- `src/config/config-loader.ts`
- `src/ipc/*` only if external IPC remains a product requirement
- `src/shared/*`, after collapsing duplicate types/constants into one contract package

## Removal waves

### Wave 0: Freeze and capture

- Create a branch/tag or archive of the current state before destructive edits.
- Record the public API that must survive: environment construction, reset/step, observations, actions, modes, map loading, rendering snapshots, worker operation, and CLI behavior.
- Preserve canonical native comparator receipts and their pinned artifact hashes.
- Decide whether IPC, worker pools, Python Gymnasium, browser preview, and live drift are product requirements or development-only tools.

### Wave 1: Native-only boundary

- Add a new native-only environment facade or rewrite `BonkEnvironment` behind a native-only contract.
- Remove `MapDef`, `PhysicsEngine`, and `normalizeMap` from the public environment configuration.
- Make native map JSON the only accepted map format; fail clearly on legacy maps.
- Remove legacy imports from `src/core/environment.ts` and update worker/config callers.
- Keep compatibility adapters temporarily in an archive branch, not in the target runtime.
- Run typecheck, focused environment/mode/map/render tests, all native comparator harnesses, and the default suite.

Exit criterion: `rg` finds no runtime import of `src/core/physics-engine.ts`, `src/core/map-adapter.ts`, `src/legacy`, or `MapDef` outside an explicitly marked migration/archive area.

### Wave 2: Consolidate source layout

- Move native modules into the target simulation/maps/contracts directories.
- Replace deprecated `src/core/*` shim paths with direct imports.
- Collapse duplicate shared types and constants.
- Replace broad configuration surface with a native-only configuration schema.
- Keep one supported main/server entrypoint and remove duplicate or obsolete startup paths after smoke tests.

Exit criterion: typecheck, format check, import-boundary test, native contract tests, and a clean build all pass.

### Wave 3: Remove legacy backend

Delete only after Wave 1 and Wave 2 pass:

- `src/legacy/physics-engine.ts`
- `src/legacy/map-adapter.ts`
- `src/core/physics-engine.ts`
- `src/core/map-adapter.ts`
- `tests/legacy/**`
- legacy-only benchmarks and test configuration
- legacy branches and types from environment/config code
- `vitest.legacy.config.ts` and legacy package scripts

Then run a repository-wide search for `PhysicsEngine`, `MapDef`, `normalizeMap`, `legacy`, and old map-format markers. Every remaining match must be intentional documentation or historical evidence.

### Wave 4: Remove non-product clutter

Classify before deletion:

- **Keep if product requirement:** worker pool, IPC, Python wrapper, preview server, map exporter integration.
- **Move to separate tooling package or delete:** live drift server/userscript, browser injection scripts, old webpages, exploratory benchmarks, probe scripts, debug captures, and historical comparator reports.
- **Retain as compact evidence only:** the five current canonical native receipts, their harnesses, provenance docs, and the minimum map codec validation artifacts.
- **Remove:** superseded parent/rerun/debug JSON files and duplicate validation reports after a compact evidence index is recorded.

### Wave 5: Test and documentation reset

- Delete tests for removed compatibility APIs.
- Rebuild tests around public native contracts, map decoding/rendering, each supported mode, deterministic replay, worker transport, and error boundaries.
- Rewrite README and architecture docs to describe one backend.
- Remove the temporary audit tracker after the rebuild is accepted, or retain it as an archived decision record.

## Proposed keep/delete matrix

| Area | Target action |
|---|---|
| Native simulation and verified rendering | Keep and reorganize |
| Legacy engine and adapters | Remove after native-only boundary passes |
| Compatibility shims | Remove after imports migrate |
| Native canonical receipts/harnesses | Keep a compact current set |
| Historical validation JSON/probes | Archive externally or delete after evidence index |
| Worker pool and environment facade | Keep if RL throughput is core |
| IPC/ZeroMQ | Keep only if external clients depend on it |
| Python integration | Keep only if Gymnasium is a supported API |
| Preview renderer/server | Keep if map rendering is a supported workflow |
| Live drift tooling | Move out of core or delete unless actively used |
| Browser userscripts/webpages | Remove from core; preserve separately if needed |
| Benchmarks | Keep a small native benchmark set; remove legacy/duplicate layers |
| Broad docs and trackers | Rewrite; archive temporary trackers |

## Required decisions before deletion

1. Is `src/core/environment.ts` still the public API, or should a new native-only facade replace it?
2. Are worker pools and IPC part of the product contract or optional deployment infrastructure?
3. Is the Python Gymnasium wrapper required for users?
4. Is browser preview required, or is map geometry validation enough?
5. Which map JSON formats must remain supported? The default recommendation is native map JSON only.
6. Which seven modes remain supported: `b`, `bs`, `ar`, `ard`, `v`, `sp`, and `f`?
7. Should historical validation evidence remain in this repository, or be moved to an archive/release artifact?
8. Do you want the rebuild implemented in-place on a new branch, or should a new clean directory/package be created beside the current project?

## Acceptance gates

Before deleting each wave:

- `npm run typecheck`
- `npm run format:check`
- focused native contract tests
- map geometry/rendering tests
- canonical native comparator reruns
- default Vitest suite
- worker/IPC/Python smoke checks for any retained subsystem
- repository-wide import search for removed symbols
- review of `git diff --stat` and deleted-file list

## Decision record (2026-12-01)

- Sole backend: native engine only.
- Product scope: verified native physics engine and verified map-rendering pipeline only.
- Explicitly removed scope: reinforcement-learning environment API, worker pools, parallel environment management, ZeroMQ/IPC, Python Gymnasium integration, reward functions, training utilities, ML examples, and ML-oriented benchmarks.
- Required tooling: browser preview / map rendering server and live drift comparison tooling remain only if they directly exercise the retained physics/rendering core.
- Staging: `rebuild-native-only` branch in this repository.
- Historical validation: current canonical evidence remains active; exploratory history is retained under `validation/archive/native-history/` and is not an active runtime or CI dependency.

## Target keep set

### Native physics core

- `src/core/classic-physics.ts`
- `src/core/football-physics.ts`
- `src/core/native-*.ts` except worker/orchestration modules
- `src/core/player-input.ts`
- `src/core/prng.ts`
- `src/core/safe-trig.ts`
- `src/core/seed-range.ts`
- `src/core/action-validation.ts` and `src/core/action-codec.ts` only if required by the standalone physics API
- `src/vendor/box2d.ts` and `src/vendor/PROVENANCE.md`
- native map codec/state/session modules required to construct and step a world

### Map and rendering core

- `src/render/map-geometry.ts`
- `src/render/render-math.ts`
- `src/render/render-sampler.ts`
- `src/render/render-wiring.ts`
- `src/render/sim-layer.ts`
- `src/render/snapshot-ring.ts`
- `src/render/svg-rasterizer.ts`
- preview modules required to inspect rendered maps
- `maps/` supported native map fixtures and map documentation

### Verification and documentation

- `validation/native/` current canonical receipts, harnesses, pinned-oracle helpers, map-codec evidence, and README
- `validation/archive/native-history/` as historical evidence, outside active runtime scope
- focused native physics, map codec, map geometry, rendering, and differential tests
- `src/vendor/PROVENANCE.md`, concise architecture documentation, and a rewritten root README

## Explicit delete set

The following are ML/environment infrastructure and should be removed after the standalone core replacement compiles:

- `src/env/`
- `src/ipc/`
- `src/config/` and the environment/worker configuration schema
- `src/core/worker-pool.ts`, `src/core/worker.ts`, `src/core/worker-loader.js`, `src/core/opponent-capacity.ts`
- `src/core/environment.ts` and `src/core/backend.ts` once the standalone native facade exists
- `src/legacy/`, deprecated physics/map shims, and all legacy-only tests/configuration
- `python/`
- `benchmarks/` and benchmark CI gates
- `examples/parallel-envs.ts` and ML-oriented examples
- worker, environment, IPC, telemetry, reward, throughput, and training tests
- ZeroMQ dependency and environment-server scripts
- RL-oriented README sections, configuration files, server entrypoints, and startup wrappers

`src/tools/live-drift-server.ts` and the browser userscript remain only if their imports can be reduced to the retained core. Otherwise they move to the archive with the ML/server tooling.

## Standalone replacement contract

The rebuilt project must expose a small direct API for:

1. Loading and validating a native map.
2. Creating a native world/session for each supported mode.
3. Applying player inputs and stepping deterministic physics.
4. Reading simulation state needed by the renderer.
5. Producing map geometry and render snapshots without an RL observation/reward layer.
6. Running the canonical differential harnesses against the retained core.

No public API should mention `BonkEnv`, `EnvManager`, `WorkerPool`, `IpcBridge`, Gymnasium, rewards, PPO/DQN, `MapDef`, or the legacy backend.

## Completed rebuild status (2026-12-01)

The `rebuild-native-only` branch now contains the standalone native physics and map-rendering core.

Completed:

- Added the native-only public facade at `src/index.ts`.
- Kept native Box2D physics, native map codec/state/session modules, mode sessions, deterministic helpers, and provenance.
- Replaced environment-bound render wiring with `renderNativeMapSvg`, native map geometry loading, and native preview entrypoints.
- Removed the ML/RL environment, rewards, Python/Gymnasium integration, worker pools, IPC/ZeroMQ, legacy backend, ML examples, and ML benchmarks from the active project.
- Removed the `MapDef` geometry compatibility adapter; renderer input now requires native exporter fields.
- Archived exploratory validation history under `validation/archive/native-history/` and retained canonical receipt evidence.
- Rewrote `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, and the root README for native-only scope.
- Reduced and migrated the active test suite to native physics, map codec/state, rendering, preview, determinism, and public API coverage.
- Archived the three environment-bound comparator scripts because they require the deliberately removed `BonkEnvironment`; active validation now contains only native-core-compatible harnesses.

Verification completed:

- `npm run typecheck` passes.
- `npm run format:check` passes.
- `npm test` passes: 21 files, 267 tests.
- Native preview smoke test writes a non-empty SVG for `bonk_Simple_1v1_123.json`.
- `git diff --check` passes.
- Fresh `compare-native-modes.cjs` run passes 73/73 scenarios, 6,754 ticks, 291,657 comparisons, maximum absolute error 0, and both negative controls detected.
- Fresh `compare-native-lpj-lsj.cjs` run passes 16/16 scenarios, 1,920 ticks, 227,290 comparisons, maximum absolute error 0.
- Retained canonical receipt set parses and records `pass: true` with zero maximum error for all five receipts.

The archived environment comparator scripts are historical evidence only. Rebuilding environment/dynamic-map differential coverage is intentionally deferred until the ML/environment layer is rebuilt.

