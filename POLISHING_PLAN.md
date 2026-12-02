# Native Core Polishing Plan

## Goal

Polish the `rebuild-native-only` branch into a coherent, maintainable physics and map-rendering core without expanding back into the deleted RL/environment product. Keep the native physics and map rendering behavior unchanged unless a focused regression demonstrates a defect.

## Current Baseline

- Branch: `rebuild-native-only`.
- Current tree: a large uncommitted rebuild; the complete change inventory remains dominated by intentional removals and the native-history archive. No commit or push was made.
- Final verification: `npm run typecheck`, `npm test` (270 tests across 22 files), and `npm run format:check` all pass; `git diff --check` is clean.
- Advertised focused commands pass: `npm run test:physics` (31 tests) and `npm run test:render` (33 tests).
- Fresh native mode differential: 73/73 scenarios, 6,754 ticks, 291,657 comparisons, maximum error 0; numeric and discrete negative controls detected.
- Fresh LPJ/LSJ differential: 16 scenarios, 1,920 ticks, 227,290 comparisons, maximum error 0; negative control detected.
- Preview CLI smoke test wrote and inspected one 730x500 SVG frame from `maps/bonk_Simple_1v1_123.json`; temporary output was removed.
- Five validation receipts remain. The native mode and LPJ/LSJ receipts are native-core evidence; three environment-oriented receipts are historical evidence only. Codec corpus/result JSONs are separate evidence and are not differential receipts.
- The stale `test:validation` script and stale active documentation were removed/reconciled. Package scripts were checked against their targets; no dependency install was needed.

## Work Sequence

### 1. Stabilize the command surface

- Remove or replace the stale `test:validation` script that referenced deleted tests.
- Add explicit package commands for the retained native differential harnesses (mode corpus and LPJ/LSJ), with pinned-artifact requirements; the current scripts run the complete corpora and negative controls.
- Ensure every `package.json` script points to an existing target; test supported advertised commands.
- Regenerate the lockfile only if the manifest changes dependencies; no dependencies were added for this cleanup.

**Gate: PASSED.** Package command targets were checked; typecheck, unit/full tests, formatting, both retained native differential commands, and focused physics/render shortcuts pass.

### 2. Reconcile active documentation

- [x] Rewrite `validation/native/README.md` to describe only active harnesses, receipts, reference artifacts, paths, claims, and current observed results.
- [x] Clearly label receipts whose schema/scope references the removed environment as historical evidence, not fresh native-only verification.
- [x] Rewrite `scripts/README.md` around the commands that still exist; remove server/IPC/legacy CI instructions.
- [x] Review `src/README.md`, `src/core/README.md`, and `ARCHITECTURE_SEPARATION.md` for stale public APIs, old module paths, worker/telemetry concepts, and contradictions with native-only scope; obsolete `src/types` was removed after import tracing.
- [x] Keep root README concise and consistent with the actual package scripts and supported entrypoints.

**Gate:** documentation links/commands resolve; repository searches for removed runtime names find only explicitly labeled history or deletion rationale.

### 3. Audit remaining source and API surface

- Trace imports from `src/index.ts` and ensure each exported item is intentional, documented, and usable without ML/environment concepts.
- Audit `src/telemetry/`, `src/types/index.d.ts`, and `src/types/README.md`; remove obsolete telemetry, environment, server, and RL types after proving no retained source/test imports them.
- Decide whether `src/core/backend.ts` remains the appropriate native Box2D factory or should be renamed to avoid implying backend selection. Preserve `createBox2D(SafeTrig)` semantics.
- Review `src/shared/units.ts` and render scale constants for duplicate sources of truth; consolidate only if it preserves documented unit conversions.
- Remove obsolete Vitest exclusions/config, scripts, empty directories, and stale generated artifacts where tracked. Do not use destructive broad cleanup commands.

**Gate:** `rg` finds no stale active imports/API mentions; TypeScript's `noUnusedLocals`/`noUnusedParameters` (if feasible without broad unrelated churn) or equivalent import tracing confirms closure.

### 4. Strengthen native-only packaging

- Decide and document how the package is consumed: source TypeScript entrypoint for repository tooling or emitted JavaScript package. If distributable package is intended, add a build output and package `exports`/types; otherwise document that this is a private source package and remove misleading `main` if needed.
- Ensure package scripts are ergonomic on Windows and CI; avoid relying on unsupported CLI flags.
- Confirm map-preview CLI defaults, argument validation, output location behavior, and preview server binding to `127.0.0.1`.
- Add a short public API usage example for native map loading, stepping a session, and producing a render snapshot/SVG, based only on actual exported types.

**Gate:** clean package install/lock consistency, typecheck, test suite, preview CLI smoke test, and package entrypoint smoke test all pass.

### 5. Improve test organization and runtime

- Group tests by retained contracts: physics, map codec/state, sessions/modes, rendering, preview, deterministic behavior, validation.
- Keep native comparator harness tests unconditional when the protected reference artifacts are supplied; missing artifacts must report `BLOCKED` instead of silently passing.
- Keep baseline deterministic tests independent from optional local oracle files.
- Review slow Arrow/VTOL tests and ensure they are bounded and still exercise their contract; optimize only test setup/launch overhead, not scenario coverage.
- Add tests for malformed native render inputs and stable preview SVG output if current coverage is insufficient.

**Gate:** all retained tests pass, no false green from missing oracle artifacts, and the suite's duration/coverage is recorded.

### 6. Final repository and change review

- Inspect all modified and deleted paths, especially high-impact native physics files and validation archives; distinguish original revamp edits from rebuild edits where possible.
- Verify all five receipts remain intact and parseable; verify their pass fields and limits without claiming deleted environment code has been revalidated.
- Run full typecheck, formatting, tests, native comparators, preview smoke test, `git diff --check`, and stale-reference scans from a clean command sequence.
- Review map-render screenshots/SVG output for representative simple, polygon, cap-zone, and background-layer maps.
- Update this plan with completed evidence, unresolved risks, and exact deferred work.
- Prepare a focused commit summary; do not commit or push unless explicitly requested.

**Gate:** all acceptance evidence is captured; worktree changes are explainable and scoped; no remaining false or stale success claims.

## Acceptance Checklist

- [x] All package scripts resolve to existing files; supported commands and the focused physics/render shortcuts pass.
- [x] Active docs describe the native-only architecture and accurate verification scope.
- [x] No active source/config/test import depends on removed ML/RL/legacy layers; unused telemetry/types trees and stale Vitest exclusions were removed.
- [x] Native facade and private source-package entrypoint are intentionally defined and documented; public API tests pass.
- [x] Retained native comparator harnesses pass with pinned artifacts; missing-artifact tests fail explicitly as `BLOCKED`, and fresh reports include provenance/scope.
- [x] Canonical receipts remain preserved and are not represented as fresh evidence for removed environment APIs.
- [x] Map rendering passes unit/integration tests and a representative simple-map SVG smoke check.
- [x] Typecheck, formatting, full tests, and `git diff --check` pass.
- [x] Changed/deleted inventory and caveats reviewed; the broader worktree remains an intentional rebuild with hundreds of pre-existing-in-task edits/deletions, and was not committed or pushed.

## Final Evidence and Deferred Scope

- Verified `npm run typecheck`, `npm test` (270/270 across 22 files), `npm run format:check`, `npm run test:physics` (31/31), and `npm run test:render` (33/33).
- Verified `npm run test:native-modes`: 73/73 scenarios, 6,754 ticks, 291,657 comparisons, maximum absolute error 0, negative controls detected.
- Verified `npm run test:native-map-joints`: 16/16 scenarios, 1,920 ticks, 227,290 comparisons, maximum absolute error 0, negative control detected.
- Verified preview command produced one SVG frame for `maps/bonk_Simple_1v1_123.json`; inspected the generated 730x500 SVG arena geometry. Temporary smoke output was removed.
- `git diff --check` passed. Active docs/source scans found no remaining `test:validation`, removed comparator test, or `src/types` references.
- The two fresh differentials validate only their declared native-core scopes. No fresh environment/public lifecycle parity is claimed; the three environment-oriented receipts are retained as history, not current API evidence.
- Package remains private and source-oriented; there is no built/published npm artifact. The preview smoke check covers one simple map, not the full representative map gallery requested for visual review. Environment comparator migration, distributable packaging, and broader visual map sampling remain deferred by the native-only scope/current evidence.
- Five validation receipt JSONs were parsed. The two native-core receipts have `pass: true` and zero maximum error. Three environment-scope receipts also have historical `pass: true` fields but do not certify the rebuilt API. Codec corpus/result JSONs are separate from those five receipts.
- No commit or push was performed.

## Explicit Non-Goals

- Rebuilding Gymnasium, rewards, training, worker pools, IPC, or environment management.
- Reintroducing `BonkEnvironment` to make old comparators pass.
- Broad physics/render refactors without a demonstrated failure and comparator coverage.
- Committing, pushing, or deleting archived history without user authorization.
