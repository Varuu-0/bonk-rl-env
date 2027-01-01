//! 1:1 port of `src/core/native-session.ts`.
//!
//! Owns native player IDs, spawn dealing, countdown (`ftu`), elimination,
//! team/FFA scoring, round-result delay (`fte`), round rollover (`rc`),
//! out-of-world death presentation, and compact checkpoints on top of a single
//! unified `ClassicWorld`.

use std::collections::{HashMap, HashSet};
use std::f64::consts::PI;
use std::fmt;
use std::sync::Arc;

use crate::classic_world::{
    CapZoneContact, CapZoneTeamGoal, ClassicDeath, ClassicMode, ClassicWorld, ClassicWorldOptions,
    CompiledMap, DeathCause, PhysicsDisc, PhysicsProjectile,
};
use crate::map_state::{
    create_cap_zones, AuthoredCapZone, CapZoneState, MapRuntimeState, NativeBody, NativeBodyType,
    NativeConstantForce, NativeFixture, NativeForceZone, NativeMapPhysics, NativeShape,
    NativeShapeBox, NativeShapeCircle, NativeShapePolygon, NativeSurface,
};
use crate::safe_trig::{safe_atan2, safe_cos, safe_sin};
use crate::spawns::{deal_native_spawns, NativeSpawn, NativeSpawnPlayer, NativeTeam};

const MAX_PLAYERS: usize = 1024;
const MAX_PLATFORMS: usize = 4096;
const RESULT_DELAY_TICKS: i32 = 90;
const DEATH_DISPLAY_MAX_FRAME: i32 = 90;
const DEFAULT_COUNTDOWN_TICKS: i32 = 90;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SessionError {
    InvalidInput(String),
    Disposed,
}

impl fmt::Display for SessionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            SessionError::InvalidInput(msg) => write!(f, "Invalid native session input: {msg}"),
            SessionError::Disposed => write!(f, "Native session has been disposed"),
        }
    }
}

impl std::error::Error for SessionError {}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct StaticArenaSettings {
    pub respawn: bool,
    pub no_collision: bool,
    pub fly: bool,
    pub quality: u8,
}

impl Default for StaticArenaSettings {
    fn default() -> Self {
        Self {
            respawn: false,
            no_collision: false,
            fly: false,
            quality: 2,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum StaticPlatformShape {
    Box { width: f64, height: f64 },
    Circle { radius: f64 },
    Polygon { vertices: Vec<[f64; 2]> },
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct StaticPlatformTransform {
    pub body_x: f64,
    pub body_y: f64,
    pub body_angle: f64,
    pub local_x: f64,
    pub local_y: f64,
    pub local_angle: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct StaticPlatform {
    pub id: u32,
    pub body_id: u32,
    pub shape: StaticPlatformShape,
    pub x: f64,
    pub y: f64,
    pub angle: f64,
    pub color: u32,
    pub friction: f64,
    pub restitution: f64,
    pub lethal: bool,
    pub no_grapple: bool,
    pub inner_grapple: bool,
    pub transform: Option<StaticPlatformTransform>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct StaticArena {
    pub ppm: f64,
    pub settings: StaticArenaSettings,
    pub spawns: Vec<NativeSpawn>,
    pub platforms: Vec<StaticPlatform>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct DynamicArena {
    pub ppm: f64,
    pub settings: StaticArenaSettings,
    pub spawns: Vec<NativeSpawn>,
    pub physics: NativeMapPhysics,
    pub cap_zones: Vec<AuthoredCapZone>,
}

#[derive(Clone, Debug, PartialEq)]
pub enum SessionArena {
    Static(StaticArena),
    Dynamic(DynamicArena),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SessionPlayer {
    pub id: u32,
    pub team: NativeTeam,
    pub spectator: bool,
    pub balance: i32,
}

#[derive(Clone, Debug)]
pub struct SessionOptions {
    pub arena: SessionArena,
    pub players: Vec<SessionPlayer>,
    pub seed: u64,
    pub teams_enabled: bool,
    pub rounds_to_win: i32,
    pub countdown_ticks: i32,
    pub mode: ClassicMode,
    /// Opt-in RL training fast path passed to `ClassicWorldOptions::rl_fast_cull`.
    /// Defaults to `false` (100% 0-bit parity).
    pub rl_fast_cull: bool,
}

impl SessionOptions {
    pub fn new(arena: SessionArena, players: Vec<SessionPlayer>, seed: u64) -> Self {
        Self {
            arena,
            players,
            seed,
            teams_enabled: false,
            rounds_to_win: 3,
            countdown_ticks: DEFAULT_COUNTDOWN_TICKS,
            mode: ClassicMode::Classic,
            rl_fast_cull: false,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct DiscDeath {
    pub i: usize,
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
    pub f: i32,
    /// Native cause: 1 lethal/arrow contact, 3 capture, 4 out of world.
    pub m: u8,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RoundResult {
    pub winner: Option<i32>,
    pub draw: bool,
    pub score: Option<i32>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SessionPhase {
    Countdown,
    Active,
    RoundResult,
}

#[derive(Clone, Debug, PartialEq)]
pub struct SessionEvents {
    pub deaths: Vec<DiscDeath>,
    pub respawns: Vec<usize>,
    pub round_result: Option<RoundResult>,
    pub last_round_result: Option<RoundResult>,
    pub new_round: bool,
    pub cap_zone_contacts: Vec<CapZoneContact>,
    pub cap_zone_team_goals: Vec<CapZoneTeamGoal>,
}

impl Default for SessionEvents {
    fn default() -> Self {
        Self {
            deaths: Vec::new(),
            respawns: Vec::new(),
            round_result: None,
            last_round_result: None,
            new_round: false,
            cap_zone_contacts: Vec::new(),
            cap_zone_team_goals: Vec::new(),
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct SessionSnapshot {
    pub tick: u64,
    pub round_tick: u64,
    pub seed: u64,
    pub ftu: i32,
    pub fte: i32,
    pub rl: u64,
    pub rc: u64,
    pub lscr: i32,
    pub winner: Option<i32>,
    pub draw: bool,
    pub scores: Vec<Option<i32>>,
    pub players: Vec<Option<SessionPlayer>>,
    pub discs: Vec<Option<PhysicsDisc>>,
    pub physics: NativeMapPhysics,
    pub cap_zones: Vec<CapZoneState>,
    pub projectiles: Vec<Option<PhysicsProjectile>>,
    pub disc_deaths: Vec<DiscDeath>,
    pub phase: SessionPhase,
    pub match_complete: bool,
    pub round_result: Option<RoundResult>,
    pub last_round_result: Option<RoundResult>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct SessionStep {
    pub state: SessionSnapshot,
    pub events: SessionEvents,
}

#[derive(Clone, Debug, PartialEq)]
pub struct SessionCheckpoint {
    pub round_seed: u64,
    pub seed: u64,
    pub discs: Vec<PhysicsDisc>,
    pub map_physics: NativeMapPhysics,
    pub cap_zones: Vec<CapZoneState>,
    pub projectiles: Vec<Option<PhysicsProjectile>>,
    pub deaths: Vec<DiscDeath>,
    pub ftu: i32,
    pub fte: i32,
    pub rl: u64,
    pub rc: u64,
    pub tick: u64,
    pub last_scorer: i32,
    pub scores: Vec<Option<i32>>,
    pub round_result: Option<RoundResult>,
    pub last_round_result: Option<RoundResult>,
    pub match_complete: bool,
    pub events: SessionEvents,
}

/// Converts a validated static arena into a normalized dynamic arena so all
/// Classic modes run through the single unified `ClassicWorld` backend.
/// Mirrors `staticArenaToDynamicArena` (`src/core/native-session.ts:563-654`).
pub fn static_arena_to_dynamic_arena(arena: &StaticArena) -> Result<DynamicArena, SessionError> {
    if !arena.ppm.is_finite() || arena.ppm < 2.0 || arena.ppm > 300.0 {
        return Err(SessionError::InvalidInput("arena.ppm must be in [2, 300]".into()));
    }
    if arena.settings.quality != 1 && arena.settings.quality != 2 {
        return Err(SessionError::InvalidInput(
            "arena.settings.quality must be 1 or 2".into(),
        ));
    }
    if arena.platforms.len() > MAX_PLATFORMS {
        return Err(SessionError::InvalidInput(format!(
            "arena.platforms must have at most {MAX_PLATFORMS} entries"
        )));
    }

    let mut seen_platform_ids = HashSet::with_capacity(arena.platforms.len());
    let mut body_transforms: HashMap<u32, [f64; 3]> = HashMap::new();
    let mut body_index_by_id: HashMap<u32, usize> = HashMap::new();

    let mut shapes: Vec<Option<NativeShape>> = Vec::with_capacity(arena.platforms.len());
    let mut fixtures: Vec<Option<NativeFixture>> = Vec::with_capacity(arena.platforms.len());
    let mut bodies: Vec<Option<NativeBody>> = Vec::new();
    let mut bro: Vec<usize> = Vec::new();

    for (i, p) in arena.platforms.iter().enumerate() {
        if !seen_platform_ids.insert(p.id) {
            return Err(SessionError::InvalidInput(format!(
                "arena.platforms[{i}] has duplicate fixture ID {}",
                p.id
            )));
        }
        if !p.x.is_finite()
            || !p.y.is_finite()
            || !p.angle.is_finite()
            || !p.friction.is_finite()
            || !p.restitution.is_finite()
        {
            return Err(SessionError::InvalidInput(format!(
                "arena.platforms[{i}] contains non-finite field"
            )));
        }
        let body_tf = match p.transform {
            Some(tf) => {
                if !tf.body_x.is_finite()
                    || !tf.body_y.is_finite()
                    || !tf.body_angle.is_finite()
                    || !tf.local_x.is_finite()
                    || !tf.local_y.is_finite()
                    || !tf.local_angle.is_finite()
                {
                    return Err(SessionError::InvalidInput(format!(
                        "arena.platforms[{i}] transform contains non-finite field"
                    )));
                }
                [tf.body_x, tf.body_y, tf.body_angle]
            }
            None => [p.x, p.y, p.angle],
        };
        if let Some(prev) = body_transforms.get(&p.body_id) {
            if *prev != body_tf {
                return Err(SessionError::InvalidInput(format!(
                    "arena.platforms[{i}] disagrees with the static transform for shared body {}",
                    p.body_id
                )));
            }
        } else {
            body_transforms.insert(p.body_id, body_tf);
        }

        let body_idx = match body_index_by_id.get(&p.body_id).copied() {
            Some(idx) => idx,
            None => {
                let idx = bodies.len();
                body_index_by_id.insert(p.body_id, idx);
                bro.push(idx);
                let (bx, by, ba) = match p.transform {
                    Some(tf) => (tf.body_x, tf.body_y, tf.body_angle),
                    None => (p.x, p.y, 0.0),
                };
                bodies.push(Some(NativeBody {
                    s: NativeSurface {
                        body_type: NativeBodyType::Static,
                        n: format!("static-{}", p.body_id),
                        fric: p.friction,
                        fricp: false,
                        re: p.restitution,
                        de: 1.0,
                        ld: 0.0,
                        ad: 0.0,
                        fr: false,
                        bu: false,
                        f_c: 1,
                        f_p: true,
                        f_1: true,
                        f_2: true,
                        f_3: true,
                        f_4: true,
                    },
                    p: [bx, by],
                    a: ba,
                    lv: [0.0, 0.0],
                    av: 0.0,
                    cf: NativeConstantForce {
                        x: 0.0,
                        y: 0.0,
                        ct: 0.0,
                        w: true,
                    },
                    fz: NativeForceZone::default(),
                    fx: Vec::new(),
                }));
                idx
            }
        };

        let body = bodies[body_idx].as_mut().unwrap();
        let (local_c, local_a) = match p.transform {
            Some(tf) => ([tf.local_x, tf.local_y], tf.local_angle),
            None => ([p.x - body.p[0], p.y - body.p[1]], p.angle - body.a),
        };

        let shape_idx = shapes.len();
        let shape = match &p.shape {
            StaticPlatformShape::Circle { radius } => {
                if !radius.is_finite() || *radius <= 0.0 {
                    return Err(SessionError::InvalidInput(format!(
                        "arena.platforms[{i}].radius must be finite and positive"
                    )));
                }
                NativeShape::Circle(NativeShapeCircle {
                    r: *radius,
                    c: local_c,
                    a: 0.0,
                    sk: false,
                })
            }
            StaticPlatformShape::Polygon { vertices } => {
                for (vi, v) in vertices.iter().enumerate() {
                    if !v[0].is_finite() || !v[1].is_finite() {
                        return Err(SessionError::InvalidInput(format!(
                            "arena.platforms[{i}].vertices[{vi}] must be finite"
                        )));
                    }
                }
                NativeShape::Polygon(NativeShapePolygon {
                    v: vertices.clone(),
                    c: local_c,
                    a: local_a,
                    s: 1.0,
                    sk: false,
                })
            }
            StaticPlatformShape::Box { width, height } => {
                if !width.is_finite() || !height.is_finite() || *width <= 0.0 || *height <= 0.0 {
                    return Err(SessionError::InvalidInput(format!(
                        "arena.platforms[{i}] dimensions must be finite and positive"
                    )));
                }
                NativeShape::Box(NativeShapeBox {
                    w: *width,
                    h: *height,
                    c: local_c,
                    a: local_a,
                    sk: false,
                })
            }
        };
        shapes.push(Some(shape));

        let fx_idx = fixtures.len();
        fixtures.push(Some(NativeFixture {
            sh: shape_idx,
            n: format!("fx-{i}"),
            fr: Some(p.friction),
            fp: Some(false),
            re: Some(p.restitution),
            de: None,
            f: 0,
            d: p.lethal,
            np: false,
            ng: p.no_grapple,
            ig: p.inner_grapple,
        }));
        body.fx.push(fx_idx);
    }

    Ok(DynamicArena {
        ppm: arena.ppm,
        settings: arena.settings,
        spawns: arena.spawns.clone(),
        physics: NativeMapPhysics {
            ftu: None,
            ppm: arena.ppm,
            shapes,
            fixtures,
            bodies,
            joints: Vec::new(),
            bro,
            ss: Vec::new(),
        },
        cap_zones: Vec::new(),
    })
}

fn validate_spawns(spawns: &[NativeSpawn]) -> Result<(), SessionError> {
    if spawns.is_empty() || spawns.len() > 1024 {
        return Err(SessionError::InvalidInput(
            "arena.spawns must contain 1..1024 entries".into(),
        ));
    }
    for (i, s) in spawns.iter().enumerate() {
        if !s.x.is_finite() || !s.y.is_finite() || !s.xv.is_finite() || !s.yv.is_finite() {
            return Err(SessionError::InvalidInput(format!(
                "arena.spawns[{i}] contains non-finite field"
            )));
        }
    }
    Ok(())
}

fn validate_dynamic_arena(arena: &DynamicArena) -> Result<(), SessionError> {
    if !arena.ppm.is_finite() || arena.ppm < 2.0 || arena.ppm > 300.0 {
        return Err(SessionError::InvalidInput("arena.ppm must be in [2, 300]".into()));
    }
    if arena.settings.quality != 1 && arena.settings.quality != 2 {
        return Err(SessionError::InvalidInput(
            "arena.settings.quality must be 1 or 2".into(),
        ));
    }
    validate_spawns(&arena.spawns)?;
    for (i, cz) in arena.cap_zones.iter().enumerate() {
        if cz.ty < 1 || cz.ty > 5 {
            return Err(SessionError::InvalidInput(format!(
                "arena.cap_zones[{i}].ty must be in [1, 5]"
            )));
        }
        if !cz.l.is_finite() || cz.l < 0.0 {
            return Err(SessionError::InvalidInput(format!(
                "arena.cap_zones[{i}].l must be finite and nonnegative"
            )));
        }
    }
    Ok(())
}

fn death_from_physics(death: &ClassicDeath, ppm: f64) -> DiscDeath {
    let m: u8 = match death.cause {
        DeathCause::OutOfWorld => 4,
        DeathCause::Capture => 3,
        DeathCause::LethalContact | DeathCause::Arrow => 1,
    };
    let mut x = death.x;
    let mut y = death.y;
    let mut xv = death.xv;
    let mut yv = death.yv;
    if m == 4 {
        // Native out-of-world death presentation clamps to the map rectangle
        // and launches inward (src/core/native-session.ts:539-555).
        let min_x = 1.0 / ppm;
        let min_y = 1.0 / ppm;
        let max_x = 729.0 / ppm;
        let max_y = 499.0 / ppm;
        let body_x = x;
        let body_y = y;
        x = body_x.max(min_x).min(max_x);
        y = body_y.max(min_y).min(max_y);
        let angle = if x == min_x && y == max_y {
            -PI / 4.0 + 0.25
        } else if x == max_x && y == max_y {
            (-3.0 * PI) / 4.0 - 0.25
        } else {
            safe_atan2(y - body_y, x - body_x)
        };
        xv = safe_cos(angle) * 20.0;
        yv = safe_sin(angle) * 20.0;
    }
    DiscDeath {
        i: death.id,
        x,
        y,
        xv,
        yv,
        f: 0,
        m,
    }
}

pub struct NativeSession {
    arena: Arc<DynamicArena>,
    players: Vec<SessionPlayer>,
    spawn_players: Vec<NativeSpawnPlayer>,
    roster: Vec<Option<SessionPlayer>>,
    roster_ids: HashSet<usize>,
    teams: HashMap<usize, i32>,
    balances: HashMap<usize, f64>,
    teams_vec: Vec<i32>,
    balances_vec: Vec<f64>,
    compact_options: ClassicWorldOptions,
    compact_deaths: Vec<ClassicDeath>,
    active_ids: Vec<usize>,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
    mode: ClassicMode,

    round_seed: u64,
    seed: u64,
    discs: Vec<PhysicsDisc>,
    /// Full mutable map physics used by non-pooled sessions (TS/N-API/replays).
    /// `None` on pooled RL sessions, which share immutable geometry via `self.arena`
    /// and store only compact mutable `map_state`.
    map_physics: Option<NativeMapPhysics>,
    /// Compact mutable map state used by pooled RL sessions.
    map_state: Option<MapRuntimeState>,
    cap_zones: Vec<CapZoneState>,
    projectiles: Vec<Option<PhysicsProjectile>>,
    deaths: Vec<DiscDeath>,
    ftu: i32,
    fte: i32,
    rl: u64,
    rc: u64,
    tick: u64,
    last_scorer: i32,
    scores: Vec<Option<i32>>,
    round_result: Option<RoundResult>,
    last_round_result: Option<RoundResult>,
    match_complete: bool,
    disposed: bool,
    events: SessionEvents,

    world: Option<ClassicWorld>,
    compiled_map: Option<Arc<CompiledMap>>,
    joints_dirty: bool,
}

impl NativeSession {
    pub fn new(options: SessionOptions) -> Result<Self, SessionError> {
        Self::new_inner(options, Some(ClassicWorld::new()), None)
    }

    /// Creates a lightweight session without an embedded `ClassicWorld`, intended for
    /// batched RL pools (`bonk-py`) that pass a per-worker `ClassicWorld` into
    /// `step_compact_with_world` and share read-only `Arc<CompiledMap>` across envs.
    pub fn new_pooled(
        options: SessionOptions,
        compiled_map: Option<Arc<CompiledMap>>,
    ) -> Result<Self, SessionError> {
        Self::new_inner(options, None, compiled_map)
    }

    /// Resolves and validates a `SessionArena` into an immutable `DynamicArena`
    /// that can be shared across many pooled sessions via `Arc`.
    pub fn resolve_arena(arena: &SessionArena) -> Result<DynamicArena, SessionError> {
        match arena {
            SessionArena::Dynamic(d) => {
                validate_dynamic_arena(d)?;
                Ok(d.clone())
            }
            SessionArena::Static(s) => {
                validate_spawns(&s.spawns)?;
                static_arena_to_dynamic_arena(s)
            }
        }
    }

    /// Creates a lightweight pooled session sharing both `Arc<DynamicArena>` and
    /// `Arc<CompiledMap>` across many concurrent envs on the same map.
    pub fn new_pooled_arc(
        options: SessionOptions,
        arena: Arc<DynamicArena>,
        compiled_map: Option<Arc<CompiledMap>>,
    ) -> Result<Self, SessionError> {
        Self::new_with_arena_arc(options, arena, None, compiled_map)
    }

    fn new_inner(
        options: SessionOptions,
        world: Option<ClassicWorld>,
        compiled_map: Option<Arc<CompiledMap>>,
    ) -> Result<Self, SessionError> {
        let arena = Self::resolve_arena(&options.arena)?;
        Self::new_with_arena_arc(options, Arc::new(arena), world, compiled_map)
    }

    fn new_with_arena_arc(
        options: SessionOptions,
        arena: Arc<DynamicArena>,
        world: Option<ClassicWorld>,
        compiled_map: Option<Arc<CompiledMap>>,
    ) -> Result<Self, SessionError> {

        if options.players.is_empty() || options.players.len() > MAX_PLAYERS {
            return Err(SessionError::InvalidInput(format!(
                "players must contain 1..={MAX_PLAYERS} entries"
            )));
        }
        if options.seed > u32::MAX as u64 {
            return Err(SessionError::InvalidInput(format!(
                "seed must be in [0, {}]",
                u32::MAX
            )));
        }
        if !((1..=9).contains(&options.rounds_to_win) || options.rounds_to_win == 999) {
            return Err(SessionError::InvalidInput(
                "rounds_to_win must be in [1, 9] or 999".into(),
            ));
        }
        if !matches!(options.countdown_ticks, 5 | 60 | 90) {
            return Err(SessionError::InvalidInput(
                "countdown_ticks must be 5, 60, or 90".into(),
            ));
        }

        let mut max_id = 0usize;
        let mut roster_ids = HashSet::with_capacity(options.players.len());
        let mut teams = HashMap::with_capacity(options.players.len());
        let mut balances = HashMap::with_capacity(options.players.len());
        let mut active_ids = Vec::with_capacity(options.players.len());
        let mut active_teams = HashSet::new();
        let mut spawn_players = Vec::with_capacity(options.players.len());

        for p in &options.players {
            let id = p.id as usize;
            if !roster_ids.insert(id) {
                return Err(SessionError::InvalidInput(format!(
                    "duplicate player id {}",
                    p.id
                )));
            }
            if !(-100..=100).contains(&p.balance) {
                return Err(SessionError::InvalidInput(format!(
                    "player {}.balance must be in [-100, 100]",
                    p.id
                )));
            }
            if id > max_id {
                max_id = id;
            }
            let team_num = p.team as i32;
            teams.insert(id, team_num);
            balances.insert(id, p.balance as f64);
            spawn_players.push(NativeSpawnPlayer {
                id: p.id,
                team: p.team,
                spectator: p.spectator,
            });
            if !p.spectator && team_num >= 1 && (!options.teams_enabled || team_num >= 2) {
                active_ids.push(id);
                active_teams.insert(team_num);
            }
        }
        if active_ids.is_empty() {
            return Err(SessionError::InvalidInput(
                "at least one active non-spectator player is required".into(),
            ));
        }
        if options.teams_enabled && active_teams.len() < 2 {
            return Err(SessionError::InvalidInput(
                "team matches require at least two teams".into(),
            ));
        }

        let mut roster: Vec<Option<SessionPlayer>> = vec![None; max_id + 1];
        for p in &options.players {
            roster[p.id as usize] = Some(p.clone());
        }

        let scores_len = if options.teams_enabled {
            active_teams.iter().copied().max().unwrap_or(0) as usize + 1
        } else {
            max_id + 1
        };
        let mut scores: Vec<Option<i32>> = vec![None; scores_len];
        if options.teams_enabled {
            for &team in &active_teams {
                scores[team as usize] = Some(0);
            }
        } else {
            for p in &options.players {
                scores[p.id as usize] = Some(0);
            }
        }

        let mut teams_vec = vec![1i32; max_id + 1];
        let mut balances_vec = vec![0.0f64; max_id + 1];
        for p in &options.players {
            let id = p.id as usize;
            teams_vec[id] = p.team as i32;
            balances_vec[id] = p.balance as f64;
        }
        let compact_options = ClassicWorldOptions {
            mode: options.mode,
            fly: arena.settings.fly,
            no_collision: arena.settings.no_collision,
            team_collision: options.teams_enabled,
            respawn: arena.settings.respawn,
            radial_bounds: true,
            rl_fast_cull: options.rl_fast_cull,
            quality: arena.settings.quality,
            delta_ms: 30.0,
            step_scale: 1,
            teams: HashMap::new(),
            balances: HashMap::new(),
        };

        let is_pooled = world.is_none();
        let (initial_physics, initial_state) = if is_pooled {
            (None, Some(MapRuntimeState::from_physics(&arena.physics)))
        } else {
            (Some(arena.physics.clone()), None)
        };
        let mut session = Self {
            arena,
            players: options.players,
            spawn_players,
            roster,
            roster_ids,
            teams,
            balances,
            teams_vec,
            balances_vec,
            compact_options,
            compact_deaths: Vec::new(),
            active_ids,
            teams_enabled: options.teams_enabled,
            rounds_to_win: options.rounds_to_win,
            countdown_ticks: options.countdown_ticks,
            mode: options.mode,
            round_seed: options.seed,
            seed: options.seed,
            discs: Vec::new(),
            map_physics: initial_physics,
            map_state: initial_state,
            cap_zones: Vec::new(),
            projectiles: Vec::new(),
            deaths: Vec::new(),
            ftu: options.countdown_ticks,
            fte: -1,
            rl: 0,
            rc: 0,
            tick: 0,
            last_scorer: -1,
            scores,
            round_result: None,
            last_round_result: None,
            match_complete: false,
            disposed: false,
            events: SessionEvents::default(),
            world,
            compiled_map,
            joints_dirty: false,
        };
        session.plan_round(true)?;
        Ok(session)
    }

    fn plan_round(&mut self, initial: bool) -> Result<(), SessionError> {
        let plan = deal_native_spawns(
            &self.arena.spawns,
            &self.spawn_players,
            self.round_seed,
            self.teams_enabled,
        );
        self.seed = plan.seed;
        let initial_energy = match self.mode {
            ClassicMode::Arrow => 750.0,
            ClassicMode::ArrowDeath => 500.0,
            _ => 1000.0,
        };
        self.discs = plan
            .assignments
            .iter()
            .map(|a| PhysicsDisc {
                id: a.player_id as usize,
                x: a.x,
                y: a.y,
                xv: a.xv,
                yv: a.yv,
                sx: a.x,
                sy: a.y,
                sxv: a.xv,
                syv: a.yv,
                angle: 0.0,
                angular_velocity: 0.0,
                radius: 1.0,
                energy: initial_energy,
                heavy: false,
                alive: true,
                lhid: -1,
                lht: 0,
                ni: false,
                ds: 0,
                da: 270.0,
                vt: 0,
                swing: None,
            })
            .collect();
        if self.discs.is_empty() {
            return Err(SessionError::InvalidInput(
                "arena cannot spawn any active roster member".into(),
            ));
        }

        let countdown = if initial {
            self.countdown_ticks
        } else {
            DEFAULT_COUNTDOWN_TICKS
        };
        if let Some(ref mut st) = self.map_state {
            st.reset_from_physics(&self.arena.physics);
            st.ftu = Some(countdown);
        } else {
            let mut mp = self.arena.physics.clone();
            mp.ftu = Some(countdown);
            self.map_physics = Some(mp);
        }
        if let Some(ref mut world) = self.world {
            world.invalidate_shape_cache();
        }
        self.joints_dirty = false;
        self.cap_zones = create_cap_zones(&self.arena.cap_zones, &self.arena.physics);
        self.projectiles.clear();
        self.deaths.clear();
        self.ftu = countdown;
        self.fte = -1;
        self.rl = 0;
        self.round_result = None;
        if initial {
            self.last_round_result = None;
        }
        Ok(())
    }

    fn sparse_discs(&self) -> Vec<Option<PhysicsDisc>> {
        let max_id = self.discs.iter().map(|d| d.id).max().unwrap_or(0);
        if self.discs.is_empty() {
            return Vec::new();
        }
        let mut out = vec![None; max_id + 1];
        for d in &self.discs {
            out[d.id] = Some(d.clone());
        }
        out
    }

    pub fn state(&self) -> SessionSnapshot {
        let phase = if self.fte >= 0 {
            SessionPhase::RoundResult
        } else if self.ftu == -1 {
            SessionPhase::Active
        } else {
            SessionPhase::Countdown
        };
        let projectiles = if self.mode.is_arrow() {
            self.projectiles.clone()
        } else {
            Vec::new()
        };
        SessionSnapshot {
            tick: self.tick,
            round_tick: self.rl,
            seed: self.seed,
            ftu: self.ftu,
            fte: self.fte,
            rl: self.rl,
            rc: self.rc,
            lscr: self.last_scorer,
            winner: self.round_result.and_then(|r| r.winner),
            draw: self.round_result.map(|r| r.draw).unwrap_or(false),
            scores: self.scores.clone(),
            players: self.roster.clone(),
            discs: self.sparse_discs(),
            physics: self.snapshot_physics(),
            cap_zones: self.cap_zones.clone(),
            projectiles,
            disc_deaths: self.deaths.clone(),
            phase,
            match_complete: self.match_complete,
            round_result: self.round_result,
            last_round_result: self.last_round_result,
        }
    }

    pub fn events(&self) -> SessionEvents {
        self.events.clone()
    }

    fn resolve_round(&mut self, entry_count: usize, init_team_mask: u32) -> (bool, Option<i32>) {
        if self.fte >= 0 {
            return (false, None);
        }
        let mut survivor_count = 0usize;
        let mut last_winner = -1i32;
        let mut last_team = -1i32;
        let mut surviving_team_mask = 0u32;
        for d in &self.discs {
            if !d.alive {
                continue;
            }
            survivor_count += 1;
            last_winner = d.id as i32;
            let t = self.teams_vec.get(d.id).copied().unwrap_or(1);
            last_team = t;
            if (0..32).contains(&t) {
                surviving_team_mask |= 1u32 << t;
            }
        }
        let mut game_end = false;
        let mut win = false;
        let mut winner = -1i32;
        if !self.teams_enabled {
            if survivor_count == 1 && entry_count > 1 {
                game_end = true;
                win = true;
                winner = last_winner;
            } else if survivor_count == 0 && entry_count >= 1 {
                game_end = true;
            }
        } else {
            let surv_teams = surviving_team_mask.count_ones();
            let init_teams = init_team_mask.count_ones();
            if surv_teams == 1 && init_teams > 1 {
                game_end = true;
                win = true;
                winner = last_team;
            } else if surv_teams == 0 && init_teams >= 1 {
                game_end = true;
            }
        }
        if !game_end {
            return (false, None);
        }
        if win {
            let idx = winner as usize;
            if idx >= self.scores.len() {
                self.scores.resize(idx + 1, None);
            }
            let next = self.scores[idx].unwrap_or(0) + 1;
            self.scores[idx] = Some(next);
            self.last_scorer = winner;
        } else {
            self.last_scorer = -1;
        }
        self.fte = RESULT_DELAY_TICKS;
        let result = RoundResult {
            winner: if win { Some(winner) } else { None },
            draw: !win,
            score: if win {
                self.scores[winner as usize]
            } else {
                None
            },
        };
        self.round_result = Some(result);
        self.last_round_result = Some(result);
        if win && self.scores[winner as usize].unwrap_or(0) >= self.rounds_to_win {
            self.match_complete = true;
        }
        (true, result.winner)
    }

    fn complete_round(&mut self, entry_discs: &[PhysicsDisc]) {
        let mut init_mask = 0u32;
        if self.teams_enabled {
            for d in entry_discs {
                let t = self.teams_vec.get(d.id).copied().unwrap_or(1);
                if (0..32).contains(&t) {
                    init_mask |= 1u32 << t;
                }
            }
        }
        self.resolve_round(entry_discs.len(), init_mask);
    }

    fn advance(&mut self, inputs: &HashMap<usize, u8>) -> Result<(), SessionError> {
        if self.match_complete {
            return Ok(());
        }
        if self.fte == 0 {
            // Native rolls over on fte === 0 using the current `seed` without
            // running a physics solver step.
            self.rc += 1;
            self.round_seed = self.seed;
            self.plan_round(false)?;
            self.tick += 1;
            self.events = SessionEvents {
                last_round_result: self.last_round_result,
                new_round: true,
                ..Default::default()
            };
            return Ok(());
        }

        let entry_ftu = self.ftu;
        let max_bits = match self.mode {
            ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath => 63u8,
            _ => 31u8,
        };
        for (&id, &bits) in inputs {
            if !self.roster_ids.contains(&id) {
                return Err(SessionError::InvalidInput(format!(
                    "inputs contains unknown player {id}"
                )));
            }
            if bits > max_bits {
                return Err(SessionError::InvalidInput(format!(
                    "inputs[{id}] must be in [0, {max_bits}]"
                )));
            }
        }

        let previous_discs = self.discs.clone();
        let live: Vec<&PhysicsDisc> = previous_discs.iter().filter(|d| d.alive).collect();
        let mut normalized: HashMap<usize, u8> = HashMap::with_capacity(live.len());
        for d in &live {
            normalized.insert(d.id, *inputs.get(&d.id).unwrap_or(&0));
        }

        let max_live_id = live.iter().map(|d| d.id).max().unwrap_or(0);
        let mut sparse_discs: Vec<Option<PhysicsDisc>> = if live.is_empty() {
            Vec::new()
        } else {
            vec![None; max_live_id + 1]
        };
        for d in &live {
            sparse_discs[d.id] = Some((*d).clone());
        }

        let mp = self.map_physics.as_mut().ok_or_else(|| {
            SessionError::InvalidInput(
                "pooled NativeSession has no owned ClassicWorld; use step_compact_with_world".into(),
            )
        })?;
        mp.ftu = Some(entry_ftu);
        let step_options = ClassicWorldOptions {
            mode: self.mode,
            fly: self.arena.settings.fly,
            no_collision: self.arena.settings.no_collision,
            team_collision: self.teams_enabled,
            respawn: self.arena.settings.respawn,
            radial_bounds: true,
            rl_fast_cull: self.compact_options.rl_fast_cull,
            quality: self.arena.settings.quality,
            delta_ms: 30.0,
            step_scale: 1,
            teams: self.teams.clone(),
            balances: self.balances.clone(),
        };
        let input_projectiles = if self.mode.is_arrow() {
            self.projectiles.as_slice()
        } else {
            &[]
        };

        let world_res = self
            .world
            .as_mut()
            .ok_or_else(|| {
                SessionError::InvalidInput(
                    "pooled NativeSession has no owned ClassicWorld; use step_compact_with_world".into(),
                )
            })?
            .step(
                mp,
            &sparse_discs,
            &normalized,
            input_projectiles,
            &self.cap_zones,
            &step_options,
        );
        self.map_physics = Some(world_res.physics);
        self.cap_zones = world_res.cap_zones;
        self.projectiles = if self.mode.is_arrow() {
            world_res.projectiles
        } else {
            Vec::new()
        };
        self.discs = world_res.discs.into_iter().flatten().collect();

        let death_records: Vec<DiscDeath> = world_res
            .deaths
            .iter()
            .map(|d| death_from_physics(d, self.arena.ppm))
            .collect();

        let mut next_deaths: Vec<DiscDeath> = self
            .deaths
            .iter()
            .filter(|d| d.f <= DEATH_DISPLAY_MAX_FRAME)
            .map(|d| DiscDeath { f: d.f + 1, ..*d })
            .collect();
        next_deaths.extend_from_slice(&death_records);
        self.deaths = next_deaths;

        self.ftu = if entry_ftu > -1 {
            entry_ftu - 1
        } else {
            entry_ftu
        };
        self.rl += 1;
        self.tick += 1;
        if self.fte >= 0 {
            self.fte -= 1;
        } else {
            self.complete_round(&previous_discs);
        }
        let respawns: Vec<usize> = self.discs.iter().filter(|d| d.ni).map(|d| d.id).collect();
        self.events = SessionEvents {
            deaths: death_records,
            respawns,
            round_result: if self.fte == RESULT_DELAY_TICKS {
                self.round_result
            } else {
                None
            },
            last_round_result: self.last_round_result,
            new_round: false,
            cap_zone_contacts: world_res.cap_zone_contacts,
            cap_zone_team_goals: world_res.cap_zone_team_goals,
        };
        Ok(())
    }

    pub fn step(&mut self, inputs: &HashMap<usize, u8>) -> Result<SessionSnapshot, SessionError> {
        Ok(self.step_with_events(inputs)?.state)
    }

    pub fn discs_slice(&self) -> &[PhysicsDisc] {
        &self.discs
    }

    #[inline]
    pub fn arena_ref(&self) -> &DynamicArena {
        &self.arena
    }

    #[inline]
    pub fn map_runtime_state(&self) -> Option<&MapRuntimeState> {
        self.map_state.as_ref()
    }

    #[inline]
    pub fn cap_zones_slice(&self) -> &[CapZoneState] {
        &self.cap_zones
    }

    #[inline]
    pub fn projectiles_slice(&self) -> &[Option<PhysicsProjectile>] {
        &self.projectiles
    }

    #[inline]
    pub fn ftu(&self) -> i32 {
        self.ftu
    }

    #[inline]
    pub fn fte(&self) -> i32 {
        self.fte
    }

    pub fn tick(&self) -> u64 {
        self.tick
    }

    pub fn match_complete(&self) -> bool {
        self.match_complete
    }

    /// Resets this session back to tick 0 with `seed` in place, reusing all existing
    /// buffers (`discs`, `map_state`, `cap_zones`, `projectiles`, `scores`, roster) with
    /// zero session reallocation and exact 0-bit parity with constructing a fresh session.
    pub fn reset_in_place(&mut self, seed: u64) -> Result<(), SessionError> {
        if self.disposed {
            return Err(SessionError::Disposed);
        }
        let s = seed & (u32::MAX as u64);
        self.seed = s;
        self.round_seed = s;
        self.rc = 0;
        self.tick = 0;
        self.last_scorer = -1;
        self.round_result = None;
        self.last_round_result = None;
        self.match_complete = false;
        self.events = SessionEvents::default();
        for score in &mut self.scores {
            if score.is_some() {
                *score = Some(0);
            }
        }
        self.compact_deaths.clear();
        self.plan_round(true)?;
        Ok(())
    }

    /// Removes disconnected players immediately from the live disc table, active roster, and
    /// scores (matching `alpha2s` `adminInputs.playersLeft`).
    pub fn disconnect_players(&mut self, ids: &[u32]) {
        if self.disposed || ids.is_empty() {
            return;
        }
        for &id in ids {
            let uid = id as usize;
            self.discs.retain(|d| d.id != uid);
            self.players.retain(|p| p.id != id);
            self.spawn_players.retain(|p| p.id != id);
            self.roster_ids.remove(&uid);
            self.active_ids.retain(|&aid| aid != uid);
            if uid < self.roster.len() {
                self.roster[uid] = None;
            }
            if uid < self.scores.len() {
                self.scores[uid] = None;
            }
        }
    }

    /// Registers a joining or reconnecting player in the session roster with score `0`
    /// (matching `alpha2s` `adminInputs.playersJoined`). Does not spawn a disc mid-round; the
    /// player spawns on the next `plan_round`.
    pub fn join_player(&mut self, player: SessionPlayer) -> Result<(), SessionError> {
        if self.disposed {
            return Err(SessionError::Disposed);
        }
        let uid = player.id as usize;
        if uid >= MAX_PLAYERS {
            return Err(SessionError::InvalidInput(format!(
                "player.id must be < {MAX_PLAYERS}"
            )));
        }
        if !(-100..=100).contains(&player.balance) {
            return Err(SessionError::InvalidInput(
                "player.balance must be in [-100, 100]".into(),
            ));
        }
        let pid = player.id;
        let team = player.team;
        let spectator = player.spectator;
        let bal_f64 = player.balance as f64;
        if let Some(existing) = self.players.iter_mut().find(|p| p.id == pid) {
            *existing = player.clone();
        } else {
            self.players.push(player.clone());
        }
        let sp = NativeSpawnPlayer {
            id: pid,
            team,
            spectator,
        };
        if let Some(existing) = self.spawn_players.iter_mut().find(|p| p.id == pid) {
            *existing = sp;
        } else {
            self.spawn_players.push(sp);
        }
        if uid >= self.roster.len() {
            self.roster.resize(uid + 1, None);
        }
        if uid >= self.scores.len() {
            self.scores.resize(uid + 1, None);
        }
        if uid >= self.teams_vec.len() {
            self.teams_vec.resize(uid + 1, 1);
        }
        if uid >= self.balances_vec.len() {
            self.balances_vec.resize(uid + 1, 0.0);
        }
        self.roster[uid] = Some(player);
        self.roster_ids.insert(uid);
        let is_active = !spectator && team != NativeTeam::Spectator;
        if is_active {
            if !self.active_ids.contains(&uid) {
                self.active_ids.push(uid);
            }
        } else {
            self.active_ids.retain(|&aid| aid != uid);
        }
        let team_i32 = team as i32;
        self.teams.insert(uid, team_i32);
        self.balances.insert(uid, bal_f64);
        self.teams_vec[uid] = team_i32;
        self.balances_vec[uid] = bal_f64;
        self.compact_options.teams.insert(uid, team_i32);
        self.compact_options.balances.insert(uid, bal_f64);
        self.scores[uid] = Some(0);
        Ok(())
    }

    /// Zero-snapshot-clone hot path for batched RL stepping (`bonk-py`).
    /// Keeps exact IEEE-754 bit parity with `step_with_events`.
    pub fn step_compact(
        &mut self,
        actions: &[u8],
        out_deaths: &mut Vec<usize>,
    ) -> Result<(bool, Option<i32>), SessionError> {
        let mut owned = self.world.take().ok_or_else(|| {
            SessionError::InvalidInput(
                "pooled NativeSession has no owned ClassicWorld; use step_compact_with_world".into(),
            )
        })?;
        let res = self.step_compact_with_world(actions, out_deaths, &mut owned);
        self.world = Some(owned);
        res
    }

    /// Steps this session using an external reusable per-worker `ClassicWorld` arena
    /// and this session's shared read-only `Arc<CompiledMap>` (when available).
    /// Keeps exact IEEE-754 bit parity with `step_compact` / `step_with_events`.
    pub fn step_compact_with_world(
        &mut self,
        actions: &[u8],
        out_deaths: &mut Vec<usize>,
        world: &mut ClassicWorld,
    ) -> Result<(bool, Option<i32>), SessionError> {
        if self.disposed {
            return Err(SessionError::Disposed);
        }
        out_deaths.clear();
        if self.match_complete {
            return Ok((false, None));
        }
        if self.fte == 0 {
            self.rc += 1;
            self.round_seed = self.seed;
            self.plan_round(false)?;
            self.tick += 1;
            return Ok((false, None));
        }

        let entry_ftu = self.ftu;
        let max_bits = match self.mode {
            ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath => 63u8,
            _ => 31u8,
        };
        for (pid, &bits) in actions.iter().enumerate() {
            if bits > max_bits {
                return Err(SessionError::InvalidInput(format!(
                    "inputs[{pid}] must be in [0, {max_bits}]"
                )));
            }
        }

        let entry_count = self.discs.len();
        let mut init_team_mask = 0u32;
        if self.teams_enabled {
            for d in &self.discs {
                let t = self.teams_vec.get(d.id).copied().unwrap_or(1);
                if (0..32).contains(&t) {
                    init_team_mask |= 1u32 << t;
                }
            }
        }

        let compiled_opt = if self.joints_dirty {
            None
        } else {
            self.compiled_map.as_ref()
        };
        if let Some(ref mut st) = self.map_state {
            st.ftu = Some(entry_ftu);
            world.step_in_place_raw_split(
                &self.arena.physics,
                st,
                &mut self.discs,
                actions,
                &mut self.projectiles,
                &mut self.cap_zones,
                &self.teams_vec,
                &self.balances_vec,
                &self.compact_options,
                &mut self.compact_deaths,
                self.joints_dirty,
                compiled_opt,
            );
        } else if let Some(ref mut mp) = self.map_physics {
            mp.ftu = Some(entry_ftu);
            world.step_in_place_raw_shared(
                mp,
                &mut self.discs,
                actions,
                &mut self.projectiles,
                &mut self.cap_zones,
                &self.teams_vec,
                &self.balances_vec,
                &self.compact_options,
                &mut self.compact_deaths,
                self.joints_dirty,
                compiled_opt,
            );
        }
        if !world.last_broken_joints_empty() {
            self.joints_dirty = true;
        }

        for d in &self.compact_deaths {
            out_deaths.push(d.id);
        }

        self.ftu = if entry_ftu > -1 {
            entry_ftu - 1
        } else {
            entry_ftu
        };
        self.rl += 1;
        self.tick += 1;

        let (round_ended, winner_out) = if self.fte >= 0 {
            self.fte -= 1;
            (false, None)
        } else {
            self.resolve_round(entry_count, init_team_mask)
        };
        Ok((round_ended, winner_out))
    }

    pub fn step_with_events(
        &mut self,
        inputs: &HashMap<usize, u8>,
    ) -> Result<SessionStep, SessionError> {
        if self.disposed {
            return Err(SessionError::Disposed);
        }
        self.advance(inputs)?;
        Ok(SessionStep {
            state: self.state(),
            events: self.events.clone(),
        })
    }

    pub fn save_checkpoint(&self) -> Result<SessionCheckpoint, SessionError> {
        if self.disposed {
            return Err(SessionError::Disposed);
        }
        Ok(SessionCheckpoint {
            round_seed: self.round_seed,
            seed: self.seed,
            discs: self.discs.clone(),
            map_physics: self.snapshot_physics(),
            cap_zones: self.cap_zones.clone(),
            projectiles: self.projectiles.clone(),
            deaths: self.deaths.clone(),
            ftu: self.ftu,
            fte: self.fte,
            rl: self.rl,
            rc: self.rc,
            tick: self.tick,
            last_scorer: self.last_scorer,
            scores: self.scores.clone(),
            round_result: self.round_result,
            last_round_result: self.last_round_result,
            match_complete: self.match_complete,
            events: self.events.clone(),
        })
    }

    pub fn restore_checkpoint(&mut self, cp: &SessionCheckpoint) -> Result<(), SessionError> {
        if self.disposed {
            return Err(SessionError::Disposed);
        }
        if cp.map_physics.bodies.len() != self.arena.physics.bodies.len()
            || cp.map_physics.fixtures.len() != self.arena.physics.fixtures.len()
            || cp.map_physics.shapes.len() != self.arena.physics.shapes.len()
            || cp.map_physics.joints.len() != self.arena.physics.joints.len()
        {
            return Err(SessionError::InvalidInput(
                "checkpoint map geometry does not match session arena".to_string(),
            ));
        }
        if cp.scores.len() != self.scores.len() {
            return Err(SessionError::InvalidInput(format!(
                "checkpoint scores length {} does not match session scores length {}",
                cp.scores.len(),
                self.scores.len()
            )));
        }
        for d in &cp.discs {
            if !self.players.iter().any(|p| p.id as usize == d.id) {
                return Err(SessionError::InvalidInput(format!(
                    "checkpoint disc id {} is not a valid session player",
                    d.id
                )));
            }
        }
        for cz in &cp.cap_zones {
            if !matches!(cp.map_physics.fixtures.get(cz.i), Some(Some(_))) {
                return Err(SessionError::InvalidInput(format!(
                    "checkpoint cap zone references missing fixture {}",
                    cz.i
                )));
            }
        }
        self.round_seed = cp.round_seed;
        self.seed = cp.seed;
        self.discs = cp.discs.clone();
        if self.map_state.is_some() {
            self.map_state = Some(MapRuntimeState::from_physics(&cp.map_physics));
            self.map_physics = None;
        } else {
            self.map_physics = Some(cp.map_physics.clone());
        }
        self.cap_zones = cp.cap_zones.clone();
        self.projectiles = cp.projectiles.clone();
        self.deaths = cp.deaths.clone();
        self.ftu = cp.ftu;
        self.fte = cp.fte;
        self.rl = cp.rl;
        self.rc = cp.rc;
        self.tick = cp.tick;
        self.last_scorer = cp.last_scorer;
        self.scores = cp.scores.clone();
        self.round_result = cp.round_result;
        self.last_round_result = cp.last_round_result;
        self.match_complete = cp.match_complete;
        self.events = cp.events.clone();
        Ok(())
    }

    fn snapshot_physics(&self) -> NativeMapPhysics {
        if let Some(ref st) = self.map_state {
            st.materialize(&self.arena.physics)
        } else if let Some(ref mp) = self.map_physics {
            mp.clone()
        } else {
            self.arena.physics.clone()
        }
    }

    pub fn players(&self) -> &[SessionPlayer] {
        &self.players
    }

    pub fn active_ids(&self) -> &[usize] {
        &self.active_ids
    }

    pub fn is_disposed(&self) -> bool {
        self.disposed
    }

    pub fn dispose(&mut self) {
        if self.disposed {
            return;
        }
        self.discs.clear();
        self.cap_zones.clear();
        self.projectiles.clear();
        self.deaths.clear();
        self.disposed = true;
    }
}
