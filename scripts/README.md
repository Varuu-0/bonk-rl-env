# Scripts & Commands

> `package.json` is the source of truth for supported project commands.

---

## Development & Testing

| Command | Description |
| :--- | :--- |
| `npm run typecheck` | Run TypeScript typecheck (`tsc --noEmit`) |
| `npm test` | Run all unit and integration suites (Vitest) |
| `npm run test:physics` | Focused physics and session suites |
| `npm run test:render` | Geometry, render math, snapshot, and sim-layer suites |
| `npm run format:check` | Check Prettier formatting |
| `npm run format:fix` | Auto-format repository files |

## Differential Validation

| Command | Description |
| :--- | :--- |
| `npm run test:native-modes` | Native mode differential vs pinned oracle |
| `npm run test:native-map-joints` | Native LPJ/LSJ map-joint differential |
| `npm run test:native-football` | Native Football (`f`) differential |
| `npm run test:native-unified` | Unified Classic world differential |

> [!IMPORTANT]
> Differential suites require pinned reference artifacts (see [PROVENANCE.md](../docs/PROVENANCE.md) and [validation/native/README.md](../validation/native/README.md)) and fail explicitly with `BLOCKED` if missing.

## Tools & Runners

| Command | Description |
| :--- | :--- |
| `npm run play:canvas` | Interactive Canvas 2D runner at `http://127.0.0.1:4174` |
| `npm run preview -- --map <map.json>` | Write static SVG preview frames |
| `npm run preview:live -- --map <map.json>` | Serve live SVG preview on `127.0.0.1` |
| `npm run drift:live` | Serve the live-drift comparison overlay (`src/tools/live-drift-server.ts`) |
| `npm run build:drift-userscript` | Bundle `Webscripts/bonk-live-drift-local.user.js` |
| `npm run fetch:top100 -- [options]` | Fetch, decode, and export top Bonk.io maps (`--help` for flags) |

## Script Inventory

| File | Purpose |
| :--- | :--- |
| `build-live-drift-local.ts` | Userscript bundler (`npm run build:drift-userscript`) |
| `fetch-bonk-top100.ts` | Bonk.io map scraper (`npm run fetch:top100`) |
| `format.ts` | Prettier wrapper used by `format:check` / `format:fix` |
| `generate-constants-manifest.ts` | Regenerates `reference/manifests/backend-constants.json` |
