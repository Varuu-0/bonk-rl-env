<div align="center">

# Bonk Native Core

**Native Bonk.io physics engine, map codec, live Canvas 2D runner, and verified rendering pipeline.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vitest](https://img.shields.io/badge/tests-284%20passing-2ea44f?style=flat-square&logo=vitest&logoColor=white)
![Tick Rate](https://img.shields.io/badge/physics-30%20TPS%20%7C%20Box2D-555555?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)

[Quick Start](#quick-start) · [Architecture](#architecture) · [Modes](#supported-modes) · [Repository Layout](#repository-layout) · [Docs](docs/README.md)

</div>

---

> [!NOTE]
> Private TypeScript source package consumed directly via `tsx` (not published to npm). Differential validation checks live in `validation/native/`.

## Quick Start

```bash
npm run typecheck    # TypeScript typecheck (tsc --noEmit)
npm test             # Run all 24 suites (284 tests)
npm run play:canvas  # Live Canvas 2D runner at http://127.0.0.1:4174
npm run preview -- --map maps/bonk_Simple_1v1_123.json --ticks 1
npm run fetch:top100 # Refresh maps/top100/ Top Rated Bonk 2 maps
```

## Supported Modes

| Mode | Code | Engine | Highlights |
| :--- | :---: | :--- | :--- |
| **Classic** | `b` | `NativeClassicWorld` | Heavy mass scaling, dynamic bodies, joints (`rv`, `d`, `p`, `lpj`, `lsj`) |
| **Grapple** | `sp` | `NativeClassicWorld` | Swing joints, range query, energy drain/recharge, break impulse |
| **Simple** | `bs` | `NativeClassicWorld` | Pure movement & bounce physics |
| **Arrows** | `ar` | `NativeClassicWorld` | Projectile draw/aim/fire cycle, arrow contacts & knockback |
| **Death Arrow** | `ard` | `NativeClassicWorld` | Lethal arrow variant |
| **VTOL** | `v` | `NativeClassicWorld` | Directional thrust, rotation, wing geometry & collisions |
| **Football** | `f` | `FootballPhysics` | Dedicated ball/goal physics & session adapter |

## Architecture

```mermaid
flowchart LR
    Codec["Map Codec\n(native-map-codec.ts)"] --> State["Map State\n(native-map-state.ts)"]
    State --> Classic["NativeClassicWorld\n(b / sp / bs / ar / ard / v)"]
    State --> Football["FootballPhysics\n(f)"]
    Classic --> Session["Sessions & Spawns\n(native-*-session.ts)"]
    Football --> Session
    Classic --> Render["Canvas 2D & SVG Render\n(src/render/)"]
    Session --> Tools["Live-Drift Tools\n(src/tools/)"]
```

- **Public facade:** `src/index.ts`
- **Physics backend:** Isolated GJ-modified Box2D (`src/vendor/box2d.ts`) + `SafeTrig` at fixed `TPS = 30`
- **Map formats:** Native Bonk database payloads are decoded for simulation; exporter JSON is converted separately for preview/rendering.

## Repository Layout

| Directory | Responsibility |
| :--- | :--- |
| `src/core/` | Physics engines, sessions, map codec/state, inputs, deterministic helpers |
| `src/render/` | Geometry, render math, snapshots, SVG preview, live Canvas 2D runner |
| `src/tools/` | Live-drift comparison server, overlay UI, userscript source |
| `src/shared/` | Shared timing (`TPS = 30`) and unit constants |
| `src/vendor/` | Vendored GJ-modified Box2D implementation and provenance |
| `tests/` | Unit (`tests/unit/`) and integration (`tests/integration/`) suites |
| `maps/` | Core fixtures and `maps/top100/` (Top Rated Bonk 2 maps) |
| `validation/native/` | Active differential comparators, oracles, and canonical receipts |
| `docs/` | Status, provenance, and client research notes |
| `scripts/` | Build, formatting, manifest generation, and map-fetching helpers |
| `Webscripts/` | Browser userscripts and map exporter tooling |
| `reference/` | Upstream Box2D ActionScript source, UI snapshots, and constants manifest |

## Further Reading

| Guide | Description |
| :--- | :--- |
| [Status & Architecture](docs/STATUS.md) | Verification matrix, active receipts, and module boundaries |
| [Documentation Index](docs/README.md) | Full index of project docs and client research |
| [Provenance](docs/PROVENANCE.md) | Hash-pinned artifact SHA-256 chain and oracle usage |
| [Source Guide](src/README.md) | Internal module reference |
| [Scripts Reference](scripts/README.md) | Complete npm command reference |
| [Differential Validation](validation/native/README.md) | Running native parity checks |
| [Map Fixtures](maps/README.md) | Fixture usage and `maps/top100/` details |
