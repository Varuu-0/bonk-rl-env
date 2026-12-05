# Project Scripts

Scripts are grouped by purpose. `package.json` is the source of truth for supported project commands; the rest are retained research or one-off utilities and are not part of the native-core runtime surface.

## Supported package commands

- `npm test`: all active unit and integration tests
- `npm run test:physics`: focused physics/session suites
- `npm run test:render`: geometry, render math, snapshot, and simulation-render suites
- `npm run test:native-modes`: pinned native mode differential; requires local raw client, Box2D, and SafeTrig artifacts
- `npm run test:native-map-joints`: pinned LPJ/LSJ differential; requires the same artifacts
- `npm run typecheck`: TypeScript typecheck
- `npm run format:check`: check project formatting
- `npm run format:fix`: format project files
- `npm run preview -- --map <map.json>`: write static SVG preview frames
- `npm run preview:live -- --map <map.json>`: serve live SVG preview on `127.0.0.1`
- `npm run drift:live`: serve the live-drift comparison overlay (`src/tools/live-drift-server.ts`)
- `npm run build:drift-userscript`: bundle the in-browser local-engine drift userscript to `Webscripts/bonk-live-drift-local.user.js`

Differential requirements and coverage limits are documented in [`validation/native/README.md`](../validation/native/README.md). Missing reference artifacts cause a visible failure; no differential check is silently skipped.

## Retained utilities

- `build-live-drift-local.ts`: bundles the in-browser local-engine drift userscript (used by `npm run build:drift-userscript`)
- `format.ts`: formatter wrapper used by package commands
- `generate-constants-manifest.ts`: generator for `manifests/backend-constants.json`
- `check-webscript-ids.js`, `verify-*.js`: Webscript or map-exporter research checks

Do not delete or move retained tools solely because they are not imported by the native core. Some are referenced by historical research notes.
