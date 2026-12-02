# Native Core Tests

The active Vitest suite covers native physics, map decoding/state/session contracts, deterministic behavior, rendering, preview argument handling, and public exports.

```powershell
npm test
npm run test:physics
npm run test:render
npm run typecheck
npm run format:check
```

Oracle-backed differential tests execute the retained harnesses against pinned reference artifacts; they are not part of the default unit-test command:

```powershell
npm run test:native-modes
npm run test:native-map-joints
```

If required oracle files are unavailable, these explicit commands fail with a dependency error. They must not be interpreted as passing or skipped parity checks. The harness scopes and artifact hashes are documented in `validation/native/README.md`.
