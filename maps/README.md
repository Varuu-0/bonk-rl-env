# Map Fixtures

This directory contains exported Bonk.io map JSON fixtures used for native map loading and renderer verification. These are fixtures, not runtime defaults for a removed environment layer.

## Included maps

| File | Purpose |
| --- | --- |
| `bonk_Simple_1v1_123.json` | Minimal single-platform map for preview smoke tests |
| `bonk_Gang_Grounds_2_0_37368.json` | Box/circle geometry fixture |
| `bonk_WDB__No_Mapshake__716916.json` | Capture-zone, joint, and polygon fixture |
| `bonk_WDB__no_nothing__1232248.json` | Larger WDB variant with additional bodies and joints |
| `bonk_WeiRd_DeAth_BalL__80622.json` | Dynamic platforms and cap zones |
| `training-platform.json` | Small local training fixture |

## Loading and rendering

Use `loadNativeMapFile` or `nativeMapGeometry` for the renderer path. Simulation uses the distinct native database payload decoder `decodeNativeMapDatabasePayload`; exporter JSON should not be assumed to be a simulation payload. See [the root README](../README.md) for the public source API example and [native validation](../validation/native/README.md) for current verification scope.

Map export tooling is maintained separately in [`Webscripts/mapexporter.js`](../Webscripts/mapexporter.js). Its browser workflow is documented in [`Webscripts/README.md`](../Webscripts/README.md).
