# Documentation Index

This folder indexes the active documentation for `bonk-native-core`: the native Bonk physics engine, map codec, and map-rendering pipeline, plus the client research that the engine is verified against.

## Native-Core References

| Document | Purpose |
| --- | --- |
| [Project overview](../README.md) | Supported commands, source layout, and public API example |
| [Architecture boundary](../ARCHITECTURE_SEPARATION.md) | Native core responsibilities and removed product boundary |
| [Provenance chain](../PROVENANCE.md) | Pinned reference artifacts, SHA-256 hashes, and how the oracles use them |
| [RL_ENV Tracker](../RL_ENV_Tracker.md) | Current status dashboard and capability/verification matrix |
| [Native validation](../validation/native/README.md) | Active differential commands, artifact requirements, scope, and receipt status |
| [Map codec validation](../validation/native/map-codec-validation.md) | Decoder corpus and validation evidence |
| [Maps](../maps/README.md) | Exported map fixtures and usage notes |
| [Scripts](../scripts/README.md) | Supported package commands and retained utility classification |

## Client Research References

| Document | Purpose |
| --- | --- |
| [Deobfuscation findings](DEOBFUSCATION.md) | How the original client bundle was extracted and mapped |
| [Live state extraction](LIVE_STATE_EXTRACTION.md) | Findings on reading live match state from the running client |
| [Bonk automation](BONK_AUTOMATION.md) | Client automation notes and harness design |
| [Network input amplification](NETWORK_INPUT_AMPLIFICATION.md) | Analysis of client-side input handling and network behaviour |

The historical archive that previously lived under `docs/archive/` (former Python/RL environment docs, renderer notes, superseded plans, and audit trackers) was removed in the native-only rebuild. It remains available in git history (prior to the cleanup commit on `main`).
