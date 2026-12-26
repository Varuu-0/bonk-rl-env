# Provenance — Pinned Reference Hashes

Differential validation harnesses under `validation/native/` verify the physics engine against hash-pinned reference artifacts using tolerance `1e-9`.

## Pinned SHA-256 Hashes

| Artifact | Role | SHA-256 |
| :--- | :--- | :--- |
| `alpha2s.raw.js` | Reference Bonk.io client build used by differential oracles | `e549ed7b6840a908bc0e9c595321aa5e9dcfa787190bae9b60938e32dfa65c8e` |
| `Box2DModuleGJMod.js` | Modified Box2D physics backend used by the client | `0f7645c88f53b51b731819c2f8ee3d9af5040c3c741371f8b1ff82c2074f3a83` |
| `SafeTrig.js` | Safe-trigonometry shim used by the physics solver | `d1d09e414ba4c16bfb9ce8492f135bbc87b581c364a3b91019c4f93a18557b08` |

## Oracle Verification

`validation/native/raw-physics-oracle.cjs` and `validation/native/raw-football-oracle.cjs` check each artifact's SHA-256 at runtime and fail closed if any hash does not match. Override artifact paths via `BONK_RAW_REFERENCE_FILE`, `BOX2D_REFERENCE_FILE`, and `SAFETRIG_REFERENCE_FILE`.

See [src/vendor/PROVENANCE.md](../src/vendor/PROVENANCE.md) for the packaged Box2D backend (`src/vendor/box2d.ts`).
