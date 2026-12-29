//! Full GJK distance solver (`b2Distance`, `b2DistanceProxy`, `b2Simplex`).

use crate::collision::shapes::Shape;
use crate::math::{cross_fv, cross_vv, distance_squared, dot_vv, mul_tmv, mul_x, Transform, Vec2};

#[derive(Clone, Copy, Debug)]
pub struct ShapeProxy<'a> {
    pub vertices: &'a [Vec2],
    pub m_radius: f64,
}

impl<'a> ShapeProxy<'a> {
    #[inline]
    pub fn from_shape(shape: &'a Shape) -> Self {
        match shape {
            Shape::Circle(circle) => Self {
                vertices: std::slice::from_ref(&circle.m_p),
                m_radius: circle.m_radius,
            },
            Shape::Polygon(poly) => Self {
                vertices: &poly.m_vertices,
                m_radius: poly.m_radius,
            },
        }
    }

    #[inline]
    pub fn get_support(&self, d: Vec2) -> usize {
        let mut best_index = 0usize;
        let mut best_value = dot_vv(self.vertices[0], d);
        for i in 1..self.vertices.len() {
            let value = dot_vv(self.vertices[i], d);
            if value > best_value {
                best_index = i;
                best_value = value;
            }
        }
        best_index
    }

    #[inline]
    pub fn get_vertex(&self, index: usize) -> Vec2 {
        self.vertices[index]
    }
}

#[derive(Clone, Debug, Default)]
pub struct DistanceProxy {
    pub m_vertices: Vec<Vec2>,
    pub m_radius: f64,
}

impl DistanceProxy {
    pub fn set(&mut self, shape: &Shape) {
        self.m_vertices.clear();
        match shape {
            Shape::Circle(circle) => {
                self.m_vertices.push(circle.m_p);
                self.m_radius = circle.m_radius;
            }
            Shape::Polygon(poly) => {
                self.m_vertices.extend_from_slice(&poly.m_vertices);
                self.m_radius = poly.m_radius;
            }
        }
    }

    #[inline]
    pub fn as_shape_proxy(&self) -> ShapeProxy<'_> {
        ShapeProxy {
            vertices: &self.m_vertices,
            m_radius: self.m_radius,
        }
    }

    #[inline]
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

    #[inline]
    pub fn get_support_vertex(&self, d: Vec2) -> Vec2 {
        let idx = self.get_support(d);
        self.m_vertices[idx]
    }

    #[inline]
    pub fn get_vertex(&self, index: usize) -> Vec2 {
        self.m_vertices[index]
    }
}

#[derive(Clone, Copy, Debug, Default)]
pub struct SimplexCache {
    pub metric: f64,
    pub count: usize,
    pub index_a: [usize; 3],
    pub index_b: [usize; 3],
}

#[derive(Clone, Debug, Default)]
pub struct DistanceInput {
    pub proxy_a: DistanceProxy,
    pub proxy_b: DistanceProxy,
    pub transform_a: Transform,
    pub transform_b: Transform,
    pub use_radii: bool,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct DistanceOutput {
    pub point_a: Vec2,
    pub point_b: Vec2,
    pub distance: f64,
    pub iterations: usize,
}

#[derive(Clone, Copy, Debug, Default)]
struct SimplexVertex {
    w_a: Vec2,
    w_b: Vec2,
    w: Vec2,
    a: f64,
    index_a: usize,
    index_b: usize,
}

#[derive(Clone, Debug, Default)]
struct Simplex {
    v: [SimplexVertex; 3],
    count: usize,
}

impl Simplex {
    fn read_cache(
        &mut self,
        cache: &SimplexCache,
        proxy_a: ShapeProxy<'_>,
        xf_a: &Transform,
        proxy_b: ShapeProxy<'_>,
        xf_b: &Transform,
    ) {
        self.count = cache.count;
        for i in 0..self.count {
            let v = &mut self.v[i];
            v.index_a = cache.index_a[i];
            v.index_b = cache.index_b[i];
            v.w_a = mul_x(xf_a, proxy_a.get_vertex(v.index_a));
            v.w_b = mul_x(xf_b, proxy_b.get_vertex(v.index_b));
            v.w = Vec2::new(v.w_b.x - v.w_a.x, v.w_b.y - v.w_a.y);
            v.a = 0.0;
        }
        if self.count > 1 {
            let metric1 = cache.metric;
            let metric2 = self.get_metric();
            if metric2 < 0.5 * metric1 || 2.0 * metric1 < metric2 || metric2 < f64::MIN_POSITIVE {
                self.count = 0;
            }
        }
        if self.count == 0 {
            let v = &mut self.v[0];
            v.index_a = 0;
            v.index_b = 0;
            v.w_a = mul_x(xf_a, proxy_a.get_vertex(0));
            v.w_b = mul_x(xf_b, proxy_b.get_vertex(0));
            v.w = Vec2::new(v.w_b.x - v.w_a.x, v.w_b.y - v.w_a.y);
            v.a = 1.0;
            self.count = 1;
        }
    }

    fn write_cache(&self, cache: &mut SimplexCache) {
        cache.metric = self.get_metric();
        cache.count = self.count;
        for i in 0..self.count {
            cache.index_a[i] = self.v[i].index_a;
            cache.index_b[i] = self.v[i].index_b;
        }
    }

    fn get_search_direction(&self) -> Vec2 {
        match self.count {
            1 => self.v[0].w.neg(),
            2 => {
                let e12 = Vec2::new(self.v[1].w.x - self.v[0].w.x, self.v[1].w.y - self.v[0].w.y);
                let sgn = cross_vv(e12, self.v[0].w.neg());
                if sgn > 0.0 {
                    cross_fv(1.0, e12)
                } else {
                    Vec2::new(e12.y, -e12.x)
                }
            }
            _ => Vec2::ZERO,
        }
    }

    fn get_closest_point(&self) -> Vec2 {
        match self.count {
            1 => self.v[0].w,
            2 => Vec2::new(
                self.v[0].a * self.v[0].w.x + self.v[1].a * self.v[1].w.x,
                self.v[0].a * self.v[0].w.y + self.v[1].a * self.v[1].w.y,
            ),
            3 => Vec2::ZERO,
            _ => Vec2::ZERO,
        }
    }

    fn get_witness_points(&self) -> (Vec2, Vec2) {
        match self.count {
            1 => (self.v[0].w_a, self.v[0].w_b),
            2 => (
                Vec2::new(
                    self.v[0].a * self.v[0].w_a.x + self.v[1].a * self.v[1].w_a.x,
                    self.v[0].a * self.v[0].w_a.y + self.v[1].a * self.v[1].w_a.y,
                ),
                Vec2::new(
                    self.v[0].a * self.v[0].w_b.x + self.v[1].a * self.v[1].w_b.x,
                    self.v[0].a * self.v[0].w_b.y + self.v[1].a * self.v[1].w_b.y,
                ),
            ),
            3 => {
                let pa = Vec2::new(
                    self.v[0].a * self.v[0].w_a.x
                        + self.v[1].a * self.v[1].w_a.x
                        + self.v[2].a * self.v[2].w_a.x,
                    self.v[0].a * self.v[0].w_a.y
                        + self.v[1].a * self.v[1].w_a.y
                        + self.v[2].a * self.v[2].w_a.y,
                );
                (pa, pa)
            }
            _ => (Vec2::ZERO, Vec2::ZERO),
        }
    }

    fn get_metric(&self) -> f64 {
        match self.count {
            1 => 0.0,
            2 => distance_squared(self.v[0].w, self.v[1].w).sqrt(),
            3 => cross_vv(
                Vec2::new(self.v[1].w.x - self.v[0].w.x, self.v[1].w.y - self.v[0].w.y),
                Vec2::new(self.v[2].w.x - self.v[0].w.x, self.v[2].w.y - self.v[0].w.y),
            ),
            _ => 0.0,
        }
    }

    fn solve2(&mut self) {
        let w1 = self.v[0].w;
        let w2 = self.v[1].w;
        let e12 = Vec2::new(w2.x - w1.x, w2.y - w1.y);
        let d12_2 = -(w1.x * e12.x + w1.y * e12.y);
        if d12_2 <= 0.0 {
            self.v[0].a = 1.0;
            self.count = 1;
            return;
        }
        let d12_1 = w2.x * e12.x + w2.y * e12.y;
        if d12_1 <= 0.0 {
            self.v[1].a = 1.0;
            self.count = 1;
            self.v[0] = self.v[1];
            return;
        }
        let inv = 1.0 / (d12_1 + d12_2);
        self.v[0].a = d12_1 * inv;
        self.v[1].a = d12_2 * inv;
        self.count = 2;
    }

    fn solve3(&mut self) {
        let w1 = self.v[0].w;
        let w2 = self.v[1].w;
        let w3 = self.v[2].w;

        let e12 = Vec2::new(w2.x - w1.x, w2.y - w1.y);
        let w1e12 = dot_vv(w1, e12);
        let w2e12 = dot_vv(w2, e12);
        let d12_1 = w2e12;
        let d12_2 = -w1e12;

        let e13 = Vec2::new(w3.x - w1.x, w3.y - w1.y);
        let w1e13 = dot_vv(w1, e13);
        let w3e13 = dot_vv(w3, e13);
        let d13_1 = w3e13;
        let d13_2 = -w1e13;

        let e23 = Vec2::new(w3.x - w2.x, w3.y - w2.y);
        let w2e23 = dot_vv(w2, e23);
        let w3e23 = dot_vv(w3, e23);
        let d23_1 = w3e23;
        let d23_2 = -w2e23;

        let n123 = cross_vv(e12, e13);
        let d123_1 = n123 * cross_vv(w2, w3);
        let d123_2 = n123 * cross_vv(w3, w1);
        let d123_3 = n123 * cross_vv(w1, w2);

        if d12_2 <= 0.0 && d13_2 <= 0.0 {
            self.v[0].a = 1.0;
            self.count = 1;
            return;
        }
        if d12_1 > 0.0 && d12_2 > 0.0 && d123_3 <= 0.0 {
            let inv = 1.0 / (d12_1 + d12_2);
            self.v[0].a = d12_1 * inv;
            self.v[1].a = d12_2 * inv;
            self.count = 2;
            return;
        }
        if d13_1 > 0.0 && d13_2 > 0.0 && d123_2 <= 0.0 {
            let inv = 1.0 / (d13_1 + d13_2);
            self.v[0].a = d13_1 * inv;
            self.v[2].a = d13_2 * inv;
            self.count = 2;
            self.v[1] = self.v[2];
            return;
        }
        if d12_1 <= 0.0 && d23_2 <= 0.0 {
            self.v[1].a = 1.0;
            self.count = 1;
            self.v[0] = self.v[1];
            return;
        }
        if d13_1 <= 0.0 && d23_1 <= 0.0 {
            self.v[2].a = 1.0;
            self.count = 1;
            self.v[0] = self.v[2];
            return;
        }
        if d23_1 > 0.0 && d23_2 > 0.0 && d123_1 <= 0.0 {
            let inv = 1.0 / (d23_1 + d23_2);
            self.v[1].a = d23_1 * inv;
            self.v[2].a = d23_2 * inv;
            self.count = 2;
            self.v[0] = self.v[2];
            return;
        }
        let inv = 1.0 / (d123_1 + d123_2 + d123_3);
        self.v[0].a = d123_1 * inv;
        self.v[1].a = d123_2 * inv;
        self.v[2].a = d123_3 * inv;
        self.count = 3;
    }
}

pub fn distance(output: &mut DistanceOutput, cache: &mut SimplexCache, input: &DistanceInput) {
    distance_ref(
        output,
        cache,
        input.proxy_a.as_shape_proxy(),
        input.proxy_b.as_shape_proxy(),
        &input.transform_a,
        &input.transform_b,
        input.use_radii,
    );
}

pub fn distance_ref(
    output: &mut DistanceOutput,
    cache: &mut SimplexCache,
    proxy_a: ShapeProxy<'_>,
    proxy_b: ShapeProxy<'_>,
    xf_a: &Transform,
    xf_b: &Transform,
    use_radii: bool,
) {
    // Analytic bit-exact fast path for circle-vs-circle (1 vertex each).
    if proxy_a.vertices.len() == 1 && proxy_b.vertices.len() == 1 {
        let mut pa = mul_x(xf_a, proxy_a.vertices[0]);
        let mut pb = mul_x(xf_b, proxy_b.vertices[0]);
        let mut dist = distance_squared(pa, pb).sqrt();
        cache.count = 1;
        cache.index_a = [0; 3];
        cache.index_b = [0; 3];
        cache.metric = 0.0;
        output.iterations = 0;
        if use_radii {
            let ra = proxy_a.m_radius;
            let rb = proxy_b.m_radius;
            if dist > ra + rb && dist > f64::MIN_POSITIVE {
                dist -= ra + rb;
                let mut normal = Vec2::new(pb.x - pa.x, pb.y - pa.y);
                normal.normalize();
                pa.x += ra * normal.x;
                pa.y += ra * normal.y;
                pb.x -= rb * normal.x;
                pb.y -= rb * normal.y;
            } else {
                let mid = Vec2::new(0.5 * (pa.x + pb.x), 0.5 * (pa.y + pb.y));
                pa = mid;
                pb = mid;
                dist = 0.0;
            }
        }
        output.point_a = pa;
        output.point_b = pb;
        output.distance = dist;
        return;
    }

    let mut simplex = Simplex::default();
    simplex.read_cache(cache, proxy_a, xf_a, proxy_b, xf_b);

    let mut save_a = [0usize; 3];
    let mut save_b = [0usize; 3];
    let mut distance_sqr1 = f64::MAX;

    const MAX_ITERS: usize = 20;
    let mut iter = 0usize;
    while iter < MAX_ITERS {
        let save_count = simplex.count;
        for i in 0..save_count {
            save_a[i] = simplex.v[i].index_a;
            save_b[i] = simplex.v[i].index_b;
        }
        match simplex.count {
            1 => {}
            2 => simplex.solve2(),
            3 => simplex.solve3(),
            _ => break,
        }
        if simplex.count == 3 {
            break;
        }
        let p = simplex.get_closest_point();
        let distance_sqr2 = p.length_squared();
        if distance_sqr2 >= distance_sqr1 {
            // Keep numerical monotonicity; stop when no closer point is found.
        }
        distance_sqr1 = distance_sqr2;

        let d = simplex.get_search_direction();
        if d.length_squared() < f64::MIN_POSITIVE * f64::MIN_POSITIVE {
            break;
        }

        let idx = simplex.count;
        let d_local_a = mul_tmv(&xf_a.r, d.neg());
        let d_local_b = mul_tmv(&xf_b.r, d);
        let index_a = proxy_a.get_support(d_local_a);
        let index_b = proxy_b.get_support(d_local_b);
        let w_a = mul_x(xf_a, proxy_a.get_vertex(index_a));
        let w_b = mul_x(xf_b, proxy_b.get_vertex(index_b));
        simplex.v[idx] = SimplexVertex {
            index_a,
            index_b,
            w_a,
            w_b,
            w: Vec2::new(w_b.x - w_a.x, w_b.y - w_a.y),
            a: 0.0,
        };
        iter += 1;

        let mut duplicate = false;
        for i in 0..save_count {
            if index_a == save_a[i] && index_b == save_b[i] {
                duplicate = true;
                break;
            }
        }
        if duplicate {
            break;
        }
        simplex.count += 1;
    }

    let (mut pa, mut pb) = simplex.get_witness_points();
    let mut dist = distance_squared(pa, pb).sqrt();
    output.iterations = iter;
    simplex.write_cache(cache);

    if use_radii {
        let ra = proxy_a.m_radius;
        let rb = proxy_b.m_radius;
        if dist > ra + rb && dist > f64::MIN_POSITIVE {
            dist -= ra + rb;
            let mut normal = Vec2::new(pb.x - pa.x, pb.y - pa.y);
            normal.normalize();
            pa.x += ra * normal.x;
            pa.y += ra * normal.y;
            pb.x -= rb * normal.x;
            pb.y -= rb * normal.y;
        } else {
            let mid = Vec2::new(0.5 * (pa.x + pb.x), 0.5 * (pa.y + pb.y));
            pa = mid;
            pb = mid;
            dist = 0.0;
        }
    }

    output.point_a = pa;
    output.point_b = pb;
    output.distance = dist;
}
