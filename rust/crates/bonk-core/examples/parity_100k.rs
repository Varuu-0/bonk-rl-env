//! 100,000-step bit-exact parity stress test (Rust vs TS FNV-1a 64-bit hashes over raw IEEE-754 bytes).
//!
//! Run after generating `scratch/parity_100k.json`:
//!   cargo run --manifest-path rust/Cargo.toml -p bonk-core --release --example parity_100k -- <path-to-json>

use std::collections::HashMap;
use std::env;
use std::fs;
use std::time::Instant;

use bonk_core::classic_world::ClassicMode;
use bonk_core::football::{
    create_football_state, FootballInput, FootballPhysics, FootballPlayer,
};
use bonk_core::map_state::{
    AuthoredCapZone, DistanceJointData, JointCommon, NativeBody, NativeBodyType,
    NativeConstantForce, NativeFixture, NativeForceZone, NativeJoint, NativeMapPhysics,
    NativeShape, NativeShapeBox, NativeShapeChain, NativeShapeCircle, NativeShapePolygon,
    NativeSurface, PrismaticJointData, RevoluteJointData,
};
use bonk_core::session::{
    DynamicArena, NativeSession, SessionArena, SessionOptions, SessionPlayer, StaticArenaSettings,
};
use bonk_core::spawns::{NativeSpawn, NativeTeam};

#[path = "../tests/common/mod.rs"]
mod common;
use common::{parse_json, Json};

const FNV_OFFSET: u64 = 0xcbf2_9ce4_8422_2325;
const FNV_PRIME: u64 = 0x0100_0000_01b3;

struct Hasher {
    h: u64,
}

impl Hasher {
    fn new() -> Self {
        Self { h: FNV_OFFSET }
    }
    #[inline]
    fn u8(&mut self, b: u8) {
        self.h = (self.h ^ b as u64).wrapping_mul(FNV_PRIME);
    }
    #[inline]
    fn f64(&mut self, v: f64) {
        for b in v.to_bits().to_le_bytes() {
            self.u8(b);
        }
    }
    #[inline]
    fn i32(&mut self, v: i32) {
        for b in v.to_le_bytes() {
            self.u8(b);
        }
    }
    #[inline]
    fn u64(&mut self, v: u64) {
        for b in v.to_le_bytes() {
            self.u8(b);
        }
    }
    #[inline]
    fn bool(&mut self, v: bool) {
        self.u8(if v { 1 } else { 0 });
    }
    fn hex(&self) -> String {
        format!("{:016x}", self.h)
    }
}

fn next_rand(s: &mut u32) -> u32 {
    let mut x = *s as i32;
    x ^= x << 13;
    x ^= ((x as u32) >> 17) as i32;
    x ^= x << 5;
    *s = x as u32;
    *s
}

fn opt_f64(j: &Json, key: &str, default: f64) -> f64 {
    match j.get(key) {
        Some(v) if !v.is_null() => v.as_f64(),
        _ => default,
    }
}
fn opt_bool(j: &Json, key: &str, default: bool) -> bool {
    match j.get(key) {
        Some(v) if !v.is_null() => v.as_bool(),
        _ => default,
    }
}
fn opt_i32(j: &Json, key: &str, default: i32) -> i32 {
    opt_f64(j, key, default as f64) as i32
}
fn parse_vec2(j: &Json) -> [f64; 2] {
    let a = j.as_arr();
    [a[0].as_f64(), a[1].as_f64()]
}
fn parse_team(v: i64) -> NativeTeam {
    match v {
        0 => NativeTeam::Spectator,
        1 => NativeTeam::Ffa,
        2 => NativeTeam::Red,
        3 => NativeTeam::Blue,
        4 => NativeTeam::Green,
        5 => NativeTeam::Yellow,
        other => panic!("unexpected team {other}"),
    }
}
fn parse_joint_common(d: &Json) -> JointCommon {
    JointCommon {
        cc: opt_bool(d, "cc", false),
        bf: opt_f64(d, "bf", 0.0),
        dl: d.get("dl").and_then(|v| if v.is_null() { None } else { Some(v.as_bool()) }),
    }
}
fn parse_physics(j: &Json) -> NativeMapPhysics {
    let ftu = j.get("ftu").and_then(|v| if v.is_null() { None } else { Some(v.as_i64() as i32) });
    let ppm = j.req("ppm").as_f64();
    let shapes = j.req("shapes").as_arr().iter().map(|s| {
        if s.is_null() { return None; }
        let c = parse_vec2(s.req("c"));
        let a = opt_f64(s, "a", 0.0);
        let sk = opt_bool(s, "sk", false);
        Some(match s.req("type").as_str() {
            "bx" => NativeShape::Box(NativeShapeBox { w: s.req("w").as_f64(), h: s.req("h").as_f64(), c, a, sk }),
            "ci" => NativeShape::Circle(NativeShapeCircle { r: s.req("r").as_f64(), c, a, sk }),
            "po" => NativeShape::Polygon(NativeShapePolygon { v: s.req("v").as_arr().iter().map(parse_vec2).collect(), c, a, s: opt_f64(s, "s", 1.0), sk }),
            "ch" => NativeShape::Chain(NativeShapeChain { v: s.req("v").as_arr().iter().map(parse_vec2).collect(), c, a, s: opt_f64(s, "s", 1.0), l: opt_bool(s, "l", false), sk }),
            other => panic!("unknown shape {other}"),
        })
    }).collect();
    let fixtures = j.req("fixtures").as_arr().iter().map(|f| {
        if f.is_null() { return None; }
        Some(NativeFixture {
            sh: f.req("sh").as_usize(),
            n: f.get("n").map(|v| v.as_str().to_string()).unwrap_or_default(),
            fr: f.get("fr").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) }),
            fp: f.get("fp").and_then(|v| if v.is_null() { None } else { Some(v.as_bool()) }),
            re: f.get("re").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) }),
            de: f.get("de").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) }),
            f: opt_i32(f, "f", 0) as u32,
            d: opt_bool(f, "d", false),
            np: opt_bool(f, "np", false),
            ng: opt_bool(f, "ng", false),
            ig: opt_bool(f, "ig", false),
        })
    }).collect();
    let bodies = j.req("bodies").as_arr().iter().map(|b| {
        if b.is_null() { return None; }
        let s = b.req("s");
        let body_type = match s.req("type").as_str() {
            "s" => NativeBodyType::Static,
            "k" => NativeBodyType::Kinematic,
            "d" => NativeBodyType::Dynamic,
            other => panic!("unknown body {other}"),
        };
        let cf = b.req("cf");
        let fz = b.req("fz");
        Some(NativeBody {
            s: NativeSurface {
                body_type,
                n: s.get("n").map(|v| v.as_str().to_string()).unwrap_or_default(),
                fric: opt_f64(s, "fric", 0.3),
                fricp: opt_bool(s, "fricp", false),
                re: opt_f64(s, "re", 0.8),
                de: opt_f64(s, "de", 1.0),
                ld: opt_f64(s, "ld", 0.0),
                ad: opt_f64(s, "ad", 0.0),
                fr: opt_bool(s, "fr", false),
                bu: opt_bool(s, "bu", false),
                f_c: opt_i32(s, "f_c", 1) as u16,
                f_p: opt_bool(s, "f_p", true),
                f_1: opt_bool(s, "f_1", true),
                f_2: opt_bool(s, "f_2", true),
                f_3: opt_bool(s, "f_3", true),
                f_4: opt_bool(s, "f_4", true),
            },
            p: parse_vec2(b.req("p")),
            a: b.req("a").as_f64(),
            lv: parse_vec2(b.req("lv")),
            av: b.req("av").as_f64(),
            cf: NativeConstantForce { x: opt_f64(cf, "x", 0.0), y: opt_f64(cf, "y", 0.0), ct: opt_f64(cf, "ct", 0.0), w: opt_bool(cf, "w", true) },
            fz: NativeForceZone { on: opt_bool(fz, "on", false), x: opt_f64(fz, "x", 0.0), y: opt_f64(fz, "y", 0.0), d: opt_bool(fz, "d", false), p: opt_bool(fz, "p", false), a: opt_bool(fz, "a", false), t: opt_i32(fz, "t", 0), cf: opt_f64(fz, "cf", 0.0) },
            fx: b.req("fx").as_arr().iter().map(|v| v.as_usize()).collect(),
        })
    }).collect();
    let joints = j.req("joints").as_arr().iter().map(|jn| {
        if jn.is_null() { return None; }
        Some(match jn.req("type").as_str() {
            "rv" => {
                let d = jn.req("d");
                NativeJoint::Revolute {
                    ba: jn.req("ba").as_i64() as i32, bb: jn.req("bb").as_i64() as i32,
                    aa: parse_vec2(jn.req("aa")), ab: parse_vec2(jn.req("ab")), ra: opt_f64(jn, "ra", 0.0),
                    d: RevoluteJointData { common: parse_joint_common(d), la: opt_f64(d, "la", 0.0), ua: opt_f64(d, "ua", 0.0), mmt: opt_f64(d, "mmt", 0.0), ms: opt_f64(d, "ms", 0.0), el: opt_bool(d, "el", false), em: opt_bool(d, "em", false) },
                }
            }
            "p" => {
                let d = jn.req("d");
                NativeJoint::Prismatic {
                    ba: jn.req("ba").as_i64() as i32, bb: jn.req("bb").as_i64() as i32,
                    aa: parse_vec2(jn.req("aa")), ab: parse_vec2(jn.req("ab")), axa: parse_vec2(jn.req("axa")), cs: opt_i32(jn, "cs", 0),
                    d: PrismaticJointData { common: parse_joint_common(d), lt: opt_f64(d, "lt", 0.0), ut: opt_f64(d, "ut", 0.0), mmf: opt_f64(d, "mmf", 0.0), ms: opt_f64(d, "ms", 0.0), el: opt_bool(d, "el", false), em: opt_bool(d, "em", false), cd: opt_bool(d, "cd", false) },
                }
            }
            "d" => {
                let d = jn.req("d");
                NativeJoint::Distance {
                    ba: jn.req("ba").as_i64() as i32, bb: jn.req("bb").as_i64() as i32,
                    aa: parse_vec2(jn.req("aa")), ab: parse_vec2(jn.req("ab")), len: jn.req("len").as_f64(),
                    d: DistanceJointData { common: parse_joint_common(d), fh: opt_f64(d, "fh", 0.0), dr: opt_f64(d, "dr", 0.0) },
                }
            }
            "lpj" => NativeJoint::LinearPath {
                ba: jn.req("ba").as_i64() as i32, bb: jn.req("bb").as_i64() as i32,
                pax: jn.req("pax").as_f64(), pay: jn.req("pay").as_f64(), pa: jn.req("pa").as_f64(),
                pf: jn.req("pf").as_f64(), pms: jn.req("pms").as_f64(), plen: jn.req("plen").as_f64(),
                d: parse_joint_common(jn.req("d")),
            },
            "lsj" => NativeJoint::LinearSpring {
                ba: jn.req("ba").as_i64() as i32, bb: jn.req("bb").as_i64() as i32,
                sax: jn.req("sax").as_f64(), say: jn.req("say").as_f64(),
                sf: jn.req("sf").as_f64(), slen: jn.req("slen").as_f64(),
                d: parse_joint_common(jn.req("d")),
            },
            "g" => NativeJoint::Gear { ja: jn.req("ja").as_usize(), jb: jn.req("jb").as_usize(), r: jn.req("r").as_f64() },
            other => panic!("unknown joint {other}"),
        })
    }).collect();
    let bro = j.req("bro").as_arr().iter().map(|v| v.as_usize()).collect();
    let ss = j.get("ss").map(|a| a.as_arr().iter().map(|p| { let r = p.as_arr(); (r[0].as_usize(), r[1].as_f64()) }).collect()).unwrap_or_default();
    NativeMapPhysics { ftu, ppm, shapes, fixtures, bodies, joints, bro, ss }
}

fn parse_dynamic_arena(j: &Json) -> DynamicArena {
    let s = j.req("settings");
    let spawns = j.req("spawns").as_arr().iter().map(|sp| NativeSpawn {
        x: sp.req("x").as_f64(), y: sp.req("y").as_f64(), xv: sp.req("xv").as_f64(), yv: sp.req("yv").as_f64(),
        priority: sp.req("priority").as_i64(), ffa: sp.req("ffa").as_bool(),
        red: sp.req("red").as_bool(), blue: sp.req("blue").as_bool(), green: sp.req("green").as_bool(), yellow: sp.req("yellow").as_bool(),
    }).collect();
    let cap_zones = j.get("capZones").map(|a| a.as_arr().iter().map(|cz| AuthoredCapZone {
        i: cz.req("i").as_usize(), ty: cz.req("ty").as_i64() as i32, l: cz.req("l").as_f64(),
    }).collect()).unwrap_or_default();
    DynamicArena {
        ppm: j.req("ppm").as_f64(),
        settings: StaticArenaSettings {
            respawn: s.req("respawn").as_bool(),
            no_collision: s.req("noCollision").as_bool(),
            fly: s.req("fly").as_bool(),
            quality: s.req("quality").as_i64() as u8,
        },
        spawns,
        physics: parse_physics(j.req("physics")),
        cap_zones,
    }
}

fn main() {
    let path = env::args().nth(1).expect("pass path to parity_100k.json");
    let text = fs::read_to_string(&path).expect("failed to read parity_100k.json");
    let root = parse_json(&text);
    let t0 = Instant::now();
    let mut total_steps = 0usize;
    let mut failures = 0usize;

    for sp in root.req("sessions").as_arr() {
        let name = sp.req("name").as_str();
        let mode_str = sp.req("mode").as_str();
        let mode = ClassicMode::from_code(mode_str).unwrap();
        let arena = parse_dynamic_arena(sp.req("arena"));
        let players: Vec<SessionPlayer> = sp.req("players").as_arr().iter().map(|p| SessionPlayer {
            id: p.req("id").as_u64() as u32,
            team: parse_team(p.req("team").as_i64()),
            spectator: opt_bool(p, "spectator", false),
            balance: opt_i32(p, "balance", 0),
        }).collect();
        let mut opts = SessionOptions::new(SessionArena::Dynamic(arena), players, sp.req("seed").as_u64());
        opts.mode = mode;
        opts.teams_enabled = sp.req("teamsEnabled").as_bool();
        opts.rounds_to_win = sp.req("roundsToWin").as_i64() as i32;
        opts.countdown_ticks = sp.req("countdownTicks").as_i64() as i32;

        let mut session = NativeSession::new(opts).expect("session init");
        let mut rng = sp.req("inputSeed").as_u64() as u32;
        let max_mask: u8 = if matches!(mode, ClassicMode::Grapple | ClassicMode::Arrow | ClassicMode::ArrowDeath) { 63 } else { 31 };
        let steps = sp.req("steps").as_usize();
        let mut cp_map: HashMap<usize, &str> = HashMap::new();
        for cp in sp.req("checkpoints").as_arr() {
            cp_map.insert(cp.req("tick").as_usize(), cp.req("hash").as_str());
        }
        let mut h = Hasher::new();
        let mut inputs = HashMap::with_capacity(2);
        let mut first_fail: Option<(usize, String, String)> = None;

        for t in 0..steps {
            inputs.insert(0, (next_rand(&mut rng) & max_mask as u32) as u8);
            inputs.insert(1, (next_rand(&mut rng) & max_mask as u32) as u8);
            let st = session.step(&inputs).expect("step ok");
            h.u64(st.tick);
            h.i32(st.ftu);
            h.i32(st.fte);
            h.u64(st.rc);
            for i in 0..2 {
                match st.discs.get(i).and_then(|d| d.as_ref()) {
                    None => h.bool(false),
                    Some(d) => {
                        h.bool(true);
                        h.f64(d.x); h.f64(d.y); h.f64(d.xv); h.f64(d.yv);
                        h.f64(d.angle); h.f64(d.angular_velocity); h.f64(d.energy);
                        h.i32(d.ds); h.f64(d.da); h.i32(d.vt); h.i32(d.lhid); h.i32(d.lht); h.bool(d.ni);
                        match d.swing {
                            Some(sw) => { h.bool(true); h.i32(sw.b as i32); h.f64(sw.p[0]); h.f64(sw.p[1]); h.f64(sw.l); }
                            None => h.bool(false),
                        }
                    }
                }
            }
            for b in &st.physics.bodies {
                match b {
                    None => h.bool(false),
                    Some(body) => {
                        h.bool(true);
                        h.f64(body.p[0]); h.f64(body.p[1]); h.f64(body.a);
                        h.f64(body.lv[0]); h.f64(body.lv[1]); h.f64(body.av);
                    }
                }
            }
            h.i32(st.projectiles.len() as i32);
            for p in &st.projectiles {
                match p {
                    None => h.bool(false),
                    Some(pr) => {
                        h.bool(true);
                        h.f64(pr.x); h.f64(pr.y); h.f64(pr.xv); h.f64(pr.yv);
                        h.f64(pr.a); h.f64(pr.av); h.i32(pr.fte);
                    }
                }
            }
            if let Some(&exp_h) = cp_map.get(&t) {
                let got_h = h.hex();
                if got_h != exp_h && first_fail.is_none() {
                    first_fail = Some((t, got_h, exp_h.to_string()));
                }
            }
        }
        let final_h = h.hex();
        let exp_final = sp.req("finalHash").as_str();
        if final_h == exp_final {
            println!("[RS] {name:<14} steps={steps:<6} EXACT (0-bit diff, hash={final_h})");
        } else {
            failures += 1;
            println!("[RS] {name:<14} steps={steps:<6} MISMATCH got={final_h} exp={exp_final} first_cp={first_fail:?}");
        }
        total_steps += steps;
    }

    // Football 15,000 steps.
    let fb = root.req("football");
    let fb_steps = fb.req("steps").as_usize();
    let f_players = vec![
        Some(FootballPlayer { id: 0, team: 3 }),
        Some(FootballPlayer { id: 1, team: 2 }),
        Some(FootballPlayer { id: 2, team: 3 }),
        Some(FootballPlayer { id: 3, team: 2 }),
    ];
    let mut f_state = create_football_state(&f_players, fb.req("seed").as_u64() as u32).unwrap();
    f_state.ftu = 2;
    f_state.rc = Some(0);
    let mut fp = FootballPhysics::new();
    let mut f_rng = fb.req("inputSeed").as_u64() as u32;
    let mut fh = Hasher::new();
    let mut f_cp: HashMap<usize, &str> = HashMap::new();
    for cp in fb.req("checkpoints").as_arr() {
        f_cp.insert(cp.req("tick").as_usize(), cp.req("hash").as_str());
    }
    let mut f_fail: Option<(usize, String, String)> = None;
    let mut f_inputs = HashMap::with_capacity(4);
    for t in 0..fb_steps {
        for i in 0..4 {
            f_inputs.insert(i, FootballInput::from_bits((next_rand(&mut f_rng) & 63) as u8));
        }
        f_state = fp.step(&f_state, &f_inputs).expect("football step ok");
        fh.i32(f_state.ftu);
        fh.i32(f_state.fte);
        fh.i32(f_state.lscr);
        for i in 0..4 { fh.f64(f_state.scores[i]); }
        fh.f64(f_state.ball.x); fh.f64(f_state.ball.y); fh.f64(f_state.ball.xv); fh.f64(f_state.ball.yv);
        for i in 0..4 {
            let d = f_state.discs[i].unwrap();
            fh.f64(d.x); fh.f64(d.y); fh.f64(d.xv); fh.f64(d.yv); fh.bool(d.kick_ready);
        }
        fh.i32(f_state.sts.len() as i32);
        for s in &f_state.sts {
            fh.i32(s.f);
            fh.f64(s.v.unwrap_or(-999.0));
        }
        if let Some(&exp_h) = f_cp.get(&t) {
            let got_h = fh.hex();
            if got_h != exp_h && f_fail.is_none() {
                f_fail = Some((t, got_h, exp_h.to_string()));
            }
        }
    }
    let f_final = fh.hex();
    let f_exp = fb.req("finalHash").as_str();
    if f_final == f_exp {
        println!("[RS] {:<14} steps={fb_steps:<6} EXACT (0-bit diff, hash={f_final})", "football_f");
    } else {
        failures += 1;
        println!("[RS] {:<14} steps={fb_steps:<6} MISMATCH got={f_final} exp={f_exp} first_cp={f_fail:?}", "football_f");
    }
    total_steps += fb_steps;

    println!(
        "\nTOTAL: {} steps checked in {:.2}s — {} failures",
        total_steps,
        t0.elapsed().as_secs_f64(),
        failures
    );
    if failures > 0 {
        std::process::exit(1);
    }
}
