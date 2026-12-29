use bonk_box2d::collision::shapes::compute_centroid;
use bonk_box2d::{
    b2_clamp, mix_friction, mix_restitution, Body, BodyDef, BodyType, CircleShape, Contact,
    ContactImpulse, ContactListener, DistanceJointDef, DynamicTreeBroadPhase, FilterData, Fixture,
    FixtureDef, GearJointDef, JointDef, MassData, NoopContactListener, PolygonShape,
    PrismaticJointDef, RevoluteJointDef, Shape, Transform, Vec2, World, AABB,
    DISC_FRICTION_SENTINEL, VELOCITY_THRESHOLD,
};

#[derive(Default)]
struct RecordingListener {
    begins: usize,
    ends: usize,
    post_solves: usize,
    max_normal_impulse: f64,
}

impl ContactListener for RecordingListener {
    fn begin_contact(&mut self, _: u32, _: u32, _: u32, _: u32, _: u32, _: u64, _: u64, _: u64, _: u64) -> bool {
        self.begins += 1;
        true
    }
    fn end_contact(&mut self, _: u32, _: u32, _: u32, _: u32, _: u32, _: u64, _: u64) {
        self.ends += 1;
    }
    fn post_solve(&mut self, _: u32, _: u32, _: u32, _: u64, _: u64, impulse: &ContactImpulse) {
        self.post_solves += 1;
        if impulse.normal_impulses[0] > self.max_normal_impulse {
            self.max_normal_impulse = impulse.normal_impulses[0];
        }
    }
}

fn make_box_fixture(hx: f64, hy: f64, density: f64, friction: f64, restitution: f64) -> FixtureDef {
    let mut poly = PolygonShape::new();
    poly.set_as_box(hx, hy);
    FixtureDef {
        shape: Shape::Polygon(poly),
        density,
        friction,
        restitution,
        ..Default::default()
    }
}

#[test]
fn gj_modified_settings_and_mixing() {
    assert_eq!(VELOCITY_THRESHOLD, 0.0001);
    assert_eq!(mix_friction(DISC_FRICTION_SENTINEL, 0.5), 0.0);
    assert_eq!(mix_friction(DISC_FRICTION_SENTINEL, -0.8), 0.4);
    assert_eq!(mix_friction(0.5, DISC_FRICTION_SENTINEL), 0.0);
    assert_eq!(mix_friction(-0.6, DISC_FRICTION_SENTINEL), 0.3);
    assert!((mix_friction(-0.4, 0.9) - 0.6).abs() < 1e-12);

    assert_eq!(mix_restitution(0.8, 0.5), 0.8);
    assert!((mix_restitution(-0.3, 0.9) - 0.6).abs() < 1e-12);
    assert_eq!(mix_restitution(-1.2, 0.5), 0.0);
}

#[test]
fn circle_drops_and_bounces_on_static_box() {
    let mut world = World::new(Vec2::new(0.0, 20.0), false);
    let ground = world.create_body(&BodyDef {
        body_type: BodyType::Static,
        position: Vec2::new(0.0, 10.0),
        ..Default::default()
    });
    world.create_fixture(ground, &make_box_fixture(20.0, 1.0, 0.0, 0.5, 0.8));

    let disc = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(0.0, 0.0),
        bullet: true,
        ..Default::default()
    });
    world.create_fixture(
        disc,
        &FixtureDef {
            shape: Shape::Circle(CircleShape::new(1.0)),
            density: 1.0 / std::f64::consts::PI,
            friction: DISC_FRICTION_SENTINEL,
            restitution: 0.95,
            ..Default::default()
        },
    );
    world.reset_mass_data(disc);

    let mut listener = RecordingListener::default();
    let mut max_y = 0.0f64;
    for _ in 0..90 {
        world.step_with_listener(1.0 / 30.0, 8, 3, &mut listener);
        let y = world.bodies[disc as usize].get_position().y;
        assert!(y.is_finite());
        assert!(y < 9.0, "disc tunneled through ground: y={y}");
        if y > max_y {
            max_y = y;
        }
    }
    assert!(max_y > 7.5, "disc should reach near the ground, max_y={max_y}");
    assert!(listener.begins >= 1, "expected at least one begin_contact");
    assert!(listener.post_solves >= 1, "expected at least one post_solve");
    assert!(listener.max_normal_impulse > 0.0);
}

#[test]
fn polygon_polygon_two_point_stack() {
    let mut world = World::new(Vec2::new(0.0, 20.0), false);
    let ground = world.create_body(&BodyDef {
        body_type: BodyType::Static,
        position: Vec2::new(0.0, 5.0),
        ..Default::default()
    });
    world.create_fixture(ground, &make_box_fixture(10.0, 1.0, 0.0, 0.6, 0.0));

    let box_id = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(0.0, 0.0),
        ..Default::default()
    });
    world.create_fixture(box_id, &make_box_fixture(1.0, 1.0, 1.0, 0.6, 0.0));
    world.reset_mass_data(box_id);

    for _ in 0..60 {
        world.step(1.0 / 30.0, 8, 3);
    }
    let pos = world.bodies[box_id as usize].get_position();
    assert!((pos.y - 3.0).abs() < 0.05, "box should rest near y=3.0, got {}", pos.y);
}

#[test]
fn distance_revolute_prismatic_and_gear_joints_run_and_constrain() {
    let mut world = World::new(Vec2::new(0.0, 20.0), false);
    let ground = world.create_body(&BodyDef {
        body_type: BodyType::Static,
        position: Vec2::new(0.0, 0.0),
        ..Default::default()
    });

    // Pendulum on distance joint
    let bob = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(5.0, 0.0),
        ..Default::default()
    });
    world.create_fixture(
        bob,
        &FixtureDef {
            shape: Shape::Circle(CircleShape::new(0.5)),
            density: 1.0,
            ..Default::default()
        },
    );
    world.reset_mass_data(bob);
    world.create_joint(&JointDef::Distance(DistanceJointDef {
        body_a: ground,
        body_b: bob,
        local_anchor_a: Vec2::ZERO,
        local_anchor_b: Vec2::ZERO,
        length: 5.0,
        frequency_hz: 0.0,
        damping_ratio: 0.0,
        ..Default::default()
    }));

    // Revolute joint with motor
    let wheel1 = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(-10.0, 0.0),
        ..Default::default()
    });
    world.create_fixture(wheel1, &make_box_fixture(1.0, 1.0, 1.0, 0.5, 0.0));
    world.reset_mass_data(wheel1);
    let j1 = world.create_joint(&JointDef::Revolute(RevoluteJointDef {
        body_a: wheel1,
        body_b: ground,
        local_anchor_a: Vec2::ZERO,
        local_anchor_b: Vec2::new(-10.0, 0.0),
        enable_motor: true,
        motor_speed: 2.0,
        max_motor_torque: 50.0,
        ..Default::default()
    }));

    // Second revolute + gear joint
    let wheel2 = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(-6.0, 0.0),
        ..Default::default()
    });
    world.create_fixture(wheel2, &make_box_fixture(1.0, 1.0, 1.0, 0.5, 0.0));
    world.reset_mass_data(wheel2);
    let j2 = world.create_joint(&JointDef::Revolute(RevoluteJointDef {
        body_a: wheel2,
        body_b: ground,
        local_anchor_a: Vec2::ZERO,
        local_anchor_b: Vec2::new(-6.0, 0.0),
        ..Default::default()
    }));
    world.create_joint(&JointDef::Gear(GearJointDef {
        body_a: wheel1,
        body_b: wheel2,
        collide_connected: false,
        joint1: j1,
        joint2: j2,
        ratio: 1.0,
        user_data: 0,
    }));

    // Prismatic slider
    let slider = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(10.0, 0.0),
        ..Default::default()
    });
    world.create_fixture(slider, &make_box_fixture(1.0, 0.5, 1.0, 0.5, 0.0));
    world.reset_mass_data(slider);
    world.create_joint(&JointDef::Prismatic(PrismaticJointDef {
        body_a: ground,
        body_b: slider,
        local_anchor_a: Vec2::new(10.0, 0.0),
        local_anchor_b: Vec2::ZERO,
        local_axis_a: Vec2::new(0.0, 1.0),
        enable_limit: true,
        lower_translation: 0.0,
        upper_translation: 3.0,
        ..Default::default()
    }));

    for _ in 0..45 {
        world.step(1.0 / 30.0, 8, 3);
    }

    let bob_pos = world.bodies[bob as usize].get_position();
    assert!((bob_pos.length() - 5.0).abs() < 0.05, "distance joint violated: len={}", bob_pos.length());

    let slider_pos = world.bodies[slider as usize].get_position();
    assert!((slider_pos.x - 10.0).abs() < 0.05, "prismatic drifted in x: {}", slider_pos.x);
    assert!(slider_pos.y <= 3.1, "prismatic exceeded upper limit: {}", slider_pos.y);

    assert!(world.bodies[wheel1 as usize].get_angle().abs() > 0.1, "motorized wheel should rotate");
}

#[test]
fn query_aabb_and_ray_cast_hit_fixtures() {
    let mut world = World::new(Vec2::ZERO, false);
    let b = world.create_body(&BodyDef {
        body_type: BodyType::Static,
        position: Vec2::new(5.0, 0.0),
        ..Default::default()
    });
    let f = world.create_fixture(
        b,
        &FixtureDef {
            shape: Shape::Circle(CircleShape::new(1.5)),
            ..Default::default()
        },
    );

    let mut hits = Vec::new();
    world.query_aabb(&AABB::new(Vec2::new(3.0, -2.0), Vec2::new(7.0, 2.0)), |id| {
        hits.push(id);
        true
    });
    assert_eq!(hits, vec![f]);

    let mut ray_hit: Option<(u32, Vec2)> = None;
    world.ray_cast(Vec2::new(0.0, 0.0), Vec2::new(10.0, 0.0), |id, p, _n, frac| {
        ray_hit = Some((id, p));
        frac
    });
    let (hit_id, hit_pt) = ray_hit.expect("ray should hit circle");
    assert_eq!(hit_id, f);
    assert!((hit_pt.x - 3.5).abs() < 1e-6);
}

#[test]
fn arena_reset_and_reuse_produces_identical_results() {
    let mut world = World::new(Vec2::new(0.0, 20.0), false);
    let run_once = |w: &mut World| -> (f64, f64) {
        w.reset(Vec2::new(0.0, 20.0));
        let ground = w.create_body(&BodyDef {
            body_type: BodyType::Static,
            position: Vec2::new(0.0, 6.0),
            ..Default::default()
        });
        w.create_fixture(ground, &make_box_fixture(10.0, 1.0, 0.0, 0.5, 0.5));
        let d = w.create_body(&BodyDef {
            body_type: BodyType::Dynamic,
            position: Vec2::new(1.0, 0.0),
            ..Default::default()
        });
        w.create_fixture(
            d,
            &FixtureDef {
                shape: Shape::Circle(CircleShape::new(1.0)),
                density: 1.0 / std::f64::consts::PI,
                restitution: 0.9,
                ..Default::default()
            },
        );
        w.reset_mass_data(d);
        for _ in 0..30 {
            w.step(1.0 / 30.0, 8, 3);
        }
        let p = w.bodies[d as usize].get_position();
        (p.x, p.y)
    };

    let (x1, y1) = run_once(&mut world);
    let (x2, y2) = run_once(&mut world);
    assert_eq!(x1.to_bits(), x2.to_bits());
    assert_eq!(y1.to_bits(), y2.to_bits());
}

#[test]
fn b2_clamp_and_negative_motor_force_do_not_panic() {
    // Matches Box2DWeb 2.1alpha `b2Math.Clamp` (`box2d.ts:4085`) when `low > high`.
    assert_eq!(b2_clamp(0.0, 0.5, -0.5), 0.5);
    assert_eq!(b2_clamp(1.0, 0.5, -0.5), -0.5);
    assert!(b2_clamp(f64::NAN, -1.0, 1.0).is_nan());

    let mut world = World::new(Vec2::new(0.0, 20.0), false);
    let ground = world.create_body(&BodyDef {
        body_type: BodyType::Static,
        ..Default::default()
    });
    let dyn_b = world.create_body(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(10.0, 10.0),
        ..Default::default()
    });
    world.create_fixture(
        dyn_b,
        &FixtureDef {
            shape: Shape::Circle(CircleShape::new(1.0)),
            density: 1.0,
            ..Default::default()
        },
    );
    world.reset_mass_data(dyn_b);
    world.create_joint(&JointDef::Prismatic(PrismaticJointDef {
        body_a: dyn_b,
        body_b: ground,
        local_anchor_a: Vec2::ZERO,
        local_anchor_b: Vec2::new(10.0, 10.0),
        local_axis_a: Vec2::new(0.0, 1.0),
        reference_angle: 0.0,
        enable_limit: true,
        lower_translation: -3.625,
        upper_translation: 3.625,
        enable_motor: true,
        motor_speed: 0.0,
        max_motor_force: -15.625,
        collide_connected: false,
        user_data: 0,
    }));
    world.step(1.0 / 30.0, 2, 6);
    assert!(world.bodies[dyn_b as usize].get_position().y.is_finite());
}

#[test]
fn negative_area_polygon_computes_true_centroid_matching_box2dweb() {
    // Reversed (negative signed area in Y-down) triangle shifted away from origin.
    let verts = [
        Vec2::new(10.0, 10.0),
        Vec2::new(10.0, 14.0),
        Vec2::new(13.0, 10.0),
    ];
    let c = compute_centroid(&verts);
    assert!((c.x - 11.0).abs() < 1e-12, "unexpected centroid x={}", c.x);
    assert!((c.y - (34.0 / 3.0)).abs() < 1e-12, "unexpected centroid y={}", c.y);

    let mut poly = PolygonShape::new();
    poly.set_as_array(&verts);
    let mut md = MassData::default();
    poly.compute_mass(&mut md, 1.0);
    assert!(md.mass < 0.0, "expected negative signed mass, got {}", md.mass);
    assert_eq!(md.center.x.to_bits(), c.x.to_bits());
    assert_eq!(md.center.y.to_bits(), c.y.to_bits());
}

#[test]
fn polygon_compute_aabb_matches_box2dweb_parenthesization() {
    let mut poly = PolygonShape::new();
    poly.set_as_oriented_box(0.5625, 0.125, Vec2::new(-1.125, 0.0), 1.5707963267948966);
    let mut xf = Transform::default();
    xf.position.set(28.01431106631282, 22.7586333341263);
    xf.r.set_angle(63.033832682434586);

    let mut aabb = AABB::default();
    poly.compute_aabb(&mut aabb, &xf);

    let col1 = xf.r.col1;
    let col2 = xf.r.col2;
    let v0 = poly.m_vertices[0];
    let mut lx = xf.position.x + (col1.x * v0.x + col2.x * v0.y);
    let mut ly = xf.position.y + (col1.y * v0.x + col2.y * v0.y);
    let mut ux = lx;
    let mut uy = ly;
    for v in &poly.m_vertices[1..] {
        let vx = xf.position.x + (col1.x * v.x + col2.x * v.y);
        let vy = xf.position.y + (col1.y * v.x + col2.y * v.y);
        lx = lx.min(vx);
        ly = ly.min(vy);
        ux = ux.max(vx);
        uy = uy.max(vy);
    }
    assert_eq!(aabb.lower_bound.x.to_bits(), (lx - poly.m_radius).to_bits());
    assert_eq!(aabb.lower_bound.y.to_bits(), (ly - poly.m_radius).to_bits());
    assert_eq!(aabb.upper_bound.x.to_bits(), (ux + poly.m_radius).to_bits());
    assert_eq!(aabb.upper_bound.y.to_bits(), (uy + poly.m_radius).to_bits());
}

#[test]
fn contact_update_skips_evaluate_when_tight_aabbs_do_not_overlap() {
    let shape = Shape::Circle(CircleShape::new(1.0));
    let shapes = [shape];
    let body_a = Body::new(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(0.0, 0.0),
        ..Default::default()
    });
    let body_b = Body::new(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(0.5, 0.0),
        ..Default::default()
    });
    let bodies = [body_a, body_b];

    let mut fa = Fixture::new(0, 0, 1.0, 0.5, 0.5, false, FilterData::default(), 0, u32::MAX);
    let mut fb = Fixture::new(1, 0, 1.0, 0.5, 0.5, false, FilterData::default(), 0, u32::MAX);
    // Intentionally place stale non-overlapping tight AABBs while body transforms overlap.
    fa.aabb = AABB::new(Vec2::new(-10.0, -10.0), Vec2::new(-8.0, -8.0));
    fb.aabb = AABB::new(Vec2::new(8.0, 8.0), Vec2::new(10.0, 10.0));
    let fixtures = [fa, fb];

    let mut contact = Contact::new(0, 1, &fixtures[0], &fixtures[1], &shapes);
    let mut listener = NoopContactListener;
    contact.update(0, &fixtures, &shapes, &bodies, &mut listener);
    assert_eq!(contact.manifold.m_point_count, 0);
    assert!(!contact.is_touching());
}

#[test]
fn set_mass_data_computed_preserves_center_sum_when_mass_non_positive() {
    let mut body = Body::new(&BodyDef {
        body_type: BodyType::Dynamic,
        position: Vec2::new(96.04516382886463, 30.4596702908827),
        ..Default::default()
    });
    let center_sum = Vec2::new(-0.000010242845934626779, -0.0000068166105482380356);
    body.set_mass_data_computed(-0.00001157647819586009, center_sum, -0.00001936408870167499);
    assert_eq!(body.mass.to_bits(), 1.0f64.to_bits());
    assert_eq!(body.inv_mass.to_bits(), 1.0f64.to_bits());
    assert_eq!(body.sweep.local_center.x.to_bits(), center_sum.x.to_bits());
    assert_eq!(body.sweep.local_center.y.to_bits(), center_sum.y.to_bits());
}

#[test]
fn broadphase_dominant_body_fast_path_matches_exact_pairs() {
    let mut bp = DynamicTreeBroadPhase::new();
    // Two other bodies (user_data 100 and 101).
    bp.create_proxy_with_body(&AABB::new(Vec2::new(0.0, 0.0), Vec2::new(2.0, 2.0)), 100, 1, false);
    bp.create_proxy_with_body(&AABB::new(Vec2::new(1.5, 0.0), Vec2::new(3.5, 2.0)), 101, 2, false);
    // 20 fixtures on dominant body 3:
    //  - fx 0 overlaps only 100 (1 hit)
    //  - fx 1 overlaps both 100 and 101 (2 hits -> exact DFS fallback)
    //  - fx 2..20 overlap nothing (0 hits)
    bp.create_proxy_with_body(&AABB::new(Vec2::new(-1.0, 0.0), Vec2::new(0.5, 1.0)), 0, 3, false);
    bp.create_proxy_with_body(&AABB::new(Vec2::new(1.6, 0.0), Vec2::new(1.9, 1.0)), 1, 3, false);
    for i in 2..20u32 {
        let x = 20.0 + (i as f64) * 5.0;
        bp.create_proxy_with_body(&AABB::new(Vec2::new(x, 0.0), Vec2::new(x + 1.0, 1.0)), i, 3, false);
    }

    let mut pairs = Vec::new();
    bp.update_pairs(|a, b| pairs.push((a, b)));

    // fx 0 must pair only with 100; fx 1 must pair with both 100 and 101; fx 2..20 must produce none.
    assert!(pairs.contains(&(0, 100)));
    assert!(!pairs.iter().any(|&(a, b)| (a == 0 && b == 101) || (a >= 2 && a < 20)));
    assert!(pairs.contains(&(1, 100)));
    assert!(pairs.contains(&(1, 101)));
}
