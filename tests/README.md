<div align="center">

# ✅ Test Suites (`tests/`)

**Unit, integration, differential oracle, and cross-language bit-exact verification commands.**

![Vitest](https://img.shields.io/badge/Vitest-24%20suites%20%7C%20285%20tests-2ea44f?style=for-the-badge&logo=vitest&logoColor=white)
![Rust](https://img.shields.io/badge/Cargo-26%20tests%20%7C%209827%2F9828%20replays-DEA584?style=for-the-badge&logo=rust&logoColor=black)

<br />

[**Test Matrix**](#verification-matrix) · [**TypeScript Suites**](#1-typescript-unit--integration-suites) · [**Oracle Differential**](#2-native-oracle-differential-suites) · [**Rust Parity**](#3-rust-bit-exact-parity--stress-suites)

</div>

---

## Verification Matrix

| Layer | Runner | Coverage | Pass Criterion |
| :--- | :--- | :--- | :--- |
| **TS Unit & Integration** | Vitest (`tests/unit/`, `tests/integration/`) | `24` suites · `285` tests (physics, modes, map codec, spawns, Canvas 2D, SVG preview) | `100%` passing + `tsc --noEmit` |
| **Original Client Oracle** | `validation/native/compare-*.cjs` | `121` scenarios · `12,791` ticks · `669,836` field comparisons vs pinned `alpha2s` | `max error = 0` + negative controls |
| **Rust Pinned Fixtures** | `cargo test --release` | `26` tests across `bonk-box2d` (`12`) & `bonk-core` (`14`) | `f64::to_bits()` exact (`0-bit` diff) |
| **Real Replays & Stress** | `verify-replays.ts` + `verify-parity-massive.ts` + `stress_72m` | `9,827/9,828` playable replays (`10,003` fetched, `3.96M` ticks) + `8M` live lockstep + `72M` stress steps | `0` `MISMATCH_ALPHA2S` · `0` `NaN`/`Inf` |

## 1. TypeScript Unit & Integration Suites

```powershell
npm test              # All 24 Vitest suites (285 tests)
npm run test:physics  # Core physics, world, mode, and session unit tests
npm run test:render   # Map geometry, render math, sim-layer, and snapshot ring integration tests
npm run typecheck     # Strict TypeScript check
npm run format:check  # Prettier formatting check
```

## 2. Native Oracle Differential Suites

Compares `src/core/` directly against the hash-pinned reference client bundle (fails closed with `BLOCKED` if artifacts are missing — see [`docs/PROVENANCE.md`](../docs/PROVENANCE.md) and [`validation/native/README.md`](../validation/native/README.md)):

```powershell
npm run test:native-modes
npm run test:native-map-joints
npm run test:native-football
npm run test:native-unified
```

## 3. Rust Bit-Exact Parity & Stress Suites

See [`rust/README.md`](../rust/README.md) and [`validation/rust/README.md`](../validation/rust/README.md) for full details:

```powershell
cargo test --manifest-path rust/Cargo.toml -p bonk-box2d -p bonk-core --release
.venv\Scripts\python.exe scripts/rust/test_bonk_py.py
npx tsx scripts/rust/test-bonk-napi.ts
npx tsx scripts/rust/verify-parity-massive.ts --steps-per-test=1000000 --chunks=4
npx tsx scripts/rust/verify-replays.ts --per-mode=50 --unique-maps --alpha2s --workers=8
```
