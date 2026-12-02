# Native Physics and Rendering Core

This private TypeScript package contains the native physics engine, native map codec/session modules, and map-rendering pipeline. Its source entrypoint is `src/index.ts`, consumed by this repository's Node.js tooling through `tsx`. It is not currently published as a built npm package.

The former RL environment, rewards, workers, IPC, Python bridge, and training utilities are intentionally excluded. See the root README for supported commands and `validation/native/README.md` for the scope of the retained differential evidence.
