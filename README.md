<div align="center">

# Bonk Native Core

**A bit-exact Bonk.io physics engine in TypeScript and Rust, with live Canvas 2D rendering and fast batched stepping for RL.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-f64-DEA584?style=for-the-badge&logo=rust&logoColor=black)
![Tests](https://img.shields.io/badge/tests-285%20TS%20%2B%2026%20RS-0969DA?style=for-the-badge)
![Replays](https://img.shields.io/badge/real%20replays-9827%2F9828%20exact-2ea44f?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-4B5563?style=for-the-badge)

<br />

<table>
  <tr>
    <td align="center" width="160">
      <h3><code>9,827 / 9,828</code></h3>
      <sub>real replays (10,003 fetched)</sub>
    </td>
    <td align="center" width="160">
      <h3><code>8,000,000</code></h3>
      <sub>live TS↔RS 0-bit steps</sub>
    </td>
    <td align="center" width="160">
      <h3><code>72,000,000</code></h3>
      <sub>multi-seed stress steps</sub>
    </td>
    <td align="center" width="160">
      <h3><code>7.67M</code></h3>
      <sub>peak SPS (8T, 0-bit exact)</sub>
    </td>
  </tr>
</table>

<br />

[**Quick Start**](#quick-start) · [**Latest Changes**](#latest-changes) · [**Modes & Verification**](#modes--verification) · [**Performance**](#performance) · [**Rust Port**](rust/README.md) · [**Layout**](#repository-layout) · [**Docs**](docs/README.md)

</div>

---

> [!NOTE]
> Private TypeScript source package run via `tsx` (not published to npm). The companion [`rust/`](rust/README.md) workspace matches TypeScript bit-for-bit with zero `unsafe` code and exposes batched stepping to Python (`bonk_py`) and Node.js (`bonk_napi`).

## Quick Start

```bash
# TypeScript engine, tests, and live viewer
npm run typecheck               # Type check
npm test                        # 24 Vitest suites (285 tests)
npm run play:canvas             # Live 30 TPS viewer at http://127.0.0.1:4174
npm run play:canvas -- --rust   # Same viewer backed by Rust (bonk_napi)
npm run preview -- --map maps/bonk_Simple_1v1_123.json --ticks 1
```

```powershell
# Rust tests, benchmarks, and replay verification
cargo test --manifest-path rust/Cargo.toml -p bonk-box2d -p bonk-core --release
npm run bench:quick             # ~18s regression check
npm run bench:real              # 4-tier realistic suite (stratified maps, replays, VecEnv, 30 Hz)
npx tsx scripts/rust/verify-replays.ts --per-mode=200 --unique-maps --alpha2s --workers=8
```

## Latest Changes

<details>
<summary><b>Dec 30–Jan 1, 2027 — Embedding APIs, Extras, Map Pools &amp; <code>WORKER_WORLD</code> Fix</b></summary>

| Area | Change |
| :--- | :--- |
| **Embedding API** | Added `api_json.rs` (raw map normalization, snapshot/event/checkpoint JSON codecs, `shrinkShapes`/`aliveJoints`), `BonkSession` / `FootballSession`, typed `bonk-napi.ts` helpers, PEP 561 stubs, and [`docs/EMBEDDING.md`](docs/EMBEDDING.md) |
| **`BonkVecEnv` Extras** | Added zero-copy `read_extras_into` (`bodies`, `capZones`, `projectiles`, `swings`, `shrink`, `timers`) with `EXTRAS_*_DIM` constants and fixed `sw.p` local → world grapple anchor transform in `bonk-py` |
| **Mixed-Map Fix** | Fixed stale unshared shape cache panic in `ClassicWorld::step_in_place_core` (`reuse_unshared_cache`) when thread-local `WORKER_WORLD` steps mixed unshared/shrinking maps (**768,000** 8T steps across 6 modes, 0 panics) |
| **Map Pools** | Exported [`maps/by-mode/`](maps/README.md) (**`1,431`** unique mode-authentic `SessionArena` maps from 10K replays, `1,431/1,431` validated) and [`maps/bonk1/`](maps/README.md) (**`100`** top Bonk 1 maps via `b1-best`) |
| **Rust Viewer** | Synced `ftu`, `discMeta`, `swings`, `capZones`, `shrinkShapes`, and `aliveJoints` in `npm run play:canvas -- --rust` |

</details>

<details>
<summary><b>Dec 30, 2026 — Split Map State, In-Place Reset, Audit Fixes &amp; TOI Fast-Reject</b></summary>

| Area | Change |
| :--- | :--- |
| **Memory & Reset** | Split immutable map geometry (`Arc<DynamicArena>`) from compact `MapRuntimeState` (`48 B/body`, **`6.56×`** less RAM on `heavy_97fx`: `26.76 → 4.08 KB/env`) and added zero-allocation `reset_in_place` |
| **Tail Latency** | Persistent thread-local worker `ClassicWorld` + `with_max_len(64)` Rayon work-stealing in `bonk-py`; staggered `heavy_97fx` exact holds **16,384** games @ 8T with **`0/60` dropped frames** |
| **Parity Audit** | Fixed 3 pre-existing bugs caught on 89 community maps × 6 modes (culling DFS contact-order guard, dynamic `bav` guard, `dynamic_tree` ancestor AABB propagation); now **534/534** maps exact |
| **10K Replay Sweep** | Verified **9,827 / 9,828 (99.99%)** valid playable replays across `10,003` unique replays (`3,955,023` ticks, `0` `MISMATCH_ALPHA2S`, `0` Rust/`alpha2s` crashes, `0` `NaN`/`Inf`). Fixed exact culling (`classic_world.rs`), non-authored `ppm` clamping (`native-map-state.ts`), and `disc.team` precedence (`verify-replays.ts`). Only `sp/6/474321` differs (V8 vs Windows UCRT `sin`/`cos` at `3.6e+50` rad) |
| **TOI Fast-Reject** | Conservative `swept_proxy_aabb` fast-reject before GJK in `toi.rs` (**0-bit exact**; `wdb_sp_teams` `4.55 → 4.22 µs`, `simple_v` `2.29 → 2.09 µs` in back-to-back A/B) |
| **Realistic Bench** | Added 4-tier `--suite=real` (`bench_suite/mod.rs`) with terminal dashboard UI, live progress bars, parallel staggered pool reuse (`168.1s → 20.8s`, **`8.1×`** faster), `export-bench-corpus.ts`, `run-bench.ts`, TUI suite toggle, interleaved `--ab`, pinned metadata, and `npm run bench:quick` / `bench:real` |

</details>

<details>
<summary><b>Dec 29, 2026 — Replay Parity, Speedups &amp; Pooled VecEnv</b></summary>

| Area | Change | Commit |
| :--- | :--- | :---: |
| **1T Fast Paths** | Zero-angle `Mat22::set_angle` shortcut and analytic circle-vs-circle `distance_ref` (**`1.46M` 1T / `7.67M` 8T** peak, `16.20M` steps in `17.96s`) | [`d1a51f9`](https://github.com/Varuu-0/bonk-rl-env/commit/d1a51f9) |
| **Pooled VecEnv** | Shared read-only compiled maps (`Arc<CompiledMap>` + `Arc<DynamicArena>`) and 1 reusable physics world per worker thread (**`2.2×–2.8×`** faster at 4,096 live envs) | [`90ede7f`](https://github.com/Varuu-0/bonk-rl-env/commit/90ede7f) |
| **Engine Speedups** | TOI transform caching, free-body island fast path, 64-byte `TreeNode` packing, Football static-wall skip, zero-copy pair buffer, and opt-in `rl_fast_cull` (**`2.9×`** on `heavy_97fx`) | [`1e594cf`](https://github.com/Varuu-0/bonk-rl-env/commit/1e594cf) [`90ede7f`](https://github.com/Varuu-0/bonk-rl-env/commit/90ede7f) |
| **Replay Parity** | Added 3-way `alpha2s` ↔ TypeScript ↔ Rust verifier (`305/305` unique-map replays exact across all 7 modes) | [`bf501d9`](https://github.com/Varuu-0/bonk-rl-env/commit/bf501d9) |
| **Bug Fixes** | Fixed remaining real-replay drift (joints, shrink timing, ghost platforms, force zones, negative-area shapes, VTOL rounding) | [`8c5d724`](https://github.com/Varuu-0/bonk-rl-env/commit/8c5d724) |
| **Culling** | Replaced non-exact persistent world reuse with velocity-aware fixture culling (**`2.74×`** on `heavy_97fx`) and faster broad-phase tree handling | [`8c5d724`](https://github.com/Varuu-0/bonk-rl-env/commit/8c5d724) [`be78653`](https://github.com/Varuu-0/bonk-rl-env/commit/be78653) |
| **Sessions** | Added mid-round snapshot loading and lobby disconnect/reconnect support in Rust and Node.js bindings | [`aff30fc`](https://github.com/Varuu-0/bonk-rl-env/commit/aff30fc) |
| **Benchmarks** | Added barrier-synced timing, JSON output, auto-updating charts, and Football caching (`2.0–3.5×` faster) | [`1cbd618`](https://github.com/Varuu-0/bonk-rl-env/commit/1cbd618) [`27515f8`](https://github.com/Varuu-0/bonk-rl-env/commit/27515f8) [`8ef818b`](https://github.com/Varuu-0/bonk-rl-env/commit/8ef818b) |
| **Docs** | Updated benchmark charts/tables and simplified READMEs | [`517fb5f`](https://github.com/Varuu-0/bonk-rl-env/commit/517fb5f) [`da4c0ac`](https://github.com/Varuu-0/bonk-rl-env/commit/da4c0ac) |

</details>

<details>
<summary><b>Dec 28, 2026 — Python Bindings, TUI Benchmark & First Optimizations</b></summary>

| Area | Change | Commit |
| :--- | :--- | :---: |
| **Optimizations** | Broad-phase subtree pruning and zero-copy TOI (`parity_100k` down to `0.42s` pre-replay baseline) | [`c8b519a`](https://github.com/Varuu-0/bonk-rl-env/commit/c8b519a) |
| **Benchmark Tool** | Added zero-setup 1T/4T/8T console benchmark with interactive menu, `MAP` column, `heavy_97fx`, and random inputs | [`463ae66`](https://github.com/Varuu-0/bonk-rl-env/commit/463ae66) [`0606385`](https://github.com/Varuu-0/bonk-rl-env/commit/0606385) [`1c2434f`](https://github.com/Varuu-0/bonk-rl-env/commit/1c2434f) |
| **Python / Viewer** | Added `FootballVecEnv`, `step_random_into`, and `npm run play:canvas -- --rust` | [`d86a26b`](https://github.com/Varuu-0/bonk-rl-env/commit/d86a26b) [`01388f5`](https://github.com/Varuu-0/bonk-rl-env/commit/01388f5) [`58e1bdb`](https://github.com/Varuu-0/bonk-rl-env/commit/58e1bdb) |
| **Docs** | Added SVG charts and 80M-step verification breakdown | [`e081f2f`](https://github.com/Varuu-0/bonk-rl-env/commit/e081f2f) [`16d4d53`](https://github.com/Varuu-0/bonk-rl-env/commit/16d4d53) [`64beb41`](https://github.com/Varuu-0/bonk-rl-env/commit/64beb41) |

</details>

## Modes & Verification

All 7 game modes match the original `alpha2s` game client, TypeScript, and Rust **bit-for-bit** across **`10,003` unique real human replays** (`Cycle 6` + Football `Cycle 5`; `130` empty-player skips, `45` malformed-metadata TS rejections) and **80M** synthetic steps:

| Mode | Code | Real Replays (`alpha2s` ↔ TS ↔ RS) | Live 0-Bit Lockstep | Stress Steps |
| :--- | :---: | :---: | :---: | :---: |
| **Classic** | `b` | `1,945 / 1,945` | `1,000,000` | `9,000,000` |
| **Simple** | `bs` | `271 / 271` | `1,000,000` | `9,000,000` |
| **Grapple** | `sp` | `1,802 / 1,803` *(only `474321`: `3.6e+50` rad trig)* | `1,000,000` | `9,000,000` |
| **Arrows** | `ar` | `1,943 / 1,943` | `1,000,000` | `9,000,000` |
| **Death Arrows** | `ard` | `1,924 / 1,924` | `1,000,000` | `9,000,000` |
| **VTOL** | `v` | `1,936 / 1,936` | `1,000,000` | `9,000,000` |
| **Teams + Dynamic** | `wdb_sp` | *(covered above)* | `1,000,000` | `9,000,000` |
| **Football** | `f` | `6 / 6` | `1,000,000` | `9,000,000` |
| **Total** | **All 7** | **`9,827 / 9,828` (`3,955,023` ticks)** | **`8,000,000`** | **`72,000,000`** |

## Architecture

<p align="center">
  <img src="docs/assets/architecture-overview.svg" alt="Bonk Native Core System Architecture" width="860" />
</p>

- **Entry point:** [`src/index.ts`](src/index.ts)
- **Physics:** vendored Box2DWeb 2.1alpha ([`src/vendor/box2d.ts`](src/vendor/box2d.ts)) + `SafeTrig`, running at 30 ticks/sec.
- **Rust port:** [`rust/`](rust/README.md) mirrors the TypeScript math bit-for-bit (`f64`, zero `unsafe`).
- **Maps:** decodes raw Bonk payloads (`native-map-codec.ts`) and exported JSON (`maps/`, `maps/top100/`).

## Performance

The Rust port runs **13×–34× faster** than TypeScript on a single thread. The pure-Rust 0-bit-exact benchmark (`cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release`) completes `16.20M` steps in **`17.96s`** — reaching **`1.46M` SPS (1T)** / **`7.67M` SPS (8T)** on `simple_bs`, **`1.02M` 1T / `5.22M` 8T** on Football, **`1.22M` 8T** on `wdb_sp_teams`, and **`1.15M` 8T** on the 97-fixture `heavy_97fx` map.

In a live multi-game 30 Hz stress test (pooled `Arc<CompiledMap>` + 1 reusable world per worker thread, 2 moving players + observations + auto-resets), **16 threads** hold **65,536+ live games** on `simple_b` (`10.3 ms/tick`, peak **`9.84M SPS`** at 8k games), **32,768 games** on `wdb_sp_teams` (`20.0 ms/tick`), **16,384 games** on `heavy_97fx` (0-bit exact, `22.2 ms/tick`), and **65,536 games** on `heavy_97fx` with opt-in `rl_fast_cull` (`28.1 ms/tick`).

<p align="center">
  <img src="docs/assets/perf-bench-tui.svg" alt="Pure-Rust Benchmark Median Throughput (8T)" width="820" />
</p>

<p align="center">
  <img src="docs/assets/perf-live-30hz.svg" alt="Pooled VecEnv 4,096-Game Throughput and Live 30 Hz Capacity" width="820" />
</p>

<p align="center">
  <img src="docs/assets/perf-single-thread.svg" alt="Single-Thread Optimization Progression" width="820" />
</p>

<p align="center">
  <img src="docs/assets/perf-multithread-scaling.svg" alt="Multi-Thread Rayon Scaling" width="820" />
</p>

> [!TIP]
> See [**`rust/README.md`**](rust/README.md) for the **4-tier realistic benchmark** (`npm run bench:real` — stratified real maps, real human replays, pooled VecEnv, and staggered 30 Hz capacity), Python/Node.js usage examples, and commands.

## Repository Layout

| Directory | What's inside |
| :--- | :--- |
| [`src/core/`](src/core/README.md) | Physics engines, sessions, map codec, PRNG, and Rust bindings |
| [`src/render/`](src/README.md) | Geometry, SVG preview CLI, and live Canvas 2D server |
| [`src/tools/`](src/README.md) | Live-drift comparison server and overlay UI |
| [`src/vendor/`](src/vendor/PROVENANCE.md) | Vendored Box2DWeb 2.1alpha and provenance |
| [`rust/`](rust/README.md) | Rust workspace (`bonk-box2d`, `bonk-core`, `bonk-py`, `bonk-napi`) |
| [`tests/`](tests/README.md) | 24 Vitest suites (285 tests) |
| [`maps/`](maps/README.md) | Test maps, `top100/`, `by-mode/` (`1,431`), and `bonk1/` (`100`) |
| [`validation/`](validation/rust/README.md) | Original `alpha2s` oracle and pinned Rust parity traces |
| [`scripts/`](scripts/README.md) | Replay verifier, benchmarks, and helper scripts |
| [`docs/`](docs/README.md) | Status, provenance, charts, and research notes |

## Docs

- [**Embedding Guide**](docs/EMBEDDING.md) — integrating the engine in Rust, Python, Node.js, or TypeScript (hooks, bitmask, schemas)
- [**Rust Port & Benchmarks**](rust/README.md) — crate layout, usage, speed charts, and verification
- [**Replay & Parity Validation**](validation/rust/README.md) — how parity checks work and how to re-run them
- [**Native Oracle**](validation/native/README.md) — comparing TypeScript against the original `alpha2s` client
- [**Status**](docs/STATUS.md) · [**Provenance**](docs/PROVENANCE.md) · [**Scripts**](scripts/README.md) · [**Full Index**](docs/README.md)
