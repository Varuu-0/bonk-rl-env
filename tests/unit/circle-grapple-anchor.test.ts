import { describe, it, expect } from 'vitest';
import { createNativeMapModeSession, createNativeMapSession } from '../../src/core/native-map-session';
import type { NativeMap } from '../../src/core/native-map-codec';

function makeCircleGrappleMap(bodyType: 's' | 'd'): NativeMap {
  return {
    v: 15,
    s: { re: false, nc: false, pq: 1, gd: 0, fl: true },
    m: {
      a: 'test',
      n: 'Circle Grapple Test',
      dbv: 2,
      dbid: -1,
      authid: -1,
      date: '',
      rxid: 0,
      rxn: '',
      rxa: '',
      rxdb: 1,
      cr: [],
      pub: false,
      mo: 'sp',
    },
    physics: {
      ppm: 12,
      bro: [0],
      shapes: [{ type: 'ci', r: 12, c: [0, 0], sk: false }],
      fixtures: [{ sh: 0, n: 'Circle', fr: 0, fp: null, re: 0.8, de: 0.3, f: 0xffffff, d: false, np: false, ng: false, ig: false }],
      bodies: [
        {
          p: [0, 0],
          a: 0,
          lv: [0, 0],
          av: 0,
          cf: { x: 0, y: 0, w: true, ct: 0 },
          fx: [0],
          fz: { on: false, x: 0, y: 0, d: true, p: true, a: true, t: 0, cf: 0 },
          s: { type: bodyType, n: 'TargetCircle', fric: 0, fricp: false, re: 0.8, de: 0.3, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true },
        },
      ],
      joints: [],
    },
    spawns: [{ x: 60, y: 0, xv: 0, yv: 0, priority: 5, r: true, f: true, b: true, gr: false, ye: false, n: 'S' }],
    capZones: [],
  };
}

describe('circle grapple anchor direction', () => {
  it('anchors on the circle rim toward the disc for static ClassicPhysics backend', () => {
    const session = createNativeMapModeSession({
      map: makeCircleGrappleMap('s'),
      mode: 'sp',
      players: [{ id: 0, team: 1 }],
      seed: 1,
      countdownTicks: 5,
    });
    try {
      for (let t = 0; t < 6; t++) session.step({ 0: 0 });
      const snap = session.step({ 0: 32 }); // grapple right-side circle centered at x = 365/12 = 30.4167
      const disc = snap.discs[0]!;
      expect(disc.swing).toBeDefined();
      const centerX = 365 / 12;
      const anchorWorldX = centerX + disc.swing!.p[0];
      // Anchor must lie on the right rim toward the disc (~31.4167), NOT behind the disc (~39.4167)
      expect(anchorWorldX).toBeGreaterThan(centerX);
      expect(anchorWorldX).toBeLessThan(disc.x);
      expect(anchorWorldX).toBeCloseTo(centerX + 1, 4);
      expect(disc.swing!.l).toBeCloseTo(4, 4);
    } finally {
      session.dispose();
    }
  });

  it('anchors toward the disc and pulls a dynamic circle body toward the disc', () => {
    const session = createNativeMapSession({
      map: makeCircleGrappleMap('d'),
      mode: 'sp',
      players: [{ id: 0, team: 1 }],
      seed: 1,
      countdownTicks: 5,
    });
    try {
      for (let t = 0; t < 6; t++) session.step({ 0: 0 });
      const attachSnap = session.step({ 0: 32 });
      const disc = attachSnap.discs[0]!;
      expect(disc.swing).toBeDefined();
      expect(disc.swing!.p[0]).toBeCloseTo(1, 4);
      expect(disc.swing!.l).toBeCloseTo(4, 4);

      // Step away rightward while holding grapple+right so the rope pulls the dynamic circle right (+xv)
      let pulled = attachSnap;
      for (let t = 0; t < 5; t++) {
        pulled = session.step({ 0: 34 });
      }
      const circleVelX = pulled.physics!.bodies[0]!.lv[0];
      expect(circleVelX).toBeGreaterThan(0);
    } finally {
      session.dispose();
    }
  });
});
