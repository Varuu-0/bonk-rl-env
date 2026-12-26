import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CanvasSimulation, convertMapForRunner } from '../../src/render/canvas-runner';

describe('CanvasSimulation', () => {
  it('converts an exported top-100 map and steps native physics cleanly', () => {
    const mapPath = 'maps/top100/bonk_Battle_for_the_swing_13734.json';
    const raw = JSON.parse(fs.readFileSync(mapPath, 'utf8')) as Record<string, unknown>;
    const converted = convertMapForRunner(raw, 'battle for the swing');

    const sim = new CanvasSimulation(mapPath, converted, 'b');
    try {
      const start = sim.snapshot();
      expect(start.tick).toBe(0);
      expect(start.disc).not.toBeNull();
      expect(start.physics.bodies.length).toBeGreaterThan(0);

      // Hold right for 30 ticks (1 second at 30 TPS).
      sim.inputBits = 2;
      let latest = start;
      for (let i = 0; i < 30; i++) {
        latest = sim.step();
      }

      expect(latest.tick).toBe(30);
      expect(latest.disc).not.toBeNull();
      expect(latest.disc!.x).not.toBe(start.disc!.x);
      expect(latest.disc!.y).not.toBe(start.disc!.y);

      sim.reset();
      expect(sim.snapshot().tick).toBe(0);
    } finally {
      sim.dispose();
    }
  });

  it('triggers the native 90-tick restart countdown when everyone dies (re: false)', () => {
    const mapPath = 'synthetic-open-ledge';
    const raw = {
      v: 15,
      s: { re: false, nc: false, pq: 1, gd: 25, fl: false },
      m: { n: 'Open Ledge', a: 'test', dbid: 2, dbv: 2, mo: 'b' },
      physics: {
        ppm: 12,
        bro: [0],
        shapes: [{ type: 'bx', c: [0, 0], a: 0, w: 120, h: 20, sk: false }],
        fixtures: [{ sh: 0, n: 'floor', fr: 0.3, fp: null, re: 0.5, de: 1, f: 0x444444, d: false, np: false, ng: false, ig: false }],
        bodies: [{ p: [0, 80], a: 0, lv: [0, 0], av: 0, cf: { x: 0, y: 0, w: true, ct: 0 }, fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 }, fx: [0], s: { type: 's', n: 'b', fric: 0.3, fricp: false, re: 0.5, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true } }],
        joints: [],
      },
      spawns: [
        { x: 0, y: 0, xv: 0, yv: 0, priority: 5, r: true, f: true, b: true, gr: false, ye: false, n: 'Spawn' },
      ],
      capZones: [],
    };
    const converted = convertMapForRunner(raw, 'Open Ledge');

    const sim = new CanvasSimulation(mapPath, converted, 'b');
    try {
      // Run right off the map until death triggers fte.
      sim.inputBits = 2;
      let sawEnd = false;
      let sawRestart = false;
      for (let i = 0; i < 400; i++) {
        const snap = sim.step();
        if (snap.fte >= 0 && snap.endReason === 'all-dead') sawEnd = true;
        if (sawEnd && snap.round === 2 && snap.fte === -1) {
          sawRestart = true;
          break;
        }
      }
      expect(sawEnd).toBe(true);
      expect(sawRestart).toBe(true);
    } finally {
      sim.dispose();
    }
  });

  it('uses native team spawn flags and green/yellow fallback rules', () => {
    const mapPath = 'synthetic-team-map';
    const raw = {
      v: 15,
      s: { re: false, nc: false, pq: 1, gd: 25, fl: false },
      m: { n: 'Team Spawns', a: 'test', dbid: 1, dbv: 2, mo: 'b' },
      physics: {
        ppm: 12,
        bro: [0],
        shapes: [{ type: 'bx', c: [0, 0], a: 0, w: 600, h: 20, sk: false }],
        fixtures: [{ sh: 0, n: 'floor', fr: 0.3, fp: null, re: 0.5, de: 1, f: 0x444444, d: false, np: false, ng: false, ig: false }],
        bodies: [{ p: [0, 120], a: 0, lv: [0, 0], av: 0, cf: { x: 0, y: 0, w: true, ct: 0 }, fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 }, fx: [0], s: { type: 's', n: 'b', fric: 0.3, fricp: false, re: 0.5, de: 1, ld: 0, ad: 0, fr: false, bu: false, f_c: 1, f_p: true, f_1: true, f_2: true, f_3: true, f_4: true } }],
        joints: [],
      },
      spawns: [
        { x: -100, y: 0, xv: 0, yv: 0, priority: 5, r: true, f: false, b: false, gr: false, ye: false, n: 'RedSpawn' },
        { x: 100, y: 0, xv: 0, yv: 0, priority: 5, r: false, f: false, b: true, gr: false, ye: false, n: 'BlueSpawn' },
        { x: 0, y: 0, xv: 0, yv: 0, priority: 5, r: false, f: true, b: false, gr: false, ye: false, n: 'FfaSpawn' },
      ],
      capZones: [],
    };
    const converted = convertMapForRunner(raw, 'Team Spawns');
    const sim = new CanvasSimulation(mapPath, converted, 'b');
    try {
      sim.team = 2; // Red
      sim.reset();
      expect(sim.snapshot().chosenSpawnIndex).toBe(0);

      sim.team = 3; // Blue
      sim.reset();
      expect(sim.snapshot().chosenSpawnIndex).toBe(1);

      sim.team = 4; // Green -> falls back to Red
      sim.reset();
      expect(sim.snapshot().chosenSpawnIndex).toBe(0);

      sim.team = 5; // Yellow -> falls back to Blue
      sim.reset();
      expect(sim.snapshot().chosenSpawnIndex).toBe(1);

      sim.team = 1; // FFA
      sim.reset();
      expect(sim.snapshot().chosenSpawnIndex).toBe(2);
    } finally {
      sim.dispose();
    }
  });
});
