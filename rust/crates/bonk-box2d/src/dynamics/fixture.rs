//! `b2FilterData`, `b2FixtureDef`, and arena-indexed `b2Fixture`.

use crate::collision::{RayCastInput, RayCastOutput, Shape, AABB};
use crate::math::{Transform, Vec2};
use crate::settings::NULL_IDX;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct FilterData {
    pub category_bits: u16,
    pub mask_bits: u16,
    pub group_index: i16,
}

impl Default for FilterData {
    fn default() -> Self {
        Self {
            category_bits: 0x0001,
            mask_bits: 0xffff,
            group_index: 0,
        }
    }
}

impl FilterData {
    #[inline]
    pub fn should_collide(&self, other: &FilterData) -> bool {
        if self.group_index == other.group_index && self.group_index != 0 {
            return self.group_index > 0;
        }
        (self.mask_bits & other.category_bits) != 0 && (self.category_bits & other.mask_bits) != 0
    }
}

#[derive(Clone, Debug)]
pub struct FixtureDef {
    pub shape: Shape,
    pub friction: f64,
    pub restitution: f64,
    pub density: f64,
    pub is_sensor: bool,
    pub filter: FilterData,
    pub user_data: u64,
}

impl Default for FixtureDef {
    fn default() -> Self {
        Self {
            shape: Shape::Circle(crate::collision::CircleShape::new(0.0)),
            friction: 0.2,
            restitution: 0.0,
            density: 0.0,
            is_sensor: false,
            filter: FilterData::default(),
            user_data: 0,
        }
    }
}

#[derive(Clone, Debug)]
pub struct Fixture {
    pub density: f64,
    pub next: u32,
    pub body: u32,
    pub shape_id: u32,
    pub friction: f64,
    pub restitution: f64,
    pub aabb: AABB,
    pub proxy_id: u32,
    pub filter: FilterData,
    pub is_sensor: bool,
    pub user_data: u64,
}

impl Fixture {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        body: u32,
        shape_id: u32,
        density: f64,
        friction: f64,
        restitution: f64,
        is_sensor: bool,
        filter: FilterData,
        user_data: u64,
        next: u32,
    ) -> Self {
        Self {
            density,
            next,
            body,
            shape_id,
            friction,
            restitution,
            aabb: AABB::default(),
            proxy_id: NULL_IDX,
            filter,
            is_sensor,
            user_data,
        }
    }

    #[inline]
    pub fn test_point(&self, shape: &Shape, xf: &Transform, p: Vec2) -> bool {
        shape.test_point(xf, p)
    }

    #[inline]
    pub fn ray_cast(
        &self,
        shape: &Shape,
        output: &mut RayCastOutput,
        input: &RayCastInput,
        xf: &Transform,
    ) -> bool {
        shape.ray_cast(output, input, xf)
    }

    #[inline]
    pub fn synchronize_aabb(&mut self, shape: &Shape, xf1: &Transform, xf2: &Transform) -> Vec2 {
        if xf1.position.x == xf2.position.x
            && xf1.position.y == xf2.position.y
            && xf1.r.col1.x == xf2.r.col1.x
            && xf1.r.col1.y == xf2.r.col1.y
            && xf1.r.col2.x == xf2.r.col2.x
            && xf1.r.col2.y == xf2.r.col2.y
        {
            shape.compute_aabb(&mut self.aabb, xf1);
            return Vec2::ZERO;
        }
        let mut aabb1 = AABB::default();
        let mut aabb2 = AABB::default();
        shape.compute_aabb(&mut aabb1, xf1);
        shape.compute_aabb(&mut aabb2, xf2);
        self.aabb.combine(&aabb1, &aabb2);
        Vec2::new(
            xf2.position.x - xf1.position.x,
            xf2.position.y - xf1.position.y,
        )
    }
}
