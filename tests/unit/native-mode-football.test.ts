import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const require = createRequire(path.join(process.cwd(), 'package.json'));
const ROOT = process.cwd();
const nativePaths = {
  raw: process.env.BONK_RAW_REFERENCE_FILE || path.join(ROOT, '.deobf/alpha2s.raw.js'),
  box2d: process.env.BOX2D_REFERENCE_FILE || path.join(ROOT, '.local-artifacts/native-reference/Box2DModuleGJMod.js'),
  trig: process.env.SAFETRIG_REFERENCE_FILE || path.join(ROOT, '.local-artifacts/native-reference/SafeTrig.js'),
};

type FootballReport = {
  schema: string;
  pass: boolean;
  status: string;
  originalOnlyExpectedValues: boolean;
  publicEngineParityClaimed: boolean;
  bitParityClaimed: boolean;
  totals: {
    scenarios: number;
    passed: number;
    failed: number;
    comparisons: number;
    maximumAbsoluteError: number;
    coverageFailures: number;
    localRepairOrReseeds: number;
  };
  scenarios: { name: string; pass: boolean; firstMismatch: unknown; coverage: Record<string, number> }[];
  negativeControl: { pass: boolean; detected: boolean; discreteControl: { detected: boolean } } | null;
  error?: { message: string };
};

describe('original-native Football differential', () => {
  it('matches every bounded Football scenario and detects the negative controls', () => {
    const result = spawnSync(
      process.execPath,
      [
        require.resolve('tsx/cli'),
        path.join(ROOT, 'validation/native/compare-native-football.cjs'),
        '--raw',
        nativePaths.raw,
        '--box2d',
        nativePaths.box2d,
        '--safe-trig',
        nativePaths.trig,
        '--negative-control',
      ],
      { cwd: ROOT, encoding: 'utf8', timeout: 240_000, maxBuffer: 16 * 1024 * 1024 },
    );
    expect(result.error).toBeUndefined();
    const output = result.stdout || result.stderr;
    expect(output, 'native runner must emit a JSON receipt').not.toBe('');
    const report = JSON.parse(output) as FootballReport;
    expect(report.schema).toBe('bonk-rl-env.native-football-differential');
    expect(report.originalOnlyExpectedValues).toBe(true);
    expect(report.publicEngineParityClaimed).toBe(false);
    expect(report.bitParityClaimed).toBe(false);

    expect(report.totals.scenarios).toBe(13);
    expect(report.totals.comparisons).toBeGreaterThan(0);
    expect(report.totals.localRepairOrReseeds).toBe(0);
    expect(report.negativeControl).toMatchObject({ pass: true, detected: true, discreteControl: { detected: true } });
    const failures = report.scenarios
      .filter((s) => !s.pass)
      .map((s) => ({ name: s.name, firstMismatch: s.firstMismatch }));
    expect(report.pass, JSON.stringify({ status: report.status, error: report.error, failures }, null, 2)).toBe(true);
    expect(report.status).toBe('PASS');
    expect(report.totals).toMatchObject({ passed: 13, failed: 0, coverageFailures: 0 });
    expect(report.totals.maximumAbsoluteError).toBeLessThanOrEqual(1e-9);
    const cov = (name: string) => report.scenarios.find((s) => s.name === name)?.coverage;
    expect(cov('football-kickoff-countdown')?.countdownTicks).toBeGreaterThanOrEqual(120);
    expect(cov('football-kick-impulse')?.kickTicks).toBeGreaterThan(0);
    expect(cov('football-kick-impulse')?.footKickSounds).toBeGreaterThan(0);
    expect(cov('football-goal-left')?.goalLeftTicks).toBeGreaterThan(0);
    expect(cov('football-goal-left')?.footGoalSounds).toBeGreaterThan(0);
    expect(cov('football-goal-right')?.goalRightTicks).toBeGreaterThan(0);
    expect(cov('football-goal-freeze-reset')?.resetTicks).toBeGreaterThan(0);
    expect(cov('football-clamp-to-pitch')?.clampTicks).toBeGreaterThan(0);
    expect(cov('football-footbounce-sound')?.footBounceSounds).toBeGreaterThan(0);
  }, 260_000);
});
