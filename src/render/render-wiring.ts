import { buildGeometry, type MapGeometryInput } from './map-geometry';
import { buildSim, type SimSnapshot } from './sim-layer';
import { computeCamera, type Camera } from './render-math';
import { renderFrameSvg, type SvgRasterizerOptions } from './svg-rasterizer';

export { computeCamera, type Camera };

export interface NativeMapRenderOptions extends SvgRasterizerOptions {
  geometry: MapGeometryInput;
  ppm?: number;
  camera?: Camera;
  snapshot?: SimSnapshot;
}

/** Render a native map and optional native simulation snapshot as SVG. */
export function renderNativeMapSvg(options: NativeMapRenderOptions): string {
  const width = options.width;
  const height = options.height;
  const camera = options.camera ?? computeCamera(width, height, options.ppm ?? 12);
  const geometry = buildGeometry(options.geometry, camera);
  const simulation = options.snapshot ? buildSim(options.snapshot, camera, options.ppm ?? 12) : [];
  return renderFrameSvg(geometry, simulation, {
    width,
    height,
    title: options.title,
  });
}
