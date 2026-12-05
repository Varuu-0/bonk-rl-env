# Bonk Native Core

A private TypeScript source package for the native Bonk physics engine, map codec, and verified map-rendering path. It is consumed by this repository's development tools via `tsx`, not published as a built npm package.

## Start Here

- [Supported commands](scripts/README.md)
- [Source API and architecture](src/README.md)
- [Active differential evidence](validation/native/README.md)
- [Map fixtures](maps/README.md)
- [Documentation index](docs/README.md)

## Directory Map

| Path | Responsibility |
| --- | --- |
| `src/core/` | Native physics, sessions, map codec/state, inputs, deterministic helpers |
| `src/render/` | Map geometry, render math, snapshots, SVG output, preview tools |
| `src/tools/` | Live-drift comparison server, overlay UI, and the bundled in-browser local-engine userscript source |
| `src/shared/` | Shared timing and unit constants |
| `src/vendor/` | Vendored Box2D implementation and provenance |
| `tests/unit/` | Isolated native physics, codec, API, and deterministic contracts |
| `tests/integration/` | Map geometry, rendering, snapshots, and simulation-layer contracts |
| `maps/` | Exported map fixtures |
| `validation/native/` | Active native-only comparators and retained evidence |
| `validation/archive/native-history/` | Superseded experiments and removed environment-bound harnesses |
| `docs/` | Current navigation plus preserved historical research |
| `scripts/` | Supported command helpers and retained one-off utilities |
| `Webscripts/` | Browser userscripts and map exporter tooling; separate from the native runtime |
| `reference/` | Retained upstream physics reference source |

The public source facade is `src/index.ts`. Native database payloads are decoded for simulation, while exporter JSON is loaded separately for rendering; these formats are intentionally not guessed or conflated.

The unified native world (`src/core/native-classic-world.ts`) simulates every Classic room mode — `b` (Classic), `sp` (Grapple), `bs` (Simple), `ar` (Arrow), `ard` (Death Arrow), and `v` (VTOL) — on both static and dynamic maps, alongside the separate Football (`f`) mode.
