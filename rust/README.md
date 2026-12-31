<div align="center">

# Rust Port Workspace

**Zero-`unsafe`, bit-exact Rust port of the Bonk.io physics engine with Python and Node.js bindings.**

![Rust](https://img.shields.io/badge/Rust-f64-DEA584?style=for-the-badge&logo=rust&logoColor=black)
![Replays](https://img.shields.io/badge/real%20replays-9827%2F9828%20exact-2ea44f?style=for-the-badge)
![Stress](https://img.shields.io/badge/verified-80M%20steps-10b981?style=for-the-badge)
![Unsafe](https://img.shields.io/badge/unsafe-0-0969DA?style=for-the-badge)

<br />

<table>
  <tr>
    <td align="center" width="155">
      <h3><code>9,827 / 9,828</code></h3>
      <sub>real replays (10,003 fetched)</sub>
    </td>
    <td align="center" width="155">
      <h3><code>80M</code></h3>
      <sub>total steps verified</sub>
    </td>
    <td align="center" width="155">
      <h3><code>0.75–0.84s</code></h3>
      <sub>100k steps (1T)</sub>
    </td>
    <td align="center" width="155">
      <h3><code>7.67M</code></h3>
      <sub>peak SPS (8T, <code>bench</code>)</sub>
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
| `crates/bonk-core` | Game rules, maps, classic modes, Football, sessions, and `api_json` (raw map normalization, snapshot/event/checkpoint codecs) |
| [`crates/bonk-py`](crates/bonk-py/README.md) | Multi-threaded Python bindings (`BonkSession`, `FootballSession`, `BonkVecEnv`, `FootballVecEnv`) + `.pyi` stubs |
| [`crates/bonk-napi`](crates/bonk-napi/README.md) | Node.js / TypeScript bindings (`RustSession`, `RustClassicWorld`, `RustFootballSession`, `RustVecEnv`) |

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
| **#8 Replay-exact tuning** | `0.76s` | `heavy_97fx` `2.74×` | Kept strict fresh-rebuild parity while caching entity shapes, tree centers, and culling out-of-range fixtures on large rotation-locked bodies (`43.8k → 120.1k SPS` 1T, `223.0k → 573.6k SPS` 8T) |
| **#9 TOI, islands, cache & pooling** | `0.75–0.84s` | Pooled `2.2–2.8×` | TOI transform caching, free-body island fast path, 64-byte `TreeNode` packing, Football static-wall skip, zero-copy pair buffer, `Arc<CompiledMap>` + 1 `ClassicWorld`/worker (`simple_bs` `3.45M → 5.81M` 8T, `heavy_97fx` `574k → 827k` 8T exact / `2.88M` `rl_fast_cull`) |
| **#10 Zero-angle & circle-circle** | `0.75–0.87s` | `7.67M` 8T | `Mat22::set_angle(+0.0)` identity shortcut and analytic circle-vs-circle `distance_ref` (`simple_bs` `1.46M` 1T / `7.67M` 8T, `football_f` `1.02M` 1T) |
| **#11 Split map state & zero-drop** | `0.44–0.78s` | **`6.56×` less RAM** | Compact `MapRuntimeState` (`48 B/body`, `heavy_97fx` `26.76 → 4.08 KB/env`), zero-alloc `reset_in_place`, thread-local worker `ClassicWorld`, and `with_max_len(64)` work-stealing (`heavy_97fx` fast `+39.4%` at 4k envs) |
| **#12 Audit fixes & TOI fast-reject** | `0.44s` | **`534/534` maps** | Fixed culling DFS order, dynamic `bav`, and `dynamic_tree` ancestor AABB bugs (pre-existing); added conservative `swept_proxy_aabb` fast-reject in `toi.rs` (`wdb_sp_teams` `4.55 → 4.22 µs`, `simple_v` `2.29 → 2.09 µs` A/B) |

### Multi-Thread Scaling (`bonk_py`, pre-pooling baseline)

<sub>Historical `bonk_py` `step_into` sweep measured before `Arc&lt;CompiledMap&gt;` + per-worker `ClassicWorld` pooling (see [Pooled Multi-Env `VecEnv`](#pooled-multi-env-vecenv--live-30-hz-capacity) below for current pooled 8T/16T results reaching **`5.27M–6.02M SPS`**).</sub>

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

<sub>Auto-generated from <code>docs/assets/bench-latest.json</code> · 120,000 steps × 5 passes (median) · random 1-24t hold · 32-thread windows-x86_64 · commit <code>a23971b</code></sub>

| Scenario | Mode | Map | µs/step | 1T SPS (±%) | 4T SPS (±%) | 8T SPS (±%) |
| :--- | :---: | :--- | ---: | ---: | ---: | ---: |
| `simple_b` | `b` | `simple (1fx)` | `0.74` | `1.35M` ±13% | `4.23M` ±13% | **`5.99M` ±10%** |
| `simple_bs` | `bs` | `simple (1fx)` | `0.69` | `1.46M` ±9% | `4.68M` ±7% | **`7.67M` ±6%** |
| `grapple_sp` | `sp` | `grapple (1fx)` | `0.81` | `1.24M` ±6% | `3.89M` ±14% | **`6.53M` ±10%** |
| `simple_ar` | `ar` | `simple (1fx)` | `3.03` | `330k` ±19% | `1.41M` ±5% | **`2.56M` ±5%** |
| `simple_ard` | `ard` | `simple (1fx)` | `3.37` | `297k` ±18% | `1.43M` ±5% | **`2.54M` ±8%** |
| `simple_v` | `v` | `simple (1fx)` | `2.25` | `445k` ±6% | `1.63M` ±6% | **`2.74M` ±11%** |
| `wdb_sp_teams` | `sp` | `wdb (18fx,9b)` | `4.44` | `225k` ±5% | `791k` ±6% | **`1.22M` ±11%** |
| `heavy_97fx` | `b` | `map_58 (97fx)` | `4.50` | `222k` ±8% | `735k` ±9% | **`1.15M` ±6%** |
| `football_f` | `f` | `pitch (built-in)` | `0.98` | `1.02M` ±7% | `3.99M` ±12% | **`5.22M` ±8%** |
<!-- BENCH_TABLE_END -->

<sub>Regenerate with `bench.rs --json=docs/assets/bench-latest.json` and `node scripts/rust/update-bench-docs.mjs docs/assets/bench-latest.json`. Pass `--rl-fast-cull` to benchmark the opt-in RL fast culling flag (`heavy_97fx`: **`247k` 1T / `2.88M` 8T**).</sub>

### Realistic 4-Tier Benchmark (`npm run bench:real`)

Run the full realistic benchmark with a single command (terminal dashboard UI with live progress bars, auto-exports `.cache/bench_corpus` from `maps/top100`, auto-uses `.cache/replays` if present, parallel staggered pool reuse for **`8.1×`** faster Tier 4, warm-up + interleaved `--ab`, and writes `.cache/bench-real.json`):

```powershell
npm run bench:quick                               # ~18s regression check
npm run bench:real                                # 4-tier realistic suite (auto-discovers corpus & replays)
npm run bench:real -- --threads=1,4,8,16 --passes=1
cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release -- --suite=real
```

Sample run (`i9-13900HX`, `git 43557ed`, `release`, `warmup=500`, `passes=3`, interleaved `--ab`):

- **Tier 1 — Stratified Real Maps** (`28` maps: `7` light, `10` typical, `11` heavy): `b` `1.03M` fast / `113k` p50 · `bs` `1.59M` / `120k` · `sp` `948k` / `94k` · `ar` `1.09M` / `86k` · `ard` `951k` / `106k` · `v` `389k` / `80k` · `f` `633k` p50.
  - Active-arrow probe (`1fx` map): `ar` `0 / 2 / 6` arrows = **`473k / 232k / 95k` SPS** (`2.00 / 4.28 / 8.39 µs` p50).
- **Tier 2 — Real Human Replays** (`89` replays, `33,356` ticks, `0` `NaN`/`Inf`): `f` **`1.73M`** p50 · `bs` `262k` · `b` `79k` · `ard` `76k` · `sp` `63k` · `v` `54k` · `ar` `41k`.
- **Tier 3 — End-to-End RL `VecEnv`** (`1,024` envs across `28` mixed maps, `obs=14f32`, `0.97 KB` est. runtime RAM/env): `8T` **`111.8k SPS`** (`8.94 s / 1M transitions`, `p50=9.15 ms`, `p99=12.02 ms`, `270` resets).
- **Tier 4 — Staggered 30 Hz Server** (`0–500t` random phase offset, `8T`): **`2,816` live games** @ `p99 = 32.90 ms < 33.33 ms` (`p50=20.36 ms`, `131.2k SPS`, `dropped/1k=11.1`).

### Pooled Multi-Env `VecEnv` & Live 30 Hz Capacity

<p align="center">
  <img src="../docs/assets/perf-live-30hz.svg" alt="Pooled VecEnv 4,096-Game Throughput and Live 30 Hz Capacity" width="820" />
</p>

Measured with `NativeSession::new_pooled_arc` + `Arc<CompiledMap>` + split `MapRuntimeState` + 1 reusable `ClassicWorld` per worker thread (2 players with random movement, `f32[14]` observation writes, `done`, and auto-reset; 30 Hz budget = **33.33 ms/tick**, binary-searched pre-culling-fix):

| Map | RAM / Env | Max Live Games @ 30 Hz (8T, avg) | Max Live Games @ 30 Hz (16T, avg) |
| :--- | ---: | ---: | ---: |
| `simple_b` | **`3.73 KB`** | **180,224** (`32.36 ms`, `5.57M SPS`) | **262,144+** (`31.78 ms`, `8.25M SPS`) |
| `heavy_97fx` *(`rl_fast_cull`)* | **`4.08 KB`** | **71,680** (`32.92 ms`, `2.18M SPS`) | **98,304** (`32.81 ms`, `3.00M SPS`) |
| `wdb_sp_teams` | **`4.31 KB`** | **36,864** (`33.25 ms`, `1.11M SPS`) | **54,272** (`33.22 ms`, `1.63M SPS`) |
| `heavy_97fx` *(0-bit exact)* | **`3.98 KB`** | **17,408** (`32.71 ms`, `532k SPS`)* | **24,576** (`33.33 ms`, `737k SPS`)* |

<sub>*Staggered (uncorrelated live match phases) + dynamic work-stealing (`chunk=64`) + `reset_in_place`: `heavy_97fx` exact held `16,384` @ 8T with `0/60` dropped frames (`avg 26.86 ms`, `p95 29.30 ms`, `max 33.06 ms`). On the official post-fix `bench.rs` (steady deterministic), `heavy_97fx` exact is `158k` 1T / `862k` 8T and `--rl-fast-cull` is `589k` 1T / `3.03M` 8T.</sub>

## Verification

<p align="center">
  <img src="../docs/assets/perf-80m-modes.svg" alt="80-Million-Step Verification and Per-Mode Throughput" width="820" />
</p>

- **Real replays (3-way `alpha2s` ↔ TS ↔ Rust):** **9,827 / 9,828 valid playable replays** (**99.99%**) across `10,003` unique replays (`3,955,023` ticks, `0` `MISMATCH_ALPHA2S`, `0` Rust/`alpha2s` crashes, `0` `NaN`/`Inf`; `130` empty-player skips, `45` malformed-metadata TS rejections) — `ar` 1,943/1,943, `ard` 1,924/1,924, `b` 1,945/1,945, `bs` 271/271, `f` 6/6, `v` 1,936/1,936, `sp` 1,802/1,803. Fixed exact culling in `classic_world.rs`, non-authored `ppm` clamping in `native-map-state.ts`, and `disc.team` precedence in `verify-replays.ts`. Only `sp/6/474321` differs (`body[0].a = 3.6e+50` rad: V8 vs Windows UCRT `sin`/`cos` range reduction).
- **Synthetic parity:** **8,000,000** live TS↔RS 0-bit steps + **72,000,000** multi-seed Rust stress steps (`0` mismatches, `0` panics/`NaN`).
- **Tests:** **26 / 26** Rust tests (`bonk-box2d` + `bonk-core`, incl. `pooled_split_map_state` & `reset_in_place` `1,177/1,177` 0-bit exact) and **285 / 285** Vitest tests pass with zero warnings.
- **Community map audit:** **534 / 534** runs (`89` top maps × `6` modes, `96,120` live steps), **6 / 6** `heavy_97fx` modes (`3,000` steps), and **5 / 5** synthetic edge cases (`shrink_box_circle`, rotated/radial force zones, breakable revolute + gear joints) — **0** bit failures.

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

<sub>For single-match `BonkSession` / `FootballSession` (`step -> (state, events)`, `save_state`, `restore_state`, raw map JSON) and full schemas, see [**`docs/EMBEDDING.md`**](../docs/EMBEDDING.md) and [**`crates/bonk-py/README.md`**](crates/bonk-py/README.md).</sub>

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

<sub>For `createRustSession({ map })` (raw Bonk maps), typed hooks (`stepRustSession`, `getRustSessionState`, `getRustSessionEvents`, `stepRustFootball`, `getRustFootballState`), and checkpoints (`saveState`/`restoreState`), see [**`docs/EMBEDDING.md`**](../docs/EMBEDDING.md) and [**`crates/bonk-napi/README.md`**](crates/bonk-napi/README.md).</sub>

## Commands

```powershell
# 1. Interactive console benchmark
cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release

# 2. Check and run all Rust tests (26/26)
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
npx tsx scripts/rust/verify-replays.ts --per-mode=200 --unique-maps --alpha2s --workers=8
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
