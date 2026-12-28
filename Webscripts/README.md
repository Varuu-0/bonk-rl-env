<div align="center">

# 🌐 Browser Userscripts (`Webscripts/`)

**In-browser map exporters, live-drift overlays, and inspection helpers kept separate from the headless simulation package.**

![Scope](https://img.shields.io/badge/runtime-browser%20userscripts-0969DA?style=for-the-badge)
![Bundler](https://img.shields.io/badge/bundle-npm%20run%20build%3Adrift--userscript-10b981?style=for-the-badge)

</div>

---

## Script Inventory

| File | Purpose |
| :--- | :--- |
| `mapexporter.js` / `mapexporter.d.ts` | Exports live Bonk.io maps into the JSON format consumed by [`maps/`](../maps/README.md) and `npm run play:canvas` |
| `capture-init.js` | Early-hook initialization helper supporting map exporter capture |
| `bonk-live-drift-local.user.js` | Generated bundle running the local `src/core/` engine inside the browser (`npm run build:drift-userscript`) |
| `bonk-live-drift.user.js` | Live drift telemetry userscript pairing with `npm run drift:live` (`src/tools/live-drift-server.ts`) |
| `bonk-live-tool.user.js` | In-game state inspector and debug overlay |
| `codeinjector.js`, `bonkbot.js`, `bonkhost.js` | Standalone browser-side injection and room-hosting utilities |

> [!NOTE]
> Nothing in `Webscripts/` is imported by `src/core/` or `rust/`. See [`scripts/README.md`](../scripts/README.md) for the supported CLI commands that bundle or pair with these scripts.
