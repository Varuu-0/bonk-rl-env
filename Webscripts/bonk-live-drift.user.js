// ==UserScript==
// @name         Bonk.io Live Side-by-Side Drift Comparator
// @namespace    bonk-rl-env
// @version      0.3.11
// @description  Streams live per-tick inputs and disc states from bonk.io to the
//               local bonk-rl-env Drift Server (npm run drift:live) so you can
//               compare the real website against the new native-parity engine side by side.
// @match        https://bonk.io/gameframe-release.html
// @match        https://bonk.io/*
// @match        https://bonk2.io/gameframe-release.html
// @match        https://bonk2.io/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      127.0.0.1
// @connect      localhost
// ==/UserScript==

(function () {
  'use strict';

  const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const pageDoc = pageWin.document || document;

  const API_KEY = '__bonkLiveDrift';
  if (pageWin[API_KEY]) return;

  const DEFAULT_SERVER = 'http://127.0.0.1:4321';

  const S = {
    serverUrl: DEFAULT_SERVER,
    streaming: true,
    connected: false,
    tick: 0,
    lastStepMaxError: 0,
    worstMaxError: 0,
    lastDiagnosis: null,
    lastErrorMsg: '',
    roundActive: false,
    waitingForRoundStart: false,
    rc: null,
    lastFtu: null,
    pendingInputs: null,
    pendingFtu: null,
    pendingFromTick: 0,
    pendingFromFp: null,
    pendingBall: null,
    pendingRollbackToTick: null,
    lastStepFig: null,
    inRollbackReplay: false,
    stateTickMap: typeof WeakMap === 'function' ? new WeakMap() : null,
    committedStates: [],
    lastGs: null,
    lastMapObj: null,
    dynamicBodyIds: [],
    tickBuffer: [],
    lastSentTick: 0,
    playerCount: 1,
    roundPlayerIds: [],
    multiplayerSettle: true,
    resetEpoch: 0,
    resetInFlight: false,
    flushInFlight: false,
    flushQueued: false,
    forceGmXhr: false,
    transportLogged: false,
    recordedTrace: null,
    hookInstalled: false,
    resetFailed: false,
    overlayEnabled: true,
    prevLocalFrame: null,
    lastLocalFrame: null,
    lastLocalAt: 0,
    lastLocalPpm: 12,
    lastBonkFrame: null,
  };

  function postViaGmXhr(url, payload) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'POST',
        url,
        headers: { 'Content-Type': 'application/json' },
        data: payload,
        timeout: 2000,
        onload: (res) => {
          try {
            resolve(JSON.parse(res.responseText || '{}'));
          } catch (err) {
            reject(err);
          }
        },
        onerror: () => reject(new Error('Drift server unreachable at ' + url)),
        ontimeout: () => reject(new Error('Drift server timeout')),
      });
    });
  }

  async function postJson(endpoint, body) {
    const url = S.serverUrl.replace(/\/$/, '') + endpoint;
    const payload = JSON.stringify(body);
    if (!S.forceGmXhr && typeof pageWin.fetch === 'function') {
      try {
        const resp = await pageWin.fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: payload,
        });
        return await resp.json();
      } catch (fetchErr) {
        if (typeof GM_xmlhttpRequest !== 'function') throw fetchErr;
        const gmRes = await postViaGmXhr(url, payload);
        S.forceGmXhr = true;
        return gmRes;
      }
    }
    if (typeof GM_xmlhttpRequest === 'function') {
      return postViaGmXhr(url, payload);
    }
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    return resp.json();
  }

  const enqueueMicrotask = typeof queueMicrotask === 'function' ? queueMicrotask : (fn) => Promise.resolve().then(fn);

  function activeSettleTicks() {
    return S.multiplayerSettle && S.playerCount > 1 ? 4 : 0;
  }

  function countSendableTicks() {
    const maxTick = S.tick - activeSettleTicks();
    let n = 0;
    for (let i = 0; i < S.tickBuffer.length; i++) {
      if (S.tickBuffer[i].tick <= maxTick) n++;
      else break;
    }
    return n;
  }

  function scheduleFlush() {
    if (S.flushInFlight || S.flushQueued || S.resetInFlight || S.resetFailed || !S.streaming || countSendableTicks() === 0) return;
    S.flushQueued = true;
    enqueueMicrotask(() => {
      S.flushQueued = false;
      flushTicks();
    });
  }

  async function flushTicks() {
    if (S.flushInFlight || S.resetInFlight || S.resetFailed || !S.streaming) return;
    const sendable = countSendableTicks();
    if (sendable === 0) return;
    S.flushInFlight = true;
    const epoch = S.resetEpoch;
    const batch = S.tickBuffer.splice(0, Math.min(60, sendable));
    const batchLastTick = batch[batch.length - 1].tick;
    if (batchLastTick > S.lastSentTick || batch[0].rollbackToTick !== undefined) {
      S.lastSentTick = batchLastTick;
    }
    try {
      const res = await postJson('/api/ticks', { ticks: batch, sentAtMs: Date.now() });
      if (epoch !== S.resetEpoch) return;
      if (res && res.ok) {
        if (!S.transportLogged) {
          S.transportLogged = true;
          console.log('[BonkDrift v0.3.11] Streaming transport:', S.forceGmXhr ? 'GM_xmlhttpRequest' : 'direct fetch');
        }
        S.connected = true;
        S.lastErrorMsg = '';
        S.lastStepMaxError = typeof res.stepMaxError === 'number' ? res.stepMaxError : 0;
        S.worstMaxError = typeof res.worstMaxError === 'number' ? res.worstMaxError : S.worstMaxError;
        if (res.diagnosis) S.lastDiagnosis = res.diagnosis;
        if (typeof res.ppm === 'number' && res.ppm > 0) S.lastLocalPpm = res.ppm;
        if (res.local) {
          S.prevLocalFrame = S.lastLocalFrame;
          S.lastLocalFrame = res.local;
          S.lastLocalAt = performance.now();
        }
      } else {
        S.connected = false;
        const msg = (res && res.error) || 'tick rejected';
        if (msg.includes('not initialized')) {
          S.roundActive = false;
        }
        if (!S.resetFailed) S.lastErrorMsg = msg;
      }
    } catch (err) {
      if (epoch === S.resetEpoch) {
        S.connected = false;
        S.lastErrorMsg = err && err.message ? err.message : String(err);
      }
    } finally {
      S.flushInFlight = false;
      updateHud();
      if (countSendableTicks() > 0 && !S.resetInFlight && !S.resetFailed && S.streaming) {
        scheduleFlush();
      }
    }
  }

  function hasInputShape(entry) {
    return (
      Boolean(entry) &&
      typeof entry === 'object' &&
      ('left' in entry ||
        'right' in entry ||
        'up' in entry ||
        'down' in entry ||
        'action' in entry ||
        'action2' in entry ||
        'heavy' in entry ||
        'special' in entry)
    );
  }

  function findInputMap(state, arg1, arg2) {
    const candidates = [arg1, state && state.inputState, arg2];
    for (let c = 0; c < candidates.length; c++) {
      const cand = candidates[c];
      if (!cand || typeof cand !== 'object') continue;
      const keys = Object.keys(cand);
      for (let k = 0; k < keys.length; k++) {
        if (hasInputShape(cand[keys[k]])) return cand;
      }
    }
    return null;
  }

  function packPlayerInput(inp, disc) {
    let mask = 0;
    if (inp && typeof inp === 'object') {
      if (inp.left) mask |= 1;
      if (inp.right) mask |= 2;
      if (inp.up) mask |= 4;
      if (inp.down) mask |= 8;
      if (inp.action || inp.heavy) mask |= 16;
      if (inp.action2 || inp.grapple || inp.special) mask |= 32;
    } else if (disc) {
      if (disc.a1 === true) mask |= 16;
      if (disc.a2 === true) mask |= 32;
    }
    return mask;
  }

  function extractInputs(state, arg1, arg2) {
    const out = {};
    const src = findInputMap(state, arg1, arg2);
    const discs = (state && state.discs) || [];
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i];
      if (!d) continue;
      const entry = (src && src[i]) || (d && d.inputState) || null;
      out[i] = packPlayerInput(entry, d);
    }
    return out;
  }

  function extractDiscs(state) {
    const discs = (state && state.discs) || [];
    const out = [];
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i];
      if (!d) {
        out.push(null);
      } else {
        out.push({
          id: i,
          x: d.x ?? 0,
          y: d.y ?? 0,
          xv: d.xv ?? 0,
          yv: d.yv ?? 0,
          a: d.a ?? 0,
          av: d.av ?? 0,
          a1: d.a1 === true,
          a2: d.a2 === true,
          a1a: typeof d.a1a === 'number' ? d.a1a : undefined,
          team: d.team,
          ds: d.ds,
          sx: typeof d.sx === 'number' ? d.sx : undefined,
          sy: typeof d.sy === 'number' ? d.sy : undefined,
          sxv: typeof d.sxv === 'number' ? d.sxv : undefined,
          syv: typeof d.syv === 'number' ? d.syv : undefined,
          swing:
            d.swing && typeof d.swing.b === 'number' && Array.isArray(d.swing.p)
              ? { b: d.swing.b, p: [d.swing.p[0] ?? 0, d.swing.p[1] ?? 0], l: d.swing.l ?? 0 }
              : null,
          alive: true,
        });
      }
    }
    return out;
  }

  function extractPlayers(state) {
    const out = [];
    const players = (state && state.players) || [];
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p) {
        out.push({ id: i, team: typeof p.team === 'number' ? p.team : 1, name: p.userName || p.name });
      }
    }
    if (out.length === 0 && state && Array.isArray(state.discs)) {
      for (let i = 0; i < state.discs.length; i++) {
        const d = state.discs[i];
        if (d) out.push({ id: i, team: typeof d.team === 'number' ? d.team : 1 });
      }
    }
    return out;
  }

  function collectDynamicBodyIds(map, state) {
    const ids = new Set();
    const mapBodies = map && map.physics && Array.isArray(map.physics.bodies) ? map.physics.bodies : [];
    for (let i = 0; i < mapBodies.length; i++) {
      const b = mapBodies[i];
      if (b && b.s && (b.s.type === 'd' || b.s.type === 'k')) ids.add(i);
    }
    const stateBodies = state && state.physics && Array.isArray(state.physics.bodies) ? state.physics.bodies : [];
    for (let i = 0; i < stateBodies.length; i++) {
      const b = stateBodies[i];
      if (b && (b.type === 'd' || b.type === 'k' || (b.s && (b.s.type === 'd' || b.s.type === 'k')))) {
        ids.add(i);
      }
    }
    return Array.from(ids).sort((a, b) => a - b);
  }

  function extractBodies(state, bodyIds) {
    const out = [];
    const bodies = state && state.physics && Array.isArray(state.physics.bodies) ? state.physics.bodies : null;
    if (!bodies || !bodyIds || bodyIds.length === 0) return out;
    for (let k = 0; k < bodyIds.length; k++) {
      const id = bodyIds[k];
      const b = bodies[id];
      if (!b || !Array.isArray(b.p)) continue;
      out.push({
        id,
        x: b.p[0] ?? 0,
        y: b.p[1] ?? 0,
        a: b.a ?? 0,
        xv: Array.isArray(b.lv) ? (b.lv[0] ?? 0) : 0,
        yv: Array.isArray(b.lv) ? (b.lv[1] ?? 0) : 0,
        av: b.av ?? 0,
      });
    }
    return out;
  }

  function extractBall(state) {
    if (state && state.ball && typeof state.ball.x === 'number') {
      return {
        x: state.ball.x,
        y: state.ball.y,
        xv: state.ball.xv ?? 0,
        yv: state.ball.yv ?? 0,
      };
    }
    return null;
  }

  function extractCapZones(state) {
    const raw = state && Array.isArray(state.capZones) ? state.capZones : [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const z = raw[i];
      if (!z) continue;
      out.push({
        ty: typeof z.ty === 'number' ? z.ty : 1,
        p: typeof z.p === 'number' ? z.p : 0,
        l: typeof z.l === 'number' ? z.l : 0,
        i: typeof z.i === 'number' ? z.i : 0,
        o: typeof z.o === 'number' ? z.o : -1,
        ot: typeof z.ot === 'number' ? z.ot : -1,
        f: typeof z.f === 'number' ? z.f : -1,
      });
    }
    return out;
  }

  function extractProjectiles(state) {
    const raw = state && Array.isArray(state.projectiles) ? state.projectiles : null;
    if (!raw || raw.length === 0) return [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      if (!p || typeof p.x !== 'number') {
        out.push(null);
        continue;
      }
      out.push({
        id: i,
        did: typeof p.did === 'number' ? p.did : -1,
        x: p.x ?? 0,
        y: p.y ?? 0,
        xv: p.xv ?? 0,
        yv: p.yv ?? 0,
        a: p.a ?? 0,
        av: p.av ?? 0,
        fte: typeof p.fte === 'number' ? p.fte : 0,
        type: p.type || 'arrow',
        team: typeof p.team === 'number' ? p.team : 1,
      });
    }
    return out;
  }

  function stateFingerprint(state, bodyIds) {
    if (!state) return '';
    const ftu = typeof state.ftu === 'number' ? state.ftu : -1;
    const fte = typeof state.fte === 'number' ? state.fte : -1;
    const rc = typeof state.rc === 'number' ? state.rc : 0;
    const parts = [String(ftu), String(fte), String(rc)];
    const discs = Array.isArray(state.discs) ? state.discs : [];
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i];
      if (!d) continue;
      parts.push(
        i + ':' + (d.x ?? 0) + ',' + (d.y ?? 0) + ',' + (d.xv ?? 0) + ',' + (d.yv ?? 0) + ',' + (d.a ?? 0) + ',' + (d.av ?? 0) + ',' + (d.a1 ? 1 : 0) + ',' + (d.a2 ? 1 : 0) + ',' + (d.a1a ?? 0) + ',' + (d.ds ?? 0) + ',' + (d.da ?? 0),
      );
    }
    const bodies = state.physics && Array.isArray(state.physics.bodies) ? state.physics.bodies : null;
    if (bodies && bodyIds && bodyIds.length > 0) {
      const limit = Math.min(bodyIds.length, 4);
      for (let k = 0; k < limit; k++) {
        const id = bodyIds[k];
        const b = bodies[id];
        if (!b || !Array.isArray(b.p)) continue;
        parts.push('b' + id + ':' + (b.p[0] ?? 0) + ',' + (b.p[1] ?? 0) + ',' + (b.lv ? b.lv[0] : 0) + ',' + (b.lv ? b.lv[1] : 0));
      }
    }
    const proj = Array.isArray(state.projectiles) ? state.projectiles : [];
    parts.push('p' + proj.length);
    return parts.join('|');
  }

  function findRollbackTick(state, curFig, curFtu, curFp) {
    if (S.stateTickMap && S.stateTickMap.has(state)) {
      return S.stateTickMap.get(state);
    }
    if (S.committedStates.length === 0 || S.pendingInputs === null) return null;
    const ftuRegressed = typeof S.pendingFtu === 'number' && S.pendingFtu >= 0 && curFtu > S.pendingFtu;
    const figRegressed = curFig !== null && S.lastStepFig !== null && curFig < S.lastStepFig;
    if (!ftuRegressed && !figRegressed) return null;
    const maxAllowedTick = S.inRollbackReplay ? S.pendingFromTick - 1 : S.pendingFromTick;
    if (maxAllowedTick < 0) return null;
    const minIdx = Math.max(0, S.committedStates.length - 300);
    for (let i = S.committedStates.length - 1; i >= minIdx; i--) {
      const entry = S.committedStates[i];
      if (entry.tick > maxAllowedTick) continue;
      if (entry.ftu === curFtu && entry.fp === curFp) return entry.tick;
    }
    if (ftuRegressed) {
      for (let i = S.committedStates.length - 1; i >= minIdx; i--) {
        const entry = S.committedStates[i];
        if (entry.tick <= maxAllowedTick && entry.ftu === curFtu) return entry.tick;
      }
    }
    return null;
  }

  function startNewRound(state, gs) {
    const map = (gs && gs.map) || null;
    const ga = (gs && gs.ga) || 'b';
    const mode = ga === 'f' ? 'f' : (gs && gs.mo) || 'b';
    if (!map && ga !== 'f') {
      S.roundActive = false;
      S.lastErrorMsg = 'Waiting for map data in gameSettings';
      updateHud();
      return;
    }
    S.lastMapObj = map;
    S.dynamicBodyIds = collectDynamicBodyIds(map, state);
    const players = extractPlayers(state);
    const discs = extractDiscs(state);
    const bodies = extractBodies(state, S.dynamicBodyIds);
    const spawns = [];
    for (const d of discs) {
      if (d) spawns.push({ id: d.id, x: d.sx ?? d.x, y: d.sy ?? d.y });
    }

    S.roundActive = true;
    S.waitingForRoundStart = false;
    S.tick = 0;
    S.lastSentTick = 0;
    S.playerCount = players.length;
    S.roundPlayerIds = players.map((p) => p.id);
    S.lastStepMaxError = 0;
    S.worstMaxError = 0;
    S.lastDiagnosis = null;
    S.pendingInputs = null;
    S.pendingFromTick = 0;
    S.pendingFromFp = null;
    S.pendingRollbackToTick = null;
    S.inRollbackReplay = false;
    S.stateTickMap = typeof WeakMap === 'function' ? new WeakMap() : null;
    if (S.stateTickMap) S.stateTickMap.set(state, 0);
    S.committedStates = [
      {
        tick: 0,
        ftu: typeof (state && state.ftu) === 'number' ? state.ftu : 90,
        fp: stateFingerprint(state, S.dynamicBodyIds),
      },
    ];
    const roundSeed =
      typeof (state && state.seed) === 'number'
        ? state.seed
        : gs && typeof gs.seed === 'number'
          ? gs.seed
          : undefined;
    const roundFtu = typeof (state && state.ftu) === 'number' ? state.ftu : 90;

    const roundTeamsEnabled = Boolean(gs && gs.tea) || players.some((p) => p.team > 1);

    S.recordedTrace = {
      schema: 'bonk.rl.env.native-trace',
      version: 1,
      tps: 30,
      mode,
      ga,
      teamsEnabled: roundTeamsEnabled,
      seed: roundSeed,
      ftu: roundFtu,
      map,
      settings: (map && map.s) || (state && (state.ms || state.s)) || null,
      players,
      spawns,
      ticks: [],
    };

    const resetPayload = {
      map,
      mode,
      ga,
      teamsEnabled: roundTeamsEnabled,
      roundsToWin: gs && typeof gs.wl === 'number' ? gs.wl : 3,
      seed: typeof roundSeed === 'number' ? roundSeed : 0,
      ftu: roundFtu,
      rc: typeof (state && state.rc) === 'number' ? state.rc : 0,
      players,
      discs,
      bodies,
      projectiles: extractProjectiles(state),
      ball: extractBall(state),
      capZones: extractCapZones(state),
    };

    S.tickBuffer.length = 0;
    S.resetEpoch++;
    console.log('[BonkDrift v0.3.11] Starting round reset ->', S.serverUrl, { mode, ga, players: players.length, hasMap: Boolean(map) });

    if (S.streaming) {
      S.resetFailed = false;
      const epoch = S.resetEpoch;
      S.resetInFlight = true;
      postJson('/api/reset', resetPayload)
        .then((res) => {
          if (epoch !== S.resetEpoch) return;
          if (res && res.ok) {
            S.connected = true;
            S.resetFailed = false;
            S.lastErrorMsg = '';
            if (typeof res.resolvedSeed === 'number' && S.recordedTrace) {
              S.recordedTrace.seed = res.resolvedSeed;
            }
            if (typeof res.ppm === 'number' && res.ppm > 0) S.lastLocalPpm = res.ppm;
            S.prevLocalFrame = null;
            S.lastLocalFrame = res.local || null;
            S.lastLocalAt = performance.now();
          } else {
            S.connected = false;
            S.resetFailed = true;
            S.lastErrorMsg = (res && res.error) || 'reset rejected';
            console.error('[BonkDrift] /api/reset rejected:', S.lastErrorMsg);
          }
        })
        .catch((err) => {
          if (epoch !== S.resetEpoch) return;
          S.connected = false;
          S.resetFailed = true;
          S.lastErrorMsg = err && err.message ? err.message : String(err);
        })
        .finally(() => {
          if (epoch !== S.resetEpoch) return;
          S.resetInFlight = false;
          updateHud();
          scheduleFlush();
        });
    }
  }

  function onStepHook(state, rawInputs, arg2OrGs, maybeGs) {
    try {
      if (!state || !Array.isArray(state.discs)) return;
      const arg2 = arguments.length >= 4 ? arg2OrGs : null;
      const gs = arguments.length >= 4 ? maybeGs : arg2OrGs;
      pageWin.__bonkExportState = state;
      if (gs) {
        pageWin.__bonkExportGameSettings = gs;
        S.lastGs = gs;
      }

      const rc = typeof state.rc === 'number' ? state.rc : null;
      const ftu = typeof state.ftu === 'number' ? state.ftu : -1;
      const curFig = typeof pageWin.__bonkFig === 'number' ? pageWin.__bonkFig : null;
      const activeGs = gs || S.lastGs || pageWin.__bonkExportGameSettings || {};
      const ga = (activeGs && activeGs.ga) || 'b';
      const mapChanged = Boolean(activeGs && activeGs.map && S.lastMapObj && activeGs.map !== S.lastMapObj);

      if (S.waitingForRoundStart) {
        const freshStart = mapChanged || (S.rc !== null && rc !== null && rc !== S.rc) || ftu >= 0;
        if (!freshStart) {
          S.rc = rc;
          S.lastFtu = ftu;
          S.lastStepFig = curFig;
          return;
        }
        S.waitingForRoundStart = false;
      }

      if (curFig !== null && S.lastStepFig !== null && curFig > S.lastStepFig) {
        S.inRollbackReplay = false;
      }

      let curFp = null;
      let rollbackTick = null;
      if (S.roundActive && !mapChanged && (S.rc === null || rc === null || rc === S.rc)) {
        curFp = stateFingerprint(state, S.dynamicBodyIds);
        rollbackTick = findRollbackTick(state, curFig, ftu, curFp);
      }

      if (rollbackTick !== null) {
        S.inRollbackReplay = true;
        S.tick = rollbackTick;
        while (S.committedStates.length > 0 && S.committedStates[S.committedStates.length - 1].tick > rollbackTick) {
          S.committedStates.pop();
        }
        if (S.recordedTrace) {
          while (S.recordedTrace.ticks.length > 0 && S.recordedTrace.ticks[S.recordedTrace.ticks.length - 1].t > rollbackTick) {
            S.recordedTrace.ticks.pop();
          }
        }
        while (S.tickBuffer.length > 0 && S.tickBuffer[S.tickBuffer.length - 1].tick > rollbackTick) {
          S.tickBuffer.pop();
        }
        if (rollbackTick < S.lastSentTick) {
          S.pendingRollbackToTick = S.pendingRollbackToTick === null ? rollbackTick : Math.min(S.pendingRollbackToTick, rollbackTick);
          S.lastSentTick = rollbackTick;
        }
        S.pendingInputs = extractInputs(state, rawInputs, arg2);
        S.pendingFtu = ftu;
        S.pendingFromTick = rollbackTick;
        S.pendingFromFp = curFp;
        S.pendingBall = extractBall(state);
        S.rc = rc;
        S.lastFtu = ftu;
        S.lastStepFig = curFig;
        return;
      }

      const roundRestarted =
        !S.roundActive ||
        mapChanged ||
        (S.rc !== null && rc !== null && rc !== S.rc) ||
        (S.lastFtu !== null && S.lastFtu === -1 && ftu > 0);

      if (roundRestarted && ftu < 0 && ga !== 'f') {
        S.roundActive = false;
        S.waitingForRoundStart = true;
        S.lastMapObj = (activeGs && activeGs.map) || null;
        S.rc = rc;
        S.lastFtu = ftu;
        S.pendingInputs = null;
        S.lastStepFig = curFig;
        S.lastErrorMsg = '';
        updateHud();
        return;
      }

      S.rc = rc;
      S.lastFtu = ftu;

      if (roundRestarted) {
        startNewRound(state, activeGs);
      } else if (S.pendingInputs !== null) {
        const discs = extractDiscs(state);
        const bodies = extractBodies(state, S.dynamicBodyIds);
        const projectiles = extractProjectiles(state);
        const ball = extractBall(state);
        S.lastBonkFrame = { discs, bodies, projectiles, ball };
        const fp = curFp !== null ? curFp : stateFingerprint(state, S.dynamicBodyIds);
        S.tick++;
        const tickInputs = S.pendingInputs;
        if (S.stateTickMap) S.stateTickMap.set(state, S.tick);
        S.committedStates.push({ tick: S.tick, ftu, fp });
        if (S.committedStates.length > 600) S.committedStates.shift();

        if (S.recordedTrace) {
          S.recordedTrace.ticks.push({
            t: S.tick,
            ftu,
            inputs: tickInputs,
            discs,
            bodies,
            projectiles,
          });
        }

        if (S.streaming && !S.resetFailed) {
          if (S.tickBuffer.length >= 600) {
            S.tickBuffer.shift();
          }
          const disconnectedIds = [];
          const stPlayers = Array.isArray(state.players) ? state.players : null;
          const stDiscs = Array.isArray(state.discs) ? state.discs : [];
          for (let i = 0; i < S.roundPlayerIds.length; i++) {
            const pid = S.roundPlayerIds[i];
            if (!stDiscs[pid] && (!stPlayers || !stPlayers[pid])) {
              disconnectedIds.push(pid);
            }
          }
          const payloadObj = {
            tick: S.tick,
            fig: curFig !== null ? curFig : undefined,
            ftu,
            fte: typeof state.fte === 'number' ? state.fte : -1,
            rc,
            inputs: tickInputs,
            discs,
            bodies,
            projectiles,
            scores: state.scores,
            ball,
            capZones: extractCapZones(state),
            ...(disconnectedIds.length > 0 ? { disconnectedIds } : {}),
          };
          if (S.pendingRollbackToTick !== null) {
            payloadObj.rollbackToTick = S.pendingRollbackToTick;
            S.pendingRollbackToTick = null;
          }
          S.tickBuffer.push(payloadObj);
          scheduleFlush();
        }
      }

      S.pendingInputs = extractInputs(state, rawInputs, arg2);
      S.pendingFtu = ftu;
      S.pendingFromTick = S.tick;
      S.pendingFromFp = curFp !== null ? curFp : stateFingerprint(state, S.dynamicBodyIds);
      S.pendingBall = extractBall(state);
      S.lastStepFig = curFig;
    } catch (e) {
      /* never crash the game loop */
    }
  }

  // Expose hook directly on the page's window (unsafeWindow when @grant is used).
  if (typeof exportFunction === 'function') {
    exportFunction(onStepHook, pageWin, { defineAs: '__bonkLiveDriftHook' });
  } else {
    pageWin.__bonkLiveDriftHook = onStepHook;
  }

  // ── Injector installation on pageWin.bonkCodeInjectors ───────────────────
  if (!Array.isArray(pageWin.bonkCodeInjectors)) pageWin.bonkCodeInjectors = [];

  function liveDriftInjector(code) {
    if (typeof code !== 'string' || code.includes('__bonkLiveDriftHook')) return code;

    try {
      const fm = code.match(/\[[A-Za-z0-9$_]{3}\[[0-9]{1,3}\] \- 30\]/);
      if (fm) {
        const figVar = fm[0].split(' ')[0].slice(1);
        const first = code.indexOf(figVar + '++;');
        if (first !== -1) {
          code = code.slice(0, first) + figVar + '++;window.__bonkFig=' + figVar + ';' + code.slice(first + (figVar + '++;').length);
        }
      }
    } catch (_) {}

    const hookSnippet = '{try{if(window.__bonkLiveDriftHook)window.__bonkLiveDriftHook(arguments[0],arguments[1],arguments[2],arguments[4]);}catch(e){}}';
    const sm = code.match(/[A-Za-z]\[[A-Za-z0-9$_]{3}(\[[0-9]{1,3}\]){2}\]={discs/);
    if (sm) {
      code = code.replace(sm[0], hookSnippet + sm[0]);
      S.hookInstalled = true;
      console.log('[BonkDrift] Injected classic step hook into alpha2s.js');
    } else {
      console.warn('[BonkDrift] Could not find classic step anchor in alpha2s.js');
    }

    const fmMatch = code.match(/=\[\];if\(\![A-Za-z0-9$_]\[[A-Za-z0-9$_]{3}\[[0-9]{1,3}\]\[[0-9]{1,3}\]\]\)\{/);
    if (fmMatch) {
      const parts = fmMatch[0].split(';');
      code = code.replace(fmMatch[0], parts[0] + ';' + hookSnippet + parts[1]);
      S.hookInstalled = true;
      console.log('[BonkDrift] Injected football step hook into alpha2s.js');
    }
    return code;
  }

  if (typeof exportFunction === 'function') {
    pageWin.bonkCodeInjectors.push(exportFunction(liveDriftInjector, pageWin));
  } else {
    pageWin.bonkCodeInjectors.push(liveDriftInjector);
  }

  // Standalone alpha2s.js bootstrap when codeinjector.js is not installed.
  function installStandaloneBootstrap() {
    const head = pageDoc.head;
    if (!head || head.__bonkDriftAppendHook) return;
    head.__bonkDriftAppendHook = true;
    const origAppend = head.appendChild.bind(head);
    head.appendChild = function () {
      const args = Array.prototype.slice.call(arguments);
      const script = args[0];
      if (!script || script.tagName !== 'SCRIPT' || typeof script.src !== 'string' || !script.src.includes('alpha2s.js') || script.__bonkDriftIntercepted) {
        return origAppend.apply(head, args);
      }
      script.__bonkDriftIntercepted = true;
      const url = script.src + '?';
      script.removeAttribute('src');
      (async function () {
        try {
          const resp = await pageWin.fetch(url, { credentials: 'same-origin' });
          let code = await resp.text();
          for (const inj of pageWin.bonkCodeInjectors || []) {
            if (typeof inj === 'function') code = inj(code);
          }
          script.textContent = code;
          script.dispatchEvent(new Event('load'));
          origAppend.apply(head, args);
          console.log('[BonkDrift] Standalone alpha2s.js patch complete');
        } catch (err) {
          console.warn('[BonkDrift] Standalone alpha2s.js patch failed, loading unmodified:', err);
          script.src = url;
          origAppend.apply(head, args);
        }
      })();
      return script;
    };
  }

  if (pageDoc.head) installStandaloneBootstrap();
  else {
    new MutationObserver(function (_, obs) {
      if (!pageDoc.head) return;
      obs.disconnect();
      installStandaloneBootstrap();
    }).observe(pageDoc, { childList: true, subtree: true });
  }

  // ── Floating HUD & Deterministic Input Test Helper ─────────────────────────
  let hudEl = null;
  let overlayCanvas = null;
  let overlayCtx = null;
  let lastHudToggle = '';
  let lastHudOverlay = '';
  let lastHudSettle = '';
  let lastHudStatus = '';
  let lastHudStatusColor = '';
  let lastHudDiag = '';
  let lastHudErr = '';
  let lastHudErrColor = '';
  function updateHud() {
    if (!hudEl) return;
    const statusEl = hudEl.querySelector('#__bld_status');
    const diagEl = hudEl.querySelector('#__bld_diag');
    const errEl = hudEl.querySelector('#__bld_err');
    const toggleBtn = hudEl.querySelector('#__bld_toggle');
    const overlayBtn = hudEl.querySelector('#__bld_overlay');
    const settleBtn = hudEl.querySelector('#__bld_settle');
    if (toggleBtn) {
      const tText = S.streaming ? 'Stream: ON' : 'Stream: OFF';
      if (tText !== lastHudToggle) {
        lastHudToggle = tText;
        toggleBtn.textContent = tText;
      }
    }
    if (overlayBtn) {
      const oText = S.overlayEnabled ? 'Overlay: ON' : 'Overlay: OFF';
      if (oText !== lastHudOverlay) {
        lastHudOverlay = oText;
        overlayBtn.textContent = oText;
      }
    }
    if (settleBtn) {
      const stText = S.multiplayerSettle ? 'Settle: 4t' : 'Settle: 0t';
      if (stText !== lastHudSettle) {
        lastHudSettle = stText;
        settleBtn.textContent = stText;
      }
    }
    if (statusEl) {
      const sText = S.waitingForRoundStart
        ? 'WAITING FOR NEXT ROUND (joined mid-round)'
        : S.connected
          ? 'CONNECTED (t=' + S.tick + ')'
          : S.lastErrorMsg
            ? 'ERR: ' + S.lastErrorMsg
            : 'WAITING FOR MATCH';
      const sColor = S.waitingForRoundStart ? '#fbbf24' : S.connected ? '#4ade80' : S.lastErrorMsg ? '#f87171' : '#94a3b8';
      if (sText !== lastHudStatus) {
        lastHudStatus = sText;
        statusEl.textContent = sText;
      }
      if (sColor !== lastHudStatusColor) {
        lastHudStatusColor = sColor;
        statusEl.style.color = sColor;
      }
    }
    if (diagEl) {
      const dText = S.lastDiagnosis
        ? '@t=' + S.lastDiagnosis.tick + ' ' + S.lastDiagnosis.entity + '.' + S.lastDiagnosis.field + ': ' + S.lastDiagnosis.cause
        : '';
      if (dText !== lastHudDiag) {
        lastHudDiag = dText;
        diagEl.textContent = dText;
        diagEl.style.display = dText ? 'block' : 'none';
      }
    }
    if (errEl) {
      const eText = 'maxErr: ' + S.worstMaxError.toExponential(2);
      const eColor = S.worstMaxError <= 1e-9 ? '#4ade80' : S.worstMaxError <= 1e-5 ? '#fbbf24' : '#f87171';
      if (eText !== lastHudErr) {
        lastHudErr = eText;
        errEl.textContent = eText;
      }
      if (eColor !== lastHudErrColor) {
        lastHudErrColor = eColor;
        errEl.style.color = eColor;
      }
    }
  }

  function dispatchKey(type, key, code, keyCode) {
    const target = pageDoc.activeElement && pageDoc.activeElement !== pageDoc.body ? pageDoc.activeElement : pageWin;
    const ev = new KeyboardEvent(type, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true });
    pageWin.dispatchEvent(ev);
    pageDoc.dispatchEvent(ev);
    if (target && target !== pageWin) target.dispatchEvent(ev);
  }

  function runDeterministicSequence() {
    dispatchKey('keydown', 'ArrowRight', 'ArrowRight', 39);
    dispatchKey('keydown', 'ArrowUp', 'ArrowUp', 38);
    setTimeout(() => {
      dispatchKey('keyup', 'ArrowRight', 'ArrowRight', 39);
      dispatchKey('keyup', 'ArrowUp', 'ArrowUp', 38);
      dispatchKey('keydown', 'ArrowLeft', 'ArrowLeft', 37);
      dispatchKey('keydown', 'ArrowDown', 'ArrowDown', 40);
      dispatchKey('keydown', 'Shift', 'ShiftLeft', 16);
      setTimeout(() => {
        dispatchKey('keyup', 'ArrowLeft', 'ArrowLeft', 37);
        dispatchKey('keyup', 'ArrowDown', 'ArrowDown', 40);
        dispatchKey('keyup', 'Shift', 'ShiftLeft', 16);
      }, 1000);
    }, 1000);
  }

  function downloadTrace() {
    if (!S.recordedTrace) return;
    const blob = new Blob([JSON.stringify(S.recordedTrace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = pageDoc.createElement('a');
    a.href = url;
    a.download = 'bonk-live-drift-trace.json';
    (pageDoc.body || pageDoc.documentElement).appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }

  function mountHud() {
    if (hudEl || !pageDoc.body) return;
    const isTopWithoutGame = pageWin === pageWin.top && pageDoc.getElementById('maingameframe');
    if (isTopWithoutGame) return;

    hudEl = pageDoc.createElement('div');
    hudEl.id = '__bld_hud';
    hudEl.style.cssText =
      'position:fixed;top:8px;right:8px;z-index:999999;background:rgba(15,23,42,0.92);' +
      'color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px 10px;' +
      'font:11px/1.4 ui-monospace,Consolas,monospace;display:flex;flex-direction:column;gap:5px;min-width:220px;';
    hudEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;font-weight:700">' +
      '<span>Drift Comparator v0.3.10</span><span id="__bld_err">maxErr: 0</span></div>' +
      '<div id="__bld_status" style="color:#94a3b8">WAITING FOR MATCH</div>' +
      '<div id="__bld_diag" style="display:none;color:#fbbf24;word-break:break-word"></div>' +
      '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
      '<button id="__bld_toggle" style="cursor:pointer;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px 6px">Stream: ON</button>' +
      '<button id="__bld_overlay" style="cursor:pointer;background:#1e293b;color:#fbbf24;border:1px solid #475569;border-radius:4px;padding:2px 6px">Overlay: ON</button>' +
      '<button id="__bld_settle" style="cursor:pointer;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px 6px">Settle: 4t</button>' +
      '<button id="__bld_test" style="cursor:pointer;background:#0c4a6e;color:#e0f2fe;border:1px solid #0284c7;border-radius:4px;padding:2px 6px">Run 60t Test</button>' +
      '<button id="__bld_dl" style="cursor:pointer;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px 6px">Trace JSON</button>' +
      '</div>';
    pageDoc.body.appendChild(hudEl);
    hudEl.querySelector('#__bld_toggle').addEventListener('click', () => {
      S.streaming = !S.streaming;
      updateHud();
    });
    hudEl.querySelector('#__bld_overlay').addEventListener('click', () => {
      S.overlayEnabled = !S.overlayEnabled;
      updateHud();
    });
    hudEl.querySelector('#__bld_settle').addEventListener('click', () => {
      S.multiplayerSettle = !S.multiplayerSettle;
      updateHud();
      scheduleFlush();
    });
    hudEl.querySelector('#__bld_test').addEventListener('click', runDeterministicSequence);
    hudEl.querySelector('#__bld_dl').addEventListener('click', downloadTrace);
    updateHud();
    mountOverlay();
    console.log('[BonkDrift] HUD mounted in', pageWin.location.href);
  }

  function findGameCanvas() {
    const canvases = pageDoc.querySelectorAll('canvas');
    let best = null;
    let bestArea = 0;
    for (let i = 0; i < canvases.length; i++) {
      const c = canvases[i];
      if (!c || c === overlayCanvas) continue;
      const r = c.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea && r.width >= 200 && r.height >= 150) {
        bestArea = area;
        best = c;
      }
    }
    return best;
  }

  function lerpNum(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAng(a, b, t) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function interpOverlayList(prevList, nextList, t, keyFn) {
    if (!prevList || !nextList || t >= 1) return nextList || [];
    const prevMap = new Map();
    for (let i = 0; i < prevList.length; i++) {
      const p = prevList[i];
      if (p) prevMap.set(keyFn(p, i), p);
    }
    return nextList.map((n, i) => {
      if (!n) return null;
      const p = prevMap.get(keyFn(n, i));
      if (!p) return n;
      const dx = n.x - p.x;
      const dy = n.y - p.y;
      if (dx * dx + dy * dy > 25) return n;
      const pa = typeof p.a === 'number' ? p.a : (p.angle || 0);
      const na = typeof n.a === 'number' ? n.a : (n.angle || 0);
      const ia = lerpAng(pa, na, t);
      return {
        ...n,
        x: lerpNum(p.x, n.x, t),
        y: lerpNum(p.y, n.y, t),
        ...(typeof n.a === 'number' ? { a: ia } : { angle: ia }),
      };
    });
  }

  function renderOverlayLoop(now) {
    if (hudEl && S.connected && !S.waitingForRoundStart) {
      const statusEl = hudEl.querySelector('#__bld_status');
      if (statusEl) {
        const sText = 'CONNECTED (t=' + S.tick + ')';
        if (sText !== lastHudStatus) {
          lastHudStatus = sText;
          statusEl.textContent = sText;
        }
      }
    }
    if (overlayCanvas && overlayCtx) {
      const target = S.overlayEnabled && S.connected && S.roundActive ? findGameCanvas() : null;
      if (!target || !S.lastLocalFrame) {
        if (overlayCanvas.style.display !== 'none') {
          overlayCanvas.style.display = 'none';
        }
      } else {
        const rect = target.getBoundingClientRect();
        const dpr = pageWin.devicePixelRatio || 1;
        const pxW = Math.max(1, Math.round(rect.width * dpr));
        const pxH = Math.max(1, Math.round(rect.height * dpr));
        if (overlayCanvas.width !== pxW || overlayCanvas.height !== pxH) {
          overlayCanvas.width = pxW;
          overlayCanvas.height = pxH;
        }
        overlayCanvas.style.display = 'block';
        overlayCanvas.style.left = rect.left + 'px';
        overlayCanvas.style.top = rect.top + 'px';
        overlayCanvas.style.width = rect.width + 'px';
        overlayCanvas.style.height = rect.height + 'px';

        const ctx = overlayCtx;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, rect.width, rect.height);

        const scaleRatio = Math.min(rect.width / 730, rect.height / 500);
        const originX = (rect.width - 730 * scaleRatio) / 2;
        const originY = (rect.height - 500 * scaleRatio) / 2;
        const ppm = S.lastLocalPpm || 12;
        const worldScale = ppm * scaleRatio;
        const toSx = (wx) => originX + wx * worldScale;
        const toSy = (wy) => originY + wy * worldScale;

        const t = Math.min(1, Math.max(0, (now - S.lastLocalAt) / (1000 / 30)));
        const local = S.lastLocalFrame;
        const prev = S.prevLocalFrame;
        const lDiscs = interpOverlayList(prev && prev.discs, local.discs, t, (d, i) => d.id ?? i);
        const lBodies = interpOverlayList(prev && prev.bodies, local.bodies, t, (b) => b.id);
        const lProj = interpOverlayList(prev && prev.projectiles, local.projectiles, t, (p, i) => p.id ?? i);
        const lBall = prev && prev.ball && local.ball
          ? { x: lerpNum(prev.ball.x, local.ball.x, t), y: lerpNum(prev.ball.y, local.ball.y, t) }
          : local.ball;

        // Draw dynamic body outlines if present
        const mapPhys = S.lastMapObj && S.lastMapObj.physics;
        if (mapPhys && Array.isArray(mapPhys.bodies) && Array.isArray(mapPhys.fixtures) && Array.isArray(mapPhys.shapes)) {
          for (let i = 0; i < lBodies.length; i++) {
            const lb = lBodies[i];
            const mb = mapPhys.bodies[lb.id];
            if (!mb || !Array.isArray(mb.fx)) continue;
            for (let j = 0; j < mb.fx.length; j++) {
              const fx = mapPhys.fixtures[mb.fx[j]];
              const sh = fx && mapPhys.shapes[fx.sh];
              if (!sh) continue;
              ctx.save();
              ctx.translate(toSx(lb.x), toSy(lb.y));
              ctx.rotate(lb.a || 0);
              const cx = (sh.c ? sh.c[0] : 0) * scaleRatio;
              const cy = (sh.c ? sh.c[1] : 0) * scaleRatio;
              ctx.translate(cx, cy);
              ctx.rotate(sh.a || 0);
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 3]);
              if (sh.type === 'bx') {
                const w = (sh.w || 0) * scaleRatio;
                const h = (sh.h || 0) * scaleRatio;
                ctx.strokeRect(-w / 2, -h / 2, w, h);
              } else if (sh.type === 'ci') {
                ctx.beginPath();
                ctx.arc(0, 0, (sh.r || 0) * scaleRatio, 0, Math.PI * 2);
                ctx.stroke();
              }
              ctx.restore();
            }
          }
        }

        const bonk = S.lastBonkFrame;
        const bDiscs = (bonk && bonk.discs) || [];
        for (let i = 0; i < lDiscs.length; i++) {
          const ld = lDiscs[i];
          if (!ld) continue;
          const sx = toSx(ld.x);
          const sy = toSy(ld.y);
          const r = (ld.radius || 1) * worldScale;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([5, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
          if (ld.heavy) {
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          const ang = typeof ld.angle === 'number' ? ld.angle : (ld.a || 0);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 11px ui-monospace,monospace';
          ctx.fillText('L:P' + (ld.id ?? i), r + 4, -r + 4);
          ctx.restore();

          const bd = bDiscs[i];
          if (bd && Math.hypot(ld.x - bd.x, ld.y - bd.y) > 1e-3) {
            ctx.save();
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(toSx(bd.x), toSy(bd.y));
            ctx.lineTo(sx, sy);
            ctx.stroke();
            ctx.restore();
          }
        }

        for (let i = 0; i < lProj.length; i++) {
          const lp = lProj[i];
          if (!lp) continue;
          ctx.save();
          ctx.translate(toSx(lp.x), toSy(lp.y));
          ctx.rotate(lp.a || 0);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-9, 0);
          ctx.lineTo(9, 0);
          ctx.lineTo(4, -4);
          ctx.moveTo(9, 0);
          ctx.lineTo(4, 4);
          ctx.stroke();
          ctx.restore();
        }

        if (lBall) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(toSx(lBall.x), toSy(lBall.y), 0.7 * worldScale, 0, Math.PI * 2);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    pageWin.requestAnimationFrame(renderOverlayLoop);
  }

  function mountOverlay() {
    if (overlayCanvas || !pageDoc.body) return;
    overlayCanvas = pageDoc.createElement('canvas');
    overlayCanvas.id = '__bld_overlay_canvas';
    overlayCanvas.style.cssText =
      'position:fixed;left:0;top:0;pointer-events:none;z-index:999990;display:none;';
    pageDoc.body.appendChild(overlayCanvas);
    overlayCtx = overlayCanvas.getContext('2d');
    pageWin.requestAnimationFrame(renderOverlayLoop);
  }

  if (pageDoc.body) mountHud();
  else pageDoc.addEventListener('DOMContentLoaded', mountHud, { once: true });

  pageWin[API_KEY] = {
    state: S,
    setServerUrl(url) { S.serverUrl = url; },
    runDeterministicSequence,
    downloadTrace,
  };
})();
