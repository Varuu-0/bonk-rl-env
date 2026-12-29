<div align="center">

# 🦀 Rust Port Workspace

**A zero-`unsafe`, bit-exact `f64` Rust port of the Bonk.io physics engine with GIL-free Python and Node.js bindings.**

![Rust](https://img.shields.io/badge/Rust-f64%20IEEE--754-DEA584?style=for-the-badge&logo=rust&logoColor=black)
![Live Parity](https://img.shields.io/badge/live%20lockstep-8M%20steps%20%7C%200--bit-2ea44f?style=for-the-badge)
![Stress](https://img.shields.io/badge/stress%20verified-80M%20steps-10b981?style=for-the-badge)
![Unsafe](https://img.shields.io/badge/unsafe-0-0969DA?style=for-the-badge)
![Warnings](https://img.shields.io/badge/warnings-0-2ea44f?style=for-the-badge)

<br />

<table>
  <tr>
    <td align="center" width="155">
      <h3><code>8,000,000</code></h3>
      <sub>live TS↔RS 0-bit checks</sub>
    </td>
    <td align="center" width="155">
      <h3><code>72,000,000</code></h3>
      <sub>multi-seed stress steps</sub>
    </td>
    <td align="center" width="155">
      <h3><code>0.76s</code></h3>
      <sub>100k steps on 1 thread</sub>
    </td>
    <td align="center" width="155">
      <h3><code>305/305</code></h3>
      <sub>unique-map real replays</sub>
    </td>
    <td align="center" width="155">
      <h3><code>1.49M</code></h3>
      <sub>peak SPS (8T, 512 envs)</sub>
    </td>
  </tr>
</table>

<br />

[**Architecture**](#architecture) · [**Crates**](#workspace-layout) · [**Benchmarks**](#benchmarks) · [**80M Verification**](#80-million-step-verification) · [**Usage**](#usage) · [**Commands**](#commands) · [**Box2DWeb Quirks**](#box2dweb-21alpha-quirks-preserved)

</div>

---

> [!NOTE]
> Pure IEEE-754 `f64` arithmetic with **no FMA / `mul_add`**, **zero `unsafe`**, **zero compiler warnings**, and **0-bit drift** against the TypeScript reference engine across all 7 game modes (`b`, `bs`, `sp`, `ar`, `ard`, `v`, `f`).

## Architecture

<p align="center">
  <img src="../docs/assets/rust-crate-graph.svg" alt="Rust Workspace Crate Dependency Graph" width="820" />
</p>

## Workspace Layout

| Crate | Dependencies | Purpose |
| :--- | :--- | :--- |
| `crates/bonk-box2d` | *None (std only)* | 1:1 `f64` arena-indexed port of `src/vendor/box2d.ts` (GJ-modified Box2DWeb 2.1alpha) with reusable `World.shapes` table |
| `crates/bonk-core` | `bonk-box2d` *(+ optional `serde_json` via `json`)* | 1:1 port of `src/core/` (`safe_trig`, `prng`, `map_state`, `spawns`, `classic_world`, `football`, `session`, optional `arena_json`) |
| `crates/bonk-py` | `bonk-core[json]`, `pyo3`, `numpy`, `rayon`, `mimalloc` | GIL-free vectorized Python RL environments (`BonkVecEnv` & `FootballVecEnv`, `step` / zero-copy `step_into`) |
| `crates/bonk-napi` | `bonk-core[json]`, `napi`, `rayon`, `mimalloc` | Node.js / TypeScript addon exposing `RustSession`, `RustFootballSession`, and `RustVecEnv` |

## Benchmarks

### 1. Rust vs TypeScript SPS (1 Thread, Apples-to-Apples)

Measured live in Node.js with identical seeded `1..24` tick random press+hold inputs after 200-step warmup (`Rust` runs via `bonk_napi`, so its numbers already include JS↔Rust boundary overhead):

<p align="center">
  <img src="../docs/assets/perf-rust-vs-ts.svg" alt="Single-Thread Rust vs TypeScript SPS Comparison" width="820" />
</p>

| Scenario | Mode | TypeScript (1T) | Rust `bonk_napi` (1T) | Speedup (1T vs 1T) |
| :--- | :---: | ---: | ---: | :---: |
| **`wdb_sp_teams`** *(dynamic map + joints)* | `sp` | `2,953 SPS` | **`101,605 SPS`** | **`34.4×`** |
| `simple_v` *(VTOL wings)* | `v` | `8,269 SPS` | **`150,187 SPS`** | **`18.2×`** |
| `simple_ard` *(death arrows)* | `ard` | `7,259 SPS` | **`128,398 SPS`** | **`17.7×`** |
| `simple_ar` *(arrows)* | `ar` | `8,049 SPS` | **`128,845 SPS`** | **`16.0×`** |
| `grapple_sp` *(grapple map)* | `sp` | `14,338 SPS` | **`218,380 SPS`** | **`15.2×`** |
| `simple_b` *(classic)* | `b` | `15,738 SPS` | **`229,652 SPS`** | **`14.6×`** |
| `simple_bs` *(simple)* | `bs` | `17,027 SPS` | **`236,325 SPS`** | **`13.9×`** |
| `football_f` *(football)* | `f` | `17,262 SPS` | **`228,647 SPS`** | **`13.2×`** |

<sub>At <strong>8 threads</strong> via <code>bonk_py</code> zero-copy <code>step_into</code>, Rust reaches <strong>1,485,481 SPS</strong> on <code>simple_static</code> (~<strong>94×</strong> single-thread TS <code>simple_b</code>) and <strong>1,200,703 SPS</strong> on <code>mixed_dynamic</code>.</sub>

### 2. Single-Thread Architectural Optimization (`parity_100k` — 100,000 Steps)

<p align="center">
  <img src="../docs/assets/perf-single-thread.svg" alt="Single-Thread Optimization Progression" width="820" />
</p>

| Pass | Runtime | Throughput | Speedup | Architectural Change | Parity |
| :--- | ---: | ---: | :---: | :--- | :---: |
| **Baseline** | `1.56s` | `64.1k SPS` | `1.00×` | Initial arena-indexed `f64` Rust port | `0-bit` |
| **#1 Shape Index Table** | `0.99s` | `101.0k SPS` | `1.58×` | Replaced owned `Fixture.shape` with `shape_id: u32` into `World.shapes` (eliminates ~192–616 polygon `Vec` alloc/free calls per tick on `top100` maps) | `0-bit` |
| **#2 + #3 Map Cache** | `0.55s` | `181.8k SPS` | `2.84×` | Precomputed `body_type`, `fixed_rotation` (removes `O(bodies × joints)` scan), filter masks, exact LIFO mass sums, and static `AABB`s once per map | `0-bit` |
| **#4 Static BP Skip** | `0.52s` | `192.3k SPS` | `3.00×` | Skipped `move_buffer` broad-phase queries for trailing static map fixtures (when no projectiles are in flight) and reused `World.toi_queue` | `0-bit` |
| **#5 Tree Pruning** | `0.49s` | `204.1k SPS` | `3.18×` | Tracked `body_id` & `all_static` on `DynamicTree` nodes to prune same-body and static-vs-static subtrees in `update_pairs` (`wdb` `2×`, `simple_v` `1.9×`, `heavy_97fx` `+44%`) | `0-bit` |
| **#6 Zero-Copy TOI** | `0.42s` | `238.1k SPS` | `3.71×` | Added borrowed `ShapeProxy<'a>` in `distance` & `toi` so `solve_toi` reads `&Shape` directly with zero vertex copies *(pre-replay-parity baseline; persistent `World` was later reverted after real replays exposed contact-order drift)* | `0-bit` |
| **#7 Football Cache & In-Place** | `—` | `football_f` `2.0–3.5×` | `bench` | Cached static pitch walls/posts, AABBs, and ball/player mass data; reused scratch buffers; added zero-copy `FootballPhysics::step_in_place` | `0-bit` |
| **#8 Entity Cache, Tree & Culling** | **`0.76s`** | **`heavy_97fx` `2.74×`** | **`305/305`** | Replaced non-exact persistent `World` with 0-bit exact optimizations: cached entity shapes + LIFO masses, cached `TreeNode` `cx`/`cy` centers & direct node init, dominant-body L1 pre-filter in `update_pairs`, `local_bounds` AABBs for `a == 0.0`, `synchronize_aabb` fast path, and **velocity-aware swept-AABB fixture culling** (`heavy_97fx`: `43.8k → 120.1k SPS` 1T, `223.0k → 573.6k SPS` 8T, `74.1%` culled with `avg_kept = 0.10`) | **`3-way 0-bit`** |

### 3. Multi-Thread Rayon Scaling (`bonk_py`, Zero-Copy `step_into`)

<p align="center">
  <img src="../docs/assets/perf-multithread-scaling.svg" alt="bonk_py 8-Thread Rayon Scaling" width="820" />
</p>

| Setup | `8 envs/t` | `16 envs/t` | `32 envs/t` | `64 envs/t` | Peak 1T Reference |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `simple_static` (**8T**) | `465,822 SPS` | `801,731 SPS` | **`1,331,727 SPS`** | **`1,485,481 SPS`** | `416,638 SPS` |
| `mixed_dynamic` (**8T**) | `636,401 SPS` | `654,896 SPS` | **`1,200,703 SPS`** | **`1,195,463 SPS`** | `310,782 SPS` |
| `simple_static` (**4T**) | `480,510 SPS` | `478,229 SPS` | **`630,093 SPS`** | `618,809 SPS` | — |
| `mixed_dynamic` (**4T**) | `385,177 SPS` | `236,399 SPS` | `279,712 SPS` | **`481,904 SPS`** | — |

> [!TIP]
> **Thread saturation rule:** on 4–8 threads, **32–64 environments per thread** (`256–512` envs at `8T`) amortizes Rayon barrier wakeup and reaches full throughput. On `1T` (no thread sync), throughput saturates at **8–16 envs**.

### 4. Pure-Rust Console TUI Benchmark (`bench.rs`, Random 1–24t Hold)

Run with **zero setup and no flags** (`cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release`). It opens an interactive setup menu (`Thread tiers`, `Movement mode`, `Steps`, `Passes`), synchronizes workers behind a start/end `Barrier` so only the step loop is timed, supports `--json=<path>`, and prints a `MAP` column showing each embedded arena and shape count.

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

<sub>To auto-regenerate the chart and table above locally, run `bench.rs` with `--json=docs/assets/bench-latest.json` and then `node scripts/rust/update-bench-docs.mjs docs/assets/bench-latest.json`. On GitHub, trigger the manual `Update Benchmark Docs` workflow in Actions.</sub>

## 80-Million-Step Verification

<p align="center">
  <img src="../docs/assets/perf-80m-modes.svg" alt="80-Million-Step Verification and Per-Mode Throughput" width="820" />
</p>

Every scenario was verified with realistic random **key-press + hold combos** (`1..24` tick chords covering directional movement, jump, heavy, grapple attach/release, arrow draw/aim/fire, VTOL thrust, and football kick/brake):

| Scenario | Mode | Live TS↔RS 0-Bit (`32` workers) | Multi-Seed Stress (`stress_72m`) | Stress SPS (1 worker) | Stress FNV-1a Hash | `parity_100k` Hash |
| :--- | :---: | :---: | :---: | ---: | :--- | :--- |
| `simple_b` | `b` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `142,317 SPS` | `18ca4736b2b25540` | `9e621f321519ddc9` |
| `simple_bs` | `bs` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `143,119 SPS` | `a110a40eb9f41a15` | `640fff6decb10e96` |
| `grapple_sp` | `sp` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `133,323 SPS` | `36442c8252c84895` | `26c561163be0a1fe` |
| `simple_ar` | `ar` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `71,208 SPS` | `ccbdb9235f87367c` | `ba9caa232b30b3e4` |
| `simple_ard` | `ard` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `72,872 SPS` | `341b2198be7dd528` | `6eee687dc5f7a718` |
| `simple_v` | `v` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `91,880 SPS` | `20a6e67331c391c2` | `4b6f4ee91476282d` |
| `wdb_sp_teams` | `sp` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `74,420 SPS` | `e6b4699698140be4` | `e38bf701ebe338ba` |
| `football_f` | `f` | `1,000,000 / 1,000,000` (`4/4`) ✅ | `9,000,000` ✅ | `126,339 SPS` | `a6b0e4a6997ec455` | `42fa2a1b9d56d74b` |
| **Total** | **All** | **`8,000,000` (`0` bit mismatches)** | **`72,000,000` (`0` panics / `NaN`)** | **`569,663 SPS` (8T)** | — | **`100,000 / 100,000`** |

## Usage

### Python (`bonk_py` — Zero-Copy Batched RL)

```python
import bonk_py
import numpy as np

env = bonk_py.BonkVecEnv(num_envs=256, max_players=2, mode="b", auto_reset=True, num_threads=8)
env.load_maps([arena_json])
obs, alive = env.reset()

# Pre-allocate reusable buffers for zero-allocation stepping (~1.2M–1.5M SPS on 8T)
actions = np.zeros((256, 2), dtype=np.uint8)
obs_buf = np.empty((256, 2, env.obs_dim), dtype=np.float32)
rew_buf = np.empty((256, 2), dtype=np.float32)
done_buf = np.empty((256,), dtype=np.bool_)
alive_buf = np.empty((256, 2), dtype=np.bool_)

env.step_into(actions, obs_buf, rew_buf, done_buf, alive_buf)

# Football (`f`) — zero-copy batched stepping (171k SPS 1T / 552k SPS 8T)
fb = bonk_py.FootballVecEnv(num_envs=256, max_players=2, base_seed=0, num_threads=8)
obs_f, ball_f = fb.reset()
obs_f, ball_f, rew_f, done_f = fb.step(np.zeros((256, 2), dtype=np.uint8))
```

### Node.js / TypeScript (`bonk-napi` — Single Session, Football & Batched VecEnv)

```ts
import {
  createRustFootballSession,
  createRustSession,
  createRustVecEnv,
} from './src/core/bonk-napi';

// 1. Bit-exact Classic / Grapple / Arrows / VTOL session
const classic = createRustSession({
  arena,
  players,
  seed: 42,
  mode: 'b',
  teamsEnabled: false,
  roundsToWin: 3,
  countdownTicks: 90,
});
const frame = classic.stepCompact(new Uint8Array([0, 0])); // Float64Array discs, bodies, projectiles

// 2. Bit-exact Football session
const football = createRustFootballSession({
  players: [
    { id: 0, team: 2 },
    { id: 1, team: 3 },
  ],
  seed: 42,
});
const fStep = football.stepCompact(new Uint8Array([16, 1])); // Float64Array ball [x,y,xv,yv] & discs

// 3. Parallel Rayon vectorized RL environment
const vec = createRustVecEnv({ numEnvs: 256, maxPlayers: 2, mode: 'b', numThreads: 8 });
vec.loadMaps([JSON.stringify(arena)]);
vec.reset();
const batch = vec.step(new Uint8Array(256 * 2));
```

## Commands

```powershell
# 1. Zero-setup console TUI benchmark (opens interactive setup menu; includes MAP column & heavy_97fx)
cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release
# Optional flags (skip menu): -- --steps=N --passes=N --threads=1,4,8,16 --random-movement --json=docs/assets/bench-latest.json --no-color
# Auto-regenerate chart & table above from the JSON output:
node scripts/rust/update-bench-docs.mjs docs/assets/bench-latest.json

# 2. Type-check and run unit + pinned fixture parity suites (24/24)
cargo check --manifest-path rust/Cargo.toml --workspace --all-targets --release
cargo test --manifest-path rust/Cargo.toml -p bonk-box2d -p bonk-core --release

# 2. Rebuild and benchmark Python bindings (bonk_py)
.venv\Scripts\maturin develop --release --manifest-path rust/crates/bonk-py/Cargo.toml
.venv\Scripts\python.exe scripts/rust/test_bonk_py.py

# 3. Rebuild and verify Node.js bindings (bonk_napi)
cargo build --manifest-path rust/Cargo.toml -p bonk-napi --release
Copy-Item rust\target\release\bonk_napi.dll rust\crates\bonk-napi\bonk_napi.node -Force
npx tsx scripts/rust/test-bonk-napi.ts

# 4. Massive 8M live TS-vs-Rust 0-bit lockstep + 72M Rust stress verification
npx tsx scripts/rust/verify-parity-massive.ts --steps-per-test=1000000 --chunks=4
cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example stress_72m --release -- <path/to/parity_100k.json> 9000000
# 5. Real Bonk.io replay 3-way verification (alpha2s ↔ TS ↔ Rust, 0-bit exact)
npx tsx scripts/rust/verify-replays.ts --per-mode=50 --unique-maps --alpha2s --workers=8
```

### Real Human Replay Verification (3-Way `alpha2s` ↔ TS ↔ Rust)

- **305 / 305 playable unique-map replays (`100.0%`, `dupes=0`/mode)** across `ar` (`50/50`), `ard` (`50/50`), `b` (`50/50`), `bs` (`50/50`), `f` (`6/6`), `sp` (`49/49` + 1 empty-player skip `sp/469717`), and `v` (`50/50`) — `119,344` ticks, `0` mismatches, `0` crashes, `0` NaN/Inf.
- **96 / 96 earlier replay cache (`100.0%`)** including all 8 `adminInputs` (lobby disconnect/reconnect) replays — `38,087` ticks, `0` failures.

## Box2DWeb 2.1alpha Quirks Preserved

<details>
<summary><b>🔍 8 Subtle Box2DWeb / JavaScript Details Required for True 0-Bit Parity</b></summary>

1. **Broad-phase JS object comparison (`dynamic_tree.rs`):** Box2DWeb evaluates `proxy < queryProxy` on two object references (`"[object Object]" < "[object Object]"` → always `false`), so new pairs are always emitted as `(queryProxy, proxy)` and deduplicated only across consecutive runs without sorting.
2. **Symmetric `MoveProxy` fat-AABB expansion (`dynamic_tree.rs`):** Box2DWeb 2.1alpha expands both lower and upper bounds symmetrically by `extendX`/`extendY` rather than Box2D 2.3's directional expansion.
3. **`b2SeparationFunction` `FaceB` fallback typo (`toi.rs`):** Box2DWeb's `else if (cache.indexA[0] == cache.indexA[0])` tautology makes `FaceB` the unconditional `count == 2` fallback whenever `indexB[0] != indexB[1]`.
4. **2-point LCP block-solver fallback no-op (`contact.rs`):** Caught at the 8M-step scale on rotating arrows/VTOL wings grazing platform corners — when all 4 LCP branches fail (`!(bX >= 0 && bY >= 0)`), Box2DWeb breaks out without zeroing `vA`, `vB`, `wA`, `wB`, or `normalImpulse`.
5. **Local-space tangent normalization & `+ totalRadius` side clip offsets (`manifold.rs`):** `CollidePolygons` normalizes `localTangent` in local space before rotating by `xf1.R`, includes `+ totalRadius` on `sideOffset1`/`sideOffset2`, and preserves `ContactID` fields in `ClipSegmentToLine`.
6. **LIFO `body_list` fixture synchronization (`world.rs`):** Post-solve fixture synchronization walks `body_list` in intrusive LIFO creation order rather than vector index order, keeping `DynamicTree` rotation history identical.
7. **Prismatic upper limit `+ LINEAR_SLOP` & `linear_error` tracking (`joints.rs`):** Matches Box2DWeb's upper-limit sign (`C = translation - upper + linearSlop`) and updates `linearError` across all three limit states so position iterations terminate at the exact same count.
8. **Jump raycast filter & velocity gate (`classic_world.rs`):** Grounds jump checks strictly on `|lv.y| < 4.0`, `KIND_PHYS`, non-death fixtures, and `(mask_bits & 1) == 1`.
9. **GJ-modified `b2GearJoint` (`joints.rs`, `world.rs`, `classic_world.rs`):** Uses `ground = bodyB`, `body = bodyA`, and Box2DWeb's `GetJointAngleInverse` / `GetJointTranslationInverse`.
10. **Negative-area (CCW) polygons & non-positive body mass (`shapes.rs`, `body.rs`):** Unconditionally divides centroid sums by signed `area` and preserves `center_sum` in `set_mass_data_computed` when `mass_sum <= 0.0` (matching `b2Body.ResetMassData`).
11. **Transform parenthesization & tight-AABB contact gate (`shapes.rs`, `contact.rs`):** Evaluates `pos + (col1 * v.x + col2 * v.y)` verbatim (avoiding 1-ULP `DynamicTree::InsertLeaf` flips), uses `b2_clamp` (`a < low ? low : a > high ? high : a`) for negative `lpj` motor force, and skips `Contact::evaluate()` when tight fixture AABBs don't overlap.
12. **Shrinking shapes, ghost platforms, force zones & VTOL radius rounding (`classic_world.rs`, `world.rs`):** Triggers `sk` shrink on `output.ftu <= 0`, accepts signed 16-bit `f_c` with overflow-safe `category_bits`, drains force zones synchronously inside `collide_contacts` / `solve_toi`, refreshes `fixed_rotation` after breakable joints break, and computes VTOL `r_sq = (PI * r * r) / (PI * 1.0 * 1.0)`.

</details>
