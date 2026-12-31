//! 1:1 port of `src/core/` simulation logic built on `bonk-box2d`.

#[cfg(feature = "json")]
pub mod api_json;
#[cfg(feature = "json")]
pub mod arena_json;
pub mod classic_world;
pub mod football;
pub mod map_state;
pub mod prng;
pub mod safe_trig;
pub mod session;
pub mod spawns;
