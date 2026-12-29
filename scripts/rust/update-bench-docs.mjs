#!/usr/bin/env node
// Regenerates docs/assets/perf-bench-tui.svg and the auto-generated benchmark
// table in rust/README.md directly from `bench.rs --json=<path>` output.
//
// Usage:
//   node scripts/rust/update-bench-docs.mjs docs/assets/bench-latest.json [--parity-secs=0.42]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const parityFlag = args.find((a) => a.startsWith('--parity-secs='));
const positional = args.filter((a) => !a.startsWith('--'));
const jsonPath = path.resolve(positional[0] ?? path.join(ROOT, 'docs/assets/bench-latest.json'));
const svgPath = path.join(ROOT, 'docs/assets/perf-bench-tui.svg');
const singleThreadSvgPath = path.join(ROOT, 'docs/assets/perf-single-thread.svg');
const verificationSvgPath = path.join(ROOT, 'docs/assets/verification-pipeline.svg');
const readmePath = path.join(ROOT, 'rust/README.md');

const START_MARKER = '<!-- BENCH_TABLE_START -->';
const END_MARKER = '<!-- BENCH_TABLE_END -->';

const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const {
  commit = 'unknown',
  os = 'unknown',
  arch = 'unknown',
  logical_threads = 0,
  steps_per_pass = 0,
  passes = 1,
  random_movement = false,
  thread_tiers = [1, 4, 8],
  results = [],
} = data;

if (!results.length || !thread_tiers.length) {
  throw new Error(`Invalid benchmark JSON in ${jsonPath}: missing results or thread_tiers`);
}

const topTier = thread_tiers[thread_tiers.length - 1];
const inputMode = random_movement ? 'random 1-24t hold' : 'steady deterministic';
const fmtInt = (n) => Math.round(n).toLocaleString('en-US');
const fmtCompact = (n) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(Math.round(n));
};
const escXml = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

// 1. Build crisp vector SVG matching docs/assets/*.svg dark-card theme.
const width = 820;
const rowH = 34;
const startY = 104;
const height = startY + results.length * rowH + 48;
const barX = 278;
const barMaxW = 368;
const maxSps = Math.max(
  1,
  ...results.map((r) => r.tiers[r.tiers.length - 1]?.median_sps ?? 0),
);
const peakRow = results.reduce((best, r) =>
  (r.tiers[r.tiers.length - 1]?.median_sps ?? 0) >
  (best.tiers[best.tiers.length - 1]?.median_sps ?? 0)
    ? r
    : best,
);
const peakSps = peakRow.tiers[peakRow.tiers.length - 1]?.median_sps ?? 0;

const rowsSvg = results
  .map((r, i) => {
    const y = startY + i * rowH;
    const top = r.tiers[r.tiers.length - 1]?.median_sps ?? 0;
    const first = r.tiers[0]?.median_sps ?? 0;
    const barW = Math.max(4, (top / maxSps) * barMaxW);
    const ratio = top / maxSps;
    const fill = ratio >= 0.75 ? 'url(#btGreen)' : ratio >= 0.25 ? 'url(#btCyan)' : 'url(#btAmber)';
    const labelCol = ratio >= 0.75 ? '#6ee7b7' : ratio >= 0.25 ? '#7dd3fc' : '#fcd34d';
    const games = Math.floor(top / 30);
    return `  <text x="28" y="${y + 15}" fill="#f0f6fc" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" font-weight="700">${escXml(r.name)}</text>
  <text x="134" y="${y + 15}" fill="#8b949e" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5">${escXml(r.map_desc)}</text>
  <rect x="${barX}" y="${y + 3}" width="${barMaxW}" height="16" rx="5" fill="#172030"/>
  <rect x="${barX}" y="${y + 3}" width="${barW.toFixed(1)}" height="16" rx="5" fill="${fill}"/>
  <text x="${barX + barMaxW + 12}" y="${y + 15}" fill="${labelCol}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" font-weight="700">${escXml(fmtCompact(top))}</text>
  <text x="792" y="${y + 15}" text-anchor="end" fill="#8b949e" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5">${escXml(`${fmtCompact(first)} 1T · ${fmtInt(games)}g`)}</text>`;
  })
  .join('\n');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Pure-Rust Console Benchmark Throughput (${topTier}T)">
  <defs>
    <linearGradient id="btBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#111722"/>
      <stop offset="100%" stop-color="#0b0f17"/>
    </linearGradient>
    <linearGradient id="btGreen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#059669"/>
      <stop offset="100%" stop-color="#34d399"/>
    </linearGradient>
    <linearGradient id="btCyan" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="btAmber" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#d97706"/>
      <stop offset="100%" stop-color="#fbbf24"/>
    </linearGradient>
  </defs>

  <rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="14" fill="url(#btBg)" stroke="#263042" stroke-width="1.5"/>

  <text x="28" y="34" fill="#f0f6fc" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="16" font-weight="700">Pure-Rust Benchmark — ${topTier}-Thread Median Throughput (bench.rs)</text>
  <text x="28" y="54" fill="#8b949e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12">${escXml(`${fmtInt(steps_per_pass)} steps × ${passes} passes · ${inputMode} · ${logical_threads}-thread ${os}-${arch} · commit ${commit}`)}</text>

  <rect x="652" y="18" width="140" height="28" rx="14" fill="#062e22" stroke="#10b981" stroke-width="1"/>
  <text x="722" y="36.5" text-anchor="middle" fill="#34d399" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" font-weight="700">PEAK ${escXml(fmtCompact(peakSps))}</text>

  <line x1="28" y1="76" x2="792" y2="76" stroke="#1e2736" stroke-width="1"/>
  <text x="28" y="92" fill="#6e7681" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" font-weight="600">SCENARIO</text>
  <text x="134" y="92" fill="#6e7681" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" font-weight="600">MAP</text>
  <text x="${barX}" y="92" fill="#6e7681" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" font-weight="600">${topTier}T MEDIAN STEPS / SEC</text>
  <text x="792" y="92" text-anchor="end" fill="#6e7681" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" font-weight="600">1T SPS · 30Hz GAMES</text>

${rowsSvg}

  <text x="28" y="${height - 18}" fill="#6e7681" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5">Auto-generated by scripts/rust/update-bench-docs.mjs from bench.rs --json output · 0-bit IEEE-754 parity</text>
</svg>
`;

fs.writeFileSync(svgPath, svg, 'utf8');

// 2. Build markdown table and replace between markers in rust/README.md.
const tierHeaders = thread_tiers.map((t) => `${t}T SPS (±%)`).join(' | ');
const tierAlign = thread_tiers.map(() => '---:').join(' | ');
const tableRows = results
  .map((r) => {
    const cells = r.tiers
      .map((t) => {
        const txt = `\`${fmtCompact(t.median_sps)}\` ±${Math.round(Math.min(99, t.spread_pct))}%`;
        return t.threads === topTier ? `**${txt}**` : txt;
      })
      .join(' | ');
    return `| \`${r.name}\` | \`${r.mode}\` | \`${r.map_desc}\` | \`${r.us_per_step.toFixed(2)}\` | ${cells} |`;
  })
  .join('\n');

const block = `${START_MARKER}
<p align="center">
  <img src="../docs/assets/perf-bench-tui.svg" alt="Pure-Rust Benchmark Median Throughput (${topTier}T)" width="820" />
</p>

<sub>Auto-generated from <code>docs/assets/bench-latest.json</code> · ${fmtInt(steps_per_pass)} steps × ${passes} passes (median) · ${inputMode} · ${logical_threads}-thread ${os}-${arch} · commit <code>${commit}</code></sub>

| Scenario | Mode | Map | µs/step | ${tierHeaders} |
| :--- | :---: | :--- | ---: | ${tierAlign} |
${tableRows}
${END_MARKER}`;

const readme = fs.readFileSync(readmePath, 'utf8');
const startIdx = readme.indexOf(START_MARKER);
const endIdx = readme.indexOf(END_MARKER);
if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
  throw new Error(`Could not find ${START_MARKER} ... ${END_MARKER} markers in ${readmePath}`);
}
const updated = `${readme.slice(0, startIdx)}${block}${readme.slice(endIdx + END_MARKER.length)}`;
fs.writeFileSync(readmePath, updated, 'utf8');

console.log(`Updated ${path.relative(ROOT, svgPath)} and ${path.relative(ROOT, readmePath)} from ${path.relative(ROOT, jsonPath)}`);

// 3. Optionally update parity_100k timing in perf-single-thread.svg & verification-pipeline.svg.
const paritySecsRaw = parityFlag ? Number(parityFlag.split('=')[1]) : data.parity_100k_secs;
if (Number.isFinite(paritySecsRaw) && paritySecsRaw > 0) {
  const secsStr = paritySecsRaw.toFixed(2);
  const sps = 100_000 / paritySecsRaw;
  const spsK = `${(sps / 1000).toFixed(1)}k`;
  const speedup = `${(1.56 / paritySecsRaw).toFixed(2)}×`;

  // Update verification-pipeline.svg
  const verSvg = fs.readFileSync(verificationSvgPath, 'utf8');
  const verUpdated = verSvg.replace(
    /100,000 steps · [0-9]+(?:\.[0-9]+)?s/,
    `100,000 steps · ${secsStr}s`,
  );
  if (verUpdated !== verSvg) {
    fs.writeFileSync(verificationSvgPath, verUpdated, 'utf8');
  }

  // Redraw perf-single-thread.svg cleanly scaled to the latest pass.
  const passesData = [
    { label: 'Baseline Port', spsK: 64.1, secs: '1.56s', mult: '1.00×', grad: 'bar0', col: '#cbd5e1', multCol: '#64748b', bold: false },
    { label: '#1 Shape Table', spsK: 101.0, secs: '0.99s', mult: '1.58×', grad: 'bar1', col: '#7dd3fc', multCol: '#38bdf8', bold: false },
    { label: '#2+#3 Map Cache', spsK: 181.8, secs: '0.55s', mult: '2.84×', grad: 'bar2', col: '#5eead4', multCol: '#2dd4bf', bold: false },
    { label: '#4 Static BP Skip', spsK: 192.3, secs: '0.52s', mult: '3.00×', grad: 'bar3', col: '#93c5fd', multCol: '#60a5fa', bold: false },
    { label: '#5+#6 Prune + TOI', spsK: sps / 1000, secs: `${secsStr}s`, mult: speedup, grad: 'bar4', col: '#6ee7b7', multCol: '#34d399', bold: true },
  ];
  const maxK = Math.max(260, Math.ceil((sps / 1000) / 50) * 50 + 10);
  const baseY = 300;
  const chartH = 195;
  const pxPerK = chartH / maxK;
  const centers = [166, 302, 438, 574, 710];
  const barW = 82;

  const gridYs = [];
  for (let k = 50; k < maxK; k += 50) {
    gridYs.push({ k, y: (baseY - k * pxPerK).toFixed(1) });
  }
  const barsSvg = passesData
    .map((p, i) => {
      const cx = centers[i];
      const h = p.spsK * pxPerK;
      const y = baseY - h;
      return `  <rect x="${cx - barW / 2}" y="${y.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="6" fill="url(#${p.grad})"/>
  <text x="${cx}" y="${(y - 10).toFixed(1)}" text-anchor="middle" fill="${p.col}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${p.bold ? '13.5' : '13'}" font-weight="700">${p.spsK.toFixed(1)}k</text>
  <text x="${cx}" y="${(y - 27).toFixed(1)}" text-anchor="middle" fill="${p.multCol}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${p.bold ? '11.5' : '11'}" font-weight="${p.bold ? '700' : '600'}">${p.mult}</text>`;
    })
    .join('\n\n');
  const polyPts = passesData
    .map((p, i) => `${centers[i]},${(baseY - p.spsK * pxPerK).toFixed(1)}`)
    .join(' ');
  const dotsSvg = passesData
    .map((p, i) => `  <circle cx="${centers[i]}" cy="${(baseY - p.spsK * pxPerK).toFixed(1)}" r="${p.bold ? '4' : '3.5'}" fill="${p.bold ? '#34d399' : p.col}"/>`)
    .join('\n');
  const xLabelsSvg = passesData
    .map((p, i) => {
      const cx = centers[i];
      return `    <text x="${cx}" y="324" fill="${p.bold ? '#f0f6fc' : '#e6edf3'}" font-size="12" font-weight="${p.bold ? '700' : '600'}">${escXml(p.label)}</text>
    <text x="${cx}" y="343" fill="${p.bold ? '#34d399' : p.multCol === '#64748b' ? '#8b949e' : p.col}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11"${p.bold ? ' font-weight="700"' : ''}>${p.secs} · 0-bit</text>`;
    })
    .join('\n\n');

  const stSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 375" width="820" height="375" role="img" aria-label="Single-Thread Optimization Progression (parity_100k)">
  <defs>
    <linearGradient id="bgCard" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#111722"/>
      <stop offset="100%" stop-color="#0b0f17"/>
    </linearGradient>
    <linearGradient id="bar0" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#64748b"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
    <linearGradient id="bar1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="bar2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2dd4bf"/>
      <stop offset="100%" stop-color="#0d9488"/>
    </linearGradient>
    <linearGradient id="bar3" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#60a5fa"/>
      <stop offset="100%" stop-color="#2563eb"/>
    </linearGradient>
    <linearGradient id="bar4" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#34d399"/>
      <stop offset="100%" stop-color="#059669"/>
    </linearGradient>
  </defs>

  <rect x="2" y="2" width="816" height="371" rx="14" fill="url(#bgCard)" stroke="#263042" stroke-width="1.5"/>

  <text x="32" y="36" fill="#f0f6fc" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="16.5" font-weight="700">Single-Thread Optimization Progression — parity_100k (100,000 Steps)</text>
  <text x="32" y="57" fill="#8b949e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif" font-size="12.5">Throughput across all 8 game modes · Every architectural pass verified at 0-bit IEEE-754 diff</text>

  <rect x="652" y="20" width="136" height="28" rx="14" fill="#062e22" stroke="#10b981" stroke-width="1"/>
  <text x="720" y="38.5" text-anchor="middle" fill="#34d399" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12.5" font-weight="700">${speedup} FASTER</text>

  <g stroke="#1e2736" stroke-width="1" stroke-dasharray="4 4">
${gridYs.map((g) => `    <line x1="86" y1="${g.y}" x2="778" y2="${g.y}"/>`).join('\n')}
  </g>
  <line x1="86" y1="${baseY}" x2="778" y2="${baseY}" stroke="#334155" stroke-width="1.5"/>

  <g fill="#7d8590" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" text-anchor="end">
    <text x="74" y="304">0</text>
${gridYs.map((g) => `    <text x="74" y="${(Number(g.y) + 4).toFixed(1)}">${g.k}k</text>`).join('\n')}
  </g>
  <text x="24" y="205" transform="rotate(-90 24 205)" text-anchor="middle" fill="#6e7681" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11.5" font-weight="600">STEPS / SEC (1 THREAD)</text>

${barsSvg}

  <polyline points="${polyPts}" fill="none" stroke="#e2e8f0" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="3 3"/>
${dotsSvg}

  <g text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif">
${xLabelsSvg}
  </g>
</svg>
`;
  fs.writeFileSync(singleThreadSvgPath, stSvg, 'utf8');
  console.log(
    `Updated ${path.relative(ROOT, singleThreadSvgPath)} and ${path.relative(ROOT, verificationSvgPath)} (parity_100k = ${secsStr}s, ${spsK} SPS, ${speedup})`,
  );
}
