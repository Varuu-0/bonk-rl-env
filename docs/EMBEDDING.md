<div align="center">

# Embedding Guide

**Hook `bonk-rl-env` into any Rust, Python, Node.js, or TypeScript project with 5 uniform APIs.**

![TPS](https://img.shields.io/badge/tick%20rate-30%20TPS-0969DA?style=for-the-badge)
![Modes](https://img.shields.io/badge/modes-all%207%20exact-2ea44f?style=for-the-badge)
![Unsafe](https://img.shields.io/badge/unsafe-0-4B5563?style=for-the-badge)

<br />

[**Hooks**](#hooks-matrix) · [**Inputs & Modes**](#inputs--modes) · [**Map Formats**](#map-formats) · [**Schemas**](#state--event-schemas) · [**Recipes**](#recipes) · [**Docs Index**](README.md)

</div>

---

No bundled RL frameworks, reward shaping, or IPC servers — just deterministic simulation, full read-only state, per-tick events, bit-exact checkpoints, and raw map loading.

## Hooks Matrix

| Hook | Rust (`bonk-core`) | Python (`bonk_py`) | Node.js / TS (`bonk-napi`) |
| :--- | :--- | :--- | :--- |
| **Reset + step** | `NativeSession::reset_in_place` / `step_with_events` | `BonkSession.reset(seed)` / `step(actions)` | `RustSession.reset(seed)` / `stepWithEventsJson(actions)` |
| **Checkpoints** | `save_checkpoint` / `restore_checkpoint` | `save_state()` / `restore_state(snapshot)` | `saveState()` / `restoreState(snapshotJson)` |
| **Per-tick events** | `SessionEvents` | `step()` 2nd item / `get_events()` | `stepWithEventsJson().eventsJson` / `getEventsJson()` |
| **Full state** | `SessionSnapshot` | `step()` 1st item / `get_state()` | `stepWithEventsJson().stateJson` / `getStateJson()` |
| **Raw map loader** | `api_json::parse_arena_or_raw_map_json` | `BonkSession(...)` / `BonkVecEnv.load_maps(...)` | `createRustSession({ map })` / `RustVecEnv.loadMaps(...)` |

> [!NOTE]
> Football (`f`) mirrors the same contract via `FootballSession` ([`bonk-py`](../rust/crates/bonk-py/README.md)), `RustFootballSession` ([`bonk-napi`](../rust/crates/bonk-napi/README.md)), and `api_json::football_state_*` (`bonk-core`).

## Inputs & Modes

<table>
  <tr>
    <td valign="top" width="55%">

**Action bitmask (`uint8` per player)**

| Bit | Value | Classic | Football |
| :-: | :-: | :--- | :--- |
| 0 | `1` | Left | Left |
| 1 | `2` | Right | Right |
| 2 | `4` | Up | Up |
| 3 | `8` | Down | Down |
| 4 | `16` | Heavy (`action`) | Kick (`action`) |
| 5 | `32` | Grapple / Fire (`action2`) | — |

  </td>
  <td valign="top" width="45%">

**Game mode codes**

| Code | Mode |
| :-: | :--- |
| `b` | Classic |
| `bs` | Simple |
| `sp` | Grapple |
| `ar` | Arrows |
| `ard` | Death Arrows |
| `v` | VTOL |
| `f` | Football |

  </td>
  </tr>
</table>

Fixed timestep: **`30 TPS`** (`1/30 s` per tick).

## Map Formats

`parse_arena_or_raw_map_json` auto-detects both schemas without manual conversion:

| Format | Detection | Notes |
| :--- | :--- | :--- |
| **Pre-normalized `SessionArena`** | Top-level `ppm` + `settings.respawn` | Used as-is (world units) |
| **Raw authored Bonk map** | Everything else (`s`, `spawns`, `physics.ppm`) | Applies `(365, 250)` px origin offset, `ppm` scaling, and `SafeTrig` rounding in Rust |

## State & Event Schemas

<details>
<summary><b>Classic <code>state</code> JSON (<code>get_state()</code> / <code>getStateJson()</code>)</b></summary>

| Field | Type | Description |
| :--- | :--- | :--- |
| `tick`, `roundTick` | `number` | Global and per-round tick counters |
| `seed` | `number` | Active PRNG seed |
| `ftu`, `fte` | `number` | Countdown remaining (`ftu`) and round-end freeze (`fte`, `-1` when active) |
| `rl`, `rc`, `lscr` | `number` | Round limit, round counter, last scorer |
| `phase` | `string` | `"countdown"`, `"active"`, or `"round-result"` |
| `matchComplete` | `boolean` | True once `roundsToWin` is reached |
| `winner`, `draw` | `number \| null`, `boolean` | Round / match outcome |
| `scores`, `players` | arrays | Per-slot scores and `{ id, team, spectator, balance }` |
| `discs` | array | Sparse by id: `id`, `x`, `y`, `xv`, `yv`, `angle`, `angularVelocity`, `radius`, `energy`, `heavy`, `alive`, `lhid`, `lht`, `sx`, `sy`, `sxv`, `syv`, `ni`, `ds`, `da`, `vt`, `swing` (`swing.p` is **body-local** to `swing.b`: `world = body.p + rot(body.a, swing.p)`) |
| `bodies` | array | Active map bodies: `id`, `p: [x, y]`, `a`, `lv: [vx, vy]`, `av` |
| `projectiles` | array | Sparse arrow slots: `x`, `y`, `xv`, `yv`, `a`, `av`, `fte`, `did`, `team` |
| `capZones` | array | Capture zones: `i`, `ty`, `l`, `p`, `o`, `ot`, `f` |
| `shrinkShapes` | array | Per-shape shrink extents: `[shapeIndex, extent]` pairs |
| `aliveJoints` | `number[]` | Indices of intact (non-broken) joints |
| `discDeaths` | array | Presentation death records |
| `roundResult`, `lastRoundResult` | object \| `null` | `{ winner, draw, score }` |

</details>

<details>
<summary><b>Classic <code>events</code> JSON (<code>get_events()</code> / <code>getEventsJson()</code>)</b></summary>

| Field | Type | Description |
| :--- | :--- | :--- |
| `deaths` | array | `{ i, x, y, xv, yv, f, m }` — `m`: `1` lethal/arrow, `3` capture, `4` out of world |
| `respawns` | `number[]` | Player IDs respawned this tick |
| `roundResult` | object \| `null` | Set on the tick a round ends |
| `lastRoundResult` | object \| `null` | Most recent non-draw round result |
| `newRound` | `boolean` | True on the tick a new round starts |
| `capZoneContacts` | array | `{ zone, fixtureId, disc }` |
| `capZoneTeamGoals` | array | `{ zone, team }` |

</details>

<details>
<summary><b>Football <code>state</code> &amp; <code>events</code> JSON</b></summary>

| Payload | Fields |
| :--- | :--- |
| **`state`** | `scores` (`[2]` Red, `[3]` Blue), `ball` (`x`, `y`, `xv`, `yv`), `discs` (`x`, `y`, `xv`, `yv`, `team`, `kickReady`), `players`, `ftu`, `fte`, `lscr`, `rc`, `seed`, `sts` |
| **`events`** | `goal` (`boolean`), `scorerTeam` (`2 \| 3 \| null`), `scoreRed`, `scoreBlue`, `sounds` |

</details>

## Recipes

### Python — Frame-by-frame test & rewind

```python
import bonk_py

session = bonk_py.BonkSession(raw_map_json, num_players=2, mode="b", seed=42, countdown_ticks=5)
state = session.reset(42)

for _ in range(10):
    state, events = session.step([2, 1])        # p0 right, p1 left

snap = session.save_state()                     # JSON checkpoint
state_a, events_a = session.step([2 | 4, 1 | 16])

session.restore_state(snap)                     # bit-exact rewind
state_b, events_b = session.step([2 | 4, 1 | 16])

assert state_a == state_b and events_a == events_b
```

### Python — Zero-copy RL loop (`BonkVecEnv`)

```python
import bonk_py
import numpy as np

env = bonk_py.BonkVecEnv(num_envs=256, max_players=2, mode="b", auto_reset=True, num_threads=8)
env.load_maps([raw_map_json])
obs, alive = env.reset()

actions = np.zeros((256, 2), dtype=np.uint8)
obs_buf = np.empty((256, 2, bonk_py.OBS_DIM), dtype=np.float32)
rew_buf = np.empty((256, 2), dtype=np.float32)
done_buf = np.empty((256,), dtype=np.bool_)
alive_buf = np.empty((256, 2), dtype=np.bool_)

env.step_into(actions, obs_buf, rew_buf, done_buf, alive_buf)
```

> [!TIP]
> `OBS_DIM = 14` (`f32`): `[x, y, xv, yv, angle, angular_velocity, radius, energy, heavy, alive, ds, da, vt, has_swing]`

### Node.js / TypeScript (`bonk-napi`)

```ts
import { createRustSession, stepRustSession } from './src/core/bonk-napi';

const session = createRustSession({
  map: rawMapObject, // or pre-normalized `arena`
  players: [
    { id: 0, team: 1, spectator: false, balance: 0 },
    { id: 1, team: 1, spectator: false, balance: 0 },
  ],
  seed: 42,
  mode: 'b',
  teamsEnabled: false,
  roundsToWin: 3,
  countdownTicks: 5,
});

const snap = session.saveState();
const { state, events } = stepRustSession(session, new Uint8Array([2, 1]));
session.restoreState(snap);

// Zero-JSON hot path:
const compact = session.stepCompact(new Uint8Array([2, 1]));
```

> [!NOTE]
> `src/core/bonk-napi.ts` is intentionally imported separately from `src/index.ts` so pure-TS/browser consumers don't pull in `node:fs` or `node:module`.

For pure TypeScript without the Rust addon, use `createNativeMapModeSession`, `saveNativeSessionCheckpoint`, and `restoreNativeSessionCheckpoint` from [`src/index.ts`](../src/index.ts).
