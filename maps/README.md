<div align="center">

# 🗺️ Map Fixtures & `top100` Corpus (`maps/`)

**Exported Bonk.io map JSON fixtures and the Top Rated Bonk 2 physics corpus used for testing, rendering, and benchmarking.**

![Core Maps](https://img.shields.io/badge/core%20fixtures-6%20maps-0969DA?style=for-the-badge)
![Top100](https://img.shields.io/badge/top100%20corpus-89%20physics%20arenas-10b981?style=for-the-badge)
![By Mode](https://img.shields.io/badge/by--mode-1%2C431%20unique%20maps-8b5cf6?style=for-the-badge)
![Bonk 1](https://img.shields.io/badge/bonk1-100%20maps-f59e0b?style=for-the-badge)

<br />

[**Core Fixtures**](#core-fixtures) · [**`top100` Corpus Statistics**](#top100-corpus-physics-statistics) · [**Loading & Refreshing**](#loading--refreshing)

</div>

---

## Core Fixtures

| Path | Highlights | Primary Consumers |
| :--- | :--- | :--- |
| `bonk_Simple_1v1_123.json` | Single static platform + 2 spawns; baseline benchmark & mode parity map | Vitest, `parity_100k`, `verify-parity-massive.ts`, `play:canvas` |
| `bonk_WeiRd_DeAth_BalL__80622.json` | Dynamic bodies, joints, team spawns, and capture zones (`wdb_sp_teams`) | `parity_100k`, `verify-parity-massive.ts`, `stress_72m` |
| `bonk_Gang_Grounds_2_0_37368.json` | Compound box and circle geometry | Geometry & render suites |
| `bonk_WDB__No_Mapshake__716916.json` | Capture zones, joints, and concave/polygon fixtures | Physics & render suites |
| `bonk_WDB__no_nothing__1232248.json` | Multi-body, multi-joint WDB stress variant | Session & joint suites |
| `training-platform.json` | Minimal local testbed arena | Unit smoke checks |
| `top100/` | Top Rated Bonk 2 maps + `manifest.json` (e.g. `bonk_Grapple_1v1_Simple_96787.json`) | Corpus benchmarks, codec validation, `play:canvas` picker |
| `by-mode/` | **`1,431`** unique mode-authentic `SessionArena` maps extracted from 10K real replays + `manifest.json` (`b`: `241`, `bs`: `116`, `sp`: `300`, `ar`: `207`, `ard`: `104`, `v`: `463`; `1,431/1,431` validated in Rust) | Mode-specific RL training (`BonkVecEnv.load_maps`), mixed-map stress testing |
| `bonk1/` | **`100`** top-rated Bonk 1 maps (`--source b1-best`, `extractMap` format) + `manifest.json` | Bonk 1 map compatibility & rendering |

## `top100` Corpus Physics Statistics

Measured across the **89 active physics arenas** in the `top100` dataset (used to size arena capacities and guide Rust cache architecture):

| Metric | Average per Map | Maximum | Corpus Note |
| :--- | ---: | ---: | :--- |
| **Bodies** | `9.6` | `29` | Static, kinematic, and dynamic map bodies |
| **Total Authored Fixtures** | `52.6` | `157` | Includes decorative non-physics (`np`) shapes |
| **Active Physics Fixtures** | `28.7` | `97` | Non-`np` fixtures inserted into `DynamicTree` |
| — *Box / Polygon Fixtures* | `24.1` | `77` | Cached once in `World.shapes` via `shape_id` |
| — *Circle Fixtures* | `4.6` | `64` | Analytic circle shapes |
| **Decorative (`np`) Fixtures** | `23.9` | `141` | Filtered out once during map compilation |
| **Joints** | `2.7` | `38` | `57 / 89` maps use joints (max `bodies × joints = 1,102`) |
| **Shrinking-Shape Maps (`sk`)** | — | `8 / 89` | Remaining `81 / 89` maps keep immutable geometry all round |

## Loading & Refreshing

- **Preview & Live Canvas 2D:** Exporter JSON is converted by `convertMapForRunner` in [`src/render/canvas-runner.ts`](../src/render/canvas-runner.ts) (`npm run play:canvas`, `npm run preview`).
- **Raw Database Payloads:** Binary Bonk DB payloads decode directly via `decodeNativeMapDatabasePayload` in [`src/core/native-map-codec.ts`](../src/core/native-map-codec.ts).
- **Refresh `maps/top100/`:** Run `npm run fetch:top100` (backed by [`scripts/fetch-bonk-top100.ts`](../scripts/fetch-bonk-top100.ts)). Browser export userscript lives in [`Webscripts/mapexporter.js`](../Webscripts/mapexporter.js).
- **Refresh `maps/bonk1/`:** Run `npx tsx scripts/fetch-bonk-top100.ts --source b1-best --limit 100 --out maps/bonk1 --direct` (or `--proxies <file>`).
