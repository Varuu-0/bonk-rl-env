# Webscripts

Browser userscripts and map-export tooling kept separate from the native TypeScript runtime package.

## Files

| File | Purpose |
| :--- | :--- |
| `mapexporter.js` / `mapexporter.d.ts` | Exports Bonk.io map JSON used by fixtures in [`../maps/`](../maps/) |
| `capture-init.js` | Support script for map exporter capture |
| `bonk-live-drift-local.user.js` | Bundled local-engine drift userscript (`npm run build:drift-userscript`) |
| `bonk-live-drift.user.js` | Live drift observation userscript |
| `bonk-live-tool.user.js` | Live inspection/overlay userscript |
| `codeinjector.js`, `bonkbot.js`, `bonkhost.js` | Browser-side helpers and userscripts |

See [`../scripts/README.md`](../scripts/README.md) for the supported npm command surface.
