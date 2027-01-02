<div align="center">

# 📚 Documentation Index

**Architecture, provenance, differential verification, performance charts, and client research for `bonk-native-core`.**

![Docs](https://img.shields.io/badge/docs-architecture%20%26%20provenance-0969DA?style=for-the-badge)
![Parity](https://img.shields.io/badge/verified-9827%2F9828%20replays%20%2B%2080M%20steps-2ea44f?style=for-the-badge)

<br />

[**Core Guides**](#core-architecture--verification) · [**Subsystems**](#subsystem-references) · [**Client Research**](#client-research--network-notes) · [**Visual Assets**](#visual-assets-docsassets)

</div>

---

## Core Architecture & Verification

| Document | Focus |
| :--- | :--- |
| [**Root Project Overview**](../README.md) | Quick start, 8-mode verification matrix, system architecture, and benchmark charts |
| [**Embedding Guide**](EMBEDDING.md) | Action bitmask, map formats, state/event schemas, and copy-paste hooks for RL & frame-by-frame tests |
| [**Rust Port Workspace**](../rust/README.md) | 4-crate Rust engine (`bonk-box2d`, `bonk-core`, `bonk-py`, `bonk-napi`), speed tuning, and 80M parity receipts |
| [**Python Bindings (`bonk-py`)**](../rust/crates/bonk-py/README.md) | `BonkSession`, `FootballSession`, `BonkVecEnv`, `FootballVecEnv`, and `bonk_py.pyi` |
| [**Node.js Bindings (`bonk-napi`)**](../rust/crates/bonk-napi/README.md) | `RustSession`, `RustClassicWorld`, `RustFootballSession`, and `RustVecEnv` |
| [**Status & Architecture**](STATUS.md) | Module boundaries, verification matrix, and active receipts |
| [**Provenance Chain**](PROVENANCE.md) | Hash-pinned SHA-256 artifact chain and oracle usage rules |
| [**Native Oracle Validation**](../validation/native/README.md) | Differential comparators against pinned `alpha2s` (`121` scenarios, `669,836` checks, `max error = 0`) |
| [**Rust Parity Validation**](../validation/rust/README.md) | Pinned `to_bits()` traces, `parity_100k`, 32-worker `8M` live lockstep, and `72M` stress runner |
| [**Map Codec Validation**](../validation/native/map-codec-validation.md) | Binary map decoder corpus and validation evidence |

## Subsystem References

| Document | Focus |
| :--- | :--- |
| [**Source Package (`src/`)**](../src/README.md) | Subsystem map across `core/`, `render/`, `tools/`, `shared/`, and `vendor/` |
| [**Simulation Core (`src/core/`)**](../src/core/README.md) | File-by-file reference for all 16 core physics, session, and binding modules |
| [**Scripts & CLI (`scripts/`)**](../scripts/README.md) | All npm scripts plus `scripts/rust/` verification & exporter tools |
| [**Test Suites (`tests/`)**](../tests/README.md) | Vitest unit/integration suites (`285` tests), oracle checks, and Rust parity commands |
| [**Map Corpus (`maps/`)**](../maps/README.md) | Core fixtures, `top100/` physics stats, `by-mode/` (`1,431`), and `bonk1/` (`100`) |
| [**Browser Userscripts (`Webscripts/`)**](../Webscripts/README.md) | Map exporter and live-drift overlay userscripts |
| [**Historical Reference (`reference/`)**](../reference/README.md) | Archived Bonk 1 AS3 Box2D source, HTML snapshots, and constants manifest |

## Client Research & Network Notes

| Document | Focus |
| :--- | :--- |
| [**Deobfuscation Findings**](DEOBFUSCATION.md) | Original client bundle extraction and symbol mapping |
| [**Live State Extraction**](LIVE_STATE_EXTRACTION.md) | Reading live match state from the running client |
| [**Bonk Automation**](BONK_AUTOMATION.md) | Client automation notes and harness design |
| [**Network Input Amplification**](NETWORK_INPUT_AMPLIFICATION.md) | Client-side input handling and network behaviour |

## Visual Assets (`docs/assets/`)

| SVG Asset | Displayed In |
| :--- | :--- |
| `architecture-overview.svg` | [`README.md`](../README.md), [`src/README.md`](../src/README.md) |
| `rust-crate-graph.svg` | [`rust/README.md`](../rust/README.md) |
| `perf-single-thread.svg` | [`README.md`](../README.md), [`rust/README.md`](../rust/README.md) |
| `perf-rust-vs-ts.svg` | [`rust/README.md`](../rust/README.md) |
| `perf-multithread-scaling.svg` | [`README.md`](../README.md), [`rust/README.md`](../rust/README.md) |
| `perf-80m-modes.svg` | [`rust/README.md`](../rust/README.md) |
| `perf-bench-tui.svg` | [`README.md`](../README.md), [`rust/README.md`](../rust/README.md) |
| `perf-live-30hz.svg` | [`README.md`](../README.md), [`rust/README.md`](../rust/README.md) |
| `bench-latest.json` | Source data for `perf-bench-tui.svg` and the `rust/README.md` table |
| `verification-pipeline.svg` | [`validation/rust/README.md`](../validation/rust/README.md), [`validation/native/README.md`](../validation/native/README.md) |
