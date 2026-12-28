//! PyO3 + Rayon + NumPy binding crate exposing batched, GIL-free RL stepping.

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use std::sync::Arc;

use bonk_core::arena_json;

use bonk_core::classic_world::{ClassicMode, PhysicsDisc};
use bonk_core::session::{NativeSession, SessionArena, SessionOptions, SessionPlayer};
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

fn build_session(
    arena: &SessionArena,
    max_players: usize,
    mode: ClassicMode,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
    seed: u64,
) -> Result<NativeSession, String> {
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

fn step_one_env(
    slot: &mut EnvSlot,
    maps: &[SessionArena],
    actions_row: &[u8],
    max_players: usize,
    mode: ClassicMode,
    teams_enabled: bool,
    rounds_to_win: i32,
    countdown_ticks: i32,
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
        .step_compact(actions_row, &mut slot.death_buf)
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
        let arena = &maps[slot.map_index];
        let fresh = build_session(
            arena,
            max_players,
            mode,
            teams_enabled,
            rounds_to_win,
            countdown_ticks,
            next_seed,
        )?;
        write_discs_obs(fresh.discs_slice(), max_players, obs_row, alive_row);
        slot.session = Some(fresh);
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
    maps: Arc<Vec<SessionArena>>,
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
            .map(|i| EnvSlot {
                session: None,
                map_index: 0,
                seed: base_seed.wrapping_add(i as u64) & (u32::MAX as u64),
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
            let arena = arena_json::parse_session_arena_json(text)
                .map_err(|e| PyValueError::new_err(format!("maps[{i}]: {e}")))?;
            parsed.push(arena);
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
            self.envs[env_id] = EnvSlot {
                session: Some(session),
                map_index: map_idx,
                seed,
                ticks: 0,
                death_buf: Vec::with_capacity(self.max_players),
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

    fn tick_counts<'py>(&self, py: Python<'py>) -> Bound<'py, PyArray1<u64>> {
        let ticks: Vec<u64> = self.envs.iter().map(|e| e.ticks).collect();
        PyArray1::from_vec(py, ticks)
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
        let mode = self.mode;
        let teams_enabled = self.teams_enabled;
        let rounds_to_win = self.rounds_to_win;
        let countdown_ticks = self.countdown_ticks;
        let auto_reset = self.auto_reset;
        let maps = Arc::clone(&self.maps);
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
                    .try_for_each(|(((((slot, act_row), obs_row), rew_row), done_out), alive_row)| {
                        step_one_env(
                            slot,
                            &maps,
                            act_row,
                            max_p,
                            mode,
                            teams_enabled,
                            rounds_to_win,
                            countdown_ticks,
                            auto_reset,
                            obs_row,
                            rew_row,
                            done_out,
                            alive_row,
                        )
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

#[pymodule]
fn bonk_py(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add("OBS_DIM", OBS_DIM)?;
    m.add_class::<BonkVecEnv>()?;
    Ok(())
}
