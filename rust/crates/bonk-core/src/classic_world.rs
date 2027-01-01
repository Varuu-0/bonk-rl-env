//! Complete 1:1 port of `src/core/native-world.ts` and `src/core/native-classic-world.ts`.
//!
//! Covers all 6 Classic modes (`b`, `sp`, `bs`, `ar`, `ard`, `v`), all map joint types
//! (`rv`, `p`, `d`, `lpj`, `lsj`, `g`), force zones (`t=0/1/2/3`), cap zones, shrinking
//! shapes, grapple swing/query/break, arrows, VTOL wings, jump raycast, and deaths.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

static NEXT_COMPILED_MAP_ID: AtomicU64 = AtomicU64::new(1);

use bonk_box2d::{
    BodyDef, BodyType, CircleShape, ContactImpulse, ContactListener, DistanceJointDef, FilterData,
    FixtureDef, GearJointDef, JointDef, JointKind, PolygonShape, PrismaticJointDef,
    RevoluteJointDef, Shape, Vec2, World, AABB, NULL_IDX,
};

use crate::map_state::{
    BodyRuntimeState, CapZoneState, MapRuntimeState, NativeBody, NativeBodyType, NativeJoint,
    NativeMapPhysics, NativeShape,
};
use crate::safe_trig::{safe_atan2, safe_cos, safe_sin};

const BASE_DENSITY: f64 = 1.0 / std::f64::consts::PI;
const DISC_FRICTION: f64 = 0.001337;
const DISC_RESTITUTION: f64 = 0.95;
const DISC_LINEAR_DAMPING: f64 = 0.01;
const DISC_ANGULAR_DAMPING: f64 = 3.4;

const INPUT_LEFT: u8 = 1;
const INPUT_RIGHT: u8 = 2;
const INPUT_UP: u8 = 4;
const INPUT_DOWN: u8 = 8;
const INPUT_HEAVY: u8 = 16;
const INPUT_SECONDARY: u8 = 32;

const FOOT_HALF_WIDTH: f64 = 0.3;
const FOOT_HALF_HEIGHT: f64 = 0.2;
const FOOT_OFFSET_X: f64 = -1.0;
const FOOT_OFFSET_Y: f64 = 0.0;
const WING_DENSITY: f64 = 0.2;
const WING_FRICTION: f64 = 0.2;
const WING_RESTITUTION: f64 = 0.7;
const VTOL_IMPULSE: f64 = -0.8;
const VTOL_WEAK_IMPULSE: f64 = 0.2;

const ARROW_SPEED_BASE: f64 = 15.0;
const ARROW_SPAWN_OFFSET: f64 = 1.0;
const ARROW_MIN_ANGLE_SPEED: f64 = 4.0;
const ARROW_LIFETIME: i32 = 150;
const ARROW_HALF_WIDTH: f64 = 0.5;
const ARROW_HALF_HEIGHT: f64 = 0.25;
const ARROW_DENSITY: f64 = 2.5;
const ARROW_FRICTION: f64 = 0.5;
const ARROW_RESTITUTION: f64 = 1.0;
const ARROW_FIRE_ENERGY: f64 = 500.0;
const ARROW_ENERGY_RECHARGE: f64 = 8.0;

const GRAPPLE_ENERGY_THRESHOLD: f64 = 500.0;
const GRAPPLE_ENERGY_DRAIN: f64 = 4.0;
const GRAPPLE_ENERGY_RECHARGE: f64 = 3.0;
const GRAPPLE_QUERY_RADIUS: f64 = 10.0;
const GRAPPLE_BREAK_IMPULSE: f64 = 300.0;
const GRAPPLE_SLACK_FREQUENCY: f64 = 0.01;
const GRAPPLE_SWING_FREQUENCY: f64 = 2.0;

// Packed Body user_data tags: top 4 bits = kind, lower bits = array index.
const KIND_MASK: u64 = 0xf << 60;
const KIND_GROUND: u64 = 0;
const KIND_PHYS: u64 = 1 << 60;
const KIND_DISC: u64 = 2 << 60;
const KIND_ARROW: u64 = 3 << 60;
const ID_MASK: u64 = (1 << 60) - 1;

#[inline]
fn pack_body(kind: u64, id: usize) -> u64 {
    kind | (id as u64 & ID_MASK)
}

#[inline]
fn body_kind(tag: u64) -> u64 {
    tag & KIND_MASK
}

#[inline]
fn body_id(tag: u64) -> usize {
    (tag & ID_MASK) as usize
}

// Packed Fixture user_data bits for map fixtures.
const FX_FLAG_DEATH: u64 = 1 << 32;
const FX_FLAG_NO_GRAPPLE: u64 = 1 << 33;
const FX_FLAG_INNER_GRAPPLE: u64 = 1 << 34;
const FX_FLAG_CAPZONE: u64 = 1 << 35;
const FX_FLAG_DISC_WING: u64 = 1 << 36;
const FX_FLAG_DISC_BODY: u64 = 1 << 37;
const FX_FLAG_ARROW: u64 = 1 << 38;

#[inline]
fn pack_phys_fixture(fixture_id: usize, death: bool, no_grapple: bool, inner_grapple: bool) -> u64 {
    let mut tag = fixture_id as u64 & 0xffff_ffff;
    if death {
        tag |= FX_FLAG_DEATH;
    }
    if no_grapple {
        tag |= FX_FLAG_NO_GRAPPLE;
    }
    if inner_grapple {
        tag |= FX_FLAG_INNER_GRAPPLE;
    }
    tag
}

#[inline]
fn tag_capzone(tag: u64, cap_id: usize, cap_type: i32) -> u64 {
    tag | FX_FLAG_CAPZONE | ((cap_id as u64 & 0x3ff) << 40) | (((cap_type as u64) & 0xf) << 50)
}

#[inline]
fn cap_id_from_tag(tag: u64) -> usize {
    ((tag >> 40) & 0x3ff) as usize
}

#[inline]
fn cap_type_from_tag(tag: u64) -> i32 {
    ((tag >> 50) & 0xf) as i32
}

#[inline]
fn wrap_degrees(value: f64) -> f64 {
    ((value % 360.0) + 360.0) % 360.0
}

#[inline]
fn canonical_radius(balance: f64) -> f64 {
    1.0 + (balance / 100.0).clamp(-0.95, 1.0)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ClassicMode {
    Classic,
    Grapple,
    Simple,
    Arrow,
    ArrowDeath,
    Vtol,
}

impl ClassicMode {
    pub fn from_code(code: &str) -> Option<Self> {
        match code {
            "b" => Some(Self::Classic),
            "sp" => Some(Self::Grapple),
            "bs" => Some(Self::Simple),
            "ar" => Some(Self::Arrow),
            "ard" => Some(Self::ArrowDeath),
            "v" => Some(Self::Vtol),
            _ => None,
        }
    }

    #[inline]
    pub fn is_arrow(self) -> bool {
        matches!(self, Self::Arrow | Self::ArrowDeath)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum VtolMove {
    None = 0,
    Left = 1,
    Right = 2,
    Both = 3,
    DownBoth = 4,
    DownLeft = 5,
    DownRight = 6,
}

fn vtol_move_type(bits: u8) -> VtolMove {
    let up = (bits & INPUT_UP) != 0;
    let down = (bits & INPUT_DOWN) != 0;
    let left = (bits & INPUT_LEFT) != 0;
    let right = (bits & INPUT_RIGHT) != 0;
    if up && left {
        VtolMove::Right
    } else if up && right {
        VtolMove::Left
    } else if up {
        VtolMove::Both
    } else if down && left {
        VtolMove::DownRight
    } else if down && right {
        VtolMove::DownLeft
    } else if down {
        VtolMove::DownBoth
    } else if left && right {
        VtolMove::Both
    } else if left {
        VtolMove::Right
    } else if right {
        VtolMove::Left
    } else {
        VtolMove::None
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SwingState {
    pub b: usize,
    pub p: [f64; 2],
    pub l: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct PhysicsDisc {
    pub id: usize,
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
    pub angle: f64,
    pub angular_velocity: f64,
    pub radius: f64,
    pub energy: f64,
    pub heavy: bool,
    pub alive: bool,
    pub lhid: i32,
    pub lht: i32,
    pub sx: f64,
    pub sy: f64,
    pub sxv: f64,
    pub syv: f64,
    pub ni: bool,
    pub ds: i32,
    pub da: f64,
    pub vt: i32,
    pub swing: Option<SwingState>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct PhysicsProjectile {
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
    pub a: f64,
    pub av: f64,
    pub fte: i32,
    pub did: usize,
    pub team: i32,
}

#[derive(Clone, Debug)]
pub struct ClassicWorldOptions {
    pub mode: ClassicMode,
    pub fly: bool,
    pub no_collision: bool,
    pub team_collision: bool,
    pub respawn: bool,
    pub radial_bounds: bool,
    /// Opt-in RL training fast path: skips the contact-order-preserving `abort_cross`/`abort_hits2`
    /// fallback during velocity-aware fixture culling. Every colliding fixture is still kept and
    /// simulated, but simultaneous-contact tie-break order may differ by ~1 ULP from Box2DWeb.
    /// Defaults to `false` (100% 0-bit parity).
    pub rl_fast_cull: bool,
    pub quality: u8,
    pub delta_ms: f64,
    pub step_scale: usize,
    pub teams: HashMap<usize, i32>,
    pub balances: HashMap<usize, f64>,
}

impl Default for ClassicWorldOptions {
    fn default() -> Self {
        Self {
            mode: ClassicMode::Classic,
            fly: false,
            no_collision: false,
            team_collision: false,
            respawn: false,
            radial_bounds: true,
            rl_fast_cull: false,
            quality: 2,
            delta_ms: 30.0,
            step_scale: 1,
            teams: HashMap::new(),
            balances: HashMap::new(),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DeathCause {
    LethalContact,
    Arrow,
    Capture,
    OutOfWorld,
}

#[derive(Clone, Debug, PartialEq)]
pub struct ClassicDeath {
    pub id: usize,
    pub cause: DeathCause,
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct ArrowContact {
    pub projectile: usize,
    pub disc: Option<usize>,
    pub world: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CapZoneContact {
    pub zone: usize,
    pub fixture_id: usize,
    pub disc: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CapZoneTeamGoal {
    pub zone: usize,
    pub team: i32,
}

#[derive(Clone, Debug)]
pub struct ClassicStepResult {
    pub physics: NativeMapPhysics,
    pub discs: Vec<Option<PhysicsDisc>>,
    pub projectiles: Vec<Option<PhysicsProjectile>>,
    pub cap_zones: Vec<CapZoneState>,
    pub cap_zone_contacts: Vec<CapZoneContact>,
    pub cap_zone_team_goals: Vec<CapZoneTeamGoal>,
    pub arrow_contacts: Vec<ArrowContact>,
    pub hits: Vec<(usize, usize)>,
    pub deaths: Vec<ClassicDeath>,
}

#[derive(Clone, Copy, Debug)]
struct CompiledFixture {
    fx_idx: usize,
    shape_id: u32,
    density: f64,
    friction: f64,
    restitution: f64,
    user_data: u64,
    cached_aabb: AABB,
    local_bounds: AABB,
    shape_radius: f64,
}

#[derive(Clone, Copy, Debug)]
struct CompiledBody {
    idx: usize,
    body_type: BodyType,
    fixed_rotation: bool,
    has_prismatic: bool,
    skip_broadphase_move: bool,
    category_bits: u16,
    mask_bits: u16,
    fx_start: usize,
    fx_len: usize,
    cached_pos: [f64; 2],
    cached_angle: f64,
    mass_sum: f64,
    center_sum: Vec2,
    inertia_sum: f64,
}

/// Read-only compiled map geometry & mass cache shareable across many `NativeSession`s via `Arc`.
#[derive(Clone, Debug)]
pub struct CompiledMap {
    id: u64,
    shapes: Vec<Shape>,
    shape_ids: Vec<u32>,
    compiled_bodies: Vec<CompiledBody>,
    compiled_fixtures: Vec<CompiledFixture>,
    body_has_non_gear_joint: Vec<bool>,
    body_has_prismatic: Vec<bool>,
    map_shape_count: usize,
    shapes_has_shrink: bool,
    disc_shape_id: u32,
    wing_right_shape_id: u32,
    wing_left_shape_id: u32,
    arrow_shape_id: u32,
    disc_mass: (f64, Vec2, f64),
    vtol_disc_mass: (f64, Vec2, f64),
    arrow_mass: (f64, Vec2, f64),
}

#[derive(Default)]
struct ClassicScratch {
    next_ss: Vec<(usize, f64)>,
    shape_ids: Vec<u32>,
    compiled_bodies: Vec<CompiledBody>,
    compiled_fixtures: Vec<CompiledFixture>,
    body_has_non_gear_joint: Vec<bool>,
    body_has_prismatic: Vec<bool>,
    cached_shared_map: u64,
    cull_targets: Vec<(AABB, u16, u16, bool, usize, bool)>,
    cull_target_hits: Vec<usize>,
    cull_kept_fx: Vec<usize>,
    map_shape_count: usize,
    shapes_populated: bool,
    shapes_has_shrink: bool,
    disc_shape_id: u32,
    wing_right_shape_id: u32,
    wing_left_shape_id: u32,
    arrow_shape_id: u32,
    disc_mass: (f64, Vec2, f64),
    vtol_disc_mass: (f64, Vec2, f64),
    arrow_mass: (f64, Vec2, f64),
    body_handles: Vec<u32>,
    fx_handles: Vec<u32>,
    joint_handles: Vec<u32>,
    sorted_indices: Vec<usize>,
    released_arrows: Vec<PhysicsProjectile>,
    released_ids: Vec<bool>,
    disc_handles: Vec<u32>,
    disc_radii: Vec<f64>,
    disc_energies: Vec<f64>,
    disc_draw_states: Vec<bool>,
    disc_teams: Vec<i32>,
    vtol_moves: Vec<VtolMove>,
    retained_swings: Vec<bool>,
    fired_swings: Vec<bool>,
    swing_destroy_events: Vec<bool>,
    proj_handles: Vec<u32>,
    arrow_did: Vec<usize>,
    arrow_team: Vec<i32>,
    body_positions: Vec<Vec2>,
    disc_lhid: Vec<Option<(i32, i32)>>,
    death_causes: Vec<u8>,
    arrow_killed: Vec<usize>,
    arrow_contacts: Vec<ArrowContact>,
    cap_zone_contacts: Vec<(usize, i32, usize)>,
    cap_zone_contact_events: Vec<CapZoneContact>,
    cap_zone_team_goals: Vec<CapZoneTeamGoal>,
    instant_win: Vec<bool>,
    disc_impulses: Vec<f64>,
    pending_forces: Vec<(u32, Vec2)>,
    broken_joints: Vec<usize>,
    grapple_candidates: Vec<u32>,
    grapple_scored: Vec<(u32, u32, Vec2, f64)>,
}

struct FastStepListener<'a> {
    options: &'a ClassicWorldOptions,
    physics_bodies: &'a [Option<NativeBody>],
    body_states: Option<&'a [BodyRuntimeState]>,
    cap_zones: &'a [CapZoneState],
    disc_teams: &'a [i32],
    disc_lhid: &'a mut [Option<(i32, i32)>],
    retained_swings: &'a [bool],
    swing_destroy_events: &'a mut [bool],
    death_causes: &'a mut [u8],
    arrow_killed: &'a mut Vec<usize>,
    arrow_contacts: &'a mut Vec<ArrowContact>,
    arrow_did: &'a [usize],
    arrow_team: &'a [i32],
    cap_zone_contacts: &'a mut Vec<(usize, i32, usize)>,
    cap_zone_contact_events: &'a mut Vec<CapZoneContact>,
    cap_zone_team_goals: &'a mut Vec<CapZoneTeamGoal>,
    instant_win: &'a mut Vec<bool>,
    disc_impulses: &'a mut [f64],
    pending_forces: &'a mut Vec<(u32, Vec2)>,
    body_positions: &'a [Vec2],
}

impl<'a> ContactListener for FastStepListener<'a> {
    fn begin_contact(
        &mut self,
        _contact_idx: u32,
        _fixture_a: u32,
        _fixture_b: u32,
        body_a: u32,
        body_b: u32,
        user_a: u64,
        user_b: u64,
        fx_user_a: u64,
        fx_user_b: u64,
    ) -> bool {
        let mut enabled = true;
        for pass in 0..2 {
            let (body_tag, other_tag, other_body_idx, subject_fx, other_fx) = if pass == 0 {
                (user_a, user_b, body_b, fx_user_a, fx_user_b)
            } else {
                (user_b, user_a, body_a, fx_user_b, fx_user_a)
            };
            let b_kind = body_kind(body_tag);
            let o_kind = body_kind(other_tag);
            let b_id = body_id(body_tag);
            let o_id = body_id(other_tag);

            if b_kind == KIND_DISC && o_kind == KIND_PHYS && (other_fx & FX_FLAG_DEATH) != 0 {
                if b_id < self.death_causes.len() {
                    self.death_causes[b_id] = 1;
                }
            }
            if b_kind == KIND_DISC && o_kind == KIND_PHYS && (other_fx & FX_FLAG_CAPZONE) != 0 {
                let cap_type = cap_type_from_tag(other_fx);
                let cap_id = cap_id_from_tag(other_fx);
                if cap_type == 1 && (subject_fx & FX_FLAG_DISC_BODY) != 0 {
                    let team = self.disc_teams.get(b_id).copied().unwrap_or(1);
                    let fixture_id = self.cap_zones.get(cap_id).map(|z| z.i).unwrap_or(0);
                    self.cap_zone_contact_events.push(CapZoneContact {
                        zone: cap_id,
                        fixture_id,
                        disc: b_id,
                    });
                    self.cap_zone_contacts.push((cap_id, team, b_id));
                    enabled = false;
                } else if (subject_fx & FX_FLAG_DISC_WING) != 0 {
                    enabled = false;
                }
            }
            if b_kind == KIND_ARROW && o_kind == KIND_PHYS && (other_fx & FX_FLAG_CAPZONE) != 0 {
                enabled = false;
            }
            if b_kind == KIND_PHYS && o_kind == KIND_PHYS && (other_fx & FX_FLAG_CAPZONE) != 0 {
                let cap_type = cap_type_from_tag(other_fx);
                let cap_id = cap_id_from_tag(other_fx);
                if cap_type != 1 {
                    self.cap_zone_team_goals.push(CapZoneTeamGoal {
                        zone: cap_id,
                        team: cap_type,
                    });
                    let idx = cap_type as usize;
                    if idx >= self.instant_win.len() {
                        self.instant_win.resize(idx + 1, false);
                    }
                    self.instant_win[idx] = true;
                    enabled = false;
                }
            }
            if b_kind == KIND_DISC && o_kind == KIND_DISC {
                let team_a = self.disc_teams.get(b_id).copied().unwrap_or(1);
                let team_b = self.disc_teams.get(o_id).copied().unwrap_or(1);
                if self.options.no_collision || (self.options.team_collision && team_a == team_b) {
                    enabled = false;
                } else {
                    if b_id < self.retained_swings.len() && self.retained_swings[b_id] {
                        if b_id < self.swing_destroy_events.len() {
                            self.swing_destroy_events[b_id] = true;
                        }
                    }
                    if o_id < self.retained_swings.len() && self.retained_swings[o_id] {
                        if o_id < self.swing_destroy_events.len() {
                            self.swing_destroy_events[o_id] = true;
                        }
                    }
                    if b_id < self.disc_lhid.len() {
                        self.disc_lhid[b_id] = Some((o_id as i32, 120));
                    }
                    if o_id < self.disc_lhid.len() {
                        self.disc_lhid[o_id] = Some((b_id as i32, 120));
                    }
                }
            }
            if b_kind == KIND_ARROW && (subject_fx & FX_FLAG_ARROW) != 0 {
                if o_kind == KIND_DISC {
                    let owner = self.arrow_did.get(b_id).copied().unwrap_or(usize::MAX);
                    let arrow_t = self.arrow_team.get(b_id).copied().unwrap_or(1);
                    let disc_t = self.disc_teams.get(o_id).copied().unwrap_or(1);
                    if o_id == owner || (self.options.team_collision && disc_t == arrow_t) {
                        enabled = false;
                        continue;
                    }
                    self.arrow_contacts.push(ArrowContact {
                        projectile: b_id,
                        disc: Some(o_id),
                        world: false,
                    });
                    if self.options.mode == ClassicMode::ArrowDeath {
                        if o_id < self.death_causes.len() {
                            self.death_causes[o_id] = 1;
                        }
                        self.arrow_killed.push(o_id);
                    }
                } else {
                    self.arrow_contacts.push(ArrowContact {
                        projectile: b_id,
                        disc: None,
                        world: true,
                    });
                }
            }
            if b_kind == KIND_PHYS {
                if let Some(Some(input_body)) = self.physics_bodies.get(b_id) {
                    let z = input_body.fz;
                    if z.on {
                        let (body_p, body_a) = match self.body_states.and_then(|s| s.get(b_id)) {
                            Some(st) => (st.p, st.a),
                            None => (input_body.p, input_body.a),
                        };
                        enabled = false;
                        let mut power = Vec2::new(z.x, z.y);
                        if z.t == 1 {
                            let cos = safe_cos(body_a);
                            let sin = safe_sin(body_a);
                            power = Vec2::new(
                                power.x * cos - power.y * sin,
                                power.x * sin + power.y * cos,
                            );
                        } else if z.t == 2 || z.t == 3 {
                            let coeff = if z.t == 2 { -z.cf } else { z.cf };
                            if let Some(&other_pos) = self.body_positions.get(other_body_idx as usize) {
                                let mut v = Vec2::new(
                                    body_p[0] - other_pos.x,
                                    body_p[1] - other_pos.y,
                                );
                                v.normalize();
                                v.multiply(coeff);
                                power = v;
                            }
                        }
                        let applies = (o_kind == KIND_DISC && z.d)
                            || (o_kind == KIND_ARROW && z.a)
                            || (o_kind == KIND_PHYS && z.p);
                        if applies {
                            self.pending_forces.push((other_body_idx, power));
                        }
                    }
                }
            }
        }
        enabled
    }

    fn drain_pending_forces(&mut self, out: &mut Vec<(u32, Vec2)>) {
        if !self.pending_forces.is_empty() {
            out.append(self.pending_forces);
        }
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
        let ka = body_kind(user_a);
        let kb = body_kind(user_b);
        if ka == KIND_DISC && kb == KIND_PHYS {
            let id = body_id(user_a);
            if id < self.disc_impulses.len() {
                self.disc_impulses[id] += impulse.normal_impulses[0];
            }
        } else if ka == KIND_PHYS && kb == KIND_DISC {
            let id = body_id(user_b);
            if id < self.disc_impulses.len() {
                self.disc_impulses[id] += impulse.normal_impulses[0];
            }
        }
    }
}

pub struct ClassicWorld {
    world: World,
    scratch: ClassicScratch,
}

impl Default for ClassicWorld {
    fn default() -> Self {
        Self::new()
    }
}

impl ClassicWorld {
    pub fn new() -> Self {
        let mut world = World::new(Vec2::new(0.0, 20.0), false);
        world.warm_starting = false;
        Self {
            world,
            scratch: ClassicScratch::default(),
        }
    }

    /// Invalidate cached compiled shapes (call when loading a new arena or resetting a round with shrinking shapes).
    pub fn invalidate_shape_cache(&mut self) {
        self.scratch.shapes_populated = false;
        self.scratch.cached_shared_map = 0;
    }

    /// Compiles immutable map shapes, static AABBs, and exact LIFO mass sums once so
    /// many pooled `NativeSession`s can share a single read-only `Arc<CompiledMap>`.
    pub fn compile_map(physics: &NativeMapPhysics) -> Arc<CompiledMap> {
        let mut tmp = Self::new();
        tmp.fill_shapes_cache(
            &physics.shapes,
            &physics.fixtures,
            &physics.bodies,
            &physics.joints,
            &physics.ss,
        );
        Arc::new(CompiledMap {
            id: NEXT_COMPILED_MAP_ID.fetch_add(1, Ordering::Relaxed),
            shapes: tmp.world.shapes,
            shape_ids: tmp.scratch.shape_ids,
            compiled_bodies: tmp.scratch.compiled_bodies,
            compiled_fixtures: tmp.scratch.compiled_fixtures,
            body_has_non_gear_joint: tmp.scratch.body_has_non_gear_joint,
            body_has_prismatic: tmp.scratch.body_has_prismatic,
            map_shape_count: tmp.scratch.map_shape_count,
            shapes_has_shrink: tmp.scratch.shapes_has_shrink,
            disc_shape_id: tmp.scratch.disc_shape_id,
            wing_right_shape_id: tmp.scratch.wing_right_shape_id,
            wing_left_shape_id: tmp.scratch.wing_left_shape_id,
            arrow_shape_id: tmp.scratch.arrow_shape_id,
            disc_mass: tmp.scratch.disc_mass,
            vtol_disc_mass: tmp.scratch.vtol_disc_mass,
            arrow_mass: tmp.scratch.arrow_mass,
        })
    }

    #[inline]
    pub fn last_broken_joints_empty(&self) -> bool {
        self.scratch.broken_joints.is_empty()
    }

    fn load_compiled_map(&mut self, map: &CompiledMap) {
        self.world.shapes.clear();
        self.world.shapes.extend_from_slice(&map.shapes);
        self.scratch.shape_ids.clear();
        self.scratch.shape_ids.extend_from_slice(&map.shape_ids);
        self.scratch.compiled_bodies.clear();
        self.scratch.compiled_bodies.extend_from_slice(&map.compiled_bodies);
        self.scratch.compiled_fixtures.clear();
        self.scratch.compiled_fixtures.extend_from_slice(&map.compiled_fixtures);
        self.scratch.body_has_non_gear_joint.clear();
        self.scratch.body_has_non_gear_joint.extend_from_slice(&map.body_has_non_gear_joint);
        self.scratch.body_has_prismatic.clear();
        self.scratch.body_has_prismatic.extend_from_slice(&map.body_has_prismatic);
        self.scratch.map_shape_count = map.map_shape_count;
        self.scratch.shapes_has_shrink = map.shapes_has_shrink;
        self.scratch.disc_shape_id = map.disc_shape_id;
        self.scratch.wing_right_shape_id = map.wing_right_shape_id;
        self.scratch.wing_left_shape_id = map.wing_left_shape_id;
        self.scratch.arrow_shape_id = map.arrow_shape_id;
        self.scratch.disc_mass = map.disc_mass;
        self.scratch.vtol_disc_mass = map.vtol_disc_mass;
        self.scratch.arrow_mass = map.arrow_mass;
        self.scratch.shapes_populated = true;
    }

    fn fill_shapes_cache(
        &mut self,
        shapes: &[Option<NativeShape>],
        fixtures: &[Option<crate::map_state::NativeFixture>],
        bodies: &[Option<NativeBody>],
        joints: &[Option<NativeJoint>],
        ss: &[(usize, f64)],
    ) {
        let mut has_shrink = false;
        self.scratch.shape_ids.clear();
        self.scratch.shape_ids.reserve(shapes.len());
        self.world.shapes.clear();
        self.world.shapes.reserve(shapes.len());
        for (idx, maybe_shape) in shapes.iter().enumerate() {
            let Some(shape) = maybe_shape else {
                self.scratch.shape_ids.push(NULL_IDX);
                continue;
            };
            if shape.sk() {
                has_shrink = true;
            }
            match shape {
                NativeShape::Box(b) => {
                    let hw = Self::shape_extent(shape, idx, ss).unwrap() * 0.5;
                    let hh = b.h * 0.5;
                    let cos = safe_cos(b.a);
                    let sin = safe_sin(b.a);
                    let raw = [(hw, -hh), (hw, hh), (-hw, hh), (-hw, -hh)];
                    let verts: [Vec2; 4] = [
                        Vec2::new(cos * raw[0].0 - sin * raw[0].1 + b.c[0], sin * raw[0].0 + cos * raw[0].1 + b.c[1]),
                        Vec2::new(cos * raw[1].0 - sin * raw[1].1 + b.c[0], sin * raw[1].0 + cos * raw[1].1 + b.c[1]),
                        Vec2::new(cos * raw[2].0 - sin * raw[2].1 + b.c[0], sin * raw[2].0 + cos * raw[2].1 + b.c[1]),
                        Vec2::new(cos * raw[3].0 - sin * raw[3].1 + b.c[0], sin * raw[3].0 + cos * raw[3].1 + b.c[1]),
                    ];
                    let mut poly = PolygonShape::new();
                    poly.set_as_array(&verts);
                    let id = self.world.push_shape(Shape::Polygon(poly));
                    self.scratch.shape_ids.push(id);
                }
                NativeShape::Circle(c) => {
                    let r = Self::shape_extent(shape, idx, ss).unwrap();
                    let mut circle = CircleShape::new(r);
                    circle.set_local_position(Vec2::new(c.c[0], c.c[1]));
                    let id = self.world.push_shape(Shape::Circle(circle));
                    self.scratch.shape_ids.push(id);
                }
                NativeShape::Chain(_) => self.scratch.shape_ids.push(NULL_IDX),
                NativeShape::Polygon(p) => {
                    let id = if p.v.len() >= 3 {
                        let verts: Vec<Vec2> = p.v.iter().map(|pt| Vec2::new(pt[0], pt[1])).collect();
                        let mut poly = PolygonShape::new();
                        poly.set_as_array(&verts);
                        self.world.push_shape(Shape::Polygon(poly))
                    } else {
                        self.world.push_shape(Shape::Circle(CircleShape::new(2.0)))
                    };
                    self.scratch.shape_ids.push(id);
                }
            }
        }
        // Cache standard unit-radius disc, VTOL wings, and arrow shapes + exact LIFO mass sums
        // inside `map_shape_count` so `reset_keeping_shapes` preserves them across ticks.
        let mut entity_md = bonk_box2d::collision::MassData::default();
        let disc_shape = Shape::Circle(CircleShape::new(1.0));
        disc_shape.compute_mass(&mut entity_md, BASE_DENSITY);
        let (mut dm, mut dc, mut di) = (0.0f64, Vec2::ZERO, 0.0f64);
        bonk_box2d::dynamics::Body::accumulate_fixture_mass(&entity_md, &mut dm, &mut dc, &mut di);
        let disc_shape_id = self.world.push_shape(disc_shape);

        let mut wing_r = PolygonShape::new();
        wing_r.set_as_oriented_box(
            FOOT_HALF_WIDTH,
            FOOT_HALF_HEIGHT,
            Vec2::new(FOOT_OFFSET_X, FOOT_OFFSET_Y),
            0.0,
        );
        let wing_r_shape = Shape::Polygon(wing_r);
        let mut wing_l = PolygonShape::new();
        wing_l.set_as_oriented_box(
            FOOT_HALF_WIDTH,
            FOOT_HALF_HEIGHT,
            Vec2::new(-FOOT_OFFSET_X, FOOT_OFFSET_Y),
            0.0,
        );
        let wing_l_shape = Shape::Polygon(wing_l);

        // LIFO fixture order for VTOL disc: wing_l -> wing_r -> disc.
        let (mut vm, mut vc, mut vi) = (0.0f64, Vec2::ZERO, 0.0f64);
        wing_l_shape.compute_mass(&mut entity_md, WING_DENSITY);
        bonk_box2d::dynamics::Body::accumulate_fixture_mass(&entity_md, &mut vm, &mut vc, &mut vi);
        wing_r_shape.compute_mass(&mut entity_md, WING_DENSITY);
        bonk_box2d::dynamics::Body::accumulate_fixture_mass(&entity_md, &mut vm, &mut vc, &mut vi);
        self.world.shapes[disc_shape_id as usize].compute_mass(&mut entity_md, BASE_DENSITY);
        bonk_box2d::dynamics::Body::accumulate_fixture_mass(&entity_md, &mut vm, &mut vc, &mut vi);
        let wing_right_shape_id = self.world.push_shape(wing_r_shape);
        let wing_left_shape_id = self.world.push_shape(wing_l_shape);

        let mut arrow_box = PolygonShape::new();
        arrow_box.set_as_box(ARROW_HALF_WIDTH, ARROW_HALF_HEIGHT);
        let arrow_shape = Shape::Polygon(arrow_box);
        arrow_shape.compute_mass(&mut entity_md, ARROW_DENSITY);
        let (mut am, mut ac, mut ai) = (0.0f64, Vec2::ZERO, 0.0f64);
        bonk_box2d::dynamics::Body::accumulate_fixture_mass(&entity_md, &mut am, &mut ac, &mut ai);
        let arrow_shape_id = self.world.push_shape(arrow_shape);

        self.scratch.disc_shape_id = disc_shape_id;
        self.scratch.wing_right_shape_id = wing_right_shape_id;
        self.scratch.wing_left_shape_id = wing_left_shape_id;
        self.scratch.arrow_shape_id = arrow_shape_id;
        self.scratch.disc_mass = (dm, dc, di);
        self.scratch.vtol_disc_mass = (vm, vc, vi);
        self.scratch.arrow_mass = (am, ac, ai);

        self.scratch.map_shape_count = self.world.shapes.len();
        self.scratch.shapes_has_shrink = has_shrink;
        self.scratch.shapes_populated = true;

        // Precompute non-gear and prismatic joint flags once per map in O(joints).
        let body_count = bodies.len();
        self.scratch.body_has_non_gear_joint.clear();
        self.scratch.body_has_non_gear_joint.resize(body_count, false);
        self.scratch.body_has_prismatic.clear();
        self.scratch.body_has_prismatic.resize(body_count, false);
        for j in joints.iter().flatten() {
            if matches!(j, NativeJoint::Gear { .. }) {
                continue;
            }
            let is_prism = matches!(
                j,
                NativeJoint::Prismatic { .. }
                    | NativeJoint::LinearPath { .. }
                    | NativeJoint::LinearSpring { .. }
            );
            let (ba, bb) = joint_body_ids(j);
            if ba >= 0 && (ba as usize) < body_count {
                self.scratch.body_has_non_gear_joint[ba as usize] = true;
                if is_prism {
                    self.scratch.body_has_prismatic[ba as usize] = true;
                }
            }
            if bb >= 0 && (bb as usize) < body_count {
                self.scratch.body_has_non_gear_joint[bb as usize] = true;
                if is_prism {
                    self.scratch.body_has_prismatic[bb as usize] = true;
                }
            }
        }

        // Precompute body/fixture metadata, static AABBs, and exact LIFO mass sums.
        self.scratch.compiled_bodies.clear();
        self.scratch.compiled_fixtures.clear();
        let mut md = bonk_box2d::collision::MassData::default();
        for (idx, maybe_body) in bodies.iter().enumerate() {
            let Some(body_state) = maybe_body else { continue };
            let b_type = Self::resolved_body_type(body_state, fixtures);
            let has_non_gear_joint = self.scratch.body_has_non_gear_joint[idx];
            let category_bits: u16 = if (0..=14).contains(&body_state.s.f_c) {
                (1u16 << body_state.s.f_c) << 1
            } else {
                0
            };
            let mut mask_bits: u16 = 0xffff;
            if !body_state.s.f_p {
                mask_bits -= 1;
            }
            if !body_state.s.f_1 {
                mask_bits -= 4;
            }
            if !body_state.s.f_2 {
                mask_bits -= 8;
            }
            if !body_state.s.f_3 {
                mask_bits -= 16;
            }
            if !body_state.s.f_4 {
                mask_bits -= 32;
            }

            let mut xf = bonk_box2d::math::Transform::default();
            xf.position.set(body_state.p[0], body_state.p[1]);
            xf.r.set_angle(body_state.a);

            let fx_start = self.scratch.compiled_fixtures.len();
            for &fx_idx in &body_state.fx {
                let Some(Some(fx_state)) = fixtures.get(fx_idx) else { continue };
                if fx_state.np {
                    continue;
                }
                if let Some(Some(NativeShape::Chain(_))) = shapes.get(fx_state.sh) {
                    continue;
                }
                let Some(&shape_id) = self.scratch.shape_ids.get(fx_state.sh) else { continue };
                if shape_id == NULL_IDX {
                    continue;
                }
                let base_fric = fx_state.fr.unwrap_or(body_state.s.fric);
                let neg = fx_state.fp.unwrap_or(body_state.s.fricp);
                let mut density = fx_state.de.unwrap_or(body_state.s.de);
                if density <= 0.0 {
                    density = 0.0001;
                }
                let mut cached_aabb = AABB::default();
                let shape_ref = &self.world.shapes[shape_id as usize];
                shape_ref.compute_aabb(&mut cached_aabb, &xf);
                let (local_bounds, shape_radius) = match shape_ref {
                    Shape::Circle(c) => (AABB::new(c.m_p, c.m_p), c.m_radius),
                    Shape::Polygon(poly) => {
                        let v0 = poly.m_vertices[0];
                        let (mut lx, mut ly, mut ux, mut uy) = (v0.x, v0.y, v0.x, v0.y);
                        for v in &poly.m_vertices[1..] {
                            if v.x < lx {
                                lx = v.x;
                            }
                            if v.y < ly {
                                ly = v.y;
                            }
                            if v.x > ux {
                                ux = v.x;
                            }
                            if v.y > uy {
                                uy = v.y;
                            }
                        }
                        (AABB::new(Vec2::new(lx, ly), Vec2::new(ux, uy)), poly.m_radius)
                    }
                };
                self.scratch.compiled_fixtures.push(CompiledFixture {
                    fx_idx,
                    shape_id,
                    density,
                    friction: if neg { -base_fric } else { base_fric },
                    restitution: fx_state.re.unwrap_or(body_state.s.re),
                    user_data: pack_phys_fixture(fx_idx, fx_state.d, fx_state.ng, fx_state.ig),
                    cached_aabb,
                    local_bounds,
                    shape_radius,
                });
            }
            let fx_len = self.scratch.compiled_fixtures.len() - fx_start;

            // Accumulate mass in reverse insertion order to match `World::reset_mass_data`
            // walking the LIFO `fixture_list` bit-for-bit.
            let mut mass_sum = 0.0f64;
            let mut center_sum = Vec2::ZERO;
            let mut inertia_sum = 0.0f64;
            for cf in self.scratch.compiled_fixtures[fx_start..fx_start + fx_len]
                .iter()
                .rev()
            {
                if cf.density != 0.0 {
                    self.world.shapes[cf.shape_id as usize].compute_mass(&mut md, cf.density);
                    bonk_box2d::dynamics::Body::accumulate_fixture_mass(
                        &md,
                        &mut mass_sum,
                        &mut center_sum,
                        &mut inertia_sum,
                    );
                }
            }

            self.scratch.compiled_bodies.push(CompiledBody {
                idx,
                body_type: b_type,
                fixed_rotation: body_state.s.fr && !has_non_gear_joint,
                has_prismatic: self.scratch.body_has_prismatic[idx],
                skip_broadphase_move: false,
                category_bits,
                mask_bits,
                fx_start,
                fx_len,
                cached_pos: body_state.p,
                cached_angle: body_state.a,
                mass_sum,
                center_sum,
                inertia_sum,
            });
        }

        // Static fixtures created after the last dynamic/kinematic map body can skip
        // `move_buffer` when no projectiles are in flight without altering contact order.
        let last_non_static = self
            .scratch
            .compiled_bodies
            .iter()
            .rposition(|cb| cb.body_type != BodyType::Static);
        for (cb_i, cb) in self.scratch.compiled_bodies.iter_mut().enumerate() {
            let after_last_non_static = match last_non_static {
                None => true,
                Some(last) => cb_i > last,
            };
            cb.skip_broadphase_move = cb.body_type == BodyType::Static && after_last_non_static;
        }
    }

    /// Zero-allocation in-place step for RL training loops (`bonk-py`).
    /// Reuses all scratch buffers and shape caches while keeping IEEE-754 math 100% bit-exact.
    #[allow(clippy::too_many_arguments)]
    pub fn step_in_place_raw(
        &mut self,
        physics: &mut NativeMapPhysics,
        discs: &mut Vec<PhysicsDisc>,
        actions: &[u8],
        projectiles: &mut Vec<Option<PhysicsProjectile>>,
        cap_zones: &mut Vec<CapZoneState>,
        teams: &[i32],
        balances: &[f64],
        options: &ClassicWorldOptions,
        out_deaths: &mut Vec<ClassicDeath>,
        force_shape_rebuild: bool,
    ) {
        let NativeMapPhysics {
            ftu,
            ppm,
            shapes,
            fixtures,
            bodies,
            joints,
            bro: _,
            ss,
        } = physics;
        self.step_in_place_core(
            *ppm,
            shapes,
            fixtures,
            bodies,
            None,
            ftu,
            ss,
            joints,
            discs,
            actions,
            projectiles,
            cap_zones,
            teams,
            balances,
            options,
            out_deaths,
            force_shape_rebuild,
            None,
            true,
        );
        // Extract map body poses back into `physics.bodies` for the non-split path.
        for (idx, &handle) in self.scratch.body_handles.iter().enumerate() {
            if handle == NULL_IDX {
                continue;
            }
            if let Some(Some(out_b)) = bodies.get_mut(idx) {
                let b = &self.world.bodies[handle as usize];
                let p = b.get_position();
                out_b.p = [p.x, p.y];
                out_b.a = b.get_angle();
                out_b.av = b.angular_velocity;
                out_b.lv = [b.linear_velocity.x, b.linear_velocity.y];
            }
        }
    }

    /// Same as `step_in_place_raw`, optionally hydrating from a shared read-only
    /// `Arc<CompiledMap>` so a single worker-thread `ClassicWorld` can step thousands
    /// of pooled `NativeSession`s with minimal per-env memory footprint.
    #[allow(clippy::too_many_arguments)]
    pub fn step_in_place_raw_shared(
        &mut self,
        physics: &mut NativeMapPhysics,
        discs: &mut Vec<PhysicsDisc>,
        actions: &[u8],
        projectiles: &mut Vec<Option<PhysicsProjectile>>,
        cap_zones: &mut Vec<CapZoneState>,
        teams: &[i32],
        balances: &[f64],
        options: &ClassicWorldOptions,
        out_deaths: &mut Vec<ClassicDeath>,
        force_shape_rebuild: bool,
        shared_map: Option<&Arc<CompiledMap>>,
    ) {
        let NativeMapPhysics {
            ftu,
            ppm,
            shapes,
            fixtures,
            bodies,
            joints,
            bro: _,
            ss,
        } = physics;
        self.step_in_place_core(
            *ppm,
            shapes,
            fixtures,
            bodies,
            None,
            ftu,
            ss,
            joints,
            discs,
            actions,
            projectiles,
            cap_zones,
            teams,
            balances,
            options,
            out_deaths,
            force_shape_rebuild,
            shared_map,
            false,
        );
        // Extract map body poses back into `physics.bodies` for the non-split path.
        for (idx, &handle) in self.scratch.body_handles.iter().enumerate() {
            if handle == NULL_IDX {
                continue;
            }
            if let Some(Some(out_b)) = bodies.get_mut(idx) {
                let b = &self.world.bodies[handle as usize];
                let p = b.get_position();
                out_b.p = [p.x, p.y];
                out_b.a = b.get_angle();
                out_b.av = b.angular_velocity;
                out_b.lv = [b.linear_velocity.x, b.linear_velocity.y];
            }
        }
    }

    /// Same as `step_in_place_raw_shared`, but reads immutable geometry from a shared
    /// `&NativeMapPhysics` (e.g. `Arc<DynamicArena>`) and mutates only the compact per-env
    /// `MapRuntimeState` (`ftu`, body kinematics, shrinking extents, optional joints).
    #[allow(clippy::too_many_arguments)]
    pub fn step_in_place_raw_split(
        &mut self,
        base: &NativeMapPhysics,
        runtime: &mut MapRuntimeState,
        discs: &mut Vec<PhysicsDisc>,
        actions: &[u8],
        projectiles: &mut Vec<Option<PhysicsProjectile>>,
        cap_zones: &mut Vec<CapZoneState>,
        teams: &[i32],
        balances: &[f64],
        options: &ClassicWorldOptions,
        out_deaths: &mut Vec<ClassicDeath>,
        force_shape_rebuild: bool,
        shared_map: Option<&Arc<CompiledMap>>,
    ) {
        let mut empty_joints: [Option<NativeJoint>; 0] = [];
        let joints_mut: &mut [Option<NativeJoint>] = match runtime.joints.as_mut() {
            Some(j) => j.as_mut_slice(),
            None => &mut empty_joints,
        };
        self.step_in_place_core(
            base.ppm,
            &base.shapes,
            &base.fixtures,
            &base.bodies,
            Some(&mut runtime.bodies),
            &mut runtime.ftu,
            &mut runtime.ss,
            joints_mut,
            discs,
            actions,
            projectiles,
            cap_zones,
            teams,
            balances,
            options,
            out_deaths,
            force_shape_rebuild,
            shared_map,
            false,
        );
    }

    #[allow(clippy::too_many_arguments)]
    fn step_in_place_core(
        &mut self,
        ppm: f64,
        shapes: &[Option<NativeShape>],
        fixtures: &[Option<crate::map_state::NativeFixture>],
        bodies: &[Option<NativeBody>],
        mut body_states: Option<&mut [BodyRuntimeState]>,
        ftu_mut: &mut Option<i32>,
        ss_mut: &mut Vec<(usize, f64)>,
        joints_mut: &mut [Option<NativeJoint>],
        discs: &mut Vec<PhysicsDisc>,
        actions: &[u8],
        projectiles: &mut Vec<Option<PhysicsProjectile>>,
        cap_zones: &mut Vec<CapZoneState>,
        teams: &[i32],
        balances: &[f64],
        options: &ClassicWorldOptions,
        out_deaths: &mut Vec<ClassicDeath>,
        force_shape_rebuild: bool,
        shared_map: Option<&Arc<CompiledMap>>,
        reuse_unshared_cache: bool,
    ) {
        self.scratch.broken_joints.clear();
        let entry_ftu = *ftu_mut;
        let simulate = entry_ftu.map(|v| v == -1).unwrap_or(true);
        let apply_cf = entry_ftu == Some(-1);

        // Compute shrinking shapes into reusable scratch before updating `ss_mut`.
        self.scratch.next_ss.clear();
        let mut has_radial_fz = false;
        let mut has_active_fz = false;
        if let Some(ftu) = entry_ftu {
            if ftu <= 1 {
                for (idx, maybe_shape) in shapes.iter().enumerate() {
                    let Some(shape) = maybe_shape else { continue };
                    if !shape.sk() {
                        continue;
                    }
                    match shape {
                        NativeShape::Box(_) => {
                            let cur = Self::shape_extent(shape, idx, ss_mut).unwrap();
                            self.scratch.next_ss.push((idx, (cur - 0.03).max(1.0)));
                        }
                        NativeShape::Circle(_) => {
                            let cur = Self::shape_extent(shape, idx, ss_mut).unwrap();
                            self.scratch.next_ss.push((idx, (cur - 0.015).max(0.5)));
                        }
                        _ => {}
                    }
                }
            }
        }
        for b in bodies.iter().flatten() {
            if b.fz.on {
                has_active_fz = true;
                if b.fz.t == 2 || b.fz.t == 3 {
                    has_radial_fz = true;
                    break;
                }
            }
        }

        // Update disc hit timers & sort indices by disc.id (fast path avoids sort call when ordered).
        self.scratch.sorted_indices.clear();
        let mut max_disc_id = 0usize;
        let mut prev_id = 0usize;
        let mut already_sorted = true;
        for (idx, d) in discs.iter_mut().enumerate() {
            if d.lht != 0 {
                d.lht -= 1;
            }
            if d.lht == 0 {
                d.lhid = -1;
            }
            if d.id > max_disc_id {
                max_disc_id = d.id;
            }
            if idx > 0 && d.id < prev_id {
                already_sorted = false;
            }
            prev_id = d.id;
            self.scratch.sorted_indices.push(idx);
        }
        if !already_sorted {
            if self.scratch.sorted_indices.len() == 2 {
                self.scratch.sorted_indices.swap(0, 1);
            } else {
                self.scratch.sorted_indices.sort_by_key(|&idx| discs[idx].id);
            }
        }

        let id_len = max_disc_id + 1;
        self.scratch.released_arrows.clear();
        self.scratch.released_ids.clear();
        self.scratch.released_ids.resize(id_len, false);

        if simulate && options.mode.is_arrow() {
            for &idx in &self.scratch.sorted_indices {
                let disc = &discs[idx];
                let bits = actions.get(disc.id).copied().unwrap_or(0);
                if disc.alive && (bits & INPUT_SECONDARY) == 0 && disc.ds > 0 {
                    let angle = disc.da * (std::f64::consts::PI / 180.0);
                    let speed = ARROW_SPEED_BASE + disc.ds as f64;
                    self.scratch.released_arrows.push(PhysicsProjectile {
                        x: disc.x + safe_cos(angle) * ARROW_SPAWN_OFFSET,
                        y: disc.y + safe_sin(angle) * ARROW_SPAWN_OFFSET,
                        a: angle,
                        av: 0.0,
                        did: disc.id,
                        xv: safe_cos(angle) * speed,
                        yv: safe_sin(angle) * speed,
                        fte: ARROW_LIFETIME,
                        team: teams.get(disc.id).copied().unwrap_or(1),
                    });
                    self.scratch.released_ids[disc.id] = true;
                }
            }
        }

        // Rebuild Box2D world in reusable arena (exact native order), keeping compiled map shapes
        // and cached entity shapes (unit disc, VTOL wings, arrow box).
        let use_shared = match shared_map {
            Some(map) if !force_shape_rebuild && !map.shapes_has_shrink => {
                if self.scratch.cached_shared_map != map.id || !self.scratch.shapes_populated {
                    self.load_compiled_map(map);
                    self.scratch.cached_shared_map = map.id;
                }
                true
            }
            _ => false,
        };
        // When a thread-local `ClassicWorld` is shared across multiple sessions/maps
        // (`reuse_unshared_cache == false`), never reuse an unshared shape cache across
        // calls because `cached_shared_map == 0` does not identify which map owns it.
        let needs_shape_rebuild = !use_shared
            && (!reuse_unshared_cache
                || !self.scratch.shapes_populated
                || force_shape_rebuild
                || self.scratch.shapes_has_shrink
                || self.scratch.cached_shared_map != 0);
        let keep_shapes = if needs_shape_rebuild {
            0
        } else {
            self.scratch.map_shape_count
        };
        self.world
            .reset_keeping_shapes(Vec2::new(0.0, 20.0), keep_shapes);
        if needs_shape_rebuild {
            self.scratch.cached_shared_map = 0;
            self.fill_shapes_cache(shapes, fixtures, bodies, joints_mut, ss_mut);
        }
        self.world.warm_starting = false;
        let ground = self.world.create_body(&BodyDef {
            body_type: BodyType::Static,
            user_data: pack_body(KIND_GROUND, 0),
            ..Default::default()
        });

        self.scratch.body_handles.clear();
        self.scratch.body_handles.resize(bodies.len(), NULL_IDX);
        self.scratch.fx_handles.clear();
        self.scratch.fx_handles.resize(fixtures.len(), NULL_IDX);
        self.scratch.joint_handles.clear();
        self.scratch.joint_handles.resize(joints_mut.len(), NULL_IDX);

        self.scratch.disc_handles.clear();
        self.scratch.disc_handles.resize(id_len, NULL_IDX);
        self.scratch.disc_radii.clear();
        self.scratch.disc_radii.resize(id_len, 1.0);
        self.scratch.disc_energies.clear();
        self.scratch.disc_energies.resize(id_len, 1000.0);
        self.scratch.disc_draw_states.clear();
        self.scratch.disc_draw_states.resize(id_len, false);
        self.scratch.disc_teams.clear();
        self.scratch.disc_teams.resize(id_len, 1);
        self.scratch.vtol_moves.clear();
        self.scratch.vtol_moves.resize(id_len, VtolMove::None);
        self.scratch.retained_swings.clear();
        self.scratch.retained_swings.resize(id_len, false);
        self.scratch.fired_swings.clear();
        self.scratch.fired_swings.resize(id_len, false);

        // 1. Build disc bodies.
        for &slot_idx in &self.scratch.sorted_indices {
            let disc = &mut discs[slot_idx];
            if !disc.alive {
                continue;
            }
            let bits = actions.get(disc.id).copied().unwrap_or(0);
            let heavy = (bits & INPUT_HEAVY) != 0;
            let radius = canonical_radius(balances.get(disc.id).copied().unwrap_or(0.0));
            let arrow_drawing = options.mode.is_arrow() && disc.ds != 0;
            self.scratch.disc_draw_states[disc.id] = arrow_drawing;

            let retained = options.mode == ClassicMode::Grapple
                && disc.swing.is_some()
                && (bits & INPUT_SECONDARY) != 0;
            if retained {
                self.scratch.retained_swings[disc.id] = true;
            }

            let mut energy = disc.energy;
            match options.mode {
                ClassicMode::Grapple => {
                    if retained {
                        energy = (energy - GRAPPLE_ENERGY_DRAIN).max(0.0);
                        if energy < GRAPPLE_ENERGY_THRESHOLD {
                            energy = 0.0;
                            disc.swing = None;
                        }
                    } else {
                        energy = (energy + GRAPPLE_ENERGY_RECHARGE).min(1000.0);
                    }
                }
                ClassicMode::Arrow | ClassicMode::ArrowDeath => {
                    if simulate {
                        energy = (energy + ARROW_ENERGY_RECHARGE).min(1000.0);
                    }
                }
                ClassicMode::Simple => {}
                ClassicMode::Classic | ClassicMode::Vtol => {
                    energy = if heavy {
                        (disc.energy - 10.0).max(0.0)
                    } else {
                        (disc.energy + 5.0).min(1000.0)
                    };
                }
            }
            if self.scratch.released_ids[disc.id] {
                energy = ARROW_FIRE_ENERGY;
                disc.ds = 0;
            }
            if simulate && options.mode.is_arrow() && (bits & INPUT_SECONDARY) != 0 && energy == 1000.0 {
                if disc.ds < 100 {
                    disc.ds += 1;
                }
                if (bits & INPUT_LEFT) != 0 {
                    disc.da = wrap_degrees(disc.da - 5.0);
                }
                if (bits & INPUT_RIGHT) != 0 {
                    disc.da = wrap_degrees(disc.da + 5.0);
                }
            }
            if options.mode == ClassicMode::Vtol && simulate {
                let mv = vtol_move_type(bits);
                self.scratch.vtol_moves[disc.id] = mv;
                disc.vt = mv as i32;
            }

            let density = if heavy && !arrow_drawing && options.mode != ClassicMode::Simple {
                BASE_DENSITY + 3.7 * (energy / 1000.0) * BASE_DENSITY
            } else {
                BASE_DENSITY
            };
            let team = teams.get(disc.id).copied().unwrap_or(1);
            self.scratch.disc_radii[disc.id] = radius;
            self.scratch.disc_energies[disc.id] = energy;
            self.scratch.disc_teams[disc.id] = team;

            let b_id = self.world.create_body(&BodyDef {
                body_type: BodyType::Dynamic,
                position: Vec2::new(disc.x, disc.y),
                angle: disc.angle,
                linear_velocity: Vec2::new(disc.xv, disc.yv),
                angular_velocity: disc.angular_velocity,
                linear_damping: DISC_LINEAR_DAMPING,
                angular_damping: DISC_ANGULAR_DAMPING,
                fixed_rotation: options.mode != ClassicMode::Vtol,
                bullet: true,
                allow_sleep: false,
                user_data: pack_body(KIND_DISC, disc.id),
                ..Default::default()
            });
            let disc_filter = FilterData {
                category_bits: 1,
                mask_bits: 0xffff,
                group_index: 0,
            };
            if radius == 1.0 {
                self.world.create_fixture_with_shape(
                    b_id,
                    self.scratch.disc_shape_id,
                    density,
                    DISC_FRICTION,
                    DISC_RESTITUTION,
                    false,
                    disc_filter,
                    FX_FLAG_DISC_BODY,
                );
                if options.mode == ClassicMode::Vtol {
                    for wing_shape_id in [
                        self.scratch.wing_right_shape_id,
                        self.scratch.wing_left_shape_id,
                    ] {
                        self.world.create_fixture_with_shape(
                            b_id,
                            wing_shape_id,
                            WING_DENSITY,
                            WING_FRICTION,
                            WING_RESTITUTION,
                            false,
                            disc_filter,
                            FX_FLAG_DISC_WING,
                        );
                    }
                }
                if density == BASE_DENSITY {
                    let (ms, cs, is) = if options.mode == ClassicMode::Vtol {
                        self.scratch.vtol_disc_mass
                    } else {
                        self.scratch.disc_mass
                    };
                    self.world.bodies[b_id as usize].set_mass_data_computed(ms, cs, is);
                } else {
                    self.world.reset_mass_data(b_id);
                }
            } else {
                self.world.create_fixture(
                    b_id,
                    &FixtureDef {
                        shape: Shape::Circle(CircleShape::new(radius)),
                        density,
                        friction: DISC_FRICTION,
                        restitution: DISC_RESTITUTION,
                        filter: disc_filter,
                        user_data: FX_FLAG_DISC_BODY,
                        ..Default::default()
                    },
                );
                if options.mode == ClassicMode::Vtol {
                    for offset_x in [FOOT_OFFSET_X, -FOOT_OFFSET_X] {
                        let mut wing = PolygonShape::new();
                        wing.set_as_oriented_box(
                            FOOT_HALF_WIDTH * radius,
                            FOOT_HALF_HEIGHT * radius,
                            Vec2::new(offset_x * radius, FOOT_OFFSET_Y * radius),
                            0.0,
                        );
                        self.world.create_fixture(
                            b_id,
                            &FixtureDef {
                                shape: Shape::Polygon(wing),
                                density: WING_DENSITY,
                                friction: WING_FRICTION,
                                restitution: WING_RESTITUTION,
                                filter: disc_filter,
                                user_data: FX_FLAG_DISC_WING,
                                ..Default::default()
                            },
                        );
                    }
                }
                self.world.reset_mass_data(b_id);
            }
            self.world.bodies[b_id as usize].linear_velocity.set(disc.xv, disc.yv);
            self.scratch.disc_handles[disc.id] = b_id;
        }

        // 2. Build map bodies & fixtures from precomputed cache (exact native order).
        let no_projectiles = projectiles.is_empty();
        // Bit-exact swept-AABB fixture culling for a single large rotation-locked body:
        // skips fixtures that cannot possibly overlap any disc or colliding map body this tick
        // (or be hit by a jump raycast). Preserves exact contact-list order by aborting if any
        // target overlaps 2+ kept fixtures (or 1 kept fixture plus another non-dom target).
        let mut cull_dom_cb_i = usize::MAX;
        if no_projectiles
            && !has_active_fz
            && !self.scratch.shapes_has_shrink
            && options.mode != ClassicMode::Vtol
            && self.scratch.compiled_fixtures.len() >= 16
        {
            let mut grapple_risk = false;
            if options.mode == ClassicMode::Grapple {
                for &slot_idx in &self.scratch.sorted_indices {
                    let disc = &discs[slot_idx];
                    if !disc.alive {
                        continue;
                    }
                    let bits = actions.get(disc.id).copied().unwrap_or(0);
                    if (bits & INPUT_SECONDARY) != 0
                        && (self.scratch.retained_swings[disc.id]
                            || (disc.swing.is_none()
                                && self.scratch.disc_energies[disc.id] > GRAPPLE_ENERGY_THRESHOLD))
                    {
                        grapple_risk = true;
                        break;
                    }
                }
            }
            if !grapple_risk {
                let mut best_fx_len = 7usize;
                let mut best_cb_i = usize::MAX;
                for (cb_i, cb) in self.scratch.compiled_bodies.iter().enumerate() {
                    if cb.fx_len <= best_fx_len {
                        continue;
                    }
                    let Some(bs_base) = bodies[cb.idx].as_ref() else { continue };
                    let (bp, ba, bav) = match body_states.as_deref().and_then(|s| s.get(cb.idx)) {
                        Some(st) => (st.p, st.a, st.av),
                        None => (bs_base.p, bs_base.a, bs_base.av),
                    };
                    let is_static_cached = cb.body_type == BodyType::Static
                        && bp[0] == cb.cached_pos[0]
                        && bp[1] == cb.cached_pos[1]
                        && ba == cb.cached_angle;
                    let is_rot_locked_zero = (cb.fixed_rotation || cb.has_prismatic)
                        && ba.abs() < 1e-6
                        && bav.abs() < 1e-4;
                    // Dynamic rotation-locked bodies can drift under gravity/cf/joints and permute
                    // `b2DynamicTree` topology; restrict exact culling to cached static bodies.
                    if is_static_cached || (options.rl_fast_cull && is_rot_locked_zero) {
                        best_fx_len = cb.fx_len;
                        best_cb_i = cb_i;
                    }
                }
                if best_cb_i != usize::MAX {
                    let dom_cb = self.scratch.compiled_bodies[best_cb_i];
                    let dom_base = bodies[dom_cb.idx].as_ref().unwrap();
                    let (dom_p, dom_a, dom_lv) = match body_states.as_deref().and_then(|s| s.get(dom_cb.idx)) {
                        Some(st) => (st.p, st.a, st.lv),
                        None => (dom_base.p, dom_base.a, dom_base.lv),
                    };
                    let dom_is_static = dom_cb.body_type == BodyType::Static;
                    let dt = 1.0 / (options.delta_ms * options.step_scale as f64);
                    // Tight directional velocity-aware swept padding (capped at Box2D MAX_TRANSLATION = 2.0).
                    let vel_pad = |v: f64, margin: f64| -> (f64, f64) {
                        let disp = (v * dt).clamp(-2.0, 2.0);
                        if disp >= 0.0 {
                            (margin, disp + margin)
                        } else {
                            (-disp + margin, margin)
                        }
                    };
                    let (dom_px0, dom_px1) = if dom_is_static {
                        (0.12, 0.12)
                    } else {
                        vel_pad(dom_lv[0], 0.25)
                    };
                    let (dom_py0, dom_py1) = if dom_is_static {
                        (0.12, 0.12)
                    } else {
                        vel_pad(dom_lv[1], 0.25)
                    };
                    let dom_use_cached = dom_p[0] == dom_cb.cached_pos[0]
                        && dom_p[1] == dom_cb.cached_pos[1]
                        && dom_a == dom_cb.cached_angle;

                    self.scratch.cull_targets.clear();
                    // Add all alive discs with directional velocity-aware swept + jump-ray padding.
                    // `disc_cat = 1`, `disc_mask = 0xffff`.
                    let mut all_targets_ok = true;
                    for &slot_idx in &self.scratch.sorted_indices {
                        let disc = &discs[slot_idx];
                        if !disc.alive {
                            continue;
                        }
                        if (dom_cb.mask_bits & 1) == 0 || (0xffffu16 & dom_cb.category_bits) == 0 {
                            continue;
                        }
                        let r = self.scratch.disc_radii[disc.id];
                        let (px0, px1) = vel_pad(disc.xv, 0.28);
                        let (py0, py1) = vel_pad(disc.yv, 0.28);
                        let aabb = AABB::new(
                            Vec2::new(disc.x - r - px0, disc.y - r - py0),
                            Vec2::new(disc.x + r + px1, disc.y + r + py1 + 0.15),
                        );
                        self.scratch.cull_targets.push((
                            aabb,
                            1u16,
                            0xffffu16,
                            true,
                            usize::MAX - disc.id,
                            false,
                        ));
                    }
                    // Add any non-dom map body fixtures that can collide with dom OR with discs.
                    for (cb_i, cb) in self.scratch.compiled_bodies.iter().enumerate() {
                        if cb_i == best_cb_i {
                            continue;
                        }
                        let collides_dom = (cb.mask_bits & dom_cb.category_bits) != 0
                            && (dom_cb.mask_bits & cb.category_bits) != 0;
                        let collides_disc = (cb.mask_bits & 1) != 0;
                        if options.rl_fast_cull && !collides_dom && !collides_disc {
                            continue;
                        }
                        let Some(bs_base) = bodies[cb.idx].as_ref() else { continue };
                        let (bp, ba, blv, bav) = match body_states.as_deref().and_then(|s| s.get(cb.idx)) {
                            Some(st) => (st.p, st.a, st.lv, st.av),
                            None => (bs_base.p, bs_base.a, bs_base.lv, bs_base.av),
                        };
                        let cb_is_static = cb.body_type == BodyType::Static;
                        if !cb_is_static && !cb.fixed_rotation && bav.abs() >= 1e-4 {
                            all_targets_ok = false;
                            break;
                        }
                        let (px0, px1, py0, py1) = if cb_is_static {
                            (0.12, 0.12, 0.12, 0.12)
                        } else {
                            let (x0, x1) = vel_pad(blv[0], 0.28);
                            let (y0, y1) = vel_pad(blv[1], 0.28);
                            (x0, x1, y0, y1)
                        };
                        let is_cached = bp[0] == cb.cached_pos[0]
                            && bp[1] == cb.cached_pos[1]
                            && ba == cb.cached_angle;
                        let is_zero_a = ba.abs() < 1e-6;
                        if !is_cached && !is_zero_a {
                            all_targets_ok = false;
                            break;
                        }
                        for cf_i in cb.fx_start..cb.fx_start + cb.fx_len {
                            let cf = self.scratch.compiled_fixtures[cf_i];
                            let faabb = if is_cached {
                                cf.cached_aabb
                            } else {
                                let px = bp[0];
                                let py = bp[1];
                                let r = cf.shape_radius;
                                AABB::new(
                                    Vec2::new(
                                        (px + cf.local_bounds.lower_bound.x) - r,
                                        (py + cf.local_bounds.lower_bound.y) - r,
                                    ),
                                    Vec2::new(
                                        (px + cf.local_bounds.upper_bound.x) + r,
                                        (py + cf.local_bounds.upper_bound.y) + r,
                                    ),
                                )
                            };
                            let padded = AABB::new(
                                Vec2::new(faabb.lower_bound.x - px0, faabb.lower_bound.y - py0),
                                Vec2::new(faabb.upper_bound.x + px1, faabb.upper_bound.y + py1),
                            );
                            self.scratch.cull_targets.push((
                                padded,
                                cb.category_bits,
                                cb.mask_bits,
                                collides_dom,
                                cb.idx,
                                cb_is_static,
                            ));
                        }
                    }

                    if all_targets_ok {
                        let t_len = self.scratch.cull_targets.len();
                        self.scratch.cull_target_hits.clear();
                        self.scratch.cull_target_hits.resize(t_len, 0);
                        self.scratch.cull_kept_fx.clear();
                        let mut abort = false;
                        for cf_i in dom_cb.fx_start..dom_cb.fx_start + dom_cb.fx_len {
                            let cf = self.scratch.compiled_fixtures[cf_i];
                            let faabb = if dom_use_cached {
                                cf.cached_aabb
                            } else {
                                let px = dom_p[0];
                                let py = dom_p[1];
                                let r = cf.shape_radius;
                                AABB::new(
                                    Vec2::new(
                                        (px + cf.local_bounds.lower_bound.x) - r,
                                        (py + cf.local_bounds.lower_bound.y) - r,
                                    ),
                                    Vec2::new(
                                        (px + cf.local_bounds.upper_bound.x) + r,
                                        (py + cf.local_bounds.upper_bound.y) + r,
                                    ),
                                )
                            };
                            let padded = AABB::new(
                                Vec2::new(
                                    faabb.lower_bound.x - dom_px0,
                                    faabb.lower_bound.y - dom_py0,
                                ),
                                Vec2::new(
                                    faabb.upper_bound.x + dom_px1,
                                    faabb.upper_bound.y + dom_py1,
                                ),
                            );
                            let mut any_hit = false;
                            for (ti, &(ref taabb, _tcat, _tmask, collides_dom, _, _)) in
                                self.scratch.cull_targets.iter().enumerate()
                            {
                                    if collides_dom && padded.test_overlap(taabb) {
                                        any_hit = true;
                                        if !options.rl_fast_cull {
                                            self.scratch.cull_target_hits[ti] += 1;
                                            if self.scratch.cull_target_hits[ti] >= 2 {
                                                abort = true;
                                                break;
                                            }
                                        }
                                    }
                            }
                            if abort {
                                break;
                            }
                            if any_hit {
                                self.scratch.cull_kept_fx.push(cf_i);
                            }
                        }
                        // Removing culled `dom` fixtures alters `b2DynamicTree` topology, which can
                        // permute DFS contact-list order for any target with >= 2 total overlapping
                        // fixtures (dom hits + other non-dom fixtures on different bodies, excluding
                        // static-static). Abort whenever any target could experience >= 2 contacts.
                        if !options.rl_fast_cull && !abort {
                            for (ti, &hits) in self.scratch.cull_target_hits.iter().enumerate() {
                                let (taabb, tcat, tmask, _, t_body, t_static) =
                                    self.scratch.cull_targets[ti];
                                let mut total = hits;
                                for (tj, &(ref oaabb, ocat, omask, _, o_body, o_static)) in
                                    self.scratch.cull_targets.iter().enumerate()
                                {
                                    if tj == ti || t_body == o_body || (t_static && o_static) {
                                        continue;
                                    }
                                    if (tmask & ocat) != 0
                                        && (omask & tcat) != 0
                                        && taabb.test_overlap(oaabb)
                                    {
                                        total += 1;
                                        if total >= 2 {
                                            abort = true;
                                            break;
                                        }
                                    }
                                }
                                if abort {
                                    break;
                                }
                            }
                        }
                        if !abort {
                            cull_dom_cb_i = best_cb_i;
                        }
                    }
                }
            }
        }

        for cb_i in 0..self.scratch.compiled_bodies.len() {
            let cb = self.scratch.compiled_bodies[cb_i];
            let idx = cb.idx;
            let Some(body_state) = bodies[idx].as_ref() else { continue };
            let (bp, ba, blv, bav) = match body_states.as_deref().and_then(|s| s.get(idx)) {
                Some(st) => (st.p, st.a, st.lv, st.av),
                None => (body_state.p, body_state.a, body_state.lv, body_state.av),
            };
            let b_id = self.world.create_body(&BodyDef {
                body_type: cb.body_type,
                position: Vec2::new(bp[0], bp[1]),
                angle: ba,
                linear_velocity: Vec2::new(blv[0], blv[1]),
                angular_velocity: bav,
                linear_damping: body_state.s.ld,
                angular_damping: body_state.s.ad,
                fixed_rotation: cb.fixed_rotation,
                bullet: body_state.s.bu,
                allow_sleep: false,
                user_data: pack_body(KIND_PHYS, idx),
                ..Default::default()
            });
            self.scratch.body_handles[idx] = b_id;

            let filter = FilterData {
                category_bits: cb.category_bits,
                mask_bits: cb.mask_bits,
                group_index: 0,
            };
            let use_cached_aabb = bp[0] == cb.cached_pos[0]
                && bp[1] == cb.cached_pos[1]
                && ba == cb.cached_angle;
            let axis_aligned_zero = ba == 0.0;
            let track_move = !(cb.skip_broadphase_move && no_projectiles);

            if cb_i == cull_dom_cb_i {
                for kept_i in 0..self.scratch.cull_kept_fx.len() {
                    let cf_i = self.scratch.cull_kept_fx[kept_i];
                    let cf = self.scratch.compiled_fixtures[cf_i];
                    let f_id = if use_cached_aabb {
                        self.world.create_fixture_with_shape_and_aabb(
                            b_id,
                            cf.shape_id,
                            cf.density,
                            cf.friction,
                            cf.restitution,
                            false,
                            filter,
                            cf.user_data,
                            cf.cached_aabb,
                            track_move,
                        )
                    } else if axis_aligned_zero {
                        let px = bp[0];
                        let py = bp[1];
                        let r = cf.shape_radius;
                        let aabb = AABB::new(
                            Vec2::new(
                                (px + cf.local_bounds.lower_bound.x) - r,
                                (py + cf.local_bounds.lower_bound.y) - r,
                            ),
                            Vec2::new(
                                (px + cf.local_bounds.upper_bound.x) + r,
                                (py + cf.local_bounds.upper_bound.y) + r,
                            ),
                        );
                        self.world.create_fixture_with_shape_and_aabb(
                            b_id,
                            cf.shape_id,
                            cf.density,
                            cf.friction,
                            cf.restitution,
                            false,
                            filter,
                            cf.user_data,
                            aabb,
                            true,
                        )
                    } else {
                        self.world.create_fixture_with_shape(
                            b_id,
                            cf.shape_id,
                            cf.density,
                            cf.friction,
                            cf.restitution,
                            false,
                            filter,
                            cf.user_data,
                        )
                    };
                    self.scratch.fx_handles[cf.fx_idx] = f_id;
                }
            } else {
                for cf_i in cb.fx_start..cb.fx_start + cb.fx_len {
                    let cf = self.scratch.compiled_fixtures[cf_i];
                    let f_id = if use_cached_aabb {
                        self.world.create_fixture_with_shape_and_aabb(
                            b_id,
                            cf.shape_id,
                            cf.density,
                            cf.friction,
                            cf.restitution,
                            false,
                            filter,
                            cf.user_data,
                            cf.cached_aabb,
                            track_move,
                        )
                    } else if axis_aligned_zero {
                        // Exact IEEE-754 order for identity rotation: (pos + min_v) - radius.
                        let px = bp[0];
                        let py = bp[1];
                        let r = cf.shape_radius;
                        let aabb = AABB::new(
                            Vec2::new(
                                (px + cf.local_bounds.lower_bound.x) - r,
                                (py + cf.local_bounds.lower_bound.y) - r,
                            ),
                            Vec2::new(
                                (px + cf.local_bounds.upper_bound.x) + r,
                                (py + cf.local_bounds.upper_bound.y) + r,
                            ),
                        );
                        self.world.create_fixture_with_shape_and_aabb(
                            b_id,
                            cf.shape_id,
                            cf.density,
                            cf.friction,
                            cf.restitution,
                            false,
                            filter,
                            cf.user_data,
                            aabb,
                            true,
                        )
                    } else {
                        self.world.create_fixture_with_shape(
                            b_id,
                            cf.shape_id,
                            cf.density,
                            cf.friction,
                            cf.restitution,
                            false,
                            filter,
                            cf.user_data,
                        )
                    };
                    self.scratch.fx_handles[cf.fx_idx] = f_id;
                }
            }
            self.world.bodies[b_id as usize].set_mass_data_computed(
                cb.mass_sum,
                cb.center_sum,
                cb.inertia_sum,
            );
            self.world.bodies[b_id as usize]
                .linear_velocity
                .set(blv[0], blv[1]);

            if apply_cf {
                let cf = body_state.cf;
                if cf.x != 0.0 || cf.y != 0.0 {
                    let mut v = Vec2::new(cf.x, cf.y);
                    if !cf.w {
                        v = self.world.bodies[b_id as usize].get_world_vector(v);
                    }
                    self.world.bodies[b_id as usize].linear_velocity.x += v.x;
                    self.world.bodies[b_id as usize].linear_velocity.y += v.y;
                }
                if cf.ct != 0.0 {
                    self.world.bodies[b_id as usize].angular_velocity += cf.ct;
                }
            }
        }

        // 3. Build joints (non-gear, then gear).
        if !joints_mut.is_empty() {
            for idx in 0..joints_mut.len() {
                let Some(joint) = joints_mut[idx].as_ref() else { continue };
                if matches!(joint, NativeJoint::Gear { .. }) {
                    continue;
                }
                let handle = self.create_map_joint_raw(joint, ground);
                self.scratch.joint_handles[idx] = handle;
            }
            for idx in 0..joints_mut.len() {
                let Some(NativeJoint::Gear { ja, jb, r }) = joints_mut[idx].as_ref() else { continue };
                let h1 = self.scratch.joint_handles.get(*ja).copied().unwrap_or(NULL_IDX);
                let h2 = self.scratch.joint_handles.get(*jb).copied().unwrap_or(NULL_IDX);
                if h1 == NULL_IDX || h2 == NULL_IDX {
                    continue;
                }
                let ba = self.world.joints[h1 as usize].body_a;
                let bb = self.world.joints[h2 as usize].body_a;
                let handle = self.world.create_joint(&JointDef::Gear(GearJointDef {
                    body_a: ba,
                    body_b: bb,
                    collide_connected: false,
                    joint1: h1,
                    joint2: h2,
                    ratio: *r,
                    user_data: idx as u64,
                }));
                self.scratch.joint_handles[idx] = handle;
            }
        }

        // 4. Tag cap-zone fixtures.
        for (z_idx, cz) in cap_zones.iter().enumerate() {
            if let Some(&fx_id) = self.scratch.fx_handles.get(cz.i) {
                if fx_id != NULL_IDX {
                    let cur = self.world.fixtures[fx_id as usize].user_data;
                    self.world.fixtures[fx_id as usize].user_data = tag_capzone(cur, z_idx, cz.ty);
                }
            }
        }

        // 5. Rebuild retained grapple swing distance joints.
        if options.mode == ClassicMode::Grapple {
            for &slot_idx in &self.scratch.sorted_indices {
                let disc = &discs[slot_idx];
                if !disc.alive || !self.scratch.retained_swings[disc.id] {
                    continue;
                }
                let Some(swing) = disc.swing else { continue };
                let disc_body = self.scratch.disc_handles[disc.id];
                if disc_body == NULL_IDX {
                    continue;
                }
                let target_body = self.scratch.body_handles.get(swing.b).copied().unwrap_or(NULL_IDX);
                if target_body == NULL_IDX {
                    continue;
                }
                let anchor_world = self.world.bodies[target_body as usize]
                    .get_world_point(Vec2::new(swing.p[0], swing.p[1]));
                let disc_pos = self.world.bodies[disc_body as usize].get_position();
                let dist = ((disc_pos.x - anchor_world.x).powi(2)
                    + (disc_pos.y - anchor_world.y).powi(2))
                .sqrt();
                self.world.create_joint(&JointDef::Distance(DistanceJointDef {
                    body_a: disc_body,
                    body_b: target_body,
                    local_anchor_a: Vec2::ZERO,
                    local_anchor_b: Vec2::new(swing.p[0], swing.p[1]),
                    length: swing.l,
                    frequency_hz: if dist < swing.l {
                        GRAPPLE_SLACK_FREQUENCY
                    } else {
                        GRAPPLE_SWING_FREQUENCY
                    },
                    damping_ratio: 0.0,
                    collide_connected: true,
                    user_data: 0,
                }));
            }
        }

        // 6. Build existing projectile bodies.
        self.scratch.proj_handles.clear();
        self.scratch.arrow_did.clear();
        self.scratch.arrow_team.clear();
        if !projectiles.is_empty() {
            let p_len = projectiles.len();
            self.scratch.proj_handles.resize(p_len, NULL_IDX);
            self.scratch.arrow_did.resize(p_len, usize::MAX);
            self.scratch.arrow_team.resize(p_len, 1);
            for (p_idx, maybe_arrow) in projectiles.iter().enumerate() {
                let Some(arrow) = maybe_arrow else { continue };
                let vel = Vec2::new(arrow.xv, arrow.yv);
                let (angle, ang_vel) = if vel.length() > ARROW_MIN_ANGLE_SPEED {
                    (safe_atan2(arrow.yv, arrow.xv), 0.0)
                } else {
                    (arrow.a, arrow.av)
                };
                let b_id = self.world.create_body(&BodyDef {
                    body_type: BodyType::Dynamic,
                    position: Vec2::new(arrow.x, arrow.y),
                    angle,
                    linear_velocity: vel,
                    angular_velocity: ang_vel,
                    angular_damping: 0.0,
                    bullet: true,
                    allow_sleep: false,
                    user_data: pack_body(KIND_ARROW, p_idx),
                    ..Default::default()
                });
                self.world.create_fixture_with_shape(
                    b_id,
                    self.scratch.arrow_shape_id,
                    ARROW_DENSITY,
                    ARROW_FRICTION,
                    ARROW_RESTITUTION,
                    false,
                    FilterData::default(),
                    FX_FLAG_ARROW | (p_idx as u64 & 0xffff_ffff),
                );
                let (ms, cs, is) = self.scratch.arrow_mass;
                self.world.bodies[b_id as usize].set_mass_data_computed(ms, cs, is);
                self.world.bodies[b_id as usize].linear_velocity = vel;
                self.scratch.proj_handles[p_idx] = b_id;
                self.scratch.arrow_did[p_idx] = arrow.did;
                self.scratch.arrow_team[p_idx] = arrow.team;
            }
        }

        // 7. Apply player controls, jump raycast, and grapple fire gate.
        if simulate {
            for &slot_idx in &self.scratch.sorted_indices {
                let d_id = discs[slot_idx].id;
                let d_x = discs[slot_idx].x;
                let d_y = discs[slot_idx].y;
                let d_swing_none = discs[slot_idx].swing.is_none();
                let b_id = self.scratch.disc_handles[d_id];
                if b_id == NULL_IDX {
                    continue;
                }
                let bits = actions.get(d_id).copied().unwrap_or(0);
                let radius = self.scratch.disc_radii[d_id];
                let r_sq = (std::f64::consts::PI * radius * radius)
                    / (std::f64::consts::PI * 1.0 * 1.0);
                let arrow_drawing = self.scratch.disc_draw_states[d_id];

                if options.mode != ClassicMode::Vtol && !arrow_drawing {
                    let max_f = if options.fly { 20.0 } else { 12.0 } * r_sq;
                    let mut force = Vec2::ZERO;
                    if (bits & INPUT_UP) != 0 {
                        force.y = -max_f;
                    } else if (bits & INPUT_DOWN) != 0 {
                        force.y = max_f;
                    }
                    if (bits & INPUT_LEFT) != 0 {
                        force.x = -max_f;
                    } else if (bits & INPUT_RIGHT) != 0 {
                        force.x = max_f;
                    }
                    if (bits & INPUT_HEAVY) != 0 {
                        force.multiply(0.7);
                    }
                    let center = self.world.bodies[b_id as usize].get_world_center();
                    self.world.bodies[b_id as usize].apply_force(force, center);
                }

                if options.mode == ClassicMode::Vtol {
                    let mv = self.scratch.vtol_moves[d_id];
                    if mv != VtolMove::None {
                        let down = matches!(mv, VtolMove::DownBoth | VtolMove::DownLeft | VtolMove::DownRight);
                        let strength = (if down { -VTOL_IMPULSE } else { VTOL_IMPULSE }) * r_sq;
                        let weak = strength * VTOL_WEAK_IMPULSE;
                        let full_imp = self.world.bodies[b_id as usize].get_world_vector(Vec2::new(0.0, strength));
                        let weak_imp = self.world.bodies[b_id as usize].get_world_vector(Vec2::new(0.0, weak));
                        let left_pt = self.world.bodies[b_id as usize]
                            .get_world_point(Vec2::new(FOOT_OFFSET_X * r_sq, FOOT_OFFSET_Y * r_sq));
                        let right_pt = self.world.bodies[b_id as usize]
                            .get_world_point(Vec2::new(-FOOT_OFFSET_X * r_sq, FOOT_OFFSET_Y * r_sq));
                        match mv {
                            VtolMove::Both | VtolMove::DownBoth => {
                                self.world.bodies[b_id as usize].apply_impulse(full_imp, left_pt);
                                self.world.bodies[b_id as usize].apply_impulse(full_imp, right_pt);
                            }
                            VtolMove::Left | VtolMove::DownRight => {
                                self.world.bodies[b_id as usize].apply_impulse(full_imp, left_pt);
                                self.world.bodies[b_id as usize].apply_impulse(weak_imp, right_pt);
                            }
                            VtolMove::Right | VtolMove::DownLeft => {
                                self.world.bodies[b_id as usize].apply_impulse(weak_imp, left_pt);
                                self.world.bodies[b_id as usize].apply_impulse(full_imp, right_pt);
                            }
                            VtolMove::None => {}
                        }
                    }
                }

                // Jump raycast (matches `native-classic-world.ts:1110-1128`).
                if (bits & INPUT_UP) != 0
                    && self.world.bodies[b_id as usize].linear_velocity.y.abs() < 4.0
                {
                    let mut jump = false;
                    let origin = Vec2::new(d_x, d_y);
                    let target = Vec2::new(d_x, d_y + radius + 0.15);
                    self.world.ray_cast(origin, target, |fx_id, _pt, _n, _f| {
                        let f = &self.world.fixtures[fx_id as usize];
                        let body_tag = self.world.bodies[f.body as usize].user_data;
                        if body_kind(body_tag) != KIND_PHYS {
                            return -1.0;
                        }
                        if let Some(Some(pb)) = bodies.get(body_id(body_tag)) {
                            if pb.fz.on {
                                return -1.0;
                            }
                        }
                        let collides_with_disc = (f.filter.mask_bits & 1) == 1;
                        if (f.user_data & FX_FLAG_CAPZONE) != 0
                            || (f.user_data & FX_FLAG_DEATH) != 0
                            || !collides_with_disc
                        {
                            return -1.0;
                        }
                        jump = true;
                        0.0
                    });
                    if jump {
                        self.world.bodies[b_id as usize].linear_velocity.y -= 10.0;
                    }
                }

                // Grapple fire gate
                if options.mode == ClassicMode::Grapple
                    && d_swing_none
                    && (bits & INPUT_SECONDARY) != 0
                    && self.scratch.disc_energies[d_id] > GRAPPLE_ENERGY_THRESHOLD
                {
                    let dp = Vec2::new(d_x, d_y);
                    let aabb = AABB::new(
                        Vec2::new(dp.x - GRAPPLE_QUERY_RADIUS, dp.y - GRAPPLE_QUERY_RADIUS),
                        Vec2::new(dp.x + GRAPPLE_QUERY_RADIUS, dp.y + GRAPPLE_QUERY_RADIUS),
                    );
                    self.scratch.grapple_candidates.clear();
                    self.world.query_aabb(&aabb, |fx_id| {
                        let f = &self.world.fixtures[fx_id as usize];
                        let b_tag = self.world.bodies[f.body as usize].user_data;
                        if body_kind(b_tag) != KIND_PHYS
                            || (f.user_data & FX_FLAG_CAPZONE) != 0
                            || (f.user_data & FX_FLAG_NO_GRAPPLE) != 0
                        {
                            return true;
                        }
                        if let Some(Some(pb)) = bodies.get(body_id(b_tag)) {
                            if pb.fz.on {
                                return true;
                            }
                        }
                        self.scratch.grapple_candidates.push(fx_id);
                        true
                    });

                    self.scratch.grapple_scored.clear();
                    for &fx_id in &self.scratch.grapple_candidates {
                        let f = &self.world.fixtures[fx_id as usize];
                        let tb = &self.world.bodies[f.body as usize];
                        match &self.world.shapes[f.shape_id as usize] {
                            Shape::Circle(c) => {
                                let center = tb.get_world_point(c.m_p);
                                let ox = dp.x - center.x;
                                let oy = dp.y - center.y;
                                let cd = (ox * ox + oy * oy).sqrt();
                                let hit_len = cd - c.m_radius;
                                if hit_len < GRAPPLE_QUERY_RADIUS {
                                    let ratio = if cd > 0.0 { hit_len / cd } else { 0.0 };
                                    self.scratch.grapple_scored.push((
                                        f.body,
                                        fx_id,
                                        Vec2::new(dp.x - ox * ratio, dp.y - oy * ratio),
                                        hit_len,
                                    ));
                                }
                            }
                            Shape::Polygon(poly) => {
                                let vc = poly.m_vertices.len();
                                for vi in 0..vc {
                                    let ni = if vi + 1 >= vc { 0 } else { vi + 1 };
                                    let s = tb.get_world_point(poly.m_vertices[vi]);
                                    let e = tb.get_world_point(poly.m_vertices[ni]);
                                    let sx = e.x - s.x;
                                    let sy = e.y - s.y;
                                    let lsq = sx * sx + sy * sy;
                                    let mut ratio = if lsq > 0.0 {
                                        ((dp.x - s.x) * sx + (dp.y - s.y) * sy) / lsq
                                    } else {
                                        0.0
                                    };
                                    ratio = ratio.clamp(0.0, 1.0);
                                    let proj = Vec2::new(s.x + sx * ratio, s.y + sy * ratio);
                                    let dist = ((proj.x - dp.x).powi(2) + (proj.y - dp.y).powi(2)).sqrt();
                                    if dist < GRAPPLE_QUERY_RADIUS {
                                        self.scratch.grapple_scored.push((f.body, fx_id, proj, dist));
                                    }
                                }
                            }
                        }
                    }
                    self.scratch
                        .grapple_scored
                        .sort_by(|a, b| a.3.partial_cmp(&b.3).unwrap_or(std::cmp::Ordering::Equal));
                    for &(tb_id, fx_id, wp, _d) in &self.scratch.grapple_scored {
                        let f = &self.world.fixtures[fx_id as usize];
                        let tb = &self.world.bodies[tb_id as usize];
                        if (f.user_data & FX_FLAG_INNER_GRAPPLE) != 0
                            || !f.test_point(&self.world.shapes[f.shape_id as usize], &tb.xf, dp)
                        {
                            let lp = tb.get_local_point(wp);
                            let len = ((wp.x - dp.x).powi(2) + (wp.y - dp.y).powi(2)).sqrt();
                            discs[slot_idx].swing = Some(SwingState {
                                b: body_id(tb.user_data),
                                p: [lp.x, lp.y],
                                l: len,
                            });
                            self.scratch.fired_swings[d_id] = true;
                            break;
                        }
                    }
                }
            }
        }

        // 8. Clear reusable listener scratch and step Box2D world.
        self.scratch.body_positions.clear();
        if has_radial_fz {
            self.scratch
                .body_positions
                .extend(self.world.bodies.iter().map(|b| b.get_position()));
        }
        self.scratch.disc_lhid.clear();
        self.scratch.disc_lhid.resize(id_len, None);
        self.scratch.swing_destroy_events.clear();
        self.scratch.swing_destroy_events.resize(id_len, false);
        self.scratch.death_causes.clear();
        self.scratch.death_causes.resize(id_len, 0);
        self.scratch.arrow_killed.clear();
        self.scratch.arrow_contacts.clear();
        self.scratch.cap_zone_contacts.clear();
        self.scratch.cap_zone_contact_events.clear();
        self.scratch.cap_zone_team_goals.clear();
        self.scratch.instant_win.clear();
        self.scratch.disc_impulses.clear();
        self.scratch.disc_impulses.resize(id_len, 0.0);
        self.scratch.pending_forces.clear();

        if simulate {
            let vel_iters = if options.quality == 2 { 15 } else { 2 };
            let pos_iters = if options.quality == 2 { 15 } else { 6 };
            let dt = 1.0 / (options.delta_ms * options.step_scale as f64);
            for _ in 0..options.step_scale {
                self.scratch.pending_forces.clear();
                let mut listener = FastStepListener {
                    options,
                    physics_bodies: bodies,
                    body_states: body_states.as_deref(),
                    cap_zones,
                    disc_teams: &self.scratch.disc_teams,
                    disc_lhid: &mut self.scratch.disc_lhid,
                    retained_swings: &self.scratch.retained_swings,
                    swing_destroy_events: &mut self.scratch.swing_destroy_events,
                    death_causes: &mut self.scratch.death_causes,
                    arrow_killed: &mut self.scratch.arrow_killed,
                    arrow_contacts: &mut self.scratch.arrow_contacts,
                    arrow_did: &self.scratch.arrow_did,
                    arrow_team: &self.scratch.arrow_team,
                    cap_zone_contacts: &mut self.scratch.cap_zone_contacts,
                    cap_zone_contact_events: &mut self.scratch.cap_zone_contact_events,
                    cap_zone_team_goals: &mut self.scratch.cap_zone_team_goals,
                    instant_win: &mut self.scratch.instant_win,
                    disc_impulses: &mut self.scratch.disc_impulses,
                    pending_forces: &mut self.scratch.pending_forces,
                    body_positions: &self.scratch.body_positions,
                };
                self.world
                    .step_with_listener(dt, vel_iters, pos_iters, &mut listener);
            }
        }

        // Apply ftu & shrinking shapes in-place.
        if let Some(ftu) = ftu_mut.as_mut() {
            if *ftu > -1 {
                *ftu -= 1;
            }
        }
        std::mem::swap(ss_mut, &mut self.scratch.next_ss);

        // Apply recorded lhid updates.
        for d in discs.iter_mut() {
            if let Some((lhid, lht)) = self.scratch.disc_lhid[d.id] {
                d.lhid = lhid;
                d.lht = lht;
            }
        }

        // 9. Extract map body poses in-place.
        if let Some(states) = body_states.as_deref_mut() {
            for (idx, &handle) in self.scratch.body_handles.iter().enumerate() {
                if handle == NULL_IDX {
                    continue;
                }
                if let Some(out_b) = states.get_mut(idx) {
                    let b = &self.world.bodies[handle as usize];
                    let p = b.get_position();
                    out_b.p = [p.x, p.y];
                    out_b.a = b.get_angle();
                    out_b.av = b.angular_velocity;
                    out_b.lv = [b.linear_velocity.x, b.linear_velocity.y];
                }
            }
        }

        // Joint motor writeback & breaking force checks.
        if !joints_mut.is_empty() {
            self.scratch.broken_joints.clear();
            for idx in 0..joints_mut.len() {
                let handle = self.scratch.joint_handles[idx];
                if handle == NULL_IDX {
                    continue;
                }
                let Some(Some(out_j)) = joints_mut.get_mut(idx) else { continue };
                if matches!(out_j, NativeJoint::Gear { .. }) {
                    continue;
                }
                let j_ref = &self.world.joints[handle as usize];
                match out_j {
                    NativeJoint::Prismatic { cs, d, .. } => {
                        *cs = j_ref.user_data as i32;
                        if let JointKind::Prismatic(pj) = &j_ref.kind {
                            d.ms = pj.motor_speed;
                        }
                        if d.common.bf > 0.0 && j_ref.get_reaction_force(1.0 / options.delta_ms).length() > d.common.bf {
                            joints_mut[idx] = None;
                            self.scratch.broken_joints.push(idx);
                        }
                    }
                    NativeJoint::LinearPath { pms, d, .. } => {
                        if let JointKind::Prismatic(pj) = &j_ref.kind {
                            *pms = pj.motor_speed;
                        }
                        if d.bf > 0.0 && j_ref.get_reaction_force(1.0 / options.delta_ms).length() > d.bf {
                            joints_mut[idx] = None;
                            self.scratch.broken_joints.push(idx);
                        }
                    }
                    NativeJoint::Revolute { d, .. } => {
                        if d.common.bf > 0.0 && j_ref.get_reaction_force(1.0 / options.delta_ms).length() > d.common.bf {
                            joints_mut[idx] = None;
                            self.scratch.broken_joints.push(idx);
                        }
                    }
                    NativeJoint::Distance { d, .. } => {
                        if d.common.bf > 0.0 && j_ref.get_reaction_force(1.0 / options.delta_ms).length() > d.common.bf {
                            joints_mut[idx] = None;
                            self.scratch.broken_joints.push(idx);
                        }
                    }
                    NativeJoint::LinearSpring { d, .. } => {
                        if d.bf > 0.0 && j_ref.get_reaction_force(1.0 / options.delta_ms).length() > d.bf {
                            joints_mut[idx] = None;
                            self.scratch.broken_joints.push(idx);
                        }
                    }
                    NativeJoint::Gear { .. } => {}
                }
            }
            for &broken in &self.scratch.broken_joints {
                for j in joints_mut.iter_mut() {
                    if let Some(NativeJoint::Gear { ja, jb, .. }) = j {
                        if *ja == broken || *jb == broken {
                            *j = None;
                        }
                    }
                }
            }
            if !self.scratch.broken_joints.is_empty() {
                self.refresh_joint_fixed_rotation(bodies, joints_mut);
            }
        }

        // 10. Cap zones, instant wins, and OOB/radial bounds.
        if !cap_zones.is_empty() {
            for (z_idx, cz) in cap_zones.iter_mut().enumerate() {
                if cz.f != -1 {
                    continue;
                }
                let mut by_team: HashMap<i32, Vec<usize>> = HashMap::new();
                for &(zone, team, d_id) in &self.scratch.cap_zone_contacts {
                    if zone == z_idx {
                        by_team.entry(team).or_default().push(d_id);
                    }
                }
                if by_team.is_empty() {
                    continue;
                }
                let mut entity_count = 0usize;
                let mut touch_count = 0usize;
                let mut rep_disc = 0usize;
                for (&team, players) in &by_team {
                    entity_count += if team == 1 { players.len() } else { 1 };
                    touch_count += players.len();
                    rep_disc = players[0];
                }
                if entity_count > 1 {
                    if let Some(ffa) = by_team.get(&1) {
                        if !ffa.contains(&(cz.o as usize)) {
                            cz.p = (cz.p - touch_count as f64).max(0.0);
                        }
                    }
                } else if entity_count == 1 {
                    let team = teams.get(rep_disc).copied().unwrap_or(1);
                    let cap_team = if team == 1 { rep_disc as i32 } else { team };
                    if cz.o == -1 {
                        cz.p = 1.0;
                        cz.o = cap_team;
                        cz.ot = team;
                    } else if cap_team != cz.o {
                        let delta = if options.team_collision {
                            by_team.get(&cap_team).map(|v| v.len()).unwrap_or(1)
                        } else {
                            1
                        };
                        cz.p -= delta as f64;
                        if cz.p <= 0.0 {
                            cz.p = 0.0;
                            cz.o = cap_team;
                            cz.ot = team;
                        }
                    } else {
                        let delta = if options.team_collision {
                            by_team.get(&cap_team).map(|v| v.len()).unwrap_or(1)
                        } else {
                            1
                        };
                        cz.p = (cz.p + delta as f64).min(cz.l);
                    }
                }
            }
            for cz in cap_zones.iter_mut() {
                if cz.p < cz.l {
                    continue;
                }
                if cz.f == -1 {
                    cz.f = 20;
                } else if cz.f != 0 {
                    cz.f -= 1;
                } else if cz.ot == 1 {
                    for &idx in &self.scratch.sorted_indices {
                        let d = &discs[idx];
                        if self.scratch.disc_handles[d.id] != NULL_IDX && d.id as i32 != cz.o {
                            self.scratch.death_causes[d.id] = 3;
                        }
                    }
                } else {
                    for &idx in &self.scratch.sorted_indices {
                        let d = &discs[idx];
                        if self.scratch.disc_handles[d.id] != NULL_IDX
                            && teams.get(d.id).copied().unwrap_or(1) != cz.ot
                        {
                            self.scratch.death_causes[d.id] = 3;
                        }
                    }
                }
            }
        }
        for (team, &won) in self.scratch.instant_win.iter().enumerate() {
            if !won {
                continue;
            }
            for &idx in &self.scratch.sorted_indices {
                let d = &discs[idx];
                if self.scratch.disc_handles[d.id] != NULL_IDX
                    && teams.get(d.id).copied().unwrap_or(1) != team as i32
                {
                    self.scratch.death_causes[d.id] = 3;
                }
            }
        }

        let centre_x = 365.0 / ppm;
        let centre_y = 250.0 / ppm;
        let floor = 500.0 / ppm;
        let radial_limit = 850.0 / ppm;
        for &idx in &self.scratch.sorted_indices {
            let d_id = discs[idx].id;
            let b_id = self.scratch.disc_handles[d_id];
            if b_id == NULL_IDX {
                continue;
            }
            let p = self.world.bodies[b_id as usize].get_position();
            let dx = p.x - centre_x;
            let dy = p.y - centre_y;
            if p.y > floor || (options.radial_bounds && (dx * dx + dy * dy).sqrt() > radial_limit) {
                self.scratch.death_causes[d_id] = 4;
            }
        }

        // 11. Update discs in-place, record deaths, and update projectiles in-place.
        out_deaths.clear();
        let mut write_idx = 0usize;
        for read_idx in 0..discs.len() {
            let d_id = discs[read_idx].id;
            let b_id = self.scratch.disc_handles[d_id];
            let b = &self.world.bodies[b_id as usize];
            let pos = b.get_position();
            let vel = b.linear_velocity;
            let cause = self.scratch.death_causes[d_id];
            let respawned = cause != 0 && cause != 3 && options.respawn;

            if cause != 0 {
                out_deaths.push(ClassicDeath {
                    id: d_id,
                    cause: match cause {
                        1 => {
                            if self.scratch.arrow_killed.contains(&d_id) {
                                DeathCause::Arrow
                            } else {
                                DeathCause::LethalContact
                            }
                        }
                        3 => DeathCause::Capture,
                        _ => DeathCause::OutOfWorld,
                    },
                    x: pos.x,
                    y: pos.y,
                    xv: vel.x,
                    yv: vel.y,
                });
                if !respawned {
                    continue;
                }
            }

            let mut swing = None;
            let mut energy = self.scratch.disc_energies[d_id];
            if options.mode == ClassicMode::Grapple {
                if self.scratch.retained_swings[d_id] {
                    let imp = self.scratch.disc_impulses[d_id];
                    if !self.scratch.swing_destroy_events[d_id] && imp < GRAPPLE_BREAK_IMPULSE {
                        swing = discs[read_idx].swing;
                    } else {
                        energy = 0.0;
                    }
                } else if discs[read_idx].swing.is_some() && self.scratch.fired_swings[d_id] {
                    swing = discs[read_idx].swing;
                }
                if respawned {
                    swing = None;
                }
            }

            let angle = b.get_angle();
            let av = b.angular_velocity;
            let heavy = (actions.get(d_id).copied().unwrap_or(0) & INPUT_HEAVY) != 0;
            let radius = self.scratch.disc_radii[d_id];
            let d = &mut discs[read_idx];
            if respawned {
                d.x = d.sx;
                d.y = d.sy;
                d.xv = d.sxv;
                d.yv = d.syv;
            } else {
                d.x = pos.x;
                d.y = pos.y;
                d.xv = vel.x;
                d.yv = vel.y;
            }
            d.angle = angle;
            d.angular_velocity = av;
            d.radius = radius;
            d.energy = energy;
            d.heavy = heavy;
            d.alive = true;
            d.ni = respawned;
            d.swing = swing;

            if write_idx != read_idx {
                discs.swap(write_idx, read_idx);
            }
            write_idx += 1;
        }
        discs.truncate(write_idx);

        if options.mode.is_arrow() {
            for p_idx in 0..projectiles.len() {
                let Some(arrow) = projectiles[p_idx].as_mut() else { continue };
                if arrow.fte <= 0 {
                    projectiles[p_idx] = None;
                    continue;
                }
                let b_id = self.scratch.proj_handles[p_idx];
                if b_id == NULL_IDX {
                    projectiles[p_idx] = None;
                    continue;
                }
                let b = &self.world.bodies[b_id as usize];
                let p = b.get_position();
                arrow.x = p.x;
                arrow.y = p.y;
                arrow.xv = b.linear_velocity.x;
                arrow.yv = b.linear_velocity.y;
                arrow.a = b.get_angle();
                arrow.av = b.angular_velocity;
                arrow.fte = (arrow.fte - 1).max(0);
            }
            while matches!(projectiles.last(), Some(None)) {
                projectiles.pop();
            }
            for ra in self.scratch.released_arrows.drain(..) {
                projectiles.push(Some(ra));
            }
        }
    }

    fn create_map_joint_raw(&mut self, joint: &NativeJoint, ground: u32) -> u32 {
        let bodies = &self.scratch.body_handles;
        let resolve = |id: i32| -> u32 {
            if id == -1 {
                ground
            } else {
                bodies[id as usize]
            }
        };
        match joint {
            NativeJoint::Revolute { ba, bb, aa, ab, d, .. } => {
                self.world.create_joint(&JointDef::Revolute(RevoluteJointDef {
                    body_a: resolve(*ba),
                    body_b: resolve(*bb),
                    local_anchor_a: Vec2::new(aa[0], aa[1]),
                    local_anchor_b: Vec2::new(ab[0], ab[1]),
                    reference_angle: 0.0,
                    enable_limit: d.el,
                    lower_angle: d.la,
                    upper_angle: d.ua,
                    enable_motor: d.em,
                    motor_speed: d.ms,
                    max_motor_torque: d.mmt,
                    collide_connected: d.common.cc,
                    user_data: 0,
                }))
            }
            NativeJoint::Prismatic { ba, bb, aa, ab, axa, cs, d } => {
                let handle = self.world.create_joint(&JointDef::Prismatic(PrismaticJointDef {
                    body_a: resolve(*ba),
                    body_b: resolve(*bb),
                    local_anchor_a: Vec2::new(aa[0], aa[1]),
                    local_anchor_b: Vec2::new(ab[0], ab[1]),
                    local_axis_a: Vec2::new(axa[0], axa[1]),
                    reference_angle: 0.0,
                    enable_limit: d.el,
                    lower_translation: d.lt,
                    upper_translation: d.ut,
                    enable_motor: d.em,
                    motor_speed: d.ms,
                    max_motor_force: d.mmf,
                    collide_connected: d.common.cc,
                    user_data: *cs as u64,
                }));
                if d.cd && d.el {
                    let tr = self.world.joints[handle as usize].get_joint_translation(&self.world.bodies);
                    if (*cs == 0 || *cs == 1) && tr > 0.0 && tr / d.ut > 0.99 {
                        if let JointKind::Prismatic(pj) = &mut self.world.joints[handle as usize].kind {
                            pj.motor_speed = -pj.motor_speed;
                        }
                        self.world.joints[handle as usize].user_data = 2;
                    } else if (*cs == 0 || *cs == 2) && tr < 0.0 && tr / d.lt > 0.99 {
                        if let JointKind::Prismatic(pj) = &mut self.world.joints[handle as usize].kind {
                            pj.motor_speed = -pj.motor_speed;
                        }
                        self.world.joints[handle as usize].user_data = 1;
                    }
                }
                handle
            }
            NativeJoint::Distance { ba, bb, aa, ab, len, d } => {
                self.world.create_joint(&JointDef::Distance(DistanceJointDef {
                    body_a: resolve(*ba),
                    body_b: resolve(*bb),
                    local_anchor_a: Vec2::new(aa[0], aa[1]),
                    local_anchor_b: Vec2::new(ab[0], ab[1]),
                    length: *len,
                    frequency_hz: d.fh,
                    damping_ratio: d.dr,
                    collide_connected: d.common.cc,
                    user_data: 0,
                }))
            }
            NativeJoint::LinearPath { ba, bb, pax, pay, pa, pf, pms, plen, .. } => {
                let b_a = resolve(*ba);
                let b_b = resolve(*bb);
                let ba_angle = self.world.bodies[b_a as usize].get_angle();
                let ba_pos = self.world.bodies[b_a as usize].get_position();
                let j_angle = *pa - ba_angle;
                let x_mod = *pax + safe_cos(*pa) * -*plen;
                let y_mod = *pay + safe_sin(*pa) * -*plen;
                let jp_len = ((ba_pos.x - x_mod).powi(2) + (ba_pos.y - y_mod).powi(2)).sqrt();
                let chk = (jp_len / (*plen * 2.0) - 0.5) * 2.0;
                let mut motor_speed = *pms;
                if (*pms < 0.0 && chk > 0.99) || (*pms > 0.0 && chk < -0.99) {
                    motor_speed = -motor_speed;
                    self.world.bodies[b_a as usize].linear_velocity.set_zero();
                }
                self.world.create_joint(&JointDef::Prismatic(PrismaticJointDef {
                    body_a: b_a,
                    body_b: b_b,
                    local_anchor_a: Vec2::ZERO,
                    local_anchor_b: Vec2::new(*pax, *pay),
                    local_axis_a: Vec2::new(safe_cos(j_angle), safe_sin(j_angle)),
                    reference_angle: -ba_angle,
                    enable_limit: true,
                    lower_translation: -*plen,
                    upper_translation: *plen,
                    enable_motor: true,
                    motor_speed,
                    max_motor_force: *pf,
                    collide_connected: false,
                    user_data: 0,
                }))
            }
            NativeJoint::LinearSpring { ba, bb, sax, say, sf, slen, .. } => {
                let b_a = resolve(*ba);
                let b_b = resolve(*bb);
                let ba_angle = self.world.bodies[b_a as usize].get_angle();
                let ba_pos = self.world.bodies[b_a as usize].get_position();
                let angle = ba_angle - std::f64::consts::FRAC_PI_2;
                let ax = *sax + safe_cos(angle) * -*slen;
                let ay = *say + safe_sin(angle) * -*slen;
                let jpx = ba_pos.x - ax;
                let jpy = ba_pos.y - ay;
                let mut length = (jpx * jpx + jpy * jpy).sqrt();
                let mut atan_angle = safe_atan2(jpy, jpx) - ba_angle;
                atan_angle %= 2.0 * std::f64::consts::PI;
                if !((atan_angle < 0.0 && atan_angle >= -std::f64::consts::PI)
                    || atan_angle > std::f64::consts::PI)
                {
                    length = -length;
                }
                let mf_mod = (length / (*slen * 2.0) - 0.5) * 2.0;
                self.world.create_joint(&JointDef::Prismatic(PrismaticJointDef {
                    body_a: b_a,
                    body_b: b_b,
                    local_anchor_a: Vec2::ZERO,
                    local_anchor_b: Vec2::new(*sax, *say),
                    local_axis_a: Vec2::new(0.0, 1.0),
                    reference_angle: -ba_angle,
                    enable_limit: false,
                    lower_translation: -*slen,
                    upper_translation: *slen,
                    enable_motor: true,
                    motor_speed: if mf_mod > 0.0 { -300.0 } else { 300.0 },
                    max_motor_force: *sf * mf_mod.abs(),
                    collide_connected: false,
                    user_data: 0,
                }))
            }
            NativeJoint::Gear { .. } => unreachable!("gear joints created in second pass"),
        }
    }

    fn shape_extent(shape: &NativeShape, shape_index: usize, shrink: &[(usize, f64)]) -> Option<f64> {
        let mut extent = match shape {
            NativeShape::Box(b) => b.w,
            NativeShape::Circle(c) => c.r,
            NativeShape::Polygon(_) | NativeShape::Chain(_) => return None,
        };
        if shape.sk() {
            for &(idx, val) in shrink {
                if idx == shape_index {
                    extent = val;
                    break;
                }
            }
        }
        Some(extent)
    }

    fn refresh_joint_fixed_rotation(
        &mut self,
        bodies: &[Option<NativeBody>],
        joints: &[Option<NativeJoint>],
    ) {
        let body_count = bodies.len();
        self.scratch.body_has_non_gear_joint.clear();
        self.scratch.body_has_non_gear_joint.resize(body_count, false);
        for j in joints.iter().flatten() {
            if matches!(j, NativeJoint::Gear { .. }) {
                continue;
            }
            let (ba, bb) = joint_body_ids(j);
            if ba >= 0 && (ba as usize) < body_count {
                self.scratch.body_has_non_gear_joint[ba as usize] = true;
            }
            if bb >= 0 && (bb as usize) < body_count {
                self.scratch.body_has_non_gear_joint[bb as usize] = true;
            }
        }
        for cb in &mut self.scratch.compiled_bodies {
            if let Some(Some(body_state)) = bodies.get(cb.idx) {
                let has_non_gear = self
                    .scratch
                    .body_has_non_gear_joint
                    .get(cb.idx)
                    .copied()
                    .unwrap_or(false);
                cb.fixed_rotation = body_state.s.fr && !has_non_gear;
            }
        }
    }

    fn resolved_body_type(
        body: &NativeBody,
        fixtures: &[Option<crate::map_state::NativeFixture>],
    ) -> BodyType {
        if body.s.body_type == NativeBodyType::Static {
            return BodyType::Static;
        }
        let has_phys = body.fx.iter().any(|&fi| {
            fixtures
                .get(fi)
                .and_then(|f| f.as_ref())
                .map(|f| !f.np)
                .unwrap_or(false)
        });
        if !has_phys {
            return BodyType::Static;
        }
        match body.s.body_type {
            NativeBodyType::Dynamic => BodyType::Dynamic,
            NativeBodyType::Kinematic => BodyType::Kinematic,
            NativeBodyType::Static => BodyType::Static,
        }
    }

    /// Compatibility wrapper cloning inputs and delegating to `step_in_place_raw`.
    /// Preserves sparse `input_discs` slots (`None` for dead/missing discs).
    pub fn step(
        &mut self,
        input_physics: &NativeMapPhysics,
        input_discs: &[Option<PhysicsDisc>],
        inputs: &HashMap<usize, u8>,
        input_projectiles: &[Option<PhysicsProjectile>],
        input_cap_zones: &[CapZoneState],
        options: &ClassicWorldOptions,
    ) -> ClassicStepResult {
        let mut physics = input_physics.clone();
        let mut discs: Vec<PhysicsDisc> = input_discs.iter().flatten().cloned().collect();
        let mut max_id = discs.iter().map(|d| d.id).max().unwrap_or(0);
        for &id in inputs.keys() {
            max_id = max_id.max(id);
        }
        for &id in options.teams.keys() {
            max_id = max_id.max(id);
        }
        for &id in options.balances.keys() {
            max_id = max_id.max(id);
        }
        let len = max_id + 1;
        let mut actions = vec![0u8; len];
        for (&id, &bits) in inputs {
            actions[id] = bits;
        }
        let mut teams = vec![1i32; len];
        for (&id, &team) in &options.teams {
            teams[id] = team;
        }
        let mut balances = vec![0.0f64; len];
        for (&id, &bal) in &options.balances {
            balances[id] = bal;
        }
        let mut projectiles = input_projectiles.to_vec();
        let mut cap_zones = input_cap_zones.to_vec();
        let mut deaths = Vec::new();

        self.step_in_place_raw(
            &mut physics,
            &mut discs,
            &actions,
            &mut projectiles,
            &mut cap_zones,
            &teams,
            &balances,
            options,
            &mut deaths,
            true,
        );

        let mut out_discs: Vec<Option<PhysicsDisc>> = vec![None; input_discs.len()];
        let mut hits: Vec<(usize, usize)> = Vec::new();
        for d in discs {
            if d.lht > 0 && d.lhid >= 0 {
                hits.push((d.id, d.lhid as usize));
            }
            if let Some(slot) = input_discs.iter().position(|md| md.as_ref().map(|x| x.id) == Some(d.id)) {
                out_discs[slot] = Some(d);
            }
        }

        ClassicStepResult {
            physics,
            discs: out_discs,
            projectiles,
            cap_zones,
            cap_zone_contacts: self.scratch.cap_zone_contact_events.clone(),
            cap_zone_team_goals: self.scratch.cap_zone_team_goals.clone(),
            arrow_contacts: self.scratch.arrow_contacts.clone(),
            hits,
            deaths,
        }
    }
}

fn joint_body_ids(j: &NativeJoint) -> (i32, i32) {
    match j {
        NativeJoint::Revolute { ba, bb, .. }
        | NativeJoint::Prismatic { ba, bb, .. }
        | NativeJoint::Distance { ba, bb, .. }
        | NativeJoint::LinearPath { ba, bb, .. }
        | NativeJoint::LinearSpring { ba, bb, .. } => (*ba, *bb),
        NativeJoint::Gear { .. } => (-2, -2),
    }
}
