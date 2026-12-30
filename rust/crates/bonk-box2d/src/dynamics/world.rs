//! Arena-indexed `b2World` with full `Step`, `Solve`, `SolveTOI`, `QueryAABB`, `RayCast`,
//! and zero-allocation `reset()` reuse across ticks.

use crate::collision::{RayCastInput, RayCastOutput, Shape, TOIOutput, AABB};
use crate::dynamics::body::{Body, BodyDef, BodyType, FLAG_ACTIVE, FLAG_AWAKE, FLAG_ISLAND};
use crate::dynamics::contact::{
    Contact, ContactEdge, ContactImpulse, ContactListener, ContactSolver, NoopContactListener,
    CONTACT_FLAG_ENABLED, CONTACT_FLAG_ISLAND, CONTACT_FLAG_SENSOR, CONTACT_FLAG_TOI,
    CONTACT_FLAG_TOUCHING,
};
use crate::dynamics::fixture::{FilterData, Fixture, FixtureDef};
use crate::dynamics::joints::{
    DistanceJointState, GearJointState, Joint, JointDef, JointKind, LimitState,
    PrismaticJointState, RevoluteJointState,
};
use crate::collision::{DynamicTreeBroadPhase, MassData};
use crate::math::{b2_clamp, dot_vv, Vec2};
use crate::settings::{
    ANGULAR_SLEEP_TOLERANCE, CONTACT_BAUMGARTE, LINEAR_SLEEP_TOLERANCE, MAX_ROTATION,
    MAX_ROTATION_SQUARED, MAX_TOI_CONTACTS_PER_ISLAND, MAX_TOI_JOINTS_PER_ISLAND, MAX_TRANSLATION,
    MAX_TRANSLATION_SQUARED,
    NULL_IDX, TIME_TO_SLEEP,
};

#[derive(Clone, Debug)]
pub struct JointEdge {
    pub other: u32,
    pub joint: u32,
    pub prev: u32,
    pub next: u32,
}

#[derive(Clone, Debug)]
pub struct World {
    pub gravity: Vec2,
    pub allow_sleep: bool,
    pub warm_starting: bool,
    pub continuous_physics: bool,
    pub bodies: Vec<Body>,
    pub fixtures: Vec<Fixture>,
    pub shapes: Vec<Shape>,
    pub contacts: Vec<Contact>,
    pub contact_edges: Vec<ContactEdge>,
    pub joints: Vec<Joint>,
    pub joint_edges: Vec<JointEdge>,
    pub body_list: u32,
    pub contact_list: u32,
    pub joint_list: u32,
    pub broad_phase: DynamicTreeBroadPhase,
    pub inv_dt0: f64,
    // Reusable scratch buffers to avoid per-tick heap allocations.
    island_bodies: Vec<u32>,
    island_contacts: Vec<u32>,
    island_joints: Vec<u32>,
    pending_pairs: Vec<(u32, u32)>,
    pending_forces: Vec<(u32, Vec2)>,
    stack: Vec<u32>,
    contact_solver: ContactSolver,
    toi_queue: Vec<u32>,
}

impl World {
    pub fn new(gravity: Vec2, allow_sleep: bool) -> Self {
        Self {
            gravity,
            allow_sleep,
            warm_starting: true,
            continuous_physics: true,
            bodies: Vec::with_capacity(64),
            fixtures: Vec::with_capacity(128),
            shapes: Vec::with_capacity(128),
            contacts: Vec::with_capacity(128),
            contact_edges: Vec::with_capacity(256),
            joints: Vec::with_capacity(32),
            joint_edges: Vec::with_capacity(64),
            body_list: NULL_IDX,
            contact_list: NULL_IDX,
            joint_list: NULL_IDX,
            broad_phase: DynamicTreeBroadPhase::new(),
            inv_dt0: 0.0,
            island_bodies: Vec::with_capacity(64),
            island_contacts: Vec::with_capacity(128),
            island_joints: Vec::with_capacity(32),
            pending_pairs: Vec::with_capacity(64),
            pending_forces: Vec::with_capacity(16),
            stack: Vec::with_capacity(64),
            contact_solver: ContactSolver::new(),
            toi_queue: Vec::with_capacity(64),
        }
    }

    /// Clears all entities while retaining every `Vec`'s allocated backing capacity.
    pub fn reset(&mut self, gravity: Vec2) {
        self.reset_keeping_shapes(gravity, 0);
    }

    /// Clears all entities while keeping the first `keep_shapes` entries in `self.shapes`
    /// so static/cached map shapes can be reused across ticks with zero heap allocations.
    pub fn reset_keeping_shapes(&mut self, gravity: Vec2, keep_shapes: usize) {
        self.gravity = gravity;
        self.bodies.clear();
        self.fixtures.clear();
        self.shapes.truncate(keep_shapes);
        self.contacts.clear();
        self.contact_edges.clear();
        self.joints.clear();
        self.joint_edges.clear();
        self.body_list = NULL_IDX;
        self.contact_list = NULL_IDX;
        self.joint_list = NULL_IDX;
        self.broad_phase.clear();
        self.inv_dt0 = 0.0;
        self.island_bodies.clear();
        self.island_contacts.clear();
        self.island_joints.clear();
        self.pending_pairs.clear();
        self.pending_forces.clear();
        self.stack.clear();
        self.toi_queue.clear();
    }

    #[inline]
    pub fn push_shape(&mut self, shape: Shape) -> u32 {
        let id = self.shapes.len() as u32;
        self.shapes.push(shape);
        id
    }

    pub fn create_body(&mut self, def: &BodyDef) -> u32 {
        let id = self.bodies.len() as u32;
        let mut body = Body::new(def);
        body.prev = NULL_IDX;
        body.next = self.body_list;
        if self.body_list != NULL_IDX {
            self.bodies[self.body_list as usize].prev = id;
        }
        self.body_list = id;
        self.bodies.push(body);
        id
    }

    /// Attaches a fixture to `body_id` using an already-stored `shape_id` and precomputed `aabb`.
    /// When `track_move` is `false`, the fixture proxy is inserted into the broad-phase tree
    /// without queuing it in `move_buffer` (safe only for static fixtures with no later-created
    /// dynamic bodies that could pair with them).
    #[allow(clippy::too_many_arguments)]
    pub fn create_fixture_with_shape_and_aabb(
        &mut self,
        body_id: u32,
        shape_id: u32,
        density: f64,
        friction: f64,
        restitution: f64,
        is_sensor: bool,
        filter: FilterData,
        user_data: u64,
        aabb: AABB,
        track_move: bool,
    ) -> u32 {
        let f_id = self.fixtures.len() as u32;
        let prev_head = self.bodies[body_id as usize].fixture_list;
        let mut fixture = Fixture::new(
            body_id,
            shape_id,
            density,
            friction,
            restitution,
            is_sensor,
            filter,
            user_data,
            prev_head,
        );
        fixture.aabb = aabb;
        if self.bodies[body_id as usize].is_active() {
            let is_static = self.bodies[body_id as usize].body_type == BodyType::Static;
            let proxy = if track_move {
                self.broad_phase.create_proxy_with_body(&fixture.aabb, f_id, body_id, is_static)
            } else {
                self.broad_phase.create_proxy_no_move_with_body(&fixture.aabb, f_id, body_id, is_static)
            };
            fixture.proxy_id = proxy;
        }
        self.fixtures.push(fixture);
        self.bodies[body_id as usize].fixture_list = f_id;
        self.bodies[body_id as usize].fixture_count += 1;
        f_id
    }

    /// Attaches a fixture to `body_id` using an already-stored `shape_id` in `self.shapes`
    /// (zero shape clone / zero heap allocation).
    #[allow(clippy::too_many_arguments)]
    pub fn create_fixture_with_shape(
        &mut self,
        body_id: u32,
        shape_id: u32,
        density: f64,
        friction: f64,
        restitution: f64,
        is_sensor: bool,
        filter: FilterData,
        user_data: u64,
    ) -> u32 {
        let xf = self.bodies[body_id as usize].xf;
        let mut aabb = AABB::default();
        self.shapes[shape_id as usize].compute_aabb(&mut aabb, &xf);
        self.create_fixture_with_shape_and_aabb(
            body_id,
            shape_id,
            density,
            friction,
            restitution,
            is_sensor,
            filter,
            user_data,
            aabb,
            true,
        )
    }

    /// Attaches a fixture to `body_id`. Call `reset_mass_data(body_id)` either after
    /// each fixture (classic Box2DWeb order) or once after all fixtures are attached
    /// (faster `O(N)` — identical linked-list summation order).
    pub fn create_fixture(&mut self, body_id: u32, def: &FixtureDef) -> u32 {
        let shape_id = self.push_shape(def.shape.clone());
        self.create_fixture_with_shape(
            body_id,
            shape_id,
            def.density,
            def.friction,
            def.restitution,
            def.is_sensor,
            def.filter,
            def.user_data,
        )
    }

    /// Computes mass, center of mass, and rotational inertia over a body's fixtures once.
    pub fn reset_mass_data(&mut self, body_id: u32) {
        let mut mass_sum = 0.0f64;
        let mut center_sum = Vec2::ZERO;
        let mut inertia_sum = 0.0f64;
        let mut md = MassData::default();

        let mut f_id = self.bodies[body_id as usize].fixture_list;
        while f_id != NULL_IDX {
            let f = &self.fixtures[f_id as usize];
            if f.density != 0.0 {
                self.shapes[f.shape_id as usize].compute_mass(&mut md, f.density);
                Body::accumulate_fixture_mass(&md, &mut mass_sum, &mut center_sum, &mut inertia_sum);
            }
            f_id = f.next;
        }
        self.bodies[body_id as usize].set_mass_data_computed(mass_sum, center_sum, inertia_sum);
    }

    pub fn create_joint(&mut self, def: &JointDef) -> u32 {
        let (body_a, body_b, collide_connected, user_data, kind) = match def {
            JointDef::Distance(d) => (
                d.body_a,
                d.body_b,
                d.collide_connected,
                d.user_data,
                JointKind::Distance(DistanceJointState {
                    local_anchor_a: d.local_anchor_a,
                    local_anchor_b: d.local_anchor_b,
                    length: d.length,
                    frequency_hz: d.frequency_hz,
                    damping_ratio: d.damping_ratio,
                    impulse: 0.0,
                    gamma: 0.0,
                    bias: 0.0,
                    u: Vec2::ZERO,
                    mass: 0.0,
                }),
            ),
            JointDef::Revolute(r) => (
                r.body_a,
                r.body_b,
                r.collide_connected,
                r.user_data,
                JointKind::Revolute(RevoluteJointState {
                    local_anchor_a: r.local_anchor_a,
                    local_anchor_b: r.local_anchor_b,
                    reference_angle: r.reference_angle,
                    enable_limit: r.enable_limit,
                    lower_angle: r.lower_angle,
                    upper_angle: r.upper_angle,
                    enable_motor: r.enable_motor,
                    motor_speed: r.motor_speed,
                    max_motor_torque: r.max_motor_torque,
                    impulse: crate::math::Vec3::default(),
                    motor_impulse: 0.0,
                    mass: crate::math::Mat33::default(),
                    motor_mass: 0.0,
                    limit_state: LimitState::Inactive,
                }),
            ),
            JointDef::Prismatic(p) => {
                // Box2DWeb 2.1alpha `b2PrismaticJoint` (`box2d.ts:9423`) stores `localAxisA` as-is
                // without normalizing — critical for `SafeTrig` lookup-table unit vectors.
                let x_axis = p.local_axis_a;
                let y_axis = Vec2::new(-x_axis.y, x_axis.x);
                (
                    p.body_a,
                    p.body_b,
                    p.collide_connected,
                    p.user_data,
                    JointKind::Prismatic(PrismaticJointState {
                        local_anchor_a: p.local_anchor_a,
                        local_anchor_b: p.local_anchor_b,
                        local_x_axis_a: x_axis,
                        local_y_axis_a: y_axis,
                        ref_angle: p.reference_angle,
                        enable_limit: p.enable_limit,
                        lower_translation: p.lower_translation,
                        upper_translation: p.upper_translation,
                        enable_motor: p.enable_motor,
                        motor_speed: p.motor_speed,
                        max_motor_force: p.max_motor_force,
                        axis: Vec2::ZERO,
                        perp: Vec2::ZERO,
                        s1: 0.0,
                        s2: 0.0,
                        a1: 0.0,
                        a2: 0.0,
                        k: crate::math::Mat33::default(),
                        impulse: crate::math::Vec3::default(),
                        motor_mass: 0.0,
                        motor_impulse: 0.0,
                        limit_state: LimitState::Inactive,
                    }),
                )
            }
            JointDef::Gear(g) => {
                // Matches GJ-modified Box2DWeb 2.1alpha `b2GearJoint` (`box2d.ts:8345-8386`).
                let j1 = &self.joints[g.joint1 as usize];
                let j2 = &self.joints[g.joint2 as usize];
                let ground_a = j1.body_b;
                let body_a = j1.body_a;
                let ground_b = j2.body_b;
                let body_b = j2.body_a;
                let (j1_rev, coord1, la1_a, la1_b, axis1, ref1) = match &j1.kind {
                    JointKind::Revolute(r) => (
                        true,
                        self.bodies[body_a as usize].sweep.a
                            - self.bodies[ground_a as usize].sweep.a
                            - r.reference_angle,
                        r.local_anchor_a,
                        r.local_anchor_b,
                        Vec2::ZERO,
                        r.reference_angle,
                    ),
                    JointKind::Prismatic(p) => {
                        let p1 = self.bodies[ground_a as usize].get_world_point(p.local_anchor_a);
                        let p2 = self.bodies[body_a as usize].get_world_point(p.local_anchor_b);
                        let ax = self.bodies[ground_a as usize].get_world_vector(p.local_x_axis_a);
                        (
                            false,
                            dot_vv(Vec2::new(p2.x - p1.x, p2.y - p1.y), ax),
                            p.local_anchor_a,
                            p.local_anchor_b,
                            p.local_x_axis_a,
                            p.ref_angle,
                        )
                    }
                    _ => panic!("GearJoint joint1 must be Revolute or Prismatic"),
                };
                let (j2_rev, coord2, la2_a, la2_b, axis2, ref2) = match &j2.kind {
                    JointKind::Revolute(r) => (
                        true,
                        self.bodies[body_b as usize].sweep.a
                            - self.bodies[ground_b as usize].sweep.a
                            - r.reference_angle,
                        r.local_anchor_a,
                        r.local_anchor_b,
                        Vec2::ZERO,
                        r.reference_angle,
                    ),
                    JointKind::Prismatic(p) => {
                        let p1 = self.bodies[ground_b as usize].get_world_point(p.local_anchor_a);
                        let p2 = self.bodies[body_b as usize].get_world_point(p.local_anchor_b);
                        let ax = self.bodies[ground_b as usize].get_world_vector(p.local_x_axis_a);
                        (
                            false,
                            dot_vv(Vec2::new(p2.x - p1.x, p2.y - p1.y), ax),
                            p.local_anchor_a,
                            p.local_anchor_b,
                            p.local_x_axis_a,
                            p.ref_angle,
                        )
                    }
                    _ => panic!("GearJoint joint2 must be Revolute or Prismatic"),
                };
                (
                    body_a,
                    body_b,
                    g.collide_connected,
                    g.user_data,
                    JointKind::Gear(GearJointState {
                        joint1: g.joint1,
                        joint2: g.joint2,
                        ground_a,
                        ground_b,
                        local_anchor_1_a: la1_a,
                        local_anchor_1_b: la1_b,
                        local_anchor_2_a: la2_a,
                        local_anchor_2_b: la2_b,
                        local_x_axis_1: axis1,
                        local_x_axis_2: axis2,
                        ref_angle_1: ref1,
                        ref_angle_2: ref2,
                        j_linear_a: Vec2::ZERO,
                        j_angular_a: 0.0,
                        j_linear_b: Vec2::ZERO,
                        j_angular_b: 0.0,
                        ratio: g.ratio,
                        constant: coord1 + g.ratio * coord2,
                        mass: 0.0,
                        impulse: 0.0,
                        joint1_is_revolute: j1_rev,
                        joint2_is_revolute: j2_rev,
                    }),
                )
            }
        };

        let j_id = self.joints.len() as u32;
        let joint = Joint {
            body_a,
            body_b,
            collide_connected,
            island_flag: false,
            user_data,
            prev: NULL_IDX,
            next: self.joint_list,
            kind,
        };
        if self.joint_list != NULL_IDX {
            self.joints[self.joint_list as usize].prev = j_id;
        }
        self.joint_list = j_id;
        self.joints.push(joint);

        // Attach intrusive LIFO joint edges on body_a and body_b (matching Box2DWeb b2World.CreateJoint).
        let je_a = self.joint_edges.len() as u32;
        let old_ja = self.bodies[body_a as usize].joint_list;
        self.joint_edges.push(JointEdge {
            other: body_b,
            joint: j_id,
            prev: NULL_IDX,
            next: old_ja,
        });
        if old_ja != NULL_IDX {
            self.joint_edges[old_ja as usize].prev = je_a;
        }
        self.bodies[body_a as usize].joint_list = je_a;

        let je_b = self.joint_edges.len() as u32;
        let old_jb = self.bodies[body_b as usize].joint_list;
        self.joint_edges.push(JointEdge {
            other: body_a,
            joint: j_id,
            prev: NULL_IDX,
            next: old_jb,
        });
        if old_jb != NULL_IDX {
            self.joint_edges[old_jb as usize].prev = je_b;
        }
        self.bodies[body_b as usize].joint_list = je_b;
        j_id
    }

    pub fn should_collide_bodies(&self, body_a: u32, body_b: u32) -> bool {
        if body_a == body_b {
            return false;
        }
        if !self.bodies[body_a as usize].should_collide(&self.bodies[body_b as usize]) {
            return false;
        }
        let mut je_id = self.bodies[body_a as usize].joint_list;
        while je_id != NULL_IDX {
            let je = &self.joint_edges[je_id as usize];
            if je.other == body_b && !self.joints[je.joint as usize].collide_connected {
                return false;
            }
            je_id = je.next;
        }
        true
    }

    fn add_pair(&mut self, fixture_a: u32, fixture_b: u32) {
        let ba = self.fixtures[fixture_a as usize].body;
        let bb = self.fixtures[fixture_b as usize].body;
        if ba == bb {
            return;
        }

        if !self.should_collide_bodies(ba, bb) {
            return;
        }
        if !self.fixtures[fixture_a as usize]
            .filter
            .should_collide(&self.fixtures[fixture_b as usize].filter)
        {
            return;
        }

        // Check existing contact between these two fixtures.
        let mut edge_id = self.bodies[bb as usize].contact_list;
        while edge_id != NULL_IDX {
            let edge = &self.contact_edges[edge_id as usize];
            if edge.other == ba {
                let c = &self.contacts[edge.contact as usize];
                if (c.fixture_a == fixture_a && c.fixture_b == fixture_b)
                    || (c.fixture_a == fixture_b && c.fixture_b == fixture_a)
                {
                    return;
                }
            }
            edge_id = edge.next;
        }

        let c_id = self.contacts.len() as u32;
        let mut contact = Contact::new(
            fixture_a,
            fixture_b,
            &self.fixtures[fixture_a as usize],
            &self.fixtures[fixture_b as usize],
            &self.shapes,
        );
        contact.prev = NULL_IDX;
        contact.next = self.contact_list;
        if self.contact_list != NULL_IDX {
            self.contacts[self.contact_list as usize].prev = c_id;
        }
        self.contact_list = c_id;

        // Attach contact edges using the canonicalized (possibly swapped) contact endpoints.
        let (c_ba, c_bb) = (
            self.fixtures[contact.fixture_a as usize].body,
            self.fixtures[contact.fixture_b as usize].body,
        );
        let edge_a_idx = self.contact_edges.len() as u32;
        let old_a = self.bodies[c_ba as usize].contact_list;
        self.contact_edges.push(ContactEdge {
            other: c_bb,
            contact: c_id,
            prev: NULL_IDX,
            next: old_a,
        });
        if old_a != NULL_IDX {
            self.contact_edges[old_a as usize].prev = edge_a_idx;
        }
        self.bodies[c_ba as usize].contact_list = edge_a_idx;
        contact.edge_a_idx = edge_a_idx;

        let edge_b_idx = self.contact_edges.len() as u32;
        let old_b = self.bodies[c_bb as usize].contact_list;
        self.contact_edges.push(ContactEdge {
            other: c_ba,
            contact: c_id,
            prev: NULL_IDX,
            next: old_b,
        });
        if old_b != NULL_IDX {
            self.contact_edges[old_b as usize].prev = edge_b_idx;
        }
        self.bodies[c_bb as usize].contact_list = edge_b_idx;
        contact.edge_b_idx = edge_b_idx;

        self.contacts.push(contact);
    }

    pub fn find_new_contacts(&mut self) {
        let mut pending = std::mem::take(&mut self.pending_pairs);
        self.broad_phase.update_pairs_into(&mut pending);
        let mut i = 0;
        while i < pending.len() {
            let (a, b) = pending[i];
            self.add_pair(a, b);
            i += 1;
            while i < pending.len() {
                if pending[i] != (a, b) {
                    break;
                }
                i += 1;
            }
        }
        self.pending_pairs = pending;
    }

    fn collide_contacts(&mut self, listener: &mut dyn ContactListener) {
        let mut c_id = self.contact_list;
        while c_id != NULL_IDX {
            let next_c = self.contacts[c_id as usize].next;
            let (fa_id, fb_id) = {
                let c = &self.contacts[c_id as usize];
                (c.fixture_a, c.fixture_b)
            };
            let ba = self.fixtures[fa_id as usize].body;
            let bb = self.fixtures[fb_id as usize].body;

            let awake_a = self.bodies[ba as usize].is_awake()
                && self.bodies[ba as usize].body_type != BodyType::Static;
            let awake_b = self.bodies[bb as usize].is_awake()
                && self.bodies[bb as usize].body_type != BodyType::Static;
            if !awake_a && !awake_b {
                c_id = next_c;
                continue;
            }

            let proxy_a = self.fixtures[fa_id as usize].proxy_id;
            let proxy_b = self.fixtures[fb_id as usize].proxy_id;
            if !self.broad_phase.test_overlap(proxy_a, proxy_b) {
                if self.contacts[c_id as usize].is_touching() {
                    self.contacts[c_id as usize].flags &= !CONTACT_FLAG_TOUCHING;
                    listener.end_contact(
                        c_id,
                        fa_id,
                        fb_id,
                        ba,
                        bb,
                        self.bodies[ba as usize].user_data,
                        self.bodies[bb as usize].user_data,
                    );
                }
                c_id = next_c;
                continue;
            }

            self.contacts[c_id as usize].update(
                c_id,
                &self.fixtures,
                &self.shapes,
                &self.bodies,
                listener,
            );
            listener.drain_pending_forces(&mut self.pending_forces);
            if !self.pending_forces.is_empty() {
                for (target_b, power) in self.pending_forces.drain(..) {
                    let c = self.bodies[target_b as usize].get_world_center();
                    self.bodies[target_b as usize].apply_force(power, c);
                }
            }
            c_id = next_c;
        }
    }

    pub fn step(&mut self, dt: f64, velocity_iterations: usize, position_iterations: usize) {
        let mut noop = NoopContactListener;
        self.step_with_listener(dt, velocity_iterations, position_iterations, &mut noop);
    }

    pub fn step_with_listener(
        &mut self,
        dt: f64,
        velocity_iterations: usize,
        position_iterations: usize,
        listener: &mut dyn ContactListener,
    ) {
        self.find_new_contacts();
        self.collide_contacts(listener);

        if dt > 0.0 {
            let inv_dt = 1.0 / dt;
            let dt_ratio = self.inv_dt0 * dt;
            self.solve(dt, inv_dt, dt_ratio, velocity_iterations, position_iterations, listener);
            if self.continuous_physics {
                self.solve_toi(dt, velocity_iterations, position_iterations, listener);
            }
            self.inv_dt0 = inv_dt;
        }

        // Clear forces.
        for b in &mut self.bodies {
            b.force.set_zero();
            b.torque = 0.0;
        }
    }

    fn solve(
        &mut self,
        dt: f64,
        inv_dt: f64,
        dt_ratio: f64,
        velocity_iterations: usize,
        position_iterations: usize,
        listener: &mut dyn ContactListener,
    ) {
        for b in &mut self.bodies {
            b.flags &= !FLAG_ISLAND;
        }
        for c in &mut self.contacts {
            c.flags &= !CONTACT_FLAG_ISLAND;
        }
        for j in &mut self.joints {
            j.island_flag = false;
        }

        let mut seed_id = self.body_list;
        while seed_id != NULL_IDX {
            let seed = &self.bodies[seed_id as usize];
            if (seed.flags & FLAG_ISLAND) != 0
                || !seed.is_awake()
                || !seed.is_active()
                || seed.body_type == BodyType::Static
            {
                seed_id = seed.next;
                continue;
            }

            self.island_bodies.clear();
            self.island_contacts.clear();
            self.island_joints.clear();
            self.stack.clear();

            self.stack.push(seed_id);
            self.bodies[seed_id as usize].flags |= FLAG_ISLAND;

            while let Some(b_id) = self.stack.pop() {
                self.island_bodies.push(b_id);
                self.bodies[b_id as usize].flags |= FLAG_AWAKE;
                if self.bodies[b_id as usize].body_type == BodyType::Static {
                    continue;
                }

                // Traverse contact edges.
                let mut edge_id = self.bodies[b_id as usize].contact_list;
                while edge_id != NULL_IDX {
                    let (other, c_id, next_e) = {
                        let e = &self.contact_edges[edge_id as usize];
                        (e.other, e.contact, e.next)
                    };
                    let c = &self.contacts[c_id as usize];
                    if (c.flags & CONTACT_FLAG_ISLAND) == 0
                        && c.is_enabled()
                        && c.is_touching()
                        && (c.flags & CONTACT_FLAG_SENSOR) == 0
                    {
                        self.island_contacts.push(c_id);
                        self.contacts[c_id as usize].flags |= CONTACT_FLAG_ISLAND;
                        if (self.bodies[other as usize].flags & FLAG_ISLAND) == 0 {
                            self.stack.push(other);
                            self.bodies[other as usize].flags |= FLAG_ISLAND;
                        }
                    }
                    edge_id = next_e;
                }

                // Traverse intrusive per-body joint edges (exact Box2DWeb LIFO order).
                let mut je_id = self.bodies[b_id as usize].joint_list;
                while je_id != NULL_IDX {
                    let (other, j_id, next_je) = {
                        let je = &self.joint_edges[je_id as usize];
                        (je.other, je.joint, je.next)
                    };
                    if !self.joints[j_id as usize].island_flag && self.bodies[other as usize].is_active() {
                        self.island_joints.push(j_id);
                        self.joints[j_id as usize].island_flag = true;
                        if (self.bodies[other as usize].flags & FLAG_ISLAND) == 0 {
                            self.stack.push(other);
                            self.bodies[other as usize].flags |= FLAG_ISLAND;
                        }
                    }
                    je_id = next_je;
                }
            }

            self.solve_island(dt, inv_dt, dt_ratio, velocity_iterations, position_iterations, listener);

            // Static bodies can participate in multiple islands.
            for &b_id in &self.island_bodies {
                if self.bodies[b_id as usize].body_type == BodyType::Static {
                    self.bodies[b_id as usize].flags &= !FLAG_ISLAND;
                }
            }

            seed_id = self.bodies[seed_id as usize].next;
        }

        // Synchronize fixtures of awake non-static bodies (LIFO `body_list` order matching Box2DWeb).
        let mut b_id = self.body_list;
        while b_id != NULL_IDX {
            let next_b = self.bodies[b_id as usize].next;
            let b = &self.bodies[b_id as usize];
            if (b.flags & FLAG_ISLAND) == 0 || b.body_type == BodyType::Static {
                b_id = next_b;
                continue;
            }
            let xf1 = if b.sweep.a0 == b.sweep.a {
                let mut xf = b.xf;
                xf.position.x = b.sweep.c0.x
                    - (xf.r.col1.x * b.sweep.local_center.x
                        + xf.r.col2.x * b.sweep.local_center.y);
                xf.position.y = b.sweep.c0.y
                    - (xf.r.col1.y * b.sweep.local_center.x
                        + xf.r.col2.y * b.sweep.local_center.y);
                xf
            } else {
                let mut xf = b.xf;
                b.sweep.get_transform(&mut xf, 0.0);
                xf
            };
            let xf2 = b.xf;
            let mut f_id = b.fixture_list;
            while f_id != NULL_IDX {
                let shape_id = self.fixtures[f_id as usize].shape_id;
                let disp = self.fixtures[f_id as usize].synchronize_aabb(
                    &self.shapes[shape_id as usize],
                    &xf1,
                    &xf2,
                );
                let proxy = self.fixtures[f_id as usize].proxy_id;
                if proxy != NULL_IDX {
                    let aabb = self.fixtures[f_id as usize].aabb;
                    self.broad_phase.move_proxy(proxy, &aabb, disp);
                }
                f_id = self.fixtures[f_id as usize].next;
            }
            b_id = next_b;
        }
        self.find_new_contacts();
    }

    fn solve_island(
        &mut self,
        dt: f64,
        inv_dt: f64,
        dt_ratio: f64,
        velocity_iterations: usize,
        position_iterations: usize,
        listener: &mut dyn ContactListener,
    ) {
        // Fast path for free-flying bodies (0 contacts, 0 joints): skip solver boilerplate.
        if self.island_contacts.is_empty() && self.island_joints.is_empty() {
            for &b_id in &self.island_bodies {
                let b = &mut self.bodies[b_id as usize];
                if b.body_type == BodyType::Static {
                    continue;
                }
                if b.body_type == BodyType::Dynamic {
                    b.linear_velocity.x += dt * (self.gravity.x + b.inv_mass * b.force.x);
                    b.linear_velocity.y += dt * (self.gravity.y + b.inv_mass * b.force.y);
                    b.angular_velocity += dt * b.inv_i * b.torque;

                    let ld = b2_clamp(1.0 - dt * b.linear_damping, 0.0, 1.0);
                    let ad = b2_clamp(1.0 - dt * b.angular_damping, 0.0, 1.0);
                    b.linear_velocity.x *= ld;
                    b.linear_velocity.y *= ld;
                    b.angular_velocity *= ad;
                }

                let tx = dt * b.linear_velocity.x;
                let ty = dt * b.linear_velocity.y;
                if tx * tx + ty * ty > MAX_TRANSLATION_SQUARED {
                    b.linear_velocity.normalize();
                    b.linear_velocity.x *= MAX_TRANSLATION * inv_dt;
                    b.linear_velocity.y *= MAX_TRANSLATION * inv_dt;
                }
                let rot = dt * b.angular_velocity;
                if rot * rot > MAX_ROTATION_SQUARED {
                    if b.angular_velocity < 0.0 {
                        b.angular_velocity = -MAX_ROTATION * inv_dt;
                    } else {
                        b.angular_velocity = MAX_ROTATION * inv_dt;
                    }
                }

                b.sweep.c0 = b.sweep.c;
                b.sweep.a0 = b.sweep.a;
                b.sweep.c.x += dt * b.linear_velocity.x;
                b.sweep.c.y += dt * b.linear_velocity.y;
                b.sweep.a += dt * b.angular_velocity;
                b.synchronize_transform();
            }

            if self.allow_sleep {
                let mut min_sleep = f64::MAX;
                let lin_tol_sq = LINEAR_SLEEP_TOLERANCE * LINEAR_SLEEP_TOLERANCE;
                for &b_id in &self.island_bodies {
                    let b = &mut self.bodies[b_id as usize];
                    if b.body_type == BodyType::Static {
                        continue;
                    }
                    if (b.flags & FLAG_ACTIVE) == 0
                        || !b.is_sleeping_allowed()
                        || b.angular_velocity.abs() > ANGULAR_SLEEP_TOLERANCE
                        || b.linear_velocity.length_squared() > lin_tol_sq
                    {
                        b.sleep_time = 0.0;
                        min_sleep = 0.0;
                    } else {
                        b.sleep_time += dt;
                        min_sleep = min_sleep.min(b.sleep_time);
                    }
                }
                if min_sleep >= TIME_TO_SLEEP {
                    for &b_id in &self.island_bodies {
                        self.bodies[b_id as usize].set_awake(false);
                    }
                }
            }
            return;
        }

        // 1. Integrate velocities and apply damping.
        for &b_id in &self.island_bodies {
            let b = &mut self.bodies[b_id as usize];
            if b.body_type != BodyType::Dynamic {
                continue;
            }
            b.linear_velocity.x += dt * (self.gravity.x + b.inv_mass * b.force.x);
            b.linear_velocity.y += dt * (self.gravity.y + b.inv_mass * b.force.y);
            b.angular_velocity += dt * b.inv_i * b.torque;

            let ld = b2_clamp(1.0 - dt * b.linear_damping, 0.0, 1.0);
            let ad = b2_clamp(1.0 - dt * b.angular_damping, 0.0, 1.0);
            b.linear_velocity.x *= ld;
            b.linear_velocity.y *= ld;
            b.angular_velocity *= ad;
        }

        // 2. Initialize contact solver & warm start.
        self.contact_solver.initialize(
            dt,
            &self.island_contacts,
            &self.contacts,
            &self.fixtures,
            &self.shapes,
            &self.bodies,
        );
        if self.warm_starting {
            self.contact_solver.warm_start(&mut self.bodies, dt_ratio);
        }

        // 3. Initialize joints.
        for &j_id in &self.island_joints {
            self.joints[j_id as usize].init_velocity_constraints(&mut self.bodies, dt, dt_ratio);
        }

        // 4. Solve velocity constraints.
        for _ in 0..velocity_iterations {
            for &j_id in &self.island_joints {
                self.joints[j_id as usize].solve_velocity_constraints(&mut self.bodies, dt);
            }
            self.contact_solver.solve_velocity_constraints(&mut self.bodies);
        }

        // 5. Store impulses for warm starting & emit PostSolve.
        self.contact_solver.finalize_velocity_constraints(&mut self.contacts);
        for cc in &self.contact_solver.constraints {
            let c = &self.contacts[cc.contact_idx as usize];
            let ba = self.fixtures[c.fixture_a as usize].body;
            let bb = self.fixtures[c.fixture_b as usize].body;
            let impulse = ContactImpulse {
                normal_impulses: [cc.points[0].normal_impulse, cc.points[1].normal_impulse],
                tangent_impulses: [cc.points[0].tangent_impulse, cc.points[1].tangent_impulse],
            };
            listener.post_solve(
                cc.contact_idx,
                c.fixture_a,
                c.fixture_b,
                self.bodies[ba as usize].user_data,
                self.bodies[bb as usize].user_data,
                &impulse,
            );
        }

        // 6. Integrate positions (clamping max translation/rotation).
        for &b_id in &self.island_bodies {
            let b = &mut self.bodies[b_id as usize];
            if b.body_type == BodyType::Static {
                continue;
            }
            let tx = dt * b.linear_velocity.x;
            let ty = dt * b.linear_velocity.y;
            if tx * tx + ty * ty > MAX_TRANSLATION_SQUARED {
                b.linear_velocity.normalize();
                b.linear_velocity.x *= MAX_TRANSLATION * inv_dt;
                b.linear_velocity.y *= MAX_TRANSLATION * inv_dt;
            }
            let rot = dt * b.angular_velocity;
            if rot * rot > MAX_ROTATION_SQUARED {
                if b.angular_velocity < 0.0 {
                    b.angular_velocity = -MAX_ROTATION * inv_dt;
                } else {
                    b.angular_velocity = MAX_ROTATION * inv_dt;
                }
            }

            b.sweep.c0 = b.sweep.c;
            b.sweep.a0 = b.sweep.a;
            b.sweep.c.x += dt * b.linear_velocity.x;
            b.sweep.c.y += dt * b.linear_velocity.y;
            b.sweep.a += dt * b.angular_velocity;
            b.synchronize_transform();
        }

        // 7. Solve position constraints.
        for _ in 0..position_iterations {
            let contacts_ok = self
                .contact_solver
                .solve_position_constraints(&mut self.bodies, CONTACT_BAUMGARTE);
            let mut joints_ok = true;
            for &j_id in &self.island_joints {
                if !self.joints[j_id as usize].solve_position_constraints(&mut self.bodies) {
                    joints_ok = false;
                }
            }
            if contacts_ok && joints_ok {
                break;
            }
        }

        // 8. Sleeping check.
        if self.allow_sleep {
            let mut min_sleep = f64::MAX;
            let lin_tol_sq = LINEAR_SLEEP_TOLERANCE * LINEAR_SLEEP_TOLERANCE;
            for &b_id in &self.island_bodies {
                let b = &mut self.bodies[b_id as usize];
                if b.body_type == BodyType::Static {
                    continue;
                }
                if (b.flags & FLAG_ACTIVE) == 0
                    || !b.is_sleeping_allowed()
                    || b.angular_velocity.abs() > ANGULAR_SLEEP_TOLERANCE
                    || b.linear_velocity.length_squared() > lin_tol_sq
                {
                    b.sleep_time = 0.0;
                    min_sleep = 0.0;
                } else {
                    b.sleep_time += dt;
                    min_sleep = min_sleep.min(b.sleep_time);
                }
            }
            if min_sleep >= TIME_TO_SLEEP {
                for &b_id in &self.island_bodies {
                    self.bodies[b_id as usize].set_awake(false);
                }
            }
        }
    }

    /// Continuous collision detection pass (`b2World.prototype.SolveTOI`).
    fn solve_toi(
        &mut self,
        dt: f64,
        velocity_iterations: usize,
        position_iterations: usize,
        listener: &mut dyn ContactListener,
    ) {
        for b in &mut self.bodies {
            b.flags &= !FLAG_ISLAND;
            b.sweep.t0 = 0.0;
        }
        for c in &mut self.contacts {
            c.flags &= !(CONTACT_FLAG_TOI | CONTACT_FLAG_ISLAND);
        }
        for j in &mut self.joints {
            j.island_flag = false;
        }

        let mut toi_output = TOIOutput::default();
        let mut queue = std::mem::take(&mut self.toi_queue);
        queue.clear();

        // Box2DWeb novak cap: break after 100 TOI iterations.
        for _ in 0..100 {
            let mut min_contact: u32 = NULL_IDX;
            let mut min_toi = 1.0f64;

            let mut c_id = self.contact_list;
            while c_id != NULL_IDX {
                let (flags, fa_id, fb_id, cached_toi, next_c) = {
                    let c = &self.contacts[c_id as usize];
                    (c.flags, c.fixture_a, c.fixture_b, c.toi, c.next)
                };
                if (flags & CONTACT_FLAG_SENSOR) != 0 || (flags & CONTACT_FLAG_ENABLED) == 0 {
                    c_id = next_c;
                    continue;
                }
                let fa = &self.fixtures[fa_id as usize];
                let fb = &self.fixtures[fb_id as usize];
                let ba = &self.bodies[fa.body as usize];
                let bb = &self.bodies[fb.body as usize];
                // b2Contact e_continuousFlag: true unless both bodies are non-bullet dynamic.
                let is_continuous = ba.body_type != BodyType::Dynamic
                    || ba.is_bullet()
                    || bb.body_type != BodyType::Dynamic
                    || bb.is_bullet();
                if !is_continuous {
                    c_id = next_c;
                    continue;
                }

                let toi = if (flags & CONTACT_FLAG_TOI) != 0 {
                    cached_toi
                } else {
                    if (ba.body_type != BodyType::Dynamic || !ba.is_awake())
                        && (bb.body_type != BodyType::Dynamic || !bb.is_awake())
                    {
                        c_id = next_c;
                        continue;
                    }
                    let ba_id = fa.body;
                    let bb_id = fb.body;
                    let mut t0 = self.bodies[ba_id as usize].sweep.t0;
                    if self.bodies[ba_id as usize].sweep.t0 < self.bodies[bb_id as usize].sweep.t0 {
                        t0 = self.bodies[bb_id as usize].sweep.t0;
                        self.bodies[ba_id as usize].sweep.advance(t0);
                    } else if self.bodies[bb_id as usize].sweep.t0 < self.bodies[ba_id as usize].sweep.t0 {
                        t0 = self.bodies[ba_id as usize].sweep.t0;
                        self.bodies[bb_id as usize].sweep.advance(t0);
                    }
                    let sweep_a = self.bodies[ba_id as usize].sweep;
                    let sweep_b = self.bodies[bb_id as usize].sweep;
                    let fa = &self.fixtures[fa_id as usize];
                    let fb = &self.fixtures[fb_id as usize];
                    let shape_proxy_a =
                        crate::collision::distance::ShapeProxy::from_shape(&self.shapes[fa.shape_id as usize]);
                    let shape_proxy_b =
                        crate::collision::distance::ShapeProxy::from_shape(&self.shapes[fb.shape_id as usize]);
                    crate::collision::toi::time_of_impact_ref(
                        &mut toi_output,
                        shape_proxy_a,
                        shape_proxy_b,
                        sweep_a,
                        sweep_b,
                    );
                    let mut computed = toi_output.t;
                    if computed > 0.0 && computed < 1.0 {
                        computed = (1.0 - computed) * t0 + computed;
                        if computed > 1.0 {
                            computed = 1.0;
                        }
                    }
                    let c_mut = &mut self.contacts[c_id as usize];
                    c_mut.toi = computed;
                    c_mut.flags |= CONTACT_FLAG_TOI;
                    computed
                };

                if f64::MIN_POSITIVE < toi && toi < min_toi {
                    min_contact = c_id;
                    min_toi = toi;
                }
                c_id = next_c;
            }

            if min_contact == NULL_IDX || 1.0 - 100.0 * f64::MIN_POSITIVE < min_toi {
                break;
            }

            let (fa_id, fb_id) = {
                let c = &self.contacts[min_contact as usize];
                (c.fixture_a, c.fixture_b)
            };
            let ba_id = self.fixtures[fa_id as usize].body;
            let bb_id = self.fixtures[fb_id as usize].body;
            let backup_a = self.bodies[ba_id as usize].sweep;
            let backup_b = self.bodies[bb_id as usize].sweep;

            self.bodies[ba_id as usize].advance(min_toi);
            self.bodies[bb_id as usize].advance(min_toi);
            self.contacts[min_contact as usize].update(
                min_contact,
                &self.fixtures,
                &self.shapes,
                &self.bodies,
                listener,
            );
            listener.drain_pending_forces(&mut self.pending_forces);
            if !self.pending_forces.is_empty() {
                for (target_b, power) in self.pending_forces.drain(..) {
                    let c = self.bodies[target_b as usize].get_world_center();
                    self.bodies[target_b as usize].apply_force(power, c);
                }
            }
            self.contacts[min_contact as usize].flags &= !CONTACT_FLAG_TOI;
            let mc = &self.contacts[min_contact as usize];
            if mc.is_sensor() || !mc.is_enabled() {
                self.bodies[ba_id as usize].sweep = backup_a;
                self.bodies[bb_id as usize].sweep = backup_b;
                self.bodies[ba_id as usize].synchronize_transform();
                self.bodies[bb_id as usize].synchronize_transform();
                continue;
            }
            if !mc.is_touching() {
                continue;
            }

            // Build TOI island with FIFO queue matching Box2DWeb b2World.SolveTOI.
            let seed = if self.bodies[ba_id as usize].body_type == BodyType::Dynamic {
                ba_id
            } else {
                bb_id
            };
            self.island_bodies.clear();
            self.island_contacts.clear();
            self.island_joints.clear();
            queue.clear();
            let mut q_start = 0usize;
            queue.push(seed);
            self.bodies[seed as usize].flags |= FLAG_ISLAND;

            while q_start < queue.len() {
                let b_id = queue[q_start];
                q_start += 1;
                self.island_bodies.push(b_id);
                if !self.bodies[b_id as usize].is_awake() {
                    self.bodies[b_id as usize].set_awake(true);
                }
                if self.bodies[b_id as usize].body_type != BodyType::Dynamic {
                    continue;
                }

                let mut edge_id = self.bodies[b_id as usize].contact_list;
                while edge_id != NULL_IDX {
                    let (other, c_id, next_e) = {
                        let e = &self.contact_edges[edge_id as usize];
                        (e.other, e.contact, e.next)
                    };
                    if self.island_contacts.len() == MAX_TOI_CONTACTS_PER_ISLAND {
                        break;
                    }
                    let c = &self.contacts[c_id as usize];
                    if (c.flags & CONTACT_FLAG_ISLAND) == 0
                        && !c.is_sensor()
                        && c.is_enabled()
                        && c.is_touching()
                    {
                        self.island_contacts.push(c_id);
                        self.contacts[c_id as usize].flags |= CONTACT_FLAG_ISLAND;
                        if (self.bodies[other as usize].flags & FLAG_ISLAND) == 0 {
                            if self.bodies[other as usize].body_type != BodyType::Static {
                                self.bodies[other as usize].advance(min_toi);
                                self.bodies[other as usize].set_awake(true);
                            }
                            queue.push(other);
                            self.bodies[other as usize].flags |= FLAG_ISLAND;
                        }
                    }
                    edge_id = next_e;
                }

                let mut je_id = self.bodies[b_id as usize].joint_list;
                while je_id != NULL_IDX {
                    let (other, j_id, next_je) = {
                        let je = &self.joint_edges[je_id as usize];
                        (je.other, je.joint, je.next)
                    };
                    if self.island_joints.len() == MAX_TOI_JOINTS_PER_ISLAND {
                        je_id = next_je;
                        continue;
                    }
                    if !self.joints[j_id as usize].island_flag && self.bodies[other as usize].is_active() {
                        self.island_joints.push(j_id);
                        self.joints[j_id as usize].island_flag = true;
                        if (self.bodies[other as usize].flags & FLAG_ISLAND) == 0 {
                            if self.bodies[other as usize].body_type != BodyType::Static {
                                self.bodies[other as usize].advance(min_toi);
                                self.bodies[other as usize].set_awake(true);
                            }
                            queue.push(other);
                            self.bodies[other as usize].flags |= FLAG_ISLAND;
                        }
                    }
                    je_id = next_je;
                }
            }

            let sub_dt = (1.0 - min_toi) * dt;
            let sub_inv_dt = 1.0 / sub_dt;
            self.solve_toi_island(sub_dt, sub_inv_dt, velocity_iterations, position_iterations, listener);

            for i in 0..self.island_bodies.len() {
                let b_id = self.island_bodies[i];
                self.bodies[b_id as usize].flags &= !FLAG_ISLAND;
                if !self.bodies[b_id as usize].is_awake()
                    || self.bodies[b_id as usize].body_type != BodyType::Dynamic
                {
                    continue;
                }
                let (xf1, xf2, mut f_id, mut edge_id) = {
                    let b = &self.bodies[b_id as usize];
                    let mut x1 = b.xf;
                    b.sweep.get_transform(&mut x1, 0.0);
                    (x1, b.xf, b.fixture_list, b.contact_list)
                };
                while f_id != NULL_IDX {
                    let shape_id = self.fixtures[f_id as usize].shape_id;
                    let disp = self.fixtures[f_id as usize].synchronize_aabb(
                        &self.shapes[shape_id as usize],
                        &xf1,
                        &xf2,
                    );
                    let proxy = self.fixtures[f_id as usize].proxy_id;
                    if proxy != NULL_IDX {
                        let aabb = self.fixtures[f_id as usize].aabb;
                        self.broad_phase.move_proxy(proxy, &aabb, disp);
                    }
                    f_id = self.fixtures[f_id as usize].next;
                }
                while edge_id != NULL_IDX {
                    let (c_id, next_e) = {
                        let e = &self.contact_edges[edge_id as usize];
                        (e.contact, e.next)
                    };
                    self.contacts[c_id as usize].flags &= !CONTACT_FLAG_TOI;
                    edge_id = next_e;
                }
            }
            for &c_id in &self.island_contacts {
                self.contacts[c_id as usize].flags &= !(CONTACT_FLAG_TOI | CONTACT_FLAG_ISLAND);
            }
            for &j_id in &self.island_joints {
                self.joints[j_id as usize].island_flag = false;
            }
            self.find_new_contacts();
        }

        self.toi_queue = queue;
    }

    fn solve_toi_island(
        &mut self,
        sub_dt: f64,
        sub_inv_dt: f64,
        velocity_iterations: usize,
        position_iterations: usize,
        listener: &mut dyn ContactListener,
    ) {
        self.contact_solver.initialize(
            sub_dt,
            &self.island_contacts,
            &self.contacts,
            &self.fixtures,
            &self.shapes,
            &self.bodies,
        );
        for &j_id in &self.island_joints {
            self.joints[j_id as usize].init_velocity_constraints(&mut self.bodies, sub_dt, 0.0);
        }
        for _ in 0..velocity_iterations {
            self.contact_solver.solve_velocity_constraints(&mut self.bodies);
            for &j_id in &self.island_joints {
                self.joints[j_id as usize].solve_velocity_constraints(&mut self.bodies, sub_dt);
            }
        }
        for &b_id in &self.island_bodies {
            let b = &mut self.bodies[b_id as usize];
            if b.body_type == BodyType::Static {
                continue;
            }
            let tx = sub_dt * b.linear_velocity.x;
            let ty = sub_dt * b.linear_velocity.y;
            if tx * tx + ty * ty > MAX_TRANSLATION_SQUARED {
                b.linear_velocity.normalize();
                b.linear_velocity.x *= MAX_TRANSLATION * sub_inv_dt;
                b.linear_velocity.y *= MAX_TRANSLATION * sub_inv_dt;
            }
            let rot = sub_dt * b.angular_velocity;
            if rot * rot > MAX_ROTATION_SQUARED {
                if b.angular_velocity < 0.0 {
                    b.angular_velocity = -MAX_ROTATION * sub_inv_dt;
                } else {
                    b.angular_velocity = MAX_ROTATION * sub_inv_dt;
                }
            }
            b.sweep.c0 = b.sweep.c;
            b.sweep.a0 = b.sweep.a;
            b.sweep.c.x += sub_dt * b.linear_velocity.x;
            b.sweep.c.y += sub_dt * b.linear_velocity.y;
            b.sweep.a += sub_dt * b.angular_velocity;
            b.synchronize_transform();
        }
        const K_TOI_BAUMGARTE: f64 = 0.75;
        for _ in 0..position_iterations {
            let contacts_ok = self
                .contact_solver
                .solve_position_constraints(&mut self.bodies, K_TOI_BAUMGARTE);
            let mut joints_ok = true;
            for &j_id in &self.island_joints {
                if !self.joints[j_id as usize].solve_position_constraints(&mut self.bodies) {
                    joints_ok = false;
                }
            }
            if contacts_ok && joints_ok {
                break;
            }
        }
        for cc in &self.contact_solver.constraints {
            let c = &self.contacts[cc.contact_idx as usize];
            let ba = self.fixtures[c.fixture_a as usize].body;
            let bb = self.fixtures[c.fixture_b as usize].body;
            let impulse = ContactImpulse {
                normal_impulses: [cc.points[0].normal_impulse, cc.points[1].normal_impulse],
                tangent_impulses: [cc.points[0].tangent_impulse, cc.points[1].tangent_impulse],
            };
            listener.post_solve(
                cc.contact_idx,
                c.fixture_a,
                c.fixture_b,
                self.bodies[ba as usize].user_data,
                self.bodies[bb as usize].user_data,
                &impulse,
            );
        }
    }

    pub fn query_aabb<F: FnMut(u32) -> bool>(&self, aabb: &AABB, mut callback: F) {
        self.broad_phase.query(aabb, |fixture_id| callback(fixture_id));
    }

    pub fn ray_cast<F: FnMut(u32, Vec2, Vec2, f64) -> f64>(
        &self,
        point1: Vec2,
        point2: Vec2,
        mut callback: F,
    ) {
        let input = RayCastInput {
            p1: point1,
            p2: point2,
            max_fraction: 1.0,
        };
        self.broad_phase.ray_cast(&input, |sub_input, fixture_id| {
            let f = &self.fixtures[fixture_id as usize];
            let xf = &self.bodies[f.body as usize].xf;
            let mut output = RayCastOutput::default();
            if !f.ray_cast(&self.shapes[f.shape_id as usize], &mut output, sub_input, xf) {
                return sub_input.max_fraction;
            }
            let frac = output.fraction;
            let hit_point = Vec2::new(
                (1.0 - frac) * point1.x + frac * point2.x,
                (1.0 - frac) * point1.y + frac * point2.y,
            );
            callback(fixture_id, hit_point, output.normal, frac)
        });
    }
}
