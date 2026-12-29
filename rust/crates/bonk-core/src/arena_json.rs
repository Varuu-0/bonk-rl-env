//! Pre-normalized arena JSON parser shared by binding crates (gated behind `json` feature).

use crate::map_state::{
    AuthoredCapZone, DistanceJointData, JointCommon, NativeBody, NativeBodyType,
    NativeConstantForce, NativeFixture, NativeForceZone, NativeJoint, NativeMapPhysics,
    NativeShape, NativeShapeBox, NativeShapeChain, NativeShapeCircle, NativeShapePolygon,
    NativeSurface, PrismaticJointData, RevoluteJointData,
};
use crate::session::{
    DynamicArena, SessionArena, StaticArena, StaticArenaSettings, StaticPlatform,
    StaticPlatformShape, StaticPlatformTransform,
};
use crate::spawns::NativeSpawn;
use serde_json::Value;

fn req<'a>(obj: &'a Value, key: &str, ctx: &str) -> Result<&'a Value, String> {
    obj.get(key)
        .ok_or_else(|| format!("{ctx}: missing required field `{key}`"))
}

fn req_f64(obj: &Value, key: &str, ctx: &str) -> Result<f64, String> {
    req(obj, key, ctx)?
        .as_f64()
        .ok_or_else(|| format!("{ctx}.{key}: expected finite number"))
}

fn opt_f64(obj: &Value, key: &str, default: f64) -> f64 {
    obj.get(key).and_then(Value::as_f64).unwrap_or(default)
}

fn opt_i64(obj: &Value, key: &str, default: i64) -> i64 {
    obj.get(key)
        .and_then(|v| v.as_i64().or_else(|| v.as_f64().map(|n| n as i64)))
        .unwrap_or(default)
}

fn opt_bool(obj: &Value, key: &str, default: bool) -> bool {
    obj.get(key).and_then(Value::as_bool).unwrap_or(default)
}

fn req_bool(obj: &Value, key: &str, ctx: &str) -> Result<bool, String> {
    req(obj, key, ctx)?
        .as_bool()
        .ok_or_else(|| format!("{ctx}.{key}: expected bool"))
}

fn req_i64(obj: &Value, key: &str, ctx: &str) -> Result<i64, String> {
    let v = req(obj, key, ctx)?;
    v.as_i64()
        .or_else(|| v.as_f64().map(|n| n as i64))
        .ok_or_else(|| format!("{ctx}.{key}: expected integer"))
}

fn parse_vec2(val: &Value, ctx: &str) -> Result<[f64; 2], String> {
    let arr = val
        .as_array()
        .ok_or_else(|| format!("{ctx}: expected [x, y] array"))?;
    if arr.len() != 2 {
        return Err(format!("{ctx}: expected length 2, got {}", arr.len()));
    }
    let x = arr[0]
        .as_f64()
        .ok_or_else(|| format!("{ctx}[0]: expected number"))?;
    let y = arr[1]
        .as_f64()
        .ok_or_else(|| format!("{ctx}[1]: expected number"))?;
    Ok([x, y])
}

fn parse_vec2_field(obj: &Value, key: &str, ctx: &str) -> Result<[f64; 2], String> {
    parse_vec2(req(obj, key, ctx)?, &format!("{ctx}.{key}"))
}

fn parse_settings(val: &Value) -> Result<StaticArenaSettings, String> {
    let ctx = "arena.settings";
    let quality = req_i64(val, "quality", ctx)?;
    if quality != 1 && quality != 2 {
        return Err(format!("{ctx}.quality must be 1 or 2, got {quality}"));
    }
    Ok(StaticArenaSettings {
        respawn: req_bool(val, "respawn", ctx)?,
        no_collision: req_bool(val, "noCollision", ctx)?,
        fly: req_bool(val, "fly", ctx)?,
        quality: quality as u8,
    })
}

fn parse_spawns(val: &Value) -> Result<Vec<NativeSpawn>, String> {
    let arr = val
        .as_array()
        .ok_or_else(|| "arena.spawns: expected array".to_string())?;
    let mut out = Vec::with_capacity(arr.len());
    for (i, s) in arr.iter().enumerate() {
        let ctx = format!("arena.spawns[{i}]");
        out.push(NativeSpawn {
            x: req_f64(s, "x", &ctx)?,
            y: req_f64(s, "y", &ctx)?,
            xv: req_f64(s, "xv", &ctx)?,
            yv: req_f64(s, "yv", &ctx)?,
            priority: req_i64(s, "priority", &ctx)?,
            ffa: req_bool(s, "ffa", &ctx)?,
            red: req_bool(s, "red", &ctx)?,
            blue: req_bool(s, "blue", &ctx)?,
            green: req_bool(s, "green", &ctx)?,
            yellow: req_bool(s, "yellow", &ctx)?,
        });
    }
    Ok(out)
}

fn parse_joint_common(d: &Value) -> JointCommon {
    JointCommon {
        cc: opt_bool(d, "cc", false),
        bf: opt_f64(d, "bf", 0.0),
        dl: d.get("dl").and_then(Value::as_bool),
    }
}

pub fn parse_physics(j: &Value) -> Result<NativeMapPhysics, String> {
    let ftu = j.get("ftu").and_then(|v| {
        if v.is_null() {
            None
        } else {
            v.as_i64().or_else(|| v.as_f64().map(|n| n as i64)).map(|n| n as i32)
        }
    });
    let ppm = req_f64(j, "ppm", "arena.physics")?;

    let raw_shapes = req(j, "shapes", "arena.physics")?
        .as_array()
        .ok_or_else(|| "arena.physics.shapes: expected array".to_string())?;
    let mut shapes = Vec::with_capacity(raw_shapes.len());
    for (i, s) in raw_shapes.iter().enumerate() {
        if s.is_null() {
            shapes.push(None);
            continue;
        }
        let ctx = format!("arena.physics.shapes[{i}]");
        let c = parse_vec2_field(s, "c", &ctx)?;
        let a = opt_f64(s, "a", 0.0);
        let sk = opt_bool(s, "sk", false);
        let ty = req(s, "type", &ctx)?
            .as_str()
            .ok_or_else(|| format!("{ctx}.type: expected string"))?;
        let parsed = match ty {
            "bx" => NativeShape::Box(NativeShapeBox {
                w: req_f64(s, "w", &ctx)?,
                h: req_f64(s, "h", &ctx)?,
                c,
                a,
                sk,
            }),
            "ci" => NativeShape::Circle(NativeShapeCircle {
                r: req_f64(s, "r", &ctx)?,
                c,
                a,
                sk,
            }),
            "po" => {
                let verts = req(s, "v", &ctx)?
                    .as_array()
                    .ok_or_else(|| format!("{ctx}.v: expected array"))?;
                let mut v = Vec::with_capacity(verts.len());
                for (vi, pt) in verts.iter().enumerate() {
                    v.push(parse_vec2(pt, &format!("{ctx}.v[{vi}]"))?);
                }
                NativeShape::Polygon(NativeShapePolygon {
                    v,
                    c,
                    a,
                    s: opt_f64(s, "s", 1.0),
                    sk,
                })
            }
            "ch" => {
                let verts = req(s, "v", &ctx)?
                    .as_array()
                    .ok_or_else(|| format!("{ctx}.v: expected array"))?;
                let mut v = Vec::with_capacity(verts.len());
                for (vi, pt) in verts.iter().enumerate() {
                    v.push(parse_vec2(pt, &format!("{ctx}.v[{vi}]"))?);
                }
                NativeShape::Chain(NativeShapeChain {
                    v,
                    c,
                    a,
                    s: opt_f64(s, "s", 1.0),
                    l: opt_bool(s, "l", false),
                    sk,
                })
            }
            other => return Err(format!("{ctx}.type: unsupported shape `{other}`")),
        };
        shapes.push(Some(parsed));
    }

    let raw_fixtures = req(j, "fixtures", "arena.physics")?
        .as_array()
        .ok_or_else(|| "arena.physics.fixtures: expected array".to_string())?;
    let mut fixtures = Vec::with_capacity(raw_fixtures.len());
    for (i, f) in raw_fixtures.iter().enumerate() {
        if f.is_null() {
            fixtures.push(None);
            continue;
        }
        let ctx = format!("arena.physics.fixtures[{i}]");
        fixtures.push(Some(NativeFixture {
            sh: req_i64(f, "sh", &ctx)? as usize,
            n: f.get("n")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_string(),
            fr: f.get("fr").and_then(Value::as_f64),
            fp: f.get("fp").and_then(Value::as_bool),
            re: f.get("re").and_then(Value::as_f64),
            de: f.get("de").and_then(Value::as_f64),
            f: opt_i64(f, "f", 0) as u32,
            d: opt_bool(f, "d", false),
            np: opt_bool(f, "np", false),
            ng: opt_bool(f, "ng", false),
            ig: opt_bool(f, "ig", false),
        }));
    }

    let raw_bodies = req(j, "bodies", "arena.physics")?
        .as_array()
        .ok_or_else(|| "arena.physics.bodies: expected array".to_string())?;
    let mut bodies = Vec::with_capacity(raw_bodies.len());
    for (i, b) in raw_bodies.iter().enumerate() {
        if b.is_null() {
            bodies.push(None);
            continue;
        }
        let ctx = format!("arena.physics.bodies[{i}]");
        let s = req(b, "s", &ctx)?;
        let body_type = match req(s, "type", &format!("{ctx}.s"))?
            .as_str()
            .ok_or_else(|| format!("{ctx}.s.type: expected string"))?
        {
            "s" => NativeBodyType::Static,
            "k" => NativeBodyType::Kinematic,
            "d" => NativeBodyType::Dynamic,
            other => return Err(format!("{ctx}.s.type: unsupported body type `{other}`")),
        };
        let cf = req(b, "cf", &ctx)?;
        let fz = req(b, "fz", &ctx)?;
        let fx_arr = req(b, "fx", &ctx)?
            .as_array()
            .ok_or_else(|| format!("{ctx}.fx: expected array"))?;
        let mut fx = Vec::with_capacity(fx_arr.len());
        for (fi, item) in fx_arr.iter().enumerate() {
            let id = item
                .as_i64()
                .or_else(|| item.as_f64().map(|n| n as i64))
                .ok_or_else(|| format!("{ctx}.fx[{fi}]: expected integer"))?;
            fx.push(id as usize);
        }
        bodies.push(Some(NativeBody {
            s: NativeSurface {
                body_type,
                n: s.get("n")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_string(),
                fric: opt_f64(s, "fric", 0.3),
                fricp: opt_bool(s, "fricp", false),
                re: opt_f64(s, "re", 0.8),
                de: opt_f64(s, "de", 1.0),
                ld: opt_f64(s, "ld", 0.0),
                ad: opt_f64(s, "ad", 0.0),
                fr: opt_bool(s, "fr", false),
                bu: opt_bool(s, "bu", false),
                f_c: opt_i64(s, "f_c", 1) as u16,
                f_p: opt_bool(s, "f_p", true),
                f_1: opt_bool(s, "f_1", true),
                f_2: opt_bool(s, "f_2", true),
                f_3: opt_bool(s, "f_3", true),
                f_4: opt_bool(s, "f_4", true),
            },
            p: parse_vec2_field(b, "p", &ctx)?,
            a: req_f64(b, "a", &ctx)?,
            lv: parse_vec2_field(b, "lv", &ctx)?,
            av: req_f64(b, "av", &ctx)?,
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
                t: opt_i64(fz, "t", 0) as i32,
                cf: opt_f64(fz, "cf", 0.0),
            },
            fx,
        }));
    }

    let raw_joints = req(j, "joints", "arena.physics")?
        .as_array()
        .ok_or_else(|| "arena.physics.joints: expected array".to_string())?;
    let mut joints = Vec::with_capacity(raw_joints.len());
    for (i, jn) in raw_joints.iter().enumerate() {
        if jn.is_null() {
            joints.push(None);
            continue;
        }
        let ctx = format!("arena.physics.joints[{i}]");
        let ty = req(jn, "type", &ctx)?
            .as_str()
            .ok_or_else(|| format!("{ctx}.type: expected string"))?;
        let parsed = match ty {
            "rv" => {
                let d = req(jn, "d", &ctx)?;
                NativeJoint::Revolute {
                    ba: req_i64(jn, "ba", &ctx)? as i32,
                    bb: req_i64(jn, "bb", &ctx)? as i32,
                    aa: parse_vec2_field(jn, "aa", &ctx)?,
                    ab: parse_vec2_field(jn, "ab", &ctx)?,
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
                let d = req(jn, "d", &ctx)?;
                NativeJoint::Prismatic {
                    ba: req_i64(jn, "ba", &ctx)? as i32,
                    bb: req_i64(jn, "bb", &ctx)? as i32,
                    aa: parse_vec2_field(jn, "aa", &ctx)?,
                    ab: parse_vec2_field(jn, "ab", &ctx)?,
                    axa: parse_vec2_field(jn, "axa", &ctx)?,
                    cs: opt_i64(jn, "cs", 0) as i32,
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
                let d = req(jn, "d", &ctx)?;
                NativeJoint::Distance {
                    ba: req_i64(jn, "ba", &ctx)? as i32,
                    bb: req_i64(jn, "bb", &ctx)? as i32,
                    aa: parse_vec2_field(jn, "aa", &ctx)?,
                    ab: parse_vec2_field(jn, "ab", &ctx)?,
                    len: req_f64(jn, "len", &ctx)?,
                    d: DistanceJointData {
                        common: parse_joint_common(d),
                        fh: opt_f64(d, "fh", 0.0),
                        dr: opt_f64(d, "dr", 0.0),
                    },
                }
            }
            "lpj" => NativeJoint::LinearPath {
                ba: req_i64(jn, "ba", &ctx)? as i32,
                bb: req_i64(jn, "bb", &ctx)? as i32,
                pax: req_f64(jn, "pax", &ctx)?,
                pay: req_f64(jn, "pay", &ctx)?,
                pa: req_f64(jn, "pa", &ctx)?,
                pf: req_f64(jn, "pf", &ctx)?,
                pms: req_f64(jn, "pms", &ctx)?,
                plen: req_f64(jn, "plen", &ctx)?,
                d: parse_joint_common(req(jn, "d", &ctx)?),
            },
            "lsj" => NativeJoint::LinearSpring {
                ba: req_i64(jn, "ba", &ctx)? as i32,
                bb: req_i64(jn, "bb", &ctx)? as i32,
                sax: req_f64(jn, "sax", &ctx)?,
                say: req_f64(jn, "say", &ctx)?,
                sf: req_f64(jn, "sf", &ctx)?,
                slen: req_f64(jn, "slen", &ctx)?,
                d: parse_joint_common(req(jn, "d", &ctx)?),
            },
            "g" => NativeJoint::Gear {
                ja: req_i64(jn, "ja", &ctx)? as usize,
                jb: req_i64(jn, "jb", &ctx)? as usize,
                r: req_f64(jn, "r", &ctx)?,
            },
            other => return Err(format!("{ctx}.type: unsupported joint `{other}`")),
        };
        joints.push(Some(parsed));
    }

    let bro_arr = req(j, "bro", "arena.physics")?
        .as_array()
        .ok_or_else(|| "arena.physics.bro: expected array".to_string())?;
    let mut bro = Vec::with_capacity(bro_arr.len());
    for (i, item) in bro_arr.iter().enumerate() {
        let id = item
            .as_i64()
            .or_else(|| item.as_f64().map(|n| n as i64))
            .ok_or_else(|| format!("arena.physics.bro[{i}]: expected integer"))?;
        bro.push(id as usize);
    }

    let mut ss = Vec::new();
    if let Some(ss_arr) = j.get("ss").and_then(Value::as_array) {
        for (i, pair) in ss_arr.iter().enumerate() {
            let p = pair
                .as_array()
                .ok_or_else(|| format!("arena.physics.ss[{i}]: expected [idx, size]"))?;
            if p.len() != 2 {
                return Err(format!("arena.physics.ss[{i}]: expected length 2"));
            }
            let idx = p[0]
                .as_i64()
                .or_else(|| p[0].as_f64().map(|n| n as i64))
                .ok_or_else(|| format!("arena.physics.ss[{i}][0]: expected integer"))?;
            let val = p[1]
                .as_f64()
                .ok_or_else(|| format!("arena.physics.ss[{i}][1]: expected number"))?;
            ss.push((idx as usize, val));
        }
    }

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

pub fn parse_session_arena_json(text: &str) -> Result<SessionArena, String> {
    let val: Value =
        serde_json::from_str(text).map_err(|e| format!("failed to parse arena JSON: {e}"))?;
    parse_session_arena_value(&val)
}

pub fn parse_session_arena_value(val: &Value) -> Result<SessionArena, String> {
    let ppm = req_f64(val, "ppm", "arena")?;
    let settings = parse_settings(req(val, "settings", "arena")?)?;
    let spawns = parse_spawns(req(val, "spawns", "arena")?)?;

    if let Some(phys) = val.get("physics") {
        let mut cap_zones = Vec::new();
        if let Some(cz_arr) = val.get("capZones").and_then(Value::as_array) {
            for (i, cz) in cz_arr.iter().enumerate() {
                let ctx = format!("arena.capZones[{i}]");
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
            physics: parse_physics(phys)?,
            cap_zones,
        }))
    } else {
        let raw_plats = req(&val, "platforms", "arena")?
            .as_array()
            .ok_or_else(|| "arena.platforms: expected array".to_string())?;
        let mut platforms = Vec::with_capacity(raw_plats.len());
        for (i, p) in raw_plats.iter().enumerate() {
            let ctx = format!("arena.platforms[{i}]");
            let shape = match req(p, "shape", &ctx)?
                .as_str()
                .ok_or_else(|| format!("{ctx}.shape: expected string"))?
            {
                "box" => StaticPlatformShape::Box {
                    width: req_f64(p, "width", &ctx)?,
                    height: req_f64(p, "height", &ctx)?,
                },
                "circle" => StaticPlatformShape::Circle {
                    radius: req_f64(p, "radius", &ctx)?,
                },
                "polygon" => {
                    let verts = req(p, "vertices", &ctx)?
                        .as_array()
                        .ok_or_else(|| format!("{ctx}.vertices: expected array"))?;
                    let mut v = Vec::with_capacity(verts.len());
                    for (vi, pt) in verts.iter().enumerate() {
                        v.push(parse_vec2(pt, &format!("{ctx}.vertices[{vi}]"))?);
                    }
                    StaticPlatformShape::Polygon { vertices: v }
                }
                other => return Err(format!("{ctx}.shape: unsupported `{other}`")),
            };
            let transform = if p.get("bodyX").is_some() {
                Some(StaticPlatformTransform {
                    body_x: req_f64(p, "bodyX", &ctx)?,
                    body_y: req_f64(p, "bodyY", &ctx)?,
                    body_angle: req_f64(p, "bodyAngle", &ctx)?,
                    local_x: req_f64(p, "localX", &ctx)?,
                    local_y: req_f64(p, "localY", &ctx)?,
                    local_angle: req_f64(p, "localAngle", &ctx)?,
                })
            } else {
                None
            };
            platforms.push(StaticPlatform {
                id: req_i64(p, "id", &ctx)? as u32,
                body_id: req_i64(p, "bodyId", &ctx)? as u32,
                shape,
                x: req_f64(p, "x", &ctx)?,
                y: req_f64(p, "y", &ctx)?,
                angle: req_f64(p, "angle", &ctx)?,
                color: opt_i64(p, "color", 0) as u32,
                friction: req_f64(p, "friction", &ctx)?,
                restitution: req_f64(p, "restitution", &ctx)?,
                lethal: req_bool(p, "lethal", &ctx)?,
                no_grapple: opt_bool(p, "noGrapple", false),
                inner_grapple: opt_bool(p, "innerGrapple", false),
                transform,
            });
        }
        Ok(SessionArena::Static(StaticArena {
            ppm,
            settings,
            spawns,
            platforms,
        }))
    }
}
