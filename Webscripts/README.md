# Webscripts

Browser userscripts in this directory are separate tools, not part of the native TypeScript runtime package.

## Files

- `mapexporter.js`: exports map data used by fixtures in [`../maps/`](../maps/)
- `codeinjector.js`, `bonkbot.js`, and `bonkhost.js`: browser-side helpers and userscripts
- `bonk-live-drift.user.js`, `rl-trace-capture.user.js`, `heavy-flip-probe.user.js`: live observation or research instrumentation
- `capture-init.js` and `mapexporter.d.ts`: exporter support and typing

Treat live capture scripts as environment-specific tooling. Their outputs should be reviewed before being promoted to fixtures or validation evidence. The active native-core command surface is documented in [`../scripts/README.md`](../scripts/README.md).
