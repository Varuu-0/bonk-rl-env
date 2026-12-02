import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { nativeMapGeometry } from '../../src/render/native-map-render';
import { renderNativeMapSvg } from '../../src/render/render-wiring';

describe('native physics and rendering public facade', () => {
  it('renders a tracked native exporter map with stable SVG output', () => {
    const file = path.join(process.cwd(), 'maps', 'bonk_Simple_1v1_123.json');
    const map = JSON.parse(fs.readFileSync(file, 'utf8'));
    const svg = renderNativeMapSvg({ geometry: nativeMapGeometry(map), width: 730, height: 500 });
    expect(svg).toContain('<svg');
    expect(svg).toContain('<polygon');
    expect(renderNativeMapSvg({ geometry: nativeMapGeometry(map), width: 730, height: 500 })).toBe(svg);
  });

  it('rejects incomplete exporter geometry instead of rendering an empty map', () => {
    expect(() => nativeMapGeometry({})).toThrow(/requires physicsBodies, physicsFixtures, and physicsShapes/);
    expect(() => nativeMapGeometry({ physicsBodies: [], physicsFixtures: [], physicsShapes: [] })).not.toThrow();
  });
});
