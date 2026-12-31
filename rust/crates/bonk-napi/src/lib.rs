//! N-API + Rayon bindings exposing the bit-exact `bonk-core` engine to Node.js / TypeScript.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use std::collections::HashMap;
use std::sync::Arc;

use bonk_core::api_json;
use bonk_core::arena_json;
use bonk_core::classic_world::{
    ClassicDeath, ClassicMode, ClassicWorld, ClassicWorldOptions, PhysicsDisc,
    PhysicsProjectile, SwingState,
};
use bonk_core::football::{
    create_football_state, FootballBall, FootballInput, FootballPhysics, FootballPlayer,
    FootballPlayerDisc, FootballSound, FootballState,
};
use bonk_core::map_state::{CapZoneState, NativeMapPhysics};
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

/// Stride of each active swing entry in `RustSession::stepCompact` (`Float64Array`):
/// `[disc_id, body_id, local_x, local_y, length]`
pub const SWING_STRIDE: usize = 5;

/// Stride of each disc metadata entry in `RustSession::stepCompact` (`Float64Array`):
/// `[disc_id, lhid, lht, sx, sy, sxv, syv]`
pub const DISC_META_STRIDE: usize = 7;

/// Stride of each cap zone entry in `RustSession::stepCompact` (`Float64Array`):
/// `[ty, p, l, i, o, ot, f]`
pub const CAP_ZONE_STRIDE: usize = 7;

/// Stride of each shrinking shape entry in `RustSession::stepCompact` (`Float64Array`):
/// `[shape_idx, extent]`
pub const SHRINK_STRIDE: usize = 2;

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
        .or_else(|| val.get("map"))
        .ok_or_else(|| Error::new(Status::InvalidArg, "config missing `arena` or `map`"))?;
    let arena = api_json::parse_arena_or_raw_map_value(arena_val)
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
    pub disc_meta: Float64Array,
    pub swings: Float64Array,
    pub bodies: Float64Array,
    pub projectiles: Float64Array,
    pub cap_zones: Float64Array,
    pub shrink_shapes: Float64Array,
    pub alive_joints: Uint32Array,
}

#[napi]
pub struct RustSession {
    options: SessionOptions,
    session: NativeSession,
    player_ids: Vec<usize>,
    inputs_buf: HashMap<usize, u8>,
}

#[napi(object)]
pub struct JsonStepResult {
    pub state_json: String,
    pub events_json: String,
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
        let mut disc_meta = Vec::with_capacity(st.discs.len() * DISC_META_STRIDE);
        let mut swings = Vec::new();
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
            disc_meta.push(d.id as f64);
            disc_meta.push(d.lhid as f64);
            disc_meta.push(d.lht as f64);
            disc_meta.push(d.sx);
            disc_meta.push(d.sy);
            disc_meta.push(d.sxv);
            disc_meta.push(d.syv);
            if let Some(sw) = d.swing {
                swings.push(d.id as f64);
                swings.push(sw.b as f64);
                swings.push(sw.p[0]);
                swings.push(sw.p[1]);
                swings.push(sw.l);
            }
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

        let mut cap_zones = Vec::with_capacity(st.cap_zones.len() * CAP_ZONE_STRIDE);
        for cz in &st.cap_zones {
            cap_zones.push(cz.ty as f64);
            cap_zones.push(cz.p);
            cap_zones.push(cz.l);
            cap_zones.push(cz.i as f64);
            cap_zones.push(cz.o as f64);
            cap_zones.push(cz.ot as f64);
            cap_zones.push(cz.f as f64);
        }

        let mut shrink_shapes = Vec::with_capacity(st.physics.ss.len() * SHRINK_STRIDE);
        for &(idx, extent) in &st.physics.ss {
            shrink_shapes.push(idx as f64);
            shrink_shapes.push(extent);
        }

        let mut alive_joints = Vec::with_capacity(st.physics.joints.len());
        for (ji, mj) in st.physics.joints.iter().enumerate() {
            if mj.is_some() {
                alive_joints.push(ji as u32);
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
            disc_meta: Float64Array::new(disc_meta),
            swings: Float64Array::new(swings),
            bodies: Float64Array::new(bodies),
            projectiles: Float64Array::new(projectiles),
            cap_zones: Float64Array::new(cap_zones),
            shrink_shapes: Float64Array::new(shrink_shapes),
            alive_joints: Uint32Array::new(alive_joints),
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

    #[napi]
    pub fn disconnect_players(&mut self, ids: Uint32Array) {
        let slice = ids.as_ref();
        self.session.disconnect_players(slice);
        self.player_ids.retain(|pid| !slice.contains(&(*pid as u32)));
    }

    #[napi]
    pub fn get_state_json(&self) -> Result<String> {
        let snap = self.session.state();
        serde_json::to_string(&api_json::session_snapshot_to_json(&snap))
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))
    }

    #[napi]
    pub fn get_events_json(&self) -> Result<String> {
        let ev = self.session.events();
        serde_json::to_string(&api_json::session_events_to_json(&ev))
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))
    }

    #[napi]
    pub fn save_state(&self) -> Result<String> {
        let cp = self
            .session
            .save_checkpoint()
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        Ok(api_json::session_checkpoint_to_json(&cp))
    }

    #[napi]
    pub fn restore_state(&mut self, snapshot_json: String) -> Result<()> {
        let cp = api_json::session_checkpoint_from_json(&snapshot_json)
            .map_err(|e| Error::new(Status::InvalidArg, e))?;
        self.session
            .restore_checkpoint(&cp)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        self.player_ids = self.session.active_ids().to_vec();
        Ok(())
    }

    #[napi]
    pub fn step_with_events_json(&mut self, actions: Uint8Array) -> Result<JsonStepResult> {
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
        let state_json = serde_json::to_string(&api_json::session_snapshot_to_json(&sr.state))
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        let events_json = serde_json::to_string(&api_json::session_events_to_json(&sr.events))
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        Ok(JsonStepResult {
            state_json,
            events_json,
        })
    }

    #[napi]
    pub fn join_player(
        &mut self,
        id: u32,
        team: i32,
        spectator: Option<bool>,
        balance: Option<i32>,
    ) -> Result<()> {
        let parsed_team = parse_team(team as i64)?;
        self.session
            .join_player(SessionPlayer {
                id,
                team: parsed_team,
                spectator: spectator.unwrap_or(false),
                balance: balance.unwrap_or(0),
            })
            .map_err(|e| Error::new(Status::InvalidArg, e.to_string()))?;
        let uid = id as usize;
        if !self.player_ids.contains(&uid) {
            self.player_ids.push(uid);
        }
        Ok(())
    }
}

fn parse_disc_value(d: &Value, fallback_id: usize) -> Result<PhysicsDisc> {
    let f = |k: &str, def: f64| d.get(k).and_then(Value::as_f64).unwrap_or(def);
    let i = |k: &str, def: i32| d.get(k).and_then(Value::as_i64).map(|v| v as i32).unwrap_or(def);
    let b = |k: &str, def: bool| d.get(k).and_then(Value::as_bool).unwrap_or(def);
    let swing = match d.get("swing").filter(|v| !v.is_null()) {
        Some(sw) => {
            let p_arr = sw
                .get("p")
                .and_then(Value::as_array)
                .ok_or_else(|| Error::new(Status::InvalidArg, "disc.swing.p must be array"))?;
            Some(SwingState {
                b: sw.get("b").and_then(Value::as_u64).unwrap_or(0) as usize,
                p: [
                    p_arr.first().and_then(Value::as_f64).unwrap_or(0.0),
                    p_arr.get(1).and_then(Value::as_f64).unwrap_or(0.0),
                ],
                l: sw.get("l").and_then(Value::as_f64).unwrap_or(0.0),
            })
        }
        None => None,
    };
    Ok(PhysicsDisc {
        id: d.get("id").and_then(Value::as_u64).map(|v| v as usize).unwrap_or(fallback_id),
        x: f("x", 0.0),
        y: f("y", 0.0),
        xv: f("xv", 0.0),
        yv: f("yv", 0.0),
        angle: f("angle", 0.0),
        angular_velocity: f("angularVelocity", 0.0),
        radius: f("radius", 1.0),
        energy: f("energy", 1000.0),
        heavy: b("heavy", false),
        alive: b("alive", true),
        lhid: i("lhid", -1),
        lht: i("lht", 0),
        sx: f("sx", 0.0),
        sy: f("sy", 0.0),
        sxv: f("sxv", 0.0),
        syv: f("syv", 0.0),
        ni: b("ni", false),
        ds: i("ds", 0),
        da: f("da", 270.0),
        vt: i("vt", 0),
        swing,
    })
}

fn parse_projectile_value(p: &Value) -> PhysicsProjectile {
    let f = |k: &str, def: f64| p.get(k).and_then(Value::as_f64).unwrap_or(def);
    PhysicsProjectile {
        x: f("x", 0.0),
        y: f("y", 0.0),
        xv: f("xv", 0.0),
        yv: f("yv", 0.0),
        a: f("a", 0.0),
        av: f("av", 0.0),
        fte: p.get("fte").and_then(Value::as_i64).unwrap_or(0) as i32,
        did: p.get("did").and_then(Value::as_u64).unwrap_or(0) as usize,
        team: p.get("team").and_then(Value::as_i64).unwrap_or(1) as i32,
    }
}

fn parse_cap_zone_value(cz: &Value) -> CapZoneState {
    CapZoneState {
        i: cz.get("i").and_then(Value::as_u64).unwrap_or(0) as usize,
        ty: cz.get("ty").and_then(Value::as_i64).unwrap_or(1) as i32,
        l: cz.get("l").and_then(Value::as_f64).unwrap_or(100.0),
        p: cz.get("p").and_then(Value::as_f64).unwrap_or(0.0),
        o: cz.get("o").and_then(Value::as_i64).unwrap_or(-1) as i32,
        ot: cz.get("ot").and_then(Value::as_i64).unwrap_or(-1) as i32,
        f: cz.get("f").and_then(Value::as_i64).unwrap_or(-1) as i32,
    }
}

#[napi(object)]
pub struct CompactWorldStepResult {
    pub ftu: Option<i32>,
    pub discs: Float64Array,
    pub bodies: Float64Array,
    pub projectiles: Float64Array,
    pub death_count: u32,
}

/// Raw `NativeClassicWorld` binding accepting arbitrary mid-round snapshots (discs with
/// velocity/swings, flying projectiles, cap zones, custom `ftu`) for replay verification.
#[napi]
pub struct RustClassicWorld {
    world: ClassicWorld,
    physics: NativeMapPhysics,
    discs: Vec<PhysicsDisc>,
    projectiles: Vec<Option<PhysicsProjectile>>,
    cap_zones: Vec<CapZoneState>,
    teams: Vec<i32>,
    balances: Vec<f64>,
    options: ClassicWorldOptions,
    deaths_buf: Vec<ClassicDeath>,
}

#[napi]
impl RustClassicWorld {
    #[napi(constructor)]
    pub fn new(init_json: String) -> Result<Self> {
        let val: Value = serde_json::from_str(&init_json)
            .map_err(|e| Error::new(Status::InvalidArg, format!("invalid world JSON: {e}")))?;
        let phys_val = val
            .get("physics")
            .ok_or_else(|| Error::new(Status::InvalidArg, "missing `physics`"))?;
        let physics = arena_json::parse_physics(phys_val)
            .map_err(|e| Error::new(Status::InvalidArg, e))?;

        let mut discs = Vec::new();
        if let Some(arr) = val.get("discs").and_then(Value::as_array) {
            for (idx, item) in arr.iter().enumerate() {
                if !item.is_null() {
                    discs.push(parse_disc_value(item, idx)?);
                }
            }
        }
        let mut projectiles = Vec::new();
        if let Some(arr) = val.get("projectiles").and_then(Value::as_array) {
            for item in arr {
                if item.is_null() {
                    projectiles.push(None);
                } else {
                    projectiles.push(Some(parse_projectile_value(item)));
                }
            }
        }
        let mut cap_zones = Vec::new();
        if let Some(arr) = val.get("capZones").and_then(Value::as_array) {
            for item in arr {
                if !item.is_null() {
                    cap_zones.push(parse_cap_zone_value(item));
                }
            }
        }

        let opt_val = val.get("options");
        let mode_code = opt_val
            .and_then(|o| o.get("mode"))
            .and_then(Value::as_str)
            .unwrap_or("b");
        let mode = parse_mode(mode_code)?;
        let mut options = ClassicWorldOptions::default();
        options.mode = mode;
        if let Some(o) = opt_val {
            if let Some(v) = o.get("fly").and_then(Value::as_bool) {
                options.fly = v;
            }
            if let Some(v) = o.get("noCollision").and_then(Value::as_bool) {
                options.no_collision = v;
            }
            if let Some(v) = o.get("teamCollision").and_then(Value::as_bool) {
                options.team_collision = v;
            }
            if let Some(v) = o.get("respawn").and_then(Value::as_bool) {
                options.respawn = v;
            }
            if let Some(v) = o.get("radialBounds").and_then(Value::as_bool) {
                options.radial_bounds = v;
            }
            if let Some(v) = o.get("quality").and_then(Value::as_u64) {
                options.quality = v as u8;
            }
            if let Some(v) = o.get("deltaMs").and_then(Value::as_f64) {
                options.delta_ms = v;
            }
            if let Some(v) = o.get("stepScale").and_then(Value::as_u64) {
                options.step_scale = (v as usize).max(1);
            }
        }

        let mut max_id = discs.iter().map(|d| d.id).max().unwrap_or(0);
        if let Some(arr) = opt_val.and_then(|o| o.get("teams")).and_then(Value::as_array) {
            max_id = max_id.max(arr.len().saturating_sub(1));
        }
        if let Some(arr) = opt_val.and_then(|o| o.get("balances")).and_then(Value::as_array) {
            max_id = max_id.max(arr.len().saturating_sub(1));
        }
        let mut teams = vec![1i32; max_id + 1];
        if let Some(arr) = opt_val.and_then(|o| o.get("teams")).and_then(Value::as_array) {
            for (i, v) in arr.iter().enumerate() {
                if let Some(t) = v.as_i64() {
                    teams[i] = t as i32;
                    options.teams.insert(i, t as i32);
                }
            }
        }
        let mut balances = vec![0.0f64; max_id + 1];
        if let Some(arr) = opt_val.and_then(|o| o.get("balances")).and_then(Value::as_array) {
            for (i, v) in arr.iter().enumerate() {
                if let Some(b) = v.as_f64() {
                    balances[i] = b;
                    options.balances.insert(i, b);
                }
            }
        }

        Ok(Self {
            world: ClassicWorld::new(),
            physics,
            discs,
            projectiles,
            cap_zones,
            teams,
            balances,
            options,
            deaths_buf: Vec::new(),
        })
    }

    #[napi]
    pub fn step_compact(&mut self, actions: Uint8Array) -> Result<CompactWorldStepResult> {
        self.deaths_buf.clear();
        self.world.step_in_place_raw(
            &mut self.physics,
            &mut self.discs,
            actions.as_ref(),
            &mut self.projectiles,
            &mut self.cap_zones,
            &self.teams,
            &self.balances,
            &self.options,
            &mut self.deaths_buf,
            false,
        );

        let mut discs = Vec::with_capacity(self.discs.len() * DISC_STRIDE);
        for d in &self.discs {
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

        let mut bodies = Vec::with_capacity(self.physics.bodies.len() * BODY_STRIDE);
        for (bi, mb) in self.physics.bodies.iter().enumerate() {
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

        let mut projectiles = Vec::with_capacity(self.projectiles.len() * PROJECTILE_STRIDE);
        for (pi, mp) in self.projectiles.iter().enumerate() {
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

        Ok(CompactWorldStepResult {
            ftu: self.physics.ftu,
            discs: Float64Array::new(discs),
            bodies: Float64Array::new(bodies),
            projectiles: Float64Array::new(projectiles),
            death_count: self.deaths_buf.len() as u32,
        })
    }

    #[napi]
    pub fn disconnect_players(&mut self, ids: Uint32Array) {
        let slice = ids.as_ref();
        if slice.is_empty() {
            return;
        }
        self.discs.retain(|d| !slice.contains(&(d.id as u32)));
    }

    #[napi]
    pub fn join_player(&mut self, id: u32, team: i32, balance: Option<f64>) {
        let uid = id as usize;
        let bal = balance.unwrap_or(0.0);
        if uid >= self.teams.len() {
            self.teams.resize(uid + 1, 1);
        }
        if uid >= self.balances.len() {
            self.balances.resize(uid + 1, 0.0);
        }
        self.teams[uid] = team;
        self.balances[uid] = bal;
        self.options.teams.insert(uid, team);
        self.options.balances.insert(uid, bal);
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

    #[napi(factory)]
    pub fn from_state(state_json: String) -> Result<Self> {
        let val: Value = serde_json::from_str(&state_json)
            .map_err(|e| Error::new(Status::InvalidArg, format!("invalid football state JSON: {e}")))?;
        let scores_arr = val.get("scores").and_then(Value::as_array);
        let mut scores = [0.0f64; 4];
        if let Some(arr) = scores_arr {
            for i in 0..4 {
                scores[i] = arr.get(i).and_then(Value::as_f64).unwrap_or(0.0);
            }
        }
        let f = |o: &Value, k: &str, d: f64| o.get(k).and_then(Value::as_f64).unwrap_or(d);
        let i = |o: &Value, k: &str, d: i32| o.get(k).and_then(Value::as_i64).map(|v| v as i32).unwrap_or(d);
        let ball_val = val
            .get("ball")
            .ok_or_else(|| Error::new(Status::InvalidArg, "missing `ball`"))?;
        let ball = FootballBall {
            x: f(ball_val, "x", 0.0),
            y: f(ball_val, "y", 0.0),
            xv: f(ball_val, "xv", 0.0),
            yv: f(ball_val, "yv", 0.0),
        };
        let mut players: Vec<Option<FootballPlayer>> = Vec::new();
        let mut player_ids: Vec<u32> = Vec::new();
        if let Some(arr) = val.get("players").and_then(Value::as_array) {
            for item in arr {
                if item.is_null() {
                    players.push(None);
                } else {
                    let id = item.get("id").and_then(Value::as_u64).unwrap_or(0) as u32;
                    let team = item.get("team").and_then(Value::as_i64).unwrap_or(2) as i32;
                    players.push(Some(FootballPlayer { id, team }));
                    player_ids.push(id);
                }
            }
        }
        let mut discs: Vec<Option<FootballPlayerDisc>> = Vec::new();
        if let Some(arr) = val.get("discs").and_then(Value::as_array) {
            for item in arr {
                if item.is_null() {
                    discs.push(None);
                } else {
                    discs.push(Some(FootballPlayerDisc {
                        x: f(item, "x", 0.0),
                        y: f(item, "y", 0.0),
                        xv: f(item, "xv", 0.0),
                        yv: f(item, "yv", 0.0),
                        team: i(item, "team", 2),
                        kick_ready: item.get("kickReady").and_then(Value::as_bool).unwrap_or(true),
                    }));
                }
            }
        }
        let mut sts: Vec<FootballSound> = Vec::new();
        if let Some(arr) = val.get("sts").and_then(Value::as_array) {
            for s in arr {
                if s.is_null() {
                    continue;
                }
                sts.push(FootballSound {
                    i: s.get("i").and_then(Value::as_str).unwrap_or("").to_string(),
                    v: s.get("v").and_then(Value::as_f64),
                    p: s.get("p").and_then(Value::as_str).map(|x| x.to_string()),
                    pl: s.get("pl").and_then(Value::as_i64),
                    f: i(s, "f", 0),
                });
            }
        }
        let state = FootballState {
            scores,
            goal_height: i(&val, "goalHeight", 13),
            border_thickness: i(&val, "borderThickness", 5),
            border_thickness_x_inner: i(&val, "borderThicknessXInner", 25),
            border_thickness_y_inner: i(&val, "borderThicknessYInner", 70),
            ppm: f(&val, "ppm", 11.0),
            fte: i(&val, "fte", -1),
            ftu: i(&val, "ftu", 120),
            lscr: i(&val, "lscr", -1),
            ni: val.get("ni").and_then(Value::as_bool).unwrap_or(false),
            ball,
            players: players.clone(),
            seed: val.get("seed").and_then(Value::as_u64).unwrap_or(1) as u32,
            discs,
            sts,
            rc: val.get("rc").and_then(Value::as_i64).map(|v| v as i32),
            players_left: None,
        };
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
    pub fn get_state_json(&self) -> Result<String> {
        serde_json::to_string(&api_json::football_state_to_json(&self.state))
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))
    }

    #[napi]
    pub fn save_state(&self) -> Result<String> {
        self.get_state_json()
    }

    #[napi]
    pub fn restore_state(&mut self, state_json: String) -> Result<()> {
        let state = api_json::football_state_from_json(&state_json)
            .map_err(|e| Error::new(Status::InvalidArg, e))?;
        self.players = state.players.clone();
        self.player_ids = self
            .players
            .iter()
            .filter_map(|mp| mp.as_ref().map(|p| p.id))
            .collect();
        self.state = state;
        Ok(())
    }

    #[napi]
    pub fn step_with_events_json(&mut self, actions: Uint8Array) -> Result<JsonStepResult> {
        let active_slots: Vec<usize> = self
            .state
            .players
            .iter()
            .enumerate()
            .filter_map(|(idx, mp)| mp.as_ref().map(|_| idx))
            .collect();
        let raw = actions.as_ref();
        if raw.len() < active_slots.len() {
            return Err(Error::new(
                Status::InvalidArg,
                format!(
                    "actions length {} is smaller than player count {}",
                    raw.len(),
                    active_slots.len()
                ),
            ));
        }
        let prev_red = self.state.scores[2];
        let prev_blue = self.state.scores[3];
        self.inputs_buf.clear();
        for (i, &slot_idx) in active_slots.iter().enumerate() {
            self.inputs_buf
                .insert(slot_idx, FootballInput::from_bits(raw[i]));
        }
        let had_left = self.state.players_left.is_some();
        let next = self
            .physics
            .step(&self.state, &self.inputs_buf)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        let events = api_json::football_events_to_json(prev_red, prev_blue, &next);
        self.state = next;
        if had_left {
            self.players = self.state.players.clone();
            self.player_ids = self
                .state
                .players
                .iter()
                .filter_map(|mp| mp.map(|p| p.id))
                .collect();
        }
        let state_json = serde_json::to_string(&api_json::football_state_to_json(&self.state))
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        let events_json = serde_json::to_string(&events)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        Ok(JsonStepResult {
            state_json,
            events_json,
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
    pub fn set_players_left(&mut self, ids: Uint32Array) {
        self.state.players_left = Some(ids.as_ref().to_vec());
    }

    #[napi]
    pub fn join_player(&mut self, id: u32, team: i32) -> Result<()> {
        if team != 2 && team != 3 {
            return Err(Error::new(
                Status::InvalidArg,
                format!("team must be 2 or 3 for football, got `{team}`"),
            ));
        }
        let slot = if let Some(existing_idx) = self
            .state
            .players
            .iter()
            .position(|mp| matches!(mp, Some(p) if p.id == id))
        {
            existing_idx
        } else {
            id as usize
        };
        if slot >= self.players.len() {
            self.players.resize(slot + 1, None);
        }
        if slot >= self.state.players.len() {
            self.state.players.resize(slot + 1, None);
        }
        let player = Some(FootballPlayer { id, team });
        self.players[slot] = player;
        self.state.players[slot] = player;
        if !self.player_ids.contains(&id) {
            self.player_ids.push(id);
        }
        Ok(())
    }

    #[napi]
    pub fn step_compact(&mut self, actions: Uint8Array) -> Result<CompactFootballStepResult> {
        let raw = actions.as_ref();
        self.inputs_buf.clear();
        for (idx, mp) in self.state.players.iter().enumerate() {
            if mp.is_some() {
                let b = raw.get(idx).copied().unwrap_or(0);
                self.inputs_buf.insert(idx, FootballInput::from_bits(b));
            }
        }
        let had_left = self.state.players_left.is_some();
        let next = self
            .physics
            .step(&self.state, &self.inputs_buf)
            .map_err(|e| Error::new(Status::GenericFailure, e.to_string()))?;
        self.state = next;
        if had_left {
            self.players = self.state.players.clone();
            self.player_ids = self
                .state
                .players
                .iter()
                .filter_map(|mp| mp.map(|p| p.id))
                .collect();
        }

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
            let arena = api_json::parse_arena_or_raw_map_json(text)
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
