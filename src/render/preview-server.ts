import * as http from 'node:http';
import * as path from 'node:path';
import { createPreviewFrameStepper } from './preview-loop';
import { loadNativeMapFile, nativeMapGeometry } from './native-map-render';
import { renderNativeMapSvg } from './render-wiring';
import { parseArgs, parseIntArg, parsePositiveIntArg, selectPreviewMap } from './preview-shared';

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const mapPath = await selectPreviewMap(args.map);
  const map = loadNativeMapFile(mapPath);
  const geometry = nativeMapGeometry(map);
  const ticks = parseIntArg(args.ticks, 0, 'ticks');
  const fps = parsePositiveIntArg(args.fps, 30, 'fps');
  const width = parseIntArg(args.width, 730, 'width');
  const height = parseIntArg(args.height, 500, 'height');
  const port = parsePositiveIntArg(args.port, 4173, 'port');
  const frame = createPreviewFrameStepper((tick) =>
    renderNativeMapSvg({
      geometry,
      width,
      height,
      title: `${path.basename(mapPath)} frame ${tick}`,
    }),
  );
  const html = `<!doctype html><meta charset="utf-8"><title>Native map preview</title>
<style>body{margin:0;background:#16191d;color:#eee;font:14px system-ui}header{padding:10px 14px;border-bottom:1px solid #394049}main{padding:12px}img{display:block;width:min(100%,1100px);height:auto;background:#fff}</style>
<header>${path.basename(mapPath)} <span id="tick">frame 0</span></header><main><img id="map" alt="Native map rendering"></main>
<script>const es=new EventSource('/frames');es.onmessage=e=>{const f=JSON.parse(e.data);document.getElementById('map').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(f.svg);document.getElementById('tick').textContent='frame '+f.tick}</script>`;
  const server = http.createServer((request, response) => {
    if (request.url === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(html);
    } else if (request.url === '/frames') {
      response.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      });
      let tick = 0;
      const timer = setInterval(
        () => {
          response.write(`data: ${JSON.stringify(frame(tick++))}\n\n`);
          if (ticks > 0 && tick >= ticks) {
            clearInterval(timer);
            response.end();
          }
        },
        Math.max(1, Math.floor(1000 / fps)),
      );
      request.on('close', () => clearInterval(timer));
    } else {
      response.writeHead(404);
      response.end('Not found');
    }
  });

  server.listen(port, '127.0.0.1', () => console.log(`Native map preview: http://127.0.0.1:${port}`));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
