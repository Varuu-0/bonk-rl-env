# Native Core Tests

Vitest unit and integration suites covering native physics, map decoding/state/session contracts, determinism, rendering, Canvas 2D runner, preview CLI, and public exports.

```powershell
npm test
npm run test:physics
npm run test:render
npm run typecheck
npm run format:check
```

## Differential Tests

Oracle-backed differential suites compare against pinned reference artifacts and are run explicitly:

```powershell
npm run test:native-modes
npm run test:native-map-joints
npm run test:native-football
npm run test:native-unified
```

If required reference artifacts are missing or hash-mismatched, these commands fail closed with `BLOCKED`. Artifact hashes are documented in [docs/PROVENANCE.md](../docs/PROVENANCE.md), and scopes/receipts in [validation/native/README.md](../validation/native/README.md).
