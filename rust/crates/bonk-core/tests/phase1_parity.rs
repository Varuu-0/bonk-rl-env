use bonk_core::prng::Prng;
use bonk_core::safe_trig::{
    safe_acos, safe_asin, safe_atan, safe_atan2, safe_cos, safe_sin, safe_tan,
};

fn parse_f64_hex(s: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(s, 16).expect("valid f64 hex"))
}

#[test]
fn safe_trig_matches_ts_bit_for_bit() {
    let content = std::fs::read_to_string("../../../../validation/rust/safe_trig.txt")
        .or_else(|_| std::fs::read_to_string("../../../validation/rust/safe_trig.txt"))
        .expect("safe_trig.txt fixture should exist");

    let mut checked = 0usize;
    let mut mismatches = Vec::new();
    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let parts: Vec<&str> = line.split_whitespace().collect();
        let op = parts[0];
        let a = parse_f64_hex(parts[1]);
        let b = parse_f64_hex(parts[2]);
        let expected = parse_f64_hex(parts[3]);
        let actual = match op {
            "sin" => safe_sin(a),
            "cos" => safe_cos(a),
            "tan" => safe_tan(a),
            "asin" => safe_asin(a),
            "acos" => safe_acos(a),
            "atan" => safe_atan(a),
            "atan2" => safe_atan2(a, b),
            other => panic!("unknown op {other}"),
        };
        if actual.to_bits() != expected.to_bits() {
            mismatches.push(format!(
                "{op}({a:?}, {b:?}): expected {expected:?} ({:016x}), got {actual:?} ({:016x})",
                expected.to_bits(),
                actual.to_bits()
            ));
        }
        checked += 1;
    }
    assert!(checked > 1000, "expected >1000 trig vectors, got {checked}");
    assert!(
        mismatches.is_empty(),
        "safe_trig mismatches ({}/{checked}):\n{}",
        mismatches.len(),
        mismatches.iter().take(10).cloned().collect::<Vec<_>>().join("\n")
    );
}

#[test]
fn prng_matches_ts_bit_for_bit() {
    let content = std::fs::read_to_string("../../../validation/rust/prng.txt")
        .or_else(|_| std::fs::read_to_string("../../../../validation/rust/prng.txt"))
        .expect("prng.txt fixture should exist");

    let mut checked = 0usize;
    let mut last_key: Option<(String, i64, i64, i64)> = None;
    let mut rng = Prng::new(0);

    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let parts: Vec<&str> = line.split_whitespace().collect();
        let kind = parts[0].to_string();
        let seed: i64 = parts[1].parse().unwrap();
        let a: i64 = parts[2].parse().unwrap();
        let b: i64 = parts[3].parse().unwrap();
        let key = (kind.clone(), seed, a, b);
        if last_key.as_ref() != Some(&key) {
            rng = Prng::new(seed);
            last_key = Some(key);
        }
        let expected_state: u32 = parts[5].parse().unwrap();
        if kind == "next" {
            let expected = parse_f64_hex(parts[4]);
            let actual = rng.next();
            assert_eq!(actual.to_bits(), expected.to_bits(), "next mismatch seed={seed}");
        } else {
            let expected: i64 = parts[4].parse().unwrap();
            let actual = rng.next_int(a, b);
            assert_eq!(actual, expected, "nextInt mismatch seed={seed} range=[{a},{b}]");
        }
        assert_eq!(rng.get_state(), expected_state, "state mismatch");
        checked += 1;
    }
    assert!(checked > 200, "expected >200 PRNG vectors, got {checked}");
}
