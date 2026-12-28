//! Exact `b2Settings` constants and GJ-modified mixing rules from `src/vendor/box2d.ts`.

pub const PI: f64 = std::f64::consts::PI;
pub const USHRT_MAX: u32 = 0x0000_ffff;
pub const MAX_MANIFOLD_POINTS: usize = 2;
pub const AABB_EXTENSION: f64 = 0.1;
pub const AABB_MULTIPLIER: f64 = 2.0;
pub const LINEAR_SLOP: f64 = 0.005;
pub const ANGULAR_SLOP: f64 = 2.0 / 180.0 * PI;
/// Box2DWeb 2.1alpha runtime `b2PolygonShape.m_radius` (`b2_polygonRadius` is `NaN` at init
/// due to declaration order in `src/vendor/box2d.ts:3742-3743`, so shapes use `0.005`).
pub const POLYGON_RADIUS: f64 = 0.005;
pub const TOI_SLOP: f64 = 8.0 * LINEAR_SLOP;
pub const MAX_TOI_CONTACTS_PER_ISLAND: usize = 32;
pub const MAX_TOI_JOINTS_PER_ISLAND: usize = 32;
/// GJ-modified Bonk.io value (standard Box2D is `1.0`).
pub const VELOCITY_THRESHOLD: f64 = 0.0001;
pub const MAX_LINEAR_CORRECTION: f64 = 0.2;
pub const MAX_ANGULAR_CORRECTION: f64 = 8.0 / 180.0 * PI;
pub const MAX_TRANSLATION: f64 = 2.0;
pub const MAX_TRANSLATION_SQUARED: f64 = MAX_TRANSLATION * MAX_TRANSLATION;
pub const MAX_ROTATION: f64 = 0.5 * PI;
pub const MAX_ROTATION_SQUARED: f64 = MAX_ROTATION * MAX_ROTATION;
pub const CONTACT_BAUMGARTE: f64 = 0.2;
pub const TIME_TO_SLEEP: f64 = 0.5;
pub const LINEAR_SLEEP_TOLERANCE: f64 = 0.01;
pub const ANGULAR_SLEEP_TOLERANCE: f64 = 2.0 / 180.0 * PI;

/// Magic friction sentinel used by Bonk.io discs (`DISC_DENSITY_FRICTION`).
pub const DISC_FRICTION_SENTINEL: f64 = 0.001337;

/// Sentinel index for null handles in arena-allocated linked lists.
pub const NULL_IDX: u32 = u32::MAX;

/// GJ-modified `b2Settings.b2MixFriction` (`src/vendor/box2d.ts:3688-3715`).
#[inline]
pub fn mix_friction(friction1: f64, friction2: f64) -> f64 {
    if friction1 == DISC_FRICTION_SENTINEL {
        return if friction2 < 0.0 {
            (friction2 / 2.0).abs()
        } else {
            0.0
        };
    }
    if friction2 == DISC_FRICTION_SENTINEL {
        return if friction1 < 0.0 {
            (friction1 / 2.0).abs()
        } else {
            0.0
        };
    }
    (friction1.abs() * friction2.abs()).sqrt()
}

/// GJ-modified `b2Settings.b2MixRestitution` (`src/vendor/box2d.ts:3717-3729`).
#[inline]
pub fn mix_restitution(restitution1: f64, restitution2: f64) -> f64 {
    if restitution1 < 0.0 || restitution2 < 0.0 {
        let sum = restitution2 + restitution1;
        if sum > 0.0 { sum } else { 0.0 }
    } else if restitution1 > restitution2 {
        restitution1
    } else {
        restitution2
    }
}
