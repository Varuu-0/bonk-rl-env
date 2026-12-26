# Reference (`reference/`)

Upstream source code, UI snapshots, and constants manifest kept for understanding original Bonk.io physics behavior and verifying constants.

## Contents

| Directory | Description |
| :--- | :--- |
| `bonk1-box2d/` | Original ActionScript 3 Box2D physics source from Bonk 1 (Flash) |
| `webpages/` | Static Bonk.io HTML UI snapshots (`homepage`, `lobby`, `mapwindow`, `roomlist`) |
| `manifests/` | Pinned backend constants manifest (`backend-constants.json`, regenerated via `scripts/generate-constants-manifest.ts`) |

> [!NOTE]
> Nothing in `reference/` is imported or compiled at runtime. The engine runs on the vendored GJ-modified Box2D backend in `src/vendor/box2d.ts`.
