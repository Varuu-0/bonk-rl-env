<div align="center">

# 🔬 Rust Parity Fixtures & Verification

**Pinned IEEE-754 reference traces and live lockstep verification linking the TypeScript oracle to the Rust engine.**

![Check](https://img.shields.io/badge/precision-f64%3A%3Ato__bits()-0969DA?style=for-the-badge)
![Live Lockstep](https://img.shields.io/badge/live%20lockstep-8M%20steps%20%7C%200--bit-2ea44f?style=for-the-badge)
![Stress](https://img.shields.io/badge/stress-72M%20steps%20%7C%200%20NaN-10b981?style=for-the-badge)

<br />

[**Verification Chain**](#4-tier-verification-chain) · [**Pinned Fixtures**](#pinned-fixture-inventory) · [**Massive Lockstep & Stress**](#massive-lockstep--stress-tiers) · [**Commands**](#commands) · [**Rust Workspace**](../../rust/README.md)

</div>

---

## 4-Tier Verification Chain

<p align="center">
  <img src="../../docs/assets/verification-pipeline.svg" alt="4-Tier Bit-Exact Verification Pipeline" width="820" />
</p>

## Pinned Fixture Inventory

Static fixtures in `validation/rust/` pin exact IEEE-754 bit patterns exported from the TypeScript engine (`src/core/`) and are asserted via `f64::to_bits()` on every `cargo test` run:

| File | Scope | Exporter | Verified By |
| :--- | :--- | :--- | :--- |
| `safe_trig.txt` | Sin, cos, tan, asin, acos, atan, atan2 domain sweep | `scripts/rust/export-parity-fixtures.ts` | `bonk-core/tests/phase1_parity.rs` |
| `prng.txt` | Deterministic PRNG sequences across seeds | `scripts/rust/export-parity-fixtures.ts` | `bonk-core/tests/phase1_parity.rs` |
| `spawns.json` | FFA and multi-team priority spawn dealing | `scripts/rust/export-parity-fixtures.ts` | `bonk-core/tests/phase3_parity.rs` |
| `classic_world_traces.json` | 9 Classic/Grapple/Arrow/VTOL/dynamic-map world traces | `scripts/rust/export-parity-fixtures.ts` | `bonk-core/tests/phase3_parity.rs` |
| `session_traces.json` | Countdown, OOB rollover, cap zones, grapple swing sessions | `scripts/rust/export-session-fixtures.ts` | `bonk-core/tests/phase4_parity.rs`, `scripts/rust/test_bonk_py.py` |
| `football_traces.json` | Kickoff, bounce sounds, goal freeze, score reset traces | `scripts/rust/export-football-fixtures.ts` | `bonk-core/tests/football_parity.rs` |

## Massive Lockstep & Stress Tiers

Beyond committed JSON fixtures (which would take tens of gigabytes at tens of millions of ticks), two zero-disk runners verify long-horizon stability across all 8 core scenarios (`simple_b`, `simple_bs`, `grapple_sp`, `simple_ar`, `simple_ard`, `simple_v`, `wdb_sp_teams`, `football_f`) under randomized 1–24 tick key-press + hold chords:

| Runner | Total Steps | Parallelism | What It Proves |
| :--- | ---: | :---: | :--- |
| [`examples/parity_100k.rs`](../../rust/crates/bonk-core/examples/parity_100k.rs) | `100,000` | `1` thread (`0.75–0.84s`) | Exact FNV-1a bit-hash match at checkpoints across all 8 scenarios |
| [`scripts/rust/verify-parity-massive.ts`](../../scripts/rust/verify-parity-massive.ts) | `8,000,000` | `32` workers (`4 × 250k` / test) | Live tick-by-tick `0-bit` match between TypeScript and `bonk_napi` (`RustSession` & `RustFootballSession`) |
| [`examples/stress_72m.rs`](../../rust/crates/bonk-core/examples/stress_72m.rs) | `72,000,000` | `8` threads (`569.7k SPS`) | `0` panics, `0` `NaN`/`Inf` values, and bit-identical deterministic replay across multi-round rollovers |

## Commands

```powershell
# 1. Regenerate static fixtures from the TypeScript reference engine
npx tsx scripts/rust/export-parity-fixtures.ts
npx tsx scripts/rust/export-session-fixtures.ts
npx tsx scripts/rust/export-football-fixtures.ts

# 2. Run all 26 Rust unit & pinned fixture parity tests
cargo test --manifest-path rust/Cargo.toml -p bonk-box2d -p bonk-core --release

# 3. Run 8,000,000 live TS-vs-Rust 0-bit lockstep checks (configurable via --steps-per-test & --chunks)
npx tsx scripts/rust/verify-parity-massive.ts --steps-per-test=1000000 --chunks=4

# 4. Run 3-way alpha2s <-> TS <-> Rust verification on real human replays (9,827/9,828 playable across 10,003 fetched, 3,955,023 ticks)
npx tsx scripts/rust/verify-replays.ts --per-mode=200 --unique-maps --alpha2s --workers=8
```

> [!IMPORTANT]
> Never hand-edit files in `validation/rust/` or loosen `to_bits()` assertions into epsilon checks. Regenerate via `scripts/rust/export-*.ts` only when an intentional upstream physics fix changes the TypeScript oracle.
