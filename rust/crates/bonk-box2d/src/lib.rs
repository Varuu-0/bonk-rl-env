//! Complete 1:1 `f64` arena-indexed port of `src/vendor/box2d.ts` (GJ-modified Box2DWeb 2.1alpha).
//!
//! Includes exact Bonk.io GJ modifications:
//! - `settings::mix_friction` magic sentinel `0.001337`
//! - `settings::mix_restitution` negative restitution additive rule
//! - `settings::VELOCITY_THRESHOLD = 0.0001`
//! - `SafeTrig` (`js_round` at `1e-7`) inside `Mat22::set_angle`

pub mod collision;
pub mod dynamics;
pub mod math;
pub mod settings;

pub use collision::{
    collide_circles, collide_polygon_and_circle, collide_polygons, distance as gjk_distance,
    test_overlap, time_of_impact, CircleShape, ContactID, DistanceInput, DistanceOutput,
    DistanceProxy, DynamicTree, DynamicTreeBroadPhase, Manifold, ManifoldPoint, ManifoldType,
    MassData, PolygonShape, RayCastInput, RayCastOutput, Shape, ShapeType, SimplexCache, TOIInput,
    TOIOutput, TOIState, WorldManifold, AABB,
};
pub use dynamics::*;
pub use math::*;
pub use settings::*;
