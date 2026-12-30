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
use std::io::{self, IsTerminal, Write};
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
    pub use_color: bool,
}

#[derive(Clone, Copy)]
struct UiPalette {
    reset: &'static str,
    bold: &'static str,
    dim: &'static str,
    cyan: &'static str,
    green: &'static str,
    amber: &'static str,
    red: &'static str,
    magenta: &'static str,
    blue: &'static str,
    gray: &'static str,
}

impl UiPalette {
    fn new(color: bool) -> Self {
        if color {
            Self {
                reset: "\x1b[0m",
                bold: "\x1b[1m",
                dim: "\x1b[2m",
                cyan: "\x1b[38;5;81m",
                green: "\x1b[38;5;78m",
                amber: "\x1b[38;5;221m",
                red: "\x1b[38;5;203m",
                magenta: "\x1b[38;5;177m",
                blue: "\x1b[38;5;75m",
                gray: "\x1b[38;5;242m",
            }
        } else {
            Self {
                reset: "",
                bold: "",
                dim: "",
                cyan: "",
                green: "",
                amber: "",
                red: "",
                magenta: "",
                blue: "",
                gray: "",
            }
        }
    }
}

fn ui_line(ch: &str, count: usize) -> String {
    ch.repeat(count)
}

fn ui_pad(s: &str, width: usize) -> String {
    let len = s.chars().count();
    if len >= width {
        s.to_string()
    } else {
        format!("{s}{}", " ".repeat(width - len))
    }
}

fn ui_bar(val: f64, max: f64, width: usize) -> String {
    let frac = if max > 0.0 {
        (val / max).clamp(0.0, 1.0)
    } else {
        0.0
    };
    let filled = (frac * width as f64).round() as usize;
    format!("{}{}", "█".repeat(filled), "░".repeat(width - filled))
}

fn ui_mode_name(tag: &str) -> &'static str {
    match tag {
        "b" => "Classic",
        "bs" => "Simple",
        "sp" => "Grapple",
        "ar" => "Arrows",
        "ard" => "Death Arrows",
        "v" => "VTOL",
        "f" => "Football",
        _ => "Unknown",
    }
}

fn ui_clear_progress(is_tty: bool, width: usize) {
    if is_tty {
        print!("\r{}\r", " ".repeat(width));
        let _ = io::stdout().flush();
    }
}

fn ui_section_banner(p: &UiPalette, w: usize, badge: &str, title: &str, subtitle: &str) {
    println!();
    println!("{}╭{}╮{}", p.gray, ui_line("─", w), p.reset);
    let plain_head = format!(" {badge}  {title}");
    let pad_right = w.saturating_sub(plain_head.chars().count());
    println!(
        "{}│{} {}{}{}  {}{}{}{}{}│{}",
        p.gray,
        p.reset,
        p.cyan,
        badge,
        p.reset,
        p.bold,
        title,
        p.reset,
        " ".repeat(pad_right),
        p.gray,
        p.reset
    );
    if !subtitle.is_empty() {
        let sub_plain = format!(" {subtitle}");
        println!(
            "{}│{}{}{}{}{}│{}",
            p.gray,
            p.reset,
            p.dim,
            ui_pad(&sub_plain, w),
            p.reset,
            p.gray,
            p.reset
        );
    }
    println!("{}├{}┤{}", p.gray, ui_line("─", w), p.reset);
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

/// Pre-advances each session by a deterministic random offset (`0..=500` ticks) in parallel
/// using safe disjoint slices and one persistent `ClassicWorld` per worker thread.
fn stagger_sessions_parallel(sessions: &mut [NativeSession], threads: usize, base_seed: u32) {
    if sessions.is_empty() {
        return;
    }
    let workers = threads.max(1).min(sessions.len());
    let per_worker = (sessions.len() + workers - 1) / workers;
    thread::scope(|s| {
        for (wi, chunk) in sessions.chunks_mut(per_worker).enumerate() {
            let seed = base_seed.wrapping_add((wi as u32).wrapping_mul(0x9e37_79b9));
            s.spawn(move || {
                let mut cw = ClassicWorld::new();
                let mut deaths = Vec::with_capacity(4);
                let mut rng = Rng::new(seed);
                let mut actions = [0u8, 0u8];
                for sess in chunk.iter_mut() {
                    let offset = (rng.next_u32() % 501) as usize;
                    let mut h0 = 0u8;
                    let mut h1 = 0u8;
                    for _ in 0..offset {
                        next_random_chord(&mut rng, &mut actions[0], &mut h0, ClassicMode::Classic);
                        next_random_chord(&mut rng, &mut actions[1], &mut h1, ClassicMode::Classic);
                        let (round_done, _) = sess
                            .step_compact_with_world(&actions, &mut deaths, &mut cw)
                            .expect("stagger step");
                        if round_done || sess.match_complete() {
                            let _ = sess.reset_in_place(rng.next_u32() as u64);
                        }
                    }
                }
            });
        }
    });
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
    let is_tty = io::stdout().is_terminal();
    let p = UiPalette::new(cfg.use_color);
    let w = 90usize;

    let ab_pill = if cfg.ab_interleaved { "A/B interleaved" } else if cfg.rl_fast_cull { "fast_cull" } else { "exact" };
    println!();
    println!("{}╭{}╮{}", p.cyan, ui_line("─", w), p.reset);
    let hero_title = format!("  {}BONK-CORE{}  {}·{}  REALISTIC 4-TIER BENCHMARK SUITE", p.bold, p.reset, p.cyan, p.reset);
    let hero_plain_len = 2 + 9 + 5 + 32;
    println!(
        "{}│{}{}{}{}│{}",
        p.cyan,
        p.reset,
        hero_title,
        " ".repeat(w.saturating_sub(hero_plain_len)),
        p.cyan,
        p.reset
    );
    let cpu_line = format!("  CPU     {cpu} ({logical} logical threads)");
    let host_line = format!("  Host    {}-{} · {rustc} · {build_profile} · git {sha}", env::consts::OS, env::consts::ARCH);
    let cfg_line = format!("  Config  warmup={} steps · passes={} · {ab_pill} · suite=real", fmt_num(cfg.warmup_steps as u64), cfg.passes);
    for row in [cpu_line, host_line, cfg_line] {
        println!("{}│{}{}{}{}{}│{}", p.cyan, p.reset, p.dim, ui_pad(&row, w), p.reset, p.cyan, p.reset);
    }
    println!("{}╰{}╯{}", p.cyan, ui_line("─", w), p.reset);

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
    let t1_sub = format!("{} real maps  ({} light · {} typical · {} heavy)  ·  1-thread distribution", corpus.len(), n_light, n_typ, n_heavy);
    ui_section_banner(&p, w, "[TIER 1]", "Stratified Real-Map Corpus", &t1_sub);

    struct T1Row {
        tag: &'static str,
        fast_sps: f64,
        p50_sps: f64,
        p95_us: f64,
        iqr_us: f64,
        maps: usize,
    }
    let mut tier1_rows = Vec::with_capacity(7);
    let mut tier1_json = Vec::new();
    let mode_list = [
        (ClassicMode::Classic, "b"),
        (ClassicMode::Simple, "bs"),
        (ClassicMode::Grapple, "sp"),
        (ClassicMode::Arrow, "ar"),
        (ClassicMode::ArrowDeath, "ard"),
        (ClassicMode::Vtol, "v"),
    ];
    for (idx, (mode, tag)) in mode_list.iter().enumerate() {
        let mut sps_list = Vec::with_capacity(corpus.len());
        let mut us_list = Vec::with_capacity(corpus.len());
        let mut iqr_list = Vec::with_capacity(corpus.len());
        for (mi, cm) in corpus.iter().enumerate() {
            if is_tty {
                let done = idx * corpus.len() + mi;
                let total = mode_list.len() * corpus.len();
                print!(
                    "\r  {}[{}]{}  Tier 1 · {}{:<4}{} ({:>2}/{:<2}) {:<26}",
                    p.green, ui_bar(done as f64, total.max(1) as f64, 20), p.reset,
                    p.magenta, tag, p.reset, mi + 1, corpus.len(),
                    cm.name.chars().take(26).collect::<String>()
                );
                let _ = io::stdout().flush();
            }
            let (us_st, sps) = measure_session_1t(
                &cm.arena,
                *mode,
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
        tier1_rows.push(T1Row {
            tag,
            fast_sps: sps_d.max,
            p50_sps: sps_d.median,
            p95_us: us_d.p95,
            iqr_us: iqr_d.median,
            maps: corpus.len(),
        });
        tier1_json.push(format!(
            "    {{ \"mode\": \"{tag}\", \"maps\": {}, \"fast_sps\": {:.2}, \"p50_sps\": {:.2}, \"p95_us\": {:.3}, \"iqr_us\": {:.3} }}",
            corpus.len(), sps_d.max, sps_d.median, us_d.p95, iqr_d.median
        ));
    }
    if is_tty {
        print!("\r  {}[{}]{}  Tier 1 · Football (built-in pitch)                      ", p.green, ui_bar(1.0, 1.0, 20), p.reset);
        let _ = io::stdout().flush();
    }
    let (fb_us, fb_sps) = measure_football_1t(cfg.warmup_steps.min(200), 6_000, 200);
    tier1_rows.push(T1Row {
        tag: "f",
        fast_sps: fb_sps,
        p50_sps: fb_sps,
        p95_us: fb_us.p95,
        iqr_us: fb_us.iqr,
        maps: 1,
    });
    ui_clear_progress(is_tty, 86);

    let t1_hdr = format!(" {:<13} {:<5} {:>11} {:>11} {:>10} {:>10}  {:<18}", "GAME MODE", "CODE", "FAST SPS", "P50 SPS", "P95 us", "IQR us", "P50 BAR");
    println!("{}│{}{}{}{}{}│{}", p.gray, p.reset, p.bold, ui_pad(&t1_hdr, w), p.reset, p.gray, p.reset);
    println!("{}├{}┤{}", p.gray, ui_line("─", w), p.reset);
    let max_t1_p50 = tier1_rows.iter().map(|r| r.p50_sps).fold(1.0f64, f64::max);
    let mut best_t1_p50 = (0.0f64, "");
    for r in &tier1_rows {
        if r.p50_sps > best_t1_p50.0 {
            best_t1_p50 = (r.p50_sps, r.tag);
        }
        let bar = ui_bar(r.p50_sps, max_t1_p50, 18);
        let col = if r.p50_sps >= max_t1_p50 * 0.5 { p.green } else if r.p50_sps >= 100_000.0 { p.cyan } else { p.amber };
        let plain_len = 1 + 13 + 1 + 5 + 1 + 11 + 1 + 11 + 1 + 10 + 1 + 10 + 2 + 18;
        println!(
            "{}│{} {}{:<13}{} {}{:<5}{} {:>11} {}{:>11}{} {}{:>10.2}{} {}{:>10.2}{}  {}{}{}{}{}│{}",
            p.gray, p.reset,
            p.bold, ui_mode_name(r.tag), p.reset,
            p.magenta, r.tag, p.reset,
            fmt_num(r.fast_sps as u64),
            col, fmt_num(r.p50_sps as u64), p.reset,
            p.blue, r.p95_us, p.reset,
            p.dim, r.iqr_us, p.reset,
            col, bar, p.reset,
            " ".repeat(w.saturating_sub(plain_len)),
            p.gray, p.reset
        );
        let _ = r.maps;
    }

    // Active-entity arrow count scaling probe on a representative light map.
    if let Some(light_map) = corpus.iter().find(|m| m.bucket == "light").or_else(|| corpus.first()) {
        println!("{}├{}┤{}", p.gray, ui_line("─", w), p.reset);
        let probe_hdr = format!(" Active-Entity Arrow Probe · `{}` ({} fx, {} joints)", light_map.name, light_map.active_fx, light_map.joints);
        println!("{}│{}{}{}{}{}│{}", p.gray, p.reset, p.bold, ui_pad(&probe_hdr, w), p.reset, p.gray, p.reset);
        let mut arrow_rows = Vec::with_capacity(6);
        for (mode, tag) in [(ClassicMode::Arrow, "ar"), (ClassicMode::ArrowDeath, "ard")] {
            for &n_arrows in &[0usize, 2, 6] {
                if is_tty {
                    print!("\r  {}Probing {} with {} live arrows...{}", p.dim, tag, n_arrows, p.reset);
                    let _ = io::stdout().flush();
                }
                let (us_st, sps) = measure_arrows_active(&light_map.arena, mode, n_arrows, 100, 2_400, 120);
                arrow_rows.push((tag, n_arrows, sps, us_st));
            }
        }
        ui_clear_progress(is_tty, 60);
        let max_ar = arrow_rows.iter().map(|r| r.2).fold(1.0f64, f64::max);
        for (tag, n_arrows, sps, us_st) in arrow_rows {
            let bar = ui_bar(sps, max_ar, 16);
            let col = if n_arrows == 0 { p.green } else if n_arrows == 2 { p.cyan } else { p.amber };
            let plain_len = 2 + 4 + 2 + 9 + 2 + 11 + 5 + 12 + 2 + 12 + 2 + 16;
            println!(
                "{}│{}  {}{:<4}{}  {:<9}  {}{:>11}{} SPS  p50={:>5.2} us  p95={:>5.2} us  {}{}{}{}{}│{}",
                p.gray, p.reset,
                p.magenta, tag, p.reset,
                format!("{n_arrows} arrows"),
                col, fmt_num(sps as u64), p.reset,
                us_st.median, us_st.p95,
                col, bar, p.reset,
                " ".repeat(w.saturating_sub(plain_len)),
                p.gray, p.reset
            );
        }
    }
    println!("{}╰{}╯{}", p.gray, ui_line("─", w), p.reset);

    // ---------- TIER 2: Real-Replay Workload ----------
    let mut tier2_json = Vec::new();
    let mut t2_total_replays = 0usize;
    let mut t2_total_ticks = 0u64;
    let mut t2_total_nan = 0u64;
    if let Some(ref rdir) = resolved_replays_dir {
        if is_tty {
            print!("  {}Running Tier 2 real-replay workload from {}...{}", p.dim, rdir.display(), p.reset);
            let _ = io::stdout().flush();
        }
        let summaries = run_tier2_replays(rdir, cfg.replays_per_mode);
        ui_clear_progress(is_tty, 88);
        let t2_sub = format!("True human input streams (<= {} per mode) · dir: {}", cfg.replays_per_mode, rdir.display());
        ui_section_banner(&p, w, "[TIER 2]", "Real-Replay Workload", &t2_sub);
        let t2_hdr = format!(" {:<13} {:<5} {:>4} {:>8} {:>11} {:>10} {:>6} {:>16}  {:<10}", "GAME MODE", "CODE", "NUM", "TICKS", "P50 SPS", "MIN SPS", "NAN", "FNV-1a HASH", "BAR");
        println!("{}│{}{}{}{}{}│{}", p.gray, p.reset, p.bold, ui_pad(&t2_hdr, w), p.reset, p.gray, p.reset);
        println!("{}├{}┤{}", p.gray, ui_line("─", w), p.reset);
        let max_t2 = summaries.iter().map(|s| s.sps_stats.median).fold(1.0f64, f64::max);
        for s in &summaries {
            t2_total_replays += s.replays;
            t2_total_ticks += s.total_ticks;
            t2_total_nan += s.nan_count;
            let bar = ui_bar(s.sps_stats.median, max_t2, 10);
            let nan_col = if s.nan_count == 0 { p.green } else { p.red };
            let sps_col = if s.sps_stats.median >= 200_000.0 { p.green } else if s.sps_stats.median >= 60_000.0 { p.cyan } else { p.amber };
            let plain_len = 1 + 13 + 1 + 5 + 1 + 4 + 1 + 8 + 1 + 11 + 1 + 10 + 1 + 6 + 1 + 16 + 2 + 10;
            println!(
                "{}│{} {}{:<13}{} {}{:<5}{} {:>4} {:>8} {}{:>11}{} {:>10} {}{:>6}{} {}{:016x}{}  {}{}{}{}{}│{}",
                p.gray, p.reset,
                p.bold, ui_mode_name(&s.mode), p.reset,
                p.magenta, s.mode, p.reset,
                s.replays,
                fmt_num(s.total_ticks),
                sps_col, fmt_num(s.sps_stats.median as u64), p.reset,
                fmt_num(s.sps_stats.min as u64),
                nan_col, s.nan_count, p.reset,
                p.dim, s.hash, p.reset,
                sps_col, bar, p.reset,
                " ".repeat(w.saturating_sub(plain_len)),
                p.gray, p.reset
            );
            tier2_json.push(format!(
                "    {{ \"mode\": \"{}\", \"replays\": {}, \"ticks\": {}, \"p50_sps\": {:.2}, \"p95_sps\": {:.2}, \"min_sps\": {:.2}, \"nan_or_inf\": {}, \"hash\": \"{:016x}\" }}",
                s.mode, s.replays, s.total_ticks, s.sps_stats.median, s.sps_stats.p95, s.sps_stats.min, s.nan_count, s.hash
            ));
        }
        println!("{}╰{}╯{}", p.gray, ui_line("─", w), p.reset);
    } else {
        ui_section_banner(&p, w, "[TIER 2]", "Real-Replay Workload", "Skipped — pass --replays-dir=<path> or populate .cache/replays");
        println!("{}╰{}╯{}", p.gray, ui_line("─", w), p.reset);
    }

    // ---------- TIER 3: End-to-End RL VecEnv (Pooled Mixed Maps + Interleaved A/B) ----------
    let pool: Vec<Arc<DynamicArena>> = corpus.iter().map(|m| Arc::clone(&m.arena)).collect();
    let ram_per_env = estimate_ram_per_env(&pool);
    let t3_sub = format!("{} envs across {} mixed maps · obs={}f32 · est runtime RAM/env={:.2} KB", cfg.vecenv_envs, pool.len(), OBS_DIM, ram_per_env / 1024.0);
    ui_section_banner(&p, w, "[TIER 3]", "End-to-End RL VecEnv", &t3_sub);
    let t3_hdr = format!(" {:<7} {:<11} {:>12} {:>11} {:>10} {:>10} {:>8}  {:<12}", "THREADS", "CULL MODE", "MEDIAN SPS", "s / 1M tr", "p50 ms", "p99 ms", "RESETS", "A/B RATIO");
    println!("{}│{}{}{}{}{}│{}", p.gray, p.reset, p.bold, ui_pad(&t3_hdr, w), p.reset, p.gray, p.reset);
    println!("{}├{}┤{}", p.gray, ui_line("─", w), p.reset);

    let mut tier3_json = Vec::new();
    let mut best_t3_sps = 0.0f64;
    let max_t = *cfg.thread_tiers.last().unwrap_or(&1);
    for (ti, &t) in cfg.thread_tiers.iter().enumerate() {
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
                if is_tty {
                    let lbl = if fast { "fast_cull" } else { "exact" };
                    let frac = (ti * cfg.passes + pass) as f64 / (cfg.thread_tiers.len() * cfg.passes).max(1) as f64;
                    print!(
                        "\r  {}[{}]{}  Tier 3 · {}T {} (pass {}/{})",
                        p.green, ui_bar(frac, 1.0, 20), p.reset, t, lbl, pass + 1, cfg.passes
                    );
                    let _ = io::stdout().flush();
                }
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
        ui_clear_progress(is_tty, 76);
        if !sps_exact.is_empty() {
            let d = compute_stats(&sps_exact);
            best_t3_sps = best_t3_sps.max(d.median);
            let s_per_m = 1_000_000.0 / d.median.max(1.0);
            let plain_len = 1 + 7 + 1 + 11 + 1 + 12 + 1 + 11 + 1 + 10 + 1 + 10 + 1 + 8 + 2 + 12;
            println!(
                "{}│{} {}{:<7}{} {}{:<11}{} {}{:>12}{} {:>11.2} {:>10.2} {:>10.2} {:>8}  {}{:<12}{}{}{}│{}",
                p.gray, p.reset,
                p.bold, format!("{t}T"), p.reset,
                p.cyan, "exact", p.reset,
                p.cyan, fmt_num(d.median as u64), p.reset,
                s_per_m, last_exact.0.median, last_exact.0.p99, last_exact.1,
                p.dim, "baseline", p.reset,
                " ".repeat(w.saturating_sub(plain_len)),
                p.gray, p.reset
            );
            tier3_json.push(format!(
                "    {{ \"threads\": {t}, \"rl_fast_cull\": false, \"median_sps\": {:.2}, \"secs_per_1m\": {:.3}, \"p50_ms\": {:.3}, \"p99_ms\": {:.3}, \"iqr_sps\": {:.2}, \"resets\": {} }}",
                d.median, s_per_m, last_exact.0.median, last_exact.0.p99, d.iqr, last_exact.1
            ));
        }
        if !sps_fast.is_empty() {
            let d = compute_stats(&sps_fast);
            best_t3_sps = best_t3_sps.max(d.median);
            let s_per_m = 1_000_000.0 / d.median.max(1.0);
            let speedup = if !sps_exact.is_empty() {
                d.median / compute_stats(&sps_exact).median.max(1.0)
            } else {
                1.0
            };
            let sp_col = if speedup >= 1.05 { p.green } else if speedup >= 0.95 { p.amber } else { p.red };
            let ratio_str = format!("{speedup:.2}x");
            let plain_len = 1 + 7 + 1 + 11 + 1 + 12 + 1 + 11 + 1 + 10 + 1 + 10 + 1 + 8 + 2 + 12;
            println!(
                "{}│{} {}{:<7}{} {}{:<11}{} {}{:>12}{} {:>11.2} {:>10.2} {:>10.2} {:>8}  {}{:<12}{}{}{}│{}",
                p.gray, p.reset,
                p.bold, format!("{t}T"), p.reset,
                p.amber, "fast_cull", p.reset,
                p.green, fmt_num(d.median as u64), p.reset,
                s_per_m, last_fast.0.median, last_fast.0.p99, last_fast.1,
                sp_col, ratio_str, p.reset,
                " ".repeat(w.saturating_sub(plain_len)),
                p.gray, p.reset
            );
            tier3_json.push(format!(
                "    {{ \"threads\": {t}, \"rl_fast_cull\": true, \"median_sps\": {:.2}, \"secs_per_1m\": {:.3}, \"p50_ms\": {:.3}, \"p99_ms\": {:.3}, \"iqr_sps\": {:.2}, \"resets\": {} }}",
                d.median, s_per_m, last_fast.0.median, last_fast.0.p99, d.iqr, last_fast.1
            ));
        }
    }
    println!("{}╰{}╯{}", p.gray, ui_line("─", w), p.reset);

    // ---------- TIER 4: Staggered 30 Hz Server Capacity (Binary Search @ p99 < 33.33ms) ----------
    let t4_sub = format!("{max_t}T · 30 Hz frame budget = {BUDGET_30HZ_MS:.2} ms · random 0-500t phase offset per game");
    ui_section_banner(&p, w, "[TIER 4]", "Staggered 30 Hz Server Capacity", &t4_sub);
    let t4_hdr = format!(" {:<8} {:>7} {:>9} {:>9} {:>9} {:>10}  {:<16} {:>6}", "PROBE", "GAMES", "p50 ms", "p95 ms", "p99 ms", "SPS", "p99 BUDGET", "STATE");
    println!("{}│{}{}{}{}{}│{}", p.gray, p.reset, p.bold, ui_pad(&t4_hdr, w), p.reset, p.gray, p.reset);
    println!("{}├{}┤{}", p.gray, ui_line("─", w), p.reset);
    let mut best_envs = 0usize;
    let mut best_stats = DistStats { median: 0.0, p95: 0.0, p99: 0.0, iqr: 0.0, min: 0.0, max: 0.0 };
    let mut best_dropped = 0.0f64;

    // Reuse one growing staggered session pool + buffers across all expand/bsearch probes.
    let mut t4_sessions: Vec<NativeSession> = Vec::new();
    let mut t4_obs: Vec<f32> = Vec::new();
    let mut t4_rew: Vec<f32> = Vec::new();
    let mut t4_done: Vec<u8> = Vec::new();
    let compiled_pool: Vec<Arc<bonk_core::classic_world::CompiledMap>> = pool
        .iter()
        .map(|a| ClassicWorld::compile_map(&a.physics))
        .collect();
    let t4_players = default_players();

    let mut probe_capacity = |n_envs: usize| -> (DistStats, f64, f64) {
        if n_envs > t4_sessions.len() {
            let old_len = t4_sessions.len();
            t4_sessions.reserve(n_envs - old_len);
            for i in old_len..n_envs {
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
                    players: t4_players.clone(),
                    seed: 7777 + i as u64,
                    mode: ClassicMode::Classic,
                    teams_enabled: false,
                    rounds_to_win: 999,
                    countdown_ticks: 5,
                    rl_fast_cull: cfg.rl_fast_cull,
                };
                t4_sessions.push(
                    NativeSession::new_pooled_arc(opts, arena, Some(Arc::clone(&compiled_pool[idx])))
                        .expect("pooled session init"),
                );
            }
            // Stagger only the newly added slice in parallel across `max_t` threads.
            stagger_sessions_parallel(
                &mut t4_sessions[old_len..n_envs],
                max_t,
                0x1234_5678u32.wrapping_add(old_len as u32),
            );
            t4_obs.resize(n_envs * 2 * OBS_DIM, 0.0);
            t4_rew.resize(n_envs, 0.0);
            t4_done.resize(n_envs, 0);
        }
        let (st, sps, _, dropped_ticks) = step_vecenv_parallel(
            &mut t4_sessions[..n_envs],
            &mut t4_obs[..n_envs * 2 * OBS_DIM],
            &mut t4_rew[..n_envs],
            &mut t4_done[..n_envs],
            max_t,
            cfg.server_ticks,
            ClassicMode::Classic,
            4242,
        );
        let dropped_per_1k = (dropped_ticks as f64 / cfg.server_ticks.max(1) as f64) * 1000.0;
        (st, sps, dropped_per_1k)
    };

    let print_t4_row = |kind: &str, envs: usize, st: DistStats, sps: f64| {
        let ok = st.p99 < BUDGET_30HZ_MS;
        let col = if ok && st.p99 < BUDGET_30HZ_MS * 0.85 { p.green } else if ok { p.amber } else { p.red };
        let state = if ok { "PASS" } else { "OVER" };
        let bar = ui_bar(st.p99, BUDGET_30HZ_MS, 16);
        let plain_len = 1 + 8 + 1 + 7 + 1 + 9 + 1 + 9 + 1 + 9 + 1 + 10 + 2 + 16 + 1 + 6;
        println!(
            "{}│{} {}{:<8}{} {:>7} {:>9.2} {:>9.2} {}{:>9.2}{} {:>10}  {}{}{} {}{:>6}{}{}{}│{}",
            p.gray, p.reset,
            p.dim, kind, p.reset,
            fmt_num(envs as u64),
            st.median, st.p95,
            col, st.p99, p.reset,
            fmt_num(sps as u64),
            col, bar, p.reset,
            col, state, p.reset,
            " ".repeat(w.saturating_sub(plain_len)),
            p.gray, p.reset
        );
    };

    let (mut lo, mut hi) = (0usize, 1024usize);
    let mut cap_json = Vec::new();
    // Exponential search for upper bound.
    loop {
        if is_tty {
            print!("\r  {}Probing {} staggered games @ {}T...{}", p.dim, fmt_num(hi as u64), max_t, p.reset);
            let _ = io::stdout().flush();
        }
        let (st, sps, dropped) = probe_capacity(hi);
        ui_clear_progress(is_tty, 64);
        print_t4_row("expand", hi, st, sps);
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
            if is_tty {
                print!("\r  {}Binary search {} staggered games @ {}T...{}", p.dim, fmt_num(mid as u64), max_t, p.reset);
                let _ = io::stdout().flush();
            }
            let (st, sps, dropped) = probe_capacity(mid);
            ui_clear_progress(is_tty, 64);
            print_t4_row("bsearch", mid, st, sps);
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
    println!("{}╰{}╯{}", p.gray, ui_line("─", w), p.reset);

    let wall = wall_t0.elapsed().as_secs_f64();
    // ---------- FINAL KPI SUMMARY CARD ----------
    println!();
    println!("{}╭{}╮{}", p.green, ui_line("─", w), p.reset);
    let s1 = format!("  SUMMARY  ·  {wall:.2}s total  ·  git {sha}  ·  Pure IEEE-754 f64 · 0 unsafe");
    println!("{}│{}{}{}{}{}│{}", p.green, p.reset, p.bold, ui_pad(&s1, w), p.reset, p.green, p.reset);
    println!("{}├{}┤{}", p.green, ui_line("─", w), p.reset);
    let k1 = format!("  Tier 1  Peak real-map p50:  {} SPS ({})", fmt_num(best_t1_p50.0 as u64), best_t1_p50.1);
    let k2 = if t2_total_replays > 0 {
        format!("  Tier 2  Real replays:       {} replays · {} ticks · {} NaN/Inf", t2_total_replays, fmt_num(t2_total_ticks), t2_total_nan)
    } else {
        "  Tier 2  Real replays:       skipped (no .cache/replays)".to_string()
    };
    let k3 = format!("  Tier 3  Best RL VecEnv:     {} SPS ({:.2} s / 1M transitions)", fmt_num(best_t3_sps as u64), 1_000_000.0 / best_t3_sps.max(1.0));
    let k4 = format!("  Tier 4  30 Hz Capacity:     {} live games @ {max_t}T (p99={:.2} ms · dropped/1k={:.1})", fmt_num(best_envs as u64), best_stats.p99, best_dropped);
    for row in [k1, k2, k3, k4] {
        println!("{}│{}{}{}│{}", p.green, p.reset, ui_pad(&row, w), p.green, p.reset);
    }
    println!("{}╰{}╯{}", p.green, ui_line("─", w), p.reset);
    println!();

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
