//! Phase 3 parity & drift suite: compares `bonk-core` (`spawns` & `classic_world`)
//! tick-for-tick against the TS-exported fixtures in `validation/rust/`.

use std::collections::HashMap;

use bonk_core::classic_world::{
    ClassicMode, ClassicWorld, ClassicWorldOptions, PhysicsDisc, PhysicsProjectile, SwingState,
};
use bonk_core::map_state::{
    AuthoredCapZone, CapZoneState, DistanceJointData, JointCommon, NativeBody, NativeBodyType,
    NativeConstantForce, NativeFixture, NativeForceZone, NativeJoint, NativeMapPhysics,
    NativeShape, NativeShapeBox, NativeShapeChain, NativeShapeCircle, NativeShapePolygon,
    NativeSurface, PrismaticJointData, RevoluteJointData,
};
use bonk_core::spawns::{deal_native_spawns, NativeSpawn, NativeSpawnPlayer, NativeTeam};

mod common;
use common::{parse_json, Json};

fn read_fixture(name: &str) -> String {
    let p1 = format!("../../../validation/rust/{name}");
    let p2 = format!("../../../../validation/rust/{name}");
    std::fs::read_to_string(&p1)
        .or_else(|_| std::fs::read_to_string(&p2))
        .unwrap_or_else(|_| panic!("missing fixture {name}"))
}

fn pair_f64(j: &Json) -> [f64; 2] {
    let a = j.as_arr();
    [a[0].as_f64(), a[1].as_f64()]
}

fn parse_physics(j: &Json) -> NativeMapPhysics {
    let ftu = j.get("ftu").filter(|v| !v.is_null()).map(|v| v.as_i64() as i32);
    let ppm = j.get("ppm").unwrap().as_f64();
    let shapes = j
        .get("shapes")
        .unwrap()
        .as_arr()
        .iter()
        .map(|s| {
            if s.is_null() {
                return None;
            }
            let c = pair_f64(s.get("c").unwrap());
            let a = s.get("a").unwrap().as_f64();
            let sk = s.get("sk").unwrap().as_bool();
            match s.get("type").unwrap().as_str() {
                "bx" => Some(NativeShape::Box(NativeShapeBox {
                    w: s.get("w").unwrap().as_f64(),
                    h: s.get("h").unwrap().as_f64(),
                    c,
                    a,
                    sk,
                })),
                "ci" => Some(NativeShape::Circle(NativeShapeCircle {
                    r: s.get("r").unwrap().as_f64(),
                    c,
                    a,
                    sk,
                })),
                "po" => Some(NativeShape::Polygon(NativeShapePolygon {
                    v: s.get("v").unwrap().as_arr().iter().map(pair_f64).collect(),
                    c,
                    a,
                    s: s.get("s").unwrap().as_f64(),
                    sk,
                })),
                "ch" => Some(NativeShape::Chain(NativeShapeChain {
                    v: s.get("v").unwrap().as_arr().iter().map(pair_f64).collect(),
                    c,
                    a,
                    s: s.get("s").unwrap().as_f64(),
                    l: s.get("l").map(|v| v.as_bool()).unwrap_or(false),
                    sk,
                })),
                other => panic!("unknown shape {other}"),
            }
        })
        .collect();
    let fixtures = j
        .get("fixtures")
        .unwrap()
        .as_arr()
        .iter()
        .map(|f| {
            if f.is_null() {
                return None;
            }
            Some(NativeFixture {
                sh: f.get("sh").unwrap().as_i64() as usize,
                n: f.get("n").map(|v| v.as_str().to_string()).unwrap_or_default(),
                fr: f.get("fr").filter(|v| !v.is_null()).map(|v| v.as_f64()),
                fp: f.get("fp").filter(|v| !v.is_null()).map(|v| v.as_bool()),
                re: f.get("re").filter(|v| !v.is_null()).map(|v| v.as_f64()),
                de: f.get("de").filter(|v| !v.is_null()).map(|v| v.as_f64()),
                f: f.get("f").unwrap().as_i64() as u32,
                d: f.get("d").unwrap().as_bool(),
                np: f.get("np").unwrap().as_bool(),
                ng: f.get("ng").unwrap().as_bool(),
                ig: f.get("ig").unwrap().as_bool(),
            })
        })
        .collect();
    let bodies = j
        .get("bodies")
        .unwrap()
        .as_arr()
        .iter()
        .map(|b| {
            if b.is_null() {
                return None;
            }
            let s = b.get("s").unwrap();
            let cf = b.get("cf").unwrap();
            let fz = b.get("fz").unwrap();
            Some(NativeBody {
                s: NativeSurface {
                    body_type: match s.get("type").unwrap().as_str() {
                        "d" => NativeBodyType::Dynamic,
                        "k" => NativeBodyType::Kinematic,
                        _ => NativeBodyType::Static,
                    },
                    n: s.get("n").map(|v| v.as_str().to_string()).unwrap_or_default(),
                    fric: s.get("fric").unwrap().as_f64(),
                    fricp: s.get("fricp").unwrap().as_bool(),
                    re: s.get("re").unwrap().as_f64(),
                    de: s.get("de").unwrap().as_f64(),
                    ld: s.get("ld").unwrap().as_f64(),
                    ad: s.get("ad").unwrap().as_f64(),
                    fr: s.get("fr").unwrap().as_bool(),
                    bu: s.get("bu").unwrap().as_bool(),
                    f_c: s.get("f_c").unwrap().as_i64() as u16,
                    f_p: s.get("f_p").unwrap().as_bool(),
                    f_1: s.get("f_1").unwrap().as_bool(),
                    f_2: s.get("f_2").unwrap().as_bool(),
                    f_3: s.get("f_3").unwrap().as_bool(),
                    f_4: s.get("f_4").unwrap().as_bool(),
                },
                p: pair_f64(b.get("p").unwrap()),
                a: b.get("a").unwrap().as_f64(),
                lv: pair_f64(b.get("lv").unwrap()),
                av: b.get("av").unwrap().as_f64(),
                cf: NativeConstantForce {
                    x: cf.get("x").unwrap().as_f64(),
                    y: cf.get("y").unwrap().as_f64(),
                    ct: cf.get("ct").unwrap().as_f64(),
                    w: cf.get("w").unwrap().as_bool(),
                },
                fz: NativeForceZone {
                    on: fz.get("on").unwrap().as_bool(),
                    x: fz.get("x").unwrap().as_f64(),
                    y: fz.get("y").unwrap().as_f64(),
                    d: fz.get("d").unwrap().as_bool(),
                    p: fz.get("p").unwrap().as_bool(),
                    a: fz.get("a").unwrap().as_bool(),
                    t: fz.get("t").unwrap().as_i64() as i32,
                    cf: fz.get("cf").unwrap().as_f64(),
                },
                fx: b
                    .get("fx")
                    .unwrap()
                    .as_arr()
                    .iter()
                    .map(|v| v.as_i64() as usize)
                    .collect(),
            })
        })
        .collect();
    let parse_common = |d: &Json| JointCommon {
        cc: d.get("cc").map(|v| v.as_bool()).unwrap_or(false),
        bf: d.get("bf").map(|v| v.as_f64()).unwrap_or(0.0),
        dl: d.get("dl").filter(|v| !v.is_null()).map(|v| v.as_bool()),
    };
    let joints = j
        .get("joints")
        .unwrap()
        .as_arr()
        .iter()
        .map(|jn| {
            if jn.is_null() {
                return None;
            }
            match jn.get("type").unwrap().as_str() {
                "rv" => {
                    let d = jn.get("d").unwrap();
                    Some(NativeJoint::Revolute {
                        ba: jn.get("ba").unwrap().as_i64() as i32,
                        bb: jn.get("bb").unwrap().as_i64() as i32,
                        aa: pair_f64(jn.get("aa").unwrap()),
                        ab: pair_f64(jn.get("ab").unwrap()),
                        ra: jn.get("ra").map(|v| v.as_f64()).unwrap_or(0.0),
                        d: RevoluteJointData {
                            common: parse_common(d),
                            la: d.get("la").unwrap().as_f64(),
                            ua: d.get("ua").unwrap().as_f64(),
                            mmt: d.get("mmt").unwrap().as_f64(),
                            ms: d.get("ms").unwrap().as_f64(),
                            el: d.get("el").unwrap().as_bool(),
                            em: d.get("em").unwrap().as_bool(),
                        },
                    })
                }
                "p" => {
                    let d = jn.get("d").unwrap();
                    Some(NativeJoint::Prismatic {
                        ba: jn.get("ba").unwrap().as_i64() as i32,
                        bb: jn.get("bb").unwrap().as_i64() as i32,
                        aa: pair_f64(jn.get("aa").unwrap()),
                        ab: pair_f64(jn.get("ab").unwrap()),
                        axa: pair_f64(jn.get("axa").unwrap()),
                        cs: jn.get("cs").map(|v| v.as_i64() as i32).unwrap_or(0),
                        d: PrismaticJointData {
                            common: parse_common(d),
                            lt: d.get("lt").unwrap().as_f64(),
                            ut: d.get("ut").unwrap().as_f64(),
                            mmf: d.get("mmf").unwrap().as_f64(),
                            ms: d.get("ms").unwrap().as_f64(),
                            el: d.get("el").unwrap().as_bool(),
                            em: d.get("em").unwrap().as_bool(),
                            cd: d.get("cd").map(|v| v.as_bool()).unwrap_or(false),
                        },
                    })
                }
                "d" => {
                    let d = jn.get("d").unwrap();
                    Some(NativeJoint::Distance {
                        ba: jn.get("ba").unwrap().as_i64() as i32,
                        bb: jn.get("bb").unwrap().as_i64() as i32,
                        aa: pair_f64(jn.get("aa").unwrap()),
                        ab: pair_f64(jn.get("ab").unwrap()),
                        len: jn.get("len").unwrap().as_f64(),
                        d: DistanceJointData {
                            common: parse_common(d),
                            fh: d.get("fh").unwrap().as_f64(),
                            dr: d.get("dr").unwrap().as_f64(),
                        },
                    })
                }
                "lpj" => Some(NativeJoint::LinearPath {
                    ba: jn.get("ba").unwrap().as_i64() as i32,
                    bb: jn.get("bb").unwrap().as_i64() as i32,
                    pax: jn.get("pax").unwrap().as_f64(),
                    pay: jn.get("pay").unwrap().as_f64(),
                    pa: jn.get("pa").unwrap().as_f64(),
                    pf: jn.get("pf").unwrap().as_f64(),
                    pms: jn.get("pms").unwrap().as_f64(),
                    plen: jn.get("plen").unwrap().as_f64(),
                    d: parse_common(jn.get("d").unwrap()),
                }),
                "lsj" => Some(NativeJoint::LinearSpring {
                    ba: jn.get("ba").unwrap().as_i64() as i32,
                    bb: jn.get("bb").unwrap().as_i64() as i32,
                    sax: jn.get("sax").unwrap().as_f64(),
                    say: jn.get("say").unwrap().as_f64(),
                    sf: jn.get("sf").unwrap().as_f64(),
                    slen: jn.get("slen").unwrap().as_f64(),
                    d: parse_common(jn.get("d").unwrap()),
                }),
                "g" => Some(NativeJoint::Gear {
                    ja: jn.get("ja").unwrap().as_i64() as usize,
                    jb: jn.get("jb").unwrap().as_i64() as usize,
                    r: jn.get("r").unwrap().as_f64(),
                }),
                other => panic!("unknown joint type {other}"),
            }
        })
        .collect();
    let bro = j
        .get("bro")
        .unwrap()
        .as_arr()
        .iter()
        .map(|v| v.as_i64() as usize)
        .collect();
    let ss = j
        .get("ss")
        .unwrap()
        .as_arr()
        .iter()
        .map(|e| {
            let a = e.as_arr();
            (a[0].as_i64() as usize, a[1].as_f64())
        })
        .collect();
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

fn parse_disc(j: &Json) -> Option<PhysicsDisc> {
    if j.is_null() {
        return None;
    }
    let swing = j.get("swing").filter(|v| !v.is_null()).map(|sw| SwingState {
        b: sw.get("b").unwrap().as_i64() as usize,
        p: pair_f64(sw.get("p").unwrap()),
        l: sw.get("l").unwrap().as_f64(),
    });
    Some(PhysicsDisc {
        id: j.get("id").unwrap().as_i64() as usize,
        x: j.get("x").unwrap().as_f64(),
        y: j.get("y").unwrap().as_f64(),
        xv: j.get("xv").unwrap().as_f64(),
        yv: j.get("yv").unwrap().as_f64(),
        angle: j.get("angle").unwrap().as_f64(),
        angular_velocity: j.get("angularVelocity").unwrap().as_f64(),
        radius: j.get("radius").unwrap().as_f64(),
        energy: j.get("energy").unwrap().as_f64(),
        heavy: j.get("heavy").unwrap().as_bool(),
        alive: j.get("alive").unwrap().as_bool(),
        lhid: j.get("lhid").map(|v| v.as_i64() as i32).unwrap_or(-1),
        lht: j.get("lht").map(|v| v.as_i64() as i32).unwrap_or(0),
        sx: j.get("sx").map(|v| v.as_f64()).unwrap_or(0.0),
        sy: j.get("sy").map(|v| v.as_f64()).unwrap_or(0.0),
        sxv: j.get("sxv").map(|v| v.as_f64()).unwrap_or(0.0),
        syv: j.get("syv").map(|v| v.as_f64()).unwrap_or(0.0),
        ni: j.get("ni").map(|v| v.as_bool()).unwrap_or(false),
        ds: j.get("ds").map(|v| v.as_i64() as i32).unwrap_or(0),
        da: j.get("da").map(|v| v.as_f64()).unwrap_or(0.0),
        vt: j.get("vt").map(|v| v.as_i64() as i32).unwrap_or(0),
        swing,
    })
}

#[test]
fn spawns_match_ts_exactly() {
    let root = parse_json(&read_fixture("spawns.json"));
    for sc in root.as_arr() {
        let name = sc.get("name").unwrap().as_str();
        let seed = sc.get("seed").unwrap().as_i64() as u64;
        let tea = sc.get("teamsEnabled").unwrap().as_bool();
        let spawns: Vec<NativeSpawn> = sc
            .get("spawns")
            .unwrap()
            .as_arr()
            .iter()
            .map(|s| NativeSpawn {
                x: s.get("x").unwrap().as_f64(),
                y: s.get("y").unwrap().as_f64(),
                xv: s.get("xv").unwrap().as_f64(),
                yv: s.get("yv").unwrap().as_f64(),
                priority: s.get("priority").unwrap().as_i64(),
                ffa: s.get("ffa").unwrap().as_bool(),
                red: s.get("red").unwrap().as_bool(),
                blue: s.get("blue").unwrap().as_bool(),
                green: s.get("green").unwrap().as_bool(),
                yellow: s.get("yellow").unwrap().as_bool(),
            })
            .collect();
        let players: Vec<NativeSpawnPlayer> = sc
            .get("players")
            .unwrap()
            .as_arr()
            .iter()
            .map(|p| NativeSpawnPlayer {
                id: p.get("id").unwrap().as_i64() as u32,
                team: NativeTeam::from_u8(p.get("team").unwrap().as_i64() as u8).unwrap(),
                spectator: p.get("spectator").map(|v| v.as_bool()).unwrap_or(false),
            })
            .collect();

        let expected = sc.get("expected").unwrap();
        let actual = deal_native_spawns(&spawns, &players, seed, tea);
        assert_eq!(actual.seed, expected.get("seed").unwrap().as_i64() as u64, "{name}: seed");
        let exp_a = expected.get("assignments").unwrap().as_arr();
        assert_eq!(actual.assignments.len(), exp_a.len(), "{name}: count");
        for (a, e) in actual.assignments.iter().zip(exp_a.iter()) {
            assert_eq!(a.player_id, e.get("playerId").unwrap().as_i64() as u32, "{name}: player_id");
            assert_eq!(a.spawn_index, e.get("spawnIndex").unwrap().as_i64() as usize, "{name}: spawn_index");
            assert_eq!(a.x.to_bits(), e.get("x").unwrap().as_f64().to_bits(), "{name}: x");
            assert_eq!(a.y.to_bits(), e.get("y").unwrap().as_f64().to_bits(), "{name}: y");
        }
    }
}

fn fmt_f64_bits(v: f64) -> String {
    if v.is_nan() {
        format!("NaN(0x{:016x})", v.to_bits())
    } else if v.is_infinite() {
        format!("{}inf(0x{:016x})", if v.is_sign_negative() { "-" } else { "+" }, v.to_bits())
    } else {
        format!("{v:?}(0x{:016x})", v.to_bits())
    }
}

fn check_exact_f64(
    label: &str,
    av: f64,
    ev: f64,
    max_diff: &mut f64,
    sample_count: &mut usize,
    tick_exact: &mut bool,
    first_drift: &mut Option<String>,
) {
    *sample_count += 1;
    let diff = if av.is_finite() && ev.is_finite() {
        (av - ev).abs()
    } else if av.to_bits() == ev.to_bits() {
        0.0
    } else {
        f64::INFINITY
    };
    if diff > *max_diff || diff.is_nan() {
        *max_diff = diff;
    }
    if av.to_bits() != ev.to_bits() || av.is_nan() || ev.is_nan() {
        *tick_exact = false;
        if first_drift.is_none() {
            *first_drift = Some(format!(
                "{label}: rust={} ts={} diff={diff:.3e}",
                fmt_f64_bits(av),
                fmt_f64_bits(ev),
            ));
        }
    }
}

#[test]
fn classic_world_parity_and_drift_report() {
    let root = parse_json(&read_fixture("classic_world_traces.json"));
    let traces = root.as_arr();
    assert_eq!(traces.len(), 9, "expected all 9 original classic world traces");

    let mut world = ClassicWorld::new();
    let mut report = Vec::new();
    let mut failures = Vec::new();
    let mut total_ticks = 0usize;
    let mut total_exact_ticks = 0usize;

    for trace in traces {
        let name = trace.get("name").unwrap().as_str();
        let mode = ClassicMode::from_code(trace.get("mode").unwrap().as_str()).unwrap();
        let opts_j = trace.get("options").unwrap();
        let options = ClassicWorldOptions {
            mode,
            fly: opts_j.get("fly").map(|v| v.as_bool()).unwrap_or(false),
            no_collision: opts_j.get("noCollision").map(|v| v.as_bool()).unwrap_or(false),
            quality: opts_j.get("quality").map(|v| v.as_i64() as u8).unwrap_or(2),
            ..Default::default()
        };

        let mut physics = parse_physics(trace.get("initialPhysics").unwrap());
        let mut discs: Vec<Option<PhysicsDisc>> = trace
            .get("initialDiscs")
            .unwrap()
            .as_arr()
            .iter()
            .map(parse_disc)
            .collect();
        let mut cap_zones: Vec<CapZoneState> = trace
            .get("authoredCapZones")
            .unwrap()
            .as_arr()
            .iter()
            .map(|cz| {
                CapZoneState::from_authored(&AuthoredCapZone {
                    i: cz.get("i").unwrap().as_i64() as usize,
                    ty: cz.get("ty").unwrap().as_i64() as i32,
                    l: cz.get("l").unwrap().as_f64(),
                })
            })
            .collect();
        let mut projectiles: Vec<Option<PhysicsProjectile>> = Vec::new();

        let steps = trace.get("steps").unwrap().as_arr();
        assert!(!steps.is_empty(), "{name}: trace must have at least one tick");
        total_ticks += steps.len();

        let mut max_disc_diff = 0.0f64;
        let mut max_body_diff = 0.0f64;
        let mut disc_samples = 0usize;
        let mut body_samples = 0usize;
        let mut bit_exact_ticks = 0usize;
        let mut first_drift: Option<String> = None;

        for step_j in steps {
            let tick = step_j.get("tick").unwrap().as_i64();
            let mut inputs = HashMap::new();
            if let Json::Obj(entries) = step_j.get("inputs").unwrap() {
                for (k, v) in entries {
                    inputs.insert(k.parse::<usize>().unwrap(), v.as_i64() as u8);
                }
            }

            let res = world.step(&physics, &discs, &inputs, &projectiles, &cap_zones, &options);
            let mut tick_exact = true;

            let exp_discs = step_j.get("discs").unwrap().as_arr();
            if res.discs.len() != exp_discs.len() {
                tick_exact = false;
                if first_drift.is_none() {
                    first_drift = Some(format!(
                        "tick {tick} discs.len(): rust={} ts={}",
                        res.discs.len(),
                        exp_discs.len()
                    ));
                }
            }
            for (di, exp_d) in exp_discs.iter().enumerate() {
                let act_d = res.discs.get(di).and_then(|d| d.as_ref());
                if exp_d.is_null() {
                    if act_d.is_some() {
                        tick_exact = false;
                        if first_drift.is_none() {
                            first_drift = Some(format!("tick {tick} disc[{di}]: expected null, got alive"));
                        }
                    }
                    continue;
                }
                let Some(ad) = act_d else {
                    tick_exact = false;
                    if first_drift.is_none() {
                        first_drift = Some(format!("tick {tick} disc[{di}]: expected alive, got null"));
                    }
                    continue;
                };
                for (field, av, ev) in [
                    ("x", ad.x, exp_d.get("x").unwrap().as_f64()),
                    ("y", ad.y, exp_d.get("y").unwrap().as_f64()),
                    ("xv", ad.xv, exp_d.get("xv").unwrap().as_f64()),
                    ("yv", ad.yv, exp_d.get("yv").unwrap().as_f64()),
                    ("angle", ad.angle, exp_d.get("angle").unwrap().as_f64()),
                    (
                        "angularVelocity",
                        ad.angular_velocity,
                        exp_d.get("angularVelocity").unwrap().as_f64(),
                    ),
                    ("energy", ad.energy, exp_d.get("energy").unwrap().as_f64()),
                ] {
                    check_exact_f64(
                        &format!("tick {tick} disc[{di}].{field}"),
                        av,
                        ev,
                        &mut max_disc_diff,
                        &mut disc_samples,
                        &mut tick_exact,
                        &mut first_drift,
                    );
                }
            }

            let exp_bodies = step_j.get("bodies").unwrap().as_arr();
            if res.physics.bodies.len() != exp_bodies.len() {
                tick_exact = false;
                if first_drift.is_none() {
                    first_drift = Some(format!(
                        "tick {tick} bodies.len(): rust={} ts={}",
                        res.physics.bodies.len(),
                        exp_bodies.len()
                    ));
                }
            }
            for (bi, exp_b) in exp_bodies.iter().enumerate() {
                let act_b = res.physics.bodies.get(bi).and_then(|b| b.as_ref());
                if exp_b.is_null() {
                    if act_b.is_some() {
                        tick_exact = false;
                        if first_drift.is_none() {
                            first_drift = Some(format!("tick {tick} body[{bi}]: expected null, got present"));
                        }
                    }
                    continue;
                }
                let Some(ab) = act_b else {
                    tick_exact = false;
                    if first_drift.is_none() {
                        first_drift = Some(format!("tick {tick} body[{bi}]: expected present, got null"));
                    }
                    continue;
                };
                let ep = pair_f64(exp_b.get("p").unwrap());
                let elv = pair_f64(exp_b.get("lv").unwrap());
                let ea = exp_b.get("a").unwrap().as_f64();
                let eav = exp_b.get("av").unwrap().as_f64();
                for (field, av, ev) in [
                    ("p.x", ab.p[0], ep[0]),
                    ("p.y", ab.p[1], ep[1]),
                    ("lv.x", ab.lv[0], elv[0]),
                    ("lv.y", ab.lv[1], elv[1]),
                    ("a", ab.a, ea),
                    ("av", ab.av, eav),
                ] {
                    check_exact_f64(
                        &format!("tick {tick} body[{bi}].{field}"),
                        av,
                        ev,
                        &mut max_body_diff,
                        &mut body_samples,
                        &mut tick_exact,
                        &mut first_drift,
                    );
                }
            }

            if tick_exact {
                bit_exact_ticks += 1;
            }
            physics = res.physics;
            discs = res.discs;
            projectiles = res.projectiles;
            cap_zones = res.cap_zones;
        }

        total_exact_ticks += bit_exact_ticks;
        let disc_str = if disc_samples == 0 {
            "n/a".to_string()
        } else {
            format!("{max_disc_diff:.3e}")
        };
        let body_str = if body_samples == 0 {
            "n/a".to_string()
        } else {
            format!("{max_body_diff:.3e}")
        };
        let line = format!(
            "  {name:20} ticks={:2}  exact={:2}/{:2}  max_disc_diff={disc_str}  max_body_diff={body_str}  first={}",
            steps.len(),
            bit_exact_ticks,
            steps.len(),
            first_drift.as_deref().unwrap_or("EXACT"),
        );
        report.push(line.clone());
        if bit_exact_ticks != steps.len() || first_drift.is_some() {
            failures.push(line);
        }
    }

    assert_eq!(total_ticks, 460, "expected 460 total recorded ticks");
    println!("\n=== PHASE 3 RUST VS TS PARITY REPORT ({total_exact_ticks}/{total_ticks} bit-exact) ===");
    for l in &report {
        println!("{l}");
    }
    assert!(
        failures.is_empty(),
        "bit-exact parity failed on {} trace(s):\n{}",
        failures.len(),
        failures.join("\n")
    );
}

/// Independent live two-player collision check against exact IEEE-754 checkpoints
/// captured from local TS `createNativeClassicWorld().step()` on `simple_b` with
/// spawn coordinates converted from center-relative pixels via `(x+365)/ppm, (y+250)/ppm`
/// and constant opposing inputs `{0: 2 (right), 1: 1 (left)}` (0-based ticks).
#[test]
fn live_two_player_collision_matches_ts_bits() {
    let root = parse_json(&read_fixture("classic_world_traces.json"));
    let trace = root
        .as_arr()
        .iter()
        .find(|t| t.get("name").unwrap().as_str() == "simple_b")
        .expect("missing simple_b trace");
    let opts_j = trace.get("options").unwrap();
    let options = ClassicWorldOptions {
        mode: ClassicMode::Classic,
        fly: opts_j.get("fly").map(|v| v.as_bool()).unwrap_or(false),
        no_collision: opts_j.get("noCollision").map(|v| v.as_bool()).unwrap_or(false),
        quality: opts_j.get("quality").map(|v| v.as_i64() as u8).unwrap_or(1),
        ..Default::default()
    };

    let mut physics = parse_physics(trace.get("initialPhysics").unwrap());
    let ppm = physics.ppm;
    let mut discs: Vec<Option<PhysicsDisc>> = trace
        .get("initialDiscs")
        .unwrap()
        .as_arr()
        .iter()
        .map(|j| {
            let mut d = parse_disc(j).unwrap();
            d.x = (d.x + 365.0) / ppm;
            d.y = (d.y + 250.0) / ppm;
            Some(d)
        })
        .collect();
    let mut cap_zones: Vec<CapZoneState> = Vec::new();
    let mut projectiles: Vec<Option<PhysicsProjectile>> = Vec::new();
    let inputs = HashMap::from([(0usize, 2u8), (1usize, 1u8)]);

    // (tick, d0.x, d0.xv, d1.x, d1.xv) — all y=15.0, yv=angle=angular_velocity=+0.0.
    let checkpoints: &[(usize, u64, u64, u64, u64)] = &[
        (0, 0x4031ae1430508956, 0x3fd9976a5c0601ea, 0x403efc967a5a2155, 0xbfd9976a5c0601ea),
        (27, 0x40370fdef9b6c1c8, 0x40264ac44699b77b, 0x40399acbb0f3e8e3, 0xc0264ac44699b77b),
        (28, 0x40373b007f866172, 0xc025ee1dca7e182c, 0x40396faa2b244939, 0x4025ee1dca7e182c),
        (29, 0x4036e0e071090df1, 0xc0251f83655f9242, 0x4039c9ca39a19cba, 0x40251f83655f9242),
    ];

    let mut world = ClassicWorld::new();
    let mut checked = 0usize;
    for tick in 0..30usize {
        let res = world.step(&physics, &discs, &inputs, &projectiles, &cap_zones, &options);
        assert_eq!(res.discs.len(), 2, "tick {tick}: expected 2 disc slots");
        let d0 = res.discs[0].as_ref().unwrap_or_else(|| panic!("tick {tick}: disc 0 died"));
        let d1 = res.discs[1].as_ref().unwrap_or_else(|| panic!("tick {tick}: disc 1 died"));
        assert!(d0.alive && d1.alive, "tick {tick}: both discs must remain alive");

        if let Some(&(_, d0x, d0xv, d1x, d1xv)) = checkpoints.iter().find(|c| c.0 == tick) {
            assert_eq!(d0.x.to_bits(), d0x, "tick {tick} d0.x: rust={}", fmt_f64_bits(d0.x));
            assert_eq!(d0.xv.to_bits(), d0xv, "tick {tick} d0.xv: rust={}", fmt_f64_bits(d0.xv));
            assert_eq!(d1.x.to_bits(), d1x, "tick {tick} d1.x: rust={}", fmt_f64_bits(d1.x));
            assert_eq!(d1.xv.to_bits(), d1xv, "tick {tick} d1.xv: rust={}", fmt_f64_bits(d1.xv));
            for (name, d) in [("d0", d0), ("d1", d1)] {
                assert_eq!(d.y.to_bits(), 15.0f64.to_bits(), "tick {tick} {name}.y");
                assert_eq!(d.yv.to_bits(), 0.0f64.to_bits(), "tick {tick} {name}.yv");
                assert_eq!(d.angle.to_bits(), 0.0f64.to_bits(), "tick {tick} {name}.angle");
                assert_eq!(
                    d.angular_velocity.to_bits(),
                    0.0f64.to_bits(),
                    "tick {tick} {name}.angular_velocity"
                );
            }
            checked += 1;
        }

        physics = res.physics;
        discs = res.discs;
        projectiles = res.projectiles;
        cap_zones = res.cap_zones;
    }
    assert_eq!(checked, checkpoints.len());
}
