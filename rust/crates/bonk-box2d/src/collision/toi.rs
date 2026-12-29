//! Continuous collision detection (`b2TimeOfImpact` & `b2SeparationFunction`).

use crate::collision::distance::{DistanceOutput, DistanceProxy, ShapeProxy, SimplexCache};
use crate::math::{cross_vf, dot_vv, mul_mv, mul_x, Sweep, Transform, Vec2};
use crate::settings::LINEAR_SLOP;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TOIState {
    Unknown,
    Failed,
    Overlapped,
    Touching,
    Separated,
}

#[derive(Clone, Debug, Default)]
pub struct TOIInput {
    pub proxy_a: DistanceProxy,
    pub proxy_b: DistanceProxy,
    pub sweep_a: Sweep,
    pub sweep_b: Sweep,
    pub t_max: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct TOIOutput {
    pub state: TOIState,
    pub t: f64,
}

impl Default for TOIOutput {
    fn default() -> Self {
        Self {
            state: TOIState::Unknown,
            t: 0.0,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum SeparationType {
    Points,
    FaceA,
    FaceB,
}

struct SeparationFunction<'a> {
    proxy_a: ShapeProxy<'a>,
    proxy_b: ShapeProxy<'a>,
    sep_type: SeparationType,
    local_point: Vec2,
    axis: Vec2,
}

impl<'a> SeparationFunction<'a> {
    fn initialize_xf(
        cache: &SimplexCache,
        proxy_a: ShapeProxy<'a>,
        xf_a: &Transform,
        proxy_b: ShapeProxy<'a>,
        xf_b: &Transform,
    ) -> (Self, f64) {
        if cache.count == 1 {
            let local_point_a = proxy_a.get_vertex(cache.index_a[0]);
            let local_point_b = proxy_b.get_vertex(cache.index_b[0]);
            let point_a = mul_x(xf_a, local_point_a);
            let point_b = mul_x(xf_b, local_point_b);
            let mut axis = Vec2::new(point_b.x - point_a.x, point_b.y - point_a.y);
            let s = axis.normalize();
            (
                Self {
                    proxy_a,
                    proxy_b,
                    sep_type: SeparationType::Points,
                    local_point: Vec2::ZERO,
                    axis,
                },
                s,
            )
        } else if cache.index_b[0] == cache.index_b[1] {
            // Matches Box2DWeb `b2SeparationFunction.Initialize` (`box2d.ts:2008-2033`).
            let local_point_a1 = proxy_a.get_vertex(cache.index_a[0]);
            let local_point_a2 = proxy_a.get_vertex(cache.index_a[1]);
            let local_point_b = proxy_b.get_vertex(cache.index_b[0]);
            let local_point = Vec2::new(
                0.5 * (local_point_a1.x + local_point_a2.x),
                0.5 * (local_point_a1.y + local_point_a2.y),
            );
            let mut axis = cross_vf(
                Vec2::new(local_point_a2.x - local_point_a1.x, local_point_a2.y - local_point_a1.y),
                1.0,
            );
            axis.normalize();
            let normal = mul_mv(&xf_a.r, axis);
            let point_a = mul_x(xf_a, local_point);
            let point_b = mul_x(xf_b, local_point_b);
            let mut s = dot_vv(Vec2::new(point_b.x - point_a.x, point_b.y - point_a.y), normal);
            if s < 0.0 {
                axis = axis.neg();
                s = -s;
            }
            (
                Self {
                    proxy_a,
                    proxy_b,
                    sep_type: SeparationType::FaceA,
                    local_point,
                    axis,
                },
                s,
            )
        } else {
            // Box2DWeb typo `else if (cache.indexA[0] == cache.indexA[0])` (`box2d.ts:2034`)
            // makes FaceB the unconditional fallback for count == 2 when indexB differs.
            let local_point_b1 = proxy_b.get_vertex(cache.index_b[0]);
            let local_point_b2 = proxy_b.get_vertex(cache.index_b[1]);
            let local_point_a = proxy_a.get_vertex(cache.index_a[0]);
            let local_point = Vec2::new(
                0.5 * (local_point_b1.x + local_point_b2.x),
                0.5 * (local_point_b1.y + local_point_b2.y),
            );
            let mut axis = cross_vf(
                Vec2::new(local_point_b2.x - local_point_b1.x, local_point_b2.y - local_point_b1.y),
                1.0,
            );
            axis.normalize();
            let normal = mul_mv(&xf_b.r, axis);
            let point_b = mul_x(xf_b, local_point);
            let point_a = mul_x(xf_a, local_point_a);
            let mut s = dot_vv(Vec2::new(point_a.x - point_b.x, point_a.y - point_b.y), normal);
            if s < 0.0 {
                axis = axis.neg();
                s = -s;
            }
            (
                Self {
                    proxy_a,
                    proxy_b,
                    sep_type: SeparationType::FaceB,
                    local_point,
                    axis,
                },
                s,
            )
        }
    }

    #[inline]
    fn find_min_separation_xf(&self, xf_a: &Transform, xf_b: &Transform) -> (f64, usize, usize) {
        match self.sep_type {
            SeparationType::Points => {
                let axis_a = Vec2::new(
                    dot_vv(self.axis, xf_a.r.col1),
                    dot_vv(self.axis, xf_a.r.col2),
                );
                let axis_b = Vec2::new(
                    -dot_vv(self.axis, xf_b.r.col1),
                    -dot_vv(self.axis, xf_b.r.col2),
                );
                let idx_a = self.proxy_a.get_support(axis_a);
                let idx_b = self.proxy_b.get_support(axis_b);
                let pa = mul_x(xf_a, self.proxy_a.get_vertex(idx_a));
                let pb = mul_x(xf_b, self.proxy_b.get_vertex(idx_b));
                let sep = dot_vv(Vec2::new(pb.x - pa.x, pb.y - pa.y), self.axis);
                (sep, idx_a, idx_b)
            }
            SeparationType::FaceA => {
                let normal = mul_mv(&xf_a.r, self.axis);
                let pa = mul_x(xf_a, self.local_point);
                let axis_b = Vec2::new(-dot_vv(normal, xf_b.r.col1), -dot_vv(normal, xf_b.r.col2));
                let idx_b = self.proxy_b.get_support(axis_b);
                let pb = mul_x(xf_b, self.proxy_b.get_vertex(idx_b));
                let sep = dot_vv(Vec2::new(pb.x - pa.x, pb.y - pa.y), normal);
                (sep, 0, idx_b)
            }
            SeparationType::FaceB => {
                let normal = mul_mv(&xf_b.r, self.axis);
                let pb = mul_x(xf_b, self.local_point);
                let axis_a = Vec2::new(-dot_vv(normal, xf_a.r.col1), -dot_vv(normal, xf_a.r.col2));
                let idx_a = self.proxy_a.get_support(axis_a);
                let pa = mul_x(xf_a, self.proxy_a.get_vertex(idx_a));
                let sep = dot_vv(Vec2::new(pa.x - pb.x, pa.y - pb.y), normal);
                (sep, idx_a, 0)
            }
        }
    }

    #[inline]
    fn evaluate_xf(&self, xf_a: &Transform, xf_b: &Transform) -> f64 {
        let (sep, _, _) = self.find_min_separation_xf(xf_a, xf_b);
        sep
    }
}

#[inline]
fn eval_sweep_transform(sweep: &Sweep, xf: &mut Transform, alpha: f64, rot_fixed: bool) {
    if rot_fixed {
        xf.position.x = (1.0 - alpha) * sweep.c0.x + alpha * sweep.c.x;
        xf.position.y = (1.0 - alpha) * sweep.c0.y + alpha * sweep.c.y;
        xf.position.x -= xf.r.col1.x * sweep.local_center.x + xf.r.col2.x * sweep.local_center.y;
        xf.position.y -= xf.r.col1.y * sweep.local_center.x + xf.r.col2.y * sweep.local_center.y;
    } else {
        sweep.get_transform(xf, alpha);
    }
}

/// Zero-copy TOI call borrowing shape vertices directly from `&Shape`.
pub fn time_of_impact_ref(
    output: &mut TOIOutput,
    proxy_a: ShapeProxy<'_>,
    proxy_b: ShapeProxy<'_>,
    sweep_a: Sweep,
    sweep_b: Sweep,
) {
    output.state = TOIState::Unknown;

    let radius = proxy_a.m_radius + proxy_b.m_radius;
    let tolerance = LINEAR_SLOP;
    let mut alpha = 0.0f64;
    const K_MAX_ITERATIONS: usize = 1000;
    let mut iter = 0usize;
    let mut target = 0.0f64;

    let mut cache = SimplexCache::default();
    let mut dist_out = DistanceOutput::default();
    let mut xf_a = Transform::default();
    let mut xf_b = Transform::default();
    let rot_a_fixed = sweep_a.a0 == sweep_a.a;
    let rot_b_fixed = sweep_b.a0 == sweep_b.a;
    if rot_a_fixed {
        xf_a.r.set_angle(sweep_a.a0);
    }
    if rot_b_fixed {
        xf_b.r.set_angle(sweep_b.a0);
    }
    let mut eval_xf_a = xf_a;
    let mut eval_xf_b = xf_b;

    loop {
        eval_sweep_transform(&sweep_a, &mut xf_a, alpha, rot_a_fixed);
        eval_sweep_transform(&sweep_b, &mut xf_b, alpha, rot_b_fixed);
        crate::collision::distance::distance_ref(
            &mut dist_out,
            &mut cache,
            proxy_a,
            proxy_b,
            &xf_a,
            &xf_b,
            false,
        );

        if dist_out.distance <= 0.0 {
            alpha = 1.0;
            output.state = TOIState::Overlapped;
            break;
        }

        let (fcn, _) =
            SeparationFunction::initialize_xf(&cache, proxy_a, &xf_a, proxy_b, &xf_b);
        let separation = fcn.evaluate_xf(&xf_a, &xf_b);
        if separation <= 0.0 {
            alpha = 1.0;
            output.state = TOIState::Overlapped;
            break;
        }

        if iter == 0 {
            if separation > radius {
                target = (radius - tolerance).max(0.75 * radius);
            } else {
                target = (separation - tolerance).max(0.02 * radius);
            }
        }
        if separation - target < 0.5 * tolerance {
            if iter == 0 {
                alpha = 1.0;
                output.state = TOIState::Separated;
                break;
            }
            output.state = TOIState::Touching;
            break;
        }

        let mut new_alpha = alpha;
        {
            let mut x1 = alpha;
            let mut x2 = 1.0f64;
            let mut f1 = separation;
            eval_sweep_transform(&sweep_a, &mut eval_xf_a, x2, rot_a_fixed);
            eval_sweep_transform(&sweep_b, &mut eval_xf_b, x2, rot_b_fixed);
            let mut f2 = fcn.evaluate_xf(&eval_xf_a, &eval_xf_b);
            if f2 >= target {
                alpha = 1.0;
                output.state = TOIState::Separated;
                break;
            }
            let mut root_iter = 0usize;
            loop {
                let x = if (root_iter & 1) != 0 {
                    x1 + (target - f1) * (x2 - x1) / (f2 - f1)
                } else {
                    0.5 * (x1 + x2)
                };
                eval_sweep_transform(&sweep_a, &mut eval_xf_a, x, rot_a_fixed);
                eval_sweep_transform(&sweep_b, &mut eval_xf_b, x, rot_b_fixed);
                let f = fcn.evaluate_xf(&eval_xf_a, &eval_xf_b);
                if (f - target).abs() < 0.025 * tolerance {
                    new_alpha = x;
                    break;
                }
                if f > target {
                    x1 = x;
                    f1 = f;
                } else {
                    x2 = x;
                    f2 = f;
                }
                root_iter += 1;
                if root_iter == 50 {
                    break;
                }
            }
        }

        if new_alpha < (1.0 + 100.0 * f64::MIN_POSITIVE) * alpha {
            output.state = TOIState::Touching;
            break;
        }
        alpha = new_alpha;
        iter += 1;
        if iter == K_MAX_ITERATIONS {
            output.state = TOIState::Failed;
            break;
        }
    }

    output.t = alpha;
}

/// Port of `b2TimeOfImpact.TimeOfImpact` (Box2DWeb 2.1alpha, `box2d.ts:2422-2525`).
pub fn time_of_impact(output: &mut TOIOutput, input: &TOIInput) {
    time_of_impact_ref(
        output,
        input.proxy_a.as_shape_proxy(),
        input.proxy_b.as_shape_proxy(),
        input.sweep_a,
        input.sweep_b,
    );
}
