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

Differential requirements and coverage limits are documented in [`validation/native/README.md`](../validation/native/README.md). Missing reference artifacts cause a visible failure; no differential check is silently skipped.

## Retained utilities

- `format.ts`: formatter wrapper used by package commands
- `generate-constants-manifest.ts`: generator for `manifests/backend-constants.json`
- `local-ci.ts` and `local-ci.sh`: repository CI orchestration; not part of the supported native-core command surface
- `check-webscript-ids.js`, `verify-*.js`: Webscript or map-exporter research checks
- `_update_tests.js`, `fix_test.py`, `write_tests.js`, `dsp-cli.py`: one-off/legacy helpers with no current package command; inspect before reuse

Do not delete or move retained tools solely because they are not imported by the native core. Some are referenced by historical research notes.
