//! Phase 4 parity & session lifecycle suite: compares `bonk-core::session::NativeSession`
//! bit-for-bit against TS `createNativeSession` traces in `validation/rust/session_traces.json`,
//! plus unit tests for input validation, disposal, and checkpoint save/restore.

use std::collections::HashMap;
use std::path::PathBuf;

use bonk_core::classic_world::{ClassicMode, PhysicsDisc, PhysicsProjectile};
use bonk_core::map_state::{
    AuthoredCapZone, CapZoneState, DistanceJointData, JointCommon, NativeBody, NativeBodyType,
    NativeConstantForce, NativeFixture, NativeForceZone, NativeJoint, NativeMapPhysics,
    NativeShape, NativeShapeBox, NativeShapeChain, NativeShapeCircle, NativeShapePolygon,
    NativeSurface, PrismaticJointData, RevoluteJointData,
};
use bonk_core::session::{
    DiscDeath, DynamicArena, NativeSession, RoundResult, SessionArena, SessionError,
    SessionEvents, SessionOptions, SessionPhase, SessionPlayer, SessionSnapshot, StaticArena,
    StaticArenaSettings, StaticPlatform, StaticPlatformShape, StaticPlatformTransform,
};
use bonk_core::spawns::{NativeSpawn, NativeTeam};

mod common;
use common::{parse_json, Json};

fn fixture_path(name: &str) -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../../validation/rust")
        .join(name)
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

fn parse_spawns(j: &Json) -> Vec<NativeSpawn> {
    j.as_arr()
        .iter()
        .map(|s| NativeSpawn {
            x: s.req("x").as_f64(),
            y: s.req("y").as_f64(),
            xv: s.req("xv").as_f64(),
            yv: s.req("yv").as_f64(),
            priority: s.req("priority").as_i64(),
            ffa: s.req("ffa").as_bool(),
            red: s.req("red").as_bool(),
            blue: s.req("blue").as_bool(),
            green: s.req("green").as_bool(),
            yellow: s.req("yellow").as_bool(),
        })
        .collect()
}

fn parse_settings(j: &Json) -> StaticArenaSettings {
    StaticArenaSettings {
        respawn: j.req("respawn").as_bool(),
        no_collision: j.req("noCollision").as_bool(),
        fly: j.req("fly").as_bool(),
        quality: j.req("quality").as_i64() as u8,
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
    let shapes = j
        .req("shapes")
        .as_arr()
        .iter()
        .map(|s| {
            if s.is_null() {
                return None;
            }
            let c = parse_vec2(s.req("c"));
            let a = opt_f64(s, "a", 0.0);
            let sk = opt_bool(s, "sk", false);
            Some(match s.req("type").as_str() {
                "bx" => NativeShape::Box(NativeShapeBox {
                    w: s.req("w").as_f64(),
                    h: s.req("h").as_f64(),
                    c,
                    a,
                    sk,
                }),
                "ci" => NativeShape::Circle(NativeShapeCircle {
                    r: s.req("r").as_f64(),
                    c,
                    a,
                    sk,
                }),
                "po" => NativeShape::Polygon(NativeShapePolygon {
                    v: s.req("v").as_arr().iter().map(parse_vec2).collect(),
                    c,
                    a,
                    s: opt_f64(s, "s", 1.0),
                    sk,
                }),
                "ch" => NativeShape::Chain(NativeShapeChain {
                    v: s.req("v").as_arr().iter().map(parse_vec2).collect(),
                    c,
                    a,
                    s: opt_f64(s, "s", 1.0),
                    l: opt_bool(s, "l", false),
                    sk,
                }),
                other => panic!("unknown shape type {other}"),
            })
        })
        .collect();
    let fixtures = j
        .req("fixtures")
        .as_arr()
        .iter()
        .map(|f| {
            if f.is_null() {
                return None;
            }
            let fr = f.get("fr").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) });
            let fp = f.get("fp").and_then(|v| if v.is_null() { None } else { Some(v.as_bool()) });
            let re = f.get("re").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) });
            let de = f.get("de").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) });
            Some(NativeFixture {
                sh: f.req("sh").as_usize(),
                n: f.get("n").map(|v| v.as_str().to_string()).unwrap_or_default(),
                fr,
                fp,
                re,
                de,
                f: opt_i32(f, "f", 0) as u32,
                d: opt_bool(f, "d", false),
                np: opt_bool(f, "np", false),
                ng: opt_bool(f, "ng", false),
                ig: opt_bool(f, "ig", false),
            })
        })
        .collect();
    let bodies = j
        .req("bodies")
        .as_arr()
        .iter()
        .map(|b| {
            if b.is_null() {
                return None;
            }
            let s = b.req("s");
            let body_type = match s.req("type").as_str() {
                "s" => NativeBodyType::Static,
                "k" => NativeBodyType::Kinematic,
                "d" => NativeBodyType::Dynamic,
                other => panic!("unknown body type {other}"),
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
                cf: NativeConstantForce {
                    x: opt_f64(cf, "x", 0.0),
                    y: opt_f64(cf, "y", 0.0),
                    ct: opt_f64(cf, "ct", 0.0),
                    w: opt_bool(cf, "w", true),
                },
                fz: NativeForceZone {
                    on: opt_bool(fz, "on", false),
                    x: opt_f64(fz, "x", 0.0),
                    y: opt_f64(fz, "y", 0.0),
                    d: opt_bool(fz, "d", false),
                    p: opt_bool(fz, "p", false),
                    a: opt_bool(fz, "a", false),
                    t: opt_i32(fz, "t", 0),
                    cf: opt_f64(fz, "cf", 0.0),
                },
                fx: b.req("fx").as_arr().iter().map(|v| v.as_usize()).collect(),
            })
        })
        .collect();
    let joints = j
        .req("joints")
        .as_arr()
        .iter()
        .map(|jn| {
            if jn.is_null() {
                return None;
            }
            Some(match jn.req("type").as_str() {
                "rv" => {
                    let d = jn.req("d");
                    NativeJoint::Revolute {
                        ba: jn.req("ba").as_i64() as i32,
                        bb: jn.req("bb").as_i64() as i32,
                        aa: parse_vec2(jn.req("aa")),
                        ab: parse_vec2(jn.req("ab")),
                        ra: opt_f64(jn, "ra", 0.0),
                        d: RevoluteJointData {
                            common: parse_joint_common(d),
                            la: opt_f64(d, "la", 0.0),
                            ua: opt_f64(d, "ua", 0.0),
                            mmt: opt_f64(d, "mmt", 0.0),
                            ms: opt_f64(d, "ms", 0.0),
                            el: opt_bool(d, "el", false),
                            em: opt_bool(d, "em", false),
                        },
                    }
                }
                "p" => {
                    let d = jn.req("d");
                    NativeJoint::Prismatic {
                        ba: jn.req("ba").as_i64() as i32,
                        bb: jn.req("bb").as_i64() as i32,
                        aa: parse_vec2(jn.req("aa")),
                        ab: parse_vec2(jn.req("ab")),
                        axa: parse_vec2(jn.req("axa")),
                        cs: opt_i32(jn, "cs", 0),
                        d: PrismaticJointData {
                            common: parse_joint_common(d),
                            lt: opt_f64(d, "lt", 0.0),
                            ut: opt_f64(d, "ut", 0.0),
                            mmf: opt_f64(d, "mmf", 0.0),
                            ms: opt_f64(d, "ms", 0.0),
                            el: opt_bool(d, "el", false),
                            em: opt_bool(d, "em", false),
                            cd: opt_bool(d, "cd", false),
                        },
                    }
                }
                "d" => {
                    let d = jn.req("d");
                    NativeJoint::Distance {
                        ba: jn.req("ba").as_i64() as i32,
                        bb: jn.req("bb").as_i64() as i32,
                        aa: parse_vec2(jn.req("aa")),
                        ab: parse_vec2(jn.req("ab")),
                        len: jn.req("len").as_f64(),
                        d: DistanceJointData {
                            common: parse_joint_common(d),
                            fh: opt_f64(d, "fh", 0.0),
                            dr: opt_f64(d, "dr", 0.0),
                        },
                    }
                }
                "lpj" => NativeJoint::LinearPath {
                    ba: jn.req("ba").as_i64() as i32,
                    bb: jn.req("bb").as_i64() as i32,
                    pax: jn.req("pax").as_f64(),
                    pay: jn.req("pay").as_f64(),
                    pa: jn.req("pa").as_f64(),
                    pf: jn.req("pf").as_f64(),
                    pms: jn.req("pms").as_f64(),
                    plen: jn.req("plen").as_f64(),
                    d: parse_joint_common(jn.req("d")),
                },
                "lsj" => NativeJoint::LinearSpring {
                    ba: jn.req("ba").as_i64() as i32,
                    bb: jn.req("bb").as_i64() as i32,
                    sax: jn.req("sax").as_f64(),
                    say: jn.req("say").as_f64(),
                    sf: jn.req("sf").as_f64(),
                    slen: jn.req("slen").as_f64(),
                    d: parse_joint_common(jn.req("d")),
                },
                "g" => NativeJoint::Gear {
                    ja: jn.req("ja").as_usize(),
                    jb: jn.req("jb").as_usize(),
                    r: jn.req("r").as_f64(),
                },
                other => panic!("unknown joint type {other}"),
            })
        })
        .collect();
    let bro = j.req("bro").as_arr().iter().map(|v| v.as_usize()).collect();
    let ss = j
        .get("ss")
        .map(|arr| {
            arr.as_arr()
                .iter()
                .map(|pair| {
                    let p = pair.as_arr();
                    (p[0].as_usize(), p[1].as_f64())
                })
                .collect()
        })
        .unwrap_or_default();
    NativeMapPhysics {
        ftu,
        ppm,
        shapes,
        fixtures,
        bodies,
        joints,
        bro,
        ss,
    }
}

fn parse_arena(j: &Json) -> SessionArena {
    let ppm = j.req("ppm").as_f64();
    let settings = parse_settings(j.req("settings"));
    let spawns = parse_spawns(j.req("spawns"));
    if let Some(phys) = j.get("physics") {
        let cap_zones = j
            .get("capZones")
            .map(|arr| {
                arr.as_arr()
                    .iter()
                    .map(|cz| AuthoredCapZone {
                        i: cz.req("i").as_usize(),
                        ty: cz.req("ty").as_i64() as i32,
                        l: cz.req("l").as_f64(),
                    })
                    .collect()
            })
            .unwrap_or_default();
        SessionArena::Dynamic(DynamicArena {
            ppm,
            settings,
            spawns,
            physics: parse_physics(phys),
            cap_zones,
        })
    } else {
        let platforms = j
            .req("platforms")
            .as_arr()
            .iter()
            .map(|p| {
                let shape = match p.req("shape").as_str() {
                    "box" => StaticPlatformShape::Box {
                        width: p.req("width").as_f64(),
                        height: p.req("height").as_f64(),
                    },
                    "circle" => StaticPlatformShape::Circle {
                        radius: p.req("radius").as_f64(),
                    },
                    "polygon" => StaticPlatformShape::Polygon {
                        vertices: p.req("vertices").as_arr().iter().map(parse_vec2).collect(),
                    },
                    other => panic!("unknown platform shape {other}"),
                };
                let transform = if p.get("bodyX").is_some() {
                    Some(StaticPlatformTransform {
                        body_x: p.req("bodyX").as_f64(),
                        body_y: p.req("bodyY").as_f64(),
                        body_angle: p.req("bodyAngle").as_f64(),
                        local_x: p.req("localX").as_f64(),
                        local_y: p.req("localY").as_f64(),
                        local_angle: p.req("localAngle").as_f64(),
                    })
                } else {
                    None
                };
                StaticPlatform {
                    id: p.req("id").as_u64() as u32,
                    body_id: p.req("bodyId").as_u64() as u32,
                    shape,
                    x: p.req("x").as_f64(),
                    y: p.req("y").as_f64(),
                    angle: p.req("angle").as_f64(),
                    color: p.req("color").as_u64() as u32,
                    friction: p.req("friction").as_f64(),
                    restitution: p.req("restitution").as_f64(),
                    lethal: p.req("lethal").as_bool(),
                    no_grapple: opt_bool(p, "noGrapple", false),
                    inner_grapple: opt_bool(p, "innerGrapple", false),
                    transform,
                }
            })
            .collect();
        SessionArena::Static(StaticArena {
            ppm,
            settings,
            spawns,
            platforms,
        })
    }
}

fn parse_players(j: &Json) -> Vec<SessionPlayer> {
    j.as_arr()
        .iter()
        .map(|p| SessionPlayer {
            id: p.req("id").as_u64() as u32,
            team: parse_team(p.req("team").as_i64()),
            spectator: opt_bool(p, "spectator", false),
            balance: opt_i32(p, "balance", 0),
        })
        .collect()
}

fn parse_inputs(j: &Json) -> HashMap<usize, u8> {
    let mut out = HashMap::new();
    for (k, v) in j.as_obj() {
        out.insert(k.parse::<usize>().unwrap(), v.as_u64() as u8);
    }
    out
}

fn assert_bits(ctx: &str, got: f64, exp: f64) {
    assert_eq!(
        got.to_bits(),
        exp.to_bits(),
        "{ctx}: got={got:.17e} (0x{:016x}) exp={exp:.17e} (0x{:016x}) diff={:.3e}",
        got.to_bits(),
        exp.to_bits(),
        (got - exp).abs()
    );
}

fn assert_round_result(ctx: &str, got: Option<RoundResult>, exp: &Json) {
    if exp.is_null() {
        assert_eq!(got, None, "{ctx}: expected None, got {got:?}");
        return;
    }
    let g = got.unwrap_or_else(|| panic!("{ctx}: expected Some, got None"));
    let exp_w = if exp.req("winner").is_null() {
        None
    } else {
        Some(exp.req("winner").as_i64() as i32)
    };
    let exp_s = if exp.req("score").is_null() {
        None
    } else {
        Some(exp.req("score").as_i64() as i32)
    };
    assert_eq!(g.winner, exp_w, "{ctx}.winner");
    assert_eq!(g.draw, exp.req("draw").as_bool(), "{ctx}.draw");
    assert_eq!(g.score, exp_s, "{ctx}.score");
}

fn assert_disc(ctx: &str, got: &PhysicsDisc, exp: &Json) {
    assert_eq!(got.id, exp.req("id").as_usize(), "{ctx}.id");
    assert_bits(&format!("{ctx}.x"), got.x, exp.req("x").as_f64());
    assert_bits(&format!("{ctx}.y"), got.y, exp.req("y").as_f64());
    assert_bits(&format!("{ctx}.xv"), got.xv, exp.req("xv").as_f64());
    assert_bits(&format!("{ctx}.yv"), got.yv, exp.req("yv").as_f64());
    assert_bits(&format!("{ctx}.angle"), got.angle, exp.req("angle").as_f64());
    assert_bits(
        &format!("{ctx}.av"),
        got.angular_velocity,
        exp.req("angularVelocity").as_f64(),
    );
    assert_bits(&format!("{ctx}.radius"), got.radius, exp.req("radius").as_f64());
    assert_bits(&format!("{ctx}.energy"), got.energy, exp.req("energy").as_f64());
    assert_eq!(got.heavy, exp.req("heavy").as_bool(), "{ctx}.heavy");
    assert_eq!(got.alive, exp.req("alive").as_bool(), "{ctx}.alive");
    assert_eq!(got.lhid, exp.req("lhid").as_i64() as i32, "{ctx}.lhid");
    assert_eq!(got.lht, exp.req("lht").as_i64() as i32, "{ctx}.lht");
    assert_bits(&format!("{ctx}.sx"), got.sx, exp.req("sx").as_f64());
    assert_bits(&format!("{ctx}.sy"), got.sy, exp.req("sy").as_f64());
    assert_bits(&format!("{ctx}.sxv"), got.sxv, exp.req("sxv").as_f64());
    assert_bits(&format!("{ctx}.syv"), got.syv, exp.req("syv").as_f64());
    assert_eq!(got.ni, exp.req("ni").as_bool(), "{ctx}.ni");
    assert_eq!(got.ds, exp.req("ds").as_i64() as i32, "{ctx}.ds");
    assert_bits(&format!("{ctx}.da"), got.da, exp.req("da").as_f64());
    assert_eq!(got.vt, exp.req("vt").as_i64() as i32, "{ctx}.vt");
    match (got.swing, exp.get("swing")) {
        (None, None) => {}
        (Some(gs), Some(es)) if !es.is_null() => {
            assert_eq!(gs.b, es.req("b").as_usize(), "{ctx}.swing.b");
            let ep = parse_vec2(es.req("p"));
            assert_bits(&format!("{ctx}.swing.p[0]"), gs.p[0], ep[0]);
            assert_bits(&format!("{ctx}.swing.p[1]"), gs.p[1], ep[1]);
            assert_bits(&format!("{ctx}.swing.l"), gs.l, es.req("l").as_f64());
        }
        (g, e) => panic!("{ctx}.swing mismatch: got={g:?} exp={e:?}"),
    }
}

fn assert_death(ctx: &str, got: &DiscDeath, exp: &Json) {
    assert_eq!(got.i, exp.req("i").as_usize(), "{ctx}.i");
    assert_bits(&format!("{ctx}.x"), got.x, exp.req("x").as_f64());
    assert_bits(&format!("{ctx}.y"), got.y, exp.req("y").as_f64());
    assert_bits(&format!("{ctx}.xv"), got.xv, exp.req("xv").as_f64());
    assert_bits(&format!("{ctx}.yv"), got.yv, exp.req("yv").as_f64());
    assert_eq!(got.f, exp.req("f").as_i64() as i32, "{ctx}.f");
    assert_eq!(got.m, exp.req("m").as_u64() as u8, "{ctx}.m");
}

fn assert_cap_zone(ctx: &str, got: &CapZoneState, exp: &Json) {
    assert_eq!(got.i, exp.req("i").as_usize(), "{ctx}.i");
    assert_eq!(got.ty, exp.req("ty").as_i64() as i32, "{ctx}.ty");
    assert_bits(&format!("{ctx}.l"), got.l, exp.req("l").as_f64());
    assert_bits(&format!("{ctx}.p"), got.p, exp.req("p").as_f64());
    assert_eq!(got.o, exp.req("o").as_i64() as i32, "{ctx}.o");
    assert_eq!(got.ot, exp.req("ot").as_i64() as i32, "{ctx}.ot");
    assert_eq!(got.f, exp.req("f").as_i64() as i32, "{ctx}.f");
}

fn assert_projectile(ctx: &str, got: &PhysicsProjectile, exp: &Json) {
    assert_bits(&format!("{ctx}.x"), got.x, exp.req("x").as_f64());
    assert_bits(&format!("{ctx}.y"), got.y, exp.req("y").as_f64());
    assert_bits(&format!("{ctx}.xv"), got.xv, exp.req("xv").as_f64());
    assert_bits(&format!("{ctx}.yv"), got.yv, exp.req("yv").as_f64());
    assert_bits(&format!("{ctx}.a"), got.a, exp.req("a").as_f64());
    assert_bits(&format!("{ctx}.av"), got.av, exp.req("av").as_f64());
    assert_eq!(got.fte, exp.req("fte").as_i64() as i32, "{ctx}.fte");
    assert_eq!(got.did, exp.req("did").as_usize(), "{ctx}.did");
    assert_eq!(got.team, exp.req("team").as_i64() as i32, "{ctx}.team");
}

fn trim_none_len<T>(slice: &[Option<T>]) -> usize {
    let mut n = slice.len();
    while n > 0 && slice[n - 1].is_none() {
        n -= 1;
    }
    n
}

fn trim_null_len(slice: &[Json]) -> usize {
    let mut n = slice.len();
    while n > 0 && slice[n - 1].is_null() {
        n -= 1;
    }
    n
}

fn assert_snapshot(ctx: &str, got: &SessionSnapshot, exp: &Json) {
    assert_eq!(got.tick, exp.req("tick").as_u64(), "{ctx}.tick");
    assert_eq!(got.round_tick, exp.req("roundTick").as_u64(), "{ctx}.roundTick");
    assert_eq!(got.seed, exp.req("seed").as_u64(), "{ctx}.seed");
    assert_eq!(got.ftu, exp.req("ftu").as_i64() as i32, "{ctx}.ftu");
    assert_eq!(got.fte, exp.req("fte").as_i64() as i32, "{ctx}.fte");
    assert_eq!(got.rl, exp.req("rl").as_u64(), "{ctx}.rl");
    assert_eq!(got.rc, exp.req("rc").as_u64(), "{ctx}.rc");
    assert_eq!(got.lscr, exp.req("lscr").as_i64() as i32, "{ctx}.lscr");
    let exp_winner = if exp.req("winner").is_null() {
        None
    } else {
        Some(exp.req("winner").as_i64() as i32)
    };
    assert_eq!(got.winner, exp_winner, "{ctx}.winner");
    assert_eq!(got.draw, exp.req("draw").as_bool(), "{ctx}.draw");

    let exp_scores = exp.req("scores").as_arr();
    assert_eq!(got.scores.len(), exp_scores.len(), "{ctx}.scores.len");
    for (i, (gs, es)) in got.scores.iter().zip(exp_scores.iter()).enumerate() {
        let e = if es.is_null() { None } else { Some(es.as_i64() as i32) };
        assert_eq!(*gs, e, "{ctx}.scores[{i}]");
    }

    let exp_discs = exp.req("discs").as_arr();
    let gd_len = trim_none_len(&got.discs);
    let ed_len = trim_null_len(exp_discs);
    assert_eq!(gd_len, ed_len, "{ctx}.discs.len");
    for i in 0..gd_len {
        match (&got.discs[i], &exp_discs[i]) {
            (None, e) if e.is_null() => {}
            (Some(gd), ed) if !ed.is_null() => assert_disc(&format!("{ctx}.discs[{i}]"), gd, ed),
            (g, e) => panic!("{ctx}.discs[{i}] presence mismatch: got={g:?} exp={e:?}"),
        }
    }

    let exp_bodies = exp.req("bodies").as_arr();
    assert_eq!(got.physics.bodies.len(), exp_bodies.len(), "{ctx}.bodies.len");
    for (i, (gb, eb)) in got.physics.bodies.iter().zip(exp_bodies.iter()).enumerate() {
        match (gb, eb) {
            (None, e) if e.is_null() => {}
            (Some(b), e) if !e.is_null() => {
                let ep = parse_vec2(e.req("p"));
                let elv = parse_vec2(e.req("lv"));
                assert_bits(&format!("{ctx}.bodies[{i}].p[0]"), b.p[0], ep[0]);
                assert_bits(&format!("{ctx}.bodies[{i}].p[1]"), b.p[1], ep[1]);
                assert_bits(&format!("{ctx}.bodies[{i}].a"), b.a, e.req("a").as_f64());
                assert_bits(&format!("{ctx}.bodies[{i}].lv[0]"), b.lv[0], elv[0]);
                assert_bits(&format!("{ctx}.bodies[{i}].lv[1]"), b.lv[1], elv[1]);
                assert_bits(&format!("{ctx}.bodies[{i}].av"), b.av, e.req("av").as_f64());
            }
            (g, e) => panic!("{ctx}.bodies[{i}] presence mismatch: got={g:?} exp={e:?}"),
        }
    }

    let exp_caps = exp.req("capZones").as_arr();
    assert_eq!(got.cap_zones.len(), exp_caps.len(), "{ctx}.capZones.len");
    for (i, (gc, ec)) in got.cap_zones.iter().zip(exp_caps.iter()).enumerate() {
        assert_cap_zone(&format!("{ctx}.capZones[{i}]"), gc, ec);
    }

    let exp_proj = exp.req("projectiles").as_arr();
    let gp_len = trim_none_len(&got.projectiles);
    let ep_len = trim_null_len(exp_proj);
    assert_eq!(gp_len, ep_len, "{ctx}.projectiles.len");
    for i in 0..gp_len {
        match (&got.projectiles[i], &exp_proj[i]) {
            (None, e) if e.is_null() => {}
            (Some(gp), ep) if !ep.is_null() => assert_projectile(&format!("{ctx}.projectiles[{i}]"), gp, ep),
            (g, e) => panic!("{ctx}.projectiles[{i}] presence mismatch: got={g:?} exp={e:?}"),
        }
    }

    let exp_deaths = exp.req("discDeaths").as_arr();
    assert_eq!(got.disc_deaths.len(), exp_deaths.len(), "{ctx}.discDeaths.len");
    for (i, (gd, ed)) in got.disc_deaths.iter().zip(exp_deaths.iter()).enumerate() {
        assert_death(&format!("{ctx}.discDeaths[{i}]"), gd, ed);
    }

    let exp_phase = match exp.req("phase").as_str() {
        "countdown" => SessionPhase::Countdown,
        "active" => SessionPhase::Active,
        "round-result" => SessionPhase::RoundResult,
        other => panic!("unexpected phase {other}"),
    };
    assert_eq!(got.phase, exp_phase, "{ctx}.phase");
    assert_eq!(
        got.match_complete,
        exp.req("matchComplete").as_bool(),
        "{ctx}.matchComplete"
    );
    assert_round_result(&format!("{ctx}.roundResult"), got.round_result, exp.req("roundResult"));
    assert_round_result(
        &format!("{ctx}.lastRoundResult"),
        got.last_round_result,
        exp.req("lastRoundResult"),
    );
}

fn assert_events(ctx: &str, got: &SessionEvents, exp: &Json) {
    let exp_deaths = exp.req("deaths").as_arr();
    assert_eq!(got.deaths.len(), exp_deaths.len(), "{ctx}.deaths.len");
    for (i, (gd, ed)) in got.deaths.iter().zip(exp_deaths.iter()).enumerate() {
        assert_death(&format!("{ctx}.deaths[{i}]"), gd, ed);
    }
    let exp_respawns: Vec<usize> = exp
        .req("respawns")
        .as_arr()
        .iter()
        .map(|v| v.as_usize())
        .collect();
    assert_eq!(got.respawns, exp_respawns, "{ctx}.respawns");
    assert_round_result(&format!("{ctx}.roundResult"), got.round_result, exp.req("roundResult"));
    assert_round_result(
        &format!("{ctx}.lastRoundResult"),
        got.last_round_result,
        exp.req("lastRoundResult"),
    );
    assert_eq!(got.new_round, exp.req("newRound").as_bool(), "{ctx}.newRound");

    let exp_contacts = exp.req("capZoneContacts").as_arr();
    assert_eq!(
        got.cap_zone_contacts.len(),
        exp_contacts.len(),
        "{ctx}.capZoneContacts.len"
    );
    for (i, (gc, ec)) in got.cap_zone_contacts.iter().zip(exp_contacts.iter()).enumerate() {
        assert_eq!(gc.zone, ec.req("zone").as_usize(), "{ctx}.capZoneContacts[{i}].zone");
        assert_eq!(
            gc.fixture_id,
            ec.req("fixtureId").as_usize(),
            "{ctx}.capZoneContacts[{i}].fixtureId"
        );
        assert_eq!(gc.disc, ec.req("disc").as_usize(), "{ctx}.capZoneContacts[{i}].disc");
    }

    let exp_goals = exp.req("capZoneTeamGoals").as_arr();
    assert_eq!(
        got.cap_zone_team_goals.len(),
        exp_goals.len(),
        "{ctx}.capZoneTeamGoals.len"
    );
    for (i, (gg, eg)) in got.cap_zone_team_goals.iter().zip(exp_goals.iter()).enumerate() {
        assert_eq!(gg.zone, eg.req("zone").as_usize(), "{ctx}.capZoneTeamGoals[{i}].zone");
        assert_eq!(gg.team, eg.req("team").as_i64() as i32, "{ctx}.capZoneTeamGoals[{i}].team");
    }
}

#[test]
fn session_traces_match_ts_bit_for_bit() {
    let text = std::fs::read_to_string(fixture_path("session_traces.json"))
        .expect("missing validation/rust/session_traces.json");
    let root = parse_json(&text);
    let scenarios = root.as_arr();
    assert!(!scenarios.is_empty());

    println!("\n=== PHASE 4 RUST VS TS SESSION PARITY REPORT ===");
    let mut total_steps = 0usize;
    let mut total_replays = 0usize;

    let mut failures: Vec<String> = Vec::new();
    for sc in scenarios {
        let name = sc.req("name").as_str().to_string();
        let res = std::panic::catch_unwind(|| {
            let opts_j = sc.req("options");
            let arena = parse_arena(opts_j.req("arena"));
            let players = parse_players(opts_j.req("players"));
            let seed = opts_j.req("seed").as_u64();
            let mut opts = SessionOptions::new(arena, players, seed);
            opts.teams_enabled = opt_bool(opts_j, "teamsEnabled", false);
            opts.rounds_to_win = opt_i32(opts_j, "roundsToWin", 3);
            opts.countdown_ticks = opt_i32(opts_j, "countdownTicks", 90);
            opts.mode = ClassicMode::from_code(opts_j.get("mode").map(|v| v.as_str()).unwrap_or("b"))
                .expect("valid mode");

            let mut session = NativeSession::new(opts).expect("session creation must succeed");
            assert_snapshot(
                &format!("{name}:init"),
                &session.state(),
                sc.req("initialState"),
            );

            let cp_tick = sc
                .get("checkpointTick")
                .and_then(|v| if v.is_null() { None } else { Some(v.as_usize()) });
            let mut saved_cp = None;

            let steps = sc.req("steps").as_arr();
            for s in steps {
                let tick = s.req("tick").as_usize();
                let inputs = parse_inputs(s.req("inputs"));
                let res = session.step_with_events(&inputs).expect("step must succeed");
                assert_snapshot(&format!("{name}:t{tick}"), &res.state, s.req("state"));
                assert_events(&format!("{name}:t{tick}:ev"), &res.events, s.req("events"));
                if cp_tick == Some(tick) {
                    saved_cp = Some(session.save_checkpoint().expect("save checkpoint"));
                }
            }

            let replay = sc.req("checkpointReplay").as_arr();
            if let Some(cp) = saved_cp {
                session.restore_checkpoint(&cp).expect("restore checkpoint");
                for s in replay {
                    let tick = s.req("tick").as_usize();
                    let inputs = parse_inputs(s.req("inputs"));
                    let res = session.step_with_events(&inputs).expect("replay step must succeed");
                    assert_snapshot(&format!("{name}:cp_t{tick}"), &res.state, s.req("state"));
                    assert_events(&format!("{name}:cp_t{tick}:ev"), &res.events, s.req("events"));
                }
            } else {
                assert!(replay.is_empty());
            }

            session.dispose();
            assert!(session.is_disposed());
            assert_eq!(
                session.step(&HashMap::new()).unwrap_err(),
                SessionError::Disposed
            );
            assert_eq!(session.save_checkpoint().unwrap_err(), SessionError::Disposed);
            (steps.len(), replay.len())
        });
        match res {
            Ok((n_steps, n_replay)) => {
                total_steps += n_steps;
                total_replays += n_replay;
                println!("  {name:<36} steps={n_steps:<4} cp_replay={n_replay:<2} EXACT (0-bit diff)");
            }
            Err(payload) => {
                let msg = payload
                    .downcast_ref::<String>()
                    .cloned()
                    .or_else(|| payload.downcast_ref::<&str>().map(|s| s.to_string()))
                    .unwrap_or_else(|| "unknown panic".into());
                println!("  {name:<36} FAIL: {msg}");
                failures.push(format!("{name}: {msg}"));
            }
        }
    }
    assert!(
        failures.is_empty(),
        "Phase 4 parity failures ({}):\n{}",
        failures.len(),
        failures.join("\n")
    );
    println!("  TOTAL: {total_steps} steps + {total_replays} checkpoint replay steps — ALL BIT-EXACT\n");
}

fn minimal_static_arena() -> StaticArena {
    StaticArena {
        ppm: 15.0,
        settings: StaticArenaSettings::default(),
        spawns: vec![NativeSpawn {
            x: 20.0,
            y: 16.0,
            xv: 0.0,
            yv: 0.0,
            priority: 5,
            ffa: true,
            red: true,
            blue: true,
            green: false,
            yellow: false,
        }],
        platforms: vec![StaticPlatform {
            id: 0,
            body_id: 0,
            shape: StaticPlatformShape::Box {
                width: 20.0,
                height: 2.0,
            },
            x: 24.0,
            y: 20.0,
            angle: 0.0,
            color: 0,
            friction: 0.5,
            restitution: 0.0,
            lethal: false,
            no_grapple: false,
            inner_grapple: false,
            transform: None,
        }],
    }
}

fn p(id: u32, team: NativeTeam) -> SessionPlayer {
    SessionPlayer {
        id,
        team,
        spectator: false,
        balance: 0,
    }
}

#[test]
fn session_validation_errors_and_mode_input_bounds() {
    let arena = SessionArena::Static(minimal_static_arena());

    // Duplicate player ID
    assert!(matches!(
        NativeSession::new(SessionOptions::new(
            arena.clone(),
            vec![p(0, NativeTeam::Ffa), p(0, NativeTeam::Ffa)],
            1
        )),
        Err(SessionError::InvalidInput(_))
    ));

    // Invalid countdown ticks
    let mut bad_cd = SessionOptions::new(arena.clone(), vec![p(0, NativeTeam::Ffa)], 1);
    bad_cd.countdown_ticks = 10;
    assert!(matches!(
        NativeSession::new(bad_cd),
        Err(SessionError::InvalidInput(_))
    ));

    // Invalid rounds_to_win
    let mut bad_rtw = SessionOptions::new(arena.clone(), vec![p(0, NativeTeam::Ffa)], 1);
    bad_rtw.rounds_to_win = 10;
    assert!(matches!(
        NativeSession::new(bad_rtw),
        Err(SessionError::InvalidInput(_))
    ));

    // Balance out of range
    let mut bad_bal = p(0, NativeTeam::Ffa);
    bad_bal.balance = 101;
    assert!(matches!(
        NativeSession::new(SessionOptions::new(arena.clone(), vec![bad_bal], 1)),
        Err(SessionError::InvalidInput(_))
    ));

    // Team match requires >= 2 teams
    let mut one_team = SessionOptions::new(
        arena.clone(),
        vec![p(0, NativeTeam::Red), p(1, NativeTeam::Red)],
        1,
    );
    one_team.teams_enabled = true;
    assert!(matches!(
        NativeSession::new(one_team),
        Err(SessionError::InvalidInput(_))
    ));

    // Duplicate platform ID
    let mut dup_plat = minimal_static_arena();
    dup_plat.platforms.push(dup_plat.platforms[0].clone());
    assert!(matches!(
        NativeSession::new(SessionOptions::new(
            SessionArena::Static(dup_plat),
            vec![p(0, NativeTeam::Ffa)],
            1
        )),
        Err(SessionError::InvalidInput(_))
    ));

    // Disjoint transform on shared static body
    let mut bad_tf = minimal_static_arena();
    bad_tf.platforms[0].transform = Some(StaticPlatformTransform {
        body_x: 24.0,
        body_y: 20.0,
        body_angle: 0.0,
        local_x: 0.0,
        local_y: 0.0,
        local_angle: 0.0,
    });
    let mut second = bad_tf.platforms[0].clone();
    second.id = 1;
    second.transform = Some(StaticPlatformTransform {
        body_x: 25.0,
        body_y: 20.0,
        body_angle: 0.0,
        local_x: 0.0,
        local_y: 0.0,
        local_angle: 0.0,
    });
    bad_tf.platforms.push(second);
    assert!(matches!(
        NativeSession::new(SessionOptions::new(
            SessionArena::Static(bad_tf),
            vec![p(0, NativeTeam::Ffa)],
            1
        )),
        Err(SessionError::InvalidInput(_))
    ));

    // Valid Classic session rejects unknown player ID and input bits > 31
    let mut opts = SessionOptions::new(arena, vec![p(0, NativeTeam::Ffa)], 1);
    opts.countdown_ticks = 5;
    let mut session = NativeSession::new(opts).unwrap();
    let mut unknown = HashMap::new();
    unknown.insert(99usize, 0u8);
    assert!(matches!(
        session.step(&unknown),
        Err(SessionError::InvalidInput(_))
    ));
    let mut high_bit = HashMap::new();
    high_bit.insert(0usize, 32u8);
    assert!(matches!(
        session.step(&high_bit),
        Err(SessionError::InvalidInput(_))
    ));

    // Mode input bounds: Grapple accepts bit 5 (up to 63) and rejects 64
    let mut sp_opts = SessionOptions::new(
        SessionArena::Static(minimal_static_arena()),
        vec![p(0, NativeTeam::Ffa)],
        1,
    );
    sp_opts.mode = ClassicMode::Grapple;
    sp_opts.countdown_ticks = 5;
    let mut sp_session = NativeSession::new(sp_opts).unwrap();
    let mut ok_63 = HashMap::new();
    ok_63.insert(0usize, 63u8);
    assert!(sp_session.step(&ok_63).is_ok());
    let mut bad_64 = HashMap::new();
    bad_64.insert(0usize, 64u8);
    assert!(matches!(
        sp_session.step(&bad_64),
        Err(SessionError::InvalidInput(_))
    ));

    // rounds_to_win = 999 accepted
    let mut no_limit = SessionOptions::new(
        SessionArena::Static(minimal_static_arena()),
        vec![p(0, NativeTeam::Ffa)],
        1,
    );
    no_limit.rounds_to_win = 999;
    assert!(NativeSession::new(no_limit).is_ok());

    // Dispose idempotence and restore rejection
    let cp = sp_session.save_checkpoint().unwrap();
    sp_session.dispose();
    sp_session.dispose();
    assert_eq!(
        sp_session.restore_checkpoint(&cp).unwrap_err(),
        SessionError::Disposed
    );
}

#[test]
fn step_compact_matches_step_with_events_bit_for_bit() {
    let text = std::fs::read_to_string(fixture_path("session_traces.json"))
        .expect("missing validation/rust/session_traces.json");
    let root = parse_json(&text);
    let scenarios = root.as_arr();
    let mut total_steps = 0usize;

    for sc in scenarios {
        let name = sc.req("name").as_str();
        let opts_j = sc.req("options");
        let arena = parse_arena(opts_j.req("arena"));
        let players = parse_players(opts_j.req("players"));
        let seed = opts_j.req("seed").as_u64();
        let mut opts_a = SessionOptions::new(arena.clone(), players.clone(), seed);
        opts_a.teams_enabled = opt_bool(opts_j, "teamsEnabled", false);
        opts_a.rounds_to_win = opt_i32(opts_j, "roundsToWin", 3);
        opts_a.countdown_ticks = opt_i32(opts_j, "countdownTicks", 90);
        opts_a.mode = ClassicMode::from_code(opts_j.get("mode").map(|v| v.as_str()).unwrap_or("b"))
            .expect("valid mode");
        let opts_b = opts_a.clone();

        let mut full = NativeSession::new(opts_a).expect("full session");
        let mut compact = NativeSession::new(opts_b).expect("compact session");
        let max_id = players.iter().map(|p| p.id as usize).max().unwrap_or(0);
        let mut action_buf = vec![0u8; max_id + 1];
        let mut death_buf = Vec::new();

        for s in sc.req("steps").as_arr() {
            let tick = s.req("tick").as_usize();
            let inputs = parse_inputs(s.req("inputs"));
            action_buf.fill(0);
            for (&id, &bits) in &inputs {
                action_buf[id] = bits;
            }
            let was_complete = full.match_complete();
            let full_res = full.step_with_events(&inputs).expect("full step");
            let (c_round_ended, c_winner) = compact
                .step_compact(&action_buf, &mut death_buf)
                .expect("compact step");

            assert_eq!(compact.tick(), full_res.state.tick, "{name}:t{tick}.tick");
            assert_eq!(
                compact.match_complete(),
                full_res.state.match_complete,
                "{name}:t{tick}.match_complete"
            );
            if !was_complete {
                assert_eq!(
                    c_round_ended,
                    full_res.events.round_result.is_some(),
                    "{name}:t{tick}.round_ended"
                );
                assert_eq!(
                    c_winner,
                    full_res.events.round_result.and_then(|r| r.winner),
                    "{name}:t{tick}.winner"
                );
            } else {
                assert!(!c_round_ended, "{name}:t{tick}.post_match_noop");
            }

            let full_discs: Vec<&PhysicsDisc> = full_res.state.discs.iter().flatten().collect();
            let comp_discs = compact.discs_slice();
            assert_eq!(comp_discs.len(), full_discs.len(), "{name}:t{tick}.discs.len");
            for (fd, cd) in full_discs.iter().zip(comp_discs.iter()) {
                assert_eq!(cd.id, fd.id, "{name}:t{tick}.disc.id");
                assert_bits(&format!("{name}:t{tick}:d{}.x", fd.id), cd.x, fd.x);
                assert_bits(&format!("{name}:t{tick}:d{}.y", fd.id), cd.y, fd.y);
                assert_bits(&format!("{name}:t{tick}:d{}.xv", fd.id), cd.xv, fd.xv);
                assert_bits(&format!("{name}:t{tick}:d{}.yv", fd.id), cd.yv, fd.yv);
                assert_bits(&format!("{name}:t{tick}:d{}.angle", fd.id), cd.angle, fd.angle);
                assert_bits(
                    &format!("{name}:t{tick}:d{}.av", fd.id),
                    cd.angular_velocity,
                    fd.angular_velocity,
                );
                assert_bits(&format!("{name}:t{tick}:d{}.energy", fd.id), cd.energy, fd.energy);
                assert_eq!(cd.ds, fd.ds, "{name}:t{tick}:d{}.ds", fd.id);
                assert_bits(&format!("{name}:t{tick}:d{}.da", fd.id), cd.da, fd.da);
                assert_eq!(cd.vt, fd.vt, "{name}:t{tick}:d{}.vt", fd.id);
                assert_eq!(cd.lhid, fd.lhid, "{name}:t{tick}:d{}.lhid", fd.id);
                assert_eq!(cd.lht, fd.lht, "{name}:t{tick}:d{}.lht", fd.id);
                assert_eq!(cd.ni, fd.ni, "{name}:t{tick}:d{}.ni", fd.id);
                assert_eq!(cd.swing, fd.swing, "{name}:t{tick}:d{}.swing", fd.id);
            }
            total_steps += 1;
        }
        full.dispose();
        compact.dispose();
    }
    println!("  step_compact vs step_with_events: {total_steps}/{total_steps} steps — ALL BIT-EXACT");
}

#[test]
fn session_disconnect_and_join_reconnect_lifecycle() {
    let arena = SessionArena::Static(minimal_static_arena());
    let players = vec![p(0, NativeTeam::Ffa), p(1, NativeTeam::Ffa)];
    let seed = 42u64;
    let mut opts = SessionOptions::new(arena, players, seed);
    opts.mode = ClassicMode::Classic;
    opts.countdown_ticks = 5;
    opts.rounds_to_win = 9;

    let mut session = NativeSession::new(opts).unwrap();
    let initial_count = session.discs_slice().len();
    assert_eq!(initial_count, 2);

    // Disconnect player 1 mid-round: disc and score immediately disappear.
    session.disconnect_players(&[1]);
    assert_eq!(session.discs_slice().len(), 1);
    assert!(session.state().scores.get(1).copied().flatten().is_none());

    // Reconnect player 1 mid-round: registered in roster with score 0, no mid-round disc spawn.
    session
        .join_player(SessionPlayer {
            id: 1,
            team: NativeTeam::Ffa,
            spectator: false,
            balance: 0,
        })
        .unwrap();
    assert_eq!(session.discs_slice().len(), 1);
    assert_eq!(session.state().scores.get(1).copied().flatten(), Some(0));

    // Also join a brand new player 7 mid-round.
    session
        .join_player(SessionPlayer {
            id: 7,
            team: NativeTeam::Ffa,
            spectator: false,
            balance: 0,
        })
        .unwrap();
    assert_eq!(session.state().scores.get(7).copied().flatten(), Some(0));

    // Hold right for player 0 so it leaves the small platform and ends the round; verify 0, 1, and 7 spawn next round.
    let mut saw_respawn = false;
    let mut right = HashMap::new();
    right.insert(0usize, 2u8);
    for _ in 0..300 {
        let snap = session.step(&right).unwrap();
        if snap.discs.iter().flatten().count() == 3 {
            saw_respawn = true;
            break;
        }
    }
    assert!(saw_respawn, "expected players 0, 1, and 7 to spawn on next round");
}

#[test]
fn pooled_split_map_state_matches_step_with_events_bit_for_bit() {
    use std::sync::Arc;
    use bonk_core::classic_world::ClassicWorld;

    let text = std::fs::read_to_string(fixture_path("session_traces.json"))
        .expect("missing validation/rust/session_traces.json");
    let root = parse_json(&text);
    let scenarios = root.as_arr();
    let mut total_steps = 0usize;
    let mut shared_world = ClassicWorld::new();

    for sc in scenarios {
        let name = sc.req("name").as_str();
        let opts_j = sc.req("options");
        let arena = parse_arena(opts_j.req("arena"));
        let players = parse_players(opts_j.req("players"));
        let seed = opts_j.req("seed").as_u64();
        let mut opts_a = SessionOptions::new(arena.clone(), players.clone(), seed);
        opts_a.teams_enabled = opt_bool(opts_j, "teamsEnabled", false);
        opts_a.rounds_to_win = opt_i32(opts_j, "roundsToWin", 3);
        opts_a.countdown_ticks = opt_i32(opts_j, "countdownTicks", 90);
        opts_a.mode = ClassicMode::from_code(opts_j.get("mode").map(|v| v.as_str()).unwrap_or("b"))
            .expect("valid mode");
        let opts_b = opts_a.clone();

        let dyn_arena = Arc::new(NativeSession::resolve_arena(&arena).expect("resolve arena"));
        let compiled = ClassicWorld::compile_map(&dyn_arena.physics);
        let mut full = NativeSession::new(opts_a).expect("full session");
        let mut pooled = NativeSession::new_pooled_arc(opts_b, dyn_arena, Some(compiled))
            .expect("pooled session");
        let max_id = players.iter().map(|p| p.id as usize).max().unwrap_or(0);
        let mut action_buf = vec![0u8; max_id + 1];
        let mut death_buf = Vec::new();

        for s in sc.req("steps").as_arr() {
            let tick = s.req("tick").as_usize();
            let inputs = parse_inputs(s.req("inputs"));
            action_buf.fill(0);
            for (&id, &bits) in &inputs {
                action_buf[id] = bits;
            }
            let was_complete = full.match_complete();
            let full_res = full.step_with_events(&inputs).expect("full step");
            let (p_round_ended, p_winner) = pooled
                .step_compact_with_world(&action_buf, &mut death_buf, &mut shared_world)
                .expect("pooled step");

            assert_eq!(pooled.tick(), full_res.state.tick, "{name}:t{tick}.tick");
            assert_eq!(
                pooled.match_complete(),
                full_res.state.match_complete,
                "{name}:t{tick}.match_complete"
            );
            if !was_complete {
                assert_eq!(
                    p_round_ended,
                    full_res.events.round_result.is_some(),
                    "{name}:t{tick}.round_ended"
                );
                assert_eq!(
                    p_winner,
                    full_res.events.round_result.and_then(|r| r.winner),
                    "{name}:t{tick}.winner"
                );
            }

            let full_discs: Vec<&PhysicsDisc> = full_res.state.discs.iter().flatten().collect();
            let pool_discs = pooled.discs_slice();
            assert_eq!(pool_discs.len(), full_discs.len(), "{name}:t{tick}.discs.len");
            for (fd, pd) in full_discs.iter().zip(pool_discs.iter()) {
                assert_eq!(pd.id, fd.id, "{name}:t{tick}.disc.id");
                assert_bits(&format!("{name}:t{tick}:d{}.x", fd.id), pd.x, fd.x);
                assert_bits(&format!("{name}:t{tick}:d{}.y", fd.id), pd.y, fd.y);
                assert_bits(&format!("{name}:t{tick}:d{}.xv", fd.id), pd.xv, fd.xv);
                assert_bits(&format!("{name}:t{tick}:d{}.yv", fd.id), pd.yv, fd.yv);
                assert_bits(&format!("{name}:t{tick}:d{}.angle", fd.id), pd.angle, fd.angle);
                assert_bits(
                    &format!("{name}:t{tick}:d{}.av", fd.id),
                    pd.angular_velocity,
                    fd.angular_velocity,
                );
                assert_bits(&format!("{name}:t{tick}:d{}.energy", fd.id), pd.energy, fd.energy);
                assert_eq!(pd.ds, fd.ds, "{name}:t{tick}:d{}.ds", fd.id);
                assert_bits(&format!("{name}:t{tick}:d{}.da", fd.id), pd.da, fd.da);
                assert_eq!(pd.vt, fd.vt, "{name}:t{tick}:d{}.vt", fd.id);
                assert_eq!(pd.lhid, fd.lhid, "{name}:t{tick}:d{}.lhid", fd.id);
                assert_eq!(pd.lht, fd.lht, "{name}:t{tick}:d{}.lht", fd.id);
                assert_eq!(pd.ni, fd.ni, "{name}:t{tick}:d{}.ni", fd.id);
                assert_eq!(pd.swing, fd.swing, "{name}:t{tick}:d{}.swing", fd.id);
            }
            // Verify materialized physics snapshot matches full physics bit-for-bit on last step.
            if tick == sc.req("steps").as_arr().len() - 1 {
                let p_snap = pooled.state().physics;
                assert_eq!(p_snap, full_res.state.physics, "{name}:t{tick}.physics");
            }
            total_steps += 1;
        }
        full.dispose();
        pooled.dispose();
    }
    println!("  pooled_split_map_state vs step_with_events: {total_steps}/{total_steps} steps — ALL BIT-EXACT");
}

#[test]
fn reset_in_place_matches_fresh_session_bit_for_bit() {
    use std::sync::Arc;
    use bonk_core::classic_world::ClassicWorld;

    let text = std::fs::read_to_string(fixture_path("session_traces.json"))
        .expect("missing validation/rust/session_traces.json");
    let root = parse_json(&text);
    let mut world = ClassicWorld::new();
    let mut total_steps = 0usize;

    for sc in root.as_arr() {
        let name = sc.req("name").as_str();
        let opts_j = sc.req("options");
        let arena = parse_arena(opts_j.req("arena"));
        let players = parse_players(opts_j.req("players"));
        let seed = opts_j.req("seed").as_u64();
        let mut opts = SessionOptions::new(arena.clone(), players.clone(), seed);
        opts.teams_enabled = opt_bool(opts_j, "teamsEnabled", false);
        opts.rounds_to_win = opt_i32(opts_j, "roundsToWin", 3);
        opts.countdown_ticks = opt_i32(opts_j, "countdownTicks", 90);
        opts.mode = ClassicMode::from_code(opts_j.get("mode").map(|v| v.as_str()).unwrap_or("b"))
            .expect("valid mode");

        let dyn_arena = Arc::new(NativeSession::resolve_arena(&arena).expect("resolve arena"));
        let compiled = ClassicWorld::compile_map(&dyn_arena.physics);
        let mut reused = NativeSession::new_pooled_arc(
            opts.clone(),
            Arc::clone(&dyn_arena),
            Some(Arc::clone(&compiled)),
        )
        .expect("reused session");

        let max_id = players.iter().map(|p| p.id as usize).max().unwrap_or(0);
        let mut action_buf = vec![0u8; max_id + 1];
        let mut death_buf = Vec::new();
        let steps = sc.req("steps").as_arr();

        // Advance through the whole trace once to dirty discs, scores, map_state, ftu/fte, etc.
        for s in steps {
            action_buf.fill(0);
            for (&id, &bits) in &parse_inputs(s.req("inputs")) {
                action_buf[id] = bits;
            }
            reused
                .step_compact_with_world(&action_buf, &mut death_buf, &mut world)
                .expect("warmup step");
        }

        // Reset in place with a new seed and verify bit-exact match against a brand-new session.
        let new_seed = seed.wrapping_add(1337) & (u32::MAX as u64);
        reused.reset_in_place(new_seed).expect("reset_in_place");
        let mut fresh_opts = opts;
        fresh_opts.seed = new_seed;
        let mut fresh =
            NativeSession::new_pooled_arc(fresh_opts, dyn_arena, Some(compiled)).expect("fresh");

        assert_eq!(reused.state(), fresh.state(), "{name}:reset_in_place.initial_state");
        for s in steps {
            let tick = s.req("tick").as_usize();
            action_buf.fill(0);
            for (&id, &bits) in &parse_inputs(s.req("inputs")) {
                action_buf[id] = bits;
            }
            let r_out = reused
                .step_compact_with_world(&action_buf, &mut death_buf, &mut world)
                .expect("reused step");
            let mut fresh_deaths = Vec::new();
            let f_out = fresh
                .step_compact_with_world(&action_buf, &mut fresh_deaths, &mut world)
                .expect("fresh step");
            assert_eq!(r_out, f_out, "{name}:reset:t{tick}.outcome");
            assert_eq!(death_buf, fresh_deaths, "{name}:reset:t{tick}.deaths");
            assert_eq!(reused.discs_slice(), fresh.discs_slice(), "{name}:reset:t{tick}.discs");
            total_steps += 1;
        }
        assert_eq!(reused.state(), fresh.state(), "{name}:reset_in_place.final_state");
    }
    println!("  reset_in_place vs fresh session: {total_steps}/{total_steps} steps — ALL BIT-EXACT");
}
