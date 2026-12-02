/**
 * Standalone native physics and map-rendering facade.
 *
 * This is the rebuild's public boundary. It intentionally exposes no RL,
 * reward, worker-pool, IPC, or environment-manager concepts.
 */
export * from './core/backend';
export * from './shared/units';
export * from './core/football-physics';
export * from './core/native-map-codec';
export * from './core/native-map-session';
export * from './core/native-map-state';
export * from './core/native-mode-session';
export * from './core/native-session';
export * from './core/native-world';
export * from './core/native-classic-world';
export * from './core/native-football-session';
export * from './core/native-spawns';
export * from './core/player-input';
export * from './core/prng';
export * from './core/safe-trig';
export * from './render/map-geometry';
export * from './render/native-map-render';
export * from './render/render-math';
export * from './render/render-sampler';
export * from './render/render-wiring';
export * from './render/sim-layer';
export * from './render/snapshot-ring';
export * from './render/svg-rasterizer';

