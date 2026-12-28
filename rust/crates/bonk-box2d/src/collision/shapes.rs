//! Shapes (`b2CircleShape`, `b2PolygonShape`) and `b2MassData`.

use crate::collision::aabb::{RayCastInput, RayCastOutput, AABB};
use crate::math::{cross_vf, cross_vv, dot_vv, mul_mv, mul_x, Mat22, Transform, Vec2};
use crate::settings::{LINEAR_SLOP, POLYGON_RADIUS};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct MassData {
    pub mass: f64,
    pub center: Vec2,
    pub i: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ShapeType {
    Circle = 0,
    Polygon = 1,
}

#[derive(Clone, Debug, PartialEq)]
pub struct CircleShape {
    pub m_p: Vec2,
    pub m_radius: f64,
}

impl Default for CircleShape {
    fn default() -> Self {
        Self {
            m_p: Vec2::ZERO,
            m_radius: 0.0,
        }
    }
}

impl CircleShape {
    #[inline]
    pub fn new(radius: f64) -> Self {
        Self {
            m_p: Vec2::ZERO,
            m_radius: radius,
        }
    }

    #[inline]
    pub fn set_local_position(&mut self, position: Vec2) {
        self.m_p = position;
    }

    #[inline]
    pub fn test_point(&self, transform: &Transform, p: Vec2) -> bool {
        let cx = transform.position.x + transform.r.col1.x * self.m_p.x + transform.r.col2.x * self.m_p.y;
        let cy = transform.position.y + transform.r.col1.y * self.m_p.x + transform.r.col2.y * self.m_p.y;
        let dx = p.x - cx;
        let dy = p.y - cy;
        dx * dx + dy * dy <= self.m_radius * self.m_radius
    }

    pub fn ray_cast(&self, output: &mut RayCastOutput, input: &RayCastInput, transform: &Transform) -> bool {
        let pos_x = transform.position.x + transform.r.col1.x * self.m_p.x + transform.r.col2.x * self.m_p.y;
        let pos_y = transform.position.y + transform.r.col1.y * self.m_p.x + transform.r.col2.y * self.m_p.y;
        let sx = input.p1.x - pos_x;
        let sy = input.p1.y - pos_y;
        let b = sx * sx + sy * sy - self.m_radius * self.m_radius;
        let rx = input.p2.x - input.p1.x;
        let ry = input.p2.y - input.p1.y;
        let c = sx * rx + sy * ry;
        let rr = rx * rx + ry * ry;
        let sigma = c * c - rr * b;
        if sigma < 0.0 || rr < f64::MIN_POSITIVE {
            return false;
        }
        let mut a = -(c + sigma.sqrt());
        if 0.0 <= a && a <= input.max_fraction * rr {
            a /= rr;
            output.fraction = a;
            let mut nx = sx + a * rx;
            let mut ny = sy + a * ry;
            let len = (nx * nx + ny * ny).sqrt();
            if len >= f64::MIN_POSITIVE {
                let inv = 1.0 / len;
                nx *= inv;
                ny *= inv;
            }
            output.normal.set(nx, ny);
            return true;
        }
        false
    }

    #[inline]
    pub fn compute_aabb(&self, aabb: &mut AABB, transform: &Transform) {
        let px = transform.position.x + transform.r.col1.x * self.m_p.x + transform.r.col2.x * self.m_p.y;
        let py = transform.position.y + transform.r.col1.y * self.m_p.x + transform.r.col2.y * self.m_p.y;
        aabb.lower_bound.set(px - self.m_radius, py - self.m_radius);
        aabb.upper_bound.set(px + self.m_radius, py + self.m_radius);
    }

    #[inline]
    pub fn compute_mass(&self, mass_data: &mut MassData, density: f64) {
        mass_data.mass = density * std::f64::consts::PI * self.m_radius * self.m_radius;
        mass_data.center = self.m_p;
        mass_data.i = mass_data.mass * (0.5 * self.m_radius * self.m_radius + dot_vv(self.m_p, self.m_p));
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct PolygonShape {
    pub m_radius: f64,
    pub m_centroid: Vec2,
    pub m_vertices: Vec<Vec2>,
    pub m_normals: Vec<Vec2>,
}

impl Default for PolygonShape {
    fn default() -> Self {
        Self {
            m_radius: POLYGON_RADIUS,
            m_centroid: Vec2::ZERO,
            m_vertices: Vec::new(),
            m_normals: Vec::new(),
        }
    }
}

impl PolygonShape {
    pub fn new() -> Self {
        Self::default()
    }

    #[inline]
    pub fn get_vertex_count(&self) -> usize {
        self.m_vertices.len()
    }

    pub fn set_as_array(&mut self, vertices: &[Vec2]) {
        let count = vertices.len();
        assert!(count >= 2, "Polygon requires at least 2 vertices");
        self.m_vertices.clear();
        self.m_normals.clear();
        self.m_vertices.extend_from_slice(vertices);
        self.m_normals.resize(count, Vec2::ZERO);

        for i in 0..count {
            let i1 = i;
            let i2 = if i + 1 < count { i + 1 } else { 0 };
            let edge_x = self.m_vertices[i2].x - self.m_vertices[i1].x;
            let edge_y = self.m_vertices[i2].y - self.m_vertices[i1].y;
            let mut n = cross_vf(Vec2::new(edge_x, edge_y), 1.0);
            let len = n.normalize();
            assert!(len > f64::MIN_POSITIVE, "Degenerate polygon edge");
            self.m_normals[i] = n;
        }
        self.m_centroid = compute_centroid(&self.m_vertices);
    }

    pub fn set_as_box(&mut self, hx: f64, hy: f64) {
        self.m_vertices.clear();
        self.m_normals.clear();
        self.m_vertices.push(Vec2::new(-hx, -hy));
        self.m_vertices.push(Vec2::new(hx, -hy));
        self.m_vertices.push(Vec2::new(hx, hy));
        self.m_vertices.push(Vec2::new(-hx, hy));
        self.m_normals.push(Vec2::new(0.0, -1.0));
        self.m_normals.push(Vec2::new(1.0, 0.0));
        self.m_normals.push(Vec2::new(0.0, 1.0));
        self.m_normals.push(Vec2::new(-1.0, 0.0));
        self.m_centroid.set_zero();
    }

    pub fn set_as_oriented_box(&mut self, hx: f64, hy: f64, center: Vec2, angle: f64) {
        self.set_as_box(hx, hy);
        self.m_centroid = center;
        let xf = Transform::new(center, Mat22::from_angle(angle));
        for i in 0..4 {
            self.m_vertices[i] = mul_x(&xf, self.m_vertices[i]);
            self.m_normals[i] = mul_mv(&xf.r, self.m_normals[i]);
        }
    }

    pub fn set_as_edge(&mut self, v1: Vec2, v2: Vec2) {
        self.set_as_array(&[v1, v2]);
    }

    pub fn test_point(&self, xf: &Transform, p: Vec2) -> bool {
        let px = p.x - xf.position.x;
        let py = p.y - xf.position.y;
        let plx = px * xf.r.col1.x + py * xf.r.col1.y;
        let ply = px * xf.r.col2.x + py * xf.r.col2.y;
        for i in 0..self.m_vertices.len() {
            let n = self.m_normals[i];
            let v = self.m_vertices[i];
            let d = n.x * (plx - v.x) + n.y * (ply - v.y);
            if d > 0.0 {
                return false;
            }
        }
        true
    }

    pub fn ray_cast(&self, output: &mut RayCastOutput, input: &RayCastInput, xf: &Transform) -> bool {
        let mut lower = 0.0f64;
        let mut upper = input.max_fraction;

        let tpx = input.p1.x - xf.position.x;
        let tpy = input.p1.y - xf.position.y;
        let p1x = tpx * xf.r.col1.x + tpy * xf.r.col1.y;
        let p1y = tpx * xf.r.col2.x + tpy * xf.r.col2.y;

        let t2x = input.p2.x - xf.position.x;
        let t2y = input.p2.y - xf.position.y;
        let p2x = t2x * xf.r.col1.x + t2y * xf.r.col1.y;
        let p2y = t2x * xf.r.col2.x + t2y * xf.r.col2.y;

        let dx = p2x - p1x;
        let dy = p2y - p1y;
        let mut index: isize = -1;

        for i in 0..self.m_vertices.len() {
            let n = self.m_normals[i];
            let v = self.m_vertices[i];
            let numerator = n.x * (v.x - p1x) + n.y * (v.y - p1y);
            let denominator = n.x * dx + n.y * dy;
            if denominator == 0.0 {
                if numerator < 0.0 {
                    return false;
                }
            } else {
                if denominator < 0.0 && numerator < lower * denominator {
                    lower = numerator / denominator;
                    index = i as isize;
                } else if denominator > 0.0 && numerator < upper * denominator {
                    upper = numerator / denominator;
                }
            }
            if upper < lower - f64::MIN_POSITIVE {
                return false;
            }
        }

        if index >= 0 {
            output.fraction = lower;
            let n = self.m_normals[index as usize];
            output.normal.set(
                xf.r.col1.x * n.x + xf.r.col2.x * n.y,
                xf.r.col1.y * n.x + xf.r.col2.y * n.y,
            );
            return true;
        }
        false
    }

    pub fn compute_aabb(&self, aabb: &mut AABB, xf: &Transform) {
        let col1 = xf.r.col1;
        let col2 = xf.r.col2;
        let v0 = self.m_vertices[0];
        let mut lower_x = xf.position.x + col1.x * v0.x + col2.x * v0.y;
        let mut lower_y = xf.position.y + col1.y * v0.x + col2.y * v0.y;
        let mut upper_x = lower_x;
        let mut upper_y = lower_y;

        for i in 1..self.m_vertices.len() {
            let v = self.m_vertices[i];
            let vx = xf.position.x + col1.x * v.x + col2.x * v.y;
            let vy = xf.position.y + col1.y * v.x + col2.y * v.y;
            if vx < lower_x {
                lower_x = vx;
            }
            if vy < lower_y {
                lower_y = vy;
            }
            if vx > upper_x {
                upper_x = vx;
            }
            if vy > upper_y {
                upper_y = vy;
            }
        }
        aabb.lower_bound.set(lower_x - self.m_radius, lower_y - self.m_radius);
        aabb.upper_bound.set(upper_x + self.m_radius, upper_y + self.m_radius);
    }

    /// Exact port of `b2PolygonShape.prototype.ComputeMass` (`src/vendor/box2d.ts:3310-3358`).
    pub fn compute_mass(&self, mass_data: &mut MassData, density: f64) {
        let count = self.m_vertices.len();
        if count == 2 {
            mass_data.center.x = 0.5 * (self.m_vertices[0].x + self.m_vertices[1].x);
            mass_data.center.y = 0.5 * (self.m_vertices[0].y + self.m_vertices[1].y);
            mass_data.mass = 0.0;
            mass_data.i = 0.0;
            return;
        }
        let mut cx = 0.0f64;
        let mut cy = 0.0f64;
        let mut area = 0.0f64;
        let mut inertia = 0.0f64;
        let p1 = Vec2::ZERO;
        const INV3: f64 = 1.0 / 3.0;

        for i in 0..count {
            let p2 = self.m_vertices[i];
            let p3 = if i + 1 < count {
                self.m_vertices[i + 1]
            } else {
                self.m_vertices[0]
            };
            let e1x = p2.x - p1.x;
            let e1y = p2.y - p1.y;
            let e2x = p3.x - p1.x;
            let e2y = p3.y - p1.y;
            let d = e1x * e2y - e1y * e2x;
            let tri_area = 0.5 * d;
            area += tri_area;
            cx += tri_area * INV3 * (p1.x + p2.x + p3.x);
            cy += tri_area * INV3 * (p1.y + p2.y + p3.y);

            // Match b2PolygonShape.ComputeMass per-axis rounding order (do not factor INV3/0.25).
            let intx2 = INV3
                * (0.25 * (e1x * e1x + e2x * e1x + e2x * e2x) + (p1.x * e1x + p1.x * e2x))
                + 0.5 * p1.x * p1.x;
            let inty2 = INV3
                * (0.25 * (e1y * e1y + e2y * e1y + e2y * e2y) + (p1.y * e1y + p1.y * e2y))
                + 0.5 * p1.y * p1.y;
            inertia += d * (intx2 + inty2);
        }

        mass_data.mass = density * area;
        if area > f64::MIN_POSITIVE {
            cx *= 1.0 / area;
            cy *= 1.0 / area;
        }
        mass_data.center.set(cx, cy);
        mass_data.i = density * inertia;
    }

    pub fn get_support(&self, d: Vec2) -> usize {
        let mut best_index = 0usize;
        let mut best_value = dot_vv(self.m_vertices[0], d);
        for i in 1..self.m_vertices.len() {
            let value = dot_vv(self.m_vertices[i], d);
            if value > best_value {
                best_index = i;
                best_value = value;
            }
        }
        best_index
    }
}

pub fn compute_centroid(vs: &[Vec2]) -> Vec2 {
    let count = vs.len();
    let mut cx = 0.0f64;
    let mut cy = 0.0f64;
    let mut area = 0.0f64;
    let p1 = Vec2::ZERO;
    const INV3: f64 = 1.0 / 3.0;

    for i in 0..count {
        let p2 = vs[i];
        let p3 = if i + 1 < count { vs[i + 1] } else { vs[0] };
        let e1 = Vec2::new(p2.x - p1.x, p2.y - p1.y);
        let e2 = Vec2::new(p3.x - p1.x, p3.y - p1.y);
        let d = cross_vv(e1, e2);
        let tri_area = 0.5 * d;
        area += tri_area;
        cx += tri_area * INV3 * (p1.x + p2.x + p3.x);
        cy += tri_area * INV3 * (p1.y + p2.y + p3.y);
    }

    if area > LINEAR_SLOP * LINEAR_SLOP {
        cx *= 1.0 / area;
        cy *= 1.0 / area;
    } else if count > 0 {
        cx = vs[0].x;
        cy = vs[0].y;
    }
    Vec2::new(cx, cy)
}

#[derive(Clone, Debug, PartialEq)]
pub enum Shape {
    Circle(CircleShape),
    Polygon(PolygonShape),
}

impl Shape {
    #[inline]
    pub fn shape_type(&self) -> ShapeType {
        match self {
            Shape::Circle(_) => ShapeType::Circle,
            Shape::Polygon(_) => ShapeType::Polygon,
        }
    }

    #[inline]
    pub fn radius(&self) -> f64 {
        match self {
            Shape::Circle(c) => c.m_radius,
            Shape::Polygon(p) => p.m_radius,
        }
    }

    #[inline]
    pub fn test_point(&self, xf: &Transform, p: Vec2) -> bool {
        match self {
            Shape::Circle(c) => c.test_point(xf, p),
            Shape::Polygon(poly) => poly.test_point(xf, p),
        }
    }

    #[inline]
    pub fn ray_cast(&self, output: &mut RayCastOutput, input: &RayCastInput, xf: &Transform) -> bool {
        match self {
            Shape::Circle(c) => c.ray_cast(output, input, xf),
            Shape::Polygon(poly) => poly.ray_cast(output, input, xf),
        }
    }

    #[inline]
    pub fn compute_aabb(&self, aabb: &mut AABB, xf: &Transform) {
        match self {
            Shape::Circle(c) => c.compute_aabb(aabb, xf),
            Shape::Polygon(poly) => poly.compute_aabb(aabb, xf),
        }
    }

    #[inline]
    pub fn compute_mass(&self, mass_data: &mut MassData, density: f64) {
        match self {
            Shape::Circle(c) => c.compute_mass(mass_data, density),
            Shape::Polygon(poly) => poly.compute_mass(mass_data, density),
        }
    }
}
