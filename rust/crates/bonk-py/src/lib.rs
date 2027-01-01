//! PyO3 + Rayon + NumPy binding crate exposing batched, GIL-free RL stepping.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Arc;

/// Upper bound on envs per Rayon work-stealing task so straggler bursts of heavy
/// non-culled ticks cannot stall the whole frame past the 33.33 ms (30 Hz) budget.
const WORK_STEAL_MAX_LEN: usize = 64;

thread_local! {
    /// Persistent per-worker `ClassicWorld` kept warm across ticks to eliminate
    /// repeated `ClassicWorld::new()` allocations and cold `CompiledMap` reloads.
    static WORKER_WORLD: RefCell<ClassicWorld> = RefCell::new(ClassicWorld::new());
}

#[inline]
fn with_worker_world<R>(f: impl FnOnce(&mut ClassicWorld) -> R) -> R {
    WORKER_WORLD.with(|cell| {
        if let Ok(mut world) = cell.try_borrow_mut() {
            f(&mut world)
        } else {
            let mut fallback = ClassicWorld::new();
            f(&mut fallback)
        }
    })
}

use bonk_core::api_json;

use bonk_core::classic_world::{ClassicMode, ClassicWorld, CompiledMap, PhysicsDisc};
use bonk_core::football::{
    create_football_state, FootballInput, FootballPhysics, FootballPlayer, FootballState,
};
use bonk_core::session::{
    DynamicArena, NativeSession, SessionArena, SessionOptions, SessionPlayer,
};
use bonk_core::spawns::NativeTeam;
use numpy::{
    PyArray1, PyArray2, PyArray3, PyArrayMethods, PyReadonlyArray2, PyReadwriteArray1,
    PyReadwriteArray2, PyReadwriteArray3, PyUntypedArrayMethods,
};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use rayon::prelude::*;

pub use bonk_core;

/// Per-player observation layout (`f32`):
/// `[x, y, xv, yv, angle, angular_velocity, radius, energy, heavy, alive, ds, da, vt, has_swing]`
pub const OBS_DIM: usize = 14;

/// Dynamic moving-body extras layout (`f32`):
/// `[x, y, angle, lv_x, lv_y, angular_velocity, body_id]`
pub const EXTRAS_BODY_DIM: usize = 7;

/// Cap-zone extras layout (`f32`):
/// `[ty, l, p, o, ot, f]`
pub const EXTRAS_CAP_DIM: usize = 6;

/// Projectile (arrow) extras layout (`f32`):
/// `[x, y, xv, yv, a, fte, did, team]`
pub const EXTRAS_PROJ_DIM: usize = 8;

/// Grapple swing extras layout (`f32`):
/// `[has_swing, anchor_x, anchor_y, len]`
pub const EXTRAS_SWING_DIM: usize = 4;

struct EnvSlot {
    session: Option<NativeSession>,
    map_index: usize,
    seed: u64,
    ticks: u64,
    death_buf: Vec<usize>,
    rng_state: u32,
    cur_actions: Vec<u8>,
    hold_rem: Vec<i32>,
}

#[inline]
fn xorshift32(state: &mut u32) -> u32 {
    let mut x = *state;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *state = if x == 0 { 0x9e37_79b9 } else { x };
    *state
}

fn sample_random_actions(slot: &mut EnvSlot, max_mask: u8, hold_max: u32) {
    let hold_cap = hold_max.max(1);
    for i in 0..slot.cur_actions.len() {
        if slot.hold_rem[i] <= 0 {
            let r = xorshift32(&mut slot.rng_state);
            slot.cur_actions[i] = (r as u8) & max_mask;
            slot.hold_rem[i] = if hold_max == 0 {
                1
            } else {
                1 + ((r >> 12) % hold_cap) as i32
            };
        }
        slot.hold_rem[i] -= 1;
    }
}

fn write_discs_obs(
    discs: &[PhysicsDisc],
    max_players: usize,
    obs_slice: &mut [f32],
    alive_slice: &mut [bool],
) {
    obs_slice.fill(0.0);
    alive_slice.fill(false);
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
            alive_slice[pid] = disc.alive;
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

struct SharedMap {
    arena: SessionArena,
    dyn_arena: Arc<DynamicArena>,
    compiled: Arc<CompiledMap>,
}

fn build_session(
    shared: &SharedMap,
    max_players: usize,
    mode: ClassicMode,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
    seed: u64,
) -> Result<NativeSession, String> {
    let mut opts = SessionOptions::new(
        shared.arena.clone(),
        make_players(max_players, teams_enabled),
        seed & (u32::MAX as u64),
    );
    opts.teams_enabled = teams_enabled;
    opts.rounds_to_win = rounds_to_win;
    opts.countdown_ticks = countdown_ticks;
    opts.mode = mode;
    NativeSession::new_pooled_arc(
        opts,
        Arc::clone(&shared.dyn_arena),
        Some(Arc::clone(&shared.compiled)),
    )
    .map_err(|e| e.to_string())
}

fn step_one_env(
    slot: &mut EnvSlot,
    worker_world: &mut ClassicWorld,
    actions_row: &[u8],
    max_players: usize,
    teams_enabled: bool,
    auto_reset: bool,
    obs_row: &mut [f32],
    rew_row: &mut [f32],
    done_out: &mut bool,
    alive_row: &mut [bool],
) -> Result<(), String> {
    let session = slot
        .session
        .as_mut()
        .ok_or_else(|| "environment not initialized; call load_maps() and reset() first".to_string())?;

    let (round_ended, winner) = session
        .step_compact_with_world(actions_row, &mut slot.death_buf, worker_world)
        .map_err(|e| e.to_string())?;
    slot.ticks = session.tick();

    rew_row.fill(0.0);
    for &did in &slot.death_buf {
        if did < max_players {
            rew_row[did] -= 1.0;
        }
    }
    if let Some(w) = winner {
        if !teams_enabled {
            let wid = w as usize;
            if wid < max_players {
                rew_row[wid] += 1.0;
            }
        } else {
            for pid in 0..max_players {
                let team = if pid % 2 == 0 { 2 } else { 3 };
                if team == w {
                    rew_row[pid] += 1.0;
                }
            }
        }
    }

    let done = session.match_complete() || round_ended;
    *done_out = done;

    if done && auto_reset {
        let next_seed = slot.seed.wrapping_add(1) & (u32::MAX as u64);
        slot.seed = next_seed;
        slot.ticks = 0;
        session
            .reset_in_place(next_seed)
            .map_err(|e| e.to_string())?;
        write_discs_obs(session.discs_slice(), max_players, obs_row, alive_row);
    } else {
        write_discs_obs(session.discs_slice(), max_players, obs_row, alive_row);
    }
    Ok(())
}

#[pyclass]
pub struct BonkVecEnv {
    num_envs: usize,
    max_players: usize,
    mode: ClassicMode,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
    auto_reset: bool,
    base_seed: u64,
    maps: Arc<Vec<SharedMap>>,
    envs: Vec<EnvSlot>,
    pool: Option<rayon::ThreadPool>,
}

#[pymethods]
impl BonkVecEnv {
    #[new]
    #[pyo3(signature = (
        num_envs,
        max_players = 2,
        mode = "b",
        rounds_to_win = 3,
        countdown_ticks = 5,
        teams_enabled = false,
        auto_reset = true,
        base_seed = 1,
        num_threads = None
    ))]
    #[allow(clippy::too_many_arguments)]
    fn new(
        num_envs: usize,
        max_players: usize,
        mode: &str,
        rounds_to_win: i32,
        countdown_ticks: i32,
        teams_enabled: bool,
        auto_reset: bool,
        base_seed: u64,
        num_threads: Option<usize>,
    ) -> PyResult<Self> {
        if num_envs == 0 {
            return Err(PyValueError::new_err("num_envs must be >= 1"));
        }
        if max_players == 0 || max_players > 1024 {
            return Err(PyValueError::new_err("max_players must be in 1..=1024"));
        }
        let parsed_mode = ClassicMode::from_code(mode)
            .ok_or_else(|| PyValueError::new_err(format!("unsupported mode `{mode}`")))?;
        if teams_enabled && max_players < 2 {
            return Err(PyValueError::new_err(
                "teams_enabled requires max_players >= 2",
            ));
        }
        let pool = match num_threads {
            Some(n) if n > 0 => Some(
                rayon::ThreadPoolBuilder::new()
                    .num_threads(n)
                    .build()
                    .map_err(|e| PyValueError::new_err(format!("failed to build rayon pool: {e}")))?,
            ),
            _ => None,
        };
        let envs = (0..num_envs)
            .map(|i| {
                let seed = base_seed.wrapping_add(i as u64) & (u32::MAX as u64);
                let rng_init = ((seed as u32) ^ 0x9e37_79b9).max(1);
                EnvSlot {
                    session: None,
                    map_index: 0,
                    seed,
                    ticks: 0,
                    death_buf: Vec::with_capacity(max_players),
                    rng_state: rng_init,
                    cur_actions: vec![0u8; max_players],
                    hold_rem: vec![0i32; max_players],
                }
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
            base_seed,
            maps: Arc::new(Vec::new()),
            envs,
            pool,
        })
    }

    #[getter]
    fn obs_dim(&self) -> usize {
        OBS_DIM
    }

    #[getter]
    fn num_envs(&self) -> usize {
        self.num_envs
    }

    #[getter]
    fn max_players(&self) -> usize {
        self.max_players
    }

    #[getter]
    fn num_maps(&self) -> usize {
        self.maps.len()
    }

    /// Parse pre-normalized arena JSON strings once into shared immutable Rust structs.
    fn load_maps(&mut self, json_list: Vec<String>) -> PyResult<usize> {
        if json_list.is_empty() {
            return Err(PyValueError::new_err("json_list must not be empty"));
        }
        let mut parsed = Vec::with_capacity(json_list.len());
        for (i, text) in json_list.iter().enumerate() {
            let arena = api_json::parse_arena_or_raw_map_json(text)
                .map_err(|e| PyValueError::new_err(format!("maps[{i}]: {e}")))?;
            let dyn_arena = NativeSession::resolve_arena(&arena)
                .map_err(|e| PyValueError::new_err(format!("maps[{i}]: {e}")))?;
            let compiled = ClassicWorld::compile_map(&dyn_arena.physics);
            parsed.push(SharedMap {
                arena,
                dyn_arena: Arc::new(dyn_arena),
                compiled,
            });
        }
        let count = parsed.len();
        self.maps = Arc::new(parsed);
        Ok(count)
    }

    /// Reset selected (or all) environments and return `(obs, alive_mask)` NumPy arrays.
    #[pyo3(signature = (env_ids = None, seeds = None, map_indices = None))]
    fn reset<'py>(
        &mut self,
        py: Python<'py>,
        env_ids: Option<Vec<usize>>,
        seeds: Option<Vec<u64>>,
        map_indices: Option<Vec<usize>>,
    ) -> PyResult<(Bound<'py, PyArray3<f32>>, Bound<'py, PyArray2<bool>>)> {
        if self.maps.is_empty() {
            return Err(PyValueError::new_err(
                "no maps loaded; call load_maps() first",
            ));
        }
        let ids: Vec<usize> = env_ids.unwrap_or_else(|| (0..self.num_envs).collect());
        if let Some(ref s) = seeds {
            if s.len() != ids.len() {
                return Err(PyValueError::new_err(
                    "seeds length must match env_ids length",
                ));
            }
        }
        if let Some(ref m) = map_indices {
            if m.len() != ids.len() {
                return Err(PyValueError::new_err(
                    "map_indices length must match env_ids length",
                ));
            }
        }

        let num_maps = self.maps.len();
        for (k, &env_id) in ids.iter().enumerate() {
            if env_id >= self.num_envs {
                return Err(PyValueError::new_err(format!(
                    "env_id {env_id} out of range (num_envs={})",
                    self.num_envs
                )));
            }
            let map_idx = match &map_indices {
                Some(m) => {
                    if m[k] >= num_maps {
                        return Err(PyValueError::new_err(format!(
                            "map_index {} out of range (num_maps={num_maps})",
                            m[k]
                        )));
                    }
                    m[k]
                }
                None => env_id % num_maps,
            };
            let seed = seeds
                .as_ref()
                .map(|s| s[k] & (u32::MAX as u64))
                .unwrap_or_else(|| self.base_seed.wrapping_add(env_id as u64) & (u32::MAX as u64));
            let rng_init = ((seed as u32) ^ 0x9e37_79b9).max(1);
            let slot = &mut self.envs[env_id];
            if slot.map_index == map_idx {
                if let Some(ref mut existing) = slot.session {
                    existing
                        .reset_in_place(seed)
                        .map_err(|e| PyValueError::new_err(e.to_string()))?;
                    slot.seed = seed;
                    slot.ticks = 0;
                    slot.death_buf.clear();
                    slot.rng_state = rng_init;
                    slot.cur_actions.fill(0);
                    slot.hold_rem.fill(0);
                    continue;
                }
            }
            let session = build_session(
                &self.maps[map_idx],
                self.max_players,
                self.mode,
                self.teams_enabled,
                self.rounds_to_win,
                self.countdown_ticks,
                seed,
            )
            .map_err(PyValueError::new_err)?;
            *slot = EnvSlot {
                session: Some(session),
                map_index: map_idx,
                seed,
                ticks: 0,
                death_buf: Vec::with_capacity(self.max_players),
                rng_state: rng_init,
                cur_actions: vec![0u8; self.max_players],
                hold_rem: vec![0i32; self.max_players],
            };
        }

        let mut obs_vec = vec![0.0f32; self.num_envs * self.max_players * OBS_DIM];
        let mut alive_vec = vec![false; self.num_envs * self.max_players];
        let max_p = self.max_players;
        for (env_id, slot) in self.envs.iter().enumerate() {
            if let Some(ref session) = slot.session {
                let obs_start = env_id * max_p * OBS_DIM;
                let alive_start = env_id * max_p;
                write_discs_obs(
                    session.discs_slice(),
                    max_p,
                    &mut obs_vec[obs_start..obs_start + max_p * OBS_DIM],
                    &mut alive_vec[alive_start..alive_start + max_p],
                );
            }
        }

        let obs = PyArray1::from_vec(py, obs_vec)
            .reshape([self.num_envs, self.max_players, OBS_DIM])?;
        let alive =
            PyArray1::from_vec(py, alive_vec).reshape([self.num_envs, self.max_players])?;
        Ok((obs, alive))
    }

    /// Step all environments in parallel (GIL released) and return newly allocated NumPy arrays.
    fn step<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray2<'py, u8>,
    ) -> PyResult<(
        Bound<'py, PyArray3<f32>>,
        Bound<'py, PyArray2<f32>>,
        Bound<'py, PyArray1<bool>>,
        Bound<'py, PyArray2<bool>>,
    )> {
        if actions.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err(format!(
                "actions shape {:?} does not match [{}, {}]",
                actions.shape(),
                self.num_envs,
                self.max_players
            )));
        }
        let actions_slice = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be a contiguous C-order uint8 array"))?;
        let mut obs_vec = vec![0.0f32; self.num_envs * self.max_players * OBS_DIM];
        let mut rew_vec = vec![0.0f32; self.num_envs * self.max_players];
        let mut done_vec = vec![false; self.num_envs];
        let mut alive_vec = vec![false; self.num_envs * self.max_players];

        self.step_slices_gil_free(
            py,
            actions_slice,
            &mut obs_vec,
            &mut rew_vec,
            &mut done_vec,
            &mut alive_vec,
        )?;

        let obs = PyArray1::from_vec(py, obs_vec)
            .reshape([self.num_envs, self.max_players, OBS_DIM])?;
        let rew = PyArray1::from_vec(py, rew_vec).reshape([self.num_envs, self.max_players])?;
        let done = PyArray1::from_vec(py, done_vec);
        let alive =
            PyArray1::from_vec(py, alive_vec).reshape([self.num_envs, self.max_players])?;
        Ok((obs, rew, done, alive))
    }

    /// Zero-copy parallel step writing directly into caller-owned contiguous NumPy buffers.
    fn step_into<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray2<'py, u8>,
        mut obs_out: PyReadwriteArray3<'py, f32>,
        mut rewards_out: PyReadwriteArray2<'py, f32>,
        mut dones_out: PyReadwriteArray1<'py, bool>,
        mut alive_out: PyReadwriteArray2<'py, bool>,
    ) -> PyResult<()> {
        if actions.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("actions shape mismatch"));
        }
        if obs_out.shape() != [self.num_envs, self.max_players, OBS_DIM] {
            return Err(PyValueError::new_err("obs_out shape mismatch"));
        }
        if rewards_out.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("rewards_out shape mismatch"));
        }
        if dones_out.shape() != [self.num_envs] {
            return Err(PyValueError::new_err("dones_out shape mismatch"));
        }
        if alive_out.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("alive_out shape mismatch"));
        }

        let actions_slice = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be contiguous C-order uint8"))?;
        let obs_slice = obs_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("obs_out must be contiguous C-order float32"))?;
        let rew_slice = rewards_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("rewards_out must be contiguous C-order float32"))?;
        let done_slice = dones_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("dones_out must be contiguous C-order bool"))?;
        let alive_slice = alive_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("alive_out must be contiguous C-order bool"))?;

        self.step_slices_gil_free(
            py,
            actions_slice,
            obs_slice,
            rew_slice,
            done_slice,
            alive_slice,
        )
    }

    /// Step all environments in parallel using fast in-Rust xorshift32 press+hold actions
    /// (zero per-tick Python RNG overhead). If `actions_out` is provided, writes the sampled
    /// action bytes into it for logging or imitation recording.
    #[pyo3(signature = (obs_out, rewards_out, dones_out, alive_out, hold_max=24, actions_out=None))]
    #[allow(clippy::too_many_arguments)]
    fn step_random_into<'py>(
        &mut self,
        py: Python<'py>,
        mut obs_out: PyReadwriteArray3<'py, f32>,
        mut rewards_out: PyReadwriteArray2<'py, f32>,
        mut dones_out: PyReadwriteArray1<'py, bool>,
        mut alive_out: PyReadwriteArray2<'py, bool>,
        hold_max: u32,
        mut actions_out: Option<PyReadwriteArray2<'py, u8>>,
    ) -> PyResult<()> {
        if self.maps.is_empty() {
            return Err(PyValueError::new_err(
                "no maps loaded; call load_maps() first",
            ));
        }
        if obs_out.shape() != [self.num_envs, self.max_players, OBS_DIM] {
            return Err(PyValueError::new_err("invalid obs_out shape"));
        }
        if rewards_out.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("invalid rewards_out shape"));
        }
        if dones_out.shape() != [self.num_envs] {
            return Err(PyValueError::new_err("invalid dones_out shape"));
        }
        if alive_out.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("invalid alive_out shape"));
        }
        if let Some(ref act_arr) = actions_out {
            if act_arr.shape() != [self.num_envs, self.max_players] {
                return Err(PyValueError::new_err("invalid actions_out shape"));
            }
        }

        let obs = obs_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("obs_out must be contiguous C-order float32"))?;
        let rew = rewards_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("rewards_out must be contiguous C-order float32"))?;
        let done = dones_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("dones_out must be contiguous C-order bool"))?;
        let alive = alive_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("alive_out must be contiguous C-order bool"))?;
        let mut act_slice = match actions_out.as_mut() {
            Some(a) => Some(
                a.as_slice_mut()
                    .map_err(|_| PyValueError::new_err("actions_out must be contiguous C-order uint8"))?,
            ),
            None => None,
        };

        let max_p = self.max_players;
        let obs_stride = max_p * OBS_DIM;
        let mode = self.mode;
        let max_mask: u8 = if matches!(mode, ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath) {
            63
        } else {
            31
        };
        let teams_enabled = self.teams_enabled;
        let auto_reset = self.auto_reset;
        let envs = &mut self.envs;
        let pool = self.pool.as_ref();

        let err: Option<String> = py.detach(|| {
            let mut run = || {
                match act_slice.as_deref_mut() {
                    Some(acts_buf) => envs
                        .par_iter_mut()
                        .zip(acts_buf.par_chunks_exact_mut(max_p))
                        .zip(obs.par_chunks_exact_mut(obs_stride))
                        .zip(rew.par_chunks_exact_mut(max_p))
                        .zip(done.par_iter_mut())
                        .zip(alive.par_chunks_exact_mut(max_p))
                        .with_max_len(WORK_STEAL_MAX_LEN)
                        .try_for_each(
                            |(((((slot, act_row), obs_row), rew_row), done_out), alive_row)| {
                                sample_random_actions(slot, max_mask, hold_max);
                                act_row.copy_from_slice(&slot.cur_actions);
                                with_worker_world(|worker_world| {
                                    step_one_env(
                                        slot,
                                        worker_world,
                                        act_row,
                                        max_p,
                                        teams_enabled,
                                        auto_reset,
                                        obs_row,
                                        rew_row,
                                        done_out,
                                        alive_row,
                                    )
                                })
                            },
                        ),
                    None => envs
                        .par_iter_mut()
                        .zip(obs.par_chunks_exact_mut(obs_stride))
                        .zip(rew.par_chunks_exact_mut(max_p))
                        .zip(done.par_iter_mut())
                        .zip(alive.par_chunks_exact_mut(max_p))
                        .with_max_len(WORK_STEAL_MAX_LEN)
                        .try_for_each(
                            |((((slot, obs_row), rew_row), done_out), alive_row)| {
                                sample_random_actions(slot, max_mask, hold_max);
                                let mut local_acts = [0u8; 16];
                                let acts_slice = if max_p <= 16 {
                                    local_acts[..max_p].copy_from_slice(&slot.cur_actions);
                                    &local_acts[..max_p]
                                } else {
                                    // Fallback for unusually large player counts.
                                    let v = slot.cur_actions.clone();
                                    return with_worker_world(|worker_world| {
                                        step_one_env(
                                            slot,
                                            worker_world,
                                            &v,
                                            max_p,
                                            teams_enabled,
                                            auto_reset,
                                            obs_row,
                                            rew_row,
                                            done_out,
                                            alive_row,
                                        )
                                    });
                                };
                                with_worker_world(|worker_world| {
                                    step_one_env(
                                        slot,
                                        worker_world,
                                        acts_slice,
                                        max_p,
                                        teams_enabled,
                                        auto_reset,
                                        obs_row,
                                        rew_row,
                                        done_out,
                                        alive_row,
                                    )
                                })
                            },
                        ),
                }
            };
            let result = match pool {
                Some(p) => p.install(run),
                None => run(),
            };
            result.err()
        });

        match err {
            Some(msg) => Err(PyValueError::new_err(msg)),
            None => Ok(()),
        }
    }

    fn tick_counts<'py>(&self, py: Python<'py>) -> Bound<'py, PyArray1<u64>> {
        let ticks: Vec<u64> = self.envs.iter().map(|e| e.ticks).collect();
        PyArray1::from_vec(py, ticks)
    }

    /// Zero-copy read of live dynamic state not packed into `OBS_DIM = 14`:
    /// - moving bodies (`Dynamic` / `Kinematic`): `[E, max_bodies, 7]` (`[x, y, a, lv_x, lv_y, av, body_id]`)
    /// - cap zones: `[E, max_caps, 6]` (`[ty, l, p, o, ot, f]`)
    /// - projectiles: `[E, max_projs, 8]` (`[x, y, xv, yv, a, fte, did, team]`)
    /// - grapple swings: `[E, max_players, 4]` (`[has_swing, anchor_x, anchor_y, len]`)
    /// - shrinking shapes: `[E]` (mean shrink scale factor across `ss`, `0.0` if none)
    /// - round timers: `[E, 2]` (`[ftu, fte]`)
    #[allow(clippy::too_many_arguments)]
    fn read_extras_into(
        &self,
        py: Python<'_>,
        mut bodies_out: PyReadwriteArray3<'_, f32>,
        mut body_mask_out: PyReadwriteArray2<'_, bool>,
        mut caps_out: PyReadwriteArray3<'_, f32>,
        mut cap_mask_out: PyReadwriteArray2<'_, bool>,
        mut projs_out: PyReadwriteArray3<'_, f32>,
        mut proj_mask_out: PyReadwriteArray2<'_, bool>,
        mut swings_out: PyReadwriteArray3<'_, f32>,
        mut shrink_out: PyReadwriteArray1<'_, f32>,
        mut timers_out: PyReadwriteArray2<'_, f32>,
    ) -> PyResult<()> {
        let n_envs = self.num_envs;
        let max_p = self.max_players;
        let b_shape = bodies_out.shape();
        if b_shape.len() != 3 || b_shape[0] != n_envs || b_shape[2] != EXTRAS_BODY_DIM {
            return Err(PyValueError::new_err(format!(
                "bodies_out must have shape ({n_envs}, max_bodies, {EXTRAS_BODY_DIM})"
            )));
        }
        let max_b = b_shape[1];
        if body_mask_out.shape() != [n_envs, max_b] {
            return Err(PyValueError::new_err("body_mask_out shape mismatch"));
        }
        let c_shape = caps_out.shape();
        if c_shape.len() != 3 || c_shape[0] != n_envs || c_shape[2] != EXTRAS_CAP_DIM {
            return Err(PyValueError::new_err(format!(
                "caps_out must have shape ({n_envs}, max_caps, {EXTRAS_CAP_DIM})"
            )));
        }
        let max_c = c_shape[1];
        if cap_mask_out.shape() != [n_envs, max_c] {
            return Err(PyValueError::new_err("cap_mask_out shape mismatch"));
        }
        let p_shape = projs_out.shape();
        if p_shape.len() != 3 || p_shape[0] != n_envs || p_shape[2] != EXTRAS_PROJ_DIM {
            return Err(PyValueError::new_err(format!(
                "projs_out must have shape ({n_envs}, max_projs, {EXTRAS_PROJ_DIM})"
            )));
        }
        let max_pr = p_shape[1];
        if proj_mask_out.shape() != [n_envs, max_pr] {
            return Err(PyValueError::new_err("proj_mask_out shape mismatch"));
        }
        if swings_out.shape() != [n_envs, max_p, EXTRAS_SWING_DIM] {
            return Err(PyValueError::new_err(format!(
                "swings_out must have shape ({n_envs}, {max_p}, {EXTRAS_SWING_DIM})"
            )));
        }
        if shrink_out.shape() != [n_envs] {
            return Err(PyValueError::new_err("shrink_out shape mismatch"));
        }
        if timers_out.shape() != [n_envs, 2] {
            return Err(PyValueError::new_err("timers_out shape mismatch"));
        }

        let b_slice = bodies_out.as_slice_mut()?;
        let bm_slice = body_mask_out.as_slice_mut()?;
        let c_slice = caps_out.as_slice_mut()?;
        let cm_slice = cap_mask_out.as_slice_mut()?;
        let pr_slice = projs_out.as_slice_mut()?;
        let prm_slice = proj_mask_out.as_slice_mut()?;
        let sw_slice = swings_out.as_slice_mut()?;
        let sh_slice = shrink_out.as_slice_mut()?;
        let tm_slice = timers_out.as_slice_mut()?;

        let envs = &self.envs;
        let b_stride = max_b * EXTRAS_BODY_DIM;
        let c_stride = max_c * EXTRAS_CAP_DIM;
        let pr_stride = max_pr * EXTRAS_PROJ_DIM;
        let sw_stride = max_p * EXTRAS_SWING_DIM;

        py.detach(|| {
            for (ei, slot) in envs.iter().enumerate() {
                let b_row = &mut b_slice[ei * b_stride..(ei + 1) * b_stride];
                let bm_row = &mut bm_slice[ei * max_b..(ei + 1) * max_b];
                let c_row = &mut c_slice[ei * c_stride..(ei + 1) * c_stride];
                let cm_row = &mut cm_slice[ei * max_c..(ei + 1) * max_c];
                let pr_row = &mut pr_slice[ei * pr_stride..(ei + 1) * pr_stride];
                let prm_row = &mut prm_slice[ei * max_pr..(ei + 1) * max_pr];
                let sw_row = &mut sw_slice[ei * sw_stride..(ei + 1) * sw_stride];

                b_row.fill(0.0);
                bm_row.fill(false);
                c_row.fill(0.0);
                cm_row.fill(false);
                pr_row.fill(0.0);
                prm_row.fill(false);
                sw_row.fill(0.0);
                sh_slice[ei] = 0.0;
                tm_slice[ei * 2] = -1.0;
                tm_slice[ei * 2 + 1] = -1.0;

                let Some(session) = slot.session.as_ref() else {
                    continue;
                };

                // Round timers
                tm_slice[ei * 2] = session.ftu() as f32;
                tm_slice[ei * 2 + 1] = session.fte() as f32;

                // Grapple swings (sw.p is local to body sw.b; transform to world coordinates)
                let map_bodies_rt = session.map_runtime_state().map(|ms| ms.bodies.as_slice());
                let map_bodies_base = &session.arena_ref().physics.bodies;
                for disc in session.discs_slice() {
                    let pid = disc.id;
                    if pid < max_p {
                        if let Some(sw) = disc.swing {
                            let (wx, wy) = if let Some((bp, ba)) = map_bodies_rt
                                .and_then(|rt| rt.get(sw.b))
                                .map(|pose| (pose.p, pose.a))
                                .or_else(|| {
                                    map_bodies_base
                                        .get(sw.b)
                                        .and_then(|b| b.as_ref())
                                        .map(|b| (b.p, b.a))
                                })
                            {
                                let c = ba.cos();
                                let s = ba.sin();
                                (
                                    bp[0] + (c * sw.p[0] - s * sw.p[1]),
                                    bp[1] + (s * sw.p[0] + c * sw.p[1]),
                                )
                            } else {
                                (sw.p[0], sw.p[1])
                            };
                            let base = pid * EXTRAS_SWING_DIM;
                            sw_row[base] = 1.0;
                            sw_row[base + 1] = wx as f32;
                            sw_row[base + 2] = wy as f32;
                            sw_row[base + 3] = sw.l as f32;
                        }
                    }
                }

                // Moving bodies (Dynamic / Kinematic only) + shrinking shapes
                if let Some(ms) = session.map_runtime_state() {
                    let base_bodies = &session.arena_ref().physics.bodies;
                    let mut out_bi = 0usize;
                    for (bid, pose) in ms.bodies.iter().enumerate() {
                        if out_bi >= max_b {
                            break;
                        }
                        if let Some(Some(nb)) = base_bodies.get(bid) {
                            if !matches!(nb.s.body_type, bonk_core::map_state::NativeBodyType::Static) {
                                let base = out_bi * EXTRAS_BODY_DIM;
                                b_row[base] = pose.p[0] as f32;
                                b_row[base + 1] = pose.p[1] as f32;
                                b_row[base + 2] = pose.a as f32;
                                b_row[base + 3] = pose.lv[0] as f32;
                                b_row[base + 4] = pose.lv[1] as f32;
                                b_row[base + 5] = pose.av as f32;
                                b_row[base + 6] = bid as f32;
                                bm_row[out_bi] = true;
                                out_bi += 1;
                            }
                        }
                    }
                    if !ms.ss.is_empty() {
                        let sum: f64 = ms.ss.iter().map(|(_, s)| *s).sum();
                        sh_slice[ei] = (sum / ms.ss.len() as f64) as f32;
                    }
                }

                // Cap zones
                for (ci, cz) in session.cap_zones_slice().iter().enumerate() {
                    if ci >= max_c {
                        break;
                    }
                    let base = ci * EXTRAS_CAP_DIM;
                    c_row[base] = cz.ty as f32;
                    c_row[base + 1] = cz.l as f32;
                    c_row[base + 2] = cz.p as f32;
                    c_row[base + 3] = cz.o as f32;
                    c_row[base + 4] = cz.ot as f32;
                    c_row[base + 5] = cz.f as f32;
                    cm_row[ci] = true;
                }

                // Projectiles (arrows)
                let mut out_pi = 0usize;
                for pr_opt in session.projectiles_slice() {
                    if out_pi >= max_pr {
                        break;
                    }
                    if let Some(pr) = pr_opt {
                        let base = out_pi * EXTRAS_PROJ_DIM;
                        pr_row[base] = pr.x as f32;
                        pr_row[base + 1] = pr.y as f32;
                        pr_row[base + 2] = pr.xv as f32;
                        pr_row[base + 3] = pr.yv as f32;
                        pr_row[base + 4] = pr.a as f32;
                        pr_row[base + 5] = pr.fte as f32;
                        pr_row[base + 6] = pr.did as f32;
                        pr_row[base + 7] = pr.team as f32;
                        prm_row[out_pi] = true;
                        out_pi += 1;
                    }
                }
            }
        });
        Ok(())
    }
}

impl BonkVecEnv {
    fn step_slices_gil_free(
        &mut self,
        py: Python<'_>,
        actions: &[u8],
        obs: &mut [f32],
        rew: &mut [f32],
        done: &mut [bool],
        alive: &mut [bool],
    ) -> PyResult<()> {
        if self.maps.is_empty() {
            return Err(PyValueError::new_err(
                "no maps loaded; call load_maps() first",
            ));
        }
        let max_p = self.max_players;
        let obs_stride = max_p * OBS_DIM;
        let teams_enabled = self.teams_enabled;
        let auto_reset = self.auto_reset;
        let envs = &mut self.envs;
        let pool = self.pool.as_ref();

        let err: Option<String> = py.detach(|| {
            let mut run = || {
                envs.par_iter_mut()
                    .zip(actions.par_chunks_exact(max_p))
                    .zip(obs.par_chunks_exact_mut(obs_stride))
                    .zip(rew.par_chunks_exact_mut(max_p))
                    .zip(done.par_iter_mut())
                    .zip(alive.par_chunks_exact_mut(max_p))
                    .with_max_len(WORK_STEAL_MAX_LEN)
                    .try_for_each(
                        |(((((slot, act_row), obs_row), rew_row), done_out), alive_row)| {
                            with_worker_world(|worker_world| {
                                step_one_env(
                                    slot,
                                    worker_world,
                                    act_row,
                                    max_p,
                                    teams_enabled,
                                    auto_reset,
                                    obs_row,
                                    rew_row,
                                    done_out,
                                    alive_row,
                                )
                            })
                        },
                    )
            };
            let result = match pool {
                Some(p) => p.install(run),
                None => run(),
            };
            result.err()
        });

        match err {
            Some(msg) => Err(PyValueError::new_err(msg)),
            None => Ok(()),
        }
    }
}

/// Per-player Football observation layout (`f32`): `[x, y, xv, yv, team, kick_ready]`
pub const FOOTBALL_OBS_DIM: usize = 6;

/// Ball state layout (`f32`): `[x, y, xv, yv]`
pub const FOOTBALL_BALL_DIM: usize = 4;

struct FootballEnvSlot {
    physics: FootballPhysics,
    state: FootballState,
    players: Vec<Option<FootballPlayer>>,
    inputs_buf: HashMap<usize, FootballInput>,
    seed: u32,
    ticks: u64,
}

fn make_football_players(max_players: usize) -> Vec<Option<FootballPlayer>> {
    (0..max_players)
        .map(|i| {
            let team = if i % 2 == 0 { 2 } else { 3 };
            Some(FootballPlayer {
                id: i as u32,
                team,
            })
        })
        .collect()
}

fn write_football_obs(
    state: &FootballState,
    max_players: usize,
    obs_row: &mut [f32],
    ball_row: &mut [f32],
) {
    obs_row.fill(0.0);
    ball_row[0] = state.ball.x as f32;
    ball_row[1] = state.ball.y as f32;
    ball_row[2] = state.ball.xv as f32;
    ball_row[3] = state.ball.yv as f32;
    for (idx, md) in state.discs.iter().enumerate() {
        if let (Some(d), Some(Some(p))) = (md, state.players.get(idx)) {
            let pid = p.id as usize;
            if pid < max_players {
                let base = pid * FOOTBALL_OBS_DIM;
                obs_row[base] = d.x as f32;
                obs_row[base + 1] = d.y as f32;
                obs_row[base + 2] = d.xv as f32;
                obs_row[base + 3] = d.yv as f32;
                obs_row[base + 4] = d.team as f32;
                obs_row[base + 5] = if d.kick_ready { 1.0 } else { 0.0 };
            }
        }
    }
}

/// Vectorized, GIL-free Bonk Football (`f`) environment backed by Rayon.
#[pyclass]
pub struct FootballVecEnv {
    num_envs: usize,
    max_players: usize,
    auto_reset: bool,
    envs: Vec<FootballEnvSlot>,
    pool: Option<rayon::ThreadPool>,
}

#[pymethods]
impl FootballVecEnv {
    #[new]
    #[pyo3(signature = (num_envs, max_players=2, base_seed=0, auto_reset=true, num_threads=None))]
    fn new(
        num_envs: usize,
        max_players: usize,
        base_seed: u64,
        auto_reset: bool,
        num_threads: Option<usize>,
    ) -> PyResult<Self> {
        if num_envs == 0 {
            return Err(PyValueError::new_err("num_envs must be >= 1"));
        }
        if max_players < 2 {
            return Err(PyValueError::new_err(
                "Football requires max_players >= 2 (at least one player per team)",
            ));
        }
        let pool = match num_threads {
            Some(n) if n > 0 => Some(
                rayon::ThreadPoolBuilder::new()
                    .num_threads(n)
                    .build()
                    .map_err(|e| PyValueError::new_err(format!("thread pool error: {e}")))?,
            ),
            _ => None,
        };
        let mut envs = Vec::with_capacity(num_envs);
        for i in 0..num_envs {
            let seed = ((base_seed.wrapping_add(i as u64)) & (u32::MAX as u64)) as u32;
            let players = make_football_players(max_players);
            let state = create_football_state(&players, seed)
                .map_err(|e| PyValueError::new_err(e.to_string()))?;
            envs.push(FootballEnvSlot {
                physics: FootballPhysics::new(),
                state,
                players,
                inputs_buf: HashMap::with_capacity(max_players),
                seed,
                ticks: 0,
            });
        }
        Ok(Self {
            num_envs,
            max_players,
            auto_reset,
            envs,
            pool,
        })
    }

    #[getter]
    fn num_envs(&self) -> usize {
        self.num_envs
    }

    #[getter]
    fn max_players(&self) -> usize {
        self.max_players
    }

    #[getter]
    fn obs_dim(&self) -> usize {
        FOOTBALL_OBS_DIM
    }

    #[getter]
    fn ball_dim(&self) -> usize {
        FOOTBALL_BALL_DIM
    }

    #[pyo3(signature = (env_ids=None, seeds=None))]
    fn reset<'py>(
        &mut self,
        py: Python<'py>,
        env_ids: Option<Vec<usize>>,
        seeds: Option<Vec<u64>>,
    ) -> PyResult<(Bound<'py, PyArray3<f32>>, Bound<'py, PyArray2<f32>>)> {
        let ids: Vec<usize> = match env_ids {
            Some(v) => v,
            None => (0..self.num_envs).collect(),
        };
        if let Some(ref s) = seeds {
            if s.len() != ids.len() {
                return Err(PyValueError::new_err(
                    "seeds length must match env_ids length",
                ));
            }
        }
        for (k, &eid) in ids.iter().enumerate() {
            if eid >= self.num_envs {
                return Err(PyValueError::new_err(format!("env_id {eid} out of bounds")));
            }
            let slot = &mut self.envs[eid];
            if let Some(ref s) = seeds {
                slot.seed = (s[k] & (u32::MAX as u64)) as u32;
            }
            slot.state = create_football_state(&slot.players, slot.seed)
                .map_err(|e| PyValueError::new_err(e.to_string()))?;
            slot.ticks = 0;
        }
        let mut obs = vec![0.0f32; self.num_envs * self.max_players * FOOTBALL_OBS_DIM];
        let mut ball = vec![0.0f32; self.num_envs * FOOTBALL_BALL_DIM];
        for (i, slot) in self.envs.iter().enumerate() {
            let os = &mut obs[i * self.max_players * FOOTBALL_OBS_DIM..(i + 1) * self.max_players * FOOTBALL_OBS_DIM];
            let bs = &mut ball[i * FOOTBALL_BALL_DIM..(i + 1) * FOOTBALL_BALL_DIM];
            write_football_obs(&slot.state, self.max_players, os, bs);
        }
        let obs_arr = PyArray1::from_vec(py, obs)
            .reshape([self.num_envs, self.max_players, FOOTBALL_OBS_DIM])?;
        let ball_arr = PyArray1::from_vec(py, ball).reshape([self.num_envs, FOOTBALL_BALL_DIM])?;
        Ok((obs_arr, ball_arr))
    }

    fn step<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray2<'py, u8>,
    ) -> PyResult<(
        Bound<'py, PyArray3<f32>>,
        Bound<'py, PyArray2<f32>>,
        Bound<'py, PyArray2<f32>>,
        Bound<'py, PyArray1<bool>>,
    )> {
        if actions.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err(format!(
                "actions shape must be [{}, {}], got {:?}",
                self.num_envs,
                self.max_players,
                actions.shape()
            )));
        }
        let actions_slice = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be contiguous C-order uint8"))?;
        let mut obs = vec![0.0f32; self.num_envs * self.max_players * FOOTBALL_OBS_DIM];
        let mut ball = vec![0.0f32; self.num_envs * FOOTBALL_BALL_DIM];
        let mut rew = vec![0.0f32; self.num_envs * self.max_players];
        let mut done = vec![false; self.num_envs];
        self.step_slices_gil_free(py, actions_slice, &mut obs, &mut ball, &mut rew, &mut done)?;
        Ok((
            PyArray1::from_vec(py, obs)
                .reshape([self.num_envs, self.max_players, FOOTBALL_OBS_DIM])?,
            PyArray1::from_vec(py, ball).reshape([self.num_envs, FOOTBALL_BALL_DIM])?,
            PyArray1::from_vec(py, rew).reshape([self.num_envs, self.max_players])?,
            PyArray1::from_vec(py, done),
        ))
    }

    fn step_into<'py>(
        &mut self,
        py: Python<'py>,
        actions: PyReadonlyArray2<'py, u8>,
        mut obs_out: PyReadwriteArray3<'py, f32>,
        mut ball_out: PyReadwriteArray2<'py, f32>,
        mut rewards_out: PyReadwriteArray2<'py, f32>,
        mut dones_out: PyReadwriteArray1<'py, bool>,
    ) -> PyResult<()> {
        if actions.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("invalid actions shape"));
        }
        if obs_out.shape() != [self.num_envs, self.max_players, FOOTBALL_OBS_DIM] {
            return Err(PyValueError::new_err("invalid obs_out shape"));
        }
        if ball_out.shape() != [self.num_envs, FOOTBALL_BALL_DIM] {
            return Err(PyValueError::new_err("invalid ball_out shape"));
        }
        if rewards_out.shape() != [self.num_envs, self.max_players] {
            return Err(PyValueError::new_err("invalid rewards_out shape"));
        }
        if dones_out.shape() != [self.num_envs] {
            return Err(PyValueError::new_err("invalid dones_out shape"));
        }
        let actions_slice = actions
            .as_slice()
            .map_err(|_| PyValueError::new_err("actions must be contiguous C-order uint8"))?;
        let obs_slice = obs_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("obs_out must be contiguous C-order float32"))?;
        let ball_slice = ball_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("ball_out must be contiguous C-order float32"))?;
        let rew_slice = rewards_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("rewards_out must be contiguous C-order float32"))?;
        let done_slice = dones_out
            .as_slice_mut()
            .map_err(|_| PyValueError::new_err("dones_out must be contiguous C-order bool"))?;
        self.step_slices_gil_free(
            py,
            actions_slice,
            obs_slice,
            ball_slice,
            rew_slice,
            done_slice,
        )
    }
}

impl FootballVecEnv {
    fn step_slices_gil_free(
        &mut self,
        py: Python<'_>,
        actions: &[u8],
        obs: &mut [f32],
        ball: &mut [f32],
        rew: &mut [f32],
        done: &mut [bool],
    ) -> PyResult<()> {
        let max_p = self.max_players;
        let obs_stride = max_p * FOOTBALL_OBS_DIM;
        let auto_reset = self.auto_reset;
        let envs = &mut self.envs;
        let pool = self.pool.as_ref();

        let err: Option<String> = py.detach(|| {
            let mut run = || {
                envs.par_iter_mut()
                    .zip(actions.par_chunks_exact(max_p))
                    .zip(obs.par_chunks_exact_mut(obs_stride))
                    .zip(ball.par_chunks_exact_mut(FOOTBALL_BALL_DIM))
                    .zip(rew.par_chunks_exact_mut(max_p))
                    .zip(done.par_iter_mut())
                    .try_for_each(|(((((slot, act_row), obs_row), ball_row), rew_row), done_out)| {
                        slot.inputs_buf.clear();
                        for (i, &bits) in act_row.iter().enumerate() {
                            slot.inputs_buf.insert(i, FootballInput::from_bits(bits));
                        }
                        let prev_red = slot.state.scores[2];
                        let prev_blue = slot.state.scores[3];
                        let next = slot
                            .physics
                            .step(&slot.state, &slot.inputs_buf)
                            .map_err(|e| e.to_string())?;
                        let red_scored = next.scores[2] > prev_red;
                        let blue_scored = next.scores[3] > prev_blue;
                        let goal = red_scored || blue_scored;
                        rew_row.fill(0.0);
                        if goal {
                            let scorer_team = if red_scored { 2 } else { 3 };
                            for i in 0..max_p {
                                let team = if i % 2 == 0 { 2 } else { 3 };
                                rew_row[i] = if team == scorer_team { 1.0 } else { -1.0 };
                            }
                        }
                        *done_out = goal;
                        slot.state = next;
                        slot.ticks += 1;
                        write_football_obs(&slot.state, max_p, obs_row, ball_row);
                        if goal && auto_reset {
                            let next_scores = slot.state.scores;
                            slot.seed = slot.seed.wrapping_add(1);
                            let mut reset = create_football_state(&slot.players, slot.seed)
                                .map_err(|e| e.to_string())?;
                            reset.scores = next_scores;
                            slot.state = reset;
                        }
                        Ok::<(), String>(())
                    })
            };
            let result = match pool {
                Some(p) => p.install(run),
                None => run(),
            };
            result.err()
        });

        match err {
            Some(msg) => Err(PyValueError::new_err(msg)),
            None => Ok(()),
        }
    }
}

fn json_str_to_py<'py>(py: Python<'py>, text: &str) -> PyResult<Bound<'py, PyAny>> {
    let json_mod = py.import("json")?;
    json_mod.call_method1("loads", (text,))
}

/// Single-match synchronous Classic/Grapple/Arrow/VTOL session for frame-by-frame
/// testing, replay inspection, checkpointing, and custom RL loops.
#[pyclass]
pub struct BonkSession {
    options: SessionOptions,
    session: NativeSession,
    player_ids: Vec<usize>,
    inputs_buf: HashMap<usize, u8>,
}

#[pymethods]
impl BonkSession {
    #[new]
    #[pyo3(signature = (
        map_or_arena_json,
        num_players = 2,
        mode = "b",
        seed = 1,
        teams_enabled = false,
        rounds_to_win = 3,
        countdown_ticks = 90
    ))]
    #[allow(clippy::too_many_arguments)]
    fn new(
        map_or_arena_json: &str,
        num_players: usize,
        mode: &str,
        seed: u64,
        teams_enabled: bool,
        rounds_to_win: i32,
        countdown_ticks: i32,
    ) -> PyResult<Self> {
        if num_players == 0 || num_players > 1024 {
            return Err(PyValueError::new_err("num_players must be in 1..=1024"));
        }
        let parsed_mode = ClassicMode::from_code(mode)
            .ok_or_else(|| PyValueError::new_err(format!("unsupported mode `{mode}`")))?;
        if teams_enabled && num_players < 2 {
            return Err(PyValueError::new_err(
                "teams_enabled requires num_players >= 2",
            ));
        }
        let arena = api_json::parse_arena_or_raw_map_json(map_or_arena_json)
            .map_err(PyValueError::new_err)?;
        let players = make_players(num_players, teams_enabled);
        let player_ids: Vec<usize> = players.iter().map(|p| p.id as usize).collect();
        let mut options = SessionOptions::new(arena, players, seed & (u32::MAX as u64));
        options.mode = parsed_mode;
        options.teams_enabled = teams_enabled;
        options.rounds_to_win = rounds_to_win;
        options.countdown_ticks = countdown_ticks;
        let session =
            NativeSession::new(options.clone()).map_err(|e| PyValueError::new_err(e.to_string()))?;
        Ok(Self {
            options,
            session,
            player_ids,
            inputs_buf: HashMap::with_capacity(num_players),
        })
    }

    #[pyo3(signature = (seed = None))]
    fn reset<'py>(&mut self, py: Python<'py>, seed: Option<u64>) -> PyResult<Bound<'py, PyAny>> {
        if let Some(s) = seed {
            self.options.seed = s & (u32::MAX as u64);
        }
        self.session
            .reset_in_place(self.options.seed)
            .map_err(|e| PyValueError::new_err(e.to_string()))?;
        self.get_state(py)
    }

    fn step<'py>(
        &mut self,
        py: Python<'py>,
        actions: Vec<u8>,
    ) -> PyResult<(Bound<'py, PyAny>, Bound<'py, PyAny>)> {
        if actions.len() < self.player_ids.len() {
            return Err(PyValueError::new_err(format!(
                "actions length {} is smaller than player count {}",
                actions.len(),
                self.player_ids.len()
            )));
        }
        self.inputs_buf.clear();
        for (i, &pid) in self.player_ids.iter().enumerate() {
            self.inputs_buf.insert(pid, actions[i]);
        }
        let sr = self
            .session
            .step_with_events(&self.inputs_buf)
            .map_err(|e| PyValueError::new_err(e.to_string()))?;
        let state_str = api_json::session_snapshot_to_json(&sr.state).to_string();
        let events_str = api_json::session_events_to_json(&sr.events).to_string();
        Ok((json_str_to_py(py, &state_str)?, json_str_to_py(py, &events_str)?))
    }

    fn get_state<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyAny>> {
        let snap = self.session.state();
        let text = api_json::session_snapshot_to_json(&snap).to_string();
        json_str_to_py(py, &text)
    }

    fn get_events<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyAny>> {
        let text = api_json::session_events_to_json(&self.session.events()).to_string();
        json_str_to_py(py, &text)
    }

    fn save_state(&self) -> PyResult<String> {
        let cp = self
            .session
            .save_checkpoint()
            .map_err(|e| PyValueError::new_err(e.to_string()))?;
        Ok(api_json::session_checkpoint_to_json(&cp))
    }

    fn restore_state(&mut self, snapshot: &str) -> PyResult<()> {
        let cp = api_json::session_checkpoint_from_json(snapshot).map_err(PyValueError::new_err)?;
        self.session
            .restore_checkpoint(&cp)
            .map_err(|e| PyValueError::new_err(e.to_string()))
    }

    #[getter]
    fn tick(&self) -> u64 {
        self.session.tick()
    }

    #[getter]
    fn player_count(&self) -> usize {
        self.player_ids.len()
    }
}

/// Single-match synchronous Football (`f`) session for frame-by-frame testing,
/// replay inspection, checkpointing, and custom RL loops.
#[pyclass]
pub struct FootballSession {
    physics: FootballPhysics,
    players: Vec<Option<FootballPlayer>>,
    state: FootballState,
    seed: u32,
    inputs_buf: HashMap<usize, FootballInput>,
}

#[pymethods]
impl FootballSession {
    #[new]
    #[pyo3(signature = (num_players = 2, seed = 0))]
    fn new(num_players: usize, seed: u64) -> PyResult<Self> {
        if num_players < 2 {
            return Err(PyValueError::new_err(
                "Football requires num_players >= 2 (at least one player per team)",
            ));
        }
        let seed_u32 = (seed & (u32::MAX as u64)) as u32;
        let players = make_football_players(num_players);
        let state = create_football_state(&players, seed_u32)
            .map_err(|e| PyValueError::new_err(e.to_string()))?;
        Ok(Self {
            physics: FootballPhysics::new(),
            players,
            state,
            seed: seed_u32,
            inputs_buf: HashMap::with_capacity(num_players),
        })
    }

    #[pyo3(signature = (seed = None))]
    fn reset<'py>(&mut self, py: Python<'py>, seed: Option<u64>) -> PyResult<Bound<'py, PyAny>> {
        if let Some(s) = seed {
            self.seed = (s & (u32::MAX as u64)) as u32;
        }
        self.state = create_football_state(&self.players, self.seed)
            .map_err(|e| PyValueError::new_err(e.to_string()))?;
        self.get_state(py)
    }

    fn step<'py>(
        &mut self,
        py: Python<'py>,
        actions: Vec<u8>,
    ) -> PyResult<(Bound<'py, PyAny>, Bound<'py, PyAny>)> {
        let active_slots: Vec<usize> = self
            .state
            .players
            .iter()
            .enumerate()
            .filter_map(|(idx, mp)| mp.as_ref().map(|_| idx))
            .collect();
        if actions.len() < active_slots.len() {
            return Err(PyValueError::new_err(format!(
                "actions length {} is smaller than player count {}",
                actions.len(),
                active_slots.len()
            )));
        }
        let prev_red = self.state.scores[2];
        let prev_blue = self.state.scores[3];
        self.inputs_buf.clear();
        for (i, &slot_idx) in active_slots.iter().enumerate() {
            self.inputs_buf
                .insert(slot_idx, FootballInput::from_bits(actions[i]));
        }
        let next = self
            .physics
            .step(&self.state, &self.inputs_buf)
            .map_err(|e| PyValueError::new_err(e.to_string()))?;
        let events_str =
            api_json::football_events_to_json(prev_red, prev_blue, &next).to_string();
        self.state = next;
        let state_str = api_json::football_state_to_json(&self.state).to_string();
        Ok((json_str_to_py(py, &state_str)?, json_str_to_py(py, &events_str)?))
    }

    fn get_state<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyAny>> {
        let text = api_json::football_state_to_json(&self.state).to_string();
        json_str_to_py(py, &text)
    }

    fn save_state(&self) -> String {
        api_json::football_state_to_json(&self.state).to_string()
    }

    fn restore_state(&mut self, snapshot: &str) -> PyResult<()> {
        let state = api_json::football_state_from_json(snapshot).map_err(PyValueError::new_err)?;
        self.players = state.players.clone();
        self.seed = state.seed;
        self.state = state;
        Ok(())
    }
}

#[pymodule]
fn bonk_py(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add("OBS_DIM", OBS_DIM)?;
    m.add("EXTRAS_BODY_DIM", EXTRAS_BODY_DIM)?;
    m.add("EXTRAS_CAP_DIM", EXTRAS_CAP_DIM)?;
    m.add("EXTRAS_PROJ_DIM", EXTRAS_PROJ_DIM)?;
    m.add("EXTRAS_SWING_DIM", EXTRAS_SWING_DIM)?;
    m.add("FOOTBALL_OBS_DIM", FOOTBALL_OBS_DIM)?;
    m.add("FOOTBALL_BALL_DIM", FOOTBALL_BALL_DIM)?;
    m.add_class::<BonkSession>()?;
    m.add_class::<FootballSession>()?;
    m.add_class::<BonkVecEnv>()?;
    m.add_class::<FootballVecEnv>()?;
    Ok(())
}
