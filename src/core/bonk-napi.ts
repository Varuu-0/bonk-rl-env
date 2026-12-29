import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import type { NativeDynamicArena, NativeSessionPlayer } from './native-session';

export const NAPI_OBS_DIM = 14;
export const NAPI_DISC_STRIDE = 15;
export const NAPI_BODY_STRIDE = 7;
export const NAPI_PROJECTILE_STRIDE = 10;
export const NAPI_FOOTBALL_DISC_STRIDE = 7;

export interface CompactFootballStepResult {
  ftu: number;
  fte: number;
  lscr: number;
  scoreRed: number;
  scoreBlue: number;
  ball: Float64Array;
  discs: Float64Array;
}

export interface RustFootballSessionConfig {
  players: Array<{ id: number; team: 2 | 3 }>;
  seed: number;
}

export interface CompactWorldStepResult {
  ftu: number | undefined;
  discs: Float64Array;
  bodies: Float64Array;
  projectiles: Float64Array;
  deathCount: number;
}

export interface RustClassicWorld {
  stepCompact(actions: Uint8Array): CompactWorldStepResult;
  disconnectPlayers(ids: Uint32Array): void;
  joinPlayer(id: number, team: number, balance?: number): void;
}

export interface RustFootballSession {
  reset(seed: number): void;
  stepCompact(actions: Uint8Array): CompactFootballStepResult;
  setPlayersLeft(ids: Uint32Array): void;
  joinPlayer(id: number, team: number): void;
}

export interface CompactStepResult {
  tick: number;
  ftu: number;
  fte: number;
  rc: number;
  roundComplete: boolean;
  matchComplete: boolean;
  roundWinnerTeam: number | null;
  discs: Float64Array;
  bodies: Float64Array;
  projectiles: Float64Array;
}

export interface RustSessionConfig {
  arena: NativeDynamicArena;
  players: NativeSessionPlayer[];
  seed: number;
  mode: 'b' | 'bs' | 'sp' | 'ar' | 'ard' | 'v';
  teamsEnabled: boolean;
  roundsToWin: number;
  countdownTicks: 5 | 60 | 90;
}

export interface RustSession {
  reset(seed?: number): void;
  stepCompact(actions: Uint8Array): CompactStepResult;
  disconnectPlayers(ids: Uint32Array): void;
  joinPlayer(id: number, team: number, spectator?: boolean, balance?: number): void;
  readonly tick: number;
  readonly ftu: number;
  readonly fte: number;
  readonly rc: number;
  readonly playerCount: number;
}

export interface BatchStepResult {
  obs: Float32Array;
  rewards: Float32Array;
  dones: Uint8Array;
  truncated: Uint8Array;
  alive: Uint8Array;
}

export interface RustVecEnv {
  loadMaps(mapsJson: string[]): number;
  reset(envIds?: Uint32Array, seeds?: Float64Array): void;
  step(actions: Uint8Array): BatchStepResult;
  readonly obsDim: number;
  readonly numEnvs: number;
  readonly maxPlayers: number;
}

interface BonkNapiAddon {
  RustSession: new (configJson: string) => RustSession;
  RustClassicWorld: new (initJson: string) => RustClassicWorld;
  RustFootballSession: (new (configJson: string) => RustFootballSession) & {
    fromState(stateJson: string): RustFootballSession;
  };
  RustVecEnv: new (
    numEnvs: number,
    maxPlayers: number,
    mode: string,
    teamsEnabled: boolean,
    roundsToWin: number,
    countdownTicks: number,
    autoReset: boolean,
    numThreads?: number,
  ) => RustVecEnv;
}

const DEFAULT_ADDON_PATH = path.resolve(__dirname, '../../rust/crates/bonk-napi/bonk_napi.node');

let cachedAddon: BonkNapiAddon | null = null;

export function loadBonkNapi(addonPath = DEFAULT_ADDON_PATH): BonkNapiAddon {
  if (addonPath === DEFAULT_ADDON_PATH && cachedAddon) {
    return cachedAddon;
  }
  if (!existsSync(addonPath)) {
    throw new Error(
      `bonk-napi native addon not found at ${addonPath}. Run: cargo build --release --manifest-path rust/Cargo.toml -p bonk-napi; Copy-Item rust/target/release/bonk_napi.dll rust/crates/bonk-napi/bonk_napi.node -Force`,
    );
  }
  const req = createRequire(__filename);
  const addon = req(addonPath) as BonkNapiAddon;
  if (addonPath === DEFAULT_ADDON_PATH) {
    cachedAddon = addon;
  }
  return addon;
}

export function createRustSession(config: RustSessionConfig): RustSession {
  const addon = loadBonkNapi();
  return new addon.RustSession(JSON.stringify(config));
}

export function createRustFootballSession(config: RustFootballSessionConfig): RustFootballSession {
  const addon = loadBonkNapi();
  return new addon.RustFootballSession(JSON.stringify(config));
}

export function createRustFootballSessionFromState(state: unknown): RustFootballSession {
  const addon = loadBonkNapi();
  return addon.RustFootballSession.fromState(JSON.stringify(state));
}

export function createRustClassicWorld(init: unknown): RustClassicWorld {
  const addon = loadBonkNapi();
  return new addon.RustClassicWorld(JSON.stringify(init));
}

export function createRustVecEnv(options: {
  numEnvs: number;
  maxPlayers: number;
  mode: 'b' | 'bs' | 'sp' | 'ar' | 'ard' | 'v';
  teamsEnabled?: boolean;
  roundsToWin?: number;
  countdownTicks?: 5 | 60 | 90;
  autoReset?: boolean;
  numThreads?: number;
}): RustVecEnv {
  const addon = loadBonkNapi();
  return new addon.RustVecEnv(
    options.numEnvs,
    options.maxPlayers,
    options.mode,
    options.teamsEnabled ?? false,
    options.roundsToWin ?? 3,
    options.countdownTicks ?? 90,
    options.autoReset ?? true,
    options.numThreads,
  );
}
