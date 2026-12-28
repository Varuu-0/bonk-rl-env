//! All 4 joint types used by Bonk.io: Distance (`d`/`lsj`), Revolute (`rv`),
//! Prismatic (`p`/`lpj`), and Gear (`g`).

use crate::dynamics::body::Body;
use crate::math::{cross_vv, dot_vv, mul_mv, Mat22, Mat33, Vec2, Vec3};
use crate::settings::{ANGULAR_SLOP, LINEAR_SLOP, MAX_ANGULAR_CORRECTION, MAX_LINEAR_CORRECTION, NULL_IDX};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LimitState {
    Inactive = 0,
    AtLower = 1,
    AtUpper = 2,
    Equal = 3,
}

#[derive(Clone, Debug)]
pub struct DistanceJointDef {
    pub body_a: u32,
    pub body_b: u32,
    pub collide_connected: bool,
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub length: f64,
    pub frequency_hz: f64,
    pub damping_ratio: f64,
    pub user_data: u64,
}

impl Default for DistanceJointDef {
    fn default() -> Self {
        Self {
            body_a: NULL_IDX,
            body_b: NULL_IDX,
            collide_connected: false,
            local_anchor_a: Vec2::ZERO,
            local_anchor_b: Vec2::ZERO,
            length: 1.0,
            frequency_hz: 0.0,
            damping_ratio: 0.0,
            user_data: 0,
        }
    }
}

#[derive(Clone, Debug)]
pub struct RevoluteJointDef {
    pub body_a: u32,
    pub body_b: u32,
    pub collide_connected: bool,
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub reference_angle: f64,
    pub enable_limit: bool,
    pub lower_angle: f64,
    pub upper_angle: f64,
    pub enable_motor: bool,
    pub motor_speed: f64,
    pub max_motor_torque: f64,
    pub user_data: u64,
}

impl Default for RevoluteJointDef {
    fn default() -> Self {
        Self {
            body_a: NULL_IDX,
            body_b: NULL_IDX,
            collide_connected: false,
            local_anchor_a: Vec2::ZERO,
            local_anchor_b: Vec2::ZERO,
            reference_angle: 0.0,
            enable_limit: false,
            lower_angle: 0.0,
            upper_angle: 0.0,
            enable_motor: false,
            motor_speed: 0.0,
            max_motor_torque: 0.0,
            user_data: 0,
        }
    }
}

#[derive(Clone, Debug)]
pub struct PrismaticJointDef {
    pub body_a: u32,
    pub body_b: u32,
    pub collide_connected: bool,
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub local_axis_a: Vec2,
    pub reference_angle: f64,
    pub enable_limit: bool,
    pub lower_translation: f64,
    pub upper_translation: f64,
    pub enable_motor: bool,
    pub motor_speed: f64,
    pub max_motor_force: f64,
    pub user_data: u64,
}

impl Default for PrismaticJointDef {
    fn default() -> Self {
        Self {
            body_a: NULL_IDX,
            body_b: NULL_IDX,
            collide_connected: false,
            local_anchor_a: Vec2::ZERO,
            local_anchor_b: Vec2::ZERO,
            local_axis_a: Vec2::new(1.0, 0.0),
            reference_angle: 0.0,
            enable_limit: false,
            lower_translation: 0.0,
            upper_translation: 0.0,
            enable_motor: false,
            motor_speed: 0.0,
            max_motor_force: 0.0,
            user_data: 0,
        }
    }
}

#[derive(Clone, Debug)]
pub struct GearJointDef {
    pub body_a: u32,
    pub body_b: u32,
    pub collide_connected: bool,
    pub joint1: u32,
    pub joint2: u32,
    pub ratio: f64,
    pub user_data: u64,
}

#[derive(Clone, Debug)]
pub enum JointDef {
    Distance(DistanceJointDef),
    Revolute(RevoluteJointDef),
    Prismatic(PrismaticJointDef),
    Gear(GearJointDef),
}

#[derive(Clone, Debug)]
pub struct DistanceJointState {
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub length: f64,
    pub frequency_hz: f64,
    pub damping_ratio: f64,
    pub impulse: f64,
    pub gamma: f64,
    pub bias: f64,
    pub u: Vec2,
    pub mass: f64,
}

#[derive(Clone, Debug)]
pub struct RevoluteJointState {
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub reference_angle: f64,
    pub enable_limit: bool,
    pub lower_angle: f64,
    pub upper_angle: f64,
    pub enable_motor: bool,
    pub motor_speed: f64,
    pub max_motor_torque: f64,
    pub impulse: Vec3,
    pub motor_impulse: f64,
    pub mass: Mat33,
    pub motor_mass: f64,
    pub limit_state: LimitState,
}

#[derive(Clone, Debug)]
pub struct PrismaticJointState {
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub local_x_axis_a: Vec2,
    pub local_y_axis_a: Vec2,
    pub ref_angle: f64,
    pub enable_limit: bool,
    pub lower_translation: f64,
    pub upper_translation: f64,
    pub enable_motor: bool,
    pub motor_speed: f64,
    pub max_motor_force: f64,
    pub axis: Vec2,
    pub perp: Vec2,
    pub s1: f64,
    pub s2: f64,
    pub a1: f64,
    pub a2: f64,
    pub k: Mat33,
    pub impulse: Vec3,
    pub motor_mass: f64,
    pub motor_impulse: f64,
    pub limit_state: LimitState,
}

#[derive(Clone, Debug)]
pub struct GearJointState {
    pub joint1: u32,
    pub joint2: u32,
    pub ground_a: u32,
    pub ground_b: u32,
    pub ground_anchor_a: Vec2,
    pub ground_anchor_b: Vec2,
    pub local_anchor_a: Vec2,
    pub local_anchor_b: Vec2,
    pub j_a_linear: Vec2,
    pub j_a_angular: f64,
    pub j_b_linear: Vec2,
    pub j_b_angular: f64,
    pub j_ga_linear: Vec2,
    pub j_ga_angular: f64,
    pub j_gb_linear: Vec2,
    pub j_gb_angular: f64,
    pub ratio: f64,
    pub constant: f64,
    pub mass: f64,
    pub impulse: f64,
    pub joint1_is_revolute: bool,
    pub joint2_is_revolute: bool,
}

#[derive(Clone, Debug)]
pub enum JointKind {
    Distance(DistanceJointState),
    Revolute(RevoluteJointState),
    Prismatic(PrismaticJointState),
    Gear(GearJointState),
}

#[derive(Clone, Debug)]
pub struct Joint {
    pub body_a: u32,
    pub body_b: u32,
    pub collide_connected: bool,
    pub island_flag: bool,
    pub user_data: u64,
    pub prev: u32,
    pub next: u32,
    pub kind: JointKind,
}

impl Joint {
    pub fn get_reaction_force(&self, inv_dt: f64) -> Vec2 {
        match &self.kind {
            JointKind::Distance(d) => Vec2::new(
                inv_dt * d.impulse * d.u.x,
                inv_dt * d.impulse * d.u.y,
            ),
            JointKind::Revolute(r) => Vec2::new(inv_dt * r.impulse.x, inv_dt * r.impulse.y),
            JointKind::Prismatic(p) => Vec2::new(
                inv_dt * (p.impulse.x * p.perp.x + (p.motor_impulse + p.impulse.z) * p.axis.x),
                inv_dt * (p.impulse.x * p.perp.y + (p.motor_impulse + p.impulse.z) * p.axis.y),
            ),
            JointKind::Gear(g) => Vec2::new(
                inv_dt * g.impulse * g.j_b_linear.x,
                inv_dt * g.impulse * g.j_b_linear.y,
            ),
        }
    }

    pub fn get_reaction_torque(&self, inv_dt: f64) -> f64 {
        match &self.kind {
            JointKind::Distance(_) => 0.0,
            JointKind::Revolute(r) => inv_dt * r.impulse.z,
            JointKind::Prismatic(p) => inv_dt * p.impulse.y,
            JointKind::Gear(g) => inv_dt * g.impulse * g.j_b_angular,
        }
    }

    pub fn get_joint_angle(&self, bodies: &[Body]) -> f64 {
        let ba = &bodies[self.body_a as usize];
        let bb = &bodies[self.body_b as usize];
        match &self.kind {
            JointKind::Revolute(r) => bb.sweep.a - ba.sweep.a - r.reference_angle,
            _ => 0.0,
        }
    }

    pub fn get_joint_translation(&self, bodies: &[Body]) -> f64 {
        let ba = &bodies[self.body_a as usize];
        let bb = &bodies[self.body_b as usize];
        match &self.kind {
            JointKind::Prismatic(p) => {
                let p1 = ba.get_world_point(p.local_anchor_a);
                let p2 = bb.get_world_point(p.local_anchor_b);
                let d = Vec2::new(p2.x - p1.x, p2.y - p1.y);
                let axis = ba.get_world_vector(p.local_x_axis_a);
                dot_vv(d, axis)
            }
            _ => 0.0,
        }
    }

    pub fn init_velocity_constraints(&mut self, bodies: &mut [Body], dt: f64, dt_ratio: f64) {
        let ba_idx = self.body_a as usize;
        let bb_idx = self.body_b as usize;
        match &mut self.kind {
            JointKind::Distance(j) => {
                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let ux = bodies[bb_idx].sweep.c.x + r_b.x - bodies[ba_idx].sweep.c.x - r_a.x;
                let uy = bodies[bb_idx].sweep.c.y + r_b.y - bodies[ba_idx].sweep.c.y - r_a.y;
                let length = (ux * ux + uy * uy).sqrt();
                if length > LINEAR_SLOP {
                    let inv_length = 1.0 / length;
                    j.u.set(ux * inv_length, uy * inv_length);
                } else {
                    j.u.set_zero();
                }

                let cr_au = cross_vv(r_a, j.u);
                let cr_bu = cross_vv(r_b, j.u);
                let mut inv_mass = bodies[ba_idx].inv_mass
                    + bodies[ba_idx].inv_i * cr_au * cr_au
                    + bodies[bb_idx].inv_mass
                    + bodies[bb_idx].inv_i * cr_bu * cr_bu;
                j.mass = if inv_mass != 0.0 { 1.0 / inv_mass } else { 0.0 };

                if j.frequency_hz > 0.0 {
                    let c = length - j.length;
                    let omega = 2.0 * std::f64::consts::PI * j.frequency_hz;
                    let d = 2.0 * j.mass * j.damping_ratio * omega;
                    let k = j.mass * omega * omega;
                    j.gamma = dt * (d + dt * k);
                    j.gamma = if j.gamma != 0.0 { 1.0 / j.gamma } else { 0.0 };
                    j.bias = c * dt * k * j.gamma;
                    inv_mass += j.gamma;
                    j.mass = if inv_mass != 0.0 { 1.0 / inv_mass } else { 0.0 };
                } else {
                    j.gamma = 0.0;
                    j.bias = 0.0;
                }

                j.impulse *= dt_ratio;
                let px = j.impulse * j.u.x;
                let py = j.impulse * j.u.y;
                bodies[ba_idx].linear_velocity.x -= bodies[ba_idx].inv_mass * px;
                bodies[ba_idx].linear_velocity.y -= bodies[ba_idx].inv_mass * py;
                bodies[ba_idx].angular_velocity -= bodies[ba_idx].inv_i * (r_a.x * py - r_a.y * px);
                bodies[bb_idx].linear_velocity.x += bodies[bb_idx].inv_mass * px;
                bodies[bb_idx].linear_velocity.y += bodies[bb_idx].inv_mass * py;
                bodies[bb_idx].angular_velocity += bodies[bb_idx].inv_i * (r_b.x * py - r_b.y * px);
            }
            JointKind::Revolute(j) => {
                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let m1 = bodies[ba_idx].inv_mass;
                let m2 = bodies[bb_idx].inv_mass;
                let i1 = bodies[ba_idx].inv_i;
                let i2 = bodies[bb_idx].inv_i;

                j.mass.col1.x = m1 + m2 + r_a.y * r_a.y * i1 + r_b.y * r_b.y * i2;
                j.mass.col2.x = -r_a.y * r_a.x * i1 - r_b.y * r_b.x * i2;
                j.mass.col3.x = -r_a.y * i1 - r_b.y * i2;
                j.mass.col1.y = j.mass.col2.x;
                j.mass.col2.y = m1 + m2 + r_a.x * r_a.x * i1 + r_b.x * r_b.x * i2;
                j.mass.col3.y = r_a.x * i1 + r_b.x * i2;
                j.mass.col1.z = j.mass.col3.x;
                j.mass.col2.z = j.mass.col3.y;
                j.mass.col3.z = i1 + i2;

                j.motor_mass = if i1 + i2 > 0.0 { 1.0 / (i1 + i2) } else { 0.0 };
                if !j.enable_motor {
                    j.motor_impulse = 0.0;
                }
                if j.enable_limit {
                    let joint_angle = bodies[bb_idx].sweep.a - bodies[ba_idx].sweep.a - j.reference_angle;
                    if (j.upper_angle - j.lower_angle).abs() < 2.0 * ANGULAR_SLOP {
                        j.limit_state = LimitState::Equal;
                    } else if joint_angle <= j.lower_angle {
                        if j.limit_state != LimitState::AtLower {
                            j.impulse.z = 0.0;
                        }
                        j.limit_state = LimitState::AtLower;
                    } else if joint_angle >= j.upper_angle {
                        if j.limit_state != LimitState::AtUpper {
                            j.impulse.z = 0.0;
                        }
                        j.limit_state = LimitState::AtUpper;
                    } else {
                        j.limit_state = LimitState::Inactive;
                        j.impulse.z = 0.0;
                    }
                } else {
                    j.limit_state = LimitState::Inactive;
                }

                j.impulse.x *= dt_ratio;
                j.impulse.y *= dt_ratio;
                j.impulse.z *= dt_ratio;
                j.motor_impulse *= dt_ratio;

                let px = j.impulse.x;
                let py = j.impulse.y;
                bodies[ba_idx].linear_velocity.x -= m1 * px;
                bodies[ba_idx].linear_velocity.y -= m1 * py;
                bodies[ba_idx].angular_velocity -= i1 * (r_a.x * py - r_a.y * px + j.motor_impulse + j.impulse.z);
                bodies[bb_idx].linear_velocity.x += m2 * px;
                bodies[bb_idx].linear_velocity.y += m2 * py;
                bodies[bb_idx].angular_velocity += i2 * (r_b.x * py - r_b.y * px + j.motor_impulse + j.impulse.z);
            }
            JointKind::Prismatic(j) => {
                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let d = Vec2::new(
                    bodies[bb_idx].sweep.c.x + r_b.x - bodies[ba_idx].sweep.c.x - r_a.x,
                    bodies[bb_idx].sweep.c.y + r_b.y - bodies[ba_idx].sweep.c.y - r_a.y,
                );
                let m1 = bodies[ba_idx].inv_mass;
                let m2 = bodies[bb_idx].inv_mass;
                let i1 = bodies[ba_idx].inv_i;
                let i2 = bodies[bb_idx].inv_i;

                j.axis = mul_mv(&bodies[ba_idx].xf.r, j.local_x_axis_a);
                j.a1 = cross_vv(Vec2::new(d.x + r_a.x, d.y + r_a.y), j.axis);
                j.a2 = cross_vv(r_b, j.axis);
                j.motor_mass = m1 + m2 + i1 * j.a1 * j.a1 + i2 * j.a2 * j.a2;
                if j.motor_mass > 0.0 {
                    j.motor_mass = 1.0 / j.motor_mass;
                }

                j.perp = mul_mv(&bodies[ba_idx].xf.r, j.local_y_axis_a);
                j.s1 = cross_vv(Vec2::new(d.x + r_a.x, d.y + r_a.y), j.perp);
                j.s2 = cross_vv(r_b, j.perp);

                let k11 = m1 + m2 + i1 * j.s1 * j.s1 + i2 * j.s2 * j.s2;
                let k12 = i1 * j.s1 + i2 * j.s2;
                let k13 = i1 * j.s1 * j.a1 + i2 * j.s2 * j.a2;
                let k22 = i1 + i2;
                let k23 = i1 * j.a1 + i2 * j.a2;
                let k33 = m1 + m2 + i1 * j.a1 * j.a1 + i2 * j.a2 * j.a2;

                j.k.col1.set(k11, k12, k13);
                j.k.col2.set(k12, k22, k23);
                j.k.col3.set(k13, k23, k33);

                if j.enable_limit {
                    let translation = dot_vv(j.axis, d);
                    if (j.upper_translation - j.lower_translation).abs() < 2.0 * LINEAR_SLOP {
                        j.limit_state = LimitState::Equal;
                    } else if translation <= j.lower_translation {
                        if j.limit_state != LimitState::AtLower {
                            j.impulse.z = 0.0;
                        }
                        j.limit_state = LimitState::AtLower;
                    } else if translation >= j.upper_translation {
                        if j.limit_state != LimitState::AtUpper {
                            j.impulse.z = 0.0;
                        }
                        j.limit_state = LimitState::AtUpper;
                    } else {
                        j.limit_state = LimitState::Inactive;
                        j.impulse.z = 0.0;
                    }
                } else {
                    j.limit_state = LimitState::Inactive;
                }
                if !j.enable_motor {
                    j.motor_impulse = 0.0;
                }

                j.impulse.x *= dt_ratio;
                j.impulse.y *= dt_ratio;
                j.impulse.z *= dt_ratio;
                j.motor_impulse *= dt_ratio;

                let px = j.impulse.x * j.perp.x + (j.motor_impulse + j.impulse.z) * j.axis.x;
                let py = j.impulse.x * j.perp.y + (j.motor_impulse + j.impulse.z) * j.axis.y;
                let la = j.impulse.x * j.s1 + j.impulse.y + (j.motor_impulse + j.impulse.z) * j.a1;
                let lb = j.impulse.x * j.s2 + j.impulse.y + (j.motor_impulse + j.impulse.z) * j.a2;

                bodies[ba_idx].linear_velocity.x -= m1 * px;
                bodies[ba_idx].linear_velocity.y -= m1 * py;
                bodies[ba_idx].angular_velocity -= i1 * la;
                bodies[bb_idx].linear_velocity.x += m2 * px;
                bodies[bb_idx].linear_velocity.y += m2 * py;
                bodies[bb_idx].angular_velocity += i2 * lb;
            }
            JointKind::Gear(j) => {
                let mut k = 0.0f64;
                if j.joint1_is_revolute {
                    j.j_ga_linear.set_zero();
                    j.j_a_linear.set_zero();
                    j.j_ga_angular = -1.0;
                    j.j_a_angular = 1.0;
                    k += bodies[j.ground_a as usize].inv_i + bodies[ba_idx].inv_i;
                } else {
                    let r_a = mul_mv(
                        &bodies[ba_idx].xf.r,
                        Vec2::new(
                            j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                            j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                        ),
                    );
                    let u_a = mul_mv(&bodies[j.ground_a as usize].xf.r, j.j_a_linear);
                    let cross = cross_vv(r_a, u_a);
                    j.j_ga_linear = u_a.neg();
                    j.j_ga_angular = -cross;
                    j.j_a_linear = u_a;
                    j.j_a_angular = cross;
                    k += bodies[j.ground_a as usize].inv_mass
                        + bodies[ba_idx].inv_mass
                        + bodies[j.ground_a as usize].inv_i * cross * cross
                        + bodies[ba_idx].inv_i * cross * cross;
                }
                if j.joint2_is_revolute {
                    j.j_gb_linear.set_zero();
                    j.j_b_linear.set_zero();
                    j.j_gb_angular = -j.ratio;
                    j.j_b_angular = j.ratio;
                    k += j.ratio * j.ratio * (bodies[j.ground_b as usize].inv_i + bodies[bb_idx].inv_i);
                } else {
                    let r_b = mul_mv(
                        &bodies[bb_idx].xf.r,
                        Vec2::new(
                            j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                            j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                        ),
                    );
                    let u_b = mul_mv(&bodies[j.ground_b as usize].xf.r, j.j_b_linear);
                    let cross = cross_vv(r_b, u_b);
                    j.j_gb_linear = Vec2::new(-j.ratio * u_b.x, -j.ratio * u_b.y);
                    j.j_gb_angular = -j.ratio * cross;
                    j.j_b_linear = Vec2::new(j.ratio * u_b.x, j.ratio * u_b.y);
                    j.j_b_angular = j.ratio * cross;
                    k += j.ratio
                        * j.ratio
                        * (bodies[j.ground_b as usize].inv_mass
                            + bodies[bb_idx].inv_mass
                            + bodies[j.ground_b as usize].inv_i * cross * cross
                            + bodies[bb_idx].inv_i * cross * cross);
                }
                j.mass = if k > 0.0 { 1.0 / k } else { 0.0 };
                j.impulse *= dt_ratio;
                bodies[ba_idx].linear_velocity.x += bodies[ba_idx].inv_mass * j.impulse * j.j_a_linear.x;
                bodies[ba_idx].linear_velocity.y += bodies[ba_idx].inv_mass * j.impulse * j.j_a_linear.y;
                bodies[ba_idx].angular_velocity += bodies[ba_idx].inv_i * j.impulse * j.j_a_angular;
                bodies[bb_idx].linear_velocity.x += bodies[bb_idx].inv_mass * j.impulse * j.j_b_linear.x;
                bodies[bb_idx].linear_velocity.y += bodies[bb_idx].inv_mass * j.impulse * j.j_b_linear.y;
                bodies[bb_idx].angular_velocity += bodies[bb_idx].inv_i * j.impulse * j.j_b_angular;
            }
        }
    }

    pub fn solve_velocity_constraints(&mut self, bodies: &mut [Body], dt: f64) {
        let ba_idx = self.body_a as usize;
        let bb_idx = self.body_b as usize;
        match &mut self.kind {
            JointKind::Distance(j) => {
                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let v_ax = bodies[ba_idx].linear_velocity.x - bodies[ba_idx].angular_velocity * r_a.y;
                let v_ay = bodies[ba_idx].linear_velocity.y + bodies[ba_idx].angular_velocity * r_a.x;
                let v_bx = bodies[bb_idx].linear_velocity.x - bodies[bb_idx].angular_velocity * r_b.y;
                let v_by = bodies[bb_idx].linear_velocity.y + bodies[bb_idx].angular_velocity * r_b.x;
                let cdot = j.u.x * (v_bx - v_ax) + j.u.y * (v_by - v_ay);
                let impulse = -j.mass * (cdot + j.bias + j.gamma * j.impulse);
                j.impulse += impulse;
                let px = impulse * j.u.x;
                let py = impulse * j.u.y;
                bodies[ba_idx].linear_velocity.x -= bodies[ba_idx].inv_mass * px;
                bodies[ba_idx].linear_velocity.y -= bodies[ba_idx].inv_mass * py;
                bodies[ba_idx].angular_velocity -= bodies[ba_idx].inv_i * (r_a.x * py - r_a.y * px);
                bodies[bb_idx].linear_velocity.x += bodies[bb_idx].inv_mass * px;
                bodies[bb_idx].linear_velocity.y += bodies[bb_idx].inv_mass * py;
                bodies[bb_idx].angular_velocity += bodies[bb_idx].inv_i * (r_b.x * py - r_b.y * px);
            }
            JointKind::Revolute(j) => {
                let m1 = bodies[ba_idx].inv_mass;
                let m2 = bodies[bb_idx].inv_mass;
                let i1 = bodies[ba_idx].inv_i;
                let i2 = bodies[bb_idx].inv_i;
                let mut v1 = bodies[ba_idx].linear_velocity;
                let mut w1 = bodies[ba_idx].angular_velocity;
                let mut v2 = bodies[bb_idx].linear_velocity;
                let mut w2 = bodies[bb_idx].angular_velocity;

                if j.enable_motor && j.limit_state != LimitState::Equal {
                    let cdot = w2 - w1 - j.motor_speed;
                    let mut impulse = j.motor_mass * (-cdot);
                    let old_impulse = j.motor_impulse;
                    let max_impulse = dt * j.max_motor_torque;
                    j.motor_impulse = (j.motor_impulse + impulse).clamp(-max_impulse, max_impulse);
                    impulse = j.motor_impulse - old_impulse;
                    w1 -= i1 * impulse;
                    w2 += i2 * impulse;
                }

                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );

                if j.enable_limit && j.limit_state != LimitState::Inactive {
                    let cdot1x = v2.x - w2 * r_b.y - v1.x + w1 * r_a.y;
                    let cdot1y = v2.y + w2 * r_b.x - v1.y - w1 * r_a.x;
                    let cdot2 = w2 - w1;
                    let mut impulse = j.mass.solve33(-cdot1x, -cdot1y, -cdot2);
                    if j.limit_state == LimitState::Equal {
                        j.impulse.x += impulse.x;
                        j.impulse.y += impulse.y;
                        j.impulse.z += impulse.z;
                    } else if j.limit_state == LimitState::AtLower {
                        let new_imp = j.impulse.z + impulse.z;
                        if new_imp < 0.0 {
                            let reduced = j.mass.solve22(-cdot1x, -cdot1y);
                            impulse.x = reduced.x;
                            impulse.y = reduced.y;
                            impulse.z = -j.impulse.z;
                            j.impulse.x += reduced.x;
                            j.impulse.y += reduced.y;
                            j.impulse.z = 0.0;
                        }
                        // Note: Box2DWeb 2.1alpha intentionally omits the `else` accumulation here.
                    } else if j.limit_state == LimitState::AtUpper {
                        let new_imp = j.impulse.z + impulse.z;
                        if new_imp > 0.0 {
                            let reduced = j.mass.solve22(-cdot1x, -cdot1y);
                            impulse.x = reduced.x;
                            impulse.y = reduced.y;
                            impulse.z = -j.impulse.z;
                            j.impulse.x += reduced.x;
                            j.impulse.y += reduced.y;
                            j.impulse.z = 0.0;
                        }
                        // Note: Box2DWeb 2.1alpha intentionally omits the `else` accumulation here.
                    }
                    v1.x -= m1 * impulse.x;
                    v1.y -= m1 * impulse.y;
                    w1 -= i1 * (r_a.x * impulse.y - r_a.y * impulse.x + impulse.z);
                    v2.x += m2 * impulse.x;
                    v2.y += m2 * impulse.y;
                    w2 += i2 * (r_b.x * impulse.y - r_b.y * impulse.x + impulse.z);
                } else {
                    let cdot_x = v2.x - w2 * r_b.y - v1.x + w1 * r_a.y;
                    let cdot_y = v2.y + w2 * r_b.x - v1.y - w1 * r_a.x;
                    let impulse = j.mass.solve22(-cdot_x, -cdot_y);
                    j.impulse.x += impulse.x;
                    j.impulse.y += impulse.y;
                    v1.x -= m1 * impulse.x;
                    v1.y -= m1 * impulse.y;
                    w1 -= i1 * (r_a.x * impulse.y - r_a.y * impulse.x);
                    v2.x += m2 * impulse.x;
                    v2.y += m2 * impulse.y;
                    w2 += i2 * (r_b.x * impulse.y - r_b.y * impulse.x);
                }

                bodies[ba_idx].linear_velocity = v1;
                bodies[ba_idx].angular_velocity = w1;
                bodies[bb_idx].linear_velocity = v2;
                bodies[bb_idx].angular_velocity = w2;
            }
            JointKind::Prismatic(j) => {
                let m1 = bodies[ba_idx].inv_mass;
                let m2 = bodies[bb_idx].inv_mass;
                let i1 = bodies[ba_idx].inv_i;
                let i2 = bodies[bb_idx].inv_i;
                let mut v1 = bodies[ba_idx].linear_velocity;
                let mut w1 = bodies[ba_idx].angular_velocity;
                let mut v2 = bodies[bb_idx].linear_velocity;
                let mut w2 = bodies[bb_idx].angular_velocity;

                if j.enable_motor && j.limit_state != LimitState::Equal {
                    let cdot = dot_vv(j.axis, Vec2::new(v2.x - v1.x, v2.y - v1.y)) + j.a2 * w2 - j.a1 * w1;
                    let mut impulse = j.motor_mass * (j.motor_speed - cdot);
                    let old_impulse = j.motor_impulse;
                    let max_impulse = dt * j.max_motor_force;
                    j.motor_impulse = (j.motor_impulse + impulse).clamp(-max_impulse, max_impulse);
                    impulse = j.motor_impulse - old_impulse;
                    let px = impulse * j.axis.x;
                    let py = impulse * j.axis.y;
                    v1.x -= m1 * px;
                    v1.y -= m1 * py;
                    w1 -= i1 * (impulse * j.a1);
                    v2.x += m2 * px;
                    v2.y += m2 * py;
                    w2 += i2 * (impulse * j.a2);
                }

                let cdot1x = dot_vv(j.perp, Vec2::new(v2.x - v1.x, v2.y - v1.y)) + j.s2 * w2 - j.s1 * w1;
                let cdot1y = w2 - w1;
                if j.enable_limit && j.limit_state != LimitState::Inactive {
                    let cdot2 = dot_vv(j.axis, Vec2::new(v2.x - v1.x, v2.y - v1.y)) + j.a2 * w2 - j.a1 * w1;
                    let df = j.k.solve33(-cdot1x, -cdot1y, -cdot2);
                    let f1 = j.impulse;
                    j.impulse.x += df.x;
                    j.impulse.y += df.y;
                    j.impulse.z += df.z;
                    if j.limit_state == LimitState::AtLower {
                        j.impulse.z = j.impulse.z.max(0.0);
                    } else if j.limit_state == LimitState::AtUpper {
                        j.impulse.z = j.impulse.z.min(0.0);
                    }
                    let rhs_x = -cdot1x - (j.impulse.z - f1.z) * j.k.col3.x;
                    let rhs_y = -cdot1y - (j.impulse.z - f1.z) * j.k.col3.y;
                    let f2r = j.k.solve22(rhs_x, rhs_y);
                    j.impulse.x = f1.x + f2r.x;
                    j.impulse.y = f1.y + f2r.y;
                    let dx = j.impulse.x - f1.x;
                    let dy = j.impulse.y - f1.y;
                    let dz = j.impulse.z - f1.z;
                    let px = dx * j.perp.x + dz * j.axis.x;
                    let py = dx * j.perp.y + dz * j.axis.y;
                    v1.x -= m1 * px;
                    v1.y -= m1 * py;
                    w1 -= i1 * (dx * j.s1 + dy + dz * j.a1);
                    v2.x += m2 * px;
                    v2.y += m2 * py;
                    w2 += i2 * (dx * j.s2 + dy + dz * j.a2);
                } else {
                    let df = j.k.solve22(-cdot1x, -cdot1y);
                    j.impulse.x += df.x;
                    j.impulse.y += df.y;
                    let px = df.x * j.perp.x;
                    let py = df.x * j.perp.y;
                    v1.x -= m1 * px;
                    v1.y -= m1 * py;
                    w1 -= i1 * (df.x * j.s1 + df.y);
                    v2.x += m2 * px;
                    v2.y += m2 * py;
                    w2 += i2 * (df.x * j.s2 + df.y);
                }

                bodies[ba_idx].linear_velocity = v1;
                bodies[ba_idx].angular_velocity = w1;
                bodies[bb_idx].linear_velocity = v2;
                bodies[bb_idx].angular_velocity = w2;
            }
            JointKind::Gear(j) => {
                let cdot = dot_vv(j.j_a_linear, bodies[ba_idx].linear_velocity)
                    + j.j_a_angular * bodies[ba_idx].angular_velocity
                    + dot_vv(j.j_b_linear, bodies[bb_idx].linear_velocity)
                    + j.j_b_angular * bodies[bb_idx].angular_velocity;
                let impulse = j.mass * (-cdot);
                j.impulse += impulse;
                bodies[ba_idx].linear_velocity.x += bodies[ba_idx].inv_mass * impulse * j.j_a_linear.x;
                bodies[ba_idx].linear_velocity.y += bodies[ba_idx].inv_mass * impulse * j.j_a_linear.y;
                bodies[ba_idx].angular_velocity += bodies[ba_idx].inv_i * impulse * j.j_a_angular;
                bodies[bb_idx].linear_velocity.x += bodies[bb_idx].inv_mass * impulse * j.j_b_linear.x;
                bodies[bb_idx].linear_velocity.y += bodies[bb_idx].inv_mass * impulse * j.j_b_linear.y;
                bodies[bb_idx].angular_velocity += bodies[bb_idx].inv_i * impulse * j.j_b_angular;
            }
        }
    }

    pub fn solve_position_constraints(&self, bodies: &mut [Body]) -> bool {
        let ba_idx = self.body_a as usize;
        let bb_idx = self.body_b as usize;
        match &self.kind {
            JointKind::Distance(j) => {
                if j.frequency_hz > 0.0 {
                    return true;
                }
                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let mut ux = bodies[bb_idx].sweep.c.x + r_b.x - bodies[ba_idx].sweep.c.x - r_a.x;
                let mut uy = bodies[bb_idx].sweep.c.y + r_b.y - bodies[ba_idx].sweep.c.y - r_a.y;
                let length = (ux * ux + uy * uy).sqrt();
                let mut c = length - j.length;
                c = c.clamp(-MAX_LINEAR_CORRECTION, MAX_LINEAR_CORRECTION);
                let impulse = -j.mass * c;
                if length > f64::MIN_POSITIVE {
                    ux /= length;
                    uy /= length;
                } else {
                    ux = 0.0;
                    uy = 0.0;
                }
                let px = impulse * ux;
                let py = impulse * uy;
                bodies[ba_idx].sweep.c.x -= bodies[ba_idx].inv_mass * px;
                bodies[ba_idx].sweep.c.y -= bodies[ba_idx].inv_mass * py;
                bodies[ba_idx].sweep.a -= bodies[ba_idx].inv_i * (r_a.x * py - r_a.y * px);
                bodies[bb_idx].sweep.c.x += bodies[bb_idx].inv_mass * px;
                bodies[bb_idx].sweep.c.y += bodies[bb_idx].inv_mass * py;
                bodies[bb_idx].sweep.a += bodies[bb_idx].inv_i * (r_b.x * py - r_b.y * px);
                bodies[ba_idx].synchronize_transform();
                bodies[bb_idx].synchronize_transform();
                c.abs() < LINEAR_SLOP
            }
            JointKind::Revolute(j) => {
                let mut angular_error = 0.0f64;
                if j.enable_limit && j.limit_state != LimitState::Inactive {
                    let angle = bodies[bb_idx].sweep.a - bodies[ba_idx].sweep.a - j.reference_angle;
                    let mut limit_impulse = 0.0;
                    if j.limit_state == LimitState::Equal {
                        let c = (angle - j.lower_angle).clamp(-MAX_ANGULAR_CORRECTION, MAX_ANGULAR_CORRECTION);
                        limit_impulse = -j.motor_mass * c;
                        angular_error = c.abs();
                    } else if j.limit_state == LimitState::AtLower {
                        let mut c = angle - j.lower_angle;
                        angular_error = -c;
                        c = (c + ANGULAR_SLOP).clamp(-MAX_ANGULAR_CORRECTION, 0.0);
                        limit_impulse = -j.motor_mass * c;
                    } else if j.limit_state == LimitState::AtUpper {
                        let mut c = angle - j.upper_angle;
                        angular_error = c;
                        c = (c - ANGULAR_SLOP).clamp(0.0, MAX_ANGULAR_CORRECTION);
                        limit_impulse = -j.motor_mass * c;
                    }
                    bodies[ba_idx].sweep.a -= bodies[ba_idx].inv_i * limit_impulse;
                    bodies[bb_idx].sweep.a += bodies[bb_idx].inv_i * limit_impulse;
                    bodies[ba_idx].synchronize_transform();
                    bodies[bb_idx].synchronize_transform();
                }

                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let mut cx = bodies[bb_idx].sweep.c.x + r_b.x - bodies[ba_idx].sweep.c.x - r_a.x;
                let mut cy = bodies[bb_idx].sweep.c.y + r_b.y - bodies[ba_idx].sweep.c.y - r_a.y;
                let c_len_sq = cx * cx + cy * cy;
                let position_error = c_len_sq.sqrt();
                let m1 = bodies[ba_idx].inv_mass;
                let m2 = bodies[bb_idx].inv_mass;
                let i1 = bodies[ba_idx].inv_i;
                let i2 = bodies[bb_idx].inv_i;
                let k_allowed_stretch = 10.0 * LINEAR_SLOP;
                if c_len_sq > k_allowed_stretch * k_allowed_stretch {
                    let k_lin = m1 + m2;
                    if k_lin > 0.0 {
                        let m = 1.0 / k_lin;
                        let ix = m * (-cx);
                        let iy = m * (-cy);
                        const K_BETA: f64 = 0.5;
                        bodies[ba_idx].sweep.c.x -= K_BETA * m1 * ix;
                        bodies[ba_idx].sweep.c.y -= K_BETA * m1 * iy;
                        bodies[bb_idx].sweep.c.x += K_BETA * m2 * ix;
                        bodies[bb_idx].sweep.c.y += K_BETA * m2 * iy;
                        cx = bodies[bb_idx].sweep.c.x + r_b.x - bodies[ba_idx].sweep.c.x - r_a.x;
                        cy = bodies[bb_idx].sweep.c.y + r_b.y - bodies[ba_idx].sweep.c.y - r_a.y;
                    }
                }
                let k = Mat22 {
                    col1: Vec2::new(m1 + m2 + i1 * r_a.y * r_a.y + i2 * r_b.y * r_b.y, -i1 * r_a.x * r_a.y - i2 * r_b.x * r_b.y),
                    col2: Vec2::new(-i1 * r_a.x * r_a.y - i2 * r_b.x * r_b.y, m1 + m2 + i1 * r_a.x * r_a.x + i2 * r_b.x * r_b.x),
                };
                let impulse = k.solve(-cx, -cy);
                bodies[ba_idx].sweep.c.x -= m1 * impulse.x;
                bodies[ba_idx].sweep.c.y -= m1 * impulse.y;
                bodies[ba_idx].sweep.a -= i1 * (r_a.x * impulse.y - r_a.y * impulse.x);
                bodies[bb_idx].sweep.c.x += m2 * impulse.x;
                bodies[bb_idx].sweep.c.y += m2 * impulse.y;
                bodies[bb_idx].sweep.a += i2 * (r_b.x * impulse.y - r_b.y * impulse.x);
                bodies[ba_idx].synchronize_transform();
                bodies[bb_idx].synchronize_transform();
                position_error <= LINEAR_SLOP && angular_error <= ANGULAR_SLOP
            }
            JointKind::Prismatic(j) => {
                let r_a = mul_mv(
                    &bodies[ba_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_a.x - bodies[ba_idx].sweep.local_center.x,
                        j.local_anchor_a.y - bodies[ba_idx].sweep.local_center.y,
                    ),
                );
                let r_b = mul_mv(
                    &bodies[bb_idx].xf.r,
                    Vec2::new(
                        j.local_anchor_b.x - bodies[bb_idx].sweep.local_center.x,
                        j.local_anchor_b.y - bodies[bb_idx].sweep.local_center.y,
                    ),
                );
                let d = Vec2::new(
                    bodies[bb_idx].sweep.c.x + r_b.x - bodies[ba_idx].sweep.c.x - r_a.x,
                    bodies[bb_idx].sweep.c.y + r_b.y - bodies[ba_idx].sweep.c.y - r_a.y,
                );
                let axis = mul_mv(&bodies[ba_idx].xf.r, j.local_x_axis_a);
                let perp = mul_mv(&bodies[ba_idx].xf.r, j.local_y_axis_a);
                let c1x = dot_vv(perp, d);
                let c1y = bodies[bb_idx].sweep.a - bodies[ba_idx].sweep.a - j.ref_angle;
                let mut linear_error = c1x.abs();
                let angular_error = c1y.abs();

                let mut active = false;
                let mut c2 = 0.0;
                if j.enable_limit {
                    let translation = dot_vv(axis, d);
                    if (j.upper_translation - j.lower_translation).abs() < 2.0 * LINEAR_SLOP {
                        c2 = translation.clamp(-MAX_LINEAR_CORRECTION, MAX_LINEAR_CORRECTION);
                        linear_error = translation.abs();
                        active = true;
                    } else if translation <= j.lower_translation {
                        c2 = (translation - j.lower_translation + LINEAR_SLOP).clamp(-MAX_LINEAR_CORRECTION, 0.0);
                        linear_error = j.lower_translation - translation;
                        active = true;
                    } else if translation >= j.upper_translation {
                        // Matches Box2DWeb `b2PrismaticJoint.SolvePositionConstraints` (`box2d.ts:9048,9673`).
                        c2 = (translation - j.upper_translation + LINEAR_SLOP).clamp(0.0, MAX_LINEAR_CORRECTION);
                        linear_error = translation - j.upper_translation;
                        active = true;
                    }
                }
                linear_error = linear_error.max(c1x.abs());

                let m1 = bodies[ba_idx].inv_mass;
                let m2 = bodies[bb_idx].inv_mass;
                let i1 = bodies[ba_idx].inv_i;
                let i2 = bodies[bb_idx].inv_i;
                let s1 = cross_vv(Vec2::new(d.x + r_a.x, d.y + r_a.y), perp);
                let s2 = cross_vv(r_b, perp);
                let a1 = cross_vv(Vec2::new(d.x + r_a.x, d.y + r_a.y), axis);
                let a2 = cross_vv(r_b, axis);

                let imp = if active {
                    let k = Mat33 {
                        col1: Vec3::new(m1 + m2 + i1 * s1 * s1 + i2 * s2 * s2, i1 * s1 + i2 * s2, i1 * s1 * a1 + i2 * s2 * a2),
                        col2: Vec3::new(i1 * s1 + i2 * s2, i1 + i2, i1 * a1 + i2 * a2),
                        col3: Vec3::new(i1 * s1 * a1 + i2 * s2 * a2, i1 * a1 + i2 * a2, m1 + m2 + i1 * a1 * a1 + i2 * a2 * a2),
                    };
                    k.solve33(-c1x, -c1y, -c2)
                } else {
                    let k = Mat22 {
                        col1: Vec2::new(m1 + m2 + i1 * s1 * s1 + i2 * s2 * s2, i1 * s1 + i2 * s2),
                        col2: Vec2::new(i1 * s1 + i2 * s2, i1 + i2),
                    };
                    let v = k.solve(-c1x, -c1y);
                    Vec3::new(v.x, v.y, 0.0)
                };

                let px = imp.x * perp.x + imp.z * axis.x;
                let py = imp.x * perp.y + imp.z * axis.y;
                bodies[ba_idx].sweep.c.x -= m1 * px;
                bodies[ba_idx].sweep.c.y -= m1 * py;
                bodies[ba_idx].sweep.a -= i1 * (imp.x * s1 + imp.y + imp.z * a1);
                bodies[bb_idx].sweep.c.x += m2 * px;
                bodies[bb_idx].sweep.c.y += m2 * py;
                bodies[bb_idx].sweep.a += i2 * (imp.x * s2 + imp.y + imp.z * a2);
                bodies[ba_idx].synchronize_transform();
                bodies[bb_idx].synchronize_transform();
                linear_error <= LINEAR_SLOP && angular_error <= ANGULAR_SLOP
            }
            JointKind::Gear(j) => {
                let coord1 = if j.joint1_is_revolute {
                    bodies[ba_idx].sweep.a - bodies[j.ground_a as usize].sweep.a
                } else {
                    let p1 = bodies[j.ground_a as usize].get_world_point(j.local_anchor_a);
                    let p2 = bodies[ba_idx].get_world_point(j.local_anchor_a);
                    dot_vv(Vec2::new(p2.x - p1.x, p2.y - p1.y), j.j_a_linear)
                };
                let coord2 = if j.joint2_is_revolute {
                    bodies[bb_idx].sweep.a - bodies[j.ground_b as usize].sweep.a
                } else {
                    let p1 = bodies[j.ground_b as usize].get_world_point(j.local_anchor_b);
                    let p2 = bodies[bb_idx].get_world_point(j.local_anchor_b);
                    dot_vv(Vec2::new(p2.x - p1.x, p2.y - p1.y), j.j_b_linear)
                };
                let c = j.constant - (coord1 + j.ratio * coord2);
                let impulse = j.mass * (-c);
                bodies[ba_idx].sweep.c.x += bodies[ba_idx].inv_mass * impulse * j.j_a_linear.x;
                bodies[ba_idx].sweep.c.y += bodies[ba_idx].inv_mass * impulse * j.j_a_linear.y;
                bodies[ba_idx].sweep.a += bodies[ba_idx].inv_i * impulse * j.j_a_angular;
                bodies[bb_idx].sweep.c.x += bodies[bb_idx].inv_mass * impulse * j.j_b_linear.x;
                bodies[bb_idx].sweep.c.y += bodies[bb_idx].inv_mass * impulse * j.j_b_linear.y;
                bodies[bb_idx].sweep.a += bodies[bb_idx].inv_i * impulse * j.j_b_angular;
                bodies[ba_idx].synchronize_transform();
                bodies[bb_idx].synchronize_transform();
                true
            }
        }
    }
}
