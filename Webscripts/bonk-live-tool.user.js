// ==UserScript==
// @name         Bonk Relay
// @namespace    bonk-rl-env
// @version      5.3.5
// @description  Unofficial Bonk Relay — docked live and recorded-match telemetry for research.
// @author       You
// @match        https://bonk.io/gameframe-release.html
// @match        https://bonk.io/*
// @match        https://bonk2.io/gameframe-release.html
// @match        https://bonk2.io/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/**
 * Bonk Relay — docked live/recorded-match telemetry and RL provider for Bonk.io.
 *
 * The script is installed once per window and splits work by context:
 *   • Gameframe (gameframe-release.html, the document inside #maingameframe):
 *     wraps alpha2s.js so every physics step exports discs, per-disc inputs,
 *     and match settings onto that window.
 *   • Top window: renders the telemetry panel docked immediately after the
 *     game iframe (normal document flow, never overlaying the game).
 *
 * Both contexts publish the provider API on window.__bonkRL; the top window
 * reads state straight from the gameframe window (shared origin).
 *
 * Section map:
 *   1. Contract   - identifiers shared with the RL env and sibling userscripts
 *   2. Config     - tunables, bit flags, observation layout, team tables
 *   3. Context    - which window we are in / where the game state lives
 *   4. Game patch - alpha2s.js interception (gameframe only)
 *   5. Telemetry  - snapshot model pulled from the exported game state
 *   6. Provider   - public API on window.__bonkRL
 *   7. HUD        - panel markup, styling, rendering (top window only)
 *   8. Loop       - render tick + Alt+H toggle
 *   9. Boot       - single entry point; every side effect starts here
 *
 * Disclaimers:
 *   - This is an unofficial research/telemetry userscript. It is not
 *     affiliated with Bonk.io and may stop working when the game changes.
 *   - The game hook relies on obfuscated alpha2s.js source patterns. A failed
 *     fetch or unmatched pattern falls back to the unpatched game script, so
 *     Relay may be unavailable while the game itself still loads.
 *   - Exported state is best-effort, live game data. It may be incomplete,
 *     transient, or unavailable outside a match; do not treat it as an
 *     authoritative game record.
 *   - This file does not persist or upload telemetry by itself. It exposes
 *     data, including player names, to same-page consumers through the
 *     provider API. Use it only where the game rules and local policy allow.
 *   - setAction records an action for the provider/HUD; this file does not
 *     synthesize keyboard input or apply actions to the game.
 *
 * Performance model:
 *   - The injected capture snippet runs on the game's physics serialization
 *     path, so it must remain small and allocation-light.
 *   - The HUD samples at most every 50 ms and only renders on a new exported
 *     frame. It uses keyed rows and incremental cell updates rather than
 *     rebuilding the table on every sample.
 *   - Other userscripts may install their own hooks and timers. Profile the
 *     complete installed script bundle when investigating whole-page cost.
 */
(function () {
    'use strict';

    // This source runs independently in the top document and in the game's
    // same-origin iframe. Keep all initialization below `boot()` so the
    // run-once guard can prevent duplicate timers, hooks, and providers.

    // ── 1. CONTRACT ──────────────────────────────────────────────────────────
    // Cross-script agreement: the RL environment, docs/BONK_AUTOMATION.md, and
    // sibling userscripts (bonk-rl-bridge, bonk-telemetry-hud) read or write
    // these. Renaming any of them breaks the ecosystem.

    const RUN_ONCE_GUARD = '__bonkRLv5';            // window flag: script already installed
    const PATCH_MARKER = '__bonkRLHook';            // string embedded in patched game code
    const PROVIDER_ID = 'relay-v53';                // window.__bonkRL.providers key
    const GAME_SCRIPT_FRAGMENT = 'alpha2s.js';      // game script URL fragment

    const HEAD_APPEND_FLAG = '__bonkRLAppend';      // head flag: appendChild already wrapped
    const SCRIPT_INTERCEPT_FLAG = '__bonkRLInt';    // script flag: already intercepted

    const KEY_EXPORT_STATE = '__bonkExportState';           // latest physics state
    const KEY_EXPORT_INPUTS = '__bonkInputs';               // per-disc input objects
    const KEY_EXPORT_SETTINGS = '__bonkExportGameSettings'; // match settings
    const KEY_STATE_VERSION = '__bonkStateVersion';         // bumped per exported state
    const KEY_PLAYER_TABLE = '__bonkPlayerRef';             // live player-name table

    // Legacy fallbacks published by sibling userscripts; read when Relay's own
    // injector did not run but a sibling's did.
    const KEY_LEGACY_FIG = '__bonkFig';
    const KEY_LEGACY_NAMES = '__bonkNames';

    // The append/intercept flags are intentionally shared with companion
    // scripts. They prevent multiple scripts from wrapping the same script
    // element or head.appendChild more than once.
    //
    // The exported-state keys are written inside alpha2s.js and read from the
    // top document. They are page globals rather than durable storage: a page
    // reload clears them, and consumers must tolerate missing values.
    //
    // `KEY_LEGACY_FIG` and `KEY_LEGACY_NAMES` remain read fallbacks because a
    // sibling injector may be the script that supplied the current frame or
    // name table.

    // ── 2. CONFIG ────────────────────────────────────────────────────────────

    // This controls presentation polling only. The gameframe capture hook is
    // driven by the game's serialization call and is not limited to 20 Hz.
    const POLL_MS = 50;

    // The fixed length and positional order are consumed by the RL environment.
    // Changing either requires a coordinated update to downstream consumers.
    const OBS_SIZE = 14;

    // Input bit flags of the RL action encoding. Keep these values stable:
    // setAction callers may persist or compose them as a bitmask.
    const ACTION = Object.freeze({
        LEFT: 1,
        RIGHT: 2,
        UP: 4,
        DOWN: 8,
        HEAVY: 16,
        GRAPPLE: 32,
    });

    // Observation vector layout. Disc fields: x, y, xv, yv, a (angle),
    // av (angular velocity), a1 (heavy), a2 (grapple). The opponent-present
    // flag prevents a missing opponent from being confused with zero values.
    const OBS = Object.freeze({
        SELF_X: 0,
        SELF_Y: 1,
        SELF_VX: 2,
        SELF_VY: 3,
        SELF_ANGLE: 4,
        SELF_AV: 5,
        SELF_HEAVY: 6,
        OPP_X: 7,
        OPP_Y: 8,
        OPP_VX: 9,
        OPP_VY: 10,
        OPP_HEAVY: 11,
        OPP_PRESENT: 12,
        TICK: 13,
    });

    const EMPTY_OBSERVATION = Object.freeze(new Array(OBS_SIZE).fill(0));

    const TEAM_LABEL = ['', 'FFA', 'RED', 'BLUE', 'GREEN', 'YELLOW'];
    const TEAM_COLOR = ['#808080', '#e8e8e8', '#e53935', '#1e88e5', '#43a047', '#fdd835'];

    // ── 3. CONTEXT ───────────────────────────────────────────────────────────

    // Bonk.io hosts the actual game in #maingameframe. The top document owns
    // the HUD; gameframe-release.html owns alpha2s.js and the exported state.
    // Both documents are expected to remain same-origin, otherwise the top
    // document cannot read contentWindow telemetry.
    const IS_GAMEFRAME = location.pathname.includes('gameframe-release.html');

    // The iframe can be replaced by the host page. Cache its WindowProxy to
    // avoid repeated lookups during a poll, but validate the element/window
    // pair whenever a read starts so replacement remains safe.
    let cachedGameFrame = null;
    let cachedGameWindow = null;

    /** Window that owns the exported game state: the gameframe itself when
     *  running there, otherwise the top window's #maingameframe content. */
    function getGameWindow() {
        if (IS_GAMEFRAME) return window;

        const frame = document.getElementById('maingameframe');
        const contentWindow = frame && frame.contentWindow;
        if (!contentWindow) {
            cachedGameFrame = null;
            cachedGameWindow = null;
            return window;
        }

        if (frame !== cachedGameFrame || contentWindow !== cachedGameWindow) {
            cachedGameFrame = frame;
            cachedGameWindow = contentWindow;
        }
        return cachedGameWindow;
    }

    // ── 4. GAME PATCH (gameframe only) ───────────────────────────────────────

    // These regexes target minified/obfuscated game source. Do not simplify or
    // reformat them without testing against a fresh alpha2s.js download.
    // Anchor 1 - physics state serialisation: `x[abc[12][34]]={discs...`.
    // Both live games and recorded playback serialise `discs`; replays can
    // lazily materialise physics.bodies, so `discs` is the stable minimal gate.
    const STATE_ANCHOR = /[A-Za-z]\[[A-Za-z0-9$_]{3}(\[[0-9]{1,3}\]){2}\]=\{discs/;

    // Anchor 2 - player join: `pf[82][...]={userName:...};`. The name table
    // lives at constant index 82, keyed by player id (== disc index). The
    // object literal contains no ';', so appending a standalone statement
    // after its closing ';' is parse-safe. Initial ROOM_JOIN players are
    // copied into a freshly allocated table without running this assignment,
    // so injectTelemetry also publishes that allocation before the copy.
    const NAME_ANCHOR = /([A-Za-z0-9$_]{1,6})\[82\]\[[^;]*\]\s*=\s*\{userName:[^;]*\};/g;
    const NAME_TABLE_INDEX = 82;

    // Runs inside the patched game code, at the state serialisation site. The
    // call's arguments are: [0] physics state (has .discs), [1] inputs,
    // [4] match settings. It deliberately stores references instead of
    // cloning objects; the provider reads the latest live state in place.
    // The marker write makes repeat injections a no-op for this injector.
    const STATE_CAPTURE_SNIPPET =
        `{try{window.${PATCH_MARKER}=1;` +
        `if(arguments[0]&&arguments[0].discs){window.${KEY_EXPORT_STATE}=arguments[0];` +
        `window.${KEY_STATE_VERSION}=(window.${KEY_STATE_VERSION}||0)+1;}` +
        `if(arguments[1]){window.${KEY_EXPORT_INPUTS}=arguments[1];}` +
        `if(arguments[4]){window.${KEY_EXPORT_SETTINGS}=arguments[4];}}` +
        `catch(e){}}`;

    /**
     * Patch the game source before it executes (state + name capture).
     *
     * This runs once at script-load time, not once per physics frame. The
     * returned source must remain valid JavaScript even when one anchor is
     * missing, because the interceptor uses the original script as fallback.
     */
    function injectTelemetry(code) {
        if (typeof code !== 'string' || code.includes(PATCH_MARKER)) return code;

        const state = code.match(STATE_ANCHOR);
        if (state) {
            code = code.replace(state[0], STATE_CAPTURE_SNIPPET + state[0]);
        }

        // Name capture is best-effort; a failure here must not discard the
        // state patch above. Publish at table allocation for the initial room
        // roster, then re-bind on every explicit player assignment as a
        // fallback for later table rebuilds.
        try {
            const nameSite = code.match(new RegExp(NAME_ANCHOR.source));
            if (nameSite) {
                const table = nameSite[1];
                const escapedTable = table.replace(/\$/g, '\\$&');
                const tableInitAnchor = new RegExp(
                    `${escapedTable}\\[${NAME_TABLE_INDEX}\\]\\s*=\\s*\\[\\];`, 'g');
                const publishTable =
                    `window.${KEY_PLAYER_TABLE}=${table}[${NAME_TABLE_INDEX}];`;

                code = code.replace(tableInitAnchor, (m) => m + publishTable);
                code = code.replace(NAME_ANCHOR, (m, tbl) =>
                    m + `window.${KEY_PLAYER_TABLE}=${tbl}[${NAME_TABLE_INDEX}];`);
            }
        } catch { /* keep whatever was patched so far */ }

        return code;
    }

    /** True for the game's main script node; unrelated scripts pass through. */
    function isGameScript(node) {
        return node && node.tagName === 'SCRIPT' &&
            typeof node.src === 'string' &&
            node.src.includes(GAME_SCRIPT_FRAGMENT);
    }

    /**
     * Wrap head.appendChild so the game script is fetched, run through every
     * registered injector, and inlined instead of loaded from src. Falls back
     * to a plain load if fetching or patching fails.
     *
     * This is a startup-only operation. `__bonkRLAppend` and `__bonkRLInt`
     * are shared coordination flags, so changing their names can cause
     * companion userscripts to intercept the same script twice.
     */
    function installScriptInterceptor() {
        const head = document.head;
        if (!head || head[HEAD_APPEND_FLAG]) return;
        head[HEAD_APPEND_FLAG] = true;

        const append = head.appendChild.bind(head);
        head.appendChild = function (...args) {
            const script = args[0];
            if (!isGameScript(script) || script[SCRIPT_INTERCEPT_FLAG]) {
                return append.apply(head, args);
            }

            script[SCRIPT_INTERCEPT_FLAG] = true;
            const url = script.src;
            script.removeAttribute('src');

            // Remove src before the asynchronous fetch. Re-adding it on
            // failure restores the browser's normal script-loading path.
            (async () => {
                try {
                    const response = await fetch(url, { credentials: 'same-origin' });
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);

                    let patched = await response.text();
                    for (const injector of window.bonkCodeInjectors) {
                        patched = injector(patched);
                    }

                    script.textContent = patched;
                    script.dispatchEvent(new Event('load'));
                    append.apply(head, args);
                } catch {
                    script.src = url;  // game still loads, just unpatched
                    append.apply(head, args);
                }
            })();

            return script;  // resolve synchronously, like a real append
        };
    }

    function installGamePatching() {
        if (!Array.isArray(window.bonkCodeInjectors)) window.bonkCodeInjectors = [];
        window.bonkCodeInjectors.push(injectTelemetry);
        installScriptInterceptor();
    }

    // ── 5. TELEMETRY ─────────────────────────────────────────────────────────

    // Internal bookkeeping. Public snapshot fields live on `provider`.
    // `polledState` + `polledFrame` memoize repeated provider calls for the
    // same game step. A new state version is the invalidation signal supplied
    // by the capture hook; no deep comparison is needed.
    const telemetry = {
        localID: -1,          // tracked disc; sticky, set by detection or row click
        lastFrame: 0,         // latest physics frame counter
        roundStartFrame: 0,   // frame counter value at the start of the current round
        lastRound: null,      // previous round counter, for round-change detection
        polledState: null,    // state reference used for the cached provider poll
        polledFrame: null,    // frame used for the cached provider poll
    };

    /** Return the live exported state reference, never a deep copy. */
    function readState(win = getGameWindow()) {
        return (win && win[KEY_EXPORT_STATE]) || null;
    }

    /**
     * Monotonic physics-frame counter, bumped by the same state-capture hook
     * that supplies observations - unlike the obfuscated in-game `fig` it
     * cannot stall while state is still flowing.
     */
    function readFrame(win = getGameWindow()) {
        if (win && typeof win[KEY_STATE_VERSION] === 'number') return win[KEY_STATE_VERSION];
        if (win && typeof win[KEY_LEGACY_FIG] === 'number') return win[KEY_LEGACY_FIG];
        return 0;
    }

    /** Return the latest live input array, or null before capture starts. */
    function readInputs(win = getGameWindow()) {
        return (win && win[KEY_EXPORT_INPUTS]) || null;
    }

    /** Username for a player id (== disc index), or null. */
    function playerName(id, win = getGameWindow()) {

        const table = win && win[KEY_PLAYER_TABLE];
        if (table && table[id] && table[id].userName !== undefined) {
            return String(table[id].userName);
        }

        const legacy = win && win[KEY_LEGACY_NAMES];
        if (legacy && legacy[id] !== undefined && legacy[id] !== null) {
            return String(legacy[id]);
        }

        return null;
    }

    /**
     * First disc whose player entry has a team (0 = unassigned); sticky.
     *
     * The native state does not expose a universal local-player field, so this
     * is intentionally a best-effort fallback. The HUD row click is the
     * authoritative manual override for ambiguous matches.
     */
    function detectLocalID(state) {
        if (telemetry.localID >= 0) return telemetry.localID;

        const discs = state.discs || [];
        if (Array.isArray(state.players)) {
            for (let i = 0; i < state.players.length; i++) {
                const player = state.players[i];
                if (player && (player.team !== undefined ? player.team : player.t) && discs[i] !== undefined) {
                    return i;
                }
            }
        }
        return 0;
    }

    function detectOpponentID(state) {
        const discs = state.discs || [];
        for (let i = 0; i < discs.length; i++) {
            if (discs[i] && i !== telemetry.localID) return i;
        }
        return -1;
    }

    function setLocalPlayerID(id) {
        // A selection change must invalidate the same-frame memoized snapshot;
        // otherwise the next observation could still describe the old player.
        telemetry.localID = id;
        telemetry.polledState = null;
        telemetry.polledFrame = null;
    }

    /**
     * Fixed-size observation vector consumed by the RL environment.
     * Missing self/opponent fields remain zero; OPP_PRESENT distinguishes a
     * missing opponent from an opponent whose coordinates happen to be zero.
     */
    function buildObservation(self, opponent, tick) {
        const obs = new Array(OBS_SIZE).fill(0);

        if (self) {
            obs[OBS.SELF_X] = self.x;
            obs[OBS.SELF_Y] = self.y;
            obs[OBS.SELF_VX] = self.xv;
            obs[OBS.SELF_VY] = self.yv;
            obs[OBS.SELF_ANGLE] = self.a;
            obs[OBS.SELF_AV] = self.av;
            obs[OBS.SELF_HEAVY] = self.a1 ? 1 : 0;
        }

        if (opponent) {
            obs[OBS.OPP_X] = opponent.x;
            obs[OBS.OPP_Y] = opponent.y;
            obs[OBS.OPP_VX] = opponent.xv;
            obs[OBS.OPP_VY] = opponent.yv;
            obs[OBS.OPP_HEAVY] = opponent.a1 ? 1 : 0;
            obs[OBS.OPP_PRESENT] = 1;
        }

        obs[OBS.TICK] = tick;
        return obs;
    }

    /** Decode the RL action bitmask into named inputs; does not press keys. */
    function decodeAction(bits) {
        bits |= 0;
        return {
            left: !!(bits & ACTION.LEFT),
            right: !!(bits & ACTION.RIGHT),
            up: !!(bits & ACTION.UP),
            down: !!(bits & ACTION.DOWN),
            heavy: !!(bits & ACTION.HEAVY),
            grapple: !!(bits & ACTION.GRAPPLE),
        };
    }

    /**
     * Pull the latest exported game state into the provider snapshot.
     * Returns false when no match state is available.
     *
     * Optional state/window/frame arguments let the HUD reuse the sample it
     * already took in onTick(). Provider callers omit them and are memoized
     * when they ask for the same exported frame repeatedly.
     */
    function pollTelemetry(gameWindow, state, frame) {
        const win = gameWindow || getGameWindow();
        const currentState = state === undefined ? readState(win) : state;
        if (!currentState || !currentState.discs) {
            telemetry.polledState = null;
            telemetry.polledFrame = null;
            return false;
        }

        const currentFrame = frame === undefined ? readFrame(win) : frame;
        // A zero frame is treated as uncached because it also means that no
        // reliable version counter may be available from a legacy injector.
        if (currentFrame > 0 &&
            telemetry.polledState === currentState &&
            telemetry.polledFrame === currentFrame) {
            return true;
        }

        telemetry.localID = detectLocalID(currentState);
        const opponentID = detectOpponentID(currentState);
        const self = currentState.discs[telemetry.localID];
        const opponent = opponentID >= 0 ? currentState.discs[opponentID] : null;

        telemetry.lastFrame = currentFrame;
        const round = currentState.rc;
        if (round !== null && telemetry.lastRound !== null && round !== telemetry.lastRound) {
            telemetry.roundStartFrame = telemetry.lastFrame;
        }
        telemetry.lastRound = round;

        const tick = Math.max(0, telemetry.lastFrame - telemetry.roundStartFrame);
        provider.lastObs = buildObservation(self, opponent, tick);

        // Rounds to win lives in the match settings (`ms.wl`); re-read every
        // tick so new matches and host changes are picked up.
        const settings = win && win[KEY_EXPORT_SETTINGS];
        provider.meta = {
            fig: telemetry.lastFrame,
            tick,
            myID: telemetry.localID,
            oppID: opponentID,
            map: currentState.mm ? (currentState.mm.n || currentState.mm.dbid || '?') : '?',
            rc: round,
            totalRounds: (settings && settings.wl) ? settings.wl : (currentState.s && currentState.s.wl) || 0,
        };

        const inputs = readInputs(win);
        provider.lastIn = (inputs && telemetry.localID >= 0 && inputs[telemetry.localID])
            ? inputs[telemetry.localID]
            : null;

        telemetry.polledState = currentState;
        telemetry.polledFrame = currentFrame;

        return true;
    }

    // ── 6. PROVIDER ──────────────────────────────────────────────────────────

    // Install-order fallback: the first Relay-family script to run defines the
    // registry; later ones register into it. Never overwrites existing keys.
    // The flattened root shortcuts are retained for older consumers; new code
    // should prefer window.__bonkRL.providers[PROVIDER_ID].
    function ensureProviderRegistry() {
        if (typeof window.__registerBonkRLProvider === 'function') return;

        window.__registerBonkRLProvider = function (id, api, capabilities) {
            let root = window.__bonkRL;
            if (!root || (typeof root !== 'object' && typeof root !== 'function')) {
                root = window.__bonkRL = {};
            }
            root.__compatVersion = root.__compatVersion || 1;
            root.providers = root.providers || {};
            root.providerMeta = root.providerMeta || {};
            root.providers[id] = api;
            root.providerMeta[id] = capabilities || {};

            // Flatten API methods onto the root for shortcut-style consumers.
            for (const key of Object.keys(api)) {
                if (root[key] === undefined) root[key] = api[key];
            }
            return root;
        };
    }

    /**
     * Public API + live snapshot. Method and field names are contract.
     *
     * `lastObs`, `lastIn`, and `meta` are updated by pollTelemetry(). They are
     * exposed as properties as well as through getters for compatibility with
     * older bridges that read the provider object directly.
     */
    const provider = {
        // Live snapshot, rewritten by pollTelemetry.
        lastObs: null,
        lastIn: null,
        lastAction: 0,
        meta: {},

        /** Return a copy so consumers cannot mutate the cached observation. */
        getObservation() {
            pollTelemetry();
            return (provider.lastObs || EMPTY_OBSERVATION).slice();
        },

        /** Poll and return the current metadata object. */
        getMeta() {
            pollTelemetry();
            return provider.meta || {};
        },

        /** Poll and return the local player's current input object. */
        getInputs() {
            pollTelemetry();
            return provider.lastIn;
        },

        /** Store/decode an action for the HUD; does not apply it to the game. */
        setAction(bits) {
            provider.lastAction = bits | 0;
            return decodeAction(bits);
        },

        // Both aliases are part of the provider API used by different bridge
        // versions; keep them pointing at the same resolver.
        getName: playerName,
        getPlayerName: playerName,

        /** Return every present disc with its resolved name and live inputs. */
        listPlayers() {
            const win = getGameWindow();
            const state = readState(win);
            if (!state || !state.discs) return [];

            const inputs = readInputs(win);
            const players = [];
            for (let i = 0; i < state.discs.length; i++) {
                const disc = state.discs[i];
                if (!disc) continue;

                const input = inputs && inputs[i];
                players.push({
                    id: i,
                    team: disc.team,
                    name: playerName(i, win),
                    x: disc.x,
                    y: disc.y,
                    xv: disc.xv,
                    yv: disc.yv,
                    a: disc.a,
                    av: disc.av,
                    heavy: !!disc.a1,
                    grapple: !!disc.a2,
                    left: !!(input && input.left),
                    right: !!(input && input.right),
                    up: !!(input && input.up),
                    down: !!(input && input.down),
                });
            }
            return players;
        },
    };

    function registerProvider() {
        ensureProviderRegistry();
        window.__registerBonkRLProvider(PROVIDER_ID, provider, {
            observation: true,
            metadata: true,
            playerNames: true,
        });
    }

    // ── 7. HUD (top window only) ─────────────────────────────────────────────

    // The HUD is deliberately separate from the game iframe. It is mounted as
    // a normal-flow sibling after #maingameframe, so it cannot cover the game
    // viewport or intercept game input. This is a positioning invariant.

    const hud = {
        host: null,      // light-DOM wrapper hosting the shadow root
        root: null,      // shadow root
        panel: null,     // .brl-panel card inside the shadow root
        frame: null,     // iframe the host is currently docked after
        elements: null,  // cached panel elements; populated once after creation
        playerRows: new Map(), // keyed by native disc/player id
        rowGeneration: 0,      // avoids allocating a Set during each render
        placeholder: false,    // tbody currently contains a waiting/empty row
        lastRoundLabel: null,   // suppresses unchanged header writes
        lastAction: null,       // suppresses unchanged output markup writes
        lastMap: undefined,     // suppresses unchanged map markup writes
        mountSyncQueued: false, // coalesces mutation-triggered re-docks
        collapsed: false,       // presentation state only; provider stays active
    };

    // Element ids. The shadow stylesheet below mirrors these as literals.
    // These ids are internal to the open shadow root, but keeping them in one
    // table prevents lookup/name drift between markup and render code.
    const UI = Object.freeze({
        HOST: 'bonk-rl-hud-v5',
        PANEL: 'brl-panel',
        HEADER: 'brl-header',
        TITLE: 'brl-title-area',
        META: 'brl-head-meta',
        TOGGLE: 'brl-min-btn',
        BODY: 'brl-body',
        ROWS: 'brl-tbody',
        FOOTER: 'brl-footer',
        ACTIONS: 'brl-actions',
        MAP: 'brl-map',
    });

    // ── Panel styling & markup ───────────────────────────────────────────────

    // The HUD intentionally has no external stylesheet or network dependency.
    // Keep these templates static; dynamic values belong in render functions.

    const HOST_CSS =
        'display:block;position:relative;clear:both;width:100%;height:auto;' +
        'margin:0;padding:12px;box-sizing:border-box;isolation:isolate;contain:layout style;z-index:0;';

    const PANEL_CSS =
        'position:relative; margin:0 auto; z-index:0; ' +
        'font-family: Consolas, Menlo, monospace; font-size:14px; color:#fff !important; ' +
        'background:rgba(12,18,28,0.96) !important; ' +
        'border: 1px solid rgba(100, 200, 255, 0.3); border-radius: 10px; ' +
        'box-shadow: 0 10px 30px rgba(0,0,0,0.6); ' +
        'display: flex; flex-direction: column; overflow: hidden; ' +
        'width:min(1180px, 100%); min-width:0; height:auto; max-height:70vh;';

    const PANEL_STYLESHEET = `
        :host { all: initial; display:block; }
        *, *::before, *::after { font-family:Consolas,Menlo,monospace !important; box-sizing:border-box; }
        tr { border-bottom:1px solid rgba(255,255,255,0.05); transition:background 0.1s; }
        tbody tr:hover { background:rgba(100,200,255,0.15); cursor:pointer; }
        td { padding:6px 10px; color:#fff; font-size:14px; }
        ::-webkit-scrollbar { width:8px; height:8px; }
        ::-webkit-scrollbar-track { background:rgba(0,0,0,0.3); border-radius:4px; }
        ::-webkit-scrollbar-thumb { background:rgba(100,200,255,0.4); border-radius:4px; }
        ::-webkit-scrollbar-thumb:hover { background:rgba(100,200,255,0.8); }
        .brl-key { display:inline-block; width:16px; height:16px; line-height:16px; text-align:center; border-radius:4px; font-size:10px; font-weight:bold; margin-right:2px; color:#333; }
        .brl-key.on { background:#00ff00; box-shadow: 0 0 6px #00ff00; }
        .brl-key.off { background:rgba(255,255,255,0.2); color:rgba(255,255,255,0.4); }
        .brl-pad { display:inline-grid; vertical-align:middle; }
        .brl-pad .brl-akey { display:flex; align-items:center; justify-content:center; width:18px; height:18px; border-radius:4px; font-size:11px; font-weight:bold; color:#0a1420; user-select:none; }
        .brl-pad .brl-akey.on { background:#00ff00; box-shadow: 0 0 7px #00ff00; }
        .brl-pad .brl-akey.off { background:rgba(255,255,255,0.15); color:rgba(255,255,255,0.3); }
        .brl-pad .brl-padrow { display:flex; gap:2px; justify-content:center; }
        .brl-hg { display:inline-flex; align-items:center; gap:4px; margin-left:8px; vertical-align:middle; }
        .brl-hg .brl-key { width:20px; height:20px; line-height:20px; }
        @media (max-width:600px) {
            #brl-header, #brl-body { padding-left:8px !important; padding-right:8px !important; }
            #brl-title-area { gap:8px !important; }
            td { padding:5px 7px; font-size:12px; }
        }
    `;

    const PANEL_HTML = `
        <div id="${UI.HEADER}" style="display:flex; justify-content:space-between; align-items:center; padding:10px 15px; background:rgba(0,0,0,0.4); border-bottom:1px solid rgba(100,200,255,0.2); user-select:none;">
            <div id="${UI.TITLE}" style="display:flex; align-items:center; gap:15px;">
                <b style="color:#00e5ff; font-size:16px; letter-spacing:1px; text-shadow:0 0 5px #00e5ff;">Bonk Relay</b>
                <span id="${UI.META}" style="color:#81d4fa; font-size:13px; font-weight:bold;">Initializing...</span>
            </div>
            <button id="${UI.TOGGLE}" type="button" title="Collapse telemetry" aria-label="Collapse telemetry" aria-expanded="true" style="background:transparent; border:none; color:#00e5ff; font-size:18px; font-weight:bold; cursor:pointer; outline:none; padding:0 5px; text-shadow:0 0 5px #00e5ff;">—</button>
        </div>
        <div id="${UI.BODY}" style="display:flex; flex-direction:column; flex-grow:1; overflow:hidden; padding:10px 15px;">
            <div style="overflow:auto; flex-grow:1; border:1px solid rgba(255,255,255,0.05); border-radius:6px; background:rgba(0,0,0,0.2);">
                <table style="width:100%; border-collapse:collapse; text-align:left; white-space:nowrap;">
                    <thead style="position:sticky; top:0; background:rgba(20,30,45,0.95); z-index:2; backdrop-filter:blur(4px); box-shadow:0 2px 5px rgba(0,0,0,0.5);">
                        <tr>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">ID</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">NAME</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">TEAM</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">POS</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">VEL</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">ANG</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">INP</th>
                            <th style="padding:8px 10px; color:#81d4fa; font-size:12px;">STATUS</th>
                        </tr>
                    </thead>
                    <tbody id="${UI.ROWS}"></tbody>
                </table>
            </div>
            <div id="${UI.FOOTER}" style="margin-top:10px; padding-top:10px; border-top:1px solid rgba(100,200,255,0.2); font-size:13px; color:#b3e5fc; display:flex; justify-content:space-between; align-items:center;">
                <div id="${UI.ACTIONS}"></div>
                <div id="${UI.MAP}" style="background:rgba(0,0,0,0.3); padding:4px 8px; border-radius:4px;"></div>
            </div>
        </div>`;

    const WAITING_ROW_HTML =
        '<tr><td colspan="8" style="text-align:center; padding:20px; color:#888;">Waiting for match…</td></tr>';

    const EMPTY_ROW_HTML =
        '<tr><td colspan="8" style="text-align:center; padding:20px; color:#888;">No Discs Found</td></tr>';

    // ── Mounting ─────────────────────────────────────────────────────────────

    /** Cached element inside the panel's shadow root, or null before creation. */
    function hudEl(id) {
        return hud.elements ? hud.elements[id] || null : null;
    }

    /**
     * Keep the host docked immediately after the game iframe (document flow,
     * never overlaying the game).
     *
     * The strict adjacency check is intentional: page navigation/menu code may
     * remove or recreate siblings around the iframe, and the HUD must follow
     * the actual iframe rather than an assumed container.
     */
    function dockHost() {
        const frame = document.getElementById('maingameframe');
        if (!frame || !hud.host) return false;

        if (hud.frame !== frame || hud.host.previousElementSibling !== frame) {
            frame.insertAdjacentElement('afterend', hud.host);
            hud.frame = frame;
        }
        return true;
    }

    /**
     * Create the panel once the body and game iframe exist.
     *
     * This is a singleton constructor. Cached elements and keyed rows are
     * valid for the lifetime of this panel, which is why the panel itself is
     * never rebuilt during normal telemetry updates.
     */
    function ensurePanel() {
        if (hud.panel) return hud.panel;
        if (!document.body || !document.getElementById('maingameframe')) return null;

        hud.host = document.createElement('div');
        hud.host.id = UI.HOST;
        hud.host.style.cssText = HOST_CSS;

        hud.root = hud.host.attachShadow({ mode: 'open' });

        hud.panel = document.createElement('div');
        hud.panel.id = UI.PANEL;
        hud.panel.style.cssText = PANEL_CSS;
        hud.panel.innerHTML = PANEL_HTML;

        const style = document.createElement('style');
        style.textContent = PANEL_STYLESHEET;
        hud.root.append(style, hud.panel);

        hud.elements = {
            [UI.META]: hud.root.getElementById(UI.META),
            [UI.TOGGLE]: hud.root.getElementById(UI.TOGGLE),
            [UI.BODY]: hud.root.getElementById(UI.BODY),
            [UI.ROWS]: hud.root.getElementById(UI.ROWS),
            [UI.ACTIONS]: hud.root.getElementById(UI.ACTIONS),
            [UI.MAP]: hud.root.getElementById(UI.MAP),
        };

        dockHost();
        wireControls();

        return hud.panel;
    }

    /** Attach the one-time collapse and delegated row-selection handlers. */
    function wireControls() {
        const toggle = hudEl(UI.TOGGLE);
        toggle.addEventListener('click', () => {
            hud.collapsed = !hud.collapsed;
            hudEl(UI.BODY).style.display = hud.collapsed ? 'none' : 'flex';
            hud.panel.style.maxHeight = hud.collapsed ? 'none' : '70vh';
            toggle.textContent = hud.collapsed ? '+' : '—';
            toggle.setAttribute('aria-expanded', String(!hud.collapsed));
            toggle.title = hud.collapsed ? 'Expand telemetry' : 'Collapse telemetry';
            toggle.setAttribute('aria-label', toggle.title);
        });

        // Clicking a row re-targets the tracked disc.
        hud.root.addEventListener('click', (event) => {
            const row = event.target.closest('tr[data-i]');
            if (row) setLocalPlayerID(parseInt(row.dataset.i, 10));
        });
    }

    /**
     * Re-dock the panel whenever the page mutates around it. The animation-frame
     * queue coalesces bursts of unrelated body mutations into one cheap check.
     */
    function scheduleMountSync() {
        if (hud.mountSyncQueued) return;
        hud.mountSyncQueued = true;

        const sync = () => {
            hud.mountSyncQueued = false;
            if (hud.host) dockHost();
        };

        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(sync);
        } else {
            setTimeout(sync, 0);
        }
    }

    function watchMount() {
        new MutationObserver(scheduleMountSync)
            .observe(document.body, { childList: true, subtree: true });
    }

    // ── HTML builders (pure string output) ───────────────────────────────────

    // These helpers are used only for small, targeted markup updates (team
    // changes and the footer). Per-frame player rows use persistent DOM nodes
    // below, not a large table-wide HTML string.

    /** Team colour dot for the TEAM column. */
    function teamDot(color) {
        return `<span style="display:inline-block; width:10px; height:10px; background:${color}; border-radius:50%; box-shadow:0 0 5px ${color}; margin-right:5px;"></span>`;
    }

    /** Single keycap, on or off. */
    function keycap(label, on) {
        return `<span class="brl-key ${on ? 'on' : 'off'}">${label}</span>`;
    }

    /** Arrow cluster laid out like a keyboard: UP above LEFT/DOWN/RIGHT. */
    function arrowPad(left, right, up, down) {
        const key = (label, on) => `<span class="brl-akey ${on ? 'on' : 'off'}">${label}</span>`;
        return `<span class="brl-pad">` +
            `<span class="brl-padrow">${key('▲', up)}</span>` +
            `<span class="brl-padrow">${key('◀', left)}${key('▼', down)}${key('▶', right)}</span>` +
            `</span>`;
    }

    /** HV/GR pills, kept separate from the arrow cluster. */
    function actionPills(heavy, grapple) {
        return `<span class="brl-hg">${keycap('HV', heavy)}${keycap('GR', grapple)}</span>`;
    }

    /** Fixed-decimal formatting; em-dash for missing or non-numeric values. */
    function formatNumber(value, decimals = 0) {
        return (value === null || value === undefined || isNaN(value)) ? '—' : (+value).toFixed(decimals);
    }

    /** Escape a string for safe interpolation into HTML. */
    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/[&<>"']/g, (char) => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            }[char]));
    }

    // ── Rendering ────────────────────────────────────────────────────────────

    /** Header round label; rc is 0-based and remaining is derived from wl. */
    function renderRoundLabel(meta) {
        const round = typeof meta.rc === 'number' ? meta.rc : 0;
        const label = (meta.totalRounds && meta.totalRounds > 0)
            ? `Round ${round + 1}/${Math.max(0, meta.totalRounds - round)}`
            : `Round ${round + 1}`;
        if (hud.lastRoundLabel !== label) {
            hudEl(UI.META).textContent = label;
            hud.lastRoundLabel = label;
        }
    }

    /** Create one persistent input indicator used by a keyed player row. */
    function createKeyElement(className, label) {
        const element = document.createElement('span');
        element.className = `${className} off`;
        element.textContent = label;
        return element;
    }

    /**
     * Build the input indicator DOM once. Later frames only toggle class names,
     * avoiding repeated HTML parsing and descendant allocation.
     */
    function createInputIndicators(cell) {
        const pad = document.createElement('span');
        pad.className = 'brl-pad';

        const upRow = document.createElement('span');
        upRow.className = 'brl-padrow';
        const up = createKeyElement('brl-akey', '▲');
        upRow.appendChild(up);

        const directionRow = document.createElement('span');
        directionRow.className = 'brl-padrow';
        const left = createKeyElement('brl-akey', '◀');
        const down = createKeyElement('brl-akey', '▼');
        const right = createKeyElement('brl-akey', '▶');
        directionRow.append(left, down, right);

        pad.append(upRow, directionRow);

        const actionGroup = document.createElement('span');
        actionGroup.className = 'brl-hg';
        const heavy = createKeyElement('brl-key', 'HV');
        const grapple = createKeyElement('brl-key', 'GR');
        actionGroup.append(heavy, grapple);

        cell.append(pad, actionGroup);
        return { left, right, up, down, heavy, grapple };
    }

    /** Update indicator classes without replacing the input cell's DOM. */
    function updateInputIndicators(keys, disc, input) {
        keys.left.className = `brl-akey ${input && input.left ? 'on' : 'off'}`;
        keys.right.className = `brl-akey ${input && input.right ? 'on' : 'off'}`;
        keys.up.className = `brl-akey ${input && input.up ? 'on' : 'off'}`;
        keys.down.className = `brl-akey ${input && input.down ? 'on' : 'off'}`;
        keys.heavy.className = `brl-key ${disc.a1 ? 'on' : 'off'}`;
        keys.grapple.className = `brl-key ${disc.a2 ? 'on' : 'off'}`;
    }

    /** Create the persistent row shell for one native disc id. */
    function createPlayerRow() {
        const row = document.createElement('tr');
        const cells = [];

        for (let i = 0; i < 8; i++) {
            const cell = document.createElement('td');
            row.appendChild(cell);
            cells.push(cell);
        }

        cells[1].style.color = '#ffd54f';
        cells[7].style.color = '#00ff00';
        cells[7].textContent = 'ALIVE';

        return {
            row,
            cells,
            inputKeys: createInputIndicators(cells[6]),
            idText: null,
            name: null,
            team: null,
            teamInitialized: false,
            position: null,
            velocity: null,
            angle: null,
            actionSignature: null,
            tracked: null,
            generation: 0,
        };
    }

    /** Compact change key for the four movement inputs plus HV/GR state. */
    function getPlayerActionSignature(disc, input) {
        let signature = 0;
        if (input && input.left) signature |= ACTION.LEFT;
        if (input && input.right) signature |= ACTION.RIGHT;
        if (input && input.up) signature |= ACTION.UP;
        if (input && input.down) signature |= ACTION.DOWN;
        if (disc.a1) signature |= ACTION.HEAVY;
        if (disc.a2) signature |= ACTION.GRAPPLE;
        return signature;
    }

    /** Update only the cells whose displayed value or state changed. */
    function updatePlayerRow(record, index, disc, input, win) {
        const tracked = index === telemetry.localID;
        if (record.tracked !== tracked) {
            record.row.style.cssText = tracked
                ? 'background:rgba(0, 229, 255, 0.2); font-weight:bold;'
                : '';
            record.cells[0].style.color = tracked ? '#00e5ff' : '#fff';
            record.tracked = tracked;
        }

        const idText = `${index}${tracked ? '*' : ''}`;
        if (record.idText !== idText) {
            record.cells[0].textContent = idText;
            record.idText = idText;
        }

        const name = playerName(index, win) || '?';
        if (record.name !== name) {
            record.cells[1].textContent = name;
            record.name = name;
        }

        if (!record.teamInitialized || record.team !== disc.team) {
            record.cells[2].innerHTML =
                `${teamDot(TEAM_COLOR[disc.team] || '#888')} ${TEAM_LABEL[disc.team] || ('T' + disc.team)}`;
            record.team = disc.team;
            record.teamInitialized = true;
        }

        const position = `${formatNumber(disc.x)}, ${formatNumber(disc.y)}`;
        if (record.position !== position) {
            record.cells[3].textContent = position;
            record.position = position;
        }

        const velocity = `${formatNumber(disc.xv, 1)}, ${formatNumber(disc.yv, 1)}`;
        if (record.velocity !== velocity) {
            record.cells[4].textContent = velocity;
            record.velocity = velocity;
        }

        const angle = formatNumber(disc.a, 2);
        if (record.angle !== angle) {
            record.cells[5].textContent = angle;
            record.angle = angle;
        }

        const actionSignature = getPlayerActionSignature(disc, input);
        if (record.actionSignature !== actionSignature) {
            updateInputIndicators(record.inputKeys, disc, input);
            record.actionSignature = actionSignature;
        }
    }

    /** Remove keyed rows when leaving a match or showing a placeholder. */
    function clearPlayerRows() {
        if (hud.elements) {
            for (const record of hud.playerRows.values()) record.row.remove();
            hud.elements[UI.ROWS].replaceChildren();
        }
        hud.playerRows.clear();
        hud.placeholder = false;
    }

    /**
     * Reconcile native discs with persistent rows.
     *
     * Rows are keyed by disc id, not array position. This preserves DOM node
     * identity, scroll position, and event delegation while players join,
     * leave, or appear in sparse disc arrays.
     */
    function updatePlayerRows(state, win, inputs) {
        const rows = hud.elements[UI.ROWS];
        if (!rows) return;

        if (hud.placeholder) {
            rows.replaceChildren();
            hud.placeholder = false;
        }

        const generation = ++hud.rowGeneration;
        let rowPosition = 0;
        let playerCount = 0;

        for (let i = 0; i < state.discs.length; i++) {
            const disc = state.discs[i];
            if (!disc) continue;

            const input = inputs && inputs[i] ? inputs[i] : null;
            let record = hud.playerRows.get(i);
            if (!record) {
                record = createPlayerRow();
                record.row.dataset.i = String(i);
                hud.playerRows.set(i, record);
            }

            updatePlayerRow(record, i, disc, input, win);
            record.generation = generation;
            if (rows.children[rowPosition] !== record.row) rows.appendChild(record.row);
            rowPosition++;
            playerCount++;
        }

        for (const [id, record] of hud.playerRows) {
            if (record.generation !== generation) {
                record.row.remove();
                hud.playerRows.delete(id);
            }
        }

        if (playerCount === 0) {
            rows.innerHTML = EMPTY_ROW_HTML;
            hud.placeholder = true;
        }
    }

    /** Idle panel shown once on menu/lobby screens until state becomes available. */
    function renderWaiting() {
        if (!hud.elements) return;

        clearPlayerRows();
        const rows = hud.elements[UI.ROWS];
        rows.innerHTML = WAITING_ROW_HTML;
        hud.placeholder = true;

        hud.elements[UI.META].textContent = 'not in a match yet';
        hud.lastRoundLabel = null;

        hud.elements[UI.ACTIONS].innerHTML = '';
        hud.lastAction = null;

        hud.elements[UI.MAP].innerHTML = '';
        hud.lastMap = undefined;
    }

    /**
     * Live telemetry: header, keyed per-disc rows, output footer, map footer.
     *
     * The state/window arguments are supplied by onTick() so this render pass
     * does not sample the cross-window iframe a second time.
     */
    function renderLive(win, state) {
        const rows = hudEl(UI.ROWS);
        if (!state || !rows) return;

        renderRoundLabel(provider.meta);

        if (hud.collapsed) return;  // keep the header fresh, skip the table

        updatePlayerRows(state, win, readInputs(win));

        const actionBits = provider.lastAction | 0;
        if (hud.lastAction !== actionBits) {
            const action = decodeAction(actionBits);
            hud.elements[UI.ACTIONS].innerHTML = '<b>Output:</b> &nbsp;' +
                arrowPad(action.left, action.right, action.up, action.down) +
                actionPills(action.heavy, action.grapple);
            hud.lastAction = actionBits;
        }

        if (hud.lastMap !== provider.meta.map) {
            hud.elements[UI.MAP].innerHTML =
                `Map: <b style="color:#fff;">${escapeHtml(provider.meta.map)}</b>`;
            hud.lastMap = provider.meta.map;
        }
    }

    /** Render one already-sampled frame, or the waiting state when unavailable. */
    function render(gameWindow, state, frame) {
        if (!hud.panel && !ensurePanel()) return;
        if (!pollTelemetry(gameWindow, state, frame)) {
            renderWaiting();
            return;
        }
        renderLive(gameWindow || getGameWindow(), state || readState(gameWindow));
    }

    // ── 8. LOOP ──────────────────────────────────────────────────────────────

    const loop = {
        lastFrame: -1,       // physics frame last rendered
        waitingShown: false, // waiting screen drawn for the current idle stretch
    };

    /**
     * Presentation scheduler only. Native state capture remains independent
     * and continues inside the gameframe; the HUD is deliberately capped at
     * 20 checks per second and skips unchanged frames.
     */
    function onTick() {
        if (document.visibilityState && document.visibilityState !== 'visible') {
            // Force a fresh render after the tab becomes visible again.
            loop.lastFrame = -1;
            return;
        }

        // Nothing to do while the panel is hidden or collapsed.
        if (hud.host && (hud.host.style.display === 'none' || hud.collapsed)) {
            loop.lastFrame = -1;  // force a redraw when shown again
            return;
        }

        const gameWindow = getGameWindow();
        const state = readState(gameWindow);
        if (!state || !state.discs) {
            // Menu/lobby: draw the waiting panel once, then idle.
            if (!loop.waitingShown) {
                render(gameWindow, state);
                loop.waitingShown = true;
            }
            return;
        }
        loop.waitingShown = false;

        const frame = readFrame(gameWindow);
        if (frame === loop.lastFrame) return;  // same physics frame, nothing changed
        loop.lastFrame = frame;

        render(gameWindow, state, frame);
    }

    // Alt+H avoids stealing typing focus and Bonk's own key bindings. Hiding
    // the host affects presentation only; provider reads remain available.
    function onHotkey(event) {
        if (event.defaultPrevented || !event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key.toLowerCase() !== 'h') return;

        const active = document.activeElement;
        const typing = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
        if (typing || !hud.host) return;

        hud.host.style.display = hud.host.style.display === 'none' ? 'block' : 'none';
    }

    // ── 9. BOOT ──────────────────────────────────────────────────────────────

    /** Mount the HUD after body creation; the observer disconnects after boot. */
    function mountWhenReady() {
        if (document.body) {
            ensurePanel();
            watchMount();
            return;
        }
        const observer = new MutationObserver(() => {
            if (!document.body) return;
            ensurePanel();
            watchMount();
            observer.disconnect();
        });
        observer.observe(document, { childList: true, subtree: true });
    }

    /**
     * Single side-effect entry point.
     *
     * Order matters: install the gameframe injector first, register the
     * provider in both contexts, then start top-window presentation services.
     */
    function boot() {
        if (window[RUN_ONCE_GUARD]) return;  // already installed in this window
        window[RUN_ONCE_GUARD] = true;

        if (IS_GAMEFRAME) installGamePatching();  // capture side (gameframe only)
        registerProvider();                       // provider side (both contexts)

        if (IS_GAMEFRAME) return;                 // presentation side (top window only)
        mountWhenReady();
        window.addEventListener('keydown', onHotkey);
        setInterval(onTick, POLL_MS);
    }

    boot();
})();
