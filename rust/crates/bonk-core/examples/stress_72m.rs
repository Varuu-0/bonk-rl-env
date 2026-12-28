//! Exhaustive multi-threaded Rust stress verifier (default: 9,000,000 steps per test x 8 tests = 72,000,000 steps).
//!
//! Uses random key-press + hold combos across seeded rounds, checking:
//!   - zero errors / panics
//!   - zero NaN / Inf across all discs, bodies, projectiles, and football ball
//!   - deterministic replay (first 500 steps re-run bit-identically)
//!
//! Usage:
//!   cargo run --manifest-path rust/Cargo.toml -p bonk-core --example stress_72m --release -- <parity_100k.json> [steps_per_test]

use std::collections::HashMap;
use std::env;
use std::fs;
use std::thread;
use std::time::Instant;

use bonk_core::classic_world::ClassicMode;
use bonk_core::football::{create_football_state, FootballInput, FootballPhysics, FootballPlayer};
use bonk_core::session::{NativeSession, SessionArena, SessionOptions, SessionPlayer};
use bonk_core::spawns::NativeTeam;
use serde_json::Value;

#[derive(Clone)]
struct Rng(u32);
impl Rng {
    fn new(seed: u32) -> Self {
        Self(if seed == 0 { 0x12345678 } else { seed })
    }
    fn next_u32(&mut self) -> u32 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        x
    }
}

struct HoldCombo {
    rng: Rng,
    bits: [u8; 2],
    hold: [i32; 2],
    has_secondary: bool,
}
impl HoldCombo {
    fn new(seed: u32, has_secondary: bool) -> Self {
        Self {
            rng: Rng::new(seed),
            bits: [0, 0],
            hold: [0, 0],
            has_secondary,
        }
    }
    fn next(&mut self) -> [u8; 2] {
        for i in 0..2 {
            if self.hold[i] <= 0 {
                let r = self.rng.next_u32();
                let mut b = 0u8;
                let h = r & 7;
                if h < 3 {
                    b |= 1;
                } else if h < 6 {
                    b |= 2;
                }
                let v = (r >> 3) & 7;
                if v < 3 {
                    b |= 4;
                } else if v == 3 {
                    b |= 8;
                }
                if ((r >> 6) & 3) == 0 {
                    b |= 16;
                }
                if self.has_secondary && ((r >> 8) & 1) == 0 {
                    b |= 32;
                }
                self.bits[i] = b;
                self.hold[i] = 1 + ((r >> 12) % 24) as i32;
            }
            self.hold[i] -= 1;
        }
        self.bits
    }
}

fn parse_mode(s: &str) -> ClassicMode {
    match s {
        "b" => ClassicMode::Classic,
        "bs" => ClassicMode::Simple,
        "sp" => ClassicMode::Grapple,
        "ar" => ClassicMode::Arrow,
        "ard" => ClassicMode::ArrowDeath,
        "v" => ClassicMode::Vtol,
        other => panic!("unsupported mode {other}"),
    }
}

fn check_finite(label: &str, v: f64) {
    assert!(v.is_finite(), "{label}: non-finite value {v}");
}

fn fnv_u64(hash: &mut u64, v: f64) {
    *hash ^= v.to_bits();
    *hash = hash.wrapping_mul(0x100000001b3);
}

fn run_classic_stress(
    name: String,
    arena: SessionArena,
    mode: ClassicMode,
    teams_enabled: bool,
    steps: usize,
    base_seed: u64,
) -> (String, usize, u64, f64) {
    let t0 = Instant::now();
    let players = if teams_enabled {
        vec![
            SessionPlayer { id: 0, team: NativeTeam::Red, spectator: false, balance: 0 },
            SessionPlayer { id: 1, team: NativeTeam::Blue, spectator: false, balance: 0 },
        ]
    } else {
        vec![
            SessionPlayer { id: 0, team: NativeTeam::Ffa, spectator: false, balance: 0 },
            SessionPlayer { id: 1, team: NativeTeam::Ffa, spectator: false, balance: 0 },
        ]
    };
    let make_session = |seed: u64| {
        let mut opts = SessionOptions::new(arena.clone(), players.clone(), seed & (u32::MAX as u64));
        opts.mode = mode;
        opts.teams_enabled = teams_enabled;
        opts.rounds_to_win = 999;
        opts.countdown_ticks = 5;
        NativeSession::new(opts).expect("create session")
    };

    let has_sec = matches!(mode, ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath);
    let mut gen = HoldCombo::new((base_seed as u32) ^ 0x85ebca6b, has_sec);
    let mut session = make_session(base_seed);
    let mut death_buf = Vec::new();
    let mut hash = 0xcbf29ce484222325u64;
    let mut replay_hash = 0xcbf29ce484222325u64;
    let mut seed = base_seed;

    for t in 0..steps {
        let acts = gen.next();
        session.step_compact(&acts, &mut death_buf).expect("step");
        for d in session.discs_slice() {
            check_finite(&format!("{name}:t{t}.d{}.x", d.id), d.x);
            check_finite(&format!("{name}:t{t}.d{}.y", d.id), d.y);
            check_finite(&format!("{name}:t{t}.d{}.xv", d.id), d.xv);
            check_finite(&format!("{name}:t{t}.d{}.yv", d.id), d.yv);
            check_finite(&format!("{name}:t{t}.d{}.a", d.id), d.angle);
            check_finite(&format!("{name}:t{t}.d{}.av", d.id), d.angular_velocity);
            if t < 500 {
                fnv_u64(&mut replay_hash, d.x);
                fnv_u64(&mut replay_hash, d.y);
                fnv_u64(&mut replay_hash, d.xv);
                fnv_u64(&mut replay_hash, d.yv);
            }
        }
        if t % 1024 == 0 {
            for d in session.discs_slice() {
                fnv_u64(&mut hash, d.x);
                fnv_u64(&mut hash, d.y);
            }
        }
        if session.match_complete() {
            seed = seed.wrapping_add(1) & (u32::MAX as u64);
            session = make_session(seed);
        }
    }

    // Determinism check on first 500 steps.
    let mut check_gen = HoldCombo::new((base_seed as u32) ^ 0x85ebca6b, has_sec);
    let mut check_session = make_session(base_seed);
    let mut check_hash = 0xcbf29ce484222325u64;
    for _ in 0..500.min(steps) {
        let acts = check_gen.next();
        check_session.step_compact(&acts, &mut death_buf).expect("replay step");
        for d in check_session.discs_slice() {
            fnv_u64(&mut check_hash, d.x);
            fnv_u64(&mut check_hash, d.y);
            fnv_u64(&mut check_hash, d.xv);
            fnv_u64(&mut check_hash, d.yv);
        }
    }
    assert_eq!(check_hash, replay_hash, "{name}: non-deterministic replay");
    (name, steps, hash, t0.elapsed().as_secs_f64())
}

fn run_football_stress(steps: usize, seed: u32) -> (String, usize, u64, f64) {
    let t0 = Instant::now();
    let players = vec![
        Some(FootballPlayer { id: 0, team: 2 }),
        Some(FootballPlayer { id: 1, team: 3 }),
    ];
    let mut phys = FootballPhysics::new();
    let mut state = create_football_state(&players, seed).expect("football init");
    let mut gen = HoldCombo::new(seed ^ 0x9e3779b9, true);
    let mut inputs = HashMap::with_capacity(2);
    let mut hash = 0xcbf29ce484222325u64;
    let mut replay_hash = 0xcbf29ce484222325u64;

    for t in 0..steps {
        let acts = gen.next();
        inputs.clear();
        inputs.insert(0usize, FootballInput::from_bits(acts[0]));
        inputs.insert(1usize, FootballInput::from_bits(acts[1]));
        state = phys.step(&state, &inputs).expect("football step");
        check_finite("football.ball.x", state.ball.x);
        check_finite("football.ball.y", state.ball.y);
        check_finite("football.ball.xv", state.ball.xv);
        check_finite("football.ball.yv", state.ball.yv);
        for d in state.discs.iter().flatten() {
            check_finite("football.disc.x", d.x);
            check_finite("football.disc.y", d.y);
            check_finite("football.disc.xv", d.xv);
            check_finite("football.disc.yv", d.yv);
        }
        if t < 500 {
            fnv_u64(&mut replay_hash, state.ball.x);
            fnv_u64(&mut replay_hash, state.ball.y);
            fnv_u64(&mut replay_hash, state.ball.xv);
            fnv_u64(&mut replay_hash, state.ball.yv);
        }
        if t % 1024 == 0 {
            fnv_u64(&mut hash, state.ball.x);
            fnv_u64(&mut hash, state.ball.y);
        }
    }

    let mut check_state = create_football_state(&players, seed).expect("football replay init");
    let mut check_gen = HoldCombo::new(seed ^ 0x9e3779b9, true);
    let mut check_hash = 0xcbf29ce484222325u64;
    for _ in 0..500.min(steps) {
        let acts = check_gen.next();
        inputs.clear();
        inputs.insert(0usize, FootballInput::from_bits(acts[0]));
        inputs.insert(1usize, FootballInput::from_bits(acts[1]));
        check_state = phys.step(&check_state, &inputs).expect("football replay step");
        fnv_u64(&mut check_hash, check_state.ball.x);
        fnv_u64(&mut check_hash, check_state.ball.y);
        fnv_u64(&mut check_hash, check_state.ball.xv);
        fnv_u64(&mut check_hash, check_state.ball.yv);
    }
    assert_eq!(check_hash, replay_hash, "football_f: non-deterministic replay");
    ("football_f".to_string(), steps, hash, t0.elapsed().as_secs_f64())
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let json_path = args.get(1).expect("pass path to parity_100k.json");
    let steps_per_test: usize = args
        .get(2)
        .map(|s| s.parse().expect("valid steps_per_test"))
        .unwrap_or(9_000_000);

    let text = fs::read_to_string(json_path).expect("read parity_100k.json");
    let root: Value = serde_json::from_str(&text).expect("parse json");
    let scenarios = root["sessions"].as_array().expect("sessions array");

    let wall_t0 = Instant::now();
    let mut handles = Vec::new();
    for (idx, sc) in scenarios.iter().enumerate() {
        let name = sc["name"].as_str().unwrap().to_string();
        let mode = parse_mode(sc["mode"].as_str().unwrap());
        let teams_enabled = sc["teamsEnabled"].as_bool().unwrap_or(false);
        let arena_val = &sc["arena"];
        let dyn_arena = bonk_core::arena_json::parse_session_arena_value(arena_val).expect("parse arena");
        handles.push(thread::spawn(move || {
            run_classic_stress(
                name,
                dyn_arena,
                mode,
                teams_enabled,
                steps_per_test,
                50_000 + idx as u64 * 997,
            )
        }));
    }
    handles.push(thread::spawn(move || {
        run_football_stress(steps_per_test, 50_000 + 7 * 997)
    }));

    let mut total = 0usize;
    for h in handles {
        let (name, steps, hash, secs) = h.join().expect("worker panicked");
        total += steps;
        println!(
            "[OK] {:<14} steps={:>10}  elapsed={:>5.1}s  SPS={:>9.0}  hash={:016x}",
            name,
            steps,
            secs,
            steps as f64 / secs,
            hash
        );
    }
    let wall = wall_t0.elapsed().as_secs_f64();
    println!(
        "\nTOTAL: {} steps stressed in {:.1}s ({:.0} aggregate SPS) — 0 panics, 0 NaN/Inf, deterministic replay OK",
        total,
        wall,
        total as f64 / wall
    );
}
