import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  createFootballPhysics,
  createFootballState,
  type FootballInput,
  type FootballPlayer,
  type FootballState,
} from '../../src/core/football-physics';

const OUT_PATH = path.resolve(process.cwd(), 'validation/rust/football_traces.json');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const IDLE: FootballInput = { left: false, right: false, up: false, down: false, action: false, action2: false };

function mkInput(left = false, right = false, up = false, down = false, action = false, action2 = false): FootballInput {
  return { left, right, up, down, action, action2 };
}

function serializeState(st: FootballState) {
  return {
    scores: st.scores,
    goalHeight: st.goalHeight,
    borderThickness: st.borderThickness,
    borderThicknessXInner: st.borderThicknessXInner,
    borderThicknessYInner: st.borderThicknessYInner,
    ppm: st.ppm,
    fte: st.fte,
    ftu: st.ftu,
    lscr: st.lscr,
    ni: st.ni,
    ball: st.ball,
    players: st.players.map((p) => (p === undefined ? null : p)),
    seed: st.seed,
    discs: st.discs.map((d) => (d === undefined ? null : d)),
    sts: st.sts,
    rc: st.rc ?? null,
    playersLeft: st.playersLeft ?? null,
  };
}

const fp = createFootballPhysics();
const traces: unknown[] = [];

// Scenario 1: 2v2 kickoff, movement, kick impulse, bounce, goal, freeze, rollover reset (rc increment).
{
  const players: FootballPlayer[] = [
    { id: 0, team: 3 }, // left side
    { id: 1, team: 2 }, // right side
    { id: 2, team: 3 }, // left side #2
    { id: 3, team: 2 }, // right side #2
  ];
  let st: FootballState = { ...createFootballState(players, 42), ftu: 2, rc: 0 };
  const initialState = serializeState(st);
  const steps: unknown[] = [];

  for (let tick = 0; tick < 210; tick++) {
    const inputs: Record<number, FootballInput> = {
      0: IDLE,
      1: IDLE,
      2: IDLE,
      3: IDLE,
    };
    if (st.ftu === -1 && st.fte === -1) {
      // Drive player 0 right into the ball and kick toward right goal.
      const d0 = st.discs[0]!;
      const dx = st.ball.x - d0.x;
      const dy = st.ball.y - d0.y;
      const close = Math.hypot(dx, dy) < 2.25;
      inputs[0] = mkInput(dx < -0.1, dx > 0.1, dy < -0.1, dy > 0.1, close && tick % 2 === 0, false);
      // Player 1 moves out of the way down; player 2 tests action2 freeze; player 3 drifts up-left into wall.
      inputs[1] = mkInput(false, false, false, true, false, false);
      inputs[2] = mkInput(false, true, false, false, false, tick % 10 < 5);
      inputs[3] = mkInput(true, false, true, false, false, false);
    }
    const next = fp.step(st, inputs);
    steps.push({ tick, inputs, state: serializeState(next) });
    st = next;
  }

  traces.push({ name: 'football_kickoff_move_kick_goal', initialState, steps });
  const goals = st.scores[2] + st.scores[3];
  console.log(`football_kickoff_move_kick_goal: steps=${steps.length} scores=${JSON.stringify(st.scores)} rc=${st.rc} goals=${goals}`);
}

// Scenario 2: playersLeft mid-match removal, non-team spectator, custom borderThickness, and `pl` sound decay.
{
  const players: (FootballPlayer | undefined)[] = [
    { id: 10, team: 3 },
    { id: 20, team: 2 },
    { id: 30, team: 1 }, // non-team spectator -> no disc
  ];
  const base = createFootballState(players, 99);
  let st: FootballState = {
    ...base,
    ftu: -1,
    borderThickness: 8,
    playersLeft: [20],
    sts: [{ i: 'custom', v: 0.5, p: 'l', f: 3 }],
    ball: { x: 10, y: 20, xv: -25, yv: 8 },
  };
  const initialState = serializeState(st);
  const steps: unknown[] = [];

  for (let tick = 0; tick < 25; tick++) {
    const inputs: Record<number, FootballInput> = {};
    if (st.players[0]) inputs[0] = mkInput(tick % 6 < 3, tick % 6 >= 3, tick % 4 === 0, false, tick === 5, false);
    if (st.players[1]) inputs[1] = IDLE;
    if (st.players[2]) inputs[2] = IDLE;
    const next = fp.step(st, inputs);
    steps.push({ tick, inputs, state: serializeState(next) });
    st = next;
  }

  traces.push({ name: 'football_players_left_and_custom_border', initialState, steps });
  console.log(`football_players_left_and_custom_border: steps=${steps.length} scores=${JSON.stringify(st.scores)} players=${JSON.stringify(st.players)}`);
}

// Scenario 3: Direct wall & goal-post bounces at high speed + clampToPitch edge test.
{
  const players: FootballPlayer[] = [
    { id: 0, team: 3 },
    { id: 1, team: 2 },
  ];
  const base = createFootballState(players, 7);
  let st: FootballState = {
    ...base,
    ftu: -1,
    ball: { x: 20, y: 12, xv: -28, yv: -22 },
    discs: [
      { x: 1.1, y: 1.1, xv: -15, yv: -15, team: 3, kickReady: true },
      { x: 730 / 11 - 1.1, y: 500 / 11 - 1.1, xv: 15, yv: 15, team: 2, kickReady: true },
    ],
  };
  const initialState = serializeState(st);
  const steps: unknown[] = [];

  for (let tick = 0; tick < 40; tick++) {
    const inputs: Record<number, FootballInput> = {
      0: mkInput(true, false, true, false, false, false),
      1: mkInput(false, true, false, true, false, false),
    };
    const next = fp.step(st, inputs);
    steps.push({ tick, inputs, state: serializeState(next) });
    st = next;
  }

  traces.push({ name: 'football_bounces_and_clamp', initialState, steps });
  console.log(`football_bounces_and_clamp: steps=${steps.length} sounds=${st.sts.length}`);
}

fp.dispose();
fs.writeFileSync(OUT_PATH, JSON.stringify(traces) + '\n', 'utf8');
const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
console.log(`wrote ${OUT_PATH} (${traces.length} scenarios, ${kb} KB)`);
