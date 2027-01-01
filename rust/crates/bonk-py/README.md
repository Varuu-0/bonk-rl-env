<div align="center">

# `bonk-py`

**GIL-free PyO3 + Rayon + NumPy bindings for `bonk-core`.**

![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Rayon](https://img.shields.io/badge/Rayon-parallel-DEA584?style=for-the-badge&logo=rust&logoColor=black)
![Stubs](https://img.shields.io/badge/types-PEP%20561%20%7C%20__init__.pyi-2ea44f?style=for-the-badge)

<br />

[**Exports**](#exports) · [**Build & Test**](#build--test) · [**Embedding Guide**](../../../docs/EMBEDDING.md) · [**Rust Workspace**](../../README.md)

</div>

---

## Exports

| Symbol | Purpose |
| :--- | :--- |
| `BonkSession` | Single-match session (`b`, `bs`, `sp`, `ar`, `ard`, `v`) with `reset`, `step -> (state, events)`, `get_state`, `get_events`, `save_state`, `restore_state` |
| `FootballSession` | Single-match Football (`f`) session with `reset`, `step -> (state, events)`, `get_state`, `save_state`, `restore_state` |
| `BonkVecEnv` | Multi-threaded batched RL env with zero-copy `step_into`, `read_extras_into`, and in-Rust `step_random_into` |
| `FootballVecEnv` | Multi-threaded batched Football env with zero-copy `step_into` |
| `OBS_DIM` | `14` (`[x, y, xv, yv, angle, angular_velocity, radius, energy, heavy, alive, ds, da, vt, has_swing]`) |
| `EXTRAS_BODY_DIM` / `EXTRAS_CAP_DIM` | `7` (`[x, y, a, lv_x, lv_y, av, body_id]`) / `6` (`[ty, l, p, o, ot, f]`) |
| `EXTRAS_PROJ_DIM` / `EXTRAS_SWING_DIM` | `8` (`[x, y, xv, yv, a, fte, did, team]`) / `4` (`[has_swing, anchor_x, anchor_y, len]`, world-space anchor) |
| `FOOTBALL_OBS_DIM` / `FOOTBALL_BALL_DIM` | `6` (`[x, y, xv, yv, team, kick_ready]`) / `4` (`[x, y, xv, yv]`) |

> [!TIP]
> Both `BonkSession` and `BonkVecEnv.load_maps` auto-detect **raw authored Bonk map JSON** and **pre-normalized `SessionArena` JSON**. Installed PEP 561 type stubs (`TypedDict`s + action bitmask) live in [`python/bonk_py/__init__.pyi`](python/bonk_py/__init__.pyi).

## Build & Test

```powershell
.venv\Scripts\maturin develop --release --manifest-path rust/crates/bonk-py/Cargo.toml
.venv\Scripts\python.exe scripts/rust/test_bonk_py.py
```

See [**`docs/EMBEDDING.md`**](../../../docs/EMBEDDING.md) for action bitmasks, state/event schemas, and copy-paste loops.
