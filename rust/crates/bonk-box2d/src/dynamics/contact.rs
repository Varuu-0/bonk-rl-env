//! Contacts, contact listener trait, and Box2DWeb 2.1alpha `b2ContactSolver`.

use crate::collision::{
    collide_circles, collide_polygon_and_circle, collide_polygons, Manifold, Shape, WorldManifold,
};
use crate::dynamics::body::Body;
use crate::dynamics::fixture::Fixture;
use crate::math::{b2_clamp, cross_vf, mul_mv, mul_x, Mat22, Vec2};
use crate::settings::{
    mix_friction, mix_restitution, LINEAR_SLOP, MAX_LINEAR_CORRECTION, MAX_MANIFOLD_POINTS,
    NULL_IDX, VELOCITY_THRESHOLD,
};

pub const CONTACT_FLAG_ISLAND: u32 = 0x0001;
pub const CONTACT_FLAG_TOUCHING: u32 = 0x0002;
pub const CONTACT_FLAG_ENABLED: u32 = 0x0004;
pub const CONTACT_FLAG_FILTER: u32 = 0x0008;
pub const CONTACT_FLAG_TOI: u32 = 0x0010;
pub const CONTACT_FLAG_SENSOR: u32 = 0x0020;

#[derive(Clone, Copy, Debug, Default)]
pub struct ContactImpulse {
    pub normal_impulses: [f64; MAX_MANIFOLD_POINTS],
    pub tangent_impulses: [f64; MAX_MANIFOLD_POINTS],
}

pub trait ContactListener {
    /// Return `false` to disable the contact (matching Box2D `contact.SetEnabled(false)`).
    fn begin_contact(&mut self, _contact_idx: u32, _fixture_a: u32, _fixture_b: u32, _body_a: u32, _body_b: u32, _user_a: u64, _user_b: u64, _fx_user_a: u64, _fx_user_b: u64) -> bool {
        true
    }
    fn end_contact(&mut self, _contact_idx: u32, _fixture_a: u32, _fixture_b: u32, _body_a: u32, _body_b: u32, _user_a: u64, _user_b: u64) {}
    fn pre_solve(&mut self, _contact_idx: u32, _fixture_a: u32, _fixture_b: u32) {}
    fn post_solve(&mut self, _contact_idx: u32, _fixture_a: u32, _fixture_b: u32, _user_a: u64, _user_b: u64, _impulse: &ContactImpulse) {}
    /// Drains any forces queued during `begin_contact` so they apply before `solve` (matching
    /// Box2DWeb force zones calling `ApplyForce` synchronously inside `BeginContact`).
    fn drain_pending_forces(&mut self, _out: &mut Vec<(u32, Vec2)>) {}
}

#[derive(Default)]
pub struct NoopContactListener;
impl ContactListener for NoopContactListener {}

#[derive(Clone, Debug)]
pub struct ContactEdge {
    pub other: u32,
    pub contact: u32,
    pub prev: u32,
    pub next: u32,
}

#[derive(Clone, Debug)]
pub struct Contact {
    pub flags: u32,
    pub prev: u32,
    pub next: u32,
    pub fixture_a: u32,
    pub fixture_b: u32,
    pub edge_a_idx: u32,
    pub edge_b_idx: u32,
    pub manifold: Manifold,
    pub old_manifold: Manifold,
    pub toi: f64,
    pub friction: f64,
    pub restitution: f64,
    pub swapped: bool,
}

impl Contact {
    pub fn new(
        fixture_a: u32,
        fixture_b: u32,
        f_a: &Fixture,
        f_b: &Fixture,
        shapes: &[Shape],
    ) -> Self {
        // Canonicalize Polygon as fixture_a when colliding Polygon and Circle (matching Box2DWeb).
        let (fa_id, fb_id, fa, fb, swapped) =
            match (&shapes[f_a.shape_id as usize], &shapes[f_b.shape_id as usize]) {
                (Shape::Circle(_), Shape::Polygon(_)) => (fixture_b, fixture_a, f_b, f_a, true),
                _ => (fixture_a, fixture_b, f_a, f_b, false),
            };
        let mut flags = CONTACT_FLAG_ENABLED;
        if fa.is_sensor || fb.is_sensor {
            flags |= CONTACT_FLAG_SENSOR;
        }
        Self {
            flags,
            prev: NULL_IDX,
            next: NULL_IDX,
            fixture_a: fa_id,
            fixture_b: fb_id,
            edge_a_idx: NULL_IDX,
            edge_b_idx: NULL_IDX,
            manifold: Manifold::default(),
            old_manifold: Manifold::default(),
            toi: 0.0,
            friction: mix_friction(fa.friction, fb.friction),
            restitution: mix_restitution(fa.restitution, fb.restitution),
            swapped,
        }
    }

    #[inline]
    pub fn is_touching(&self) -> bool {
        (self.flags & CONTACT_FLAG_TOUCHING) != 0
    }

    #[inline]
    pub fn is_enabled(&self) -> bool {
        (self.flags & CONTACT_FLAG_ENABLED) != 0
    }

    #[inline]
    pub fn is_sensor(&self) -> bool {
        (self.flags & CONTACT_FLAG_SENSOR) != 0
    }

    pub fn evaluate(&mut self, fixtures: &[Fixture], shapes: &[Shape], bodies: &[Body]) {
        let fa = &fixtures[self.fixture_a as usize];
        let fb = &fixtures[self.fixture_b as usize];
        let xf_a = &bodies[fa.body as usize].xf;
        let xf_b = &bodies[fb.body as usize].xf;
        match (&shapes[fa.shape_id as usize], &shapes[fb.shape_id as usize]) {
            (Shape::Circle(c1), Shape::Circle(c2)) => {
                collide_circles(&mut self.manifold, c1, xf_a, c2, xf_b);
            }
            (Shape::Polygon(p), Shape::Circle(c)) => {
                collide_polygon_and_circle(&mut self.manifold, p, xf_a, c, xf_b);
            }
            (Shape::Circle(c), Shape::Polygon(p)) => {
                // Canonicalized in Contact::new, so this branch is only hit if manually constructed.
                collide_polygon_and_circle(&mut self.manifold, p, xf_b, c, xf_a);
            }
            (Shape::Polygon(p1), Shape::Polygon(p2)) => {
                collide_polygons(&mut self.manifold, p1, xf_a, p2, xf_b);
            }
        }
    }

    pub fn update(
        &mut self,
        contact_idx: u32,
        fixtures: &[Fixture],
        shapes: &[Shape],
        bodies: &[Body],
        listener: &mut dyn ContactListener,
    ) {
        self.old_manifold = self.manifold.clone();
        self.flags |= CONTACT_FLAG_ENABLED;

        let was_touching = self.is_touching();
        let fa = &fixtures[self.fixture_a as usize];
        let fb = &fixtures[self.fixture_b as usize];
        let ba = fa.body;
        let bb = fb.body;
        let user_a = bodies[ba as usize].user_data;
        let user_b = bodies[bb as usize].user_data;
        let sensor = fa.is_sensor || fb.is_sensor;

        let aabb_overlap = fa.aabb.test_overlap(&fb.aabb);
        let touching = if sensor {
            let overlaps = if aabb_overlap {
                crate::collision::test_overlap(
                    &shapes[fa.shape_id as usize],
                    &bodies[ba as usize].xf,
                    &shapes[fb.shape_id as usize],
                    &bodies[bb as usize].xf,
                )
            } else {
                false
            };
            self.manifold.m_point_count = 0;
            self.flags |= CONTACT_FLAG_SENSOR;
            overlaps
        } else {
            self.flags &= !CONTACT_FLAG_SENSOR;
            if aabb_overlap {
                self.evaluate(fixtures, shapes, bodies);
                let is_now = self.manifold.m_point_count > 0;
                // Match old manifold point impulses by ContactID key for warm starting.
                for i in 0..self.manifold.m_point_count {
                    let mp2 = &mut self.manifold.m_points[i];
                    mp2.normal_impulse = 0.0;
                    mp2.tangent_impulse = 0.0;
                    let id2 = mp2.id.key();
                    for j in 0..self.old_manifold.m_point_count {
                        let mp1 = &self.old_manifold.m_points[j];
                        if mp1.id.key() == id2 {
                            mp2.normal_impulse = mp1.normal_impulse;
                            mp2.tangent_impulse = mp1.tangent_impulse;
                            break;
                        }
                    }
                }
                is_now
            } else {
                self.manifold.m_point_count = 0;
                false
            }
        };

        if touching {
            self.flags |= CONTACT_FLAG_TOUCHING;
        } else {
            self.flags &= !CONTACT_FLAG_TOUCHING;
        }

        if !was_touching && touching {
            let keep = listener.begin_contact(
                contact_idx,
                self.fixture_a,
                self.fixture_b,
                ba,
                bb,
                user_a,
                user_b,
                fa.user_data,
                fb.user_data,
            );
            if !keep {
                self.flags &= !CONTACT_FLAG_ENABLED;
            }
        }
        if was_touching && !touching {
            listener.end_contact(contact_idx, self.fixture_a, self.fixture_b, ba, bb, user_a, user_b);
        }
        if !sensor && touching && self.is_enabled() {
            listener.pre_solve(contact_idx, self.fixture_a, self.fixture_b);
        }
    }
}

#[derive(Clone, Debug, Default)]
pub struct ContactConstraintPoint {
    pub local_point: Vec2,
    pub r_a: Vec2,
    pub r_b: Vec2,
    pub normal_impulse: f64,
    pub tangent_impulse: f64,
    pub normal_mass: f64,
    pub tangent_mass: f64,
    pub equalized_mass: f64,
    pub velocity_bias: f64,
}

#[derive(Clone, Debug, Default)]
pub struct ContactConstraint {
    pub contact_idx: u32,
    pub body_a: u32,
    pub body_b: u32,
    pub points: [ContactConstraintPoint; MAX_MANIFOLD_POINTS],
    pub point_count: usize,
    pub local_plane_normal: Vec2,
    pub local_point: Vec2,
    pub normal: Vec2,
    pub normal_mass: Mat22,
    pub k: Mat22,
    pub m_type: crate::collision::ManifoldType,
    pub radius: f64,
    pub friction: f64,
    pub restitution: f64,
}

#[derive(Clone, Debug)]
pub struct ContactSolver {
    pub constraints: Vec<ContactConstraint>,
    pub dt: f64,
    pub inv_dt: f64,
}

impl Default for ContactSolver {
    fn default() -> Self {
        Self::new()
    }
}

impl ContactSolver {
    pub fn new() -> Self {
        Self {
            constraints: Vec::with_capacity(64),
            dt: 0.0,
            inv_dt: 0.0,
        }
    }

    pub fn initialize(
        &mut self,
        dt: f64,
        contact_indices: &[u32],
        contacts: &[Contact],
        fixtures: &[Fixture],
        shapes: &[Shape],
        bodies: &[Body],
    ) {
        self.dt = dt;
        self.inv_dt = if dt > 0.0 { 1.0 / dt } else { 0.0 };
        self.constraints.clear();

        let mut world_manifold = WorldManifold::default();
        for &c_idx in contact_indices {
            let contact = &contacts[c_idx as usize];
            let fa = &fixtures[contact.fixture_a as usize];
            let fb = &fixtures[contact.fixture_b as usize];
            let ba = &bodies[fa.body as usize];
            let bb = &bodies[fb.body as usize];
            let ra = shapes[fa.shape_id as usize].radius();
            let rb = shapes[fb.shape_id as usize].radius();
            let m = &contact.manifold;
            let count = m.m_point_count;
            if count == 0 {
                continue;
            }

            let mut cc = ContactConstraint {
                contact_idx: c_idx,
                body_a: fa.body,
                body_b: fb.body,
                points: [ContactConstraintPoint::default(), ContactConstraintPoint::default()],
                point_count: count,
                local_plane_normal: m.m_local_plane_normal,
                local_point: m.m_local_point,
                normal: Vec2::ZERO,
                normal_mass: Mat22::identity(),
                k: Mat22::identity(),
                m_type: m.m_type,
                radius: ra + rb,
                friction: contact.friction,
                restitution: contact.restitution,
            };

            world_manifold.initialize(m, &ba.xf, ra, &bb.xf, rb);
            cc.normal = world_manifold.m_normal;

            for j in 0..count {
                let cp = &m.m_points[j];
                let ccp = &mut cc.points[j];
                ccp.normal_impulse = cp.normal_impulse;
                ccp.tangent_impulse = cp.tangent_impulse;
                ccp.local_point = cp.local_point;

                let wp = world_manifold.m_points[j];
                ccp.r_a = Vec2::new(wp.x - ba.sweep.c.x, wp.y - ba.sweep.c.y);
                ccp.r_b = Vec2::new(wp.x - bb.sweep.c.x, wp.y - bb.sweep.c.y);

                let rn_a = ccp.r_a.x * cc.normal.y - ccp.r_a.y * cc.normal.x;
                let rn_b = ccp.r_b.x * cc.normal.y - ccp.r_b.y * cc.normal.x;
                let rn_a_sq = rn_a * rn_a;
                let rn_b_sq = rn_b * rn_b;
                let k_normal =
                    ba.inv_mass + bb.inv_mass + ba.inv_i * rn_a_sq + bb.inv_i * rn_b_sq;
                ccp.normal_mass = if k_normal > 0.0 { 1.0 / k_normal } else { 0.0 };

                let mut k_equalized = ba.mass * ba.inv_mass + bb.mass * bb.inv_mass;
                k_equalized +=
                    ba.mass * ba.inv_i * rn_a_sq + bb.mass * bb.inv_i * rn_b_sq;
                ccp.equalized_mass = if k_equalized > 0.0 { 1.0 / k_equalized } else { 0.0 };

                let tangent = cross_vf(cc.normal, 1.0);
                let rt_a = ccp.r_a.x * tangent.y - ccp.r_a.y * tangent.x;
                let rt_b = ccp.r_b.x * tangent.y - ccp.r_b.y * tangent.x;
                let rt_a_sq = rt_a * rt_a;
                let rt_b_sq = rt_b * rt_b;
                let k_tangent =
                    ba.inv_mass + bb.inv_mass + ba.inv_i * rt_a_sq + bb.inv_i * rt_b_sq;
                ccp.tangent_mass = if k_tangent > 0.0 { 1.0 / k_tangent } else { 0.0 };

                ccp.velocity_bias = 0.0;
                let tx = bb.linear_velocity.x + (-bb.angular_velocity * ccp.r_b.y)
                    - ba.linear_velocity.x
                    - (-ba.angular_velocity * ccp.r_a.y);
                let ty = bb.linear_velocity.y + bb.angular_velocity * ccp.r_b.x
                    - ba.linear_velocity.y
                    - ba.angular_velocity * ccp.r_a.x;
                let v_rel = cc.normal.x * tx + cc.normal.y * ty;
                if v_rel < -VELOCITY_THRESHOLD {
                    ccp.velocity_bias = -cc.restitution * v_rel;
                }
            }

            if count == 2 {
                let ccp1 = &cc.points[0];
                let ccp2 = &cc.points[1];
                let rn1_a = ccp1.r_a.x * cc.normal.y - ccp1.r_a.y * cc.normal.x;
                let rn1_b = ccp1.r_b.x * cc.normal.y - ccp1.r_b.y * cc.normal.x;
                let rn2_a = ccp2.r_a.x * cc.normal.y - ccp2.r_a.y * cc.normal.x;
                let rn2_b = ccp2.r_b.x * cc.normal.y - ccp2.r_b.y * cc.normal.x;

                let k11 = ba.inv_mass + bb.inv_mass + ba.inv_i * rn1_a * rn1_a + bb.inv_i * rn1_b * rn1_b;
                let k22 = ba.inv_mass + bb.inv_mass + ba.inv_i * rn2_a * rn2_a + bb.inv_i * rn2_b * rn2_b;
                let k12 = ba.inv_mass + bb.inv_mass + ba.inv_i * rn1_a * rn2_a + bb.inv_i * rn1_b * rn2_b;

                const K_MAX_CONDITION_NUMBER: f64 = 100.0;
                if k11 * k11 < K_MAX_CONDITION_NUMBER * (k11 * k22 - k12 * k12) {
                    cc.k.col1.set(k11, k12);
                    cc.k.col2.set(k12, k22);
                    cc.normal_mass = cc.k.get_inverse();
                } else {
                    cc.point_count = 1;
                }
            }
            self.constraints.push(cc);
        }
    }

    pub fn warm_start(&mut self, bodies: &mut [Body], dt_ratio: f64) {
        for cc in &mut self.constraints {
            let (inv_mass_a, inv_i_a) = {
                let b = &bodies[cc.body_a as usize];
                (b.inv_mass, b.inv_i)
            };
            let (inv_mass_b, inv_i_b) = {
                let b = &bodies[cc.body_b as usize];
                (b.inv_mass, b.inv_i)
            };
            let normal = cc.normal;
            let tangent = cross_vf(normal, 1.0);

            for j in 0..cc.point_count {
                let ccp = &mut cc.points[j];
                ccp.normal_impulse *= dt_ratio;
                ccp.tangent_impulse *= dt_ratio;
                let px = ccp.normal_impulse * normal.x + ccp.tangent_impulse * tangent.x;
                let py = ccp.normal_impulse * normal.y + ccp.tangent_impulse * tangent.y;

                bodies[cc.body_a as usize].angular_velocity -= inv_i_a * (ccp.r_a.x * py - ccp.r_a.y * px);
                bodies[cc.body_a as usize].linear_velocity.x -= inv_mass_a * px;
                bodies[cc.body_a as usize].linear_velocity.y -= inv_mass_a * py;

                bodies[cc.body_b as usize].angular_velocity += inv_i_b * (ccp.r_b.x * py - ccp.r_b.y * px);
                bodies[cc.body_b as usize].linear_velocity.x += inv_mass_b * px;
                bodies[cc.body_b as usize].linear_velocity.y += inv_mass_b * py;
            }
        }
    }

    pub fn solve_velocity_constraints(&mut self, bodies: &mut [Body]) {
        for cc in &mut self.constraints {
            let ba_idx = cc.body_a as usize;
            let bb_idx = cc.body_b as usize;
            let (inv_mass_a, inv_i_a) = (bodies[ba_idx].inv_mass, bodies[ba_idx].inv_i);
            let (inv_mass_b, inv_i_b) = (bodies[bb_idx].inv_mass, bodies[bb_idx].inv_i);
            let (mut v_ax, mut v_ay, mut w_a) = (
                bodies[ba_idx].linear_velocity.x,
                bodies[ba_idx].linear_velocity.y,
                bodies[ba_idx].angular_velocity,
            );
            let (mut v_bx, mut v_by, mut w_b) = (
                bodies[bb_idx].linear_velocity.x,
                bodies[bb_idx].linear_velocity.y,
                bodies[bb_idx].angular_velocity,
            );
            let normal = cc.normal;
            let tangent = cross_vf(normal, 1.0);
            let friction = cc.friction;

            // Solve tangent constraints first (non-penetration is more important).
            for j in 0..cc.point_count {
                let ccp = &mut cc.points[j];
                let dvx = v_bx - w_b * ccp.r_b.y - v_ax + w_a * ccp.r_a.y;
                let dvy = v_by + w_b * ccp.r_b.x - v_ay - w_a * ccp.r_a.x;
                let vt = dvx * tangent.x + dvy * tangent.y;
                let mut lambda = ccp.tangent_mass * (-vt);

                let max_friction = friction * ccp.normal_impulse;
                let new_impulse = b2_clamp(ccp.tangent_impulse + lambda, -max_friction, max_friction);
                lambda = new_impulse - ccp.tangent_impulse;

                let px = lambda * tangent.x;
                let py = lambda * tangent.y;
                v_ax -= inv_mass_a * px;
                v_ay -= inv_mass_a * py;
                w_a -= inv_i_a * (ccp.r_a.x * py - ccp.r_a.y * px);
                v_bx += inv_mass_b * px;
                v_by += inv_mass_b * py;
                w_b += inv_i_b * (ccp.r_b.x * py - ccp.r_b.y * px);
                ccp.tangent_impulse = new_impulse;
            }

            // Solve normal constraints.
            if cc.point_count == 1 {
                let ccp = &mut cc.points[0];
                let dvx = v_bx - w_b * ccp.r_b.y - v_ax + w_a * ccp.r_a.y;
                let dvy = v_by + w_b * ccp.r_b.x - v_ay - w_a * ccp.r_a.x;
                let vn = dvx * normal.x + dvy * normal.y;
                let mut lambda = -ccp.normal_mass * (vn - ccp.velocity_bias);
                let new_impulse = (ccp.normal_impulse + lambda).max(0.0);
                lambda = new_impulse - ccp.normal_impulse;

                let px = lambda * normal.x;
                let py = lambda * normal.y;
                v_ax -= inv_mass_a * px;
                v_ay -= inv_mass_a * py;
                w_a -= inv_i_a * (ccp.r_a.x * py - ccp.r_a.y * px);
                v_bx += inv_mass_b * px;
                v_by += inv_mass_b * py;
                w_b += inv_i_b * (ccp.r_b.x * py - ccp.r_b.y * px);
                ccp.normal_impulse = new_impulse;
            } else {
                // Block solver for 2-point contact manifolds.
                let (r_a1, r_b1, a_x, vb1) = (
                    cc.points[0].r_a,
                    cc.points[0].r_b,
                    cc.points[0].normal_impulse,
                    cc.points[0].velocity_bias,
                );
                let (r_a2, r_b2, a_y, vb2) = (
                    cc.points[1].r_a,
                    cc.points[1].r_b,
                    cc.points[1].normal_impulse,
                    cc.points[1].velocity_bias,
                );
                let dv1x = v_bx - w_b * r_b1.y - v_ax + w_a * r_a1.y;
                let dv1y = v_by + w_b * r_b1.x - v_ay - w_a * r_a1.x;
                let dv2x = v_bx - w_b * r_b2.y - v_ax + w_a * r_a2.y;
                let dv2y = v_by + w_b * r_b2.x - v_ay - w_a * r_a2.x;
                let vn1 = dv1x * normal.x + dv1y * normal.y;
                let vn2 = dv2x * normal.x + dv2y * normal.y;
                let bx = vn1 - vb1 - (cc.k.col1.x * a_x + cc.k.col2.x * a_y);
                let by = vn2 - vb2 - (cc.k.col1.y * a_x + cc.k.col2.y * a_y);

                let mut solved = false;
                let mut x_x = -(cc.normal_mass.col1.x * bx + cc.normal_mass.col2.x * by);
                let mut x_y = -(cc.normal_mass.col1.y * bx + cc.normal_mass.col2.y * by);
                if x_x >= 0.0 && x_y >= 0.0 {
                    solved = true;
                }
                if !solved {
                    x_x = -cc.points[0].normal_mass * bx;
                    x_y = 0.0;
                    if x_x >= 0.0 && cc.k.col1.y * x_x + by >= 0.0 {
                        solved = true;
                    }
                }
                if !solved {
                    x_x = 0.0;
                    x_y = -cc.points[1].normal_mass * by;
                    if x_y >= 0.0 && cc.k.col2.x * x_y + bx >= 0.0 {
                        solved = true;
                    }
                }
                if !solved {
                    x_x = 0.0;
                    x_y = 0.0;
                    if bx >= 0.0 && by >= 0.0 {
                        solved = true;
                    }
                }
                if solved {
                    let dx = x_x - a_x;
                    let dy = x_y - a_y;
                    let p1x = dx * normal.x;
                    let p1y = dx * normal.y;
                    let p2x = dy * normal.x;
                    let p2y = dy * normal.y;
                    v_ax -= inv_mass_a * (p1x + p2x);
                    v_ay -= inv_mass_a * (p1y + p2y);
                    w_a -= inv_i_a * (r_a1.x * p1y - r_a1.y * p1x + r_a2.x * p2y - r_a2.y * p2x);
                    v_bx += inv_mass_b * (p1x + p2x);
                    v_by += inv_mass_b * (p1y + p2y);
                    w_b += inv_i_b * (r_b1.x * p1y - r_b1.y * p1x + r_b2.x * p2y - r_b2.y * p2x);
                    cc.points[0].normal_impulse = x_x;
                    cc.points[1].normal_impulse = x_y;
                }
            }

            bodies[ba_idx].linear_velocity.set(v_ax, v_ay);
            bodies[ba_idx].angular_velocity = w_a;
            bodies[bb_idx].linear_velocity.set(v_bx, v_by);
            bodies[bb_idx].angular_velocity = w_b;
        }
    }

    pub fn finalize_velocity_constraints(&self, contacts: &mut [Contact]) {
        for cc in &self.constraints {
            let m = &mut contacts[cc.contact_idx as usize].manifold;
            for j in 0..cc.point_count {
                m.m_points[j].normal_impulse = cc.points[j].normal_impulse;
                m.m_points[j].tangent_impulse = cc.points[j].tangent_impulse;
            }
        }
    }

    pub fn solve_position_constraints(&self, bodies: &mut [Body], baumgarte: f64) -> bool {
        let mut min_separation = 0.0f64;
        for cc in &self.constraints {
            let ba_idx = cc.body_a as usize;
            let bb_idx = cc.body_b as usize;
            let inv_mass_a = bodies[ba_idx].mass * bodies[ba_idx].inv_mass;
            let inv_i_a = bodies[ba_idx].mass * bodies[ba_idx].inv_i;
            let inv_mass_b = bodies[bb_idx].mass * bodies[bb_idx].inv_mass;
            let inv_i_b = bodies[bb_idx].mass * bodies[bb_idx].inv_i;
            let xf_a = bodies[ba_idx].xf;
            let xf_b = bodies[bb_idx].xf;

            // Match b2PositionSolverManifold.Initialize: evaluate once per contact from current xf.
            let mut points = [Vec2::ZERO; MAX_MANIFOLD_POINTS];
            let mut separations = [0.0f64; MAX_MANIFOLD_POINTS];
            let normal = match cc.m_type {
                crate::collision::ManifoldType::Circles => {
                    let point_a = mul_x(&xf_a, cc.local_point);
                    let point_b = mul_x(&xf_b, cc.points[0].local_point);
                    let dx = point_b.x - point_a.x;
                    let dy = point_b.y - point_a.y;
                    let d2 = dx * dx + dy * dy;
                    let n = if d2 > f64::MIN_POSITIVE * f64::MIN_POSITIVE {
                        let d = d2.sqrt();
                        Vec2::new(dx / d, dy / d)
                    } else {
                        Vec2::new(1.0, 0.0)
                    };
                    points[0] = Vec2::new(0.5 * (point_a.x + point_b.x), 0.5 * (point_a.y + point_b.y));
                    separations[0] = dx * n.x + dy * n.y - cc.radius;
                    n
                }
                crate::collision::ManifoldType::FaceA => {
                    let n = mul_mv(&xf_a.r, cc.local_plane_normal);
                    let plane_point = mul_x(&xf_a, cc.local_point);
                    for j in 0..cc.point_count {
                        let clip_point = mul_x(&xf_b, cc.points[j].local_point);
                        separations[j] = (clip_point.x - plane_point.x) * n.x
                            + (clip_point.y - plane_point.y) * n.y
                            - cc.radius;
                        points[j] = clip_point;
                    }
                    n
                }
                crate::collision::ManifoldType::FaceB => {
                    let n = mul_mv(&xf_b.r, cc.local_plane_normal);
                    let plane_point = mul_x(&xf_b, cc.local_point);
                    for j in 0..cc.point_count {
                        let clip_point = mul_x(&xf_a, cc.points[j].local_point);
                        separations[j] = (clip_point.x - plane_point.x) * n.x
                            + (clip_point.y - plane_point.y) * n.y
                            - cc.radius;
                        points[j] = clip_point;
                    }
                    Vec2::new(-n.x, -n.y)
                }
            };

            for j in 0..cc.point_count {
                let point = points[j];
                let separation = separations[j];
                let r_ax = point.x - bodies[ba_idx].sweep.c.x;
                let r_ay = point.y - bodies[ba_idx].sweep.c.y;
                let r_bx = point.x - bodies[bb_idx].sweep.c.x;
                let r_by = point.y - bodies[bb_idx].sweep.c.y;

                min_separation = min_separation.min(separation);
                let c = b2_clamp(baumgarte * (separation + LINEAR_SLOP), -MAX_LINEAR_CORRECTION, 0.0);
                let impulse = -cc.points[j].equalized_mass * c;
                let px = impulse * normal.x;
                let py = impulse * normal.y;

                bodies[ba_idx].sweep.c.x -= inv_mass_a * px;
                bodies[ba_idx].sweep.c.y -= inv_mass_a * py;
                bodies[ba_idx].sweep.a -= inv_i_a * (r_ax * py - r_ay * px);
                bodies[ba_idx].synchronize_transform();

                bodies[bb_idx].sweep.c.x += inv_mass_b * px;
                bodies[bb_idx].sweep.c.y += inv_mass_b * py;
                bodies[bb_idx].sweep.a += inv_i_b * (r_bx * py - r_by * px);
                bodies[bb_idx].synchronize_transform();
            }
        }
        min_separation > -1.5 * LINEAR_SLOP
    }
}
