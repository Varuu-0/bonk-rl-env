//! Port of `src/core/safe-trig.ts` using JS `Math.round` semantics (ties → +∞, preserves -0.0).

#[inline]
pub fn js_round(x: f64) -> f64 {
    if x == 0.0 || !x.is_finite() {
        return x;
    }
    let f = x.floor();
    let r = if x - f >= 0.5 { f + 1.0 } else { f };
    if r == 0.0 && x.is_sign_negative() {
        -0.0
    } else {
        r
    }
}

#[inline]
fn round_1e7(value: f64) -> f64 {
    js_round(value * 10_000_000.0) / 10_000_000.0
}

#[inline]
pub fn safe_sin(angle: f64) -> f64 {
    round_1e7(angle.sin())
}

#[inline]
pub fn safe_cos(angle: f64) -> f64 {
    round_1e7(angle.cos())
}

#[inline]
pub fn safe_tan(angle: f64) -> f64 {
    round_1e7(angle.tan())
}

#[inline]
pub fn safe_asin(value: f64) -> f64 {
    round_1e7(value.asin())
}

#[inline]
pub fn safe_acos(value: f64) -> f64 {
    round_1e7(value.acos())
}

#[inline]
pub fn safe_atan(value: f64) -> f64 {
    round_1e7(value.atan())
}

#[inline]
pub fn safe_atan2(y: f64, x: f64) -> f64 {
    round_1e7(y.atan2(x))
}
