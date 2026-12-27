/* Wall-clock limits, run on their own after the suite (`npm run test:timing`): next to 38 other test files the hook
   waits for a CPU and the number measures the machine, not the hook. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isolate, root } from './helpers.js';

const HOOK = path.join(root, 'dist', 'hook.js');

let iso: ReturnType<typeof isolate>;
beforeEach(() => {
  iso = isolate();
  process.env.SIGIL_NO_SPAWN = '1';
});
afterEach(() => {
  iso.restore();
  delete process.env.SIGIL_NO_SPAWN;
});

function timeHook(input: string): number {
  const started = performance.now();
  const r = spawnSync(process.execPath, [HOOK, 'PostToolUse'], { input, encoding: 'utf8', env: process.env });
  const ms = performance.now() - started;
  expect(r.status).toBe(0);
  return ms;
}

describe('hook speed', () => {
  it('finishes under 150ms (median of 5 runs)', () => {
    timeHook('{}');
    const times: number[] = [];
    for (let i = 0; i < 5; i++) times.push(timeHook(JSON.stringify({ session_id: 'perf', tool_name: 'Bash', tool_input: { command: 'ls' }, tool_response: 'ok' })));
    times.sort((a, b) => a - b);
    expect(times[2]!).toBeLessThan(150);
  });
});
