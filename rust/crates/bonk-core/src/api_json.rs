//! Public JSON codecs for external integrations (gated behind `json` feature):
//! - Raw Bonk authored map normalization (`parse_raw_map_arena_json`, `parse_arena_or_raw_map_json`)
//! - Full read-only snapshot & event serialization (`session_snapshot_to_json`, `session_events_to_json`)
//! - Exact bit-for-bit checkpoint save/restore (`session_checkpoint_to_json`, `session_checkpoint_from_json`)
//! - Football full state serialization (`football_state_to_json`, `football_state_from_json`)

use crate::arena_json;
use crate::classic_world::{
    CapZoneContact, CapZoneTeamGoal, PhysicsDisc, PhysicsProjectile, SwingState,
};
use crate::football::{
    FootballBall, FootballPlayer, FootballPlayerDisc, FootballSound, FootballState,
};
use crate::map_state::{
    AuthoredCapZone, CapZoneState, DistanceJointData, JointCommon, NativeBody, NativeBodyType,
    NativeConstantForce, NativeFixture, NativeForceZone, NativeJoint, NativeMapPhysics,
    NativeShape, NativeShapeBox, NativeShapeChain, NativeShapeCircle, NativeShapePolygon,
    NativeSurface, PrismaticJointData, RevoluteJointData,
};
use crate::safe_trig::{safe_atan2, safe_cos, safe_sin, safe_tan};
use crate::session::{
    DiscDeath, DynamicArena, RoundResult, SessionArena, SessionCheckpoint, SessionEvents,
    SessionPhase, SessionSnapshot, StaticArenaSettings,
};
use crate::spawns::NativeSpawn;
use serde_json::{json, Value};

const MAP_ORIGIN_X: f64 = 365.0;
const MAP_ORIGIN_Y: f64 = 250.0;

#[inline]
fn rotate(x: f64, y: f64, angle: f64) -> [f64; 2] {
    let c = safe_cos(angle);
    let s = safe_sin(angle);
    [x * c - y * s, x * s + y * c]
}

fn req<'a>(obj: &'a Value, key: &str, ctx: &str) -> Result<&'a Value, String> {
    obj.get(key)
        .ok_or_else(|| format!("{ctx}: missing required field `{key}`"))
}

fn req_f64(obj: &Value, key: &str, ctx: &str) -> Result<f64, String> {
    let v = req(obj, key, ctx)?
        .as_f64()
        .ok_or_else(|| format!("{ctx}.{key}: expected finite number"))?;
    if !v.is_finite() {
        return Err(format!("{ctx}.{key}: expected finite number"));
    }
    Ok(v)
}

fn req_i64(obj: &Value, key: &str, ctx: &str) -> Result<i64, String> {
    let v = req(obj, key, ctx)?;
    v.as_i64()
        .or_else(|| v.as_f64().filter(|n| n.is_finite() && n.fract() == 0.0).map(|n| n as i64))
        .ok_or_else(|| format!("{ctx}.{key}: expected integer"))
}

fn req_bool(obj: &Value, key: &str, ctx: &str) -> Result<bool, String> {
    req(obj, key, ctx)?
        .as_bool()
        .ok_or_else(|| format!("{ctx}.{key}: expected bool"))
}

fn opt_f64(obj: &Value, key: &str, default: f64) -> f64 {
    obj.get(key)
        .and_then(Value::as_f64)
        .filter(|n| n.is_finite())
        .unwrap_or(default)
}

fn opt_i64(obj: &Value, key: &str, default: i64) -> i64 {
    obj.get(key)
        .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|n| n as i64)))
        .unwrap_or(default)
}

fn opt_bool(obj: &Value, key: &str, default: bool) -> bool {
    obj.get(key).and_then(Value::as_bool).unwrap_or(default)
}

fn opt_string(obj: &Value, key: &str) -> String {
    obj.get(key)
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string()
}

fn parse_point(val: &Value, ctx: &str) -> Result<[f64; 2], String> {
    let arr = val
        .as_array()
        .ok_or_else(|| format!("{ctx}: expected [x, y] array"))?;
    if arr.len() != 2 {
        return Err(format!("{ctx}: expected length 2, got {}", arr.len()));
    }
    let x = arr[0]
        .as_f64()
        .filter(|n| n.is_finite())
        .ok_or_else(|| format!("{ctx}[0]: expected finite number"))?;
    let y = arr[1]
        .as_f64()
        .filter(|n| n.is_finite())
        .ok_or_else(|| format!("{ctx}[1]: expected finite number"))?;
    Ok([x, y])
}

/// Normalize an authored raw Bonk map JSON object into a `NativeMapPhysics`,
/// matching `normalizeNativeMap` in `src/core/native-map-state.ts` (including
/// `(365, 250)` origin offset, `ppm` scaling, and `SafeTrig` rounding).
pub fn normalize_raw_map_physics(root: &Value) -> Result<NativeMapPhysics, String> {
    let raw_phys = req(root, "physics", "map")?;
    let supplied_ppm = req_f64(raw_phys, "ppm", "map.physics")?;
    let ppm = if (2.0..=300.0).contains(&supplied_ppm) {
        supplied_ppm
    } else {
        15.0
    };

    let raw_shapes = req(raw_phys, "shapes", "map.physics")?
        .as_array()
        .ok_or_else(|| "map.physics.shapes: expected array".to_string())?;
    let mut shapes: Vec<Option<NativeShape>> = Vec::with_capacity(raw_shapes.len());
    for (idx, item) in raw_shapes.iter().enumerate() {
        if item.is_null() {
            shapes.push(None);
            continue;
        }
        let ctx = format!("physics.shapes[{idx}]");
        let stype = req(item, "type", &ctx)?
            .as_str()
            .ok_or_else(|| format!("{ctx}.type: expected string"))?;
        let raw_c = parse_point(req(item, "c", &ctx)?, &format!("{ctx}.c"))?;
        let c = [raw_c[0] / ppm, raw_c[1] / ppm];
        let a = opt_f64(item, "a", 0.0);
        let sk = opt_bool(item, "sk", false);
        let shape = match stype {
            "bx" => {
                let w = req_f64(item, "w", &ctx)?;
                let h = req_f64(item, "h", &ctx)?;
                if w <= 0.0 || h <= 0.0 {
                    return Err(format!("{ctx}: dimensions must be positive"));
                }
                NativeShape::Box(NativeShapeBox {
                    w: w / ppm,
                    h: h / ppm,
                    c,
                    a,
                    sk,
                })
            }
            "ci" => {
                let r = req_f64(item, "r", &ctx)?;
                if r <= 0.0 {
                    return Err(format!("{ctx}.r: must be positive"));
                }
                NativeShape::Circle(NativeShapeCircle {
                    r: r / ppm,
                    c,
                    a,
                    sk,
                })
            }
            "po" | "ch" => {
                let s = opt_f64(item, "s", 1.0);
                let raw_verts = req(item, "v", &ctx)?
                    .as_array()
                    .ok_or_else(|| format!("{ctx}.v: expected array"))?;
                let mut verts: Vec<[f64; 2]> = Vec::with_capacity(raw_verts.len());
                for (vi, rv) in raw_verts.iter().enumerate() {
                    let pt = parse_point(rv, &format!("{ctx}.v[{vi}]"))?;
                    let sx = (pt[0] / ppm) * s;
                    let sy = (pt[1] / ppm) * s;
                    let rot = rotate(sx, sy, a);
                    let v = [rot[0] + c[0], rot[1] + c[1]];
                    if let Some(prev) = verts.last() {
                        if prev[0] == v[0] && prev[1] == v[1] {
                            continue;
                        }
                    }
                    verts.push(v);
                }
                if stype == "ch" {
                    let l = opt_bool(item, "l", false);
                    NativeShape::Chain(NativeShapeChain {
                        v: verts,
                        c,
                        a,
                        s,
                        l,
                        sk,
                    })
                } else {
                    NativeShape::Polygon(NativeShapePolygon { v: verts, c, a, s, sk })
                }
            }
            other => return Err(format!("{ctx}.type `{other}` is unsupported")),
        };
        shapes.push(Some(shape));
    }

    let raw_fixtures = req(raw_phys, "fixtures", "map.physics")?
        .as_array()
        .ok_or_else(|| "map.physics.fixtures: expected array".to_string())?;
    let mut fixtures: Vec<Option<NativeFixture>> = Vec::with_capacity(raw_fixtures.len());
    for (idx, item) in raw_fixtures.iter().enumerate() {
        if item.is_null() {
            fixtures.push(None);
            continue;
        }
        let ctx = format!("physics.fixtures[{idx}]");
        let sh = req_i64(item, "sh", &ctx)?;
        if sh < 0 {
            return Err(format!("{ctx}.sh: must be nonnegative"));
        }
        fixtures.push(Some(NativeFixture {
            sh: sh as usize,
            n: opt_string(item, "n"),
            fr: item.get("fr").and_then(Value::as_f64),
            fp: item.get("fp").and_then(Value::as_bool),
            re: item.get("re").and_then(Value::as_f64),
            de: item.get("de").and_then(Value::as_f64),
            f: opt_i64(item, "f", 0) as u32,
            d: opt_bool(item, "d", false),
            np: opt_bool(item, "np", false),
            ng: opt_bool(item, "ng", false),
            ig: opt_bool(item, "ig", false),
        }));
    }

    let raw_bodies = req(raw_phys, "bodies", "map.physics")?
        .as_array()
        .ok_or_else(|| "map.physics.bodies: expected array".to_string())?;
    let mut bodies: Vec<Option<NativeBody>> = Vec::with_capacity(raw_bodies.len());
    for (idx, item) in raw_bodies.iter().enumerate() {
        if item.is_null() {
            bodies.push(None);
            continue;
        }
        let ctx = format!("physics.bodies[{idx}]");
        let raw_s = req(item, "s", &ctx)?;
        let sctx = format!("{ctx}.s");
        let btype = match req(raw_s, "type", &sctx)?
            .as_str()
            .ok_or_else(|| format!("{sctx}.type: expected string"))?
        {
            "s" => NativeBodyType::Static,
            "d" => NativeBodyType::Dynamic,
            "k" => NativeBodyType::Kinematic,
            other => return Err(format!("{sctx}.type `{other}` must be s, d or k")),
        };
        let cat = req_i64(raw_s, "f_c", &sctx)?;
        if !(-32768..=32767).contains(&cat) {
            return Err(format!("{sctx}.f_c: must be a 16-bit signed integer"));
        }
        let s = NativeSurface {
            body_type: btype,
            n: opt_string(raw_s, "n"),
            fric: req_f64(raw_s, "fric", &sctx)?,
            fricp: req_bool(raw_s, "fricp", &sctx)?,
            re: req_f64(raw_s, "re", &sctx)?,
            de: req_f64(raw_s, "de", &sctx)?,
            ld: req_f64(raw_s, "ld", &sctx)?,
            ad: req_f64(raw_s, "ad", &sctx)?,
            fr: req_bool(raw_s, "fr", &sctx)?,
            bu: req_bool(raw_s, "bu", &sctx)?,
            f_c: (cat as i16) as u16,
            f_p: req_bool(raw_s, "f_p", &sctx)?,
            f_1: req_bool(raw_s, "f_1", &sctx)?,
            f_2: req_bool(raw_s, "f_2", &sctx)?,
            f_3: req_bool(raw_s, "f_3", &sctx)?,
            f_4: req_bool(raw_s, "f_4", &sctx)?,
        };
        let p_raw = parse_point(req(item, "p", &ctx)?, &format!("{ctx}.p"))?;
        let lv_raw = parse_point(req(item, "lv", &ctx)?, &format!("{ctx}.lv"))?;
        let av_raw = req_f64(item, "av", &ctx)?;
        let cf = if let Some(raw_cf) = item.get("cf").filter(|v| !v.is_null()) {
            let x = opt_f64(raw_cf, "x", 0.0) / 30.0;
            let y = opt_f64(raw_cf, "y", 0.0) / 30.0;
            let ct = opt_f64(raw_cf, "ct", 0.0) / 30.0;
            let w = opt_bool(raw_cf, "w", true);
            if btype == NativeBodyType::Static {
                NativeConstantForce {
                    x: 0.0,
                    y: 0.0,
                    ct: 0.0,
                    w,
                }
            } else {
                NativeConstantForce { x, y, ct, w }
            }
        } else {
            NativeConstantForce {
                x: 0.0,
                y: 0.0,
                ct: 0.0,
                w: true,
            }
        };
        let fz = if let Some(raw_fz) = item.get("fz").filter(|v| !v.is_null()) {
            NativeForceZone {
                on: opt_bool(raw_fz, "on", false),
                x: opt_f64(raw_fz, "x", 0.0),
                y: opt_f64(raw_fz, "y", 0.0),
                d: opt_bool(raw_fz, "d", true),
                p: opt_bool(raw_fz, "p", true),
                a: opt_bool(raw_fz, "a", true),
                t: opt_i64(raw_fz, "t", 0) as i32,
                cf: opt_f64(raw_fz, "cf", 0.0),
            }
        } else {
            NativeForceZone {
                on: false,
                x: 0.0,
                y: 0.0,
                d: true,
                p: true,
                a: true,
                t: 0,
                cf: 0.0,
            }
        };
        let fx_arr = req(item, "fx", &ctx)?
            .as_array()
            .ok_or_else(|| format!("{ctx}.fx: expected array"))?;
        let mut fx = Vec::with_capacity(fx_arr.len());
        for (fi, fv) in fx_arr.iter().enumerate() {
            let id = fv
                .as_i64()
                .ok_or_else(|| format!("{ctx}.fx[{fi}]: expected integer"))?;
            if id < 0 {
                return Err(format!("{ctx}.fx[{fi}]: must be nonnegative"));
            }
            fx.push(id as usize);
        }
        let is_static = btype == NativeBodyType::Static;
        bodies.push(Some(NativeBody {
            s,
            p: [(p_raw[0] + MAP_ORIGIN_X) / ppm, (p_raw[1] + MAP_ORIGIN_Y) / ppm],
            a: req_f64(item, "a", &ctx)?,
            lv: if is_static { [0.0, 0.0] } else { lv_raw },
            av: if is_static { 0.0 } else { av_raw },
            cf,
            fz,
            fx,
        }));
    }

    let mut joints: Vec<Option<NativeJoint>> = Vec::new();
    if let Some(raw_joints) = raw_phys.get("joints").and_then(Value::as_array) {
        joints.reserve(raw_joints.len());
        for (idx, item) in raw_joints.iter().enumerate() {
            if item.is_null() {
                joints.push(None);
                continue;
            }
            let ctx = format!("physics.joints[{idx}]");
            let jtype = req(item, "type", &ctx)?
                .as_str()
                .ok_or_else(|| format!("{ctx}.type: expected string"))?;
            if jtype == "g" {
                let ja = req_i64(item, "ja", &ctx)?;
                let jb = req_i64(item, "jb", &ctx)?;
                if ja < 0 || jb < 0 {
                    return Err(format!("{ctx}: gear joint indices must be nonnegative"));
                }
                joints.push(Some(NativeJoint::Gear {
                    ja: ja as usize,
                    jb: jb as usize,
                    r: req_f64(item, "r", &ctx)?,
                }));
                continue;
            }
            let raw_ba = req_i64(item, "ba", &ctx)?;
            let raw_bb = req_i64(item, "bb", &ctx)?;
            let ba = if raw_ba == -2 { -1 } else { raw_ba as i32 };
            let bb = if raw_bb == -2 { -1 } else { raw_bb as i32 };
            let d = req(item, "d", &ctx)?;
            let raw_bf = opt_f64(d, "bf", 0.0);
            let common = JointCommon {
                cc: opt_bool(d, "cc", false),
                bf: if raw_bf > 0.0 {
                    raw_bf / (ppm * ppm)
                } else {
                    raw_bf
                },
                dl: d.get("dl").and_then(Value::as_bool),
            };
            let body_a = if ba >= 0 {
                bodies.get(ba as usize).and_then(Option::as_ref)
            } else {
                None
            };
            let body_b = if bb >= 0 {
                bodies.get(bb as usize).and_then(Option::as_ref)
            } else {
                None
            };
            let joint = match jtype {
                "lpj" => {
                    let ba_ref = body_a
                        .ok_or_else(|| format!("{ctx}.ba: references missing body {ba}"))?;
                    NativeJoint::LinearPath {
                        ba,
                        bb,
                        pax: ba_ref.p[0],
                        pay: ba_ref.p[1],
                        pa: req_f64(item, "pa", &ctx)?,
                        pf: req_f64(item, "pf", &ctx)? / (ppm * ppm),
                        pms: req_f64(item, "pms", &ctx)? / ppm,
                        plen: req_f64(item, "plen", &ctx)? / ppm,
                        d: common,
                    }
                }
                "lsj" => {
                    let ba_ref = body_a
                        .ok_or_else(|| format!("{ctx}.ba: references missing body {ba}"))?;
                    NativeJoint::LinearSpring {
                        ba,
                        bb,
                        sax: ba_ref.p[0],
                        say: ba_ref.p[1],
                        sf: req_f64(item, "sf", &ctx)? / (ppm * ppm),
                        slen: req_f64(item, "slen", &ctx)? / ppm,
                        d: common,
                    }
                }
                "rv" => {
                    let raw_aa = parse_point(req(item, "aa", &ctx)?, &format!("{ctx}.aa"))?;
                    let aa_m = [raw_aa[0] / ppm, raw_aa[1] / ppm];
                    let (local_a, anchor_b) = {
                        let world_a = match body_a {
                            Some(a) => [a.p[0] + aa_m[0], a.p[1] + aa_m[1]],
                            None => aa_m,
                        };
                        let la = match body_a {
                            Some(a) => rotate(aa_m[0], aa_m[1], -a.a),
                            None => aa_m,
                        };
                        let ab = match body_b {
                            Some(b) => {
                                rotate(world_a[0] - b.p[0], world_a[1] - b.p[1], -b.a)
                            }
                            None => world_a,
                        };
                        (la, ab)
                    };
                    let mut la = -req_f64(d, "la", &format!("{ctx}.d"))?;
                    let mut ua = -req_f64(d, "ua", &format!("{ctx}.d"))?;
                    let ms = -req_f64(d, "ms", &format!("{ctx}.d"))?;
                    if la > ua {
                        std::mem::swap(&mut la, &mut ua);
                    }
                    let ra = body_b.map_or(0.0, |b| b.a) - body_a.map_or(0.0, |a| a.a);
                    NativeJoint::Revolute {
                        ba,
                        bb,
                        aa: local_a,
                        ab: anchor_b,
                        ra,
                        d: RevoluteJointData {
                            common,
                            la,
                            ua,
                            mmt: req_f64(d, "mmt", &format!("{ctx}.d"))?,
                            ms,
                            el: req_bool(d, "el", &format!("{ctx}.d"))?,
                            em: req_bool(d, "em", &format!("{ctx}.d"))?,
                        },
                    }
                }
                "p" => {
                    let raw_aa = parse_point(req(item, "aa", &ctx)?, &format!("{ctx}.aa"))?;
                    let raw_ab = parse_point(req(item, "ab", &ctx)?, &format!("{ctx}.ab"))?;
                    let raw_axis = parse_point(req(item, "axa", &ctx)?, &format!("{ctx}.axa"))?;
                    let axa = match body_a {
                        Some(a) => {
                            let angle = safe_atan2(raw_axis[1], raw_axis[0]) - a.a;
                            [1.0, safe_tan(angle)]
                        }
                        None => raw_axis,
                    };
                    NativeJoint::Prismatic {
                        ba,
                        bb,
                        aa: [raw_aa[0] / ppm, raw_aa[1] / ppm],
                        ab: [raw_ab[0] / ppm, raw_ab[1] / ppm],
                        axa,
                        cs: 0,
                        d: PrismaticJointData {
                            common,
                            lt: req_f64(d, "lt", &format!("{ctx}.d"))? / ppm,
                            ut: req_f64(d, "ut", &format!("{ctx}.d"))? / ppm,
                            mmf: (req_f64(d, "mmf", &format!("{ctx}.d"))? / (ppm * ppm * ppm))
                                * 17280.0,
                            ms: (req_f64(d, "ms", &format!("{ctx}.d"))? / ppm) * 12.0,
                            el: req_bool(d, "el", &format!("{ctx}.d"))?,
                            em: req_bool(d, "em", &format!("{ctx}.d"))?,
                            cd: opt_bool(d, "cd", false),
                        },
                    }
                }
                "d" => {
                    let raw_aa = parse_point(req(item, "aa", &ctx)?, &format!("{ctx}.aa"))?;
                    let raw_ab = parse_point(req(item, "ab", &ctx)?, &format!("{ctx}.ab"))?;
                    let aa = [raw_aa[0] / ppm, raw_aa[1] / ppm];
                    let raw_ab_m = [raw_ab[0] / ppm, raw_ab[1] / ppm];
                    let ab = if bb == -1 {
                        [raw_ab_m[0] + MAP_ORIGIN_X / ppm, raw_ab_m[1] + MAP_ORIGIN_Y / ppm]
                    } else {
                        raw_ab_m
                    };
                    let rot_a = rotate(aa[0], aa[1], body_a.map_or(0.0, |a| a.a));
                    let rot_b = rotate(ab[0], ab[1], body_b.map_or(0.0, |b| b.a));
                    let aw = [
                        body_a.map_or(0.0, |a| a.p[0]) + rot_a[0],
                        body_a.map_or(0.0, |a| a.p[1]) + rot_a[1],
                    ];
                    let bw = [
                        body_b.map_or(0.0, |b| b.p[0]) + rot_b[0],
                        body_b.map_or(0.0, |b| b.p[1]) + rot_b[1],
                    ];
                    let dx = aw[0] - bw[0];
                    let dy = aw[1] - bw[1];
                    let mut len = (dx * dx + dy * dy).sqrt();
                    if len == 0.0 {
                        len = 0.01;
                    }
                    let raw_fh = req_f64(d, "fh", &format!("{ctx}.d"))?;
                    let fh = if raw_fh == 0.0 { 10000.0 } else { 1.0 / raw_fh };
                    NativeJoint::Distance {
                        ba,
                        bb,
                        aa,
                        ab,
                        len,
                        d: DistanceJointData {
                            common,
                            fh,
                            dr: req_f64(d, "dr", &format!("{ctx}.d"))?,
                        },
                    }
                }
                other => return Err(format!("{ctx}.type `{other}` is unsupported")),
            };
            joints.push(Some(joint));
        }
    }

    let mut bro = Vec::new();
    if let Some(arr) = raw_phys.get("bro").and_then(Value::as_array) {
        bro.reserve(arr.len());
        for (idx, item) in arr.iter().enumerate() {
            let bi = item
                .as_i64()
                .ok_or_else(|| format!("map.physics.bro[{idx}]: expected integer"))?;
            if bi < 0 || !matches!(bodies.get(bi as usize), Some(Some(_))) {
                return Err(format!(
                    "map.physics.bro[{idx}]: references missing body {bi}"
                ));
            }
            bro.push(bi as usize);
        }
    }

    let mut ss = Vec::new();
    if let Some(arr) = raw_phys.get("ss").and_then(Value::as_array) {
        ss.reserve(arr.len());
        let mut seen_shrink = Vec::with_capacity(arr.len());
        for (idx, item) in arr.iter().enumerate() {
            let pair = item
                .as_array()
                .ok_or_else(|| format!("map.physics.ss[{idx}]: expected [shapeIndex, size]"))?;
            if pair.len() != 2 {
                return Err(format!("map.physics.ss[{idx}]: expected length 2"));
            }
            let shape_idx = pair[0]
                .as_i64()
                .ok_or_else(|| format!("map.physics.ss[{idx}][0]: expected integer"))?;
            let sz = pair[1]
                .as_f64()
                .filter(|n| n.is_finite())
                .ok_or_else(|| format!("map.physics.ss[{idx}][1]: expected finite number"))?;
            if shape_idx < 0 {
                return Err(format!(
                    "map.physics.ss[{idx}][0]: shape index must be nonnegative"
                ));
            }
            let si = shape_idx as usize;
            let valid_shrink = matches!(
                shapes.get(si),
                Some(Some(NativeShape::Box(b))) if b.sk
            ) || matches!(
                shapes.get(si),
                Some(Some(NativeShape::Circle(c))) if c.sk
            );
            if !valid_shrink {
                return Err(format!(
                    "map.physics.ss[{idx}]: references non-shrinking shape {si}"
                ));
            }
            if sz <= 0.0 {
                return Err(format!("map.physics.ss[{idx}][1]: size must be positive"));
            }
            if seen_shrink.contains(&si) {
                return Err(format!(
                    "map.physics.ss[{idx}]: duplicate shape index {si}"
                ));
            }
            seen_shrink.push(si);
            ss.push((si, sz));
        }
    }

    // Cross-reference validation matching normalizeNativeMap in src/core/native-map-state.ts
    for (fi, mf) in fixtures.iter().enumerate() {
        if let Some(f) = mf {
            if !matches!(shapes.get(f.sh), Some(Some(_))) {
                return Err(format!(
                    "physics.fixtures[{fi}].sh references missing shape {}",
                    f.sh
                ));
            }
        }
    }
    for (bi, mb) in bodies.iter().enumerate() {
        if let Some(b) = mb {
            for (k, &fi) in b.fx.iter().enumerate() {
                if !matches!(fixtures.get(fi), Some(Some(_))) {
                    return Err(format!(
                        "physics.bodies[{bi}].fx[{k}] references missing fixture {fi}"
                    ));
                }
                if b.fx[..k].contains(&fi) {
                    return Err(format!(
                        "physics.bodies[{bi}].fx contains duplicate fixture {fi}"
                    ));
                }
            }
        }
    }
    for (ji, mj) in joints.iter().enumerate() {
        if let Some(j) = mj {
            let (ba, bb) = match j {
                NativeJoint::Gear { ja, jb, .. } => {
                    if !matches!(joints.get(*ja), Some(Some(_))) {
                        return Err(format!(
                            "physics.joints[{ji}].ja references missing joint {ja}"
                        ));
                    }
                    if !matches!(joints.get(*jb), Some(Some(_))) {
                        return Err(format!(
                            "physics.joints[{ji}].jb references missing joint {jb}"
                        ));
                    }
                    continue;
                }
                NativeJoint::Revolute { ba, bb, .. }
                | NativeJoint::Prismatic { ba, bb, .. }
                | NativeJoint::Distance { ba, bb, .. }
                | NativeJoint::LinearPath { ba, bb, .. }
                | NativeJoint::LinearSpring { ba, bb, .. } => (*ba, *bb),
            };
            if ba < -1 || (ba >= 0 && !matches!(bodies.get(ba as usize), Some(Some(_)))) {
                return Err(format!(
                    "physics.joints[{ji}].ba references missing body {ba}"
                ));
            }
            if bb < -1 || (bb >= 0 && !matches!(bodies.get(bb as usize), Some(Some(_)))) {
                return Err(format!(
                    "physics.joints[{ji}].bb references missing body {bb}"
                ));
            }
            if ba == -1 && bb == -1 {
                return Err(format!(
                    "physics.joints[{ji}] cannot connect ground to itself"
                ));
            }
        }
    }

    let ftu = raw_phys
        .get("ftu")
        .or_else(|| root.get("ftu"))
        .and_then(Value::as_i64)
        .map(|v| v as i32);

    Ok(NativeMapPhysics {
        ftu,
        ppm,
        shapes,
        fixtures,
        bodies,
        joints,
        bro,
        ss,
    })
}

/// Parse a raw Bonk map JSON object into a `SessionArena::Dynamic`.
pub fn parse_raw_map_arena_value(root: &Value) -> Result<SessionArena, String> {
    let physics = normalize_raw_map_physics(root)?;
    let ppm = physics.ppm;

    let raw_s = root.get("s").or_else(|| root.get("settings"));
    let settings = match raw_s {
        Some(s) => StaticArenaSettings {
            respawn: opt_bool(s, "re", opt_bool(s, "respawn", false)),
            no_collision: opt_bool(s, "nc", opt_bool(s, "noCollision", false)),
            fly: opt_bool(s, "fl", opt_bool(s, "fly", false)),
            quality: match opt_i64(s, "pq", opt_i64(s, "quality", 1)) {
                2 => 2,
                _ => 1,
            },
        },
        None => StaticArenaSettings {
            respawn: false,
            no_collision: false,
            fly: false,
            quality: 1,
        },
    };

    let raw_spawns = root
        .get("spawns")
        .and_then(Value::as_array)
        .ok_or_else(|| "map: missing `spawns` array".to_string())?;
    let mut spawns = Vec::with_capacity(raw_spawns.len());
    for (i, sp) in raw_spawns.iter().enumerate() {
        let ctx = format!("map.spawns[{i}]");
        let x = req_f64(sp, "x", &ctx)?;
        let y = req_f64(sp, "y", &ctx)?;
        let xv = sp
            .get("xv")
            .or_else(|| sp.get("xVelocity"))
            .and_then(Value::as_f64)
            .unwrap_or(0.0);
        let yv = sp
            .get("yv")
            .or_else(|| sp.get("yVelocity"))
            .and_then(Value::as_f64)
            .unwrap_or(0.0);
        let priority = opt_i64(sp, "priority", 5);
        let ffa = opt_bool(sp, "ffa", true);
        let red = sp
            .get("r")
            .or_else(|| sp.get("red"))
            .and_then(Value::as_bool)
            .unwrap_or(true);
        let blue = sp
            .get("b")
            .or_else(|| sp.get("blue"))
            .and_then(Value::as_bool)
            .unwrap_or(true);
        let green = sp
            .get("gr")
            .or_else(|| sp.get("green"))
            .and_then(Value::as_bool)
            .unwrap_or(false);
        let yellow = sp
            .get("ye")
            .or_else(|| sp.get("yellow"))
            .and_then(Value::as_bool)
            .unwrap_or(false);
        spawns.push(NativeSpawn {
            x: (x + MAP_ORIGIN_X) / ppm,
            y: (y + MAP_ORIGIN_Y) / ppm,
            xv,
            yv,
            priority,
            ffa,
            red,
            blue,
            green,
            yellow,
        });
    }

    let mut cap_zones = Vec::new();
    if let Some(arr) = root.get("capZones").and_then(Value::as_array) {
        for (i, cz) in arr.iter().enumerate() {
            if cz.is_null() {
                continue;
            }
            let ctx = format!("map.capZones[{i}]");
            cap_zones.push(AuthoredCapZone {
                i: req_i64(cz, "i", &ctx)? as usize,
                ty: req_i64(cz, "ty", &ctx)? as i32,
                l: req_f64(cz, "l", &ctx)?,
            });
        }
    }

    Ok(SessionArena::Dynamic(DynamicArena {
        ppm,
        settings,
        spawns,
        physics,
        cap_zones,
    }))
}

pub fn parse_raw_map_arena_json(text: &str) -> Result<SessionArena, String> {
    let val: Value =
        serde_json::from_str(text).map_err(|e| format!("failed to parse raw map JSON: {e}"))?;
    parse_raw_map_arena_value(&val)
}

/// Auto-detects whether `val` is a pre-normalized `SessionArena` (has top-level
/// `ppm` and `settings`) or a raw Bonk map JSON (has `physics.ppm` and `s` /
/// authored `spawns`).
pub fn parse_arena_or_raw_map_value(val: &Value) -> Result<SessionArena, String> {
    let is_prenorm = val.get("ppm").is_some()
        && val
            .get("settings")
            .and_then(|s| s.get("respawn"))
            .is_some();
    if is_prenorm {
        arena_json::parse_session_arena_value(val)
    } else {
        parse_raw_map_arena_value(val)
    }
}

pub fn parse_arena_or_raw_map_json(text: &str) -> Result<SessionArena, String> {
    let val: Value = serde_json::from_str(text)
        .map_err(|e| format!("failed to parse arena/map JSON: {e}"))?;
    parse_arena_or_raw_map_value(&val)
}

// ---------------------------------------------------------------------------
// State / Event / Checkpoint JSON codecs
// ---------------------------------------------------------------------------

pub fn disc_to_json(d: &PhysicsDisc) -> Value {
    let swing = d.swing.as_ref().map(|sw| {
        json!({
            "b": sw.b,
            "p": [sw.p[0], sw.p[1]],
            "l": sw.l,
        })
    });
    json!({
        "id": d.id,
        "x": d.x,
        "y": d.y,
        "xv": d.xv,
        "yv": d.yv,
        "angle": d.angle,
        "angularVelocity": d.angular_velocity,
        "radius": d.radius,
        "energy": d.energy,
        "heavy": d.heavy,
        "alive": d.alive,
        "lhid": d.lhid,
        "lht": d.lht,
        "sx": d.sx,
        "sy": d.sy,
        "sxv": d.sxv,
        "syv": d.syv,
        "ni": d.ni,
        "ds": d.ds,
        "da": d.da,
        "vt": d.vt,
        "swing": swing,
    })
}

pub fn disc_from_json(d: &Value) -> Result<PhysicsDisc, String> {
    let swing = match d.get("swing").filter(|v| !v.is_null()) {
        Some(sw) => {
            let p = parse_point(req(sw, "p", "disc.swing")?, "disc.swing.p")?;
            Some(SwingState {
                b: req_i64(sw, "b", "disc.swing")? as usize,
                p,
                l: req_f64(sw, "l", "disc.swing")?,
            })
        }
        None => None,
    };
    Ok(PhysicsDisc {
        id: req_i64(d, "id", "disc")? as usize,
        x: req_f64(d, "x", "disc")?,
        y: req_f64(d, "y", "disc")?,
        xv: req_f64(d, "xv", "disc")?,
        yv: req_f64(d, "yv", "disc")?,
        angle: opt_f64(d, "angle", 0.0),
        angular_velocity: opt_f64(d, "angularVelocity", 0.0),
        radius: opt_f64(d, "radius", 1.0),
        energy: opt_f64(d, "energy", 1000.0),
        heavy: opt_bool(d, "heavy", false),
        alive: opt_bool(d, "alive", true),
        lhid: opt_i64(d, "lhid", -1) as i32,
        lht: opt_i64(d, "lht", 0) as i32,
        sx: opt_f64(d, "sx", 0.0),
        sy: opt_f64(d, "sy", 0.0),
        sxv: opt_f64(d, "sxv", 0.0),
        syv: opt_f64(d, "syv", 0.0),
        ni: opt_bool(d, "ni", false),
        ds: opt_i64(d, "ds", 0) as i32,
        da: opt_f64(d, "da", 270.0),
        vt: opt_i64(d, "vt", 0) as i32,
        swing,
    })
}

pub fn projectile_to_json(p: &PhysicsProjectile) -> Value {
    json!({
        "x": p.x,
        "y": p.y,
        "xv": p.xv,
        "yv": p.yv,
        "a": p.a,
        "av": p.av,
        "fte": p.fte,
        "did": p.did,
        "team": p.team,
    })
}

pub fn projectile_from_json(p: &Value) -> Result<PhysicsProjectile, String> {
    Ok(PhysicsProjectile {
        x: req_f64(p, "x", "projectile")?,
        y: req_f64(p, "y", "projectile")?,
        xv: req_f64(p, "xv", "projectile")?,
        yv: req_f64(p, "yv", "projectile")?,
        a: opt_f64(p, "a", 0.0),
        av: opt_f64(p, "av", 0.0),
        fte: opt_i64(p, "fte", 0) as i32,
        did: opt_i64(p, "did", 0) as usize,
        team: opt_i64(p, "team", 1) as i32,
    })
}

pub fn cap_zone_to_json(cz: &CapZoneState) -> Value {
    json!({
        "i": cz.i,
        "ty": cz.ty,
        "l": cz.l,
        "p": cz.p,
        "o": cz.o,
        "ot": cz.ot,
        "f": cz.f,
    })
}

pub fn cap_zone_from_json(cz: &Value) -> Result<CapZoneState, String> {
    Ok(CapZoneState {
        i: req_i64(cz, "i", "capZone")? as usize,
        ty: opt_i64(cz, "ty", 1) as i32,
        l: opt_f64(cz, "l", 100.0),
        p: opt_f64(cz, "p", 0.0),
        o: opt_i64(cz, "o", -1) as i32,
        ot: opt_i64(cz, "ot", -1) as i32,
        f: opt_i64(cz, "f", -1) as i32,
    })
}

fn death_to_json(d: &DiscDeath) -> Value {
    json!({
        "i": d.i,
        "x": d.x,
        "y": d.y,
        "xv": d.xv,
        "yv": d.yv,
        "f": d.f,
        "m": d.m,
    })
}

fn death_from_json(d: &Value) -> Result<DiscDeath, String> {
    Ok(DiscDeath {
        i: req_i64(d, "i", "death")? as usize,
        x: opt_f64(d, "x", 0.0),
        y: opt_f64(d, "y", 0.0),
        xv: opt_f64(d, "xv", 0.0),
        yv: opt_f64(d, "yv", 0.0),
        f: opt_i64(d, "f", 0) as i32,
        m: opt_i64(d, "m", 4) as u8,
    })
}

fn round_result_to_json(r: &RoundResult) -> Value {
    json!({
        "winner": r.winner,
        "draw": r.draw,
        "score": r.score,
    })
}

fn round_result_from_json(r: &Value) -> RoundResult {
    RoundResult {
        winner: r.get("winner").and_then(Value::as_i64).map(|v| v as i32),
        draw: opt_bool(r, "draw", false),
        score: r.get("score").and_then(Value::as_i64).map(|v| v as i32),
    }
}

fn cap_contact_to_json(c: &CapZoneContact) -> Value {
    json!({
        "zone": c.zone,
        "fixtureId": c.fixture_id,
        "disc": c.disc,
    })
}

fn cap_goal_to_json(g: &CapZoneTeamGoal) -> Value {
    json!({
        "zone": g.zone,
        "team": g.team,
    })
}

pub fn session_events_to_json(ev: &SessionEvents) -> Value {
    json!({
        "deaths": ev.deaths.iter().map(death_to_json).collect::<Vec<_>>(),
        "respawns": ev.respawns,
        "roundResult": ev.round_result.as_ref().map(round_result_to_json),
        "lastRoundResult": ev.last_round_result.as_ref().map(round_result_to_json),
        "newRound": ev.new_round,
        "capZoneContacts": ev.cap_zone_contacts.iter().map(cap_contact_to_json).collect::<Vec<_>>(),
        "capZoneTeamGoals": ev.cap_zone_team_goals.iter().map(cap_goal_to_json).collect::<Vec<_>>(),
    })
}

fn session_events_from_json(ev: &Value) -> Result<SessionEvents, String> {
    let deaths = ev
        .get("deaths")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().map(death_from_json).collect::<Result<Vec<_>, _>>())
        .transpose()?
        .unwrap_or_default();
    let respawns = ev
        .get("respawns")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(Value::as_u64).map(|v| v as usize).collect())
        .unwrap_or_default();
    let round_result = ev
        .get("roundResult")
        .filter(|v| !v.is_null())
        .map(round_result_from_json);
    let last_round_result = ev
        .get("lastRoundResult")
        .filter(|v| !v.is_null())
        .map(round_result_from_json);
    let new_round = opt_bool(ev, "newRound", false);
    let cap_zone_contacts = ev
        .get("capZoneContacts")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|c| CapZoneContact {
                    zone: opt_i64(c, "zone", 0) as usize,
                    fixture_id: opt_i64(c, "fixtureId", 0) as usize,
                    disc: opt_i64(c, "disc", 0) as usize,
                })
                .collect()
        })
        .unwrap_or_default();
    let cap_zone_team_goals = ev
        .get("capZoneTeamGoals")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|g| CapZoneTeamGoal {
                    zone: opt_i64(g, "zone", 0) as usize,
                    team: opt_i64(g, "team", 0) as i32,
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(SessionEvents {
        deaths,
        respawns,
        round_result,
        last_round_result,
        new_round,
        cap_zone_contacts,
        cap_zone_team_goals,
    })
}

pub fn physics_to_json(phys: &NativeMapPhysics) -> Value {
    let shapes: Vec<Value> = phys
        .shapes
        .iter()
        .map(|ms| match ms {
            None => Value::Null,
            Some(NativeShape::Box(b)) => json!({
                "type": "bx", "w": b.w, "h": b.h, "c": [b.c[0], b.c[1]], "a": b.a, "sk": b.sk
            }),
            Some(NativeShape::Circle(ci)) => json!({
                "type": "ci", "r": ci.r, "c": [ci.c[0], ci.c[1]], "a": ci.a, "sk": ci.sk
            }),
            Some(NativeShape::Polygon(po)) => json!({
                "type": "po", "v": po.v, "c": [po.c[0], po.c[1]], "a": po.a, "s": po.s, "sk": po.sk
            }),
            Some(NativeShape::Chain(ch)) => json!({
                "type": "ch", "v": ch.v, "c": [ch.c[0], ch.c[1]], "a": ch.a, "s": ch.s, "l": ch.l, "sk": ch.sk
            }),
        })
        .collect();
    let fixtures: Vec<Value> = phys
        .fixtures
        .iter()
        .map(|mf| match mf {
            None => Value::Null,
            Some(f) => json!({
                "sh": f.sh, "n": f.n, "fr": f.fr, "fp": f.fp, "re": f.re, "de": f.de,
                "f": f.f, "d": f.d, "np": f.np, "ng": f.ng, "ig": f.ig
            }),
        })
        .collect();
    let bodies: Vec<Value> = phys
        .bodies
        .iter()
        .map(|mb| match mb {
            None => Value::Null,
            Some(b) => json!({
                "s": {
                    "type": match b.s.body_type {
                        NativeBodyType::Static => "s",
                        NativeBodyType::Dynamic => "d",
                        NativeBodyType::Kinematic => "k",
                    },
                    "n": b.s.n,
                    "fric": b.s.fric,
                    "fricp": b.s.fricp,
                    "re": b.s.re,
                    "de": b.s.de,
                    "ld": b.s.ld,
                    "ad": b.s.ad,
                    "fr": b.s.fr,
                    "bu": b.s.bu,
                    "f_c": b.s.f_c as i16,
                    "f_p": b.s.f_p,
                    "f_1": b.s.f_1,
                    "f_2": b.s.f_2,
                    "f_3": b.s.f_3,
                    "f_4": b.s.f_4,
                },
                "p": [b.p[0], b.p[1]],
                "a": b.a,
                "lv": [b.lv[0], b.lv[1]],
                "av": b.av,
                "cf": { "x": b.cf.x, "y": b.cf.y, "ct": b.cf.ct, "w": b.cf.w },
                "fz": {
                    "on": b.fz.on, "x": b.fz.x, "y": b.fz.y, "d": b.fz.d,
                    "p": b.fz.p, "a": b.fz.a, "t": b.fz.t, "cf": b.fz.cf
                },
                "fx": b.fx,
            }),
        })
        .collect();
    let joints: Vec<Value> = phys
        .joints
        .iter()
        .map(|mj| match mj {
            None => Value::Null,
            Some(NativeJoint::Revolute { ba, bb, aa, ab, ra, d }) => json!({
                "type": "rv", "ba": ba, "bb": bb, "aa": aa, "ab": ab, "ra": ra,
                "d": { "cc": d.common.cc, "bf": d.common.bf, "dl": d.common.dl,
                       "la": d.la, "ua": d.ua, "mmt": d.mmt, "ms": d.ms, "el": d.el, "em": d.em }
            }),
            Some(NativeJoint::Prismatic { ba, bb, aa, ab, axa, cs, d }) => json!({
                "type": "p", "ba": ba, "bb": bb, "aa": aa, "ab": ab, "axa": axa, "cs": cs,
                "d": { "cc": d.common.cc, "bf": d.common.bf, "dl": d.common.dl,
                       "lt": d.lt, "ut": d.ut, "mmf": d.mmf, "ms": d.ms, "el": d.el, "em": d.em, "cd": d.cd }
            }),
            Some(NativeJoint::Distance { ba, bb, aa, ab, len, d }) => json!({
                "type": "d", "ba": ba, "bb": bb, "aa": aa, "ab": ab, "len": len,
                "d": { "cc": d.common.cc, "bf": d.common.bf, "dl": d.common.dl,
                       "fh": d.fh, "dr": d.dr }
            }),
            Some(NativeJoint::LinearPath { ba, bb, pax, pay, pa, pf, pms, plen, d }) => json!({
                "type": "lpj", "ba": ba, "bb": bb, "pax": pax, "pay": pay,
                "pa": pa, "pf": pf, "pms": pms, "plen": plen,
                "d": { "cc": d.cc, "bf": d.bf, "dl": d.dl }
            }),
            Some(NativeJoint::LinearSpring { ba, bb, sax, say, sf, slen, d }) => json!({
                "type": "lsj", "ba": ba, "bb": bb, "sax": sax, "say": say,
                "sf": sf, "slen": slen,
                "d": { "cc": d.cc, "bf": d.bf, "dl": d.dl }
            }),
            Some(NativeJoint::Gear { ja, jb, r }) => json!({
                "type": "g", "ja": ja, "jb": jb, "r": r
            }),
        })
        .collect();
    let mut obj = json!({
        "ppm": phys.ppm,
        "shapes": shapes,
        "fixtures": fixtures,
        "bodies": bodies,
        "joints": joints,
        "bro": phys.bro,
        "ss": phys.ss.iter().map(|(i, s)| json!([i, s])).collect::<Vec<_>>(),
    });
    if let Some(ftu) = phys.ftu {
        obj["ftu"] = json!(ftu);
    }
    obj
}

pub fn session_snapshot_to_json(snap: &SessionSnapshot) -> Value {
    let phase = match snap.phase {
        SessionPhase::Countdown => "countdown",
        SessionPhase::Active => "active",
        SessionPhase::RoundResult => "round-result",
    };
    let discs: Vec<Value> = snap
        .discs
        .iter()
        .map(|md| md.as_ref().map(disc_to_json).unwrap_or(Value::Null))
        .collect();
    let bodies: Vec<Value> = snap
        .physics
        .bodies
        .iter()
        .enumerate()
        .filter_map(|(bi, mb)| {
            mb.as_ref().map(|b| {
                json!({
                    "id": bi,
                    "p": [b.p[0], b.p[1]],
                    "a": b.a,
                    "lv": [b.lv[0], b.lv[1]],
                    "av": b.av,
                })
            })
        })
        .collect();
    let projectiles: Vec<Value> = snap
        .projectiles
        .iter()
        .map(|mp| mp.as_ref().map(projectile_to_json).unwrap_or(Value::Null))
        .collect();
    let cap_zones: Vec<Value> = snap.cap_zones.iter().map(cap_zone_to_json).collect();
    let shrink_shapes: Vec<Value> = snap
        .physics
        .ss
        .iter()
        .map(|&(idx, extent)| json!([idx, extent]))
        .collect();
    let alive_joints: Vec<usize> = snap
        .physics
        .joints
        .iter()
        .enumerate()
        .filter_map(|(ji, mj)| mj.as_ref().map(|_| ji))
        .collect();
    let players: Vec<Value> = snap
        .players
        .iter()
        .map(|mp| match mp {
            None => Value::Null,
            Some(p) => json!({
                "id": p.id,
                "team": p.team as i32,
                "spectator": p.spectator,
                "balance": p.balance,
            }),
        })
        .collect();
    json!({
        "tick": snap.tick,
        "roundTick": snap.round_tick,
        "seed": snap.seed,
        "ftu": snap.ftu,
        "fte": snap.fte,
        "rl": snap.rl,
        "rc": snap.rc,
        "lscr": snap.lscr,
        "winner": snap.winner,
        "draw": snap.draw,
        "scores": snap.scores,
        "players": players,
        "discs": discs,
        "bodies": bodies,
        "projectiles": projectiles,
        "capZones": cap_zones,
        "shrinkShapes": shrink_shapes,
        "aliveJoints": alive_joints,
        "discDeaths": snap.disc_deaths.iter().map(death_to_json).collect::<Vec<_>>(),
        "phase": phase,
        "matchComplete": snap.match_complete,
        "roundResult": snap.round_result.as_ref().map(round_result_to_json),
        "lastRoundResult": snap.last_round_result.as_ref().map(round_result_to_json),
    })
}

pub fn session_checkpoint_to_json(cp: &SessionCheckpoint) -> String {
    let val = json!({
        "roundSeed": cp.round_seed,
        "seed": cp.seed,
        "discs": cp.discs.iter().map(disc_to_json).collect::<Vec<_>>(),
        "mapPhysics": physics_to_json(&cp.map_physics),
        "capZones": cp.cap_zones.iter().map(cap_zone_to_json).collect::<Vec<_>>(),
        "projectiles": cp.projectiles.iter().map(|mp| mp.as_ref().map(projectile_to_json).unwrap_or(Value::Null)).collect::<Vec<_>>(),
        "deaths": cp.deaths.iter().map(death_to_json).collect::<Vec<_>>(),
        "ftu": cp.ftu,
        "fte": cp.fte,
        "rl": cp.rl,
        "rc": cp.rc,
        "tick": cp.tick,
        "lastScorer": cp.last_scorer,
        "scores": cp.scores,
        "roundResult": cp.round_result.as_ref().map(round_result_to_json),
        "lastRoundResult": cp.last_round_result.as_ref().map(round_result_to_json),
        "matchComplete": cp.match_complete,
        "events": session_events_to_json(&cp.events),
    });
    serde_json::to_string(&val).unwrap_or_default()
}

pub fn session_checkpoint_from_json(text: &str) -> Result<SessionCheckpoint, String> {
    let val: Value =
        serde_json::from_str(text).map_err(|e| format!("invalid checkpoint JSON: {e}"))?;
    let discs = req(&val, "discs", "checkpoint")?
        .as_array()
        .ok_or_else(|| "checkpoint.discs: expected array".to_string())?
        .iter()
        .map(disc_from_json)
        .collect::<Result<Vec<_>, _>>()?;
    let map_physics = arena_json::parse_physics(req(&val, "mapPhysics", "checkpoint")?)?;
    let cap_zones = val
        .get("capZones")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().map(cap_zone_from_json).collect::<Result<Vec<_>, _>>())
        .transpose()?
        .unwrap_or_default();
    let projectiles = val
        .get("projectiles")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|p| {
                    if p.is_null() {
                        Ok(None)
                    } else {
                        projectile_from_json(p).map(Some)
                    }
                })
                .collect::<Result<Vec<_>, _>>()
        })
        .transpose()?
        .unwrap_or_default();
    let deaths = val
        .get("deaths")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().map(death_from_json).collect::<Result<Vec<_>, _>>())
        .transpose()?
        .unwrap_or_default();
    let scores = val
        .get("scores")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().map(|v| v.as_i64().map(|n| n as i32)).collect())
        .unwrap_or_default();
    let events = match val.get("events") {
        Some(ev) => session_events_from_json(ev)?,
        None => SessionEvents::default(),
    };
    Ok(SessionCheckpoint {
        round_seed: opt_i64(&val, "roundSeed", 0) as u64,
        seed: opt_i64(&val, "seed", 0) as u64,
        discs,
        map_physics,
        cap_zones,
        projectiles,
        deaths,
        ftu: opt_i64(&val, "ftu", 0) as i32,
        fte: opt_i64(&val, "fte", -1) as i32,
        rl: opt_i64(&val, "rl", 0) as u64,
        rc: opt_i64(&val, "rc", 0) as u64,
        tick: opt_i64(&val, "tick", 0) as u64,
        last_scorer: opt_i64(&val, "lastScorer", -1) as i32,
        scores,
        round_result: val
            .get("roundResult")
            .filter(|v| !v.is_null())
            .map(round_result_from_json),
        last_round_result: val
            .get("lastRoundResult")
            .filter(|v| !v.is_null())
            .map(round_result_from_json),
        match_complete: opt_bool(&val, "matchComplete", false),
        events,
    })
}

pub fn football_events_to_json(prev_red: f64, prev_blue: f64, next: &FootballState) -> Value {
    let red_scored = next.scores[2] > prev_red;
    let blue_scored = next.scores[3] > prev_blue;
    let scorer_team: Option<i32> = if red_scored {
        Some(2)
    } else if blue_scored {
        Some(3)
    } else {
        None
    };
    let sounds: Vec<Value> = next
        .sts
        .iter()
        .map(|s| json!({ "i": s.i, "v": s.v, "p": s.p, "pl": s.pl, "f": s.f }))
        .collect();
    json!({
        "goal": red_scored || blue_scored,
        "scorerTeam": scorer_team,
        "scoreRed": next.scores[2],
        "scoreBlue": next.scores[3],
        "sounds": sounds,
    })
}

pub fn football_state_to_json(state: &FootballState) -> Value {
    let players: Vec<Value> = state
        .players
        .iter()
        .map(|mp| match mp {
            None => Value::Null,
            Some(p) => json!({ "id": p.id, "team": p.team }),
        })
        .collect();
    let discs: Vec<Value> = state
        .discs
        .iter()
        .map(|md| match md {
            None => Value::Null,
            Some(d) => json!({
                "x": d.x,
                "y": d.y,
                "xv": d.xv,
                "yv": d.yv,
                "team": d.team,
                "kickReady": d.kick_ready,
            }),
        })
        .collect();
    let sts: Vec<Value> = state
        .sts
        .iter()
        .map(|s| json!({ "i": s.i, "v": s.v, "p": s.p, "pl": s.pl, "f": s.f }))
        .collect();
    json!({
        "scores": state.scores,
        "goalHeight": state.goal_height,
        "borderThickness": state.border_thickness,
        "borderThicknessXInner": state.border_thickness_x_inner,
        "borderThicknessYInner": state.border_thickness_y_inner,
        "ppm": state.ppm,
        "fte": state.fte,
        "ftu": state.ftu,
        "lscr": state.lscr,
        "ni": state.ni,
        "ball": {
            "x": state.ball.x,
            "y": state.ball.y,
            "xv": state.ball.xv,
            "yv": state.ball.yv,
        },
        "players": players,
        "seed": state.seed,
        "discs": discs,
        "sts": sts,
        "rc": state.rc,
    })
}

pub fn football_state_from_json(text: &str) -> Result<FootballState, String> {
    let val: Value =
        serde_json::from_str(text).map_err(|e| format!("invalid football state JSON: {e}"))?;
    let mut scores = [0.0f64; 4];
    if let Some(arr) = val.get("scores").and_then(Value::as_array) {
        for i in 0..4 {
            scores[i] = arr.get(i).and_then(Value::as_f64).unwrap_or(0.0);
        }
    }
    let ball_val = req(&val, "ball", "footballState")?;
    let ball = FootballBall {
        x: opt_f64(ball_val, "x", 0.0),
        y: opt_f64(ball_val, "y", 0.0),
        xv: opt_f64(ball_val, "xv", 0.0),
        yv: opt_f64(ball_val, "yv", 0.0),
    };
    let players = val
        .get("players")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|item| {
                    if item.is_null() {
                        None
                    } else {
                        Some(FootballPlayer {
                            id: opt_i64(item, "id", 0) as u32,
                            team: opt_i64(item, "team", 2) as i32,
                        })
                    }
                })
                .collect()
        })
        .unwrap_or_default();
    let discs = val
        .get("discs")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|item| {
                    if item.is_null() {
                        None
                    } else {
                        Some(FootballPlayerDisc {
                            x: opt_f64(item, "x", 0.0),
                            y: opt_f64(item, "y", 0.0),
                            xv: opt_f64(item, "xv", 0.0),
                            yv: opt_f64(item, "yv", 0.0),
                            team: opt_i64(item, "team", 2) as i32,
                            kick_ready: opt_bool(item, "kickReady", true),
                        })
                    }
                })
                .collect()
        })
        .unwrap_or_default();
    let sts = val
        .get("sts")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter(|s| !s.is_null())
                .map(|s| FootballSound {
                    i: opt_string(s, "i"),
                    v: s.get("v").and_then(Value::as_f64),
                    p: s.get("p").and_then(Value::as_str).map(String::from),
                    pl: s.get("pl").and_then(Value::as_i64),
                    f: opt_i64(s, "f", 0) as i32,
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(FootballState {
        scores,
        goal_height: opt_i64(&val, "goalHeight", 13) as i32,
        border_thickness: opt_i64(&val, "borderThickness", 5) as i32,
        border_thickness_x_inner: opt_i64(&val, "borderThicknessXInner", 25) as i32,
        border_thickness_y_inner: opt_i64(&val, "borderThicknessYInner", 70) as i32,
        ppm: opt_f64(&val, "ppm", 11.0),
        fte: opt_i64(&val, "fte", -1) as i32,
        ftu: opt_i64(&val, "ftu", 120) as i32,
        lscr: opt_i64(&val, "lscr", -1) as i32,
        ni: opt_bool(&val, "ni", false),
        ball,
        players,
        seed: opt_i64(&val, "seed", 1) as u32,
        discs,
        sts,
        rc: val.get("rc").and_then(Value::as_i64).map(|v| v as i32),
        players_left: None,
    })
}
