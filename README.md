<div align="center">

# ⚡ Bonk Native Core

**A bit-exact Bonk.io physics engine in TypeScript and Rust — built for zero-drift simulation, live Canvas 2D rendering, and million-SPS parallel RL stepping.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-f64%20IEEE--754-DEA584?style=for-the-badge&logo=rust&logoColor=black)
![Parity](https://img.shields.io/badge/live%20parity-8M%20steps%20%7C%200--bit-2ea44f?style=for-the-badge)
![Scale](https://img.shields.io/badge/stress%20tested-80M%20steps-10b981?style=for-the-badge)
![Tests](https://img.shields.io/badge/suites-285%20TS%20%2B%2024%20RS-0969DA?style=for-the-badge)
![Replays](https://img.shields.io/badge/real%20replays-305%2F305%20%7C%200--bit-2ea44f?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-4B5563?style=for-the-badge)

<br />

<table>
  <tr>
    <td align="center" width="160">
      <h3><code>8,000,000</code></h3>
      <sub>live TS↔RS 0-bit steps</sub>
    </td>
    <td align="center" width="160">
      <h3><code>80,000,000</code></h3>
      <sub>total steps verified</sub>
    </td>
    <td align="center" width="160">
      <h3><code>669,836</code></h3>
      <sub><code>alpha2s</code> oracle checks</sub>
    </td>
    <td align="center" width="160">
      <h3><code>1.49M</code></h3>
      <sub>peak SPS (8T, 512 envs)</sub>
    </td>
    <td align="center" width="140">
      <h3><code>0</code></h3>
      <sub><code>unsafe</code> blocks</sub>
    </td>
  </tr>
</table>

<br />

[**Quick Start**](#quick-start) · [**Modes & Verification**](#supported-modes--verification-matrix) · [**Architecture**](#architecture) · [**Performance**](#performance) · [**Rust Port**](rust/README.md) · [**Repository Layout**](#repository-layout) · [**Docs**](docs/README.md)

</div>

---

> [!NOTE]
> Private TypeScript source package consumed directly via `tsx` (not published to npm). The companion Rust workspace under [`rust/`](rust/README.md) replicates every IEEE-754 `f64` operation of the TypeScript reference engine with **0-bit drift** and exposes GIL-free batched stepping to Python (`bonk_py`) and Node.js (`bonk_napi`).

## Quick Start

```bash
# TypeScript engine, tests, and live Canvas 2D viewer
npm run typecheck    # TypeScript typecheck (tsc --noEmit)
npm test             # Run all 24 Vitest suites (285 tests)
npm run play:canvas          # Live 30 TPS Canvas 2D runner at http://127.0.0.1:4174
npm run play:canvas -- --rust # Same live Canvas 2D runner backed by Rust (bonk_napi)
npm run preview -- --map maps/bonk_Simple_1v1_123.json --ticks 1
npm run fetch:top100 # Refresh maps/top100/ Top Rated Bonk 2 corpus
```

```powershell
# Rust core, parity tests, and massive lockstep verification
cargo test --manifest-path rust/Cargo.toml -p bonk-box2d -p bonk-core --release
npx tsx scripts/rust/verify-parity-massive.ts --steps-per-test=1000000 --chunks=4
```

## Supported Modes & Verification Matrix

Every game mode is verified end-to-end across **10,000,000 steps per scenario** (**1,000,000** live lockstep steps comparing TypeScript vs. Rust bit-for-bit under random 1–24 tick key-press + hold chords, plus **9,000,000** multi-seed Rust stress & deterministic-replay steps):

| Mode | Code | TS Engine | Live 0-Bit Lockstep | Multi-Seed Stress | Physics & Mechanics Covered |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **Classic** | `b` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Heavy mass scaling, dynamic bodies, joints (`rv`, `d`, `p`, `lpj`, `lsj`, gear) |
| **Simple** | `bs` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Pure disc movement, jump raycasts, restitution & friction mixing |
| **Grapple** | `sp` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Swing distance joints, AABB/point range query, energy drain & break impulse |
| **Arrows** | `ar` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Draw/aim/release cycle, projectile bodies, TOI contacts & knockback |
| **Death Arrows** | `ard` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Lethal projectile contacts, hit timers, round rollover |
| **VTOL** | `v` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Directional thrust, free rotation, oriented wing polygon collisions |
| **Teams + Dynamic** | `wdb_sp` | `NativeClassicWorld` | `1,000,000` ✅ | `9,000,000` ✅ | Red/Blue team spawns, dynamic platforms, capture & force zones |
| **Football** | `f` | `FootballPhysics` | `1,000,000` ✅ | `9,000,000` ✅ | Hardcoded `730×500` pitch (`ppm = 11`), zero-gravity ball, posts, kick & goal freeze |

## Architecture

<p align="center">
  <img src="docs/assets/architecture-overview.svg" alt="Bonk Native Core System Architecture" width="860" />
</p>

- **Public TypeScript facade:** [`src/index.ts`](src/index.ts)
- **Deterministic physics backend:** Vendored GJ-modified Box2DWeb 2.1alpha ([`src/vendor/box2d.ts`](src/vendor/box2d.ts)) + [`SafeTrig`](src/core/safe-trig.ts) running at fixed `TPS = 30`.
- **Dual-runtime parity:** [`rust/crates/bonk-box2d`](rust/README.md) and [`rust/crates/bonk-core`](rust/README.md) mirror exact Box2DWeb evaluation order, intrusive LIFO lists, and IEEE-754 `f64` rounding (zero FMA / `mul_add`).
- **Map pipelines:** Raw Bonk database payloads decode directly via `native-map-codec.ts`; exported map JSON (`maps/` and `maps/top100/`) normalizes for both live rendering and native sessions.

## Performance

Six bit-perfect architectural passes cut single-thread `parity_100k` runtime from `1.56s` down to **`0.76s`** (`64.1k → 131.6k SPS`, **`2.05×`**) while keeping **0-bit drift** against `alpha2s`, TypeScript, and Rust across all 305/305 playable unique-map real replays. Follow-up shape caching, Football `step_in_place`, `DynamicTree` center caching + dominant-body L1 pre-filtering, `local_bounds` AABB fast paths, and **velocity-aware swept-AABB fixture culling** (skipping ~99.9% of non-overlapping fixtures on large rotation-locked bodies) pushed **`heavy_97fx` to `120.1k SPS` (`1T`, `8.33 µs/step`) / `573.6k SPS` (`8T`)** — **`2.74×` faster** than unculled fresh rebuilds (`43.8k` 1T):

<p align="center">
  <img src="docs/assets/perf-single-thread.svg" alt="Single-Thread Optimization Progression" width="820" />
</p>

Across **8 Rayon threads** (`bonk_py` zero-copy `step_into` on Intel Core i9-13900HX), throughput reaches **`1.49M SPS`** on `simple_static` (512 envs) and **`1.20M SPS`** on `mixed_dynamic` (256–512 envs), saturating at **32–64 environments per thread**. The zero-setup pure-Rust TUI benchmark (`cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release`) uses a start/end barrier to time only the step loop, hits **`3.45M–3.81M SPS`** on 1-shape arenas (`574k` on `heavy_97fx`, `2.96M` on `football_f`) at `8T`, and includes an interactive setup menu and per-row `MAP` column.

### Real Human Replay Verification (3-Way `alpha2s` ↔ TS ↔ Rust)

Using [`scripts/rust/verify-replays.ts`](scripts/rust/verify-replays.ts) against unique-map replays from `replays.bonkverse.io` (`dupes=0` per mode, `Cycle 6` + Football `Cycle 5`, 64-bit IEEE-754 FNV-1a hash caches):

| Mode | Code | Unique Maps Verified | Result |
| :--- | :---: | :---: | :---: |
| **Arrows** | `ar` | `50 / 50` | **100.0% 0-bit** |
| **Death Arrows** | `ard` | `50 / 50` | **100.0% 0-bit** |
| **Classic** | `b` | `50 / 50` | **100.0% 0-bit** |
| **Simple** | `bs` | `50 / 50` | **100.0% 0-bit** |
| **Football** | `f` | `6 / 6` | **100.0% 0-bit** |
| **Grapple** | `sp` | `49 / 49` *(+1 empty-player skip)* | **100.0% 0-bit** |
| **VTOL** | `v` | `50 / 50` | **100.0% 0-bit** |
| **Total** | **All 7** | **`305 / 305` playable (`119,344` ticks)** | **`0` mismatches / `0` crashes** |

<p align="center">
  <img src="docs/assets/perf-multithread-scaling.svg" alt="Multi-Thread Rayon Scaling" width="820" />
</p>

> [!TIP]
> Full per-mode throughput charts, optimization breakdowns, and Python / Node.js binding examples live in [**`rust/README.md`**](rust/README.md).

## Repository Layout

| Directory | Responsibility |
| :--- | :--- |
| [`src/core/`](src/core/README.md) | TypeScript physics engines, sessions, map codec/state, PRNG, SafeTrig, and [`bonk-napi.ts`](src/core/bonk-napi.ts) |
| [`src/render/`](src/README.md) | Geometry, render math, snapshot ring, SVG preview CLI, and live Canvas 2D server |
| [`src/tools/`](src/README.md) | Live-drift comparison server, browser overlay UI, and userscript entrypoints |
| [`src/shared/`](src/README.md) | Fixed tick rate (`TPS = 30`) and shared unit helpers |
| [`src/vendor/`](src/vendor/PROVENANCE.md) | Vendored GJ-modified Box2DWeb 2.1alpha implementation and provenance |
| [`rust/`](rust/README.md) | Bit-exact `f64` Rust workspace (`bonk-box2d`, `bonk-core`, `bonk-py`, `bonk-napi`) |
| [`tests/`](tests/README.md) | 24 Vitest unit (`tests/unit/`) and integration (`tests/integration/`) suites (284 tests) |
| [`maps/`](maps/README.md) | Core test fixtures and `maps/top100/` corpus (Top Rated Bonk 2 maps) |
| [`validation/native/`](validation/native/README.md) | Differential comparators against the pinned original `alpha2s` oracle (`669,836` checks) |
| [`validation/rust/`](validation/rust/README.md) | Pinned IEEE-754 reference traces and 4-tier Rust parity verification guide |
| [`scripts/`](scripts/README.md) | Build, formatting, manifest generation, map scraping, and `scripts/rust/` verification tools |
| [`docs/`](docs/README.md) | Status matrix, SHA-256 provenance chain, SVG charts, and client deobfuscation notes |
| [`Webscripts/`](Webscripts/README.md) | Browser userscripts and map-exporter scripts |
| [`reference/`](reference/README.md) | Archived Bonk 1 ActionScript 3 Box2D source, UI snapshots, and constants manifest |

## Documentation Map

| Guide | Focus |
| :--- | :--- |
| [**Rust Port Workspace**](rust/README.md) | 4-crate architecture, `bonk_py` & `bonk_napi` usage, speed tuning, and 80M parity receipts |
| [**Rust Parity Validation**](validation/rust/README.md) | Pinned `to_bits()` fixtures, 32-worker live lockstep runner, and regeneration commands |
| [**Native Oracle Validation**](validation/native/README.md) | Differential harnesses comparing TypeScript against pinned `alpha2s` (`max error = 0`) |
| [**Status & Architecture**](docs/STATUS.md) | Module boundaries, verification matrix, and active receipts |
| [**Provenance Chain**](docs/PROVENANCE.md) | Hash-pinned artifact SHA-256 chain and oracle configuration |
| [**Scripts & CLI Reference**](scripts/README.md) | Complete npm command table and `scripts/rust/` tooling |
| [**Source & Core Modules**](src/core/README.md) | File-by-file breakdown of `src/` and `src/core/` |
| [**Map Corpus Guide**](maps/README.md) | Fixture inventory and `maps/top100/` physics statistics |
| [**Documentation Index**](docs/README.md) | Full index including client research and network notes |
