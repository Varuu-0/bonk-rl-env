<div align="center">

# 📦 TypeScript Source Package (`src/`)

**Reference native physics engine, map codec, live Canvas 2D runner, SVG previewer, and live-drift tooling.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Entrypoint](https://img.shields.io/badge/entrypoint-src%2Findex.ts-0969DA?style=for-the-badge)
![Tick Rate](https://img.shields.io/badge/tick%20rate-30%20TPS-10b981?style=for-the-badge)

<br />

[**Subsystems**](#subsystems) · [**Architecture**](#architecture) · [**Core Modules**](core/README.md) · [**Root README**](../README.md)

</div>

---

> [!NOTE]
> `src/` is a private TypeScript source package executed directly via `tsx` (`src/index.ts` is the public facade). High-throughput Python and Node.js RL stepping lives in the companion [`rust/`](../rust/README.md) workspace, bridged back to Node via [`src/core/bonk-napi.ts`](core/bonk-napi.ts).

## Subsystems

| Directory | Key Files | Responsibility |
| :--- | :--- | :--- |
| [`src/core/`](core/README.md) | `native-classic-world.ts`, `football-physics.ts`, `native-map-codec.ts`, `native-session.ts`, `bonk-napi.ts` | Deterministic simulation core, all 7 modes (`b`, `bs`, `sp`, `ar`, `ard`, `v`, `f`), binary map decoder, PRNG, SafeTrig, and N-API bridge |
| `src/render/` | `canvas-runner.ts`, `native-map-render.ts`, `render-math.ts`, `preview.ts`, `snapshot-ring.ts` | Verified map geometry, world-to-screen transforms, snapshot ring buffer, static/live SVG previewers, and interactive 30 TPS Canvas 2D server |
| `src/tools/` | `live-drift-server.ts`, `live-drift-ui.ts`, `bonk-live-drift-local.ts` | Real-time browser drift overlay comparing live Bonk.io client state against the local simulation core |
| `src/shared/` | `units.ts` | Fixed simulation timing (`TPS = 30`) and shared unit constants |
| [`src/vendor/`](vendor/PROVENANCE.md) | `box2d.ts`, `PROVENANCE.md` | Isolated GJ-modified Box2DWeb 2.1alpha solver with `SafeTrig` injection |

## Architecture

<p align="center">
  <img src="../docs/assets/architecture-overview.svg" alt="Bonk Native Core System Architecture" width="860" />
</p>
