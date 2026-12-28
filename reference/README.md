<div align="center">

# 🏛️ Historical & Constants Reference (`reference/`)

**Archived upstream Box2D ActionScript source, static client UI snapshots, and pinned physics constants manifest.**

![Status](https://img.shields.io/badge/role-read--only%20archive-64748b?style=for-the-badge)

</div>

---

## Contents

| Path | Description |
| :--- | :--- |
| [`bonk1-box2d/`](bonk1-box2d/README.md) | Original ActionScript 3 Box2D v2.1alpha project from Bonk 1 (Flash), including `b2ChazSafeTrig.as` |
| `webpages/` | Static Bonk.io HTML UI snapshots (`homepage`, `lobby`, `mapwindow`, `roomlist`) |
| `manifests/backend-constants.json` | Pinned physics constants manifest (regenerated via `npx tsx scripts/generate-constants-manifest.ts`) |

> [!NOTE]
> Nothing in `reference/` is imported or compiled at runtime. Active simulation runs on [`src/vendor/box2d.ts`](../src/vendor/box2d.ts) (TypeScript) and [`rust/crates/bonk-box2d`](../rust/README.md) (Rust).
