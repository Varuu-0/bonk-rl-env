//! Vector, matrix, transform, and sweep math matching `src/vendor/box2d.ts`.
//!
//! Uses JS `Math.round` semantics (ties → +∞, preserves -0.0) for `SafeTrig`
//! rounding inside `Mat22::from_angle` / `Mat22::set_angle`.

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
pub fn safe_sin(angle: f64) -> f64 {
    js_round(angle.sin() * 10_000_000.0) / 10_000_000.0
}

#[inline]
pub fn safe_cos(angle: f64) -> f64 {
    js_round(angle.cos() * 10_000_000.0) / 10_000_000.0
}

#[inline]
pub fn safe_atan2(y: f64, x: f64) -> f64 {
    js_round(y.atan2(x) * 10_000_000.0) / 10_000_000.0
}

#[inline]
pub fn clamp(a: f64, low: f64, high: f64) -> f64 {
    if a < low {
        low
    } else if a > high {
        high
    } else {
        a
    }
}

#[inline]
pub fn swap<T>(a: &mut T, b: &mut T) {
    std::mem::swap(a, b);
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Vec2 {
    pub x: f64,
    pub y: f64,
}

impl Vec2 {
    pub const ZERO: Self = Self { x: 0.0, y: 0.0 };

    #[inline]
    pub const fn new(x: f64, y: f64) -> Self {
        Self { x, y }
    }

    #[inline]
    pub fn set_zero(&mut self) {
        self.x = 0.0;
        self.y = 0.0;
    }

    #[inline]
    pub fn set(&mut self, x: f64, y: f64) {
        self.x = x;
        self.y = y;
    }

    #[inline]
    pub fn add(&mut self, v: Vec2) {
        self.x += v.x;
        self.y += v.y;
    }

    #[inline]
    pub fn subtract(&mut self, v: Vec2) {
        self.x -= v.x;
        self.y -= v.y;
    }

    #[inline]
    pub fn multiply(&mut self, a: f64) {
        self.x *= a;
        self.y *= a;
    }

    #[inline]
    pub fn neg(self) -> Self {
        Self { x: -self.x, y: -self.y }
    }

    #[inline]
    pub fn length(self) -> f64 {
        (self.x * self.x + self.y * self.y).sqrt()
    }

    #[inline]
    pub fn length_squared(self) -> f64 {
        self.x * self.x + self.y * self.y
    }

    #[inline]
    pub fn normalize(&mut self) -> f64 {
        let len = self.length();
        if len < f64::MIN_POSITIVE {
            return 0.0;
        }
        let inv = 1.0 / len;
        self.x *= inv;
        self.y *= inv;
        len
    }

    #[inline]
    pub fn cross_vf(&mut self, s: f64) {
        let tempx = self.x;
        self.x = s * self.y;
        self.y = -s * tempx;
    }

    #[inline]
    pub fn cross_fv(&mut self, s: f64) {
        let tempx = self.x;
        self.x = -s * self.y;
        self.y = s * tempx;
    }

    #[inline]
    pub fn min_v(&mut self, b: Vec2) {
        self.x = if self.x < b.x { self.x } else { b.x };
        self.y = if self.y < b.y { self.y } else { b.y };
    }

    #[inline]
    pub fn max_v(&mut self, b: Vec2) {
        self.x = if self.x > b.x { self.x } else { b.x };
        self.y = if self.y > b.y { self.y } else { b.y };
    }

    #[inline]
    pub fn abs(self) -> Self {
        Self {
            x: self.x.abs(),
            y: self.y.abs(),
        }
    }

    #[inline]
    pub fn is_valid(self) -> bool {
        self.x.is_finite() && self.y.is_finite()
    }

    #[inline]
    pub fn mul_m(&mut self, a: &Mat22) {
        let tx = self.x;
        self.x = a.col1.x * tx + a.col2.x * self.y;
        self.y = a.col1.y * tx + a.col2.y * self.y;
    }

    #[inline]
    pub fn mul_tm(&mut self, a: &Mat22) {
        let tx = dot_vv(*self, a.col1);
        self.y = dot_vv(*self, a.col2);
        self.x = tx;
    }
}

#[inline]
pub fn add_vv(a: Vec2, b: Vec2) -> Vec2 {
    Vec2::new(a.x + b.x, a.y + b.y)
}

#[inline]
pub fn subtract_vv(a: Vec2, b: Vec2) -> Vec2 {
    Vec2::new(a.x - b.x, a.y - b.y)
}

#[inline]
pub fn mul_fv(s: f64, a: Vec2) -> Vec2 {
    Vec2::new(s * a.x, s * a.y)
}

#[inline]
pub fn dot_vv(a: Vec2, b: Vec2) -> f64 {
    a.x * b.x + a.y * b.y
}

#[inline]
pub fn cross_vv(a: Vec2, b: Vec2) -> f64 {
    a.x * b.y - a.y * b.x
}

#[inline]
pub fn cross_vf(a: Vec2, s: f64) -> Vec2 {
    Vec2::new(s * a.y, -s * a.x)
}

#[inline]
pub fn cross_fv(s: f64, a: Vec2) -> Vec2 {
    Vec2::new(-s * a.y, s * a.x)
}

#[inline]
pub fn distance(a: Vec2, b: Vec2) -> f64 {
    let dx = a.x - b.x;
    let dy = a.y - b.y;
    (dx * dx + dy * dy).sqrt()
}

#[inline]
pub fn distance_squared(a: Vec2, b: Vec2) -> f64 {
    let dx = a.x - b.x;
    let dy = a.y - b.y;
    dx * dx + dy * dy
}

#[inline]
pub fn mul_mv(a: &Mat22, v: Vec2) -> Vec2 {
    Vec2::new(
        a.col1.x * v.x + a.col2.x * v.y,
        a.col1.y * v.x + a.col2.y * v.y,
    )
}

#[inline]
pub fn mul_tmv(a: &Mat22, v: Vec2) -> Vec2 {
    Vec2::new(dot_vv(v, a.col1), dot_vv(v, a.col2))
}

#[inline]
pub fn mul_x(t: &Transform, v: Vec2) -> Vec2 {
    // Match b2Math.MulX: rotate first, then add position.
    let mut a = mul_mv(&t.r, v);
    a.x += t.position.x;
    a.y += t.position.y;
    a
}

#[inline]
pub fn mul_xt(t: &Transform, v: Vec2) -> Vec2 {
    let px = v.x - t.position.x;
    let py = v.y - t.position.y;
    Vec2::new(
        px * t.r.col1.x + py * t.r.col1.y,
        px * t.r.col2.x + py * t.r.col2.y,
    )
}

#[inline]
pub fn mul_mm(a: &Mat22, b: &Mat22) -> Mat22 {
    Mat22 {
        col1: mul_mv(a, b.col1),
        col2: mul_mv(a, b.col2),
    }
}

#[inline]
pub fn mul_tmm(a: &Mat22, b: &Mat22) -> Mat22 {
    Mat22 {
        col1: Vec2::new(dot_vv(a.col1, b.col1), dot_vv(a.col2, b.col1)),
        col2: Vec2::new(dot_vv(a.col1, b.col2), dot_vv(a.col2, b.col2)),
    }
}

#[inline]
pub fn max_v(a: Vec2, b: Vec2) -> Vec2 {
    Vec2::new(
        if a.x > b.x { a.x } else { b.x },
        if a.y > b.y { a.y } else { b.y },
    )
}

#[inline]
pub fn min_v(a: Vec2, b: Vec2) -> Vec2 {
    Vec2::new(
        if a.x < b.x { a.x } else { b.x },
        if a.y < b.y { a.y } else { b.y },
    )
}

#[inline]
pub fn clamp_v(a: Vec2, low: Vec2, high: Vec2) -> Vec2 {
    max_v(low, min_v(a, high))
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Vec3 {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

impl Vec3 {
    #[inline]
    pub const fn new(x: f64, y: f64, z: f64) -> Self {
        Self { x, y, z }
    }

    #[inline]
    pub fn set_zero(&mut self) {
        self.x = 0.0;
        self.y = 0.0;
        self.z = 0.0;
    }

    #[inline]
    pub fn set(&mut self, x: f64, y: f64, z: f64) {
        self.x = x;
        self.y = y;
        self.z = z;
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mat22 {
    pub col1: Vec2,
    pub col2: Vec2,
}

impl Default for Mat22 {
    fn default() -> Self {
        Self::identity()
    }
}

impl Mat22 {
    #[inline]
    pub const fn identity() -> Self {
        Self {
            col1: Vec2::new(1.0, 0.0),
            col2: Vec2::new(0.0, 1.0),
        }
    }

    #[inline]
    pub const fn from_vv(c1: Vec2, c2: Vec2) -> Self {
        Self { col1: c1, col2: c2 }
    }

    #[inline]
    pub fn from_angle(angle: f64) -> Self {
        let mut m = Self::identity();
        m.set_angle(angle);
        m
    }

    /// Matches `b2Mat22.prototype.Set` (`src/vendor/box2d.ts:3793-3801`), using SafeTrig.
    #[inline]
    pub fn set_angle(&mut self, angle: f64) {
        if angle.to_bits() == 0 {
            self.col1.x = 1.0;
            self.col2.x = -0.0;
            self.col1.y = 0.0;
            self.col2.y = 1.0;
            return;
        }
        let c = safe_cos(angle);
        let s = safe_sin(angle);
        self.col1.x = c;
        self.col2.x = -s;
        self.col1.y = s;
        self.col2.y = c;
    }

    #[inline]
    pub fn set_vv(&mut self, c1: Vec2, c2: Vec2) {
        self.col1 = c1;
        self.col2 = c2;
    }

    #[inline]
    pub fn set_identity(&mut self) {
        self.col1.x = 1.0;
        self.col2.x = 0.0;
        self.col1.y = 0.0;
        self.col2.y = 1.0;
    }

    #[inline]
    pub fn get_angle(&self) -> f64 {
        safe_atan2(self.col1.y, self.col1.x)
    }

    #[inline]
    pub fn get_inverse(&self) -> Self {
        let a = self.col1.x;
        let b = self.col2.x;
        let c = self.col1.y;
        let d = self.col2.y;
        let mut det = a * d - b * c;
        if det != 0.0 {
            det = 1.0 / det;
        }
        Self {
            col1: Vec2::new(det * d, -det * c),
            col2: Vec2::new(-det * b, det * a),
        }
    }

    #[inline]
    pub fn solve(&self, bx: f64, by: f64) -> Vec2 {
        let a11 = self.col1.x;
        let a12 = self.col2.x;
        let a21 = self.col1.y;
        let a22 = self.col2.y;
        let mut det = a11 * a22 - a12 * a21;
        if det != 0.0 {
            det = 1.0 / det;
        }
        Vec2::new(det * (a22 * bx - a12 * by), det * (a11 * by - a21 * bx))
    }

    #[inline]
    pub fn abs(&self) -> Self {
        Self {
            col1: self.col1.abs(),
            col2: self.col2.abs(),
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Mat33 {
    pub col1: Vec3,
    pub col2: Vec3,
    pub col3: Vec3,
}

impl Mat33 {
    #[inline]
    pub fn solve22(&self, bx: f64, by: f64) -> Vec2 {
        let a11 = self.col1.x;
        let a12 = self.col2.x;
        let a21 = self.col1.y;
        let a22 = self.col2.y;
        let mut det = a11 * a22 - a12 * a21;
        if det != 0.0 {
            det = 1.0 / det;
        }
        Vec2::new(det * (a22 * bx - a12 * by), det * (a11 * by - a21 * bx))
    }

    #[inline]
    pub fn solve33(&self, bx: f64, by: f64, bz: f64) -> Vec3 {
        let a11 = self.col1.x;
        let a21 = self.col1.y;
        let a31 = self.col1.z;
        let a12 = self.col2.x;
        let a22 = self.col2.y;
        let a32 = self.col2.z;
        let a13 = self.col3.x;
        let a23 = self.col3.y;
        let a33 = self.col3.z;

        let mut det = a11 * (a22 * a33 - a32 * a23)
            + a21 * (a32 * a13 - a12 * a33)
            + a31 * (a12 * a23 - a22 * a13);
        if det != 0.0 {
            det = 1.0 / det;
        }

        let x = det
            * (bx * (a22 * a33 - a32 * a23)
                + by * (a32 * a13 - a12 * a33)
                + bz * (a12 * a23 - a22 * a13));
        let y = det
            * (a11 * (by * a33 - bz * a23)
                + a21 * (bz * a13 - bx * a33)
                + a31 * (bx * a23 - by * a13));
        let z = det
            * (a11 * (a22 * bz - a32 * by)
                + a21 * (a32 * bx - a12 * bz)
                + a31 * (a12 * by - a22 * bx));
        Vec3::new(x, y, z)
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Transform {
    pub position: Vec2,
    pub r: Mat22,
}

impl Default for Transform {
    fn default() -> Self {
        Self::identity()
    }
}

impl Transform {
    #[inline]
    pub const fn identity() -> Self {
        Self {
            position: Vec2::ZERO,
            r: Mat22::identity(),
        }
    }

    #[inline]
    pub const fn new(position: Vec2, r: Mat22) -> Self {
        Self { position, r }
    }

    #[inline]
    pub fn set_identity(&mut self) {
        self.position.set_zero();
        self.r.set_identity();
    }

    #[inline]
    pub fn set(&mut self, other: &Transform) {
        self.position = other.position;
        self.r = other.r;
    }

    #[inline]
    pub fn get_angle(&self) -> f64 {
        safe_atan2(self.r.col1.y, self.r.col1.x)
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Sweep {
    pub local_center: Vec2,
    pub c0: Vec2,
    pub c: Vec2,
    pub a0: f64,
    pub a: f64,
    pub t0: f64,
}

impl Sweep {
    #[inline]
    pub fn get_transform(&self, xf: &mut Transform, alpha: f64) {
        xf.position.x = (1.0 - alpha) * self.c0.x + alpha * self.c.x;
        xf.position.y = (1.0 - alpha) * self.c0.y + alpha * self.c.y;
        let angle = (1.0 - alpha) * self.a0 + alpha * self.a;
        xf.r.set_angle(angle);
        xf.position.x -= xf.r.col1.x * self.local_center.x + xf.r.col2.x * self.local_center.y;
        xf.position.y -= xf.r.col1.y * self.local_center.x + xf.r.col2.y * self.local_center.y;
    }

    #[inline]
    pub fn advance(&mut self, t: f64) {
        if self.t0 < t && 1.0 - self.t0 > f64::MIN_POSITIVE {
            let alpha = (t - self.t0) / (1.0 - self.t0);
            self.c0.x = (1.0 - alpha) * self.c0.x + alpha * self.c.x;
            self.c0.y = (1.0 - alpha) * self.c0.y + alpha * self.c.y;
            self.a0 = (1.0 - alpha) * self.a0 + alpha * self.a;
            self.t0 = t;
        }
    }
}

/// Matches Box2DWeb 2.1alpha `b2Math.Clamp` (`box2d.ts:4085`): never panics when `low > high`
/// (e.g., negative `max_motor_force` or negative friction) or `NaN`.
#[inline]
pub fn b2_clamp(a: f64, low: f64, high: f64) -> f64 {
    if a < low {
        low
    } else if a > high {
        high
    } else {
        a
    }
}
