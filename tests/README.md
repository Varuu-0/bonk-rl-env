<div align="center">

# ✅ Test Suites (`tests/`)

**Unit, integration, differential oracle, and cross-language bit-exact verification commands.**

![Vitest](https://img.shields.io/badge/Vitest-24%20suites%20%7C%20284%20tests-2ea44f?style=for-the-badge&logo=vitest&logoColor=white)
![Rust](https://img.shields.io/badge/Cargo-16%20suites%20%7C%2080M%20steps-DEA584?style=for-the-badge&logo=rust&logoColor=black)

<br />

[**Test Matrix**](#verification-matrix) · [**TypeScript Suites**](#1-typescript-unit--integration-suites) · [**Oracle Differential**](#2-native-oracle-differential-suites) · [**Rust Parity**](#3-rust-bit-exact-parity--stress-suites)

</div>

---

## Verification Matrix

| Layer | Runner | Coverage | Pass Criterion |
| :--- | :--- | :--- | :--- |
| **TS Unit & Integration** | Vitest (`tests/unit/`, `tests/integration/`) | `24` suites · `284` tests (physics, modes, map codec, spawns, Canvas 2D, SVG preview) | `100%` passing + `tsc --noEmit` |
| **Original Client Oracle** | `validation/native/compare-*.cjs` | `121` scenarios · `12,791` ticks · `669,836` field comparisons vs pinned `alpha2s` | `max error = 0` + negative controls |
| **Rust Pinned Fixtures** | `cargo test --release` | `16` suites across `bonk-box2d` & `bonk-core` (`SafeTrig`, `PRNG`, spawns, modes, sessions, football) | `f64::to_bits()` exact (`0-bit` diff) |
| **Rust Live Lockstep & Stress** | `verify-parity-massive.ts` + `stress_72m` | `8,000,000` live TS↔RS checks (`32` workers) + `72,000,000` multi-seed stress steps | `0` bit mismatches · `0` `NaN`/`Inf` |

## 1. TypeScript Unit & Integration Suites

```powershell
npm test              # All 24 Vitest suites (284 tests)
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
```
