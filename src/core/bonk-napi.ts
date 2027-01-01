import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import type { NativeDynamicArena, NativeSessionPlayer } from './native-session';

export const NAPI_OBS_DIM = 14;
export const NAPI_DISC_STRIDE = 15;
export const NAPI_DISC_META_STRIDE = 7;
export const NAPI_SWING_STRIDE = 5;
export const NAPI_CAP_ZONE_STRIDE = 7;
export const NAPI_SHRINK_STRIDE = 2;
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

export interface RustJsonStepResult {
  stateJson: string;
  eventsJson: string;
}

export interface RustSwingState {
  b: number;
  p: [number, number];
  l: number;
}

export interface RustDiscState {
  id: number;
  x: number;
  y: number;
  xv: number;
  yv: number;
  angle: number;
  angularVelocity: number;
  radius: number;
  energy: number;
  heavy: boolean;
  alive: boolean;
  lhid: number;
  lht: number;
  sx: number;
  sy: number;
  sxv: number;
  syv: number;
  ni: boolean;
  ds: number;
  da: number;
  vt: number;
  swing: RustSwingState | null;
}

export interface RustBodyState {
  id: number;
  p: [number, number];
  a: number;
  lv: [number, number];
  av: number;
}

export interface RustProjectileState {
  x: number;
  y: number;
  xv: number;
  yv: number;
  a: number;
  av: number;
  fte: number;
  did: number;
  team: number;
}

export interface RustCapZoneState {
  i: number;
  ty: number;
  l: number;
  p: number;
  o: number;
  ot: number;
  f: number;
}

export interface RustDeathEvent {
  i: number;
  x: number;
  y: number;
  xv: number;
  yv: number;
  f: number;
  m: number;
}

export interface RustRoundResult {
  winner: number | null;
  draw: boolean;
  score: number | null;
}

export interface RustClassicState {
  tick: number;
  roundTick: number;
  seed: number;
  ftu: number;
  fte: number;
  rl: number;
  rc: number;
  lscr: number;
  winner: number | null;
  draw: boolean;
  scores: Array<number | null>;
  players: Array<{ id: number; team: number; spectator: boolean; balance: number } | null>;
  discs: Array<RustDiscState | null>;
  bodies: RustBodyState[];
  projectiles: Array<RustProjectileState | null>;
  capZones: RustCapZoneState[];
  shrinkShapes: Array<[number, number]>;
  aliveJoints: number[];
  discDeaths: RustDeathEvent[];
  phase: 'countdown' | 'active' | 'round-result';
  matchComplete: boolean;
  roundResult: RustRoundResult | null;
  lastRoundResult: RustRoundResult | null;
}

export interface RustClassicEvents {
  deaths: RustDeathEvent[];
  respawns: number[];
  roundResult: RustRoundResult | null;
  lastRoundResult: RustRoundResult | null;
  newRound: boolean;
  capZoneContacts: Array<{ zone: number; fixtureId: number; disc: number }>;
  capZoneTeamGoals: Array<{ zone: number; team: number }>;
}

export interface RustFootballSound {
  i: string;
  v: number | null;
  p: string | null;
  pl: number | null;
  f: number;
}

export interface RustFootballState {
  scores: number[];
  goalHeight: number;
  borderThickness: number;
  borderThicknessXInner: number;
  borderThicknessYInner: number;
  ppm: number;
  fte: number;
  ftu: number;
  lscr: number;
  ni: boolean;
  ball: { x: number; y: number; xv: number; yv: number };
  players: Array<{ id: number; team: number } | null>;
  seed: number;
  discs: Array<{ x: number; y: number; xv: number; yv: number; team: number; kickReady: boolean } | null>;
  sts: RustFootballSound[];
  rc: number | null;
}

export interface RustFootballEvents {
  goal: boolean;
  scorerTeam: number | null;
  scoreRed: number;
  scoreBlue: number;
  sounds: RustFootballSound[];
}

export function parseRustJsonStep<TState = unknown, TEvents = unknown>(
  step: RustJsonStepResult,
): { state: TState; events: TEvents } {
  return {
    state: JSON.parse(step.stateJson) as TState,
    events: JSON.parse(step.eventsJson) as TEvents,
  };
}

export function getRustSessionState(session: RustSession): RustClassicState {
  return JSON.parse(session.getStateJson()) as RustClassicState;
}

export function getRustSessionEvents(session: RustSession): RustClassicEvents {
  return JSON.parse(session.getEventsJson()) as RustClassicEvents;
}

export function stepRustSession(
  session: RustSession,
  actions: Uint8Array,
): { state: RustClassicState; events: RustClassicEvents } {
  return parseRustJsonStep<RustClassicState, RustClassicEvents>(session.stepWithEventsJson(actions));
}

export function getRustFootballState(session: RustFootballSession): RustFootballState {
  return JSON.parse(session.getStateJson()) as RustFootballState;
}

export function stepRustFootball(
  session: RustFootballSession,
  actions: Uint8Array,
): { state: RustFootballState; events: RustFootballEvents } {
  return parseRustJsonStep<RustFootballState, RustFootballEvents>(session.stepWithEventsJson(actions));
}

export interface RustFootballSession {
  reset(seed: number): void;
  stepCompact(actions: Uint8Array): CompactFootballStepResult;
  stepWithEventsJson(actions: Uint8Array): RustJsonStepResult;
  getStateJson(): string;
  saveState(): string;
  restoreState(stateJson: string): void;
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
  discMeta: Float64Array;
  swings: Float64Array;
  bodies: Float64Array;
  projectiles: Float64Array;
  capZones: Float64Array;
  shrinkShapes: Float64Array;
  aliveJoints: Uint32Array;
}

export type RustSessionConfig = {
  players: NativeSessionPlayer[];
  seed: number;
  mode: 'b' | 'bs' | 'sp' | 'ar' | 'ard' | 'v';
  teamsEnabled: boolean;
  roundsToWin: number;
  countdownTicks: 5 | 60 | 90;
} & (
  | { arena: NativeDynamicArena; map?: never }
  | { /** Raw authored Bonk map JSON object (normalized automatically in Rust). */ map: unknown; arena?: never }
);

export interface RustSession {
  reset(seed?: number): void;
  stepCompact(actions: Uint8Array): CompactStepResult;
  stepWithEventsJson(actions: Uint8Array): RustJsonStepResult;
  getStateJson(): string;
  getEventsJson(): string;
  saveState(): string;
  restoreState(snapshotJson: string): void;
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
