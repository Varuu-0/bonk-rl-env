//! Comprehensive 4-tier realistic benchmark suite (`--suite=real`) with warm-up,
//! p50/p95/p99/IQR statistics, interleaved A/B noise control, and pinned metadata.
//!
//! Tiers:
//!   1. Stratified Real-Map Corpus  (light / typical / heavy + active-entity probes)
//!   2. Real-Replay Workload        (true human input streams + FNV-1a smoke hash)
//!   3. End-to-End RL VecEnv        (pooled mixed maps, obs packing, reward, reset_in_place, A/B)
//!   4. Staggered 30 Hz Server      (random 0-500t phase offset + binary search @ p99 < 33.33ms)

use std::collections::HashMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Barrier};
use std::thread;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use bonk_core::arena_json;
use bonk_core::classic_world::{
    ClassicMode, ClassicWorld, ClassicWorldOptions, PhysicsDisc, PhysicsProjectile,
};
use bonk_core::football::{create_football_state, FootballInput, FootballPhysics, FootballPlayer};
use bonk_core::map_state::{BodyRuntimeState, CapZoneState};
use bonk_core::session::{DynamicArena, NativeSession, SessionArena, SessionOptions, SessionPlayer};
use bonk_core::spawns::NativeTeam;
use serde_json::Value;

const BUDGET_30HZ_MS: f64 = 1000.0 / 30.0; // 33.3333 ms
const OBS_DIM: usize = 14;
const FNV_OFFSET: u64 = 0xcbf2_9ce4_8422_2325;
const FNV_PRIME: u64 = 0x0000_0100_0000_01b3;

#[derive(Clone, Copy)]
struct Rng(u32);
impl Rng {
    fn new(seed: u32) -> Self {
        Self(if seed == 0 { 0x9e37_79b9 } else { seed })
    }
    #[inline]
    fn next_u32(&mut self) -> u32 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = if x == 0 { 0x9e37_79b9 } else { x };
        self.0
    }
}

#[derive(Clone, Copy, Debug)]
struct DistStats {
    median: f64,
    p95: f64,
    p99: f64,
    iqr: f64,
    min: f64,
    max: f64,
}

fn percentile_sorted(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    if sorted.len() == 1 {
        return sorted[0];
    }
    let idx = (p / 100.0) * (sorted.len() - 1) as f64;
    let lo = idx.floor() as usize;
    let hi = idx.ceil() as usize;
    let frac = idx - lo as f64;
    sorted[lo] * (1.0 - frac) + sorted[hi] * frac
}

fn compute_stats(samples: &[f64]) -> DistStats {
    if samples.is_empty() {
        return DistStats {
            median: 0.0,
            p95: 0.0,
            p99: 0.0,
            iqr: 0.0,
            min: 0.0,
            max: 0.0,
        };
    }
    let mut s = samples.to_vec();
    s.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let q25 = percentile_sorted(&s, 25.0);
    let q75 = percentile_sorted(&s, 75.0);
    DistStats {
        median: percentile_sorted(&s, 50.0),
        p95: percentile_sorted(&s, 95.0),
        p99: percentile_sorted(&s, 99.0),
        iqr: q75 - q25,
        min: s[0],
        max: s[s.len() - 1],
    }
}

#[inline]
fn fnv_update_f64(h: &mut u64, v: f64) {
    let bits = if v == 0.0 { 0u64 } else { v.to_bits() };
    for b in bits.to_le_bytes() {
        *h ^= b as u64;
        *h = h.wrapping_mul(FNV_PRIME);
    }
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c => out.push(c),
        }
    }
    out
}

fn fmt_num(n: u64) -> String {
    let s = n.to_string();
    let mut out = String::with_capacity(s.len() + s.len() / 3);
    for (i, ch) in s.chars().enumerate() {
        if i > 0 && (s.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(ch);
    }
    out
}

fn cmd_stdout(prog: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(prog).args(args).output().ok()?;
    if !out.status.success() {
        return None;
    }
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if s.is_empty() {
        None
    } else {
        Some(s)
    }
}

fn detect_cpu_model() -> String {
    if cfg!(target_os = "windows") {
        if let Some(s) = cmd_stdout(
            "powershell",
            &[
                "-NoProfile",
                "-Command",
                "(Get-CimInstance Win32_Processor | Select-Object -First 1 -ExpandProperty Name)",
            ],
        ) {
            return s.lines().next().unwrap_or("unknown").trim().to_string();
        }
    } else if cfg!(target_os = "linux") {
        if let Ok(text) = fs::read_to_string("/proc/cpuinfo") {
            for line in text.lines() {
                if let Some(rest) = line.strip_prefix("model name") {
                    if let Some((_, val)) = rest.split_once(':') {
                        return val.trim().to_string();
                    }
                }
            }
        }
    } else if cfg!(target_os = "macos") {
        if let Some(s) = cmd_stdout("sysctl", &["-n", "machdep.cpu.brand_string"]) {
            return s;
        }
    }
    "unknown".to_string()
}

fn detect_rustc_version() -> String {
    cmd_stdout("rustc", &["--version"]).unwrap_or_else(|| "unknown".to_string())
}

fn detect_git_sha() -> String {
    cmd_stdout("git", &["rev-parse", "--short", "HEAD"])
        .or_else(|| {
            cmd_stdout(
                "git",
                &["-c", "safe.directory=*", "rev-parse", "--short", "HEAD"],
            )
        })
        .unwrap_or_else(|| "unknown".to_string())
}

fn utc_timestamp() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("unix:{secs}")
}

#[inline]
fn next_random_chord(rng: &mut Rng, action: &mut u8, hold: &mut u8, mode: ClassicMode) {
    if *hold == 0 {
        let r = rng.next_u32();
        let mut bits = (r & 0x0f) as u8;
        if (bits & 1) != 0 && (bits & 2) != 0 {
            bits &= !2;
        }
        if (bits & 4) != 0 && (bits & 8) != 0 {
            bits &= !8;
        }
        if ((r >> 8) & 3) == 0 {
            bits |= 16;
        }
        if matches!(mode, ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath)
            && ((r >> 10) & 3) == 0
        {
            bits |= 32;
        }
        *action = bits;
        *hold = ((r >> 16) % 24 + 1) as u8;
    }
    *hold -= 1;
}

pub struct SuiteConfig {
    pub maps_dir: Option<PathBuf>,
    pub replays_dir: Option<PathBuf>,
    pub replays_per_mode: usize,
    pub thread_tiers: Vec<usize>,
    pub warmup_steps: usize,
    pub passes: usize,
    pub ab_interleaved: bool,
    pub vecenv_envs: usize,
    pub vecenv_ticks: usize,
    pub server_ticks: usize,
    pub json_path: Option<String>,
    pub rl_fast_cull: bool,
}

struct CorpusMap {
    name: String,
    bucket: String,
    active_fx: usize,
    joints: usize,
    arena: Arc<DynamicArena>,
}

fn load_corpus_maps(
    maps_dir: Option<&Path>,
    fallback_arenas: &[(&str, &str, &str)],
) -> Vec<CorpusMap> {
    if let Some(dir) = maps_dir {
        let manifest_path = dir.join("manifest.json");
        if let Ok(text) = fs::read_to_string(&manifest_path) {
            if let Ok(val) = serde_json::from_str::<Value>(&text) {
                if let Some(entries) = val.get("entries").and_then(Value::as_array) {
                    let mut out = Vec::with_capacity(entries.len());
                    for e in entries {
                        let Some(file) = e.get("file").and_then(Value::as_str) else { continue };
                        let Ok(arena_text) = fs::read_to_string(dir.join(file)) else { continue };
                        let Ok(SessionArena::Dynamic(dyn_arena)) =
                            arena_json::parse_session_arena_json(&arena_text)
                        else {
                            continue;
                        };
                        if !dyn_arena.spawns.iter().any(|sp| sp.ffa) {
                            continue;
                        }
                        let name = e
                            .get("source")
                            .and_then(Value::as_str)
                            .unwrap_or(file)
                            .trim_end_matches(".json")
                            .to_string();
                        let bucket = e
                            .get("bucket")
                            .and_then(Value::as_str)
                            .unwrap_or("typical")
                            .to_string();
                        let active_fx =
                            e.get("activeFixtures").and_then(Value::as_u64).unwrap_or(0) as usize;
                        let joints =
                            e.get("joints").and_then(Value::as_u64).unwrap_or(0) as usize;
                        out.push(CorpusMap {
                            name,
                            bucket,
                            active_fx,
                            joints,
                            arena: Arc::new(dyn_arena),
                        });
                    }
                    if !out.is_empty() {
                        return out;
                    }
                }
            }
        }
    }

    // Fallback to embedded benchmark arenas when no external corpus dir is present.
    let mut out = Vec::new();
    for &(name, bucket, json) in fallback_arenas {
        if let Ok(SessionArena::Dynamic(dyn_arena)) = arena_json::parse_session_arena_json(json) {
            let active_fx = dyn_arena
                .physics
                .fixtures
                .iter()
                .filter(|f| f.as_ref().map(|x| !x.np).unwrap_or(false))
                .count();
            let joints = dyn_arena.physics.joints.iter().flatten().count();
            out.push(CorpusMap {
                name: name.to_string(),
                bucket: bucket.to_string(),
                active_fx,
                joints,
                arena: Arc::new(dyn_arena),
            });
        }
    }
    out
}

fn default_players() -> Vec<SessionPlayer> {
    vec![
        SessionPlayer {
            id: 0,
            team: NativeTeam::Ffa,
            spectator: false,
            balance: 0,
        },
        SessionPlayer {
            id: 1,
            team: NativeTeam::Ffa,
            spectator: false,
            balance: 0,
        },
    ]
}

/// Measures single-thread per-sample `us/step` (after warm-up) on a single `DynamicArena` + `ClassicMode`.
fn measure_session_1t(
    arena: &DynamicArena,
    mode: ClassicMode,
    warmup_steps: usize,
    total_steps: usize,
    batch_size: usize,
    rl_fast_cull: bool,
    seed: u32,
) -> (DistStats, f64) {
    let mut sess = NativeSession::new(SessionOptions {
        arena: SessionArena::Dynamic(arena.clone()),
        players: default_players(),
        seed: seed as u64,
        mode,
        teams_enabled: false,
        rounds_to_win: 999,
        countdown_ticks: 5,
        rl_fast_cull,
    })
    .expect("session init");
    let mut rng = Rng::new(seed ^ 0x51e7_cafe);
    let (mut a0, mut h0, mut a1, mut h1) = (0u8, 0u8, 0u8, 0u8);
    let mut deaths = Vec::new();
    let mut actions = [0u8, 0u8];
    for _ in 0..warmup_steps {
        next_random_chord(&mut rng, &mut a0, &mut h0, mode);
        next_random_chord(&mut rng, &mut a1, &mut h1, mode);
        actions[0] = a0;
        actions[1] = a1;
        let (round_done, _) = sess.step_compact(&actions, &mut deaths).expect("warmup step");
        if round_done || sess.match_complete() {
            let _ = sess.reset_in_place(rng.next_u32() as u64);
        }
    }

    let batches = (total_steps / batch_size).max(1);
    let mut us_samples = Vec::with_capacity(batches);
    let t_all = Instant::now();
    for _ in 0..batches {
        let t0 = Instant::now();
        for _ in 0..batch_size {
            next_random_chord(&mut rng, &mut a0, &mut h0, mode);
            next_random_chord(&mut rng, &mut a1, &mut h1, mode);
            actions[0] = a0;
            actions[1] = a1;
            let (round_done, _) = sess.step_compact(&actions, &mut deaths).expect("timed step");
            if round_done || sess.match_complete() {
                let _ = sess.reset_in_place(rng.next_u32() as u64);
            }
        }
        let us = t0.elapsed().as_secs_f64() * 1_000_000.0 / batch_size as f64;
        us_samples.push(us);
    }
    let elapsed = t_all.elapsed().as_secs_f64();
    let sps = (batches * batch_size) as f64 / elapsed.max(1e-9);
    (compute_stats(&us_samples), sps)
}

/// Active-entity probe for Arrow modes (`0`, `2`, or `6` live arrows kept continuously in flight).
fn measure_arrows_active(
    arena: &DynamicArena,
    mode: ClassicMode,
    arrow_count: usize,
    warmup_steps: usize,
    total_steps: usize,
    batch_size: usize,
) -> (DistStats, f64) {
    let mut physics = arena.physics.clone();
    physics.ftu = Some(-1);
    let sp0 = arena.spawns.first().cloned().unwrap_or(bonk_core::spawns::NativeSpawn {
        x: 30.0,
        y: 20.0,
        xv: 0.0,
        yv: 0.0,
        priority: 0,
        ffa: true,
        red: true,
        blue: false,
        green: false,
        yellow: false,
    });
    let mut discs = vec![
        PhysicsDisc {
            id: 0,
            x: sp0.x - 2.0,
            y: sp0.y,
            xv: 0.0,
            yv: 0.0,
            angle: 0.0,
            angular_velocity: 0.0,
            radius: 1.0,
            energy: 1000.0,
            heavy: false,
            alive: true,
            lhid: -1,
            lht: 0,
            sx: sp0.x - 2.0,
            sy: sp0.y,
            sxv: 0.0,
            syv: 0.0,
            ni: false,
            ds: 0,
            da: 0.0,
            vt: 0,
            swing: None,
        },
        PhysicsDisc {
            id: 1,
            x: sp0.x + 2.0,
            y: sp0.y,
            xv: 0.0,
            yv: 0.0,
            angle: 0.0,
            angular_velocity: 0.0,
            radius: 1.0,
            energy: 1000.0,
            heavy: false,
            alive: true,
            lhid: -1,
            lht: 0,
            sx: sp0.x + 2.0,
            sy: sp0.y,
            sxv: 0.0,
            syv: 0.0,
            ni: false,
            ds: 0,
            da: 180.0,
            vt: 0,
            swing: None,
        },
    ];
    let make_arrows = |n: usize| -> Vec<Option<PhysicsProjectile>> {
        (0..n)
            .map(|i| {
                let ang = (i as f64) * std::f64::consts::TAU / n.max(1) as f64;
                Some(PhysicsProjectile {
                    x: sp0.x + ang.cos() * 4.0,
                    y: sp0.y - 3.0 + ang.sin() * 2.0,
                    xv: ang.cos() * 20.0,
                    yv: ang.sin() * 8.0 - 4.0,
                    a: ang,
                    av: 0.0,
                    fte: 150,
                    did: i % 2,
                    team: 1,
                })
            })
            .collect()
    };
    let mut projectiles = make_arrows(arrow_count);
    let mut cap_zones: Vec<CapZoneState> = Vec::new();
    let opts = ClassicWorldOptions {
        mode,
        respawn: true,
        quality: arena.settings.quality,
        ..Default::default()
    };
    let mut cw = ClassicWorld::new();
    let mut deaths = Vec::new();
    let teams = [1, 1];
    let balances = [0.0, 0.0];
    let actions = [0u8, 0u8];

    let refill = |projs: &mut Vec<Option<PhysicsProjectile>>| {
        if arrow_count == 0 {
            projs.clear();
            return;
        }
        let live = projs.iter().filter(|p| p.is_some()).count();
        if live < arrow_count {
            *projs = make_arrows(arrow_count);
        } else {
            for p in projs.iter_mut().flatten() {
                if p.fte < 10 {
                    p.fte = 150;
                }
            }
        }
    };

    for _ in 0..warmup_steps {
        refill(&mut projectiles);
        cw.step_in_place_raw(
            &mut physics,
            &mut discs,
            &actions,
            &mut projectiles,
            &mut cap_zones,
            &teams,
            &balances,
            &opts,
            &mut deaths,
            false,
        );
    }
    let batches = (total_steps / batch_size).max(1);
    let mut us_samples = Vec::with_capacity(batches);
    let t_all = Instant::now();
    for _ in 0..batches {
        let t0 = Instant::now();
        for _ in 0..batch_size {
            refill(&mut projectiles);
            cw.step_in_place_raw(
                &mut physics,
                &mut discs,
                &actions,
                &mut projectiles,
                &mut cap_zones,
                &teams,
                &balances,
                &opts,
                &mut deaths,
                false,
            );
        }
        us_samples.push(t0.elapsed().as_secs_f64() * 1_000_000.0 / batch_size as f64);
    }
    let sps = (batches * batch_size) as f64 / t_all.elapsed().as_secs_f64().max(1e-9);
    (compute_stats(&us_samples), sps)
}

fn measure_football_1t(warmup_steps: usize, total_steps: usize, batch_size: usize) -> (DistStats, f64) {
    let players = vec![
        Some(FootballPlayer { id: 0, team: 2 }),
        Some(FootballPlayer { id: 1, team: 3 }),
    ];
    let mut state = create_football_state(&players, 42).expect("football state");
    let mut fb = FootballPhysics::new();
    let mut rng = Rng::new(0xfeed_face);
    let (mut a0, mut h0, mut a1, mut h1) = (0u8, 0u8, 0u8, 0u8);
    let mut inp = [FootballInput::default(); 2];
    let mut step_fn = |st: &mut _, fb: &mut FootballPhysics, rng: &mut Rng| {
        next_random_chord(rng, &mut a0, &mut h0, ClassicMode::Classic);
        next_random_chord(rng, &mut a1, &mut h1, ClassicMode::Classic);
        inp[0] = FootballInput::from_bits(a0);
        inp[1] = FootballInput::from_bits(a1);
        let _ = fb.step_in_place(st, &inp);
    };
    for _ in 0..warmup_steps {
        step_fn(&mut state, &mut fb, &mut rng);
    }
    let batches = (total_steps / batch_size).max(1);
    let mut us_samples = Vec::with_capacity(batches);
    let t_all = Instant::now();
    for _ in 0..batches {
        let t0 = Instant::now();
        for _ in 0..batch_size {
            step_fn(&mut state, &mut fb, &mut rng);
        }
        us_samples.push(t0.elapsed().as_secs_f64() * 1_000_000.0 / batch_size as f64);
    }
    let sps = (batches * batch_size) as f64 / t_all.elapsed().as_secs_f64().max(1e-9);
    (compute_stats(&us_samples), sps)
}

/// Decodes Bonkverse base64 binary input stream (`u16 BE count` + `count * 7B (u16 pid, u32 tick, u8 bits)`).
fn decode_base64(input: &str) -> Option<Vec<u8>> {
    fn val(b: u8) -> Option<u8> {
        match b {
            b'A'..=b'Z' => Some(b - b'A'),
            b'a'..=b'z' => Some(b - b'a' + 26),
            b'0'..=b'9' => Some(b - b'0' + 52),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    }
    let bytes: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();
    if bytes.is_empty() {
        return Some(Vec::new());
    }
    let mut out = Vec::with_capacity(bytes.len() * 3 / 4);
    let mut i = 0;
    while i + 3 < bytes.len() {
        let a = val(bytes[i])?;
        let b = val(bytes[i + 1])?;
        let c = if bytes[i + 2] == b'=' { 0 } else { val(bytes[i + 2])? };
        let d = if bytes[i + 3] == b'=' { 0 } else { val(bytes[i + 3])? };
        out.push((a << 2) | (b >> 4));
        if bytes[i + 2] != b'=' {
            out.push((b << 4) | (c >> 2));
        }
        if bytes[i + 3] != b'=' {
            out.push((c << 6) | d);
        }
        i += 4;
    }
    Some(out)
}

struct ReplayEvent {
    pid: usize,
    tick: usize,
    bits: u8,
}

fn decode_replay_inputs(b64: &str) -> Option<Vec<ReplayEvent>> {
    let raw = decode_base64(b64)?;
    if raw.len() < 2 {
        return Some(Vec::new());
    }
    let count = u16::from_be_bytes([raw[0], raw[1]]) as usize;
    if raw.len() < 2 + count * 7 {
        return None;
    }
    let mut out = Vec::with_capacity(count);
    for i in 0..count {
        let o = 2 + i * 7;
        let pid = u16::from_be_bytes([raw[o], raw[o + 1]]) as usize;
        let tick = u32::from_be_bytes([raw[o + 2], raw[o + 3], raw[o + 4], raw[o + 5]]) as usize;
        let bits = raw[o + 6];
        out.push(ReplayEvent { pid, tick, bits });
    }
    Some(out)
}

fn parse_replay_disc(idx: usize, d: &Value, bal: f64) -> Option<PhysicsDisc> {
    if d.is_null() {
        return None;
    }
    let id = d.get("id").and_then(Value::as_u64).unwrap_or(idx as u64) as usize;
    let x = d.get("x").and_then(Value::as_f64)?;
    let y = d.get("y").and_then(Value::as_f64)?;
    let xv = d.get("xv").and_then(Value::as_f64).unwrap_or(0.0);
    let yv = d.get("yv").and_then(Value::as_f64).unwrap_or(0.0);
    let radius = 1.0 + (bal / 100.0).clamp(-0.95, 1.0);
    let swing = d.get("swing").and_then(|sw| {
        if sw.is_null() {
            return None;
        }
        let b = sw.get("b")?.as_u64()? as usize;
        let p = sw.get("p")?.as_array()?;
        if p.len() != 2 {
            return None;
        }
        let l = sw.get("l")?.as_f64()?;
        Some(bonk_core::classic_world::SwingState {
            b,
            p: [p[0].as_f64()?, p[1].as_f64()?],
            l,
        })
    });
    Some(PhysicsDisc {
        id,
        x,
        y,
        xv,
        yv,
        angle: d.get("a").and_then(Value::as_f64).unwrap_or(0.0),
        angular_velocity: d.get("av").and_then(Value::as_f64).unwrap_or(0.0),
        radius,
        energy: d.get("a1a").and_then(Value::as_f64).unwrap_or(1000.0),
        heavy: d.get("a1").and_then(Value::as_bool).unwrap_or(false),
        alive: true,
        lhid: d.get("lhid").and_then(Value::as_i64).unwrap_or(-1) as i32,
        lht: d.get("lht").and_then(Value::as_i64).unwrap_or(0) as i32,
        sx: d.get("sx").and_then(Value::as_f64).unwrap_or(x),
        sy: d.get("sy").and_then(Value::as_f64).unwrap_or(y),
        sxv: d.get("sxv").and_then(Value::as_f64).unwrap_or(xv),
        syv: d.get("syv").and_then(Value::as_f64).unwrap_or(yv),
        ni: d.get("ni").and_then(Value::as_bool).unwrap_or(false),
        ds: d.get("ds").and_then(Value::as_i64).unwrap_or(0) as i32,
        da: d.get("da").and_then(Value::as_f64).unwrap_or(270.0),
        vt: d.get("vt").and_then(Value::as_i64).unwrap_or(0) as i32,
        swing,
    })
}

fn parse_replay_projectiles(st: &Value) -> Vec<Option<PhysicsProjectile>> {
    let Some(arr) = st.get("projectiles").and_then(Value::as_array) else {
        return Vec::new();
    };
    arr.iter()
        .map(|p| {
            if p.is_null() {
                return None;
            }
            Some(PhysicsProjectile {
                x: p.get("x")?.as_f64()?,
                y: p.get("y")?.as_f64()?,
                xv: p.get("xv")?.as_f64()?,
                yv: p.get("yv")?.as_f64()?,
                a: p.get("a").and_then(Value::as_f64).unwrap_or(0.0),
                av: p.get("av").and_then(Value::as_f64).unwrap_or(0.0),
                fte: p.get("fte").and_then(Value::as_i64).unwrap_or(150) as i32,
                did: p.get("did").and_then(Value::as_u64).unwrap_or(0) as usize,
                team: p.get("team").and_then(Value::as_i64).unwrap_or(1) as i32,
            })
        })
        .collect()
}

fn parse_replay_cap_zones(st: &Value) -> Vec<CapZoneState> {
    let Some(arr) = st.get("capZones").and_then(Value::as_array) else {
        return Vec::new();
    };
    arr.iter()
        .filter_map(|z| {
            if z.is_null() {
                return None;
            }
            Some(CapZoneState {
                ty: z.get("ty")?.as_i64()? as i32,
                p: z.get("p").and_then(Value::as_f64).unwrap_or(0.0),
                l: z.get("l").and_then(Value::as_f64).unwrap_or(0.0),
                i: z.get("i")?.as_u64()? as usize,
                o: z.get("o").and_then(Value::as_i64).unwrap_or(-1) as i32,
                ot: z.get("ot").and_then(Value::as_i64).unwrap_or(-1) as i32,
                f: z.get("f").and_then(Value::as_i64).unwrap_or(-1) as i32,
            })
        })
        .collect()
}

struct ReplayModeSummary {
    mode: String,
    replays: usize,
    total_ticks: u64,
    sps_stats: DistStats,
    nan_count: u64,
    hash: u64,
}

fn run_tier2_replays(replays_dir: &Path, per_mode: usize) -> Vec<ReplayModeSummary> {
    let mut by_mode: HashMap<String, Vec<(usize, PathBuf)>> = HashMap::new();
    if let Ok(rd) = fs::read_dir(replays_dir) {
        for ent in rd.flatten() {
            let path = ent.path();
            if path.extension().and_then(|s| s.to_str()) != Some("json") {
                continue;
            }
            let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else { continue };
            let Some(mode) = stem.split('_').next() else { continue };
            if !matches!(mode, "b" | "bs" | "sp" | "ar" | "ard" | "v" | "f") {
                continue;
            }
            // Lightweight complexity score = file size (correlates strongly with fx/joints/ticks).
            let sz = ent.metadata().map(|m| m.len() as usize).unwrap_or(0);
            by_mode.entry(mode.to_string()).or_default().push((sz, path));
        }
    }

    let mut summaries = Vec::new();
    for mode in ["b", "bs", "sp", "ar", "ard", "v", "f"] {
        let Some(mut files) = by_mode.remove(mode) else { continue };
        files.sort_by_key(|(sz, p)| (*sz, p.clone()));
        // Spread pick across light -> median -> heavy replays in this mode.
        let mut chosen = Vec::new();
        if files.len() <= per_mode {
            chosen.extend(files.into_iter().map(|(_, p)| p));
        } else if per_mode == 1 {
            chosen.push(files[files.len() / 2].1.clone());
        } else {
            for i in 0..per_mode {
                let idx = (i * (files.len() - 1)) / (per_mode - 1);
                chosen.push(files[idx].1.clone());
            }
        }

        let mut sps_samples = Vec::new();
        let mut total_ticks = 0u64;
        let mut nan_count = 0u64;
        let mut mode_hash = FNV_OFFSET;
        let mut played = 0usize;

        for path in &chosen {
            let Ok(text) = fs::read_to_string(path) else { continue };
            let Ok(root) = serde_json::from_str::<Value>(&text) else { continue };
            let Some(r) = root.get("decoded") else { continue };
            let Some(st) = r.get("startingState") else { continue };
            let gs = r.get("gameSettings").unwrap_or(&Value::Null);
            let Some(players_arr) = st
                .get("players")
                .or_else(|| r.get("players"))
                .and_then(Value::as_array)
            else {
                continue;
            };
            let mut raw_players: Vec<(usize, i32)> = Vec::new();
            for (idx, p) in players_arr.iter().enumerate() {
                if p.is_null() {
                    continue;
                }
                let id = p.get("id").and_then(Value::as_u64).unwrap_or(idx as u64) as usize;
                let t = p
                    .get("team")
                    .or_else(|| p.get("t"))
                    .and_then(Value::as_i64)
                    .unwrap_or(1) as i32;
                raw_players.push((id, t));
            }
            if raw_players.is_empty() {
                continue;
            }
            let es = r.get("es").and_then(Value::as_u64).unwrap_or(0) as usize;
            if es == 0 {
                continue;
            }
            let inputs_b64 = r.get("inputs").and_then(Value::as_str).unwrap_or("");
            let Some(events) = decode_replay_inputs(inputs_b64) else { continue };
            let mut by_tick: HashMap<usize, Vec<(usize, u8)>> = HashMap::new();
            for ev in events {
                by_tick.entry(ev.tick).or_default().push((ev.pid, ev.bits));
            }
            let admin_inputs = r.get("adminInputs").and_then(Value::as_array);
            let max_pid = raw_players.iter().map(|(id, _)| *id).max().unwrap_or(0);
            let mut teams = vec![1i32; max_pid + 1];
            let mut balances = vec![0.0f64; max_pid + 1];
            let bal_arr = gs.get("bal").and_then(Value::as_array);
            for &(id, t) in &raw_players {
                teams[id] = t;
                if let Some(arr) = bal_arr {
                    if let Some(b) = arr.get(id).and_then(Value::as_f64) {
                        balances[id] = b;
                    }
                }
            }
            let mut cur_bits = vec![0u8; max_pid + 1];
            let max_bits = if matches!(mode, "ar" | "ard" | "sp") { 63 } else { 31 };

            if mode == "f" {
                let fb_players: Vec<Option<FootballPlayer>> = raw_players
                    .iter()
                    .map(|&(id, t)| {
                        Some(FootballPlayer {
                            id: id as u32,
                            team: if t == 3 { 3 } else { 2 },
                        })
                    })
                    .collect();
                let Ok(mut fb_state) = create_football_state(&fb_players, 0) else { continue };
                let mut fb = FootballPhysics::new();
                let mut fb_inps = vec![FootballInput::default(); fb_players.len()];
                let t0 = Instant::now();
                let mut ticks = 0u64;
                for tick in 0..es {
                    if let Some(arr) = admin_inputs {
                        if let Some(ev) = arr.get(tick) {
                            if ev.get("pc").and_then(Value::as_i64) == Some(2) {
                                break;
                            }
                        }
                    }
                    if let Some(evs) = by_tick.get(&tick) {
                        for &(pid, b) in evs {
                            if pid < cur_bits.len() {
                                cur_bits[pid] = b & max_bits;
                            }
                        }
                    }
                    for (si, &(pid, _)) in raw_players.iter().enumerate() {
                        fb_inps[si] = FootballInput::from_bits(cur_bits[pid]);
                    }
                    if fb.step_in_place(&mut fb_state, &fb_inps).is_err() {
                        break;
                    }
                    ticks += 1;
                }
                if ticks > 0 {
                    fnv_update_f64(&mut mode_hash, fb_state.ball.x);
                    fnv_update_f64(&mut mode_hash, fb_state.ball.y);
                    sps_samples.push(ticks as f64 / t0.elapsed().as_secs_f64().max(1e-9));
                    total_ticks += ticks;
                    played += 1;
                }
                continue;
            }

            let Some(cm) = ClassicMode::from_code(mode) else { continue };
            let Some(phys_val) = st.get("physics") else { continue };
            let Ok(mut physics) = arena_json::parse_physics(phys_val) else { continue };
            physics.ftu = Some(st.get("ftu").and_then(Value::as_i64).unwrap_or(-1) as i32);
            let mut discs: Vec<PhysicsDisc> = st
                .get("discs")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .enumerate()
                        .filter_map(|(i, d)| {
                            let id = d.get("id").and_then(Value::as_u64).unwrap_or(i as u64) as usize;
                            let bal = balances.get(id).copied().unwrap_or(0.0);
                            parse_replay_disc(i, d, bal)
                        })
                        .collect()
                })
                .unwrap_or_default();
            if discs.is_empty() {
                continue;
            }
            let mut projectiles = parse_replay_projectiles(st);
            let mut cap_zones = parse_replay_cap_zones(st);
            let ms = gs.get("map").and_then(|m| m.get("s"));
            let opts = ClassicWorldOptions {
                mode: cm,
                fly: ms.and_then(|s| s.get("fl")).and_then(Value::as_bool).unwrap_or(false),
                no_collision: ms.and_then(|s| s.get("nc")).and_then(Value::as_bool).unwrap_or(false),
                team_collision: gs.get("tea").and_then(Value::as_bool).unwrap_or(false),
                respawn: ms.and_then(|s| s.get("re")).and_then(Value::as_bool).unwrap_or(false),
                radial_bounds: true,
                rl_fast_cull: false,
                quality: if ms.and_then(|s| s.get("pq")).and_then(Value::as_i64) == Some(2) {
                    2
                } else {
                    1
                },
                delta_ms: 30.0,
                step_scale: 1,
                teams: HashMap::new(),
                balances: HashMap::new(),
            };
            let mut cw = ClassicWorld::new();
            let mut deaths = Vec::new();
            let mut act_slice = vec![0u8; max_pid + 1];
            let t0 = Instant::now();
            let mut ticks = 0u64;
            for tick in 0..es {
                if let Some(arr) = admin_inputs {
                    if let Some(ev) = arr.get(tick) {
                        if ev.get("pc").and_then(Value::as_i64) == Some(2) {
                            break;
                        }
                        if ev.get("playersLeft").and_then(Value::as_array).is_some_and(|a| !a.is_empty())
                            || ev.get("playersJoined").and_then(Value::as_array).is_some_and(|a| !a.is_empty())
                        {
                            // Keep replay timing clean on stable lobbies; full lobby transitions
                            // are verified by scripts/rust/verify-replays.ts.
                            break;
                        }
                    }
                }
                if let Some(evs) = by_tick.get(&tick) {
                    for &(pid, b) in evs {
                        if pid < cur_bits.len() {
                            cur_bits[pid] = b & max_bits;
                        }
                    }
                }
                for d in &discs {
                    if d.id < act_slice.len() {
                        act_slice[d.id] = cur_bits[d.id];
                    }
                }
                cw.step_in_place_raw(
                    &mut physics,
                    &mut discs,
                    &act_slice,
                    &mut projectiles,
                    &mut cap_zones,
                    &teams,
                    &balances,
                    &opts,
                    &mut deaths,
                    false,
                );
                for d in &discs {
                    if !d.x.is_finite() || !d.y.is_finite() || !d.xv.is_finite() || !d.yv.is_finite() {
                        nan_count += 1;
                    }
                }
                ticks += 1;
                if discs.is_empty() {
                    break;
                }
            }
            if ticks > 0 {
                for d in &discs {
                    fnv_update_f64(&mut mode_hash, d.x);
                    fnv_update_f64(&mut mode_hash, d.y);
                    fnv_update_f64(&mut mode_hash, d.xv);
                    fnv_update_f64(&mut mode_hash, d.yv);
                }
                sps_samples.push(ticks as f64 / t0.elapsed().as_secs_f64().max(1e-9));
                total_ticks += ticks;
                played += 1;
            }
        }
        summaries.push(ReplayModeSummary {
            mode: mode.to_string(),
            replays: played,
            total_ticks,
            sps_stats: compute_stats(&sps_samples),
            nan_count,
            hash: mode_hash,
        });
    }
    summaries
}

/// Runs a parallel VecEnv step over `sessions` using a persistent thread-local `ClassicWorld`
/// per worker thread, `OBS_DIM`-float observation packing, reward calculation, and `reset_in_place`.
fn step_vecenv_parallel(
    sessions: &mut [NativeSession],
    obs_buf: &mut [f32],
    reward_buf: &mut [f32],
    done_buf: &mut [u8],
    threads: usize,
    ticks: usize,
    mode: ClassicMode,
    seed: u32,
) -> (DistStats, f64, usize, usize) {
    let n = sessions.len();
    let max_p = 2usize;
    let act_stride = max_p;
    let mut actions_all = vec![0u8; n * act_stride];
    let mut holds_all = vec![0u8; n * act_stride];
    let mut rngs: Vec<Rng> = (0..n).map(|i| Rng::new(seed.wrapping_add(i as u32 * 2654435761))).collect();
    let mut resets = 0usize;

    // Note: keep a strictly safe single-thread fast path and a chunked multi-thread path
    // using `std::thread::scope` + disjoint slice chunks (zero `unsafe`).
    let mut tick_ms = Vec::with_capacity(ticks);
    let t_all = Instant::now();

    if threads <= 1 {
        let mut cw = ClassicWorld::new();
        let mut deaths = Vec::with_capacity(4);
        for _ in 0..ticks {
            let t0 = Instant::now();
            for i in 0..n {
                for p in 0..max_p {
                    let ai = i * act_stride + p;
                    next_random_chord(&mut rngs[i], &mut actions_all[ai], &mut holds_all[ai], mode);
                }
                let (round_done, _) = sessions[i]
                    .step_compact_with_world(&actions_all[i * act_stride..(i + 1) * act_stride], &mut deaths, &mut cw)
                    .expect("vecenv step");
                let base = i * max_p * OBS_DIM;
                let mut rew = 0.0f32;
                let discs = sessions[i].discs_slice();
                for p in 0..max_p {
                    let d_off = base + p * OBS_DIM;
                    if let Some(d) = discs.get(p) {
                        obs_buf[d_off] = d.x as f32;
                        obs_buf[d_off + 1] = d.y as f32;
                        obs_buf[d_off + 2] = d.xv as f32;
                        obs_buf[d_off + 3] = d.yv as f32;
                        obs_buf[d_off + 4] = d.angle as f32;
                        obs_buf[d_off + 5] = d.angular_velocity as f32;
                        obs_buf[d_off + 6] = d.radius as f32;
                        obs_buf[d_off + 7] = d.energy as f32;
                        obs_buf[d_off + 8] = if d.heavy { 1.0 } else { 0.0 };
                        obs_buf[d_off + 9] = if d.alive { 1.0 } else { 0.0 };
                        rew += if d.alive { 0.01 } else { -1.0 };
                    }
                }
                reward_buf[i] = rew;
                let done = round_done || sessions[i].match_complete();
                done_buf[i] = if done { 1 } else { 0 };
                if done {
                    let _ = sessions[i].reset_in_place(rngs[i].next_u32() as u64);
                    resets += 1;
                }
            }
            tick_ms.push(t0.elapsed().as_secs_f64() * 1000.0);
        }
    } else {
        // Static balanced chunks across `threads` inside `std::thread::scope` with persistent
        // worker-local `ClassicWorld` (zero allocations per tick, zero `unsafe`).
        let per_worker = (n + threads - 1) / threads;
        let mut w_sess: Vec<&mut [NativeSession]> = sessions.chunks_mut(per_worker).collect();
        let mut w_obs: Vec<&mut [f32]> = obs_buf.chunks_mut(per_worker * max_p * OBS_DIM).collect();
        let mut w_rew: Vec<&mut [f32]> = reward_buf.chunks_mut(per_worker).collect();
        let mut w_done: Vec<&mut [u8]> = done_buf.chunks_mut(per_worker).collect();
        let mut w_act: Vec<&mut [u8]> = actions_all.chunks_mut(per_worker * act_stride).collect();
        let mut w_hold: Vec<&mut [u8]> = holds_all.chunks_mut(per_worker * act_stride).collect();
        let mut w_rng: Vec<&mut [Rng]> = rngs.chunks_mut(per_worker).collect();
        let active_t = w_sess.len();
        let start_bar = Arc::new(Barrier::new(active_t + 1));
        let end_bar = Arc::new(Barrier::new(active_t + 1));
        let total_resets = AtomicUsize::new(0);

        thread::scope(|s| {
            let mut handles = Vec::with_capacity(active_t);
            for (ss, ob, rw, dn, ac, hd, rn) in (0..active_t).map(|_| {
                (
                    w_sess.remove(0),
                    w_obs.remove(0),
                    w_rew.remove(0),
                    w_done.remove(0),
                    w_act.remove(0),
                    w_hold.remove(0),
                    w_rng.remove(0),
                )
            }) {
                let sb = Arc::clone(&start_bar);
                let eb = Arc::clone(&end_bar);
                let rc = &total_resets;
                handles.push(s.spawn(move || {
                    let mut cw = ClassicWorld::new();
                    let mut deaths = Vec::with_capacity(4);
                    let mut local_resets = 0usize;
                    for _ in 0..ticks {
                        sb.wait();
                        for i in 0..ss.len() {
                            for p in 0..max_p {
                                let ai = i * act_stride + p;
                                next_random_chord(&mut rn[i], &mut ac[ai], &mut hd[ai], mode);
                            }
                            let (round_done, _) = ss[i]
                                .step_compact_with_world(&ac[i * act_stride..(i + 1) * act_stride], &mut deaths, &mut cw)
                                .expect("vecenv step");
                            let base = i * max_p * OBS_DIM;
                            let mut rew = 0.0f32;
                            let discs = ss[i].discs_slice();
                            for p in 0..max_p {
                                let d_off = base + p * OBS_DIM;
                                if let Some(d) = discs.get(p) {
                                    ob[d_off] = d.x as f32;
                                    ob[d_off + 1] = d.y as f32;
                                    ob[d_off + 2] = d.xv as f32;
                                    ob[d_off + 3] = d.yv as f32;
                                    ob[d_off + 4] = d.angle as f32;
                                    ob[d_off + 5] = d.angular_velocity as f32;
                                    ob[d_off + 6] = d.radius as f32;
                                    ob[d_off + 7] = d.energy as f32;
                                    ob[d_off + 8] = if d.heavy { 1.0 } else { 0.0 };
                                    ob[d_off + 9] = if d.alive { 1.0 } else { 0.0 };
                                    rew += if d.alive { 0.01 } else { -1.0 };
                                }
                            }
                            rw[i] = rew;
                            let done = round_done || ss[i].match_complete();
                            dn[i] = if done { 1 } else { 0 };
                            if done {
                                let _ = ss[i].reset_in_place(rn[i].next_u32() as u64);
                                local_resets += 1;
                            }
                        }
                        eb.wait();
                    }
                    rc.fetch_add(local_resets, Ordering::Relaxed);
                }));
            }
            for _ in 0..ticks {
                let t0 = Instant::now();
                start_bar.wait();
                end_bar.wait();
                tick_ms.push(t0.elapsed().as_secs_f64() * 1000.0);
            }
            for h in handles {
                h.join().expect("worker join");
            }
        });
        resets = total_resets.load(Ordering::Relaxed);
    }

    let elapsed = t_all.elapsed().as_secs_f64().max(1e-9);
    let sps = (n * ticks) as f64 / elapsed;
    let dropped_ticks = tick_ms.iter().filter(|&&ms| ms > BUDGET_30HZ_MS).count();
    (compute_stats(&tick_ms), sps, resets, dropped_ticks)
}

fn build_pooled_sessions(pool: &[Arc<DynamicArena>], count: usize, mode: ClassicMode, rl_fast_cull: bool, seed: u64) -> Vec<NativeSession> {
    let players = default_players();
    let compiled: Vec<Arc<bonk_core::classic_world::CompiledMap>> = pool
        .iter()
        .map(|a| ClassicWorld::compile_map(&a.physics))
        .collect();
    let mut out = Vec::with_capacity(count);
    for i in 0..count {
        let idx = i % pool.len();
        let arena = Arc::clone(&pool[idx]);
        let opts = SessionOptions {
            arena: SessionArena::Dynamic(DynamicArena {
                ppm: arena.ppm,
                settings: arena.settings,
                spawns: Vec::new(),
                physics: bonk_core::map_state::NativeMapPhysics {
                    ftu: None,
                    ppm: arena.ppm,
                    shapes: Vec::new(),
                    fixtures: Vec::new(),
                    bodies: Vec::new(),
                    joints: Vec::new(),
                    bro: Vec::new(),
                    ss: Vec::new(),
                },
                cap_zones: Vec::new(),
            }),
            players: players.clone(),
            seed: seed + i as u64,
            mode,
            teams_enabled: false,
            rounds_to_win: 999,
            countdown_ticks: 5,
            rl_fast_cull,
        };
        out.push(
            NativeSession::new_pooled_arc(opts, arena, Some(Arc::clone(&compiled[idx])))
                .expect("pooled session init"),
        );
    }
    out
}

fn estimate_ram_per_env(pool: &[Arc<DynamicArena>]) -> f64 {
    let body_sz = std::mem::size_of::<BodyRuntimeState>();
    let disc_sz = std::mem::size_of::<PhysicsDisc>();
    let avg_bodies = pool
        .iter()
        .map(|a| a.physics.bodies.len())
        .sum::<usize>() as f64
        / pool.len().max(1) as f64;
    let avg_runtime = (avg_bodies * body_sz as f64) + (2.0 * disc_sz as f64) + (2 * OBS_DIM * 4) as f64 + 128.0;
    avg_runtime
}

pub fn run_real_suite(cfg: &SuiteConfig, fallback_arenas: &[(&str, &str, &str)]) {
    let wall_t0 = Instant::now();
    let logical = thread::available_parallelism().map(|n| n.get()).unwrap_or(1);
    let cpu = detect_cpu_model();
    let rustc = detect_rustc_version();
    let sha = detect_git_sha();
    let build_profile = if cfg!(debug_assertions) { "debug" } else { "release" };

    println!();
    println!("==========================================================================================");
    println!(" BONK-CORE · REALISTIC 4-TIER BENCHMARK SUITE (--suite=real)");
    println!(" CPU: {cpu} ({logical} logical threads)");
    println!(" Host: {}-{} · {rustc} · {build_profile} · git {sha}", env::consts::OS, env::consts::ARCH);
    println!(" Noise control: warmup={} steps · passes={} · interleaved A/B={}", cfg.warmup_steps, cfg.passes, cfg.ab_interleaved);
    println!("==========================================================================================");

    // Auto-discover default directories when flags are omitted.
    let resolved_maps_dir: Option<PathBuf> = cfg.maps_dir.clone().or_else(|| {
        let def = PathBuf::from(".cache/bench_corpus");
        if def.join("manifest.json").is_file() {
            Some(def)
        } else {
            None
        }
    });
    let resolved_replays_dir: Option<PathBuf> = cfg.replays_dir.clone().or_else(|| {
        let def = PathBuf::from(".cache/replays");
        if def.is_dir() {
            Some(def)
        } else {
            None
        }
    });

    // ---------- TIER 1: Stratified Real-Map Corpus ----------
    let corpus = load_corpus_maps(resolved_maps_dir.as_deref(), fallback_arenas);
    let (mut n_light, mut n_typ, mut n_heavy) = (0usize, 0usize, 0usize);
    for m in &corpus {
        match m.bucket.as_str() {
            "light" => n_light += 1,
            "heavy" => n_heavy += 1,
            _ => n_typ += 1,
        }
    }
    println!();
    println!("[TIER 1] Stratified Real-Map Corpus (maps={}, light={}, typical={}, heavy={})", corpus.len(), n_light, n_typ, n_heavy);
    println!("  {:<6} {:>12} {:>12} {:>12} {:>11} {:>10}", "MODE", "FAST SPS", "P50 SPS", "P95 us/st", "IQR us/st", "MAPS");

    let mut tier1_json = Vec::new();
    for (mode, tag) in [
        (ClassicMode::Classic, "b"),
        (ClassicMode::Simple, "bs"),
        (ClassicMode::Grapple, "sp"),
        (ClassicMode::Arrow, "ar"),
        (ClassicMode::ArrowDeath, "ard"),
        (ClassicMode::Vtol, "v"),
    ] {
        let mut sps_list = Vec::with_capacity(corpus.len());
        let mut us_list = Vec::with_capacity(corpus.len());
        let mut iqr_list = Vec::with_capacity(corpus.len());
        for (mi, cm) in corpus.iter().enumerate() {
            let (us_st, sps) = measure_session_1t(
                &cm.arena,
                mode,
                cfg.warmup_steps.min(200),
                2_400,
                120,
                cfg.rl_fast_cull,
                1000 + mi as u32 * 31,
            );
            sps_list.push(sps);
            us_list.push(us_st.median);
            iqr_list.push(us_st.iqr);
        }
        let sps_d = compute_stats(&sps_list);
        let us_d = compute_stats(&us_list);
        let iqr_d = compute_stats(&iqr_list);
        println!(
            "  {:<6} {:>12} {:>12} {:>12.2} {:>11.2} {:>10}",
            tag,
            fmt_num(sps_d.max as u64),
            fmt_num(sps_d.median as u64),
            us_d.p95,
            iqr_d.median,
            corpus.len()
        );
        tier1_json.push(format!(
            "    {{ \"mode\": \"{tag}\", \"maps\": {}, \"fast_sps\": {:.2}, \"p50_sps\": {:.2}, \"p95_us\": {:.3}, \"iqr_us\": {:.3} }}",
            corpus.len(), sps_d.max, sps_d.median, us_d.p95, iqr_d.median
        ));
    }
    let (fb_us, fb_sps) = measure_football_1t(cfg.warmup_steps.min(200), 6_000, 200);
    println!(
        "  {:<6} {:>12} {:>12} {:>12.2} {:>11.2} {:>10}",
        "f",
        fmt_num(fb_sps as u64),
        fmt_num(fb_sps as u64),
        fb_us.p95,
        fb_us.iqr,
        1
    );

    // Active-entity arrow count scaling probe on a representative light map.
    if let Some(light_map) = corpus.iter().find(|m| m.bucket == "light").or_else(|| corpus.first()) {
        println!();
        println!("  Active-entity arrow probe on `{}` ({} fx, {} joints):", light_map.name, light_map.active_fx, light_map.joints);
        for (mode, tag) in [(ClassicMode::Arrow, "ar"), (ClassicMode::ArrowDeath, "ard")] {
            for &n_arrows in &[0usize, 2, 6] {
                let (us_st, sps) = measure_arrows_active(&light_map.arena, mode, n_arrows, 100, 2_400, 120);
                println!(
                    "    {:<4} arrows={:<2}  p50={:>10} SPS  p50={:>6.2} us  p95={:>6.2} us  p99={:>6.2} us  iqr={:>5.2} us",
                    tag, n_arrows, fmt_num(sps as u64), us_st.median, us_st.p95, us_st.p99, us_st.iqr
                );
            }
        }
    }

    // ---------- TIER 2: Real-Replay Workload ----------
    println!();
    let mut tier2_json = Vec::new();
    if let Some(ref rdir) = resolved_replays_dir {
        let summaries = run_tier2_replays(rdir, cfg.replays_per_mode);
        println!("[TIER 2] Real-Replay Workload (dir={}, per-mode<={})", rdir.display(), cfg.replays_per_mode);
        println!("  {:<6} {:>8} {:>10} {:>12} {:>12} {:>8} {:>18}", "MODE", "REPLAYS", "TICKS", "P50 SPS", "MIN SPS", "NAN/INF", "FNV-1a HASH");
        for s in &summaries {
            println!(
                "  {:<6} {:>8} {:>10} {:>12} {:>12} {:>8}  {:016x}",
                s.mode,
                s.replays,
                fmt_num(s.total_ticks),
                fmt_num(s.sps_stats.median as u64),
                fmt_num(s.sps_stats.min as u64),
                s.nan_count,
                s.hash
            );
            tier2_json.push(format!(
                "    {{ \"mode\": \"{}\", \"replays\": {}, \"ticks\": {}, \"p50_sps\": {:.2}, \"p95_sps\": {:.2}, \"min_sps\": {:.2}, \"nan_or_inf\": {}, \"hash\": \"{:016x}\" }}",
                s.mode, s.replays, s.total_ticks, s.sps_stats.median, s.sps_stats.p95, s.sps_stats.min, s.nan_count, s.hash
            ));
        }
    } else {
        println!("[TIER 2] Real-Replay Workload: skipped (pass --replays-dir=<path> to enable)");
    }

    // ---------- TIER 3: End-to-End RL VecEnv (Pooled Mixed Maps + Interleaved A/B) ----------
    let pool: Vec<Arc<DynamicArena>> = corpus.iter().map(|m| Arc::clone(&m.arena)).collect();
    let ram_per_env = estimate_ram_per_env(&pool);
    println!();
    println!(
        "[TIER 3] End-to-End RL VecEnv ({} envs across {} mixed maps, obs={}f32, est RAM/env={:.2} KB)",
        cfg.vecenv_envs,
        pool.len(),
        OBS_DIM,
        ram_per_env / 1024.0
    );
    println!("  {:<8} {:<10} {:>12} {:>11} {:>10} {:>10} {:>8}", "THREADS", "CULL", "MEDIAN SPS", "s / 1M tr", "p50 ms", "p99 ms", "RESETS");

    let mut tier3_json = Vec::new();
    let max_t = *cfg.thread_tiers.last().unwrap_or(&1);
    for &t in &cfg.thread_tiers {
        let mut sps_exact = Vec::new();
        let mut sps_fast = Vec::new();
        let mut last_exact = (DistStats { median: 0.0, p95: 0.0, p99: 0.0, iqr: 0.0, min: 0.0, max: 0.0 }, 0usize);
        let mut last_fast = last_exact;

        let mode_order: &[bool] = if cfg.ab_interleaved {
            &[false, true]
        } else if cfg.rl_fast_cull {
            &[true]
        } else {
            &[false]
        };
        for pass in 0..cfg.passes {
            for &fast in mode_order {
                let mut sessions = build_pooled_sessions(&pool, cfg.vecenv_envs, ClassicMode::Classic, fast, 9000 + pass as u64);
                let mut obs = vec![0.0f32; cfg.vecenv_envs * 2 * OBS_DIM];
                let mut rew = vec![0.0f32; cfg.vecenv_envs];
                let mut done = vec![0u8; cfg.vecenv_envs];
                // Explicit warm-up
                let _ = step_vecenv_parallel(&mut sessions, &mut obs, &mut rew, &mut done, t, 5, ClassicMode::Classic, 100);
                let (st, sps, resets, _dropped) = step_vecenv_parallel(
                    &mut sessions,
                    &mut obs,
                    &mut rew,
                    &mut done,
                    t,
                    cfg.vecenv_ticks,
                    ClassicMode::Classic,
                    500 + pass as u32,
                );
                if fast {
                    sps_fast.push(sps);
                    last_fast = (st, resets);
                } else {
                    sps_exact.push(sps);
                    last_exact = (st, resets);
                }
            }
        }
        if !sps_exact.is_empty() {
            let d = compute_stats(&sps_exact);
            let s_per_m = 1_000_000.0 / d.median.max(1.0);
            println!(
                "  {:<8} {:<10} {:>12} {:>11.2} {:>10.2} {:>10.2} {:>8}",
                format!("{t}T"),
                "exact",
                fmt_num(d.median as u64),
                s_per_m,
                last_exact.0.median,
                last_exact.0.p99,
                last_exact.1
            );
            tier3_json.push(format!(
                "    {{ \"threads\": {t}, \"rl_fast_cull\": false, \"median_sps\": {:.2}, \"secs_per_1m\": {:.3}, \"p50_ms\": {:.3}, \"p99_ms\": {:.3}, \"iqr_sps\": {:.2}, \"resets\": {} }}",
                d.median, s_per_m, last_exact.0.median, last_exact.0.p99, d.iqr, last_exact.1
            ));
        }
        if !sps_fast.is_empty() {
            let d = compute_stats(&sps_fast);
            let s_per_m = 1_000_000.0 / d.median.max(1.0);
            let speedup = if !sps_exact.is_empty() {
                d.median / compute_stats(&sps_exact).median.max(1.0)
            } else {
                1.0
            };
            println!(
                "  {:<8} {:<10} {:>12} {:>11.2} {:>10.2} {:>10.2} {:>8}  ({:.2}x)",
                format!("{t}T"),
                "fast_cull",
                fmt_num(d.median as u64),
                s_per_m,
                last_fast.0.median,
                last_fast.0.p99,
                last_fast.1,
                speedup
            );
            tier3_json.push(format!(
                "    {{ \"threads\": {t}, \"rl_fast_cull\": true, \"median_sps\": {:.2}, \"secs_per_1m\": {:.3}, \"p50_ms\": {:.3}, \"p99_ms\": {:.3}, \"iqr_sps\": {:.2}, \"resets\": {} }}",
                d.median, s_per_m, last_fast.0.median, last_fast.0.p99, d.iqr, last_fast.1
            ));
        }
    }

    // ---------- TIER 4: Staggered 30 Hz Server Capacity (Binary Search @ p99 < 33.33ms) ----------
    println!();
    println!(
        "[TIER 4] Staggered 30 Hz Server Capacity ({max_t}T, budget={BUDGET_30HZ_MS:.2} ms, random 0-500t phase offset)"
    );
    let mut best_envs = 0usize;
    let mut best_stats = DistStats { median: 0.0, p95: 0.0, p99: 0.0, iqr: 0.0, min: 0.0, max: 0.0 };
    let mut best_dropped = 0.0f64;

    let probe_capacity = |n_envs: usize| -> (DistStats, f64, f64) {
        let mut sessions = build_pooled_sessions(&pool, n_envs, ClassicMode::Classic, cfg.rl_fast_cull, 7777);
        // Stagger every env by deterministic random offset 0..=500 ticks.
        let mut cw = ClassicWorld::new();
        let mut deaths = Vec::with_capacity(4);
        let mut rng = Rng::new(0x1234_5678);
        let mut actions = [0u8, 0u8];
        for s in &mut sessions {
            let offset = (rng.next_u32() % 501) as usize;
            let mut h0 = 0u8;
            let mut h1 = 0u8;
            for _ in 0..offset {
                next_random_chord(&mut rng, &mut actions[0], &mut h0, ClassicMode::Classic);
                next_random_chord(&mut rng, &mut actions[1], &mut h1, ClassicMode::Classic);
                let (round_done, _) = s.step_compact_with_world(&actions, &mut deaths, &mut cw).expect("stagger step");
                if round_done || s.match_complete() {
                    let _ = s.reset_in_place(rng.next_u32() as u64);
                }
            }
        }
        let mut obs = vec![0.0f32; n_envs * 2 * OBS_DIM];
        let mut rew = vec![0.0f32; n_envs];
        let mut done = vec![0u8; n_envs];
        let (st, sps, _, dropped_ticks) = step_vecenv_parallel(
            &mut sessions,
            &mut obs,
            &mut rew,
            &mut done,
            max_t,
            cfg.server_ticks,
            ClassicMode::Classic,
            4242,
        );
        let dropped_per_1k = (dropped_ticks as f64 / cfg.server_ticks.max(1) as f64) * 1000.0;
        (st, sps, dropped_per_1k)
    };

    let (mut lo, mut hi) = (0usize, 1024usize);
    let mut cap_json = Vec::new();
    // Exponential search for upper bound.
    loop {
        let (st, sps, dropped) = probe_capacity(hi);
        println!(
            "  probe {:>6} games @ {max_t}T: p50={:>6.2} ms  p95={:>6.2} ms  p99={:>6.2} ms  max={:>6.2} ms  ({} SPS)",
            fmt_num(hi as u64),
            st.median,
            st.p95,
            st.p99,
            st.max,
            fmt_num(sps as u64)
        );
        cap_json.push(format!(
            "    {{ \"envs\": {hi}, \"p50_ms\": {:.3}, \"p95_ms\": {:.3}, \"p99_ms\": {:.3}, \"max_ms\": {:.3}, \"sps\": {:.2} }}",
            st.median, st.p95, st.p99, st.max, sps
        ));
        if st.p99 < BUDGET_30HZ_MS {
            best_envs = hi;
            best_stats = st;
            best_dropped = dropped;
            lo = hi;
            if hi >= 32_768 {
                break;
            }
            hi *= 2;
        } else {
            break;
        }
    }
    // Binary search between lo and hi.
    if hi > lo + 256 {
        let (mut b_lo, mut b_hi) = (lo, hi);
        for _ in 0..4 {
            let mid = ((b_lo + b_hi) / 2 / 256) * 256;
            if mid <= b_lo || mid >= b_hi {
                break;
            }
            let (st, sps, dropped) = probe_capacity(mid);
            println!(
                "  bsearch {:>5} games @ {max_t}T: p50={:>6.2} ms  p95={:>6.2} ms  p99={:>6.2} ms  max={:>6.2} ms  ({} SPS)",
                fmt_num(mid as u64),
                st.median,
                st.p95,
                st.p99,
                st.max,
                fmt_num(sps as u64)
            );
            cap_json.push(format!(
                "    {{ \"envs\": {mid}, \"p50_ms\": {:.3}, \"p95_ms\": {:.3}, \"p99_ms\": {:.3}, \"max_ms\": {:.3}, \"sps\": {:.2} }}",
                st.median, st.p95, st.p99, st.max, sps
            ));
            if st.p99 < BUDGET_30HZ_MS {
                best_envs = mid;
                best_stats = st;
                best_dropped = dropped;
                b_lo = mid;
            } else {
                b_hi = mid;
            }
        }
    }
    println!(
        "  => Max sustainable @ p99 < 33.33ms ({max_t}T): {} live games (p50={:.2} ms, p99={:.2} ms, dropped/1k={:.1})",
        fmt_num(best_envs as u64),
        best_stats.median,
        best_stats.p99,
        best_dropped
    );

    let wall = wall_t0.elapsed().as_secs_f64();
    println!();
    println!("Done in {:.2}s.", wall);

    if let Some(ref out_path) = cfg.json_path {
        if let Some(parent) = Path::new(out_path).parent() {
            if !parent.as_os_str().is_empty() {
                let _ = fs::create_dir_all(parent);
            }
        }
        let json = format!(
            "{{\n  \"suite\": \"real\",\n  \"timestamp\": \"{}\",\n  \"git_sha\": \"{}\",\n  \"cpu_model\": \"{}\",\n  \"rustc_version\": \"{}\",\n  \"os\": \"{}\",\n  \"arch\": \"{}\",\n  \"logical_threads\": {},\n  \"build_profile\": \"{}\",\n  \"warmup_steps\": {},\n  \"passes\": {},\n  \"ab_interleaved\": {},\n  \"rl_fast_cull\": {},\n  \"est_ram_kb_per_env\": {:.3},\n  \"wall_secs\": {:.3},\n  \"tier1_stratified\": [\n{}\n  ],\n  \"tier2_replays\": [\n{}\n  ],\n  \"tier3_vecenv\": [\n{}\n  ],\n  \"tier4_staggered_server\": {{\n    \"threads\": {},\n    \"max_envs_p99_ok\": {},\n    \"p50_ms\": {:.3},\n    \"p95_ms\": {:.3},\n    \"p99_ms\": {:.3},\n    \"max_ms\": {:.3},\n    \"probes\": [\n{}\n    ]\n  }}\n}}\n",
            json_escape(&utc_timestamp()),
            json_escape(&sha),
            json_escape(&cpu),
            json_escape(&rustc),
            json_escape(env::consts::OS),
            json_escape(env::consts::ARCH),
            logical,
            build_profile,
            cfg.warmup_steps,
            cfg.passes,
            cfg.ab_interleaved,
            cfg.rl_fast_cull,
            ram_per_env / 1024.0,
            wall,
            tier1_json.join(",\n"),
            tier2_json.join(",\n"),
            tier3_json.join(",\n"),
            max_t,
            best_envs,
            best_stats.median,
            best_stats.p95,
            best_stats.p99,
            best_stats.max,
            cap_json.join(",\n")
        );
        fs::write(out_path, json).expect("failed to write suite JSON");
        println!("Wrote JSON report to {out_path}");
    }
}
