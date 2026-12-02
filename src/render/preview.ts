import * as fs from 'node:fs';
import * as path from 'node:path';
import { createPreviewFrameStepper } from './preview-loop';
import { loadNativeMapFile, nativeMapGeometry } from './native-map-render';
import { renderNativeMapSvg } from './render-wiring';
import { parseArgs, parseIntArg, resolvePreviewMap } from './preview-shared';

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const mapPath = resolvePreviewMap(args.map);
  const map = loadNativeMapFile(mapPath);
  const ticks = parseIntArg(args.ticks, 1, 'ticks');
  const outDir = args.out || 'render-preview';
  const width = parseIntArg(args.width, 730, 'width');
  const height = parseIntArg(args.height, 500, 'height');
  const geometry = nativeMapGeometry(map);
  const stepPreview = createPreviewFrameStepper((tick) =>
    renderNativeMapSvg({ geometry, width, height, title: `${path.basename(mapPath)} frame ${tick}` }),
  );

  fs.mkdirSync(outDir, { recursive: true });
  for (let tick = 0; tick < ticks; tick += 1) {
    const frame = stepPreview(tick);
    fs.writeFileSync(path.join(outDir, `frame_${String(tick).padStart(4, '0')}.svg`), frame.frame);
  }
  console.log(`Wrote ${ticks} SVG frame(s) to ${outDir} (map=${mapPath})`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
