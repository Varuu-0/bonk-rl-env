//! N-API + Rayon bindings exposing the bit-exact `bonk-core` engine to Node.js / TypeScript.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use std::collections::HashMap;
use std::sync::Arc;

use bonk_core::arena_json;
use bonk_core::classic_world::{ClassicMode, PhysicsDisc};
use bonk_core::football::{
    create_football_state, FootballInput, FootballPhysics, FootballPlayer, FootballState,
};
use bonk_core::session::{NativeSession, SessionArena, SessionOptions, SessionPlayer};
use bonk_core::spawns::NativeTeam;
use napi::bindgen_prelude::{Error, Float32Array, Float64Array, Result, Status, Uint32Array, Uint8Array};
use napi_derive::napi;
use rayon::prelude::*;
use serde_json::Value;

/// Per-player observation layout (`f32`) matching `bonk-py`:
/// `[x, y, xv, yv, angle, angular_velocity, radius, energy, heavy, alive, ds, da, vt, has_swing]`
pub const OBS_DIM: usize = 14;

/// Stride of each disc entry in `RustSession::stepCompact` (`Float64Array`):
/// `[id, x, y, xv, yv, angle, angular_velocity, radius, energy, heavy, alive, ds, da, vt, has_swing]`
pub const DISC_STRIDE: usize = 15;

/// Stride of each body entry in `RustSession::stepCompact` (`Float64Array`):
/// `[body_id, px, py, a, lvx, lvy, av]`
pub const BODY_STRIDE: usize = 7;

/// Stride of each projectile entry in `RustSession::stepCompact` (`Float64Array`):
/// `[slot, x, y, xv, yv, a, av, did, fte, team]`
pub const PROJECTILE_STRIDE: usize = 10;

fn parse_mode(code: &str) -> Result<ClassicMode> {
    ClassicMode::from_code(code).ok_or_else(|| {
        Error::new(
            Status::InvalidArg,
            format!("unsupported mode `{code}` (expected one of b, bs, sp, ar, ard, v)"),
        )
    })
}

fn parse_team(v: i64) -> Result<NativeTeam> {
    match v {
        0 => Ok(NativeTeam::Spectator),
        1 => Ok(NativeTeam::Ffa),
        2 => Ok(NativeTeam::Red),
        3 => Ok(NativeTeam::Blue),
        4 => Ok(NativeTeam::Green),
        5 => Ok(NativeTeam::Yellow),
        other => Err(Error::new(
            Status::InvalidArg,
            format!("unsupported team id `{other}`"),
        )),
    }
}

fn parse_session_options(config_json: &str) -> Result<SessionOptions> {
    let val: Value = serde_json::from_str(config_json)
        .map_err(|e| Error::new(Status::InvalidArg, format!("invalid config JSON: {e}")))?;
    let arena_val = val
        .get("arena")
        .ok_or_else(|| Error::new(Status::InvalidArg, "config missing `arena`"))?;
    let arena = arena_json::parse_session_arena_value(arena_val)
        .map_err(|e| Error::new(Status::InvalidArg, e))?;

    let players_val = val
        .get("players")
        .and_then(Value::as_array)
        .ok_or_else(|| Error::new(Status::InvalidArg, "config missing `players` array"))?;
    let mut players = Vec::with_capacity(players_val.len());
    for (i, p) in players_val.iter().enumerate() {
        let id = p
            .get("id")
            .and_then(Value::as_u64)
            .ok_or_else(|| Error::new(Status::InvalidArg, format!("players[{i}].id invalid")))?
            as u32;
        let team = parse_team(
            p.get("team")
                .and_then(Value::as_i64)
                .ok_or_else(|| Error::new(Status::InvalidArg, format!("players[{i}].team invalid")))?,
        )?;
        let spectator = p.get("spectator").and_then(Value::as_bool).unwrap_or(false);
        let balance = p.get("balance").and_then(Value::as_i64).unwrap_or(0) as i32;
        players.push(SessionPlayer {
            id,
            team,
            spectator,
            balance,
        });
    }

    let seed = val
        .get("seed")
        .and_then(Value::as_u64)
        .ok_or_else(|| Error::new(Status::InvalidArg, "config missing `seed`"))?;
    let mode_code = val.get("mode").and_then(Value::as_str).unwrap_or("b");
    let mode = parse_mode(mode_code)?;
    let teams_enabled = val.get("teamsEnabled").and_then(Value::as_bool).unwrap_or(false);
    let rounds_to_win = val.get("roundsToWin").and_then(Value::as_i64).unwrap_or(3) as i32;
    let countdown_ticks = val.get("countdownTicks").and_then(Value::as_i64).unwrap_or(90) as i32;

    let mut opts = SessionOptions::new(arena, players, seed & (u32::MAX as u64));
    opts.mode = mode;
    opts.teams_enabled = teams_enabled;
    opts.rounds_to_win = rounds_to_win;
    opts.countdown_ticks = countdown_ticks;
    Ok(opts)
}

#[napi(object)]
pub struct CompactStepResult {
    pub tick: f64,
    pub ftu: i32,
    pub fte: i32,
    pub rc: f64,
    pub round_complete: bool,
    pub match_complete: bool,
    pub round_winner_team: Option<i32>,
    pub discs: Float64Array,
    pub bodies: Float64Array,
    pub projectiles: Float64Array,
}

#[napi]
pub struct RustSession {
    options: SessionOptions,
    session: NativeSession,
    player_ids: Vec<usize>,
    inputs_buf: HashMap<usize, u8>,
}

#[napi]
impl RustSession {
    #[napi(constructor)]
    pub fn new(config_json: String) -> Result<Self> {
        let options = parse_session_options(&config_json)?;
        let player_ids: Vec<usize> = options.players.iter().map(|p| p.id as usize).collect();
        let inputs_buf = HashMap::with_capacity(player_ids.len());
        let session = NativeSession::new(options.clone())
            .map_err(|e| Error::new(Status::InvalidArg, e.to_string()))?;
        Ok(Self {
            options,
            session,
            player_ids,
            inputs_buf,
        })
    }

    #[napi]
    pub fn reset(&mut self, seed: Option<f64>) -> Result<()> {
        if let Some(s) = seed {
            if !s.is_finite() || s < 0.0 {
                return Err(Error::new(
                    Status::InvalidArg,
                    "seed must be a non-negative finite number",
                ));
            }
            self.options.seed = (s as u64) & (u32::MAX as u64);
        }
        self.session = NativeSession::new(self.options.clone())
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        Ok(())
    }

    #[napi]
    pub fn step_compact(&mut self, actions: Uint8Array) -> Result<CompactStepResult> {
        let raw = actions.as_ref();
        if raw.len() < self.player_ids.len() {
            return Err(Error::new(
                Status::InvalidArg,
                format!(
                    "actions length {} is smaller than player count {}",
                    raw.len(),
                    self.player_ids.len()
                ),
            ));
        }
        self.inputs_buf.clear();
        for (i, &pid) in self.player_ids.iter().enumerate() {
            self.inputs_buf.insert(pid, raw[i]);
        }
        let sr = self
            .session
            .step_with_events(&self.inputs_buf)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        let st = sr.state;

        let mut discs = Vec::with_capacity(st.discs.len() * DISC_STRIDE);
        for d in st.discs.iter().flatten() {
            discs.push(d.id as f64);
            discs.push(d.x);
            discs.push(d.y);
            discs.push(d.xv);
            discs.push(d.yv);
            discs.push(d.angle);
            discs.push(d.angular_velocity);
            discs.push(d.radius);
            discs.push(d.energy);
            discs.push(if d.heavy { 1.0 } else { 0.0 });
            discs.push(if d.alive { 1.0 } else { 0.0 });
            discs.push(d.ds as f64);
            discs.push(d.da);
            discs.push(d.vt as f64);
            discs.push(if d.swing.is_some() { 1.0 } else { 0.0 });
        }

        let mut bodies = Vec::with_capacity(st.physics.bodies.len() * BODY_STRIDE);
        for (bi, mb) in st.physics.bodies.iter().enumerate() {
            if let Some(b) = mb {
                bodies.push(bi as f64);
                bodies.push(b.p[0]);
                bodies.push(b.p[1]);
                bodies.push(b.a);
                bodies.push(b.lv[0]);
                bodies.push(b.lv[1]);
                bodies.push(b.av);
            }
        }

        let mut projectiles = Vec::with_capacity(st.projectiles.len() * PROJECTILE_STRIDE);
        for (pi, mp) in st.projectiles.iter().enumerate() {
            if let Some(p) = mp {
                projectiles.push(pi as f64);
                projectiles.push(p.x);
                projectiles.push(p.y);
                projectiles.push(p.xv);
                projectiles.push(p.yv);
                projectiles.push(p.a);
                projectiles.push(p.av);
                projectiles.push(p.did as f64);
                projectiles.push(p.fte as f64);
                projectiles.push(p.team as f64);
            }
        }

        let round_winner_team = sr.events.round_result.as_ref().and_then(|r| r.winner);

        Ok(CompactStepResult {
            tick: st.tick as f64,
            ftu: st.ftu,
            fte: st.fte,
            rc: st.rc as f64,
            round_complete: sr.events.round_result.is_some(),
            match_complete: st.match_complete,
            round_winner_team,
            discs: Float64Array::new(discs),
            bodies: Float64Array::new(bodies),
            projectiles: Float64Array::new(projectiles),
        })
    }

    #[napi(getter)]
    pub fn tick(&self) -> f64 {
        self.session.state().tick as f64
    }

    #[napi(getter)]
    pub fn ftu(&self) -> i32 {
        self.session.state().ftu
    }

    #[napi(getter)]
    pub fn fte(&self) -> i32 {
        self.session.state().fte
    }

    #[napi(getter)]
    pub fn rc(&self) -> f64 {
        self.session.state().rc as f64
    }

    #[napi(getter)]
    pub fn player_count(&self) -> u32 {
        self.player_ids.len() as u32
    }
}

/// Stride of each disc entry in `RustFootballSession::stepCompact` (`Float64Array`):
/// `[id, x, y, xv, yv, team, kick_ready]`
pub const FOOTBALL_DISC_STRIDE: usize = 7;

#[napi(object)]
pub struct CompactFootballStepResult {
    pub ftu: i32,
    pub fte: i32,
    pub lscr: i32,
    pub score_red: f64,
    pub score_blue: f64,
    pub ball: Float64Array,
    pub discs: Float64Array,
}

#[napi]
pub struct RustFootballSession {
    physics: FootballPhysics,
    players: Vec<Option<FootballPlayer>>,
    player_ids: Vec<u32>,
    state: FootballState,
    inputs_buf: HashMap<usize, FootballInput>,
}

#[napi]
impl RustFootballSession {
    #[napi(constructor)]
    pub fn new(config_json: String) -> Result<Self> {
        let val: Value = serde_json::from_str(&config_json)
            .map_err(|e| Error::new(Status::InvalidArg, format!("invalid football config JSON: {e}")))?;
        let players_val = val
            .get("players")
            .and_then(Value::as_array)
            .ok_or_else(|| Error::new(Status::InvalidArg, "config missing `players` array"))?;
        let mut players = Vec::with_capacity(players_val.len());
        let mut player_ids = Vec::with_capacity(players_val.len());
        for (i, p) in players_val.iter().enumerate() {
            let id = p
                .get("id")
                .and_then(Value::as_u64)
                .ok_or_else(|| Error::new(Status::InvalidArg, format!("players[{i}].id invalid")))?
                as u32;
            let team = p
                .get("team")
                .and_then(Value::as_i64)
                .ok_or_else(|| Error::new(Status::InvalidArg, format!("players[{i}].team invalid")))?
                as i32;
            if team != 2 && team != 3 {
                return Err(Error::new(
                    Status::InvalidArg,
                    format!("players[{i}].team must be 2 or 3 for football"),
                ));
            }
            players.push(Some(FootballPlayer { id, team }));
            player_ids.push(id);
        }
        let seed = val
            .get("seed")
            .and_then(Value::as_u64)
            .ok_or_else(|| Error::new(Status::InvalidArg, "config missing `seed`"))?
            as u32;
        let state = create_football_state(&players, seed)
            .map_err(|e| Error::new(Status::InvalidArg, e.to_string()))?;
        let inputs_buf = HashMap::with_capacity(player_ids.len());
        Ok(Self {
            physics: FootballPhysics::new(),
            players,
            player_ids,
            state,
            inputs_buf,
        })
    }

    #[napi]
    pub fn reset(&mut self, seed: f64) -> Result<()> {
        if !seed.is_finite() || seed < 0.0 {
            return Err(Error::new(
                Status::InvalidArg,
                "seed must be a non-negative finite number",
            ));
        }
        self.state = create_football_state(&self.players, (seed as u64 & u32::MAX as u64) as u32)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        Ok(())
    }

    #[napi]
    pub fn step_compact(&mut self, actions: Uint8Array) -> Result<CompactFootballStepResult> {
        let raw = actions.as_ref();
        if raw.len() < self.player_ids.len() {
            return Err(Error::new(
                Status::InvalidArg,
                format!(
                    "actions length {} is smaller than player count {}",
                    raw.len(),
                    self.player_ids.len()
                ),
            ));
        }
        self.inputs_buf.clear();
        for (i, &pid) in self.player_ids.iter().enumerate() {
            self.inputs_buf.insert(pid as usize, FootballInput::from_bits(raw[i]));
        }
        let next = self
            .physics
            .step(&self.state, &self.inputs_buf)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        self.state = next;

        let ball = vec![
            self.state.ball.x,
            self.state.ball.y,
            self.state.ball.xv,
            self.state.ball.yv,
        ];
        let mut discs = Vec::with_capacity(self.state.discs.len() * FOOTBALL_DISC_STRIDE);
        for (idx, md) in self.state.discs.iter().enumerate() {
            if let (Some(d), Some(Some(p))) = (md, self.state.players.get(idx)) {
                discs.push(p.id as f64);
                discs.push(d.x);
                discs.push(d.y);
                discs.push(d.xv);
                discs.push(d.yv);
                discs.push(d.team as f64);
                discs.push(if d.kick_ready { 1.0 } else { 0.0 });
            }
        }
        Ok(CompactFootballStepResult {
            ftu: self.state.ftu,
            fte: self.state.fte,
            lscr: self.state.lscr,
            score_red: self.state.scores[2],
            score_blue: self.state.scores[3],
            ball: Float64Array::new(ball),
            discs: Float64Array::new(discs),
        })
    }
}

struct EnvSlot {
    session: Option<NativeSession>,
    map_index: usize,
    seed: u64,
    ticks: u64,
    death_buf: Vec<usize>,
}

fn write_discs_obs(
    discs: &[PhysicsDisc],
    max_players: usize,
    obs_slice: &mut [f32],
    alive_slice: &mut [u8],
) {
    obs_slice.fill(0.0);
    alive_slice.fill(0);
    for disc in discs {
        let pid = disc.id;
        if pid < max_players {
            let base = pid * OBS_DIM;
            obs_slice[base] = disc.x as f32;
            obs_slice[base + 1] = disc.y as f32;
            obs_slice[base + 2] = disc.xv as f32;
            obs_slice[base + 3] = disc.yv as f32;
            obs_slice[base + 4] = disc.angle as f32;
            obs_slice[base + 5] = disc.angular_velocity as f32;
            obs_slice[base + 6] = disc.radius as f32;
            obs_slice[base + 7] = disc.energy as f32;
            obs_slice[base + 8] = if disc.heavy { 1.0 } else { 0.0 };
            obs_slice[base + 9] = if disc.alive { 1.0 } else { 0.0 };
            obs_slice[base + 10] = disc.ds as f32;
            obs_slice[base + 11] = disc.da as f32;
            obs_slice[base + 12] = disc.vt as f32;
            obs_slice[base + 13] = if disc.swing.is_some() { 1.0 } else { 0.0 };
            alive_slice[pid] = if disc.alive { 1 } else { 0 };
        }
    }
}

fn make_players(max_players: usize, teams_enabled: bool) -> Vec<SessionPlayer> {
    (0..max_players)
        .map(|i| {
            let team = if teams_enabled {
                if i % 2 == 0 {
                    NativeTeam::Red
                } else {
                    NativeTeam::Blue
                }
            } else {
                NativeTeam::Ffa
            };
            SessionPlayer {
                id: i as u32,
                team,
                spectator: false,
                balance: 0,
            }
        })
        .collect()
}

fn build_session(
    arena: &SessionArena,
    max_players: usize,
    mode: ClassicMode,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
    seed: u64,
) -> std::result::Result<NativeSession, String> {
    let mut opts = SessionOptions::new(
        arena.clone(),
        make_players(max_players, teams_enabled),
        seed & (u32::MAX as u64),
    );
    opts.teams_enabled = teams_enabled;
    opts.rounds_to_win = rounds_to_win;
    opts.countdown_ticks = countdown_ticks;
    opts.mode = mode;
    NativeSession::new(opts).map_err(|e| e.to_string())
}

#[napi(object)]
pub struct BatchStepResult {
    pub obs: Float32Array,
    pub rewards: Float32Array,
    pub dones: Uint8Array,
    pub truncated: Uint8Array,
    pub alive: Uint8Array,
}

#[napi]
pub struct RustVecEnv {
    num_envs: usize,
    max_players: usize,
    mode: ClassicMode,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
    auto_reset: bool,
    maps: Arc<Vec<SessionArena>>,
    envs: Vec<EnvSlot>,
    pool: rayon::ThreadPool,
}

#[napi]
impl RustVecEnv {
    #[napi(constructor)]
    pub fn new(
        num_envs: u32,
        max_players: u32,
        mode: String,
        teams_enabled: bool,
        rounds_to_win: i32,
        countdown_ticks: i32,
        auto_reset: bool,
        num_threads: Option<u32>,
    ) -> Result<Self> {
        let num_envs = num_envs as usize;
        let max_players = max_players as usize;
        if num_envs == 0 {
            return Err(Error::new(Status::InvalidArg, "numEnvs must be >= 1"));
        }
        if max_players == 0 {
            return Err(Error::new(Status::InvalidArg, "maxPlayers must be >= 1"));
        }
        let parsed_mode = parse_mode(&mode)?;
        let threads = num_threads.map(|t| t as usize).unwrap_or(0);
        let pool = rayon::ThreadPoolBuilder::new()
            .num_threads(threads)
            .build()
            .map_err(|e| Error::new(Status::GenericFailure, format!("thread pool error: {e}")))?;

        let envs = (0..num_envs)
            .map(|i| EnvSlot {
                session: None,
                map_index: i,
                seed: (i as u64).wrapping_add(1),
                ticks: 0,
                death_buf: Vec::with_capacity(max_players),
            })
            .collect();

        Ok(Self {
            num_envs,
            max_players,
            mode: parsed_mode,
            teams_enabled,
            rounds_to_win,
            countdown_ticks,
            auto_reset,
            maps: Arc::new(Vec::new()),
            envs,
            pool,
        })
    }

    #[napi]
    pub fn load_maps(&mut self, maps_json: Vec<String>) -> Result<u32> {
        if maps_json.is_empty() {
            return Err(Error::new(Status::InvalidArg, "mapsJson must be non-empty"));
        }
        let mut parsed = Vec::with_capacity(maps_json.len());
        for (i, text) in maps_json.iter().enumerate() {
            let arena = arena_json::parse_session_arena_json(text)
                .map_err(|e| Error::new(Status::InvalidArg, format!("map[{i}]: {e}")))?;
            parsed.push(arena);
        }
        let count = parsed.len();
        self.maps = Arc::new(parsed);
        for (i, slot) in self.envs.iter_mut().enumerate() {
            slot.map_index = i % count;
            slot.session = None;
        }
        Ok(count as u32)
    }

    #[napi]
    pub fn reset(
        &mut self,
        env_ids: Option<Uint32Array>,
        seeds: Option<Float64Array>,
    ) -> Result<()> {
        if self.maps.is_empty() {
            return Err(Error::new(
                Status::GenericFailure,
                "call loadMaps() before reset()",
            ));
        }
        let ids: Vec<usize> = match env_ids {
            Some(ref arr) => arr.as_ref().iter().map(|&id| id as usize).collect(),
            None => (0..self.num_envs).collect(),
        };
        if let Some(ref s) = seeds {
            if s.as_ref().len() != ids.len() {
                return Err(Error::new(
                    Status::InvalidArg,
                    "seeds length must match envIds length",
                ));
            }
        }
        for (k, &eid) in ids.iter().enumerate() {
            if eid >= self.num_envs {
                return Err(Error::new(
                    Status::InvalidArg,
                    format!("envId {eid} out of range (numEnvs={})", self.num_envs),
                ));
            }
            let slot = &mut self.envs[eid];
            if let Some(ref s) = seeds {
                slot.seed = (s.as_ref()[k] as u64) & (u32::MAX as u64);
            }
            let arena = &self.maps[slot.map_index % self.maps.len()];
            slot.session = Some(
                build_session(
                    arena,
                    self.max_players,
                    self.mode,
                    self.teams_enabled,
                    self.rounds_to_win,
                    self.countdown_ticks,
                    slot.seed,
                )
                .map_err(|e| Error::new(Status::GenericFailure, e))?,
            );
            slot.ticks = 0;
        }
        Ok(())
    }

    /// Steps all environments in parallel via Rayon with zero `unsafe`.
    #[napi]
    pub fn step(&mut self, actions: Uint8Array) -> Result<BatchStepResult> {
        if self.maps.is_empty() {
            return Err(Error::new(
                Status::GenericFailure,
                "call loadMaps() before step()",
            ));
        }
        let n = self.num_envs;
        let mp = self.max_players;
        let row_obs = mp * OBS_DIM;
        if actions.as_ref().len() != n * mp {
            return Err(Error::new(
                Status::InvalidArg,
                "actions length must be numEnvs * maxPlayers",
            ));
        }

        let maps = Arc::clone(&self.maps);
        let mode = self.mode;
        let teams_enabled = self.teams_enabled;
        let rounds_to_win = self.rounds_to_win;
        let countdown_ticks = self.countdown_ticks;
        let auto_reset = self.auto_reset;
        let act_slice = actions.as_ref();

        let mut obs_vec = vec![0.0f32; n * row_obs];
        let mut rew_vec = vec![0.0f32; n * mp];
        let mut done_vec = vec![0u8; n];
        let trunc_vec = vec![0u8; n];
        let mut alv_vec = vec![0u8; n * mp];

        let err_slot = std::sync::Mutex::new(None::<String>);
        self.pool.install(|| {
            self.envs
                .par_iter_mut()
                .zip(act_slice.par_chunks(mp))
                .zip(obs_vec.par_chunks_mut(row_obs))
                .zip(rew_vec.par_chunks_mut(mp))
                .zip(done_vec.par_iter_mut())
                .zip(alv_vec.par_chunks_mut(mp))
                .for_each(|(((((slot, act_row), obs_row), rew_row), done), alv_row)| {
                    if slot.session.is_none() {
                        let arena = &maps[slot.map_index % maps.len()];
                        match build_session(arena, mp, mode, teams_enabled, rounds_to_win, countdown_ticks, slot.seed) {
                            Ok(s) => slot.session = Some(s),
                            Err(e) => {
                                *err_slot.lock().unwrap() = Some(e);
                                return;
                            }
                        }
                    }
                    let session = slot.session.as_mut().unwrap();
                    slot.death_buf.clear();
                    let (round_done, winner_team) = match session.step_compact(act_row, &mut slot.death_buf) {
                        Ok(res) => res,
                        Err(e) => {
                            *err_slot.lock().unwrap() = Some(e.to_string());
                            return;
                        }
                    };
                    slot.ticks += 1;
                    for &pid in &slot.death_buf {
                        if pid < mp {
                            rew_row[pid] -= 1.0;
                        }
                    }
                    if let Some(wt) = winner_team {
                        if !teams_enabled {
                            let wid = wt as usize;
                            if wid < mp {
                                rew_row[wid] += 1.0;
                            }
                        } else {
                            for i in 0..mp {
                                let team = if i % 2 == 0 { 2 } else { 3 };
                                if team == wt {
                                    rew_row[i] += 1.0;
                                }
                            }
                        }
                    }
                    let match_done = session.match_complete();
                    *done = if match_done || round_done { 1 } else { 0 };

                    write_discs_obs(session.discs_slice(), mp, obs_row, alv_row);

                    if match_done && auto_reset {
                        slot.seed = slot.seed.wrapping_add(1) & (u32::MAX as u64);
                        let arena = &maps[slot.map_index % maps.len()];
                        if let Ok(s) = build_session(arena, mp, mode, teams_enabled, rounds_to_win, countdown_ticks, slot.seed) {
                            slot.session = Some(s);
                            slot.ticks = 0;
                        }
                    }
                });
        });

        if let Some(msg) = err_slot.into_inner().unwrap() {
            return Err(Error::new(Status::GenericFailure, msg));
        }
        Ok(BatchStepResult {
            obs: Float32Array::new(obs_vec),
            rewards: Float32Array::new(rew_vec),
            dones: Uint8Array::new(done_vec),
            truncated: Uint8Array::new(trunc_vec),
            alive: Uint8Array::new(alv_vec),
        })
    }

    #[napi(getter)]
    pub fn obs_dim(&self) -> u32 {
        OBS_DIM as u32
    }

    #[napi(getter)]
    pub fn num_envs(&self) -> u32 {
        self.num_envs as u32
    }

    #[napi(getter)]
    pub fn max_players(&self) -> u32 {
        self.max_players as u32
    }
}
