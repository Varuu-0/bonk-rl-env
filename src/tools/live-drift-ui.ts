export const LIVE_DRIFT_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Bonk Live Drift Comparator</title>
<style>
  :root {
    --bg: #0f172a;
    --panel: #1e293b;
    --border: #334155;
    --text: #e2e8f0;
    --muted: #94a3b8;
    --bonk: #38bdf8;
    --local: #f59e0b;
    --diff: #f43f5e;
    --ok: #4ade80;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font: 13px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px;
    background: var(--panel);
    border-bottom: 1px solid var(--border);
  }
  .title { font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 10px; }
  .pill {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    background: #0f172a;
    border: 1px solid var(--border);
  }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  button {
    cursor: pointer;
    background: #0f172a;
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 4px 10px;
    font: inherit;
    font-size: 12px;
  }
  button.active {
    background: #0284c7;
    border-color: #38bdf8;
    color: #fff;
  }
  .legend { display: flex; gap: 12px; font-size: 12px; align-items: center; }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 4px; }
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 390px;
    gap: 12px;
    padding: 12px;
    flex: 1;
  }
  @media (max-width: 1100px) {
    main { grid-template-columns: 1fr; }
  }
  .stage-wrap {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .canvases {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .canvases.split {
    grid-template-columns: 1fr 1fr;
  }
  .canvas-card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    overflow: hidden;
  }
  .canvas-label {
    padding: 6px 10px;
    font-size: 11px;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
  }
  canvas {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 730 / 500;
    background: #2c3e50;
  }
  .sidebar {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px;
  }
  .card h3 {
    margin: 0 0 8px 0;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  .kv {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 4px 8px;
    font-size: 12px;
  }
  .kv div:nth-child(odd) { color: var(--muted); }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 11px;
  }
  th, td {
    text-align: left;
    padding: 4px 5px;
    border-bottom: 1px solid #263244;
  }
  th { color: var(--muted); font-weight: 600; }
  .err-ok { color: var(--ok); }
  .err-warn { color: var(--local); }
  .err-bad { color: var(--diff); }
  .events {
    max-height: 210px;
    overflow-y: auto;
    font-size: 11px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .ev-item {
    padding: 4px 6px;
    border-radius: 4px;
    background: #0f172a;
    border-left: 3px solid var(--border);
    word-break: break-word;
  }
  .ev-item.drift { border-left-color: var(--diff); }
  .ev-item.micro { border-left-color: var(--local); }
  .ev-item.reset { border-left-color: var(--bonk); }
</style>
</head>
<body>
<header>
  <div class="title">
    <span>Bonk Live Drift Comparator</span>
    <span id="conn" class="pill">CONNECTING</span>
    <span id="meta" class="pill">No active match</span>
  </div>
  <div class="legend">
    <span><span class="dot" style="background:var(--bonk)"></span>Live bonk.io</span>
    <span><span class="dot" style="background:var(--local)"></span>Local Engine</span>
    <span><span class="dot" style="background:var(--diff)"></span>Diff Vector</span>
  </div>
  <div class="controls">
    <button id="btnOverlay" class="active">Overlay</button>
    <button id="btnSplit">Side-by-Side</button>
    <button id="btnVectors" class="active">Diff Vectors: ON</button>
  </div>
</header>
<main>
  <section class="stage-wrap">
    <div id="canvases" class="canvases">
      <div class="canvas-card">
        <div class="canvas-label">
          <span id="leftTitle">Overlay: Live bonk.io vs Local Engine</span>
          <span id="tickInfo">tick=0 ftu=-/-</span>
        </div>
        <canvas id="canvasMain" width="730" height="500"></canvas>
      </div>
      <div id="rightCard" class="canvas-card" style="display:none">
        <div class="canvas-label">
          <span>Local Physics Engine</span>
          <span id="rightInfo">recreation</span>
        </div>
        <canvas id="canvasRight" width="730" height="500"></canvas>
      </div>
    </div>
  </section>
  <aside class="sidebar">
    <div class="card">
      <h3>Drift Status</h3>
      <div class="kv">
        <div>Step Max Err</div><div id="stepErr" class="err-ok">0</div>
        <div>Worst Max Err</div><div id="worstErr" class="err-ok">0</div>
        <div>Cause</div><div id="diagCause">-</div>
        <div>Field</div><div id="diagField">-</div>
        <div>Trend</div><div id="diagTrend">-</div>
        <div>Flags</div><div id="diagFlags">-</div>
      </div>
    </div>
    <div class="card">
      <h3>Entity Deltas</h3>
      <table>
        <thead><tr><th>Entity</th><th>Live (x,y)</th><th>Local (x,y)</th><th>Max Δ</th></tr></thead>
        <tbody id="deltaRows"><tr><td colspan="4" style="color:var(--muted)">Waiting for ticks...</td></tr></tbody>
      </table>
    </div>
    <div class="card">
      <h3>Recent Events</h3>
      <div id="eventList" class="events"></div>
    </div>
  </aside>
</main>
<script>
(function() {
  let viewMode = 'overlay';
  let showVectors = true;
  let prevFrame = null;
  let latestFrame = null;
  let frameReceivedAt = 0;
  let lastSidebarAt = 0;
  let pendingSidebarFrame = null;
  let lastTickText = '';
  const frameQueue = [];
  const TICK_MS = 1000 / 30;
  const events = [];

  const elConn = document.getElementById('conn');
  const elMeta = document.getElementById('meta');
  const elTick = document.getElementById('tickInfo');
  const elStepErr = document.getElementById('stepErr');
  const elWorstErr = document.getElementById('worstErr');
  const elCause = document.getElementById('diagCause');
  const elField = document.getElementById('diagField');
  const elTrend = document.getElementById('diagTrend');
  const elFlags = document.getElementById('diagFlags');
  const elDeltas = document.getElementById('deltaRows');
  const elEvents = document.getElementById('eventList');
  const elCanvases = document.getElementById('canvases');
  const elLeftTitle = document.getElementById('leftTitle');
  const elRightCard = document.getElementById('rightCard');
  const canvasMain = document.getElementById('canvasMain');
  const canvasRight = document.getElementById('canvasRight');
  const ctxMain = canvasMain.getContext('2d');
  const ctxRight = canvasRight.getContext('2d');

  document.getElementById('btnOverlay').onclick = () => {
    viewMode = 'overlay';
    document.getElementById('btnOverlay').classList.add('active');
    document.getElementById('btnSplit').classList.remove('active');
    elCanvases.classList.remove('split');
    elRightCard.style.display = 'none';
    elLeftTitle.textContent = 'Overlay: Live bonk.io vs Local Engine';
    if (latestFrame) drawAll(latestFrame);
  };
  document.getElementById('btnSplit').onclick = () => {
    viewMode = 'split';
    document.getElementById('btnSplit').classList.add('active');
    document.getElementById('btnOverlay').classList.remove('active');
    elCanvases.classList.add('split');
    elRightCard.style.display = 'block';
    elLeftTitle.textContent = 'Live Match (bonk.io)';
    if (latestFrame) drawAll(latestFrame);
  };
  document.getElementById('btnVectors').onclick = (e) => {
    showVectors = !showVectors;
    e.target.classList.toggle('active', showVectors);
    e.target.textContent = showVectors ? 'Diff Vectors: ON' : 'Diff Vectors: OFF';
    if (latestFrame) drawAll(latestFrame);
  };

  function fmt(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '-';
    if (n === 0) return '0';
    if (Math.abs(n) >= 1e-3 && Math.abs(n) < 1e4) return Number(n.toFixed(4)).toString();
    return n.toExponential(2);
  }
  function errClass(e) {
    if (e <= 1e-9) return 'err-ok';
    if (e <= 1e-5) return 'err-warn';
    return 'err-bad';
  }
  function hexColor(c, fallback) {
    if (typeof c === 'string') return c;
    if (typeof c === 'number' && Number.isFinite(c)) return '#' + (c >>> 0).toString(16).padStart(6, '0');
    return fallback || '#64748b';
  }

  function drawArenaBg(ctx, ga) {
    const grad = ctx.createRadialGradient(365, 250, 20, 365, 250, 440);
    grad.addColorStop(0, '#3b536b');
    grad.addColorStop(1, '#2c3e50');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 730, 500);
    if (ga === 'f') {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(25, 70, 680, 360);
      ctx.beginPath();
      ctx.moveTo(365, 70); ctx.lineTo(365, 430);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(365, 250, 55, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBodies(ctx, frame, bodyList, styleMode) {
    const ppm = frame.ppm || 12;
    const bodies = frame.mapBodies || [];
    const overrides = new Map();
    for (const b of bodyList || []) overrides.set(b.id, b);

    for (const mb of bodies) {
      const ov = overrides.get(mb.id);
      const bx = (ov ? ov.x : mb.x) * ppm;
      const by = (ov ? ov.y : mb.y) * ppm;
      const ba = ov ? ov.a : mb.a;
      for (const sh of mb.shapes || []) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ba);
        ctx.translate(sh.cx * ppm, sh.cy * ppm);
        ctx.rotate(sh.a || 0);
        const fill = hexColor(sh.color, '#69ba76');
        if (styleMode === 'bonk-outline') {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 3]);
        } else if (styleMode === 'local-outline') {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.6;
        } else {
          ctx.fillStyle = sh.np ? 'rgba(148,163,184,0.25)' : fill;
          ctx.strokeStyle = sh.d ? '#ef4444' : 'rgba(15,23,42,0.5)';
          ctx.lineWidth = sh.d ? 2 : 1;
        }
        if (sh.type === 'bx') {
          const w = sh.w * ppm, h = sh.h * ppm;
          if (styleMode === 'fill') ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.strokeRect(-w / 2, -h / 2, w, h);
        } else if (sh.type === 'ci') {
          ctx.beginPath();
          ctx.arc(0, 0, sh.r * ppm, 0, Math.PI * 2);
          if (styleMode === 'fill') ctx.fill();
          ctx.stroke();
        } else if (sh.type === 'po' && Array.isArray(sh.v) && sh.v.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(sh.v[0][0] * ppm, sh.v[0][1] * ppm);
          for (let i = 1; i < sh.v.length; i++) ctx.lineTo(sh.v[i][0] * ppm, sh.v[i][1] * ppm);
          ctx.closePath();
          if (styleMode === 'fill') ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function drawDisc(ctx, d, ppm, color, label, dashed) {
    if (!d) return;
    const sx = d.x * ppm;
    const sy = d.y * ppm;
    const r = (d.radius || 1) * ppm;
    ctx.save();
    ctx.translate(sx, sy);
    if (d.swing && typeof d.swing.b === 'number') {
      // grapple indicator ring
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    if (dashed) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = color + '44';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    if (d.heavy || d.a1) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const ang = typeof d.a === 'number' ? d.a : (d.angle || 0);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '10px monospace';
    ctx.fillText(label, r + 3, -r + 4);
    ctx.restore();
  }

  function drawProjectile(ctx, p, ppm, color) {
    if (!p) return;
    const sx = p.x * ppm, sy = p.y * ppm;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(p.a || 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.lineTo(4, -3);
    ctx.moveTo(8, 0);
    ctx.lineTo(4, 3);
    ctx.stroke();
    ctx.restore();
  }

  function drawBall(ctx, b, ppm, color, dashed) {
    if (!b) return;
    const sx = b.x * ppm, sy = b.y * ppm, r = 0.7 * ppm;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    if (dashed) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
    } else {
      ctx.fillStyle = color + '44';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDiffLine(ctx, x1, y1, x2, y2, ppm) {
    if (!showVectors) return;
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1e-4) return;
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1 * ppm, y1 * ppm);
    ctx.lineTo(x2 * ppm, y2 * ppm);
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.font = '10px monospace';
    ctx.fillText('Δ' + fmt(dist), ((x1 + x2) * 0.5) * ppm + 4, ((y1 + y2) * 0.5) * ppm - 4);
    ctx.restore();
  }

  function drawAll(frame) {
    const ppm = frame.ppm || 12;
    if (viewMode === 'overlay') {
      drawArenaBg(ctxMain, frame.ga);
      drawBodies(ctxMain, frame, frame.local && frame.local.bodies, 'fill');
      if (frame.bonk && frame.bonk.bodies && frame.bonk.bodies.length) {
        drawBodies(ctxMain, frame, frame.bonk.bodies, 'bonk-outline');
      }
      const bDiscs = (frame.bonk && frame.bonk.discs) || [];
      const lDiscs = (frame.local && frame.local.discs) || [];
      for (let i = 0; i < Math.max(bDiscs.length, lDiscs.length); i++) {
        const bd = bDiscs[i], ld = lDiscs[i];
        if (bd) drawDisc(ctxMain, bd, ppm, '#38bdf8', 'B:P' + (bd.id ?? i), false);
        if (ld) drawDisc(ctxMain, ld, ppm, '#f59e0b', 'L:P' + (ld.id ?? i), true);
        if (bd && ld) drawDiffLine(ctxMain, bd.x, bd.y, ld.x, ld.y, ppm);
      }
      const bProj = (frame.bonk && frame.bonk.projectiles) || [];
      const lProj = (frame.local && frame.local.projectiles) || [];
      for (let i = 0; i < Math.max(bProj.length, lProj.length); i++) {
        if (bProj[i]) drawProjectile(ctxMain, bProj[i], ppm, '#38bdf8');
        if (lProj[i]) drawProjectile(ctxMain, lProj[i], ppm, '#f59e0b');
        if (bProj[i] && lProj[i]) drawDiffLine(ctxMain, bProj[i].x, bProj[i].y, lProj[i].x, lProj[i].y, ppm);
      }
      if (frame.bonk && frame.bonk.ball) drawBall(ctxMain, frame.bonk.ball, ppm, '#38bdf8', false);
      if (frame.local && frame.local.ball) drawBall(ctxMain, frame.local.ball, ppm, '#f59e0b', true);
      if (frame.bonk && frame.bonk.ball && frame.local && frame.local.ball) {
        drawDiffLine(ctxMain, frame.bonk.ball.x, frame.bonk.ball.y, frame.local.ball.x, frame.local.ball.y, ppm);
      }
    } else {
      drawArenaBg(ctxMain, frame.ga);
      drawBodies(ctxMain, frame, frame.bonk && frame.bonk.bodies, 'fill');
      for (const bd of (frame.bonk && frame.bonk.discs) || []) {
        if (bd) drawDisc(ctxMain, bd, ppm, '#38bdf8', 'P' + (bd.id ?? 0), false);
      }
      for (const bp of (frame.bonk && frame.bonk.projectiles) || []) {
        if (bp) drawProjectile(ctxMain, bp, ppm, '#38bdf8');
      }
      if (frame.bonk && frame.bonk.ball) drawBall(ctxMain, frame.bonk.ball, ppm, '#38bdf8', false);

      drawArenaBg(ctxRight, frame.ga);
      drawBodies(ctxRight, frame, frame.local && frame.local.bodies, 'fill');
      for (const ld of (frame.local && frame.local.discs) || []) {
        if (ld) drawDisc(ctxRight, ld, ppm, '#f59e0b', 'P' + (ld.id ?? 0), false);
      }
      for (const lp of (frame.local && frame.local.projectiles) || []) {
        if (lp) drawProjectile(ctxRight, lp, ppm, '#f59e0b');
      }
      if (frame.local && frame.local.ball) drawBall(ctxRight, frame.local.ball, ppm, '#f59e0b', false);
    }
  }

  function updateSidebar(frame) {
    elMeta.textContent = (frame.mapName || 'Custom') + ' | mode=' + frame.mode + ' ga=' + frame.ga + ' seed=' + frame.seed;
    elTick.textContent = 'tick=' + frame.tick + ' ftu=' + frame.bonkFtu + '/' + frame.localFtu;
    elStepErr.textContent = fmt(frame.stepMaxError);
    elStepErr.className = errClass(frame.stepMaxError);
    elWorstErr.textContent = fmt(frame.worstMaxError);
    elWorstErr.className = errClass(frame.worstMaxError);

    const d = frame.diagnosis;
    elCause.textContent = d ? d.suspectedCause : '-';
    elField.textContent = d ? (d.entityName + '.' + d.primaryField + ' (B=' + fmt(d.bonkVal) + ' L=' + fmt(d.localVal) + ')') : '-';
    elTrend.textContent = d ? d.errorTrend : '-';
    elFlags.textContent = (frame.physicsFlags && frame.physicsFlags.length) ? frame.physicsFlags.join(', ') : '-';

    const rows = [];
    const bDiscs = (frame.bonk && frame.bonk.discs) || [];
    const lDiscs = (frame.local && frame.local.discs) || [];
    for (let i = 0; i < Math.max(bDiscs.length, lDiscs.length); i++) {
      const bd = bDiscs[i], ld = lDiscs[i];
      if (!bd && !ld) continue;
      const err = (bd && ld) ? Math.max(
        Math.abs(bd.x - ld.x), Math.abs(bd.y - ld.y),
        Math.abs(bd.xv - ld.xv), Math.abs(bd.yv - ld.yv),
        typeof bd.a1a === 'number' ? Math.abs(bd.a1a - (ld.energy ?? 0)) : 0
      ) : 0;
      rows.push('<tr><td>P' + i + '</td><td>' + (bd ? fmt(bd.x) + ',' + fmt(bd.y) : '-') + '</td><td>' + (ld ? fmt(ld.x) + ',' + fmt(ld.y) : '-') + '</td><td class="' + errClass(err) + '">' + fmt(err) + '</td></tr>');
    }
    const bBodies = (frame.bonk && frame.bonk.bodies) || [];
    const lBodies = (frame.local && frame.local.bodies) || [];
    const lMap = new Map(lBodies.map(b => [b.id, b]));
    for (const bb of bBodies) {
      const lb = lMap.get(bb.id);
      const err = lb ? Math.max(Math.abs(bb.x - lb.x), Math.abs(bb.y - lb.y), Math.abs(bb.xv - lb.xv), Math.abs(bb.yv - lb.yv)) : 0;
      rows.push('<tr><td>Body#' + bb.id + '</td><td>' + fmt(bb.x) + ',' + fmt(bb.y) + '</td><td>' + (lb ? fmt(lb.x) + ',' + fmt(lb.y) : '-') + '</td><td class="' + errClass(err) + '">' + fmt(err) + '</td></tr>');
    }
    elDeltas.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="4" style="color:var(--muted)">No entities</td></tr>';
  }

  function pushEvent(ev) {
    if (!ev) return;
    events.unshift(ev);
    if (events.length > 40) events.pop();
    elEvents.innerHTML = events.map(item => {
      const cls = item.kind === 'drift' ? 'drift' : item.kind === 'micro' ? 'micro' : 'reset';
      return '<div class="ev-item ' + cls + '">' + item.text + '</div>';
    }).join('');
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function interpEntityList(prevList, nextList, t, getKey) {
    if (!prevList || !nextList || t >= 1) return nextList || [];
    const prevMap = new Map();
    for (let i = 0; i < prevList.length; i++) {
      const p = prevList[i];
      if (p) prevMap.set(getKey(p, i), p);
    }
    return nextList.map((n, i) => {
      if (!n) return null;
      const p = prevMap.get(getKey(n, i));
      if (!p) return n;
      const dx = n.x - p.x;
      const dy = n.y - p.y;
      if (dx * dx + dy * dy > 25) return n; // snap on teleport/respawn
      const pa = typeof p.a === 'number' ? p.a : (p.angle || 0);
      const na = typeof n.a === 'number' ? n.a : (n.angle || 0);
      const ia = lerpAngle(pa, na, t);
      return {
        ...n,
        x: lerp(p.x, n.x, t),
        y: lerp(p.y, n.y, t),
        ...(typeof n.a === 'number' ? { a: ia } : { angle: ia }),
      };
    });
  }

  function interpolatedFrame(now) {
    if (!latestFrame) return null;
    if (!prevFrame || prevFrame.resetId !== latestFrame.resetId || latestFrame.tick <= prevFrame.tick) {
      return latestFrame;
    }
    const t = Math.min(1, Math.max(0, (now - frameReceivedAt) / TICK_MS));
    if (t >= 1) return latestFrame;
    return {
      ...latestFrame,
      bonk: {
        discs: interpEntityList(prevFrame.bonk?.discs, latestFrame.bonk?.discs, t, (d, i) => d.id ?? i),
        bodies: interpEntityList(prevFrame.bonk?.bodies, latestFrame.bonk?.bodies, t, (b) => b.id),
        projectiles: interpEntityList(prevFrame.bonk?.projectiles, latestFrame.bonk?.projectiles, t, (p, i) => p.id ?? i),
        ball: (prevFrame.bonk?.ball && latestFrame.bonk?.ball)
          ? { x: lerp(prevFrame.bonk.ball.x, latestFrame.bonk.ball.x, t), y: lerp(prevFrame.bonk.ball.y, latestFrame.bonk.ball.y, t) }
          : latestFrame.bonk?.ball,
      },
      local: {
        discs: interpEntityList(prevFrame.local?.discs, latestFrame.local?.discs, t, (d, i) => d.id ?? i),
        bodies: interpEntityList(prevFrame.local?.bodies, latestFrame.local?.bodies, t, (b) => b.id),
        projectiles: interpEntityList(prevFrame.local?.projectiles, latestFrame.local?.projectiles, t, (p, i) => p.id ?? i),
        ball: (prevFrame.local?.ball && latestFrame.local?.ball)
          ? { x: lerp(prevFrame.local.ball.x, latestFrame.local.ball.x, t), y: lerp(prevFrame.local.ball.y, latestFrame.local.ball.y, t) }
          : latestFrame.local?.ball,
      },
    };
  }

  function advanceQueue(now) {
    if (frameQueue.length === 0) return;
    if (!latestFrame) {
      latestFrame = frameQueue.shift();
      prevFrame = null;
      frameReceivedAt = now;
      pendingSidebarFrame = latestFrame;
      return;
    }
    const paceMs = frameQueue.length > 4 ? TICK_MS * 0.5 : TICK_MS;
    while (frameQueue.length > 0 && now - frameReceivedAt >= paceMs) {
      const next = frameQueue.shift();
      prevFrame = next.resetId === latestFrame.resetId ? latestFrame : null;
      latestFrame = next;
      frameReceivedAt = frameQueue.length > 0 ? frameReceivedAt + paceMs : now;
      pendingSidebarFrame = latestFrame;
    }
  }

  function renderLoop(now) {
    advanceQueue(now);
    const frame = interpolatedFrame(now);
    if (frame) {
      drawAll(frame);
      const tText = 'tick=' + frame.tick + ' ftu=' + frame.bonkFtu + '/' + frame.localFtu;
      if (tText !== lastTickText) {
        lastTickText = tText;
        elTick.textContent = tText;
      }
    }
    if (pendingSidebarFrame && now - lastSidebarAt >= 100) {
      updateSidebar(pendingSidebarFrame);
      pendingSidebarFrame = null;
      lastSidebarAt = now;
    }
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  const es = new EventSource('/api/events');
  es.onopen = () => {
    elConn.textContent = 'LIVE SSE';
    elConn.style.color = '#4ade80';
  };
  es.onerror = () => {
    elConn.textContent = 'RECONNECTING';
    elConn.style.color = '#fbbf24';
  };
  es.onmessage = (msg) => {
    try {
      const data = JSON.parse(msg.data);
      if (data.frame) {
        if (latestFrame && data.frame.resetId !== latestFrame.resetId) {
          frameQueue.length = 0;
          prevFrame = null;
          latestFrame = data.frame;
          frameReceivedAt = performance.now();
          pendingSidebarFrame = data.frame;
        } else {
          if (frameQueue.length >= 16) frameQueue.splice(0, frameQueue.length - 8);
          frameQueue.push(data.frame);
          if (!latestFrame) advanceQueue(performance.now());
        }
      }
      if (data.event) pushEvent(data.event);
    } catch (_) {}
  };
})();
</script>
</body>
</html>`;
