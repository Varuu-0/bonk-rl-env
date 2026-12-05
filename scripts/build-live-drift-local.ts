import * as esbuild from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';

const HEADER = `// ==UserScript==
// @name         Bonk.io In-Browser Drift Overlay (0ms Local Engine)
// @namespace    bonk-rl-env
// @version      1.0.1
// @description  Runs the bundled bonk-native-core physics engine directly inside bonk.io for 0ms same-frame overlay comparison (no local server needed).
// @match        https://bonk.io/gameframe-release.html
// @match        https://bonk.io/*
// @match        https://bonk2.io/gameframe-release.html
// @match        https://bonk2.io/*
// @run-at       document-start
// @grant        unsafeWindow
// ==/UserScript==
/*
 * Bonk.io In-Browser Drift Overlay - bundled userscript.
 *
 * GENERATED FILE - do not edit by hand.
 * Source:  src/tools/bonk-live-drift-local.ts   (userscript runtime)
 * Rebuild: npm run build:drift-userscript
 *
 * Bundle layout
 *   1. bonk-native-core physics + session modules (src/vendor/box2d.ts, src/core/*)
 *   2. Userscript runtime from src/tools/bonk-live-drift-local.ts, split into
 *      ten labelled parts. Search for "SECTION n:" to jump to any of them:
 *
 *        SECTION 1  Types, contracts and constants
 *        SECTION 2  Local session creation and spawn-seed matching
 *        SECTION 3  Map and per-tick drift comparators
 *        SECTION 4  Entrypoint and runtime state
 *        SECTION 5  Bonk state and input extractors
 *        SECTION 6  Rollback fingerprinting and detection
 *        SECTION 7  Round lifecycle and per-tick step hook
 *        SECTION 8  alpha2s.js hook injection and standalone bootstrap
 *        SECTION 9  Canvas overlay renderer
 *        SECTION 10 Trace export, HUD mounting and public window API
 */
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
    legalComments: 'inline',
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
