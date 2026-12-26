# Map Fixtures

Exported Bonk.io map JSON files used for physics testing, preview rendering, and the live Canvas 2D runner.

## Included Maps

| Path | Purpose |
| :--- | :--- |
| `bonk_Simple_1v1_123.json` | Minimal single-platform map for smoke tests |
| `bonk_Gang_Grounds_2_0_37368.json` | Box/circle geometry fixture |
| `bonk_WDB__No_Mapshake__716916.json` | Capture-zone, joint, and polygon fixture |
| `bonk_WDB__no_nothing__1232248.json` | Larger WDB variant with additional bodies and joints |
| `bonk_WeiRd_DeAth_BalL__80622.json` | Dynamic platforms and cap zones |
| `training-platform.json` | Small local fixture |
| `top100/` | Top 100 Top Rated Bonk 2 maps + `manifest.json` (`npm run fetch:top100`) |

## Loading & Rendering

Exporter JSON is converted for the preview/Canvas 2D runner (`npm run play:canvas`, `src/render/canvas-runner.ts`, `src/render/native-map-render.ts`). Simulation from raw Bonk database payloads uses `decodeNativeMapDatabasePayload` in `src/core/native-map-codec.ts`.

Map export tooling lives in [`Webscripts/mapexporter.js`](../Webscripts/mapexporter.js).
