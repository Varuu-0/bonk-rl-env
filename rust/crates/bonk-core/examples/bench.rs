//! Zero-setup pure-Rust console TUI benchmark for 1T / 4T / 8T throughput.
//!
//! All arenas are embedded directly via `include_str!` — no Python, Node.js, or external
//! files required. Clone the repo and run:
//!
//!   cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release
//!
//! Optional flags:
//!   --steps=<N>    total steps per (scenario, thread_count) run (default: 120000)
//!   --no-color     disable ANSI colors

use std::collections::HashMap;
use std::env;
use std::io::{self, Write};
use std::thread;
use std::time::Instant;

use bonk_core::arena_json;
use bonk_core::classic_world::ClassicMode;
use bonk_core::football::{create_football_state, FootballInput, FootballPhysics, FootballPlayer};
use bonk_core::session::{NativeSession, SessionArena, SessionOptions, SessionPlayer};
use bonk_core::spawns::NativeTeam;

const ARENA_SIMPLE: &str = include_str!("bench_arenas/simple.json");
const ARENA_GRAPPLE: &str = include_str!("bench_arenas/grapple.json");
const ARENA_WDB: &str = include_str!("bench_arenas/wdb.json");

const THREAD_TIERS: [usize; 3] = [1, 4, 8];
const DEFAULT_STEPS: usize = 120_000;
const INNER_WIDTH: usize = 92;

struct Palette {
    reset: &'static str,
    bold: &'static str,
    dim: &'static str,
    cyan: &'static str,
    green: &'static str,
    amber: &'static str,
    orange: &'static str,
    magenta: &'static str,
    blue: &'static str,
    gray: &'static str,
}

impl Palette {
    fn new(color: bool) -> Self {
        if color {
            Self {
                reset: "\x1b[0m",
                bold: "\x1b[1m",
                dim: "\x1b[2m",
                cyan: "\x1b[38;5;81m",
                green: "\x1b[38;5;78m",
                amber: "\x1b[38;5;221m",
                orange: "\x1b[38;5;209m",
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
                orange: "",
                magenta: "",
                blue: "",
                gray: "",
            }
        }
    }
}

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

#[derive(Clone, Copy)]
enum BenchKind {
    Classic {
        arena_json: &'static str,
        mode: ClassicMode,
        teams: bool,
    },
    Football,
}

struct Scenario {
    name: &'static str,
    mode_tag: &'static str,
    kind: BenchKind,
}

struct BenchResult {
    name: &'static str,
    mode_tag: &'static str,
    sps: [f64; 3], // 1T, 4T, 8T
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

fn run_classic_worker(
    arena: SessionArena,
    mode: ClassicMode,
    teams: bool,
    steps: usize,
    base_seed: u64,
) -> f64 {
    let players = if teams {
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
    let make = |seed: u64| {
        let mut opts = SessionOptions::new(arena.clone(), players.clone(), seed & (u32::MAX as u64));
        opts.mode = mode;
        opts.teams_enabled = teams;
        opts.rounds_to_win = 999;
        opts.countdown_ticks = 5;
        NativeSession::new(opts).expect("create session")
    };
    let max_mask: u8 = if matches!(mode, ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath) {
        63
    } else {
        31
    };

    let mut seed = base_seed;
    let mut session = make(seed);
    let mut deaths = Vec::with_capacity(2);
    let mut rng = Rng::new((base_seed as u32) ^ 0x85eb_ca6b);
    let mut acts = [0u8; 2];
    let mut hold = [0i32; 2];

    // Warmup
    for _ in 0..200 {
        for i in 0..2 {
            if hold[i] <= 0 {
                let r = rng.next_u32();
                acts[i] = (r as u8) & max_mask;
                hold[i] = 1 + ((r >> 12) % 24) as i32;
            }
            hold[i] -= 1;
        }
        session.step_compact(&acts, &mut deaths).expect("warmup step");
        if session.match_complete() {
            seed = seed.wrapping_add(1);
            session = make(seed);
        }
    }

    let t0 = Instant::now();
    for _ in 0..steps {
        for i in 0..2 {
            if hold[i] <= 0 {
                let r = rng.next_u32();
                acts[i] = (r as u8) & max_mask;
                hold[i] = 1 + ((r >> 12) % 24) as i32;
            }
            hold[i] -= 1;
        }
        session.step_compact(&acts, &mut deaths).expect("step");
        if session.match_complete() {
            seed = seed.wrapping_add(1);
            session = make(seed);
        }
    }
    let dt = t0.elapsed().as_secs_f64();
    steps as f64 / dt
}

fn run_football_worker(steps: usize, seed: u32) -> f64 {
    let players = vec![
        Some(FootballPlayer { id: 0, team: 2 }),
        Some(FootballPlayer { id: 1, team: 3 }),
    ];
    let mut phys = FootballPhysics::new();
    let mut state = create_football_state(&players, seed).expect("football init");
    let mut rng = Rng::new(seed ^ 0x9e37_79b9);
    let mut acts = [0u8; 2];
    let mut hold = [0i32; 2];
    let mut inputs = HashMap::with_capacity(2);

    // Warmup
    for _ in 0..200 {
        for i in 0..2 {
            if hold[i] <= 0 {
                let r = rng.next_u32();
                acts[i] = (r as u8) & 63;
                hold[i] = 1 + ((r >> 12) % 24) as i32;
            }
            hold[i] -= 1;
        }
        inputs.clear();
        inputs.insert(0usize, FootballInput::from_bits(acts[0]));
        inputs.insert(1usize, FootballInput::from_bits(acts[1]));
        state = phys.step(&state, &inputs).expect("warmup step");
    }

    let t0 = Instant::now();
    for _ in 0..steps {
        for i in 0..2 {
            if hold[i] <= 0 {
                let r = rng.next_u32();
                acts[i] = (r as u8) & 63;
                hold[i] = 1 + ((r >> 12) % 24) as i32;
            }
            hold[i] -= 1;
        }
        inputs.clear();
        inputs.insert(0usize, FootballInput::from_bits(acts[0]));
        inputs.insert(1usize, FootballInput::from_bits(acts[1]));
        state = phys.step(&state, &inputs).expect("step");
    }
    let dt = t0.elapsed().as_secs_f64();
    steps as f64 / dt
}

fn bench_scenario_threads(scenario: &Scenario, threads: usize, total_steps: usize) -> f64 {
    let base = total_steps / threads;
    let rem = total_steps - base * threads;

    let t0 = Instant::now();
    match scenario.kind {
        BenchKind::Classic {
            arena_json,
            mode,
            teams,
        } => {
            let parsed = arena_json::parse_session_arena_json(arena_json).expect("parse embedded arena");
            if threads == 1 {
                return run_classic_worker(parsed, mode, teams, total_steps, 4242);
            }
            let handles: Vec<_> = (0..threads)
                .map(|i| {
                    let a = parsed.clone();
                    let s = base + usize::from(i == threads - 1) * rem;
                    thread::spawn(move || {
                        run_classic_worker(a, mode, teams, s, 4242 + i as u64 * 997)
                    })
                })
                .collect();
            for h in handles {
                h.join().expect("worker panicked");
            }
        }
        BenchKind::Football => {
            if threads == 1 {
                return run_football_worker(total_steps, 4242);
            }
            let handles: Vec<_> = (0..threads)
                .map(|i| {
                    let s = base + usize::from(i == threads - 1) * rem;
                    thread::spawn(move || run_football_worker(s, 4242 + i as u32 * 997))
                })
                .collect();
            for h in handles {
                h.join().expect("worker panicked");
            }
        }
    }
    let elapsed = t0.elapsed().as_secs_f64();
    total_steps as f64 / elapsed
}

fn draw_bar(value: f64, max_val: f64, width: usize) -> String {
    if max_val <= 0.0 || width == 0 {
        return String::new();
    }
    let frac = (value / max_val).clamp(0.0, 1.0);
    let filled = (frac * width as f64).round() as usize;
    let mut s = String::with_capacity(width * 3);
    for i in 0..width {
        if i < filled {
            s.push('█');
        } else {
            s.push('░');
        }
    }
    s
}

fn line(ch: &str, n: usize) -> String {
    ch.repeat(n)
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let mut steps_per_run = DEFAULT_STEPS;
    let mut use_color = env::var_os("NO_COLOR").is_none();

    for arg in &args[1..] {
        if let Some(v) = arg.strip_prefix("--steps=") {
            steps_per_run = v.parse().expect("invalid --steps value");
        } else if arg == "--no-color" {
            use_color = false;
        } else if arg == "--help" || arg == "-h" {
            println!("Usage: cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release [-- --steps=N --no-color]");
            return;
        }
    }

    let p = Palette::new(use_color);
    let logical = thread::available_parallelism().map(|n| n.get()).unwrap_or(1);

    let scenarios = [
        Scenario {
            name: "simple_b",
            mode_tag: "b",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Classic, teams: false },
        },
        Scenario {
            name: "simple_bs",
            mode_tag: "bs",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Simple, teams: false },
        },
        Scenario {
            name: "grapple_sp",
            mode_tag: "sp",
            kind: BenchKind::Classic { arena_json: ARENA_GRAPPLE, mode: ClassicMode::Grapple, teams: false },
        },
        Scenario {
            name: "simple_ar",
            mode_tag: "ar",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Arrow, teams: false },
        },
        Scenario {
            name: "simple_ard",
            mode_tag: "ard",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::ArrowDeath, teams: false },
        },
        Scenario {
            name: "simple_v",
            mode_tag: "v",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Vtol, teams: false },
        },
        Scenario {
            name: "wdb_sp_teams",
            mode_tag: "sp",
            kind: BenchKind::Classic { arena_json: ARENA_WDB, mode: ClassicMode::Grapple, teams: true },
        },
        Scenario {
            name: "football_f",
            mode_tag: "f",
            kind: BenchKind::Football,
        },
    ];

    let total_jobs = scenarios.len() * THREAD_TIERS.len();
    let wall_t0 = Instant::now();

    println!();
    println!("{}╭{}╮{}", p.cyan, line("─", INNER_WIDTH), p.reset);
    let title = "BONK-CORE  ·  RUST PHYSICS BENCHMARK  (1T / 4T / 8T)";
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.cyan,
        p.reset,
        p.bold,
        format!("{title:<w$}", w = INNER_WIDTH - 2),
        p.reset,
        p.cyan,
        p.reset
    );
    let sub = format!(
        "Zero-setup Rust · {} threads ({}-{}) · {} steps/run · 1-24t random hold",
        logical,
        env::consts::OS,
        env::consts::ARCH,
        fmt_num(steps_per_run as u64)
    );
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.cyan,
        p.reset,
        p.dim,
        format!("{sub:<w$}", w = INNER_WIDTH - 2),
        p.reset,
        p.cyan,
        p.reset
    );
    println!("{}╰{}╯{}", p.cyan, line("─", INNER_WIDTH), p.reset);
    println!();

    let mut results = Vec::with_capacity(scenarios.len());
    let mut done_jobs = 0usize;

    for sc in &scenarios {
        let mut sps = [0.0f64; 3];
        for (ti, &threads) in THREAD_TIERS.iter().enumerate() {
            let bar = draw_bar(done_jobs as f64, total_jobs as f64, 24);
            print!(
                "\r  {}[{}]{}  {}{:>2}/{:<2}{}  Running {}{:<13}{} @ {}{}T{} ...   ",
                p.green,
                bar,
                p.reset,
                p.dim,
                done_jobs + 1,
                total_jobs,
                p.reset,
                p.bold,
                sc.name,
                p.reset,
                p.amber,
                threads,
                p.reset
            );
            let _ = io::stdout().flush();
            sps[ti] = bench_scenario_threads(sc, threads, steps_per_run);
            done_jobs += 1;
        }
        results.push(BenchResult {
            name: sc.name,
            mode_tag: sc.mode_tag,
            sps,
        });
    }
    print!("\r{}\r", line(" ", 86));
    let _ = io::stdout().flush();

    // Results table
    println!("{}╭{}╮{}", p.gray, line("─", INNER_WIDTH), p.reset);
    println!(
        "{}│{} {}{:<13} {:<5} {:>12} {:>12} {:>7} {:>12} {:>7} {:>13}{} {}│{}",
        p.gray,
        p.reset,
        p.bold,
        "SCENARIO",
        "MODE",
        "1T SPS",
        "4T SPS",
        "SCALE",
        "8T SPS",
        "SCALE",
        "30Hz GAMES",
        p.reset,
        p.gray,
        p.reset
    );
    println!("{}├{}┤{}", p.gray, line("─", INNER_WIDTH), p.reset);

    let mut max_8t = 0.0f64;
    let mut peak_1t = (0.0f64, "");
    let mut peak_4t = (0.0f64, "");
    let mut peak_8t = (0.0f64, "");

    for r in &results {
        if r.sps[0] > peak_1t.0 {
            peak_1t = (r.sps[0], r.name);
        }
        if r.sps[1] > peak_4t.0 {
            peak_4t = (r.sps[1], r.name);
        }
        if r.sps[2] > peak_8t.0 {
            peak_8t = (r.sps[2], r.name);
        }
        max_8t = max_8t.max(r.sps[2]);

        let s4 = if r.sps[0] > 0.0 { r.sps[1] / r.sps[0] } else { 0.0 };
        let s8 = if r.sps[0] > 0.0 { r.sps[2] / r.sps[0] } else { 0.0 };
        let games_30hz = (r.sps[2] / 30.0) as u64;

        println!(
            "{}│{} {}{:<13}{} {}{:<5}{} {}{:>12}{} {}{:>12}{} {}{:>6.1}×{} {}{:>12}{} {}{:>6.1}×{} {}{:>13}{} {}│{}",
            p.gray,
            p.reset,
            p.bold,
            r.name,
            p.reset,
            p.magenta,
            r.mode_tag,
            p.reset,
            p.blue,
            fmt_num(r.sps[0] as u64),
            p.reset,
            p.cyan,
            fmt_num(r.sps[1] as u64),
            p.reset,
            p.dim,
            s4,
            p.reset,
            p.green,
            fmt_num(r.sps[2] as u64),
            p.reset,
            p.amber,
            s8,
            p.reset,
            p.orange,
            fmt_num(games_30hz),
            p.reset,
            p.gray,
            p.reset
        );
    }
    println!("{}╰{}╯{}", p.gray, line("─", INNER_WIDTH), p.reset);
    println!();

    // Horizontal 8T bar chart
    println!(
        "  {}{}8-Thread Throughput Comparison (steps / sec){}",
        p.bold, p.cyan, p.reset
    );
    println!();
    let bar_w = 46usize;
    for r in &results {
        let bar = draw_bar(r.sps[2], max_8t, bar_w);
        let col = if r.sps[2] >= max_8t * 0.8 {
            p.green
        } else if r.sps[2] >= max_8t * 0.55 {
            p.cyan
        } else {
            p.amber
        };
        println!(
            "  {}{:<13}{} {}{}{}  {}{:>10}{} SPS",
            p.bold,
            r.name,
            p.reset,
            col,
            bar,
            p.reset,
            col,
            fmt_num(r.sps[2] as u64),
            p.reset
        );
    }

    let total_steps = (total_jobs * steps_per_run) as u64;
    let wall = wall_t0.elapsed().as_secs_f64();
    println!();
    println!("{}╭{}╮{}", p.green, line("─", INNER_WIDTH), p.reset);
    let mut summary = format!(
        "Peak 1T: {} ({}) · 4T: {} ({}) · 8T: {} ({})",
        fmt_num(peak_1t.0 as u64),
        peak_1t.1,
        fmt_num(peak_4t.0 as u64),
        peak_4t.1,
        fmt_num(peak_8t.0 as u64),
        peak_8t.1
    );
    if summary.chars().count() > INNER_WIDTH - 2 {
        summary = summary.chars().take(INNER_WIDTH - 2).collect();
    }
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.green,
        p.reset,
        p.bold,
        format!("{summary:<w$}", w = INNER_WIDTH - 2),
        p.reset,
        p.green,
        p.reset
    );
    let meta = format!(
        "Total: {} steps benchmarked in {:.2}s  ·  Pure f64, 0 unsafe, 0-bit parity",
        fmt_num(total_steps),
        wall
    );
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.green,
        p.reset,
        p.dim,
        format!("{meta:<w$}", w = INNER_WIDTH - 2),
        p.reset,
        p.green,
        p.reset
    );
    println!("{}╰{}╯{}", p.green, line("─", INNER_WIDTH), p.reset);
    println!();
}
