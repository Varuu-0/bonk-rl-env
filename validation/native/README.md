# Native Validation

This directory contains active validation for the native physics/map core. It does not validate the removed `BonkEnvironment`, rewards, worker transport, or RL lifecycle.

## Active comparators

| Harness                      | Scope                                                                                                                                                              | Current fresh evidence                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `compare-native-modes.cjs`   | Pinned original `createNewState`/`Physics.step` against isolated `classic-physics.ts` for bounded Arrow, Death Arrow, VTOL, Grapple, Simple, and Classic scenarios | 73 scenarios, 6,754 ticks, 291,657 comparisons; max error 0; negative controls detected |
| `compare-native-lpj-lsj.cjs` | Pinned original map-step behavior against `native-world.ts` for LPJ/LSJ joint maps                                                                                 | 16 scenarios, 1,920 ticks, 227,290 comparisons; max error 0                             |
| `compare-native-football.cjs` | Pinned original `FootballPhysics` `createNewState`/`step` against isolated `football-physics.ts` for bounded Football scenarios | 13 scenarios, 1,177 ticks, 32,373 comparisons; max error 0; negative controls detected |
| `compare-native-unified.cjs` | End-to-end pinned original `alpha2s` `createNewState`/`Physics.step` against `createNativeMapModeSession` (dynamic maps, all 6 Classic modes `b`/`sp`/`bs`/`ar`/`ard`/`v`, force zones, cap zones, respawn/elimination, gear joints) | 19 scenarios, 2,940 ticks, 118,516 comparisons; max error 0; negative control detected |

These are bounded comparisons, not claims of whole-game, online, or cross-platform bit parity. Each command requires the pinned reference artifacts (see [PROVENANCE.md](../../docs/PROVENANCE.md)); supply explicit paths via `BONK_RAW_REFERENCE_FILE`, `BOX2D_REFERENCE_FILE`, and `SAFETRIG_REFERENCE_FILE`.

Missing artifacts or hash mismatches must fail the comparator. Never use a self-comparison or silently skip a requested parity check. Comparator reports written with `--out` must target a new path; runners refuse to overwrite existing reports.

## Commands

```powershell
npm run test:native-modes
npm run test:native-map-joints
npm run test:native-football
npm run test:native-unified
```

The commands use the pinned local Box2D and SafeTrig paths and run the full bounded corpora with negative controls. Override artifact paths with the environment variables above when needed. The same harnesses can be run directly with `npx tsx validation/native/compare-native-modes.cjs --help`, `npx tsx validation/native/compare-native-lpj-lsj.cjs --help`, and `npx tsx validation/native/compare-native-football.cjs --help`.

## Receipts

`native-mode-all-final-v6.json`, `native-lpj-lsj-v3.json`, and `native-unified-v1.json` record the canonical native-core receipts. The following retained receipts describe historical code/API surfaces that were removed in the native-only rebuild. They are preserved for audit, not fresh validation claims:

- `native-environment-final-v6.json`
- `native-mode-environment-final-v8.json`
- `native-mode-dynamic-map-v4.json`

## Map codec evidence

`map-codec-validation.md`, the corpus and result JSONs, and `native-map-codec.test.ts` document decoder/validation coverage. Codec acceptance and simulation support are separate claims; inspect the recorded scope before treating a codec field as supported physics behavior.
