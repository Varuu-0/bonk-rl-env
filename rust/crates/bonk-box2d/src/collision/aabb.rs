//! Axis-aligned bounding box (`b2AABB`) and ray cast types.

use crate::math::Vec2;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct RayCastInput {
    pub p1: Vec2,
    pub p2: Vec2,
    pub max_fraction: f64,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct RayCastOutput {
    pub normal: Vec2,
    pub fraction: f64,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct AABB {
    pub lower_bound: Vec2,
    pub upper_bound: Vec2,
}

impl AABB {
    #[inline]
    pub const fn new(lower_bound: Vec2, upper_bound: Vec2) -> Self {
        Self {
            lower_bound,
            upper_bound,
        }
    }

    #[inline]
    pub fn is_valid(&self) -> bool {
        let dx = self.upper_bound.x - self.lower_bound.x;
        let dy = self.upper_bound.y - self.lower_bound.y;
        dx >= 0.0 && dy >= 0.0 && self.lower_bound.is_valid() && self.upper_bound.is_valid()
    }

    #[inline]
    pub fn get_center(&self) -> Vec2 {
        Vec2::new(
            0.5 * (self.lower_bound.x + self.upper_bound.x),
            0.5 * (self.lower_bound.y + self.upper_bound.y),
        )
    }

    #[inline]
    pub fn get_extents(&self) -> Vec2 {
        Vec2::new(
            0.5 * (self.upper_bound.x - self.lower_bound.x),
            0.5 * (self.upper_bound.y - self.lower_bound.y),
        )
    }

    #[inline]
    pub fn contains(&self, aabb: &AABB) -> bool {
        self.lower_bound.x <= aabb.lower_bound.x
            && self.lower_bound.y <= aabb.lower_bound.y
            && aabb.upper_bound.x <= self.upper_bound.x
            && aabb.upper_bound.y <= self.upper_bound.y
    }

    #[inline]
    pub fn combine(&mut self, aabb1: &AABB, aabb2: &AABB) {
        self.lower_bound.x = aabb1.lower_bound.x.min(aabb2.lower_bound.x);
        self.lower_bound.y = aabb1.lower_bound.y.min(aabb2.lower_bound.y);
        self.upper_bound.x = aabb1.upper_bound.x.max(aabb2.upper_bound.x);
        self.upper_bound.y = aabb1.upper_bound.y.max(aabb2.upper_bound.y);
    }

    #[inline]
    pub fn test_overlap(&self, other: &AABB) -> bool {
        let d1x = other.lower_bound.x - self.upper_bound.x;
        let d1y = other.lower_bound.y - self.upper_bound.y;
        if d1x > 0.0 || d1y > 0.0 {
            return false;
        }
        let d2x = self.lower_bound.x - other.upper_bound.x;
        let d2y = self.lower_bound.y - other.upper_bound.y;
        if d2x > 0.0 || d2y > 0.0 {
            return false;
        }
        true
    }

    pub fn ray_cast(&self, output: &mut RayCastOutput, input: &RayCastInput) -> bool {
        let mut tmin = -f64::MAX;
        let mut tmax = f64::MAX;
        let px = input.p1.x;
        let py = input.p1.y;
        let dx = input.p2.x - input.p1.x;
        let dy = input.p2.y - input.p1.y;
        let mut normal = Vec2::ZERO;

        // X slab
        if dx.abs() < f64::MIN_POSITIVE {
            if px < self.lower_bound.x || self.upper_bound.x < px {
                return false;
            }
        } else {
            let inv_d = 1.0 / dx;
            let mut t1 = (self.lower_bound.x - px) * inv_d;
            let mut t2 = (self.upper_bound.x - px) * inv_d;
            let mut s = -1.0;
            if t1 > t2 {
                std::mem::swap(&mut t1, &mut t2);
                s = 1.0;
            }
            if t1 > tmin {
                normal.set(s, 0.0);
                tmin = t1;
            }
            tmax = tmax.min(t2);
            if tmin > tmax {
                return false;
            }
        }

        // Y slab
        if dy.abs() < f64::MIN_POSITIVE {
            if py < self.lower_bound.y || self.upper_bound.y < py {
                return false;
            }
        } else {
            let inv_d = 1.0 / dy;
            let mut t1 = (self.lower_bound.y - py) * inv_d;
            let mut t2 = (self.upper_bound.y - py) * inv_d;
            let mut s = -1.0;
            if t1 > t2 {
                std::mem::swap(&mut t1, &mut t2);
                s = 1.0;
            }
            if t1 > tmin {
                normal.set(0.0, s);
                tmin = t1;
            }
            tmax = tmax.min(t2);
            if tmin > tmax {
                return false;
            }
        }

        if tmin < 0.0 || input.max_fraction < tmin {
            return false;
        }
        output.fraction = tmin;
        output.normal = normal;
        true
    }
}
