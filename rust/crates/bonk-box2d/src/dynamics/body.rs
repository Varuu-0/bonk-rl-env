//! `b2Body`, `b2BodyDef`, and arena-indexed intrusive lists.

use crate::collision::MassData;
use crate::math::{cross_vv, dot_vv, mul_mv, mul_x, mul_xt, Sweep, Transform, Vec2};
use crate::settings::NULL_IDX;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BodyType {
    Static = 0,
    Kinematic = 1,
    Dynamic = 2,
}

impl Default for BodyType {
    fn default() -> Self {
        Self::Static
    }
}

#[derive(Clone, Copy, Debug)]
pub struct BodyDef {
    pub body_type: BodyType,
    pub position: Vec2,
    pub angle: f64,
    pub linear_velocity: Vec2,
    pub angular_velocity: f64,
    pub linear_damping: f64,
    pub angular_damping: f64,
    pub allow_sleep: bool,
    pub awake: bool,
    pub fixed_rotation: bool,
    pub bullet: bool,
    pub active: bool,
    pub inertia_scale: f64,
    pub user_data: u64,
}

impl Default for BodyDef {
    fn default() -> Self {
        Self {
            body_type: BodyType::Static,
            position: Vec2::ZERO,
            angle: 0.0,
            linear_velocity: Vec2::ZERO,
            angular_velocity: 0.0,
            linear_damping: 0.0,
            angular_damping: 0.0,
            allow_sleep: true,
            awake: true,
            fixed_rotation: false,
            bullet: false,
            active: true,
            inertia_scale: 1.0,
            user_data: 0,
        }
    }
}

pub const FLAG_ISLAND: u16 = 0x0001;
pub const FLAG_AWAKE: u16 = 0x0002;
pub const FLAG_AUTO_SLEEP: u16 = 0x0004;
pub const FLAG_BULLET: u16 = 0x0008;
pub const FLAG_FIXED_ROTATION: u16 = 0x0010;
pub const FLAG_ACTIVE: u16 = 0x0020;
pub const FLAG_TOI: u16 = 0x0040;

#[derive(Clone, Debug)]
pub struct Body {
    pub body_type: BodyType,
    pub flags: u16,
    pub island_index: usize,
    pub xf: Transform,
    pub sweep: Sweep,
    pub linear_velocity: Vec2,
    pub angular_velocity: f64,
    pub force: Vec2,
    pub torque: f64,
    pub linear_damping: f64,
    pub angular_damping: f64,
    pub mass: f64,
    pub inv_mass: f64,
    pub i: f64,
    pub inv_i: f64,
    pub sleep_time: f64,
    pub inertia_scale: f64,
    pub user_data: u64,
    pub fixture_list: u32,
    pub fixture_count: usize,
    pub contact_list: u32,
    pub joint_list: u32,
    pub prev: u32,
    pub next: u32,
}

impl Body {
    pub fn new(def: &BodyDef) -> Self {
        let mut flags = 0u16;
        if def.bullet {
            flags |= FLAG_BULLET;
        }
        if def.fixed_rotation {
            flags |= FLAG_FIXED_ROTATION;
        }
        if def.allow_sleep {
            flags |= FLAG_AUTO_SLEEP;
        }
        if def.awake {
            flags |= FLAG_AWAKE;
        }
        if def.active {
            flags |= FLAG_ACTIVE;
        }

        let mut xf = Transform::default();
        xf.position = def.position;
        xf.r.set_angle(def.angle);

        let sweep = Sweep {
            local_center: Vec2::ZERO,
            c0: xf.position,
            c: xf.position,
            a0: def.angle,
            a: def.angle,
            t0: 0.0,
        };

        let (mass, inv_mass) = if def.body_type == BodyType::Dynamic {
            (1.0, 1.0)
        } else {
            (0.0, 0.0)
        };

        Self {
            body_type: def.body_type,
            flags,
            island_index: 0,
            xf,
            sweep,
            linear_velocity: def.linear_velocity,
            angular_velocity: def.angular_velocity,
            force: Vec2::ZERO,
            torque: 0.0,
            linear_damping: def.linear_damping,
            angular_damping: def.angular_damping,
            mass,
            inv_mass,
            i: 0.0,
            inv_i: 0.0,
            sleep_time: 0.0,
            inertia_scale: def.inertia_scale,
            user_data: def.user_data,
            fixture_list: NULL_IDX,
            fixture_count: 0,
            contact_list: NULL_IDX,
            joint_list: NULL_IDX,
            prev: NULL_IDX,
            next: NULL_IDX,
        }
    }

    #[inline]
    pub fn is_awake(&self) -> bool {
        (self.flags & FLAG_AWAKE) == FLAG_AWAKE
    }

    #[inline]
    pub fn is_active(&self) -> bool {
        (self.flags & FLAG_ACTIVE) == FLAG_ACTIVE
    }

    #[inline]
    pub fn is_bullet(&self) -> bool {
        (self.flags & FLAG_BULLET) == FLAG_BULLET
    }

    #[inline]
    pub fn is_fixed_rotation(&self) -> bool {
        (self.flags & FLAG_FIXED_ROTATION) == FLAG_FIXED_ROTATION
    }

    #[inline]
    pub fn is_sleeping_allowed(&self) -> bool {
        (self.flags & FLAG_AUTO_SLEEP) == FLAG_AUTO_SLEEP
    }

    #[inline]
    pub fn set_awake(&mut self, flag: bool) {
        if flag {
            if (self.flags & FLAG_AWAKE) == 0 {
                self.flags |= FLAG_AWAKE;
                self.sleep_time = 0.0;
            }
        } else {
            self.flags &= !FLAG_AWAKE;
            self.sleep_time = 0.0;
            self.linear_velocity.set_zero();
            self.angular_velocity = 0.0;
            self.force.set_zero();
            self.torque = 0.0;
        }
    }

    #[inline]
    pub fn get_position(&self) -> Vec2 {
        self.xf.position
    }

    #[inline]
    pub fn get_angle(&self) -> f64 {
        self.sweep.a
    }

    #[inline]
    pub fn get_world_center(&self) -> Vec2 {
        self.sweep.c
    }

    #[inline]
    pub fn get_local_center(&self) -> Vec2 {
        self.sweep.local_center
    }

    #[inline]
    pub fn get_world_point(&self, local_point: Vec2) -> Vec2 {
        mul_x(&self.xf, local_point)
    }

    #[inline]
    pub fn get_world_vector(&self, local_vector: Vec2) -> Vec2 {
        mul_mv(&self.xf.r, local_vector)
    }

    #[inline]
    pub fn get_local_point(&self, world_point: Vec2) -> Vec2 {
        mul_xt(&self.xf, world_point)
    }

    #[inline]
    pub fn get_linear_velocity_from_world_point(&self, world_point: Vec2) -> Vec2 {
        Vec2::new(
            self.linear_velocity.x - self.angular_velocity * (world_point.y - self.sweep.c.y),
            self.linear_velocity.y + self.angular_velocity * (world_point.x - self.sweep.c.x),
        )
    }

    #[inline]
    pub fn apply_force(&mut self, force: Vec2, point: Vec2) {
        if self.body_type != BodyType::Dynamic {
            return;
        }
        if !self.is_awake() {
            self.set_awake(true);
        }
        self.force.x += force.x;
        self.force.y += force.y;
        self.torque += (point.x - self.sweep.c.x) * force.y - (point.y - self.sweep.c.y) * force.x;
    }

    #[inline]
    pub fn apply_torque(&mut self, torque: f64) {
        if self.body_type != BodyType::Dynamic {
            return;
        }
        if !self.is_awake() {
            self.set_awake(true);
        }
        self.torque += torque;
    }

    #[inline]
    pub fn apply_impulse(&mut self, impulse: Vec2, point: Vec2) {
        if self.body_type != BodyType::Dynamic {
            return;
        }
        if !self.is_awake() {
            self.set_awake(true);
        }
        self.linear_velocity.x += self.inv_mass * impulse.x;
        self.linear_velocity.y += self.inv_mass * impulse.y;
        self.angular_velocity += self.inv_i
            * cross_vv(
                Vec2::new(point.x - self.sweep.c.x, point.y - self.sweep.c.y),
                impulse,
            );
    }

    #[inline]
    pub fn synchronize_transform(&mut self) {
        self.xf.r.set_angle(self.sweep.a);
        self.xf.position.x = self.sweep.c.x
            - (self.xf.r.col1.x * self.sweep.local_center.x
                + self.xf.r.col2.x * self.sweep.local_center.y);
        self.xf.position.y = self.sweep.c.y
            - (self.xf.r.col1.y * self.sweep.local_center.x
                + self.xf.r.col2.y * self.sweep.local_center.y);
    }

    #[inline]
    pub fn advance(&mut self, t: f64) {
        self.sweep.advance(t);
        self.sweep.c = self.sweep.c0;
        self.sweep.a = self.sweep.a0;
        self.synchronize_transform();
    }

    #[inline]
    pub fn set_mass_data_computed(&mut self, mass_sum: f64, center_sum: Vec2, inertia_sum: f64) {
        self.mass = 0.0;
        self.inv_mass = 0.0;
        self.i = 0.0;
        self.inv_i = 0.0;
        self.sweep.local_center.set_zero();

        if self.body_type == BodyType::Static || self.body_type == BodyType::Kinematic {
            self.sweep.c0 = self.xf.position;
            self.sweep.c = self.xf.position;
            return;
        }

        let mut local_center = center_sum;
        let mut mass = mass_sum;
        if mass > 0.0 {
            self.inv_mass = 1.0 / mass;
            local_center = Vec2::new(center_sum.x * self.inv_mass, center_sum.y * self.inv_mass);
        } else {
            mass = 1.0;
            self.inv_mass = 1.0;
        }
        self.mass = mass;

        let mut inertia = inertia_sum;
        if inertia > 0.0 && (self.flags & FLAG_FIXED_ROTATION) == 0 {
            inertia -= mass * dot_vv(local_center, local_center);
            if inertia > 0.0 {
                self.i = inertia * self.inertia_scale;
                self.inv_i = 1.0 / self.i;
            }
        }

        let old_center = self.sweep.c;
        self.sweep.local_center = local_center;
        self.sweep.c0 = mul_x(&self.xf, local_center);
        self.sweep.c = self.sweep.c0;

        self.linear_velocity.x += -self.angular_velocity * (self.sweep.c.y - old_center.y);
        self.linear_velocity.y += self.angular_velocity * (self.sweep.c.x - old_center.x);
    }

    #[inline]
    pub fn should_collide(&self, other: &Body) -> bool {
        if self.body_type != BodyType::Dynamic && other.body_type != BodyType::Dynamic {
            return false;
        }
        true
    }

    #[inline]
    pub fn accumulate_fixture_mass(mass_data: &MassData, mass_sum: &mut f64, center_sum: &mut Vec2, inertia_sum: &mut f64) {
        if mass_data.mass == 0.0 {
            return;
        }
        *mass_sum += mass_data.mass;
        center_sum.x += mass_data.mass * mass_data.center.x;
        center_sum.y += mass_data.mass * mass_data.center.y;
        *inertia_sum += mass_data.i;
    }
}
