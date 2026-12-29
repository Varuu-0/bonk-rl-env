//! Football mode (`f`) parity & validation suite: verifies `bonk-core::football`
//! bit-for-bit (`to_bits()`) against TS `createFootballPhysics` traces.

mod common;

use std::collections::HashMap;
use std::path::PathBuf;

use bonk_core::football::{
    create_football_state, FootballBall, FootballError, FootballInput, FootballPhysics,
    FootballPlayer, FootballPlayerDisc, FootballSound, FootballState,
};
use common::{parse_json, Json};

fn fixture_path(name: &str) -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../../validation/rust")
        .join(name)
}

fn parse_state(j: &Json) -> FootballState {
    let sc_arr = j.req("scores").as_arr();
    let scores = [
        sc_arr[0].as_f64(),
        sc_arr[1].as_f64(),
        sc_arr[2].as_f64(),
        sc_arr[3].as_f64(),
    ];
    let b = j.req("ball");
    let ball = FootballBall {
        x: b.req("x").as_f64(),
        y: b.req("y").as_f64(),
        xv: b.req("xv").as_f64(),
        yv: b.req("yv").as_f64(),
    };
    let players = j
        .req("players")
        .as_arr()
        .iter()
        .map(|p| {
            if p.is_null() {
                None
            } else {
                Some(FootballPlayer {
                    id: p.req("id").as_u64() as u32,
                    team: p.req("team").as_i64() as i32,
                })
            }
        })
        .collect();
    let discs = j
        .req("discs")
        .as_arr()
        .iter()
        .map(|d| {
            if d.is_null() {
                None
            } else {
                Some(FootballPlayerDisc {
                    x: d.req("x").as_f64(),
                    y: d.req("y").as_f64(),
                    xv: d.req("xv").as_f64(),
                    yv: d.req("yv").as_f64(),
                    team: d.req("team").as_i64() as i32,
                    kick_ready: d.req("kickReady").as_bool(),
                })
            }
        })
        .collect();
    let sts = j
        .req("sts")
        .as_arr()
        .iter()
        .map(|s| FootballSound {
            i: s.req("i").as_str().to_string(),
            v: s.get("v").and_then(|v| if v.is_null() { None } else { Some(v.as_f64()) }),
            p: s.get("p").and_then(|v| if v.is_null() { None } else { Some(v.as_str().to_string()) }),
            pl: s.get("pl").and_then(|v| if v.is_null() { None } else { Some(v.as_i64()) }),
            f: s.req("f").as_i64() as i32,
        })
        .collect();
    let rc = j.get("rc").and_then(|v| if v.is_null() { None } else { Some(v.as_i64() as i32) });
    let players_left = j.get("playersLeft").and_then(|v| {
        if v.is_null() {
            None
        } else {
            Some(v.as_arr().iter().map(|e| e.as_u64() as u32).collect())
        }
    });

    FootballState {
        scores,
        goal_height: j.req("goalHeight").as_i64() as i32,
        border_thickness: j.req("borderThickness").as_i64() as i32,
        border_thickness_x_inner: j.req("borderThicknessXInner").as_i64() as i32,
        border_thickness_y_inner: j.req("borderThicknessYInner").as_i64() as i32,
        ppm: j.req("ppm").as_f64(),
        fte: j.req("fte").as_i64() as i32,
        ftu: j.req("ftu").as_i64() as i32,
        lscr: j.req("lscr").as_i64() as i32,
        ni: j.req("ni").as_bool(),
        ball,
        players,
        seed: j.req("seed").as_u64() as u32,
        discs,
        sts,
        rc,
        players_left,
    }
}

fn parse_inputs(j: &Json) -> HashMap<usize, FootballInput> {
    let mut out = HashMap::new();
    for (k, v) in j.as_obj() {
        out.insert(
            k.parse::<usize>().unwrap(),
            FootballInput {
                left: v.req("left").as_bool(),
                right: v.req("right").as_bool(),
                up: v.req("up").as_bool(),
                down: v.req("down").as_bool(),
                action: v.req("action").as_bool(),
                action2: v.req("action2").as_bool(),
            },
        );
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

fn assert_state_exact(ctx: &str, got: &FootballState, exp: &FootballState) {
    for i in 0..4 {
        assert_bits(&format!("{ctx}.scores[{i}]"), got.scores[i], exp.scores[i]);
    }
    assert_eq!(got.goal_height, exp.goal_height, "{ctx}.goal_height");
    assert_eq!(got.border_thickness, exp.border_thickness, "{ctx}.border_thickness");
    assert_eq!(got.border_thickness_x_inner, exp.border_thickness_x_inner, "{ctx}.bx");
    assert_eq!(got.border_thickness_y_inner, exp.border_thickness_y_inner, "{ctx}.by");
    assert_bits(&format!("{ctx}.ppm"), got.ppm, exp.ppm);
    assert_eq!(got.fte, exp.fte, "{ctx}.fte");
    assert_eq!(got.ftu, exp.ftu, "{ctx}.ftu");
    assert_eq!(got.lscr, exp.lscr, "{ctx}.lscr");
    assert_eq!(got.ni, exp.ni, "{ctx}.ni");
    assert_eq!(got.seed, exp.seed, "{ctx}.seed");
    assert_eq!(got.rc, exp.rc, "{ctx}.rc");

    assert_bits(&format!("{ctx}.ball.x"), got.ball.x, exp.ball.x);
    assert_bits(&format!("{ctx}.ball.y"), got.ball.y, exp.ball.y);
    assert_bits(&format!("{ctx}.ball.xv"), got.ball.xv, exp.ball.xv);
    assert_bits(&format!("{ctx}.ball.yv"), got.ball.yv, exp.ball.yv);

    assert_eq!(got.players, exp.players, "{ctx}.players");

    let mut gd_len = got.discs.len();
    while gd_len > 0 && got.discs[gd_len - 1].is_none() {
        gd_len -= 1;
    }
    let mut ed_len = exp.discs.len();
    while ed_len > 0 && exp.discs[ed_len - 1].is_none() {
        ed_len -= 1;
    }
    assert_eq!(gd_len, ed_len, "{ctx}.discs.len");
    for i in 0..gd_len {
        match (&got.discs[i], &exp.discs[i]) {
            (None, None) => {}
            (Some(g), Some(e)) => {
                assert_bits(&format!("{ctx}.discs[{i}].x"), g.x, e.x);
                assert_bits(&format!("{ctx}.discs[{i}].y"), g.y, e.y);
                assert_bits(&format!("{ctx}.discs[{i}].xv"), g.xv, e.xv);
                assert_bits(&format!("{ctx}.discs[{i}].yv"), g.yv, e.yv);
                assert_eq!(g.team, e.team, "{ctx}.discs[{i}].team");
                assert_eq!(g.kick_ready, e.kick_ready, "{ctx}.discs[{i}].kick_ready");
            }
            (g, e) => panic!("{ctx}.discs[{i}] presence mismatch: got={g:?} exp={e:?}"),
        }
    }

    assert_eq!(got.sts.len(), exp.sts.len(), "{ctx}.sts.len");
    for (i, (g, e)) in got.sts.iter().zip(exp.sts.iter()).enumerate() {
        assert_eq!(g.i, e.i, "{ctx}.sts[{i}].i");
        assert_eq!(g.p, e.p, "{ctx}.sts[{i}].p");
        assert_eq!(g.pl, e.pl, "{ctx}.sts[{i}].pl");
        assert_eq!(g.f, e.f, "{ctx}.sts[{i}].f");
        match (g.v, e.v) {
            (None, None) => {}
            (Some(gv), Some(ev)) => assert_bits(&format!("{ctx}.sts[{i}].v"), gv, ev),
            (gv, ev) => panic!("{ctx}.sts[{i}].v presence mismatch: got={gv:?} exp={ev:?}"),
        }
    }
}

#[test]
fn football_traces_match_ts_bit_for_bit() {
    let text = std::fs::read_to_string(fixture_path("football_traces.json"))
        .expect("missing validation/rust/football_traces.json");
    let root = parse_json(&text);
    let scenarios = root.as_arr();
    let mut fp = FootballPhysics::new();
    let mut total_steps = 0usize;

    println!("\n=== FOOTBALL RUST VS TS PARITY REPORT ===");
    for sc in scenarios {
        let name = sc.req("name").as_str();
        let mut st = parse_state(sc.req("initialState"));
        let steps = sc.req("steps").as_arr();
        for s in steps {
            let tick = s.req("tick").as_usize();
            let inputs = parse_inputs(s.req("inputs"));
            let exp = parse_state(s.req("state"));
            let next = fp.step(&st, &inputs).expect("step must succeed");
            assert_state_exact(&format!("{name}:t{tick}"), &next, &exp);
            st = next;
            total_steps += 1;
        }
        println!("  {name:<42} steps={:<4} EXACT (0-bit diff)", steps.len());
    }
    println!("  TOTAL: {total_steps} steps — ALL BIT-EXACT\n");

    fp.dispose();
    assert!(fp.is_disposed());
    assert_eq!(
        fp.step(&parse_state(scenarios[0].req("initialState")), &HashMap::new())
            .unwrap_err(),
        FootballError::Disposed
    );
}

#[test]
fn football_validation_errors() {
    let players = vec![
        Some(FootballPlayer { id: 0, team: 3 }),
        Some(FootballPlayer { id: 1, team: 2 }),
    ];
    let st = create_football_state(&players, 1).unwrap();
    let mut fp = FootballPhysics::new();

    // Missing input for player 1.
    let mut incomplete = HashMap::new();
    incomplete.insert(0, FootballInput::default());
    assert!(matches!(
        fp.step(&st, &incomplete),
        Err(FootballError::InvalidInput(_))
    ));

    // Unknown player input index.
    let mut unknown = HashMap::new();
    unknown.insert(0, FootballInput::default());
    unknown.insert(1, FootballInput::default());
    unknown.insert(5, FootballInput::default());
    assert!(matches!(
        fp.step(&st, &unknown),
        Err(FootballError::InvalidInput(_))
    ));

    // Duplicate player ID.
    let dup = vec![
        Some(FootballPlayer { id: 7, team: 3 }),
        Some(FootballPlayer { id: 7, team: 2 }),
    ];
    assert!(matches!(
        create_football_state(&dup, 1),
        Err(FootballError::InvalidInput(_))
    ));

    // Bad ppm.
    let mut bad_ppm = st.clone();
    bad_ppm.ppm = 0.0;
    let mut valid_inputs = HashMap::new();
    valid_inputs.insert(0, FootballInput::default());
    valid_inputs.insert(1, FootballInput::default());
    assert!(matches!(
        fp.step(&bad_ppm, &valid_inputs),
        Err(FootballError::InvalidInput(_))
    ));

    // Dispose idempotence.
    fp.dispose();
    fp.dispose();
    assert!(fp.is_disposed());
}

#[test]
fn step_in_place_matches_step_bit_exact() {
    let players = vec![
        Some(FootballPlayer { id: 0, team: 2 }),
        Some(FootballPlayer { id: 1, team: 3 }),
    ];
    let mut s_ref = create_football_state(&players, 42).unwrap();
    let mut s_ip = s_ref.clone();
    let mut fp_ref = FootballPhysics::new();
    let mut fp_ip = FootballPhysics::new();
    let mut map_in = HashMap::new();

    for t in 0..1000 {
        let b0 = ((t * 37 + 13) % 64) as u8;
        let b1 = ((t * 53 + 7) % 64) as u8;
        let i0 = FootballInput::from_bits(b0);
        let i1 = FootballInput::from_bits(b1);
        map_in.insert(0usize, i0);
        map_in.insert(1usize, i1);
        s_ref = fp_ref.step(&s_ref, &map_in).unwrap();
        fp_ip.step_in_place(&mut s_ip, &[i0, i1]).unwrap();

        assert_eq!(s_ref.ball.x.to_bits(), s_ip.ball.x.to_bits(), "ball.x tick {t}");
        assert_eq!(s_ref.ball.y.to_bits(), s_ip.ball.y.to_bits(), "ball.y tick {t}");
        assert_eq!(s_ref.ball.xv.to_bits(), s_ip.ball.xv.to_bits(), "ball.xv tick {t}");
        assert_eq!(s_ref.ball.yv.to_bits(), s_ip.ball.yv.to_bits(), "ball.yv tick {t}");
        assert_eq!(s_ref.discs.len(), s_ip.discs.len(), "discs.len tick {t}");
        for (idx, (dr, di)) in s_ref.discs.iter().zip(s_ip.discs.iter()).enumerate() {
            match (dr, di) {
                (Some(a), Some(b)) => {
                    assert_eq!(a.x.to_bits(), b.x.to_bits(), "disc[{idx}].x tick {t}");
                    assert_eq!(a.y.to_bits(), b.y.to_bits(), "disc[{idx}].y tick {t}");
                    assert_eq!(a.xv.to_bits(), b.xv.to_bits(), "disc[{idx}].xv tick {t}");
                    assert_eq!(a.yv.to_bits(), b.yv.to_bits(), "disc[{idx}].yv tick {t}");
                    assert_eq!(a.kick_ready, b.kick_ready, "disc[{idx}].kick_ready tick {t}");
                }
                (None, None) => {}
                _ => panic!("disc[{idx}] presence mismatch at tick {t}"),
            }
        }
        assert_eq!(s_ref.scores, s_ip.scores, "scores tick {t}");
        assert_eq!(s_ref.fte, s_ip.fte, "fte tick {t}");
        assert_eq!(s_ref.ftu, s_ip.ftu, "ftu tick {t}");
        assert_eq!(s_ref.lscr, s_ip.lscr, "lscr tick {t}");
        assert_eq!(s_ref.sts, s_ip.sts, "sts tick {t}");
        assert_eq!(s_ref.players, s_ip.players, "players tick {t}");
    }
}
