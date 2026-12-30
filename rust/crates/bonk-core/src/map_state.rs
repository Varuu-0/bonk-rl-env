//! Flat, pre-normalized map state structs matching `src/core/native-map-state.ts`.
//!
//! Maps are decoded once in TypeScript and passed here directly with zero
//! per-tick descriptor/prototype re-validation.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NativeBodyType {
    Static,
    Dynamic,
    Kinematic,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeShapeBox {
    pub w: f64,
    pub h: f64,
    pub c: [f64; 2],
    pub a: f64,
    pub sk: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeShapeCircle {
    pub r: f64,
    pub c: [f64; 2],
    pub a: f64,
    pub sk: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeShapePolygon {
    pub v: Vec<[f64; 2]>,
    pub c: [f64; 2],
    pub a: f64,
    pub s: f64,
    pub sk: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeShapeChain {
    pub v: Vec<[f64; 2]>,
    pub c: [f64; 2],
    pub a: f64,
    pub s: f64,
    pub l: bool,
    pub sk: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub enum NativeShape {
    Box(NativeShapeBox),
    Circle(NativeShapeCircle),
    Polygon(NativeShapePolygon),
    Chain(NativeShapeChain),
}

impl NativeShape {
    #[inline]
    pub fn sk(&self) -> bool {
        match self {
            NativeShape::Box(s) => s.sk,
            NativeShape::Circle(s) => s.sk,
            NativeShape::Polygon(s) => s.sk,
            NativeShape::Chain(s) => s.sk,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeFixture {
    pub sh: usize,
    pub n: String,
    pub fr: Option<f64>,
    pub fp: Option<bool>,
    pub re: Option<f64>,
    pub de: Option<f64>,
    pub f: u32,
    pub d: bool,
    pub np: bool,
    pub ng: bool,
    pub ig: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeSurface {
    pub body_type: NativeBodyType,
    pub n: String,
    pub fric: f64,
    pub fricp: bool,
    pub re: f64,
    pub de: f64,
    pub ld: f64,
    pub ad: f64,
    pub fr: bool,
    pub bu: bool,
    pub f_c: u16,
    pub f_p: bool,
    pub f_1: bool,
    pub f_2: bool,
    pub f_3: bool,
    pub f_4: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct NativeConstantForce {
    pub x: f64,
    pub y: f64,
    pub ct: f64,
    pub w: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct NativeForceZone {
    pub on: bool,
    pub x: f64,
    pub y: f64,
    pub d: bool,
    pub p: bool,
    pub a: bool,
    pub t: i32,
    pub cf: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeBody {
    pub s: NativeSurface,
    pub p: [f64; 2],
    pub a: f64,
    pub lv: [f64; 2],
    pub av: f64,
    pub cf: NativeConstantForce,
    pub fz: NativeForceZone,
    pub fx: Vec<usize>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct JointCommon {
    pub cc: bool,
    pub bf: f64,
    pub dl: Option<bool>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct RevoluteJointData {
    pub common: JointCommon,
    pub la: f64,
    pub ua: f64,
    pub mmt: f64,
    pub ms: f64,
    pub el: bool,
    pub em: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct PrismaticJointData {
    pub common: JointCommon,
    pub lt: f64,
    pub ut: f64,
    pub mmf: f64,
    pub ms: f64,
    pub el: bool,
    pub em: bool,
    pub cd: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct DistanceJointData {
    pub common: JointCommon,
    pub fh: f64,
    pub dr: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub enum NativeJoint {
    Revolute {
        ba: i32,
        bb: i32,
        aa: [f64; 2],
        ab: [f64; 2],
        ra: f64,
        d: RevoluteJointData,
    },
    Prismatic {
        ba: i32,
        bb: i32,
        aa: [f64; 2],
        ab: [f64; 2],
        axa: [f64; 2],
        cs: i32,
        d: PrismaticJointData,
    },
    Distance {
        ba: i32,
        bb: i32,
        aa: [f64; 2],
        ab: [f64; 2],
        len: f64,
        d: DistanceJointData,
    },
    LinearPath {
        ba: i32,
        bb: i32,
        pax: f64,
        pay: f64,
        pa: f64,
        pf: f64,
        pms: f64,
        plen: f64,
        d: JointCommon,
    },
    LinearSpring {
        ba: i32,
        bb: i32,
        sax: f64,
        say: f64,
        sf: f64,
        slen: f64,
        d: JointCommon,
    },
    Gear {
        ja: usize,
        jb: usize,
        r: f64,
    },
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeMapPhysics {
    pub ftu: Option<i32>,
    pub ppm: f64,
    pub shapes: Vec<Option<NativeShape>>,
    pub fixtures: Vec<Option<NativeFixture>>,
    pub bodies: Vec<Option<NativeBody>>,
    pub joints: Vec<Option<NativeJoint>>,
    pub bro: Vec<usize>,
    pub ss: Vec<(usize, f64)>,
}

/// Compact per-match mutable kinematics for a single map body (`48 bytes`, `Copy`).
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct BodyRuntimeState {
    pub p: [f64; 2],
    pub a: f64,
    pub lv: [f64; 2],
    pub av: f64,
}

impl BodyRuntimeState {
    #[inline]
    pub fn from_body(b: &NativeBody) -> Self {
        Self {
            p: b.p,
            a: b.a,
            lv: b.lv,
            av: b.av,
        }
    }
}

/// Compact per-match mutable map state used by pooled `NativeSession`s.
///
/// Static geometry (`shapes`, `fixtures`, fixture names, body surfaces, `bro`, `ppm`)
/// stays inside the shared immutable `Arc<DynamicArena>`. This struct owns only the
/// fields that can change during a match.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct MapRuntimeState {
    pub ftu: Option<i32>,
    /// Flat per-body poses indexed identically to `NativeMapPhysics::bodies`.
    pub bodies: Vec<BodyRuntimeState>,
    /// Shrinking-shape extents (empty on maps with no shrinking shapes).
    pub ss: Vec<(usize, f64)>,
    /// Mutable joint list allocated only on maps that contain joints.
    pub joints: Option<Vec<Option<NativeJoint>>>,
}

impl MapRuntimeState {
    pub fn from_physics(physics: &NativeMapPhysics) -> Self {
        let mut bodies = Vec::with_capacity(physics.bodies.len());
        for maybe_b in &physics.bodies {
            bodies.push(match maybe_b {
                Some(b) => BodyRuntimeState::from_body(b),
                None => BodyRuntimeState::default(),
            });
        }
        let joints = if physics.joints.is_empty() {
            None
        } else {
            Some(physics.joints.clone())
        };
        Self {
            ftu: physics.ftu,
            bodies,
            ss: physics.ss.clone(),
            joints,
        }
    }

    pub fn reset_from_physics(&mut self, physics: &NativeMapPhysics) {
        self.ftu = physics.ftu;
        self.bodies.clear();
        self.bodies.reserve(physics.bodies.len());
        for maybe_b in &physics.bodies {
            self.bodies.push(match maybe_b {
                Some(b) => BodyRuntimeState::from_body(b),
                None => BodyRuntimeState::default(),
            });
        }
        self.ss.clear();
        self.ss.extend_from_slice(&physics.ss);
        if physics.joints.is_empty() {
            self.joints = None;
        } else {
            match self.joints.as_mut() {
                Some(dst) => {
                    dst.clear();
                    dst.extend(physics.joints.iter().cloned());
                }
                None => self.joints = Some(physics.joints.clone()),
            }
        }
    }

    /// Reconstructs a full `NativeMapPhysics` snapshot by overlaying mutable state
    /// onto an immutable base map definition.
    pub fn materialize(&self, base: &NativeMapPhysics) -> NativeMapPhysics {
        let mut out = base.clone();
        out.ftu = self.ftu;
        out.ss = self.ss.clone();
        for (idx, maybe_b) in out.bodies.iter_mut().enumerate() {
            if let (Some(b), Some(st)) = (maybe_b.as_mut(), self.bodies.get(idx)) {
                b.p = st.p;
                b.a = st.a;
                b.lv = st.lv;
                b.av = st.av;
            }
        }
        if let Some(ref j) = self.joints {
            out.joints = j.clone();
        }
        out
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct AuthoredCapZone {
    pub i: usize,
    pub ty: i32,
    pub l: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct CapZoneState {
    pub i: usize,
    pub ty: i32,
    pub l: f64,
    pub p: f64,
    pub o: i32,
    pub ot: i32,
    pub f: i32,
}

impl CapZoneState {
    /// Matches `createNativeClassicCapZones` (`src/core/native-classic-world.ts:477`):
    /// authored cap-zone duration `l` is in seconds and converted to 30 Hz ticks.
    pub fn from_authored(cz: &AuthoredCapZone) -> Self {
        Self {
            i: cz.i,
            ty: cz.ty,
            l: cz.l * 30.0,
            p: 0.0,
            o: -1,
            ot: -1,
            f: -1,
        }
    }
}

/// Exact port of `createNativeClassicCapZones` (`src/core/native-classic-world.ts:466-480`).
/// Deduplicates by fixture index `i` and drops entries referencing missing fixtures.
pub fn create_cap_zones(authored: &[AuthoredCapZone], physics: &NativeMapPhysics) -> Vec<CapZoneState> {
    let mut out = Vec::with_capacity(authored.len());
    let mut seen: Vec<usize> = Vec::with_capacity(authored.len());
    for cz in authored {
        if seen.contains(&cz.i) {
            continue;
        }
        let has_fixture = matches!(physics.fixtures.get(cz.i), Some(Some(_)));
        if !has_fixture {
            continue;
        }
        seen.push(cz.i);
        out.push(CapZoneState::from_authored(cz));
    }
    out
}
