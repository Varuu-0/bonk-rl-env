//! Collision manifolds, clipping, narrow-phase tests, and `test_overlap`.

use crate::collision::distance::{distance, DistanceInput, DistanceOutput, DistanceProxy, SimplexCache};
use crate::collision::shapes::{CircleShape, PolygonShape, Shape};
use crate::math::{dot_vv, mul_mv, mul_x, mul_xt, Transform, Vec2};
use crate::settings::MAX_MANIFOLD_POINTS;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ContactID {
    pub reference_edge: u8,
    pub incident_edge: u8,
    pub incident_vertex: u8,
    pub flip: u8,
}

impl ContactID {
    #[inline]
    pub fn key(&self) -> u32 {
        (self.reference_edge as u32)
            | ((self.incident_edge as u32) << 8)
            | ((self.incident_vertex as u32) << 16)
            | ((self.flip as u32) << 24)
    }
}

#[derive(Clone, Copy, Debug, Default)]
pub struct ManifoldPoint {
    pub local_point: Vec2,
    pub normal_impulse: f64,
    pub tangent_impulse: f64,
    pub id: ContactID,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ManifoldType {
    Circles = 1,
    FaceA = 2,
    FaceB = 4,
}

impl Default for ManifoldType {
    fn default() -> Self {
        Self::Circles
    }
}

#[derive(Clone, Debug, Default)]
pub struct Manifold {
    pub m_points: [ManifoldPoint; MAX_MANIFOLD_POINTS],
    pub m_local_plane_normal: Vec2,
    pub m_local_point: Vec2,
    pub m_type: ManifoldType,
    pub m_point_count: usize,
}

impl Manifold {
    pub fn reset(&mut self) {
        self.m_point_count = 0;
        self.m_local_plane_normal.set_zero();
        self.m_local_point.set_zero();
        for p in &mut self.m_points {
            p.local_point.set_zero();
            p.normal_impulse = 0.0;
            p.tangent_impulse = 0.0;
            p.id = ContactID::default();
        }
    }
}

#[derive(Clone, Copy, Debug, Default)]
pub struct WorldManifold {
    pub m_normal: Vec2,
    pub m_points: [Vec2; MAX_MANIFOLD_POINTS],
}

/// Matches `b2WorldManifold.Initialize`'s inline left-to-right transform order.
#[inline]
fn world_manifold_mul_x(xf: &Transform, v: Vec2) -> Vec2 {
    Vec2::new(
        xf.position.x + xf.r.col1.x * v.x + xf.r.col2.x * v.y,
        xf.position.y + xf.r.col1.y * v.x + xf.r.col2.y * v.y,
    )
}

impl WorldManifold {
    pub fn initialize(
        &mut self,
        manifold: &Manifold,
        xf_a: &Transform,
        radius_a: f64,
        xf_b: &Transform,
        radius_b: f64,
    ) {
        if manifold.m_point_count == 0 {
            return;
        }
        match manifold.m_type {
            ManifoldType::Circles => {
                let point_a = world_manifold_mul_x(xf_a, manifold.m_local_point);
                let point_b = world_manifold_mul_x(xf_b, manifold.m_points[0].local_point);
                let dx = point_b.x - point_a.x;
                let dy = point_b.y - point_a.y;
                let d2 = dx * dx + dy * dy;
                if d2 > f64::MIN_POSITIVE * f64::MIN_POSITIVE {
                    let d = d2.sqrt();
                    self.m_normal.set(dx / d, dy / d);
                } else {
                    self.m_normal.set(1.0, 0.0);
                }
                let c_ax = point_a.x + radius_a * self.m_normal.x;
                let c_ay = point_a.y + radius_a * self.m_normal.y;
                let c_bx = point_b.x - radius_b * self.m_normal.x;
                let c_by = point_b.y - radius_b * self.m_normal.y;
                self.m_points[0].set(0.5 * (c_ax + c_bx), 0.5 * (c_ay + c_by));
            }
            ManifoldType::FaceA => {
                let normal = mul_mv(&xf_a.r, manifold.m_local_plane_normal);
                let plane_point = world_manifold_mul_x(xf_a, manifold.m_local_point);
                self.m_normal = normal;
                for i in 0..manifold.m_point_count {
                    let clip_point = world_manifold_mul_x(xf_b, manifold.m_points[i].local_point);
                    let offset = 0.5
                        * (radius_a
                            - (clip_point.x - plane_point.x) * normal.x
                            - (clip_point.y - plane_point.y) * normal.y
                            - radius_b);
                    self.m_points[i].set(
                        clip_point.x + offset * normal.x,
                        clip_point.y + offset * normal.y,
                    );
                }
            }
            ManifoldType::FaceB => {
                let normal = mul_mv(&xf_b.r, manifold.m_local_plane_normal);
                let plane_point = world_manifold_mul_x(xf_b, manifold.m_local_point);
                self.m_normal = normal.neg();
                for i in 0..manifold.m_point_count {
                    let clip_point = world_manifold_mul_x(xf_a, manifold.m_points[i].local_point);
                    let offset = 0.5
                        * (radius_b
                            - (clip_point.x - plane_point.x) * normal.x
                            - (clip_point.y - plane_point.y) * normal.y
                            - radius_a);
                    self.m_points[i].set(
                        clip_point.x + offset * normal.x,
                        clip_point.y + offset * normal.y,
                    );
                }
            }
        }
    }
}

#[derive(Clone, Copy, Debug, Default)]
struct ClipVertex {
    v: Vec2,
    id: ContactID,
}

fn clip_segment_to_line(v_out: &mut [ClipVertex; 2], v_in: &[ClipVertex; 2], normal: Vec2, offset: f64) -> usize {
    let mut num_out = 0usize;
    let dist0 = normal.x * v_in[0].v.x + normal.y * v_in[0].v.y - offset;
    let dist1 = normal.x * v_in[1].v.x + normal.y * v_in[1].v.y - offset;

    if dist0 <= 0.0 {
        v_out[num_out] = v_in[0];
        num_out += 1;
    }
    if dist1 <= 0.0 {
        v_out[num_out] = v_in[1];
        num_out += 1;
    }
    if dist0 * dist1 < 0.0 {
        let interp = dist0 / (dist0 - dist1);
        let vx = v_in[0].v.x + interp * (v_in[1].v.x - v_in[0].v.x);
        let vy = v_in[0].v.y + interp * (v_in[1].v.y - v_in[0].v.y);
        let id = if dist0 > 0.0 { v_in[0].id } else { v_in[1].id };
        v_out[num_out] = ClipVertex {
            v: Vec2::new(vx, vy),
            id,
        };
        num_out += 1;
    }
    num_out
}

pub fn collide_circles(
    manifold: &mut Manifold,
    circle1: &CircleShape,
    xf1: &Transform,
    circle2: &CircleShape,
    xf2: &Transform,
) {
    manifold.m_point_count = 0;
    let p1 = mul_x(xf1, circle1.m_p);
    let p2 = mul_x(xf2, circle2.m_p);
    let dx = p2.x - p1.x;
    let dy = p2.y - p1.y;
    let dist_sqr = dx * dx + dy * dy;
    let radius = circle1.m_radius + circle2.m_radius;
    if dist_sqr > radius * radius {
        return;
    }
    manifold.m_type = ManifoldType::Circles;
    manifold.m_local_point = circle1.m_p;
    manifold.m_local_plane_normal.set_zero();
    manifold.m_point_count = 1;
    manifold.m_points[0].local_point = circle2.m_p;
    manifold.m_points[0].id = ContactID::default();
}

pub fn collide_polygon_and_circle(
    manifold: &mut Manifold,
    polygon: &PolygonShape,
    xf1: &Transform,
    circle: &CircleShape,
    xf2: &Transform,
) {
    manifold.m_point_count = 0;
    let c = mul_x(xf2, circle.m_p);
    let c_local = mul_xt(xf1, c);

    let mut normal_index = 0usize;
    let mut separation = -f64::MAX;
    let radius = polygon.m_radius + circle.m_radius;
    let vertex_count = polygon.m_vertices.len();

    for i in 0..vertex_count {
        let s = dot_vv(
            polygon.m_normals[i],
            Vec2::new(
                c_local.x - polygon.m_vertices[i].x,
                c_local.y - polygon.m_vertices[i].y,
            ),
        );
        if s > radius {
            return;
        }
        if s > separation {
            separation = s;
            normal_index = i;
        }
    }

    let vert_index1 = normal_index;
    let vert_index2 = if vert_index1 + 1 < vertex_count {
        vert_index1 + 1
    } else {
        0
    };
    let v1 = polygon.m_vertices[vert_index1];
    let v2 = polygon.m_vertices[vert_index2];

    if separation < f64::MIN_POSITIVE {
        manifold.m_point_count = 1;
        manifold.m_type = ManifoldType::FaceA;
        manifold.m_local_plane_normal = polygon.m_normals[normal_index];
        manifold.m_local_point.set(0.5 * (v1.x + v2.x), 0.5 * (v1.y + v2.y));
        manifold.m_points[0].local_point = circle.m_p;
        manifold.m_points[0].id = ContactID::default();
        return;
    }

    let u1 = (c_local.x - v1.x) * (v2.x - v1.x) + (c_local.y - v1.y) * (v2.y - v1.y);
    let u2 = (c_local.x - v2.x) * (v1.x - v2.x) + (c_local.y - v2.y) * (v1.y - v2.y);

    if u1 <= 0.0 {
        if (c_local.x - v1.x) * (c_local.x - v1.x) + (c_local.y - v1.y) * (c_local.y - v1.y)
            > radius * radius
        {
            return;
        }
        manifold.m_point_count = 1;
        manifold.m_type = ManifoldType::FaceA;
        let mut n = Vec2::new(c_local.x - v1.x, c_local.y - v1.y);
        n.normalize();
        manifold.m_local_plane_normal = n;
        manifold.m_local_point = v1;
        manifold.m_points[0].local_point = circle.m_p;
        manifold.m_points[0].id = ContactID::default();
    } else if u2 <= 0.0 {
        if (c_local.x - v2.x) * (c_local.x - v2.x) + (c_local.y - v2.y) * (c_local.y - v2.y)
            > radius * radius
        {
            return;
        }
        manifold.m_point_count = 1;
        manifold.m_type = ManifoldType::FaceA;
        let mut n = Vec2::new(c_local.x - v2.x, c_local.y - v2.y);
        n.normalize();
        manifold.m_local_plane_normal = n;
        manifold.m_local_point = v2;
        manifold.m_points[0].local_point = circle.m_p;
        manifold.m_points[0].id = ContactID::default();
    } else {
        let face_center = Vec2::new(0.5 * (v1.x + v2.x), 0.5 * (v1.y + v2.y));
        let sep = dot_vv(
            Vec2::new(c_local.x - face_center.x, c_local.y - face_center.y),
            polygon.m_normals[vert_index1],
        );
        if sep > radius {
            return;
        }
        manifold.m_point_count = 1;
        manifold.m_type = ManifoldType::FaceA;
        let mut n = polygon.m_normals[vert_index1];
        n.normalize();
        manifold.m_local_plane_normal = n;
        manifold.m_local_point = face_center;
        manifold.m_points[0].local_point = circle.m_p;
        manifold.m_points[0].id = ContactID::default();
    }
}

fn find_max_separation(poly1: &PolygonShape, xf1: &Transform, poly2: &PolygonShape, xf2: &Transform) -> (f64, usize) {
    let count1 = poly1.m_vertices.len();
    let d_x = xf2.position.x + xf2.r.col1.x * poly2.m_centroid.x + xf2.r.col2.x * poly2.m_centroid.y
        - (xf1.position.x + xf1.r.col1.x * poly1.m_centroid.x + xf1.r.col2.x * poly1.m_centroid.y);
    let d_y = xf2.position.y + xf2.r.col1.y * poly2.m_centroid.x + xf2.r.col2.y * poly2.m_centroid.y
        - (xf1.position.y + xf1.r.col1.y * poly1.m_centroid.x + xf1.r.col2.y * poly1.m_centroid.y);
    let d_local1 = Vec2::new(
        d_x * xf1.r.col1.x + d_y * xf1.r.col1.y,
        d_x * xf1.r.col2.x + d_y * xf1.r.col2.y,
    );

    let mut edge = 0usize;
    let mut max_dot = -f64::MAX;
    for i in 0..count1 {
        let dot = dot_vv(poly1.m_normals[i], d_local1);
        if dot > max_dot {
            max_dot = dot;
            edge = i;
        }
    }

    let edge_separation = |edge_idx: usize| -> f64 {
        let n1 = mul_mv(&xf1.r, poly1.m_normals[edge_idx]);
        let n_local2 = Vec2::new(dot_vv(n1, xf2.r.col1), dot_vv(n1, xf2.r.col2));
        let mut best_index = 0usize;
        let mut min_dot = f64::MAX;
        for i in 0..poly2.m_vertices.len() {
            let dot = dot_vv(poly2.m_vertices[i], n_local2);
            if dot < min_dot {
                min_dot = dot;
                best_index = i;
            }
        }
        let v1 = mul_x(xf1, poly1.m_vertices[edge_idx]);
        let v2 = mul_x(xf2, poly2.m_vertices[best_index]);
        (v2.x - v1.x) * n1.x + (v2.y - v1.y) * n1.y
    };

    let mut s = edge_separation(edge);
    let prev_edge = if edge >= 1 { edge - 1 } else { count1 - 1 };
    let s_prev = edge_separation(prev_edge);
    let next_edge = if edge + 1 < count1 { edge + 1 } else { 0 };
    let s_next = edge_separation(next_edge);

    let mut best_edge: usize;
    let mut best_sep: f64;
    let increment: isize;
    if s_prev > s && s_prev > s_next {
        increment = -1;
        best_edge = prev_edge;
        best_sep = s_prev;
    } else if s_next > s {
        increment = 1;
        best_edge = next_edge;
        best_sep = s_next;
    } else {
        return (s, edge);
    }

    loop {
        edge = if increment == -1 {
            if best_edge >= 1 { best_edge - 1 } else { count1 - 1 }
        } else if best_edge + 1 < count1 {
            best_edge + 1
        } else {
            0
        };
        s = edge_separation(edge);
        if s > best_sep {
            best_edge = edge;
            best_sep = s;
        } else {
            break;
        }
    }
    (best_sep, best_edge)
}

fn find_incident_edge(
    c: &mut [ClipVertex; 2],
    poly1: &PolygonShape,
    xf1: &Transform,
    edge1: usize,
    poly2: &PolygonShape,
    xf2: &Transform,
) {
    let normal1 = mul_mv(&xf1.r, poly1.m_normals[edge1]);
    let normal_local2 = Vec2::new(dot_vv(normal1, xf2.r.col1), dot_vv(normal1, xf2.r.col2));
    let mut index = 0usize;
    let mut min_dot = f64::MAX;
    for i in 0..poly2.m_vertices.len() {
        let dot = dot_vv(normal_local2, poly2.m_normals[i]);
        if dot < min_dot {
            min_dot = dot;
            index = i;
        }
    }
    let i1 = index;
    let i2 = if i1 + 1 < poly2.m_vertices.len() { i1 + 1 } else { 0 };
    c[0] = ClipVertex {
        v: mul_x(xf2, poly2.m_vertices[i1]),
        id: ContactID {
            reference_edge: edge1 as u8,
            incident_edge: i1 as u8,
            incident_vertex: 0,
            flip: 0,
        },
    };
    c[1] = ClipVertex {
        v: mul_x(xf2, poly2.m_vertices[i2]),
        id: ContactID {
            reference_edge: edge1 as u8,
            incident_edge: i2 as u8,
            incident_vertex: 1,
            flip: 0,
        },
    };
}

pub fn collide_polygons(
    manifold: &mut Manifold,
    poly_a: &PolygonShape,
    xf_a: &Transform,
    poly_b: &PolygonShape,
    xf_b: &Transform,
) {
    manifold.m_point_count = 0;
    let total_radius = poly_a.m_radius + poly_b.m_radius;

    let (sep_a, edge_a) = find_max_separation(poly_a, xf_a, poly_b, xf_b);
    if sep_a > total_radius {
        return;
    }
    let (sep_b, edge_b) = find_max_separation(poly_b, xf_b, poly_a, xf_a);
    if sep_b > total_radius {
        return;
    }

    const K_REL_TOL: f64 = 0.98;
    const K_ABS_TOL: f64 = 0.001;
    let (poly1, xf1, poly2, xf2, edge1, flip, m_type) = if sep_b > K_REL_TOL * sep_a + K_ABS_TOL {
        (poly_b, xf_b, poly_a, xf_a, edge_b, 1u8, ManifoldType::FaceB)
    } else {
        (poly_a, xf_a, poly_b, xf_b, edge_a, 0u8, ManifoldType::FaceA)
    };

    let mut incident_edge = [ClipVertex::default(); 2];
    find_incident_edge(&mut incident_edge, poly1, xf1, edge1, poly2, xf2);

    let count1 = poly1.m_vertices.len();
    let local_v11 = poly1.m_vertices[edge1];
    let local_v12 = poly1.m_vertices[if edge1 + 1 < count1 { edge1 + 1 } else { 0 }];

    // Match `b2Collision.CollidePolygons` (`box2d.ts:1084-1118`): normalize tangent in
    // local space, then rotate into world space before computing clip offsets.
    let mut local_tangent = Vec2::new(local_v12.x - local_v11.x, local_v12.y - local_v11.y);
    local_tangent.normalize();
    let local_normal = Vec2::new(local_tangent.y, -local_tangent.x);
    let plane_point = Vec2::new(0.5 * (local_v11.x + local_v12.x), 0.5 * (local_v11.y + local_v12.y));

    let tangent = mul_mv(&xf1.r, local_tangent);
    let tangent2 = tangent.neg();
    let normal = Vec2::new(tangent.y, -tangent.x);

    let v11 = Vec2::new(
        xf1.position.x + (xf1.r.col1.x * local_v11.x + xf1.r.col2.x * local_v11.y),
        xf1.position.y + (xf1.r.col1.y * local_v11.x + xf1.r.col2.y * local_v11.y),
    );
    let v12 = Vec2::new(
        xf1.position.x + (xf1.r.col1.x * local_v12.x + xf1.r.col2.x * local_v12.y),
        xf1.position.y + (xf1.r.col1.y * local_v12.x + xf1.r.col2.y * local_v12.y),
    );

    let front_offset = normal.x * v11.x + normal.y * v11.y;
    let side_offset1 = -(tangent.x * v11.x) - tangent.y * v11.y + total_radius;
    let side_offset2 = tangent.x * v12.x + tangent.y * v12.y + total_radius;

    let mut clip1 = [ClipVertex::default(); 2];
    let mut clip2 = [ClipVertex::default(); 2];

    if clip_segment_to_line(&mut clip1, &incident_edge, tangent2, side_offset1) < 2 {
        return;
    }
    if clip_segment_to_line(&mut clip2, &clip1, tangent, side_offset2) < 2 {
        return;
    }

    manifold.m_type = m_type;
    manifold.m_local_plane_normal = local_normal;
    manifold.m_local_point = plane_point;

    let mut point_count = 0usize;
    for cv in &clip2 {
        let sep = normal.x * cv.v.x + normal.y * cv.v.y - front_offset;
        if sep <= total_radius {
            let cp = &mut manifold.m_points[point_count];
            cp.local_point = mul_xt(xf2, cv.v);
            cp.id = cv.id;
            cp.id.flip = flip;
            point_count += 1;
        }
    }
    manifold.m_point_count = point_count;
}

pub fn test_overlap(shape_a: &Shape, xf_a: &Transform, shape_b: &Shape, xf_b: &Transform) -> bool {
    let mut proxy_a = DistanceProxy::default();
    let mut proxy_b = DistanceProxy::default();
    proxy_a.set(shape_a);
    proxy_b.set(shape_b);
    let input = DistanceInput {
        proxy_a,
        proxy_b,
        transform_a: *xf_a,
        transform_b: *xf_b,
        use_radii: true,
    };
    let mut cache = SimplexCache::default();
    let mut output = DistanceOutput::default();
    distance(&mut output, &mut cache, &input);
    output.distance < 10.0 * f64::EPSILON
}
