//! Zero-setup pure-Rust console TUI benchmark for configurable thread tiers (default: 1T / 4T / 8T).
//!
//! All arenas are embedded directly via `include_str!` — no Python, Node.js, or external
//! files required. Clone the repo and run:
//!
//!   cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release
//!
//! Optional flags:
//!   --steps=<N>         total steps per pass (default: 120000)
//!   --passes=<N>        passes per (scenario, thread) to compute median ±% (default: 3)
//!   --threads=1,4,8     comma-separated thread tiers (default: 1,4,8)
//!   --random-movement   use realistic 1–24 tick random press+hold chords
//!   --json=<path>       write structured JSON results to <path>
//!   --no-color          disable ANSI colors (also respects NO_COLOR and non-TTY stdout)

use std::env;
use std::io::{self, IsTerminal, Write};
use std::path::PathBuf;
use std::process::Command;
use std::sync::{Arc, Barrier};
use std::thread;
use std::time::Instant;

mod bench_suite;

use bonk_core::arena_json;
use bonk_core::classic_world::ClassicMode;
use bonk_core::football::{create_football_state, FootballInput, FootballPhysics, FootballPlayer};
use bonk_core::session::{NativeSession, SessionArena, SessionOptions, SessionPlayer};
use bonk_core::spawns::NativeTeam;

const ARENA_SIMPLE: &str = include_str!("bench_arenas/simple.json");
const ARENA_GRAPPLE: &str = include_str!("bench_arenas/grapple.json");
const ARENA_WDB: &str = include_str!("bench_arenas/wdb.json");
const ARENA_HEAVY: &str = include_str!("bench_arenas/heavy.json");

const DEFAULT_STEPS: usize = 120_000;
const DEFAULT_PASSES: usize = 3;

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
    map_desc: &'static str,
    kind: BenchKind,
}

struct TierStat {
    median_sps: f64,
    spread_pct: f64,
}

struct BenchResult {
    name: &'static str,
    mode_tag: &'static str,
    map_desc: &'static str,
    stats: Vec<TierStat>,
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

#[allow(clippy::too_many_arguments)]
fn write_json_report(
    path: &str,
    commit: &str,
    logical_threads: usize,
    steps_per_pass: usize,
    passes: usize,
    random_movement: bool,
    thread_tiers: &[usize],
    results: &[BenchResult],
    wall_secs: f64,
    total_steps: u64,
) -> io::Result<()> {
    if let Some(parent) = std::path::Path::new(path).parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let tiers_json = thread_tiers
        .iter()
        .map(|t| t.to_string())
        .collect::<Vec<_>>()
        .join(", ");
    let mut out = String::new();
    out.push_str("{\n");
    out.push_str(&format!("  \"commit\": \"{}\",\n", json_escape(commit)));
    out.push_str(&format!("  \"os\": \"{}\",\n", json_escape(env::consts::OS)));
    out.push_str(&format!("  \"arch\": \"{}\",\n", json_escape(env::consts::ARCH)));
    out.push_str(&format!("  \"logical_threads\": {logical_threads},\n"));
    out.push_str(&format!("  \"steps_per_pass\": {steps_per_pass},\n"));
    out.push_str(&format!("  \"passes\": {passes},\n"));
    out.push_str(&format!("  \"random_movement\": {random_movement},\n"));
    out.push_str(&format!("  \"total_steps\": {total_steps},\n"));
    out.push_str(&format!("  \"wall_secs\": {wall_secs:.4},\n"));
    out.push_str(&format!("  \"thread_tiers\": [{tiers_json}],\n"));
    out.push_str("  \"results\": [\n");
    for (ri, r) in results.iter().enumerate() {
        let first_sps = r.stats[0].median_sps;
        let us_per_step = if first_sps > 0.0 { 1_000_000.0 / first_sps } else { 0.0 };
        out.push_str("    {\n");
        out.push_str(&format!("      \"name\": \"{}\",\n", json_escape(r.name)));
        out.push_str(&format!("      \"mode\": \"{}\",\n", json_escape(r.mode_tag)));
        out.push_str(&format!("      \"map_desc\": \"{}\",\n", json_escape(r.map_desc)));
        out.push_str(&format!("      \"us_per_step\": {us_per_step:.4},\n"));
        out.push_str("      \"tiers\": [\n");
        for (ti, (&t, st)) in thread_tiers.iter().zip(r.stats.iter()).enumerate() {
            let comma = if ti + 1 < r.stats.len() { "," } else { "" };
            out.push_str(&format!(
                "        {{ \"threads\": {t}, \"median_sps\": {:.2}, \"spread_pct\": {:.2} }}{comma}\n",
                st.median_sps, st.spread_pct
            ));
        }
        out.push_str("      ]\n");
        let comma = if ri + 1 < results.len() { "," } else { "" };
        out.push_str(&format!("    }}{comma}\n"));
    }
    out.push_str("  ]\n");
    out.push_str("}\n");
    std::fs::write(path, out)
}

fn git_short_commit() -> String {
    if let Ok(sha) = env::var("GITHUB_SHA") {
        let trimmed = sha.trim();
        if trimmed.len() >= 7 {
            return trimmed[..7].to_string();
        }
    }
    let out = Command::new("git")
        .args(["rev-parse", "--short", "HEAD"])
        .output();
    match out {
        Ok(o) if o.status.success() => String::from_utf8_lossy(&o.stdout).trim().to_string(),
        _ => "unknown".to_string(),
    }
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

#[inline]
fn next_actions(
    random_movement: bool,
    rng: &mut Rng,
    acts: &mut [u8; 2],
    hold: &mut [i32; 2],
    max_mask: u8,
    tick: usize,
) {
    if random_movement {
        for i in 0..2 {
            if hold[i] <= 0 {
                let r = rng.next_u32();
                acts[i] = (r as u8) & max_mask;
                hold[i] = 1 + ((r >> 12) % 24) as i32;
            }
            hold[i] -= 1;
        }
    } else {
        // Deterministic alternating movement chord for repeatable baseline checks.
        let phase = (tick / 30) % 4;
        acts[0] = match phase {
            0 => 2,
            1 => 2 | 4,
            2 => 1,
            _ => 1 | (max_mask & 32),
        };
        acts[1] = match phase {
            0 => 1,
            1 => 1 | (max_mask & 32),
            2 => 2,
            _ => 2 | 4,
        };
    }
}

fn run_classic_worker(
    arena: SessionArena,
    mode: ClassicMode,
    teams: bool,
    steps: usize,
    base_seed: u64,
    random_movement: bool,
    rl_fast_cull: bool,
    sync: Option<(&Barrier, &Barrier)>,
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
        opts.rl_fast_cull = rl_fast_cull;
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

    for t in 0..200 {
        next_actions(random_movement, &mut rng, &mut acts, &mut hold, max_mask, t);
        session.step_compact(&acts, &mut deaths).expect("warmup step");
        if session.match_complete() {
            seed = seed.wrapping_add(1);
            session = make(seed);
        }
    }

    if let Some((start, _)) = sync {
        start.wait();
    }
    let t0 = Instant::now();
    for t in 0..steps {
        next_actions(random_movement, &mut rng, &mut acts, &mut hold, max_mask, t);
        session.step_compact(&acts, &mut deaths).expect("step");
        if session.match_complete() {
            seed = seed.wrapping_add(1);
            session = make(seed);
        }
    }
    let dt = t0.elapsed().as_secs_f64();
    if let Some((_, end)) = sync {
        end.wait();
    }
    steps as f64 / dt
}

fn run_football_worker(
    steps: usize,
    seed: u32,
    random_movement: bool,
    sync: Option<(&Barrier, &Barrier)>,
) -> f64 {
    let players = vec![
        Some(FootballPlayer { id: 0, team: 2 }),
        Some(FootballPlayer { id: 1, team: 3 }),
    ];
    let mut phys = FootballPhysics::new();
    let mut state = create_football_state(&players, seed).expect("football init");
    let mut rng = Rng::new(seed ^ 0x9e37_79b9);
    let mut acts = [0u8; 2];
    let mut hold = [0i32; 2];
    let mut inputs = [FootballInput::default(); 2];

    for t in 0..200 {
        next_actions(random_movement, &mut rng, &mut acts, &mut hold, 63, t);
        inputs[0] = FootballInput::from_bits(acts[0]);
        inputs[1] = FootballInput::from_bits(acts[1]);
        phys.step_in_place(&mut state, &inputs).expect("warmup step");
    }

    if let Some((start, _)) = sync {
        start.wait();
    }
    let t0 = Instant::now();
    for t in 0..steps {
        next_actions(random_movement, &mut rng, &mut acts, &mut hold, 63, t);
        inputs[0] = FootballInput::from_bits(acts[0]);
        inputs[1] = FootballInput::from_bits(acts[1]);
        phys.step_in_place(&mut state, &inputs).expect("step");
    }
    let dt = t0.elapsed().as_secs_f64();
    if let Some((_, end)) = sync {
        end.wait();
    }
    steps as f64 / dt
}

fn bench_once(
    scenario: &Scenario,
    threads: usize,
    total_steps: usize,
    pass_idx: usize,
    random_movement: bool,
    rl_fast_cull: bool,
) -> f64 {
    let base = total_steps / threads;
    let rem = total_steps - base * threads;
    let pass_seed = 4242 + pass_idx as u64 * 7919;

    let elapsed = match scenario.kind {
        BenchKind::Classic {
            arena_json,
            mode,
            teams,
        } => {
            let parsed = arena_json::parse_session_arena_json(arena_json).expect("parse embedded arena");
            if threads == 1 {
                return run_classic_worker(parsed, mode, teams, total_steps, pass_seed, random_movement, rl_fast_cull, None);
            }
            let start = Arc::new(Barrier::new(threads + 1));
            let end = Arc::new(Barrier::new(threads + 1));
            let handles: Vec<_> = (0..threads)
                .map(|i| {
                    let a = parsed.clone();
                    let s = base + usize::from(i == threads - 1) * rem;
                    let start = Arc::clone(&start);
                    let end = Arc::clone(&end);
                    thread::spawn(move || {
                        run_classic_worker(
                            a,
                            mode,
                            teams,
                            s,
                            pass_seed + i as u64 * 997,
                            random_movement,
                            rl_fast_cull,
                            Some((&start, &end)),
                        )
                    })
                })
                .collect();
            start.wait();
            let t0 = Instant::now();
            end.wait();
            let dt = t0.elapsed().as_secs_f64();
            for h in handles {
                h.join().expect("worker panicked");
            }
            dt
        }
        BenchKind::Football => {
            if threads == 1 {
                return run_football_worker(total_steps, pass_seed as u32, random_movement, None);
            }
            let start = Arc::new(Barrier::new(threads + 1));
            let end = Arc::new(Barrier::new(threads + 1));
            let handles: Vec<_> = (0..threads)
                .map(|i| {
                    let s = base + usize::from(i == threads - 1) * rem;
                    let start = Arc::clone(&start);
                    let end = Arc::clone(&end);
                    thread::spawn(move || {
                        run_football_worker(
                            s,
                            (pass_seed as u32) + i as u32 * 997,
                            random_movement,
                            Some((&start, &end)),
                        )
                    })
                })
                .collect();
            start.wait();
            let t0 = Instant::now();
            end.wait();
            let dt = t0.elapsed().as_secs_f64();
            for h in handles {
                h.join().expect("worker panicked");
            }
            dt
        }
    };
    total_steps as f64 / elapsed
}

fn bench_median(
    scenario: &Scenario,
    threads: usize,
    total_steps: usize,
    passes: usize,
    random_movement: bool,
    rl_fast_cull: bool,
) -> TierStat {
    let mut samples = Vec::with_capacity(passes);
    for p_idx in 0..passes {
        samples.push(bench_once(scenario, threads, total_steps, p_idx, random_movement, rl_fast_cull));
    }
    samples.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let median_sps = samples[samples.len() / 2];
    let min_v = samples[0];
    let max_v = samples[samples.len() - 1];
    let spread_pct = if median_sps > 0.0 {
        50.0 * (max_v - min_v) / median_sps
    } else {
        0.0
    };
    TierStat {
        median_sps,
        spread_pct,
    }
}

fn draw_bar(value: f64, max_val: f64, width: usize) -> String {
    if max_val <= 0.0 || width == 0 {
        return String::new();
    }
    let frac = (value / max_val).clamp(0.0, 1.0);
    let filled = (frac * width as f64).round() as usize;
    let mut s = String::with_capacity(width * 3);
    for i in 0..width {
        s.push(if i < filled { '█' } else { '░' });
    }
    s
}

fn line(ch: &str, n: usize) -> String {
    ch.repeat(n)
}

fn pad_box(content: &str, width: usize) -> String {
    let len = content.chars().count();
    if len >= width {
        content.chars().take(width).collect()
    } else {
        format!("{content}{}", " ".repeat(width - len))
    }
}

fn read_line_trimmed() -> Option<String> {
    let mut buf = String::new();
    match io::stdin().read_line(&mut buf) {
        Ok(0) => None,
        Ok(_) => Some(buf.trim().to_string()),
        Err(_) => None,
    }
}

fn parse_threads_csv(raw: &str) -> Option<Vec<usize>> {
    let parsed: Vec<usize> = raw
        .split(',')
        .filter(|s| !s.trim().is_empty())
        .filter_map(|s| s.trim().parse::<usize>().ok().map(|n| n.max(1)))
        .collect();
    if parsed.is_empty() {
        None
    } else {
        Some(parsed)
    }
}

/// Interactive setup menu shown only on a TTY when no CLI flags are passed.
/// Returns `false` if the user chose to quit.
#[allow(clippy::too_many_arguments)]
fn run_interactive_menu(
    p: &Palette,
    suite: &mut String,
    thread_tiers: &mut Vec<usize>,
    random_movement: &mut bool,
    steps_per_run: &mut usize,
    passes: &mut usize,
    warmup_steps: &mut usize,
    ab_interleaved: &mut bool,
) -> bool {
    let w = 66usize;
    loop {
        let is_real = suite == "real";
        let tiers_str = thread_tiers
            .iter()
            .map(|t| t.to_string())
            .collect::<Vec<_>>()
            .join(",");
        let mode_str = if *random_movement {
            "Random 1-24t hold"
        } else {
            "Steady deterministic"
        };
        let ab_str = if *ab_interleaved { "on (exact vs fast_cull)" } else { "off" };
        println!();
        println!("{}╭{}╮{}", p.cyan, line("─", w), p.reset);
        println!(
            "{}│{}  {}{}{}{}│{}",
            p.cyan,
            p.reset,
            p.bold,
            pad_box("BONK-CORE BENCHMARK SETUP", w - 2),
            p.reset,
            p.cyan,
            p.reset
        );
        println!("{}├{}┤{}", p.cyan, line("─", w), p.reset);
        let rows: Vec<String> = if is_real {
            vec![
                format!("1. Suite             [real (4-tier corpus + replays)]"),
                format!("2. Thread tiers      [{tiers_str}]"),
                format!("3. Passes (median)   [{passes}]"),
                format!("4. Warm-up steps     [{}]", fmt_num(*warmup_steps as u64)),
                format!("5. Interleaved A/B   [{ab_str}]"),
                "6. Run benchmark now".to_string(),
            ]
        } else {
            vec![
                format!("1. Suite             [quick (~18s regression)]"),
                format!("2. Thread tiers      [{tiers_str}]"),
                format!("3. Passes (median)   [{passes}]"),
                format!("4. Movement mode     [{mode_str}]"),
                format!("5. Steps per pass    [{}]", fmt_num(*steps_per_run as u64)),
                "6. Run benchmark now".to_string(),
            ]
        };
        for row in rows {
            println!("{}│{}  {}{}│{}", p.cyan, p.reset, pad_box(&row, w - 2), p.cyan, p.reset);
        }
        println!("{}╰{}╯{}", p.cyan, line("─", w), p.reset);
        print!("  Select 1-6 (Enter to run, q to quit): ");
        let _ = io::stdout().flush();

        let Some(choice) = read_line_trimmed() else {
            return true;
        };
        match choice.as_str() {
            "" | "6" | "r" | "R" => return true,
            "q" | "Q" => return false,
            "1" => {
                *suite = if is_real {
                    "quick".to_string()
                } else {
                    "real".to_string()
                };
            }
            "2" => {
                print!("  Enter thread tiers (e.g. 1,4,8 or 1,4,8,16): ");
                let _ = io::stdout().flush();
                if let Some(raw) = read_line_trimmed() {
                    if let Some(parsed) = parse_threads_csv(&raw) {
                        *thread_tiers = parsed;
                    }
                }
            }
            "3" => {
                print!("  Enter number of passes (e.g. 1, 3, 5): ");
                let _ = io::stdout().flush();
                if let Some(raw) = read_line_trimmed() {
                    if let Ok(n) = raw.parse::<usize>() {
                        if n >= 1 {
                            *passes = n;
                        }
                    }
                }
            }
            "4" if is_real => {
                print!("  Enter warm-up steps (e.g. 200, 500, 1000): ");
                let _ = io::stdout().flush();
                if let Some(raw) = read_line_trimmed() {
                    if let Ok(n) = raw.replace(',', "").parse::<usize>() {
                        *warmup_steps = n;
                    }
                }
            }
            "4" => *random_movement = !*random_movement,
            "5" if is_real => *ab_interleaved = !*ab_interleaved,
            "5" => {
                print!("  Enter steps per pass (e.g. 60000, 120000): ");
                let _ = io::stdout().flush();
                if let Some(raw) = read_line_trimmed() {
                    if let Ok(n) = raw.replace(',', "").parse::<usize>() {
                        if n >= 1 {
                            *steps_per_run = n;
                        }
                    }
                }
            }
            _ => {}
        }
    }
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let is_tty = io::stdout().is_terminal();
    let has_flags = args.len() > 1;
    let mut steps_per_run = DEFAULT_STEPS;
    let mut passes = DEFAULT_PASSES;
    let mut thread_tiers: Vec<usize> = vec![1, 4, 8];
    let mut random_movement = false;
    let mut rl_fast_cull = false;
    let mut use_color = is_tty && env::var_os("NO_COLOR").is_none();
    let mut json_path: Option<String> = None;
    let mut suite = "quick".to_string();
    let mut maps_dir: Option<PathBuf> = None;
    let mut replays_dir: Option<PathBuf> = None;
    let mut replays_per_mode = 15usize;
    let mut warmup_steps = 500usize;
    let mut ab_interleaved = false;
    let mut vecenv_envs = 2048usize;
    let mut vecenv_ticks = 60usize;
    let mut server_ticks = 120usize;

    for arg in &args[1..] {
        if let Some(v) = arg.strip_prefix("--steps=") {
            steps_per_run = v.parse::<usize>().expect("invalid --steps value").max(1);
        } else if let Some(v) = arg.strip_prefix("--passes=") {
            passes = v.parse::<usize>().expect("invalid --passes value").max(1);
        } else if let Some(v) = arg.strip_prefix("--threads=") {
            let parsed: Vec<usize> = v
                .split(',')
                .filter(|s| !s.trim().is_empty())
                .map(|s| s.trim().parse::<usize>().expect("invalid --threads value").max(1))
                .collect();
            assert!(!parsed.is_empty(), "--threads must list at least one thread count");
            thread_tiers = parsed;
        } else if let Some(v) = arg.strip_prefix("--json=") {
            assert!(!v.trim().is_empty(), "--json requires a file path");
            json_path = Some(v.trim().to_string());
        } else if let Some(v) = arg.strip_prefix("--suite=") {
            suite = v.trim().to_string();
        } else if let Some(v) = arg.strip_prefix("--maps-dir=") {
            maps_dir = Some(PathBuf::from(v.trim()));
        } else if let Some(v) = arg.strip_prefix("--replays-dir=") {
            replays_dir = Some(PathBuf::from(v.trim()));
        } else if let Some(v) = arg.strip_prefix("--replays-per-mode=") {
            replays_per_mode = v.parse::<usize>().expect("invalid --replays-per-mode").max(1);
        } else if let Some(v) = arg.strip_prefix("--warmup=") {
            warmup_steps = v.parse::<usize>().expect("invalid --warmup");
        } else if let Some(v) = arg.strip_prefix("--envs=") {
            vecenv_envs = v.parse::<usize>().expect("invalid --envs").max(1);
        } else if let Some(v) = arg.strip_prefix("--vecenv-ticks=") {
            vecenv_ticks = v.parse::<usize>().expect("invalid --vecenv-ticks").max(1);
        } else if let Some(v) = arg.strip_prefix("--server-ticks=") {
            server_ticks = v.parse::<usize>().expect("invalid --server-ticks").max(1);
        } else if arg == "--ab" {
            ab_interleaved = true;
        } else if arg == "--random-movement" {
            random_movement = true;
        } else if arg == "--rl-fast-cull" {
            rl_fast_cull = true;
        } else if arg == "--no-color" {
            use_color = false;
        } else if arg == "--help" || arg == "-h" {
            println!("Usage: cargo run --manifest-path rust/Cargo.toml -p bonk-core --features json --example bench --release [-- OPTIONS]");
            println!("Options:");
            println!("  --suite=quick|real  benchmark suite (default: quick)");
            println!("  --steps=<N>         steps per pass (default: {DEFAULT_STEPS})");
            println!("  --passes=<N>        median passes per tier (default: {DEFAULT_PASSES})");
            println!("  --threads=1,4,8     comma-separated thread counts (default: 1,4,8)");
            println!("  --warmup=<N>        warm-up steps discarded before timing (default: 500)");
            println!("  --ab                interleave exact vs rl_fast_cull passes (--suite=real)");
            println!("  --maps-dir=<path>   normalized map corpus dir from export-bench-corpus.ts");
            println!("  --replays-dir=<p>   real Bonkverse replays dir for Tier 2");
            println!("  --replays-per-mode=<N>  replays per mode in Tier 2 (default: 15)");
            println!("  --envs=<N>          VecEnv count in Tier 3 (default: 2048)");
            println!("  --vecenv-ticks=<N>  ticks per VecEnv pass (default: 60)");
            println!("  --server-ticks=<N>  ticks per Tier 4 capacity probe (default: 120)");
            println!("  --random-movement   use 1-24 tick random press+hold chords");
            println!("  --rl-fast-cull      enable opt-in RL fast culling (skips abort_cross/hits2)");
            println!("  --json=<path>       write structured JSON results to <path>");
            println!("  --no-color          disable ANSI colors");
            return;
        }
    }

    let p = Palette::new(use_color);
    if is_tty && !has_flags && io::stdin().is_terminal() {
        if !run_interactive_menu(
            &p,
            &mut suite,
            &mut thread_tiers,
            &mut random_movement,
            &mut steps_per_run,
            &mut passes,
            &mut warmup_steps,
            &mut ab_interleaved,
        ) {
            return;
        }
    }

    if suite == "real" {
        let fallback = [
            ("simple", "light", ARENA_SIMPLE),
            ("grapple", "light", ARENA_GRAPPLE),
            ("wdb", "typical", ARENA_WDB),
            ("heavy_97fx", "heavy", ARENA_HEAVY),
        ];
        let cfg = bench_suite::SuiteConfig {
            maps_dir,
            replays_dir,
            replays_per_mode,
            thread_tiers,
            warmup_steps,
            passes,
            ab_interleaved,
            vecenv_envs,
            vecenv_ticks,
            server_ticks,
            json_path,
            rl_fast_cull,
            use_color,
        };
        bench_suite::run_real_suite(&cfg, &fallback);
        return;
    }
    let logical = thread::available_parallelism().map(|n| n.get()).unwrap_or(1);
    let commit = git_short_commit();
    let max_tier = *thread_tiers.last().unwrap();

    // Dynamic inner width so every thread tier fits with crisp right borders.
    let inner_width = (1 + 13 + 1 + 4 + 1 + 16 + 1 + 9 + thread_tiers.len() * 19 + 1).max(108);

    let scenarios = [
        Scenario {
            name: "simple_b",
            mode_tag: "b",
            map_desc: "simple (1fx)",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Classic, teams: false },
        },
        Scenario {
            name: "simple_bs",
            mode_tag: "bs",
            map_desc: "simple (1fx)",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Simple, teams: false },
        },
        Scenario {
            name: "grapple_sp",
            mode_tag: "sp",
            map_desc: "grapple (1fx)",
            kind: BenchKind::Classic { arena_json: ARENA_GRAPPLE, mode: ClassicMode::Grapple, teams: false },
        },
        Scenario {
            name: "simple_ar",
            mode_tag: "ar",
            map_desc: "simple (1fx)",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Arrow, teams: false },
        },
        Scenario {
            name: "simple_ard",
            mode_tag: "ard",
            map_desc: "simple (1fx)",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::ArrowDeath, teams: false },
        },
        Scenario {
            name: "simple_v",
            mode_tag: "v",
            map_desc: "simple (1fx)",
            kind: BenchKind::Classic { arena_json: ARENA_SIMPLE, mode: ClassicMode::Vtol, teams: false },
        },
        Scenario {
            name: "wdb_sp_teams",
            mode_tag: "sp",
            map_desc: "wdb (18fx,9b)",
            kind: BenchKind::Classic { arena_json: ARENA_WDB, mode: ClassicMode::Grapple, teams: true },
        },
        Scenario {
            name: "heavy_97fx",
            mode_tag: "b",
            map_desc: "map_58 (97fx)",
            kind: BenchKind::Classic { arena_json: ARENA_HEAVY, mode: ClassicMode::Classic, teams: false },
        },
        Scenario {
            name: "football_f",
            mode_tag: "f",
            map_desc: "pitch (built-in)",
            kind: BenchKind::Football,
        },
    ];

    let total_jobs = scenarios.len() * thread_tiers.len();
    let wall_t0 = Instant::now();
    let tiers_label = thread_tiers
        .iter()
        .map(|t| format!("{t}T"))
        .collect::<Vec<_>>()
        .join(" / ");
    let input_mode = if random_movement {
        if rl_fast_cull { "random 1-24t hold · rl-fast-cull" } else { "random 1-24t hold" }
    } else if rl_fast_cull {
        "steady deterministic · rl-fast-cull"
    } else {
        "steady deterministic"
    };

    println!();
    println!("{}╭{}╮{}", p.cyan, line("─", inner_width), p.reset);
    let title = format!("BONK-CORE · RUST PHYSICS BENCHMARK ({tiers_label}) · commit {commit}");
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.cyan,
        p.reset,
        p.bold,
        pad_box(&title, inner_width - 2),
        p.reset,
        p.cyan,
        p.reset
    );
    let sub = format!(
        "{}-thread host ({}-{}) · {} steps × {} passes (median) · {}",
        logical,
        env::consts::OS,
        env::consts::ARCH,
        fmt_num(steps_per_run as u64),
        passes,
        input_mode
    );
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.cyan,
        p.reset,
        p.dim,
        pad_box(&sub, inner_width - 2),
        p.reset,
        p.cyan,
        p.reset
    );
    println!("{}╰{}╯{}", p.cyan, line("─", inner_width), p.reset);
    println!();

    let mut results = Vec::with_capacity(scenarios.len());
    let mut done_jobs = 0usize;

    for sc in &scenarios {
        let mut stats = Vec::with_capacity(thread_tiers.len());
        for &threads in &thread_tiers {
            if is_tty {
                let bar = draw_bar(done_jobs as f64, total_jobs as f64, 24);
                print!(
                    "\r  {}[{}]{}  {}{:>2}/{:<2}{}  Running {}{:<13}{} @ {}{}T{} ({} passes) ...   ",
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
                    p.reset,
                    passes
                );
                let _ = io::stdout().flush();
            }
            stats.push(bench_median(sc, threads, steps_per_run, passes, random_movement, rl_fast_cull));
            done_jobs += 1;
        }
        results.push(BenchResult {
            name: sc.name,
            mode_tag: sc.mode_tag,
            map_desc: sc.map_desc,
            stats,
        });
    }
    if is_tty {
        print!("\r{}\r", line(" ", inner_width));
        let _ = io::stdout().flush();
    }

    // Build header row dynamically
    let mut header = format!(" {:<13} {:<4} {:<16} {:>9}", "SCENARIO", "MODE", "MAP", "us/step");
    for &t in &thread_tiers {
        let lbl = format!("{t}T SPS (±%)");
        header.push_str(&format!(" {:>18}", lbl));
    }
    println!("{}╭{}╮{}", p.gray, line("─", inner_width), p.reset);
    println!(
        "{}│{}{}{}{}{}│{}",
        p.gray,
        p.reset,
        p.bold,
        pad_box(&header, inner_width),
        p.reset,
        p.gray,
        p.reset
    );
    println!("{}├{}┤{}", p.gray, line("─", inner_width), p.reset);

    let mut max_top_sps = 0.0f64;
    let mut peak_first = (0.0f64, "");
    let mut peak_last = (0.0f64, "");

    for r in &results {
        let first_sps = r.stats[0].median_sps;
        let last_sps = r.stats.last().unwrap().median_sps;
        if first_sps > peak_first.0 {
            peak_first = (first_sps, r.name);
        }
        if last_sps > peak_last.0 {
            peak_last = (last_sps, r.name);
        }
        max_top_sps = max_top_sps.max(last_sps);

        let us_per_step = if first_sps > 0.0 { 1_000_000.0 / first_sps } else { 0.0 };
        let mut plain_row = format!(
            " {:<13} {:<4} {:<16} {:>9.2}",
            r.name, r.mode_tag, r.map_desc, us_per_step
        );
        for st in &r.stats {
            let cell = format!("{} ±{:>2.0}%", fmt_num(st.median_sps as u64), st.spread_pct.min(99.0));
            plain_row.push_str(&format!(" {:>18}", cell));
        }

        if use_color {
            print!(
                "{}│{} {}{:<13}{} {}{:<4}{} {}{:<16}{} {}{:>9.2}{}",
                p.gray,
                p.reset,
                p.bold,
                r.name,
                p.reset,
                p.magenta,
                r.mode_tag,
                p.reset,
                p.dim,
                r.map_desc,
                p.reset,
                p.blue,
                us_per_step,
                p.reset
            );
            for (ti, st) in r.stats.iter().enumerate() {
                let col = if ti + 1 == r.stats.len() { p.green } else { p.cyan };
                let cell = format!("{} ±{:>2.0}%", fmt_num(st.median_sps as u64), st.spread_pct.min(99.0));
                print!(" {}{:>18}{}", col, cell, p.reset);
            }
            let used = plain_row.chars().count();
            if used < inner_width {
                print!("{}", " ".repeat(inner_width - used));
            }
            println!("{}│{}", p.gray, p.reset);
        } else {
            println!("{}│{}{}│{}", p.gray, pad_box(&plain_row, inner_width), p.gray, p.reset);
        }
    }
    println!("{}╰{}╯{}", p.gray, line("─", inner_width), p.reset);
    println!();

    // Horizontal bar chart for the highest thread tier
    println!(
        "  {}{}{}-Thread Median Throughput (steps / sec & 30Hz games){}",
        p.bold, p.cyan, max_tier, p.reset
    );
    println!();
    let bar_w = 42usize;
    for r in &results {
        let top = r.stats.last().unwrap().median_sps;
        let games = (top / 30.0) as u64;
        let bar = draw_bar(top, max_top_sps, bar_w);
        let col = if top >= max_top_sps * 0.8 {
            p.green
        } else if top >= max_top_sps * 0.45 {
            p.cyan
        } else {
            p.amber
        };
        println!(
            "  {}{:<13}{} {}{}{}  {}{:>10}{} SPS  {}({:>7} games){}",
            p.bold,
            r.name,
            p.reset,
            col,
            bar,
            p.reset,
            col,
            fmt_num(top as u64),
            p.reset,
            p.orange,
            fmt_num(games),
            p.reset
        );
    }

    let total_steps = (total_jobs * passes * steps_per_run) as u64;
    let wall = wall_t0.elapsed().as_secs_f64();
    println!();
    println!("{}╭{}╮{}", p.green, line("─", inner_width), p.reset);
    let total_m = total_steps as f64 / 1_000_000.0;
    let summary = format!(
        "{}T peak: {} ({}) · {}T peak: {} ({}) · {:.2}M steps / {:.2}s",
        thread_tiers[0],
        fmt_num(peak_first.0 as u64),
        peak_first.1,
        max_tier,
        fmt_num(peak_last.0 as u64),
        peak_last.1,
        total_m,
        wall
    );
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.green,
        p.reset,
        p.bold,
        pad_box(&summary, inner_width - 2),
        p.reset,
        p.green,
        p.reset
    );
    let meta = format!(
        "Pure IEEE-754 f64 · 0 unsafe · 0-bit parity · commit {commit} · {input_mode}"
    );
    println!(
        "{}│{}  {}{}{}{}│{}",
        p.green,
        p.reset,
        p.dim,
        pad_box(&meta, inner_width - 2),
        p.reset,
        p.green,
        p.reset
    );
    println!("{}╰{}╯{}", p.green, line("─", inner_width), p.reset);
    println!();

    if let Some(ref out_path) = json_path {
        write_json_report(
            out_path,
            &commit,
            logical,
            steps_per_run,
            passes,
            random_movement,
            &thread_tiers,
            &results,
            wall,
            total_steps,
        )
        .expect("failed to write JSON benchmark report");
        println!("  Wrote JSON benchmark report to {out_path}");
    }
}
