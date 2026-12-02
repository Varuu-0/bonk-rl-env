# Native Core Architecture

The active project contains one native physics implementation and its rendering path. `src/index.ts` exports the supported source API. Native maps are decoded/validated in `native-map-codec.ts`, normalized in `native-map-state.ts`, and simulated through the native world/session modules. Rendering consumes native map geometry and optional simulation snapshots; it does not depend on an environment or reward API.

## Retained validation

The active differential harnesses compare bounded isolated native physics and map-joint behavior with pinned original routines. Receipts pin source/artifact hashes but are evidence only for their declared scope. Environment/public-lifecycle receipts are retained as historical artifacts; their environment comparators are archived because that API has been removed. See `validation/native/README.md`.

## Explicitly excluded

The rebuilt source no longer contains the Gymnasium/RL environment, legacy physics backend, worker pools, IPC/ZeroMQ, Python integration, reward/training code, or environment server. These may be designed as a separate future layer without changing the core contract.
