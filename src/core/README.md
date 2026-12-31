<div align="center">

# ⚙️ Simulation Core Modules (`src/core/`)

**Deterministic physics engines, map codec, session state machines, and Rust N-API bindings.**

![Modules](https://img.shields.io/badge/modules-16%20files-3178C6?style=for-the-badge)
![Oracle](https://img.shields.io/badge/alpha2s%20oracle-669%2C836%20checks%20%7C%200%20err-2ea44f?style=for-the-badge)

<br />

[**Physics Engines**](#1-physics-engines--backend) · [**Map Codec & State**](#2-map-codec--state) · [**Sessions & Spawns**](#3-sessions--spawns) · [**Determinism & Bindings**](#4-determinism--native-bindings) · [**Source Overview**](../README.md)

</div>

---

## 1. Physics Engines & Backend

| Module | Responsibility |
| :--- | :--- |
| `backend.ts` | Instantiates an isolated GJ-modified Box2DWeb 2.1alpha module (`src/vendor/box2d.ts`) with `SafeTrig` injected |
| `native-world.ts` | Builds and steps map bodies, fixtures, joints (`rv`, `d`, `p`, `lpj`, `lsj`, gear), force zones, and shrinking shapes |
| `native-classic-world.ts` | Composes player discs, projectiles, grapple swings, VTOL wings, capture zones, and death/hit rules on top of `native-world.ts` |
| `classic-physics.ts` | Isolated Classic/mode physics slice consumed by mode sessions and differential harnesses |
| `football-physics.ts` | Standalone zero-gravity Football (`f`) simulation (`730×500` pitch, `ppm = 11`, posts, ball, kick impulse, goal freeze) |

## 2. Map Codec & State

| Module | Responsibility |
| :--- | :--- |
| `native-map-codec.ts` | Decodes raw Bonk binary/LZ database payloads and validates map schema invariants |
| `native-map-state.ts` | Normalizes decoded map structures and performs deep deterministic state cloning |

## 3. Sessions & Spawns

| Module | Responsibility |
| :--- | :--- |
| `native-spawns.ts` | Priority-grouped FFA and team spawn dealing driven by deterministic PRNG |
| `native-map-session.ts` | Map-only stepping session (dynamic platforms, joints, shrinking shapes without player discs) |
| `native-session.ts` | Full Classic match lifecycle (`ftu` countdown, `fte` round end, `rc` round counter, scores, checkpoints) |
| `native-mode-session.ts` | Mode-parameterized session orchestration across `b`, `bs`, `sp`, `ar`, `ard`, `v` |
| `native-football-session.ts` | Football match adapter mapping kickoff countdown (`120`) and goal freeze (`90`) to the `NativeSession` contract |

## 4. Determinism & Native Bindings

| Module | Responsibility |
| :--- | :--- |
| `player-input.ts` | 6-bit player input encoding/decoding (`left`, `right`, `up`, `down`, `heavy`/`action`, `secondary`/`action2`) |
| `prng.ts` | Deterministic pseudo-random number generator matching client spawn & tie-break sequences |
| `safe-trig.ts` | Lookup-assisted / deterministic trigonometry matching `SafeTrig.js` bit-for-bit |
| `bonk-napi.ts` | Typed Node.js wrapper around `bonk_napi.node` (`createRustSession`, `createRustFootballSession`, `createRustClassicWorld`, `createRustVecEnv`) with raw map loading, typed JSON helpers (`stepRustSession`, `getRustSessionState`, `getRustSessionEvents`, `stepRustFootball`, `getRustFootballState`), and checkpoints |

> [!TIP]
> Shared tick timing (`TPS = 30`) lives in [`src/shared/units.ts`](../shared/units.ts); world-to-screen scaling lives in [`src/render/render-math.ts`](../render/render-math.ts); public exports are surfaced via [`src/index.ts`](../index.ts).
