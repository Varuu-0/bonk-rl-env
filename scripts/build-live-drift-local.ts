import * as esbuild from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';

const HEADER = `// ==UserScript==
// @name         Bonk.io In-Browser Drift Overlay (0ms Local Engine)
// @namespace    bonk-rl-env
// @version      1.0.0
// @description  Runs the bundled bonk-native-core physics engine directly inside bonk.io for 0ms same-frame overlay comparison (no local server needed).
// @match        https://bonk.io/gameframe-release.html
// @match        https://bonk.io/*
// @run-at       document-start
// @grant        unsafeWindow
// ==/UserScript==
`;

async function main(): Promise<void> {
  const entry = path.resolve('src/tools/bonk-live-drift-local.ts');
  const outFile = path.resolve('Webscripts/bonk-live-drift-local.user.js');

  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'browser',
    target: ['es2020'],
    format: 'iife',
    minify: false,
    plugins: [
      {
        name: 'shim-node-zlib',
        setup(build) {
          build.onResolve({ filter: /^node:zlib$/ }, () => ({
            path: 'node:zlib',
            namespace: 'node-zlib-shim',
          }));
          build.onLoad({ filter: /.*/, namespace: 'node-zlib-shim' }, () => ({
            contents:
              'export function inflateSync() { throw new Error("node:zlib is unavailable in browser userscript"); }',
            loader: 'js',
          }));
        },
      },
    ],
  });

  const code = result.outputFiles[0].text;
  fs.writeFileSync(outFile, HEADER + code, 'utf8');
  console.log(`Built ${path.relative(process.cwd(), outFile)} (${Buffer.byteLength(code, 'utf8')} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
