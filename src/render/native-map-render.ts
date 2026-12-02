import { readFileSync } from 'node:fs';
import { geometryFromExport, type MapGeometryInput } from './map-geometry';

export type RenderMapSource = Record<string, unknown>;

/** Load an exported native map JSON file for rendering. */
export function loadNativeMapFile(file: string): RenderMapSource {
  return JSON.parse(readFileSync(file, 'utf8')) as RenderMapSource;
}

export function nativeMapGeometry(map: RenderMapSource | Record<string, unknown>): MapGeometryInput {
  const capZones = Array.isArray(map.capZones)
    ? map.capZones.map((zone: any, index: number) => ({ index, fixtureIndex: zone.i ?? zone.fixtureIndex ?? -1 }))
    : [];
  return geometryFromExport(map, capZones);
}
