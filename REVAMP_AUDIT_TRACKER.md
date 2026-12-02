# Native Physics Revamp Audit and Fix Tracker

Temporary working tracker for the native-parity revamp and current architecture-separation changes. Preserve the existing user worktree; do not revert unrelated edits. Do not replace native parity with legacy behavior or remove legacy support without evidence and explicit agreement.

## Scope and support contract

The current code accepts native map/mode configurations and also retains a legacy-map compatibility path. This tracker assumes both paths remain supported for now; changes should make that contract explicit and testable.

## Issues

- [x] **A. CI includes the legacy suite.** Standard/full local CI now invoke `vitest.legacy.config.ts` as a distinct task; `test:all` includes the legacy run. Verified via `npx tsx scripts/local-ci.ts --list` and package-script unit test.
- [x] **B. Backend boundary is documented and tested without runtime changes.** Compatibility shims now state they re-export legacy only, and `tests/unit/backend-boundary.test.ts` protects those boundary markers. `src/core/environment.ts` stayed unchanged to preserve the existing runtime contract and avoid unverified receipt changes; native and legacy support remain explicit.
- [x] **C. Suite ownership is clarified.** Legacy geometry conversion is dynamically imported only in its compatibility assertion; default renderer coverage remains in the default suite. README documents default and legacy ownership. Default and legacy suites passed.
- [x] **D. Test documentation is current.** Root, source, architecture, and scripts documentation now describe current commands, dual-backend support, and the optional drift tool. Searches found no stale test paths or old suite references.
- [x] **E. Worker config policy has direct tests.** Added native/legacy resolution, defaults, explicit tuning, map classification/path failures, Football, and `mapData` precedence coverage. Focused tests and typecheck passed.
- [x] **F. Changed-file discovery test is faster and verified.** Removed redundant tracking scan, use direct Git process invocation, and reduced duplicate discovery in the test. The affected test passed (22 tests); the full default suite passed (132 files, 1,922 passed, 3 skipped).
- [x] **G. Receipt provenance and differential evidence verified.** Re-ran all five canonical comparator harnesses against `.deobf/alpha2s.raw.js` and the pinned `.local-artifacts/native-reference/Box2DModuleGJMod.js` / `SafeTrig.js`, writing to fresh scratch paths (tracked receipts untouched). All passed with maximum absolute error 0 and negative controls detected where supported. Fresh outputs are structurally identical to the corresponding tracked receipts; all comparator-input and implementation provenance hashes match. Exact totals are in the work log.
- [x] **H. Drift-tool scope and safety are documented.** The package exposes `npm run drift:live`; README documents the signed-in user-operated browser script and localhost-only listener guidance. Tool implementation was left unchanged.

## Baseline observations

- `npm run typecheck`: passed after changes.
- `npm run test:legacy`: 32 files, 699 tests passed.
- Default suite: 132 files, 1,922 passed, 3 skipped (1,925 total).
- Focused final pass: 6 files, 57 tests passed; `npm run typecheck` passed.
- Native targeted suites: 6 files / 43 tests, 1 file / 6 tests, and receipt freshness 3/3 passed.
- `npx tsx scripts/local-ci.ts --list`: standard/full tiers list legacy compatibility suite.
- `git diff --check`: passed.
- `npm run format:check` remains blocked by 21 unrelated/pre-existing dirty files; those files were not reformatted to avoid unrelated churn.
- Receipt comparator outputs were regenerated to fresh scratch files, reviewed against all five tracked receipts, and found structurally identical with matching provenance hashes:
  - `compare-native-modes.cjs`: 73/73 scenarios, 6,754 ticks, 291,657 comparisons, max error 0; numeric and discrete negative controls detected.
  - `compare-native-environment.cjs`: 4 scenarios, 516 frames, 19,587 comparisons, max error 0; numeric and discrete controls detected.
  - `compare-native-lpj-lsj.cjs`: 16 scenarios, 1,920 ticks, 227,290 comparisons, max error 0; negative control detected.
  - `compare-native-mode-dynamic-map.cjs`: 4 scenarios, 918 frames, 33,944 comparisons, max error 0; negative control detected.
  - `compare-native-mode-environment.cjs`: 8 scenarios, 1,928 frames, 79,880 comparisons, max error 0; numeric and discrete controls detected.
- Receipt hash freshness is paired with full comparator reruns above; the fresh outputs matched the checked-in receipts and do not imply broader parity beyond their documented scopes.

## Work log

A-H are complete with checks listed above. No tracked receipt files or unrelated user changes were overwritten. The temporary rerun outputs are under the conversation scratch directory. The current worktree has not been cleaned or reset.

