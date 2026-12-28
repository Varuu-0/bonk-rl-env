<div align="center">

# 🛡️ Native Oracle Validation

**Differential verification harnesses proving the TypeScript engine matches the pinned original `alpha2s` client bundle.**

![Scenarios](https://img.shields.io/badge/scenarios-121%20bounded-0969DA?style=for-the-badge)
![Comparisons](https://img.shields.io/badge/comparisons-669%2C836%20fields-2ea44f?style=for-the-badge)
![Max Error](https://img.shields.io/badge/max%20error-0-10b981?style=for-the-badge)
![Guard](https://img.shields.io/badge/missing%20oracle-FAIL%20CLOSED-d97706?style=for-the-badge)

<br />

[**Verification Chain**](#verification-chain) · [**Active Comparators**](#active-comparators) · [**Commands**](#commands) · [**Canonical Receipts**](#canonical-receipts) · [**Rust Parity**](../rust/README.md)

</div>

---

> [!NOTE]
> These harnesses validate the TypeScript native physics and map core (`src/core/`) against pinned original client artifacts (`alpha2s.raw.js`, `Box2DModuleGJMod.js`, `SafeTrig.js`). Rust parity builds directly on top of this verified TypeScript oracle (see [`validation/rust/README.md`](../rust/README.md)).

## Verification Chain

<p align="center">
  <img src="../../docs/assets/verification-pipeline.svg" alt="4-Tier Bit-Exact Verification Pipeline" width="820" />
</p>

## Active Comparators

| Harness | Target Module | Scenarios | Ticks | Field Checks | Max Error | Negative Control |
| :--- | :--- | ---: | ---: | ---: | :---: | :---: |
| `compare-native-modes.cjs` | `classic-physics.ts` (`b`, `bs`, `sp`, `ar`, `ard`, `v`) | `73` | `6,754` | `291,657` | `0` | Detected ✅ |
| `compare-native-lpj-lsj.cjs` | `native-world.ts` (`lpj` / `lsj` map joints) | `16` | `1,920` | `227,290` | `0` | — |
| `compare-native-football.cjs` | `football-physics.ts` (`f` pitch, ball, posts, goals) | `13` | `1,177` | `32,373` | `0` | Detected ✅ |
| `compare-native-unified.cjs` | `createNativeMapModeSession` (dynamic maps, all 6 Classic modes, force/cap zones, gears) | `19` | `2,940` | `118,516` | `0` | Detected ✅ |
| **Total** | **Full TypeScript Simulation Core** | **`121`** | **`12,791`** | **`669,836`** | **`0`** | **Verified** |

> [!IMPORTANT]
> These are bounded differential comparisons against pinned reference artifacts (see [`docs/PROVENANCE.md`](../../docs/PROVENANCE.md)). Missing artifacts or SHA-256 mismatches fail closed with `BLOCKED` — runners never fall back to self-comparison or silently skip checks. Reports written with `--out` refuse to overwrite existing files.

## Commands

```powershell
# Run all four oracle-backed differential suites
npm run test:native-modes
npm run test:native-map-joints
npm run test:native-football
npm run test:native-unified

# Inspect CLI flags on individual comparators
npx tsx validation/native/compare-native-modes.cjs --help
```

Override default artifact locations when needed via `BONK_RAW_REFERENCE_FILE`, `BOX2D_REFERENCE_FILE`, and `SAFETRIG_REFERENCE_FILE`.

## Canonical Receipts

| Receipt | Status | Scope |
| :--- | :---: | :--- |
| `native-mode-all-final-v6.json` | **Active** | All 6 Classic modes (`73` scenarios, `291,657` checks) |
| `native-lpj-lsj-v3.json` | **Active** | Linear prismatic & spring map joints (`16` scenarios, `227,290` checks) |
| `native-unified-v1.json` | **Active** | Unified dynamic map + mode session (`19` scenarios, `118,516` checks) |
| `map-codec-validation.md` | **Active** | Binary map decoder corpus & schema validation evidence |
| `native-environment-final-v6.json`, `native-mode-environment-final-v8.json`, `native-mode-dynamic-map-v4.json` | *Historical* | Preserved for audit trail of pre-rebuild surfaces |
