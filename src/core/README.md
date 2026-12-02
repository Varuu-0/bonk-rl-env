# Native Core Modules

| Module                       | Responsibility                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `classic-physics.ts`         | Isolated Classic/mode physics slice used by native sessions and differential harnesses |
| `football-physics.ts`        | Football-mode simulation                                                               |
| `native-world.ts`            | Native map bodies, fixtures, joints, and world stepping                                |
| `native-classic-world.ts`    | Composed discs/projectiles and native map world                                        |
| `native-map-codec.ts`        | Native binary/map decoding and JSON validation                                         |
| `native-map-state.ts`        | Native map state normalization and cloning                                             |
| `native-map-session.ts`      | Map-only simulation session                                                            |
| `native-session.ts`          | Native Classic session lifecycle and snapshots                                         |
| `native-mode-session.ts`     | Native mode session orchestration                                                      |
| `native-football-session.ts` | Football session lifecycle                                                             |
| `native-spawns.ts`           | Native spawn resolution                                                                |
| `player-input.ts`            | Input/action representation                                                            |
| `prng.ts`                    | Deterministic PRNG                                                                     |
| `safe-trig.ts`               | Native-compatible trigonometry support                                                 |
| `backend.ts`                 | Creates an isolated Box2D module instance with SafeTrig injected                       |

Tick units are in `src/shared/units.ts`; map/screen conversion and verified rendering scale are in `src/render/render-math.ts`. The public source facade is `src/index.ts`. There is no RL environment, reward API, worker pool, or dual-backend selection in this package.
