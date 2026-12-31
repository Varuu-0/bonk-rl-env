<div align="center">

# `bonk-napi`

**Node.js / TypeScript N-API + Rayon bindings for `bonk-core`.**

![Node](https://img.shields.io/badge/Node.js-N--API-339933?style=for-the-badge&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-wrapped-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Rayon](https://img.shields.io/badge/Rayon-parallel-DEA584?style=for-the-badge&logo=rust&logoColor=black)

<br />

[**Exports**](#exports) · [**Build & Test**](#build--test) · [**Embedding Guide**](../../../docs/EMBEDDING.md) · [**Rust Workspace**](../../README.md)

</div>

---

## Exports

Typed wrapper: [`src/core/bonk-napi.ts`](../../../src/core/bonk-napi.ts)

| Class | Hot Path | Full Hooks |
| :--- | :--- | :--- |
| `RustSession` | `stepCompact()` | `stepWithEventsJson()`, `getStateJson()`, `getEventsJson()`, `saveState()`, `restoreState()` |
| `RustFootballSession` | `stepCompact()` | `stepWithEventsJson()`, `getStateJson()`, `saveState()`, `restoreState()`, `fromState()` |
| `RustClassicWorld` | `stepCompact()` | Arbitrary mid-round snapshots (velocities, swings, projectiles, cap zones) |
| `RustVecEnv` | `step()` | Parallel Rayon batching; `loadMaps()` accepts raw Bonk maps or pre-normalized arenas |

> [!TIP]
> `createRustSession({ map })` enforces a discriminated union (`arena` XOR `map`). For parsed/typed objects without manual `JSON.parse`, use `stepRustSession`, `getRustSessionState`, `getRustSessionEvents`, `stepRustFootball`, and `getRustFootballState`. Compact `RustSession.stepCompact()` results also include typed strides for `ftu`, `discMeta` (`NAPI_DISC_META_STRIDE = 7`), `swings` (`NAPI_SWING_STRIDE = 5`), `capZones` (`NAPI_CAP_ZONE_STRIDE = 7`), `shrinkShapes` (`NAPI_SHRINK_STRIDE = 2`), and `aliveJoints`.

## Build & Test

```powershell
cargo build --manifest-path rust/Cargo.toml -p bonk-napi --release
Copy-Item rust\target\release\bonk_napi.dll rust\crates\bonk-napi\bonk_napi.node -Force
npx tsx scripts/rust/test-bonk-napi.ts
```

See [**`docs/EMBEDDING.md`**](../../../docs/EMBEDDING.md) for action bitmasks, state/event schemas, and copy-paste examples.
