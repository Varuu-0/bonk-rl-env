<div align="center">

# Rust Port Workspace

**Zero-`unsafe`, bit-exact Rust port of the Bonk.io physics engine with Python and Node.js bindings.**

![Rust](https://img.shields.io/badge/Rust-f64-DEA584?style=for-the-badge&logo=rust&logoColor=black)
![Replays](https://img.shields.io/badge/real%20replays-305%2F305%20exact-2ea44f?style=for-the-badge)
![Stress](https://img.shields.io/badge/verified-80M%20steps-10b981?style=for-the-badge)
![Unsafe](https://img.shields.io/badge/unsafe-0-0969DA?style=for-the-badge)

<br />

<table>
  <tr>
    <td align="center" width="155">
      <h3><code>305 / 305</code></h3>
      <sub>unique-map replays</sub>
    </td>
    <td align="center" width="155">
      <h3><code>80M</code></h3>
      <sub>total steps verified</sub>
    </td>
    <td align="center" width="155">
      <h3><code>0.76s</code></h3>
      <sub>100k steps (1T)</sub>
    </td>
    <td align="center" width="155">
      <h3><code>1.49M</code></h3>
      <sub>peak SPS (8T, <code>bonk_py</code>)</sub>
    </td>
  </tr>
</table>

<br />

[**Crates**](#crates) · [**Benchmarks**](#benchmarks) · [**Verification**](#verification) · [**Usage**](#usage) · [**Commands**](#commands) · [**Notes**](#preserved-box2dweb-quirks)

</div>

---

## Crates

<p align="center">
  <img src="../docs/assets/rust-crate-graph.svg" alt="Rust Workspace Crate Dependency Graph" width="820" />
</p>

| Crate | Purpose |
| :--- | :--- |
| `crates/bonk-box2d` | Bit-exact `f64` port of Box2DWeb 2.1alpha (std only) |
| `crates/bonk-core` | Game rules, maps, classic modes, Football, and sessions |
| `crates/bonk-py` | Multi-threaded Python RL bindings (`BonkVecEnv`, `FootballVecEnv`) |
| `crates/bonk-napi` | Node.js / TypeScript bindings (`RustSession`, `RustFootballSession`, `RustVecEnv`) |

## Benchmarks

### Rust vs TypeScript (1 Thread)

Measured in Node.js with identical seeded inputs (`Rust` via `bonk_napi`, including JS↔Rust overhead):

<p align="center">
  <img src="../docs/assets/perf-rust-vs-ts.svg" alt="Single-Thread Rust vs TypeScript SPS Comparison" width="820" />
</p>

| Scenario | Mode | TypeScript (1T) | Rust `bonk_napi` (1T) | Speedup |
| :--- | :---: | ---: | ---: | :---: |
| **`wdb_sp_teams`** | `sp` | `2,953 SPS` | **`101,605 SPS`** | **`34.4×`** |
| `simple_v` | `v` | `8,269 SPS` | **`150,187 SPS`** | **`18.2×`** |
| `simple_ard` | `ard` | `7,259 SPS` | **`128,398 SPS`** | **`17.7×`** |
| `simple_ar` | `ar` | `8,049 SPS` | **`128,845 SPS`** | **`16.0×`** |
| `grapple_sp` | `sp` | `14,338 SPS` | **`218,380 SPS`** | **`15.2×`** |
| `simple_b` | `b` | `15,738 SPS` | **`229,652 SPS`** | **`14.6×`** |
| `simple_bs` | `bs` | `17,027 SPS` | **`236,325 SPS`** | **`13.9×`** |
| `football_f` | `f` | `17,262 SPS` | **`228,647 SPS`** | **`13.2×`** |

### Optimization Progression (`parity_100k` — 100,000 Steps)

<p align="center">
  <img src="../docs/assets/perf-single-thread.svg" alt="Single-Thread Optimization Progression" width="820" />
</p>

| Pass | Time | Throughput | What changed |
| :--- | ---: | ---: | :--- |
| **Baseline** | `1.56s` | `64.1k SPS` | Initial Rust port |
| **#1 Shape table** | `0.99s` | `101.0k SPS` | Shared shape storage instead of cloning polygons every tick |
| **#2–#3 Map cache** | `0.55s` | `181.8k SPS` | Cached static body metadata, masks, masses, and bounds per map |
| **#4–#6 Broad-phase & TOI** | `0.42s` | `238.1k SPS` | Skipped static moves, pruned tree queries, zero-copy TOI reads *(pre-replay baseline)* |
| **#7 Football cache** | `—` | `2.0–3.5×` | Cached pitch geometry and added in-place stepping |
| **#8 Replay-exact tuning** | **`0.76s`** | **`heavy_97fx` `2.74×`** | Kept strict fresh-rebuild parity while caching entity shapes, tree centers, and culling out-of-range fixtures on large rotation-locked bodies (`43.8k → 120.1k SPS` 1T, `223.0k → 573.6k SPS` 8T) |

### Multi-Thread Scaling (`bonk_py`, `step_into`)

<p align="center">
  <img src="../docs/assets/perf-multithread-scaling.svg" alt="bonk_py 8-Thread Rayon Scaling" width="820" />
</p>

| Setup | `8 envs/t` | `16 envs/t` | `32 envs/t` | `64 envs/t` | 1T peak |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `simple_static` (**8T**) | `465,822` | `801,731` | **`1,331,727`** | **`1,485,481`** | `416,638` |
| `mixed_dynamic` (**8T**) | `636,401` | `654,896` | **`1,200,703`** | **`1,195,463`** | `310,782` |
| `simple_static` (**4T**) | `480,510` | `478,229` | **`630,093`** | `618,809` | — |
| `mixed_dynamic` (**4T**) | `385,177` | `236,399` | `279,712` | **`481,904`** | — |

> [!TIP]
> On 4–8 threads, **32–64 envs per thread** (`256–512` at 8T) reaches full throughput.

### Pure-Rust Benchmark (`bench.rs`)

<!-- BENCH_TABLE_START -->
<p align="center">
  <img src="../docs/assets/perf-bench-tui.svg" alt="Pure-Rust Benchmark Median Throughput (8T)" width="820" />
</p>

<sub>Auto-generated from <code>docs/assets/bench-latest.json</code> · 120,000 steps × 5 passes (median) · random 1-24t hold · 32-thread windows-x86_64 · commit <code>unknown</code></sub>

| Scenario | Mode | Map | µs/step | 1T SPS (±%) | 4T SPS (±%) | 8T SPS (±%) |
| :--- | :---: | :--- | ---: | ---: | ---: | ---: |
| `simple_b` | `b` | `simple (1fx)` | `1.17` | `855k` ±3% | `2.53M` ±11% | **`3.81M` ±5%** |
| `simple_bs` | `bs` | `simple (1fx)` | `1.13` | `884k` ±9% | `2.65M` ±11% | **`3.45M` ±12%** |
| `grapple_sp` | `sp` | `grapple (1fx)` | `1.29` | `777k` ±27% | `2.44M` ±5% | **`3.56M` ±11%** |
| `simple_ar` | `ar` | `simple (1fx)` | `4.64` | `215k` ±17% | `779k` ±16% | **`1.08M` ±7%** |
| `simple_ard` | `ard` | `simple (1fx)` | `5.57` | `179k` ±14% | `840k` ±14% | **`1.11M` ±19%** |
| `simple_v` | `v` | `simple (1fx)` | `3.37` | `297k` ±19% | `828k` ±23% | **`1.17M` ±14%** |
| `wdb_sp_teams` | `sp` | `wdb (18fx,9b)` | `7.42` | `135k` ±13% | `374k` ±28% | **`673k` ±7%** |
| `heavy_97fx` | `b` | `map_58 (97fx)` | `8.33` | `120k` ±16% | `455k` ±12% | **`574k` ±11%** |
| `football_f` | `f` | `pitch (built-in)` | `1.63` | `612k` ±30% | `1.83M` ±12% | **`2.96M` ±8%** |
<!-- BENCH_TABLE_END -->

<sub>Regenerate with `bench.rs --json=docs/assets/bench-latest.json` and `node scripts/rust/update-bench-docs.mjs docs/assets/bench-latest.json`.</sub>

## Verification

<p align="center">
  <img src="../docs/assets/perf-80m-modes.svg" alt="80-Million-Step Verification and Per-Mode Throughput" width="820" />
</p>

- **Real replays (3-way `alpha2s` ↔ TS ↔ Rust):** **305 / 305 playable unique-map replays** (`119,344` ticks, `0` mismatches, `0` crashes) — `ar` 50/50, `ard` 50/50, `b` 50/50, `bs` 50/50, `f` 6/6, `sp` 49/49 (+1 empty replay skipped), `v` 50/50. Also **96 / 96** in an earlier sweep including lobby disconnect/reconnect replays.
- **Synthetic parity:** **8,000,000** live TS↔RS 0-bit steps + **72,000,000** multi-seed Rust stress steps (`0` mismatches, `0` panics/`NaN`).
- **Tests:** **24 / 24** Rust tests (`bonk-box2d` + `bonk-core`) and **285 / 285** Vitest tests pass with zero warnings.

## Usage

### Python (`bonk_py`)

```python
import bonk_py
import numpy as np

env = bonk_py.BonkVecEnv(num_envs=256, max_players=2, mode="b", auto_reset=True, num_threads=8)
env.load_maps([arena_json])
obs, alive = env.reset()

actions = np.zeros((256, 2), dtype=np.uint8)
obs_buf = np.empty((256, 2, env.obs_dim), dtype=np.float32)
rew_buf = np.empty((256, 2), dtype=np.float32)
done_buf = np.empty((256,), dtype=np.bool_)
alive_buf = np.empty((256, 2), dtype=np.bool_)

env.step_into(actions, obs_buf, rew_buf, done_buf, alive_buf)
```

### Node.js / TypeScript (`bonk-napi`)

```ts
import {
  createRustFootballSession,
  createRustSession,
  createRustVecEnv,
} from './src/core/bonk-napi';

const classic = createRustSession({
  arena,
  players,
  seed: 42,
  mode: 'b',
  teamsEnabled: false,
  roundsToWin: 3,
  countdownTicks: 90,
});
const frame = classic.stepCompact(new Uint8Array([0, 0]));

const football = createRustFootballSession({
  players: [
    { id: 0, team: 2 },
    { id: 1, team: 3 },
  ],
  seed: 42,
});
const fStep = football.stepCompact(new Uint8Array([16, 1]));

const vec = createRustVecEnv({ numEnvs: 256, maxPlayers: 2, mode: 'b', numThreads: 8 });
vec.loadMaps([JSON.stringify(arena)]);
vec.reset();
const batch = vec.step(new Uint8Array(256 * 2));
```

## Commands

```powershell
# 1. Interactive console benchmark
cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release

# 2. Check and run all Rust tests (24/24)
cargo check --manifest-path rust/Cargo.toml --workspace --all-targets --release
cargo test --manifest-path rust/Cargo.toml -p bonk-box2d -p bonk-core --release

# 3. Rebuild Python bindings
.venv\Scripts\maturin develop --release --manifest-path rust/crates/bonk-py/Cargo.toml
.venv\Scripts\python.exe scripts/rust/test_bonk_py.py

# 4. Rebuild Node.js bindings
cargo build --manifest-path rust/Cargo.toml -p bonk-napi --release
Copy-Item rust\target\release\bonk_napi.dll rust\crates\bonk-napi\bonk_napi.node -Force
npx tsx scripts/rust/test-bonk-napi.ts

# 5. Live lockstep and real replay verification
npx tsx scripts/rust/verify-parity-massive.ts --steps-per-test=1000000 --chunks=4
npx tsx scripts/rust/verify-replays.ts --per-mode=50 --unique-maps --alpha2s --workers=8
```

## Preserved Box2DWeb Quirks

<details>
<summary><b>Key Box2DWeb / Bonk.io details matched for 0-bit parity</b></summary>

- Broad-phase pair ordering and symmetric fat-AABB expansion (`dynamic_tree.rs`)
- `FaceB` fallback typo in `b2SeparationFunction` (`toi.rs`)
- 2-point contact solver fallback behavior (`contact.rs`) and tight-AABB update gating
- Local-space tangent normalization and `+ totalRadius` clip offsets (`manifold.rs`)
- LIFO body-list fixture sync order (`world.rs`) and synchronous force-zone drain
- Prismatic upper-limit slop, `b2_clamp` behavior, and GJ-modified gear joints (`joints.rs`, `math.rs`)
- Negative-area polygon centroids, `mass_sum <= 0` center retention, and transform parenthesization (`shapes.rs`, `body.rs`)
- Shrinking shape timing, signed 16-bit `f_c` ghost platforms, jump raycast filter, and VTOL radius rounding (`classic_world.rs`)

</details>
