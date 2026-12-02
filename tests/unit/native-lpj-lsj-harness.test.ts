import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();
const runner = path.join(ROOT, 'validation/native/compare-native-lpj-lsj.cjs');
const source = readFileSync(runner, 'utf8');

describe('native LPJ/LSJ differential harness', () => {
  it('pins the map-joint scope and complete eight-scenario matrix', () => {
    expect(source).toContain('1e-9');
    for (const scenario of [
      'lpj-ground-path',
      'lpj-body-path',
      'lpj-motor-reversal',
      'lpj-break',
      'lsj-ground-spring',
      'lsj-body-spring',
      'lsj-break',
      'lpj-lsj-combined',
    ]) {
      expect(source).toContain(scenario);
    }
  });

  it('fails explicitly when pinned reference artifacts are missing', () => {
    const missing = (name: string) => path.join(ROOT, 'validation/native', `__missing-${name}__`);
    const result = spawnSync(
      process.execPath,
      [
        require.resolve('tsx/cli'),
        runner,
        '--raw',
        missing('raw.js'),
        '--box2d',
        missing('box2d.js'),
        '--safe-trig',
        missing('safe-trig.js'),
      ],
      { cwd: ROOT, encoding: 'utf8', timeout: 30000 },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('BLOCKED: native comparison dependencies are not files');
  });
});
