//! 1:1 `f64` port of `src/core/football-physics.ts` (Bonk.io Football mode `f`).
//!
//! Owns the hardcoded 730×500 px pitch (`ppm = 11`), gravity `(0, 0)`, wall and
//! goal-post geometry, ball and player bodies, kick impulse, pitch clamping,
//! goal detection, goal-freeze reset, sound decay, and `players_left` filtering.

use std::collections::HashMap;
use std::f64::consts::PI;
use std::fmt;

use bonk_box2d::{
    Body, BodyDef, BodyType, CircleShape, ContactImpulse, ContactListener, FilterData, MassData,
    Mat22, PolygonShape, Shape, Transform, Vec2, World, AABB,
};

const GRAVITY_X: f64 = 0.0;
const GRAVITY_Y: f64 = 0.0;
const PPM: f64 = 11.0;
const PITCH_WIDTH: f64 = 730.0;
const PITCH_HEIGHT: f64 = 500.0;
const GOAL_HEIGHT: i32 = 13;
const BORDER_THICKNESS: i32 = 5;
const BORDER_THICKNESS_X_INNER: i32 = 25;
const BORDER_THICKNESS_Y_INNER: i32 = 70;
const KICKOFF_COUNTDOWN: i32 = 120;
const GOAL_FREEZE: i32 = 90;

const BALL_RADIUS: f64 = 0.7;
const BALL_MASS: f64 = 0.6;
const BALL_RESTITUTION: f64 = 0.4;
const BALL_DAMPING: f64 = 0.6;
const BALL_CATEGORY: u16 = 4;

const PLAYER_RADIUS: f64 = 1.0;
const PLAYER_MASS: f64 = 1.05;
const PLAYER_RESTITUTION: f64 = 0.4;
const PLAYER_DAMPING: f64 = 2.4;
const PLAYER_CATEGORY: u16 = 2;

const MOVE_FORCE: f64 = 32.0;
const ACTION_SLOWDOWN: f64 = 0.7;
const KICK_REACH_EXTRA: f64 = 0.6;
const KICK_IMPULSE: f64 = 15.0;

const WALL_FRICTION: f64 = 0.0;
const WALL_RESTITUTION: f64 = 0.8;
const WALL_MASK: u16 = 4;
const POST_FRICTION: f64 = 0.0;
const POST_RESTITUTION: f64 = 0.9;
const POST_MASK: u16 = 6;
const POST_RADIUS: f64 = 8.0;

const BOUNCE_IMPULSE_THRESHOLD: f64 = 1.0;
const BOUNCE_SOUND_FRAMES: i32 = 5;
const KICK_SOUND_FRAMES: i32 = 10;
const GOAL_SOUND_FRAMES: i32 = 5;

const STEP_DURATION: f64 = 30.0;
const VELOCITY_ITERATIONS: usize = 2;
const POSITION_ITERATIONS: usize = 6;

const TAG_WALL: u64 = 0;
const TAG_BALL: u64 = 1;
const TAG_DISC: u64 = 2;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum FootballError {
    InvalidInput(String),
    Disposed,
}

impl fmt::Display for FootballError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            FootballError::InvalidInput(msg) => write!(f, "Invalid football physics input: {msg}"),
            FootballError::Disposed => write!(f, "Football physics instance has been disposed"),
        }
    }
}

impl std::error::Error for FootballError {}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct FootballPlayerDisc {
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
    pub team: i32,
    pub kick_ready: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct FootballBall {
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct FootballSound {
    pub i: String,
    pub v: Option<f64>,
    pub p: Option<String>,
    pub pl: Option<i64>,
    pub f: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct FootballPlayer {
    pub id: u32,
    pub team: i32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct FootballInput {
    pub left: bool,
    pub right: bool,
    pub up: bool,
    pub down: bool,
    pub action: bool,
    pub action2: bool,
}

impl FootballInput {
    pub fn from_bits(bits: u8) -> Self {
        Self {
            left: (bits & 1) != 0,
            right: (bits & 2) != 0,
            up: (bits & 4) != 0,
            down: (bits & 8) != 0,
            action: (bits & 16) != 0,
            action2: (bits & 32) != 0,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct FootballState {
    pub scores: [f64; 4],
    pub goal_height: i32,
    pub border_thickness: i32,
    pub border_thickness_x_inner: i32,
    pub border_thickness_y_inner: i32,
    pub ppm: f64,
    pub fte: i32,
    pub ftu: i32,
    pub lscr: i32,
    pub ni: bool,
    pub ball: FootballBall,
    pub players: Vec<Option<FootballPlayer>>,
    pub seed: u32,
    pub discs: Vec<Option<FootballPlayerDisc>>,
    pub sts: Vec<FootballSound>,
    pub rc: Option<i32>,
    pub players_left: Option<Vec<u32>>,
}

struct BounceSoundListener<'a> {
    sounds: &'a mut Vec<FootballSound>,
}

impl<'a> ContactListener for BounceSoundListener<'a> {
    fn begin_contact(
        &mut self,
        _contact_idx: u32,
        _fixture_a: u32,
        _fixture_b: u32,
        _body_a: u32,
        _body_b: u32,
        _user_a: u64,
        _user_b: u64,
        _fx_user_a: u64,
        _fx_user_b: u64,
    ) -> bool {
        true
    }

    fn post_solve(
        &mut self,
        _contact_idx: u32,
        _fixture_a: u32,
        _fixture_b: u32,
        user_a: u64,
        user_b: u64,
        impulse: &ContactImpulse,
    ) {
        if user_a == TAG_BALL || user_b == TAG_BALL {
            let value = impulse.normal_impulses[0];
            if value > BOUNCE_IMPULSE_THRESHOLD {
                self.sounds.push(FootballSound {
                    i: "footBounce".into(),
                    v: Some(value),
                    p: None,
                    pl: None,
                    f: BOUNCE_SOUND_FRAMES,
                });
            }
        }
    }
}

fn validate_players(players: &[Option<FootballPlayer>]) -> Result<(), FootballError> {
    for (idx, maybe_player) in players.iter().enumerate() {
        let Some(p) = maybe_player else { continue };
        for prev in &players[..idx] {
            if let Some(other) = prev {
                if other.id == p.id {
                    return Err(FootballError::InvalidInput(format!(
                        "state.players[{idx}].id {} is duplicated",
                        p.id
                    )));
                }
            }
        }
    }
    Ok(())
}

fn validate_state(state: &FootballState) -> Result<(), FootballError> {
    for (i, &score) in state.scores.iter().enumerate() {
        if !score.is_finite() || score < 0.0 {
            return Err(FootballError::InvalidInput(format!(
                "state.scores[{i}] must be finite and nonnegative"
            )));
        }
    }
    if !state.ppm.is_finite() || state.ppm <= 0.0 {
        return Err(FootballError::InvalidInput("state.ppm must be positive".into()));
    }
    if state.fte < -1 {
        return Err(FootballError::InvalidInput("state.fte must be at least -1".into()));
    }
    if state.ftu < -1 {
        return Err(FootballError::InvalidInput("state.ftu must be at least -1".into()));
    }
    if !state.ball.x.is_finite()
        || !state.ball.y.is_finite()
        || !state.ball.xv.is_finite()
        || !state.ball.yv.is_finite()
    {
        return Err(FootballError::InvalidInput("state.ball must contain finite values".into()));
    }
    validate_players(&state.players)?;
    for (idx, maybe_disc) in state.discs.iter().enumerate() {
        let Some(d) = maybe_disc else { continue };
        if !matches!(state.players.get(idx), Some(Some(_))) {
            return Err(FootballError::InvalidInput(format!(
                "state.discs[{idx}] has no matching players[{idx}] entry"
            )));
        }
        if !d.x.is_finite() || !d.y.is_finite() || !d.xv.is_finite() || !d.yv.is_finite() {
            return Err(FootballError::InvalidInput(format!(
                "state.discs[{idx}] must contain finite values"
            )));
        }
    }
    for (idx, s) in state.sts.iter().enumerate() {
        if s.f < 0 {
            return Err(FootballError::InvalidInput(format!(
                "state.sts[{idx}].f must be nonnegative"
            )));
        }
        if let Some(v) = s.v {
            if !v.is_finite() {
                return Err(FootballError::InvalidInput(format!(
                    "state.sts[{idx}].v must be finite"
                )));
            }
        }
    }
    Ok(())
}

fn validate_inputs(
    players: &[Option<FootballPlayer>],
    inputs: &HashMap<usize, FootballInput>,
) -> Result<(), FootballError> {
    for &idx in inputs.keys() {
        if !matches!(players.get(idx), Some(Some(_))) {
            return Err(FootballError::InvalidInput(format!(
                "input for unknown player index {idx}"
            )));
        }
    }
    for (idx, maybe_player) in players.iter().enumerate() {
        if maybe_player.is_some() && !inputs.contains_key(&idx) {
            return Err(FootballError::InvalidInput(format!(
                "missing input for player index {idx}"
            )));
        }
    }
    Ok(())
}

fn validate_inputs_slice(
    players: &[Option<FootballPlayer>],
    inputs: &[FootballInput],
) -> Result<(), FootballError> {
    if inputs.len() < players.len() {
        for (idx, maybe_player) in players.iter().enumerate() {
            if maybe_player.is_some() && idx >= inputs.len() {
                return Err(FootballError::InvalidInput(format!(
                    "missing input for player index {idx}"
                )));
            }
        }
    }
    Ok(())
}

/// Port of `createFootballState` (`src/core/football-physics.ts:390-439`).
/// Teams other than 2 and 3 do not receive a disc. Team 3 spawns left, team 2 right.
pub fn create_football_state(
    players: &[Option<FootballPlayer>],
    seed: u32,
) -> Result<FootballState, FootballError> {
    validate_players(players)?;
    let mut player_count = [0i32; 4];
    let mut discs: Vec<Option<FootballPlayerDisc>> = vec![None; players.len()];

    for (idx, maybe_player) in players.iter().enumerate() {
        let Some(p) = maybe_player else { continue };
        let team = p.team;
        if team != 2 && team != 3 {
            continue;
        }
        let count = player_count[team as usize];
        let x_offset = if team == 3 { -250.0 } else { 250.0 };
        let x_pos = PITCH_WIDTH / 2.0 + x_offset;
        let mut y_offset = ((count as f64) / 2.0).ceil() * 80.0;
        if (team == 2 && count % 2 == 0) || (team == 3 && count % 2 == 1) {
            y_offset = -y_offset;
        }
        let y_pos = PITCH_HEIGHT / 2.0 + y_offset;
        discs[idx] = Some(FootballPlayerDisc {
            x: x_pos / PPM,
            y: y_pos / PPM,
            xv: 0.0,
            yv: 0.0,
            team,
            kick_ready: true,
        });
        player_count[team as usize] = count + 1;
    }
    while matches!(discs.last(), Some(None)) {
        discs.pop();
    }

    Ok(FootballState {
        scores: [0.0; 4],
        goal_height: GOAL_HEIGHT,
        border_thickness: BORDER_THICKNESS,
        border_thickness_x_inner: BORDER_THICKNESS_X_INNER,
        border_thickness_y_inner: BORDER_THICKNESS_Y_INNER,
        ppm: PPM,
        fte: -1,
        ftu: KICKOFF_COUNTDOWN,
        lscr: -1,
        ni: true,
        ball: FootballBall {
            x: PITCH_WIDTH / 2.0 / PPM,
            y: PITCH_HEIGHT / 2.0 / PPM,
            xv: 0.0,
            yv: 0.0,
        },
        players: players.to_vec(),
        seed,
        discs,
        sts: Vec::new(),
        rc: None,
        players_left: None,
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct PitchGeometryKey {
    ppm_bits: u64,
    goal_height: i32,
    border_thickness: i32,
    border_thickness_x_inner: i32,
    border_thickness_y_inner: i32,
}

impl PitchGeometryKey {
    fn from_state(state: &FootballState) -> Self {
        Self {
            ppm_bits: state.ppm.to_bits(),
            goal_height: state.goal_height,
            border_thickness: state.border_thickness,
            border_thickness_x_inner: state.border_thickness_x_inner,
            border_thickness_y_inner: state.border_thickness_y_inner,
        }
    }
}

#[derive(Clone, Copy, Debug)]
struct CachedPitch {
    key: PitchGeometryKey,
    wall_pos: Vec2,
    wall_shapes: [u32; 10],
    wall_aabbs: [AABB; 10],
    ball_shape_id: u32,
    player_shape_id: u32,
    ball_mass: (f64, Vec2, f64),
    player_mass: (f64, Vec2, f64),
    keep_shapes: usize,
}

fn build_pitch_cache(world: &mut World, state: &FootballState) -> CachedPitch {
    let ppm = state.ppm;
    let wall_width =
        (PITCH_WIDTH - (state.border_thickness * 2) as f64 - (state.border_thickness_x_inner * 2) as f64)
            / ppm;
    let wall_height =
        (PITCH_HEIGHT - (state.border_thickness * 2) as f64 - (state.border_thickness_y_inner * 2) as f64)
            / ppm;
    // Matches native literal `5 / ppm`, not `state.border_thickness`.
    let thick5 = 5.0 / ppm;
    let goal_height = state.goal_height as f64;
    let thick8 = POST_RADIUS / ppm;
    let hw = wall_width / 2.0;
    let hh = wall_height / 2.0;
    let post_y = (wall_height - goal_height) / 2.0;
    let wall_pos = Vec2::new(PITCH_WIDTH / 2.0 / ppm, PITCH_HEIGHT / 2.0 / ppm);
    let wall_xf = Transform::new(wall_pos, Mat22::from_angle(0.0));

    world.shapes.clear();
    let mut wall_shapes = [0u32; 10];
    let mut wall_aabbs = [AABB::default(); 10];

    let rects: [([[f64; 2]; 4], bool); 6] = [
        (
            [
                [hw + thick5, -hh],
                [-hw - thick5, -hh],
                [-hw - thick5, -hh - thick5],
                [hw + thick5, -hh - thick5],
            ],
            false,
        ),
        (
            [
                [hw + thick5, hh],
                [-hw - thick5, hh],
                [-hw - thick5, hh + thick5],
                [hw + thick5, hh + thick5],
            ],
            true,
        ),
        (
            [
                [-hw, -hh + post_y],
                [-hw - thick5, -hh + post_y],
                [-hw - thick5, -hh],
                [-hw, -hh],
            ],
            false,
        ),
        (
            [
                [hw, -hh + post_y],
                [hw + thick5, -hh + post_y],
                [hw + thick5, -hh],
                [hw, -hh],
            ],
            true,
        ),
        (
            [
                [-hw, hh - post_y],
                [-hw - thick5, hh - post_y],
                [-hw - thick5, hh],
                [-hw, hh],
            ],
            true,
        ),
        (
            [
                [hw, hh - post_y],
                [hw + thick5, hh - post_y],
                [hw + thick5, hh],
                [hw, hh],
            ],
            false,
        ),
    ];

    for (i, (pts, reversed)) in rects.into_iter().enumerate() {
        let mut verts = [
            Vec2::new(pts[0][0], pts[0][1]),
            Vec2::new(pts[1][0], pts[1][1]),
            Vec2::new(pts[2][0], pts[2][1]),
            Vec2::new(pts[3][0], pts[3][1]),
        ];
        if reversed {
            verts.reverse();
        }
        let mut poly = PolygonShape::new();
        poly.set_as_array(&verts);
        let shape = Shape::Polygon(poly);
        let mut aabb = AABB::default();
        shape.compute_aabb(&mut aabb, &wall_xf);
        wall_shapes[i] = world.push_shape(shape);
        wall_aabbs[i] = aabb;
    }

    let post_positions = [
        [-hw, -hh + post_y],
        [hw, -hh + post_y],
        [-hw, hh - post_y],
        [hw, hh - post_y],
    ];
    for (j, [x, y]) in post_positions.into_iter().enumerate() {
        let mut circle = CircleShape::new(thick8);
        circle.set_local_position(Vec2::new(x, y));
        let shape = Shape::Circle(circle);
        let mut aabb = AABB::default();
        shape.compute_aabb(&mut aabb, &wall_xf);
        wall_shapes[6 + j] = world.push_shape(shape);
        wall_aabbs[6 + j] = aabb;
    }

    let ball_density = BALL_MASS / (PI * BALL_RADIUS * BALL_RADIUS);
    let ball_shape = Shape::Circle(CircleShape::new(BALL_RADIUS));
    let mut ball_md = MassData::default();
    ball_shape.compute_mass(&mut ball_md, ball_density);
    let (mut bm, mut bc, mut bi) = (0.0, Vec2::ZERO, 0.0);
    Body::accumulate_fixture_mass(&ball_md, &mut bm, &mut bc, &mut bi);
    let ball_shape_id = world.push_shape(ball_shape);

    let player_density = PLAYER_MASS / (PI * PLAYER_RADIUS * PLAYER_RADIUS);
    let player_shape = Shape::Circle(CircleShape::new(PLAYER_RADIUS));
    let mut player_md = MassData::default();
    player_shape.compute_mass(&mut player_md, player_density);
    let (mut pm, mut pc, mut pi) = (0.0, Vec2::ZERO, 0.0);
    Body::accumulate_fixture_mass(&player_md, &mut pm, &mut pc, &mut pi);
    let player_shape_id = world.push_shape(player_shape);

    CachedPitch {
        key: PitchGeometryKey::from_state(state),
        wall_pos,
        wall_shapes,
        wall_aabbs,
        ball_shape_id,
        player_shape_id,
        ball_mass: (bm, bc, bi),
        player_mass: (pm, pc, pi),
        keep_shapes: world.shapes.len(),
    }
}

fn attach_cached_walls(world: &mut World, cache: &CachedPitch) -> u32 {
    let wall_body = world.create_body(&BodyDef {
        body_type: BodyType::Static,
        position: cache.wall_pos,
        user_data: TAG_WALL,
        ..Default::default()
    });
    let wall_filter = FilterData {
        category_bits: 1,
        mask_bits: WALL_MASK,
        group_index: 0,
    };
    let post_filter = FilterData {
        category_bits: 1,
        mask_bits: POST_MASK,
        group_index: 0,
    };
    for i in 0..6 {
        world.create_fixture_with_shape_and_aabb(
            wall_body,
            cache.wall_shapes[i],
            0.0,
            WALL_FRICTION,
            WALL_RESTITUTION,
            false,
            wall_filter,
            0,
            cache.wall_aabbs[i],
            false,
        );
    }
    for i in 6..10 {
        world.create_fixture_with_shape_and_aabb(
            wall_body,
            cache.wall_shapes[i],
            0.0,
            POST_FRICTION,
            POST_RESTITUTION,
            false,
            post_filter,
            0,
            cache.wall_aabbs[i],
            false,
        );
    }
    wall_body
}

pub struct FootballPhysics {
    world: World,
    pitch_cache: Option<CachedPitch>,
    sounds: Vec<FootballSound>,
    player_handles: Vec<(usize, u32, bool)>,
    left_indices: Vec<usize>,
    disposed: bool,
}

impl Default for FootballPhysics {
    fn default() -> Self {
        Self::new()
    }
}

impl FootballPhysics {
    pub fn new() -> Self {
        let mut world = World::new(Vec2::new(GRAVITY_X, GRAVITY_Y), false);
        world.warm_starting = false;
        Self {
            world,
            pitch_cache: None,
            sounds: Vec::new(),
            player_handles: Vec::with_capacity(8),
            left_indices: Vec::new(),
            disposed: false,
        }
    }

    pub fn is_disposed(&self) -> bool {
        self.disposed
    }

    pub fn dispose(&mut self) {
        if self.disposed {
            return;
        }
        self.disposed = true;
        self.pitch_cache = None;
        self.sounds.clear();
        self.player_handles.clear();
        self.left_indices.clear();
        self.world.reset(Vec2::new(GRAVITY_X, GRAVITY_Y));
    }

    fn ensure_pitch_cache(&mut self, state: &FootballState) -> CachedPitch {
        let key = PitchGeometryKey::from_state(state);
        if let Some(cache) = self.pitch_cache {
            if cache.key == key {
                return cache;
            }
        }
        let cache = build_pitch_cache(&mut self.world, state);
        self.pitch_cache = Some(cache);
        cache
    }

    /// Runs the shared Box2D tick using cached shapes, precomputed mass/AABBs, and reused scratch
    /// buffers. Leaves updated `(ball_pos, ball_vel, is_goal, lscr, scores)` in return value and
    /// updated player handles in `self.player_handles`.
    fn step_world<F: Fn(usize) -> FootballInput>(
        &mut self,
        state: &FootballState,
        get_input: F,
    ) -> (Vec2, Vec2, bool, i32, [f64; 4]) {
        let cache = self.ensure_pitch_cache(state);
        self.sounds.clear();
        self.world
            .reset_keeping_shapes(Vec2::new(GRAVITY_X, GRAVITY_Y), cache.keep_shapes);
        self.world.warm_starting = false;

        let _wall_body = attach_cached_walls(&mut self.world, &cache);

        // Ball body.
        let ball_density = BALL_MASS / (PI * BALL_RADIUS * BALL_RADIUS);
        let ball_body = self.world.create_body(&BodyDef {
            body_type: BodyType::Dynamic,
            position: Vec2::new(state.ball.x, state.ball.y),
            linear_velocity: Vec2::new(state.ball.xv, state.ball.yv),
            linear_damping: BALL_DAMPING,
            fixed_rotation: true,
            bullet: true,
            allow_sleep: false,
            user_data: TAG_BALL,
            ..Default::default()
        });
        self.world.create_fixture_with_shape(
            ball_body,
            cache.ball_shape_id,
            ball_density,
            0.0,
            BALL_RESTITUTION,
            false,
            FilterData {
                category_bits: BALL_CATEGORY,
                mask_bits: 0xffff,
                group_index: 0,
            },
            0,
        );
        self.world.bodies[ball_body as usize].set_mass_data_computed(
            cache.ball_mass.0,
            cache.ball_mass.1,
            cache.ball_mass.2,
        );
        self.world.bodies[ball_body as usize]
            .linear_velocity
            .set(state.ball.xv, state.ball.yv);

        // Determine skipped disc indices from `players_left` (accepts IDs and indices).
        self.left_indices.clear();
        if let Some(ref left) = state.players_left {
            for &entry in left {
                self.left_indices.push(entry as usize);
                for (idx, maybe_player) in state.players.iter().enumerate() {
                    if maybe_player.map(|p| p.id) == Some(entry) {
                        self.left_indices.push(idx);
                    }
                }
            }
        }

        // Player disc bodies (pushed in ascending player-index order).
        let player_density = PLAYER_MASS / (PI * PLAYER_RADIUS * PLAYER_RADIUS);
        self.player_handles.clear();
        for (idx, maybe_disc) in state.discs.iter().enumerate() {
            let Some(disc) = maybe_disc else { continue };
            if !self.left_indices.is_empty() && self.left_indices.contains(&idx) {
                continue;
            }
            let b_id = self.world.create_body(&BodyDef {
                body_type: BodyType::Dynamic,
                position: Vec2::new(disc.x, disc.y),
                linear_velocity: Vec2::new(disc.xv, disc.yv),
                linear_damping: PLAYER_DAMPING,
                fixed_rotation: true,
                bullet: true,
                allow_sleep: false,
                user_data: TAG_DISC,
                ..Default::default()
            });
            self.world.create_fixture_with_shape(
                b_id,
                cache.player_shape_id,
                player_density,
                0.0,
                PLAYER_RESTITUTION,
                false,
                FilterData {
                    category_bits: PLAYER_CATEGORY,
                    mask_bits: 0xffff,
                    group_index: 0,
                },
                0,
            );
            self.world.bodies[b_id as usize].set_mass_data_computed(
                cache.player_mass.0,
                cache.player_mass.1,
                cache.player_mass.2,
            );
            self.world.bodies[b_id as usize]
                .linear_velocity
                .set(disc.xv, disc.yv);
            self.player_handles.push((idx, b_id, disc.kick_ready));
        }

        // Apply inputs and kick impulses in deterministic player-index order.
        if state.ftu == -1 {
            for entry in &mut self.player_handles {
                let (idx, b_id, ref mut kick_ready) = *entry;
                let input = get_input(idx);
                let mut force = Vec2::ZERO;
                if input.left {
                    force.x = -MOVE_FORCE;
                } else if input.right {
                    force.x = MOVE_FORCE;
                }
                if input.up {
                    force.y = -MOVE_FORCE;
                } else if input.down {
                    force.y = MOVE_FORCE;
                }
                if input.action {
                    force.multiply(ACTION_SLOWDOWN);
                }
                if input.action2 {
                    force.set_zero();
                }
                let center = self.world.bodies[b_id as usize].get_world_center();
                self.world.bodies[b_id as usize].apply_force(force, center);

                if input.action && *kick_ready {
                    let p_pos = self.world.bodies[b_id as usize].get_position();
                    let b_pos = self.world.bodies[ball_body as usize].get_position();
                    let dx = p_pos.x - b_pos.x;
                    let dy = p_pos.y - b_pos.y;
                    let length = (dx * dx + dy * dy).sqrt().abs();
                    if length < BALL_RADIUS + PLAYER_RADIUS + KICK_REACH_EXTRA {
                        let m = length / KICK_IMPULSE;
                        let impulse = Vec2::new(-dx / m, -dy / m);
                        self.world.bodies[ball_body as usize].apply_impulse(impulse, b_pos);
                        *kick_ready = false;
                        self.sounds.push(FootballSound {
                            i: "footKick".into(),
                            v: Some(1.0),
                            p: None,
                            pl: None,
                            f: KICK_SOUND_FRAMES,
                        });
                    }
                }
                if !input.action {
                    *kick_ready = true;
                }
            }
        }

        // Step Box2D world.
        if state.ftu == -1 {
            let mut listener = BounceSoundListener {
                sounds: &mut self.sounds,
            };
            self.world.step_with_listener(
                1.0 / STEP_DURATION,
                VELOCITY_ITERATIONS,
                POSITION_ITERATIONS,
                &mut listener,
            );
        }

        let ball_pos = self.world.bodies[ball_body as usize].get_position();
        let ball_vel = self.world.bodies[ball_body as usize].linear_velocity;

        // Goal detection.
        let ppm = state.ppm;
        let mut scores = state.scores;
        let mut lscr = state.lscr;
        let mut is_goal = false;
        if state.ftu == -1 && state.fte == -1 {
            let left_line = (state.border_thickness + state.border_thickness_x_inner) as f64 / ppm;
            let right_line =
                (PITCH_WIDTH - (state.border_thickness + state.border_thickness_x_inner) as f64)
                    / ppm;
            if ball_pos.x < left_line {
                scores[2] += 1.0;
                lscr = 2;
                is_goal = true;
                self.sounds.push(FootballSound {
                    i: "footGoal".into(),
                    v: Some(1.0),
                    p: Some("l".into()),
                    pl: None,
                    f: GOAL_SOUND_FRAMES,
                });
            }
            if ball_pos.x > right_line {
                scores[3] += 1.0;
                lscr = 3;
                is_goal = true;
                self.sounds.push(FootballSound {
                    i: "footGoal".into(),
                    v: Some(1.0),
                    p: Some("r".into()),
                    pl: None,
                    f: GOAL_SOUND_FRAMES,
                });
            }
        }

        (ball_pos, ball_vel, is_goal, lscr, scores)
    }

    fn read_clamped_disc(&self, b_id: u32, ppm: f64, team: i32, kick_ready: bool) -> FootballPlayerDisc {
        let max_x = PITCH_WIDTH / ppm - PLAYER_RADIUS;
        let max_y = PITCH_HEIGHT / ppm - PLAYER_RADIUS;
        let b = &self.world.bodies[b_id as usize];
        let mut pos = b.get_position();
        let mut vel = b.linear_velocity;
        if pos.x < PLAYER_RADIUS {
            pos.x = PLAYER_RADIUS;
            vel.x = 0.0;
        }
        if pos.x > max_x {
            pos.x = max_x;
            vel.x = 0.0;
        }
        if pos.y < PLAYER_RADIUS {
            pos.y = PLAYER_RADIUS;
            vel.y = 0.0;
        }
        if pos.y > max_y {
            pos.y = max_y;
            vel.y = 0.0;
        }
        FootballPlayerDisc {
            x: pos.x,
            y: pos.y,
            xv: vel.x,
            yv: vel.y,
            team,
            kick_ready,
        }
    }

    /// Zero-clone in-place Football tick for RL / benchmark hot loops.
    /// Keeps exact IEEE-754 bit parity with `step`.
    pub fn step_in_place(
        &mut self,
        state: &mut FootballState,
        inputs: &[FootballInput],
    ) -> Result<(), FootballError> {
        if self.disposed {
            return Err(FootballError::Disposed);
        }
        validate_state(state)?;
        validate_inputs_slice(&state.players, inputs)?;

        let (ball_pos, ball_vel, is_goal, lscr, scores) =
            self.step_world(state, |idx| inputs[idx]);

        let ppm = state.ppm;
        let prev_fte = state.fte;
        let prev_rc = state.rc;

        // Write updated discs in place; clear any removed discs.
        let max_disc_len = self
            .player_handles
            .last()
            .map(|(idx, _, _)| idx + 1)
            .unwrap_or(0);
        if state.discs.len() != max_disc_len {
            state.discs.resize(max_disc_len, None);
        }
        if !self.left_indices.is_empty() {
            for &removed in &self.left_indices {
                if let Some(slot) = state.discs.get_mut(removed) {
                    *slot = None;
                }
            }
        }
        for i in 0..self.player_handles.len() {
            let (idx, b_id, kick_ready) = self.player_handles[i];
            let team = state.discs[idx].unwrap().team;
            state.discs[idx] = Some(self.read_clamped_disc(b_id, ppm, team, kick_ready));
        }

        // Decay existing sounds in place and append new ones.
        state.sts.retain_mut(|s| {
            if s.f > 0 {
                s.f -= 1;
                true
            } else {
                false
            }
        });
        state.sts.append(&mut self.sounds);

        if let Some(left) = state.players_left.take() {
            for mp in &mut state.players {
                if matches!(mp, Some(p) if left.contains(&p.id)) {
                    *mp = None;
                }
            }
        }

        state.scores = scores;
        state.fte = if is_goal {
            GOAL_FREEZE
        } else {
            (prev_fte - 1).max(-1)
        };
        state.ftu = (state.ftu - 1).max(-1);
        state.lscr = lscr;
        state.ni = false;
        state.ball = FootballBall {
            x: ball_pos.x,
            y: ball_pos.y,
            xv: ball_vel.x,
            yv: ball_vel.y,
        };
        state.rc = None;

        if prev_fte == 0 {
            let mut reset = create_football_state(&state.players, state.seed)?;
            reset.scores = scores;
            reset.rc = prev_rc.map(|r| r + 1);
            *state = reset;
        }
        Ok(())
    }

    /// Advance one `1/30 s` Football tick (`src/core/football-physics.ts:482-816`).
    pub fn step(
        &mut self,
        state: &FootballState,
        inputs: &HashMap<usize, FootballInput>,
    ) -> Result<FootballState, FootballError> {
        if self.disposed {
            return Err(FootballError::Disposed);
        }
        validate_state(state)?;
        validate_inputs(&state.players, inputs)?;

        let (ball_pos, ball_vel, is_goal, lscr, scores) =
            self.step_world(state, |idx| inputs[&idx]);

        let ppm = state.ppm;
        let max_disc_len = self
            .player_handles
            .last()
            .map(|(idx, _, _)| idx + 1)
            .unwrap_or(0);
        let mut out_discs: Vec<Option<FootballPlayerDisc>> = vec![None; max_disc_len];
        for i in 0..self.player_handles.len() {
            let (idx, b_id, kick_ready) = self.player_handles[i];
            let team = state.discs[idx].unwrap().team;
            out_discs[idx] = Some(self.read_clamped_disc(b_id, ppm, team, kick_ready));
        }

        // Decay previous sounds and append new ones.
        let mut sts: Vec<FootballSound> = Vec::with_capacity(state.sts.len() + self.sounds.len());
        for s in &state.sts {
            if s.f > 0 {
                sts.push(FootballSound {
                    i: s.i.clone(),
                    v: s.v,
                    p: s.p.clone(),
                    pl: s.pl,
                    f: s.f - 1,
                });
            }
        }
        sts.append(&mut self.sounds);

        let out_players: Vec<Option<FootballPlayer>> = match state.players_left {
            Some(ref left) => state
                .players
                .iter()
                .map(|mp| match mp {
                    Some(p) if left.contains(&p.id) => None,
                    other => *other,
                })
                .collect(),
            None => state.players.clone(),
        };

        let mut next = FootballState {
            scores,
            goal_height: state.goal_height,
            border_thickness: state.border_thickness,
            border_thickness_x_inner: state.border_thickness_x_inner,
            border_thickness_y_inner: state.border_thickness_y_inner,
            ppm: state.ppm,
            fte: if is_goal {
                GOAL_FREEZE
            } else {
                (state.fte - 1).max(-1)
            },
            ftu: (state.ftu - 1).max(-1),
            lscr,
            ni: false,
            ball: FootballBall {
                x: ball_pos.x,
                y: ball_pos.y,
                xv: ball_vel.x,
                yv: ball_vel.y,
            },
            players: out_players,
            seed: state.seed,
            discs: out_discs,
            sts,
            rc: None,
            players_left: None,
        };

        if state.fte == 0 {
            let mut reset = create_football_state(&next.players, state.seed)?;
            reset.scores = scores;
            reset.rc = state.rc.map(|r| r + 1);
            next = reset;
        }

        Ok(next)
    }
}
