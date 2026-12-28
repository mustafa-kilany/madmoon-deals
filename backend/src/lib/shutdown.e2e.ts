// B12.2: on a deploy the host sends SIGTERM: a request in progress finishes, then the server
// exits cleanly. Windows has no SIGTERM to send to a process, so this runs on Linux (CI).
// The same through the image's npx (BACKEND_REVIEW M4) is the docker job in .github/workflows/ci.yml.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Agent, request } from 'node:http';
import { test } from 'node:test';

test('SIGTERM finishes the request in progress, then exits with 0', { skip: process.platform === 'win32' ? 'SIGTERM needs Linux (CI runs it)' : false }, async () => {
  // Not 4190: it is on fetch's list of blocked ports (ManageSieve), and fetch refused it ("bad port", CI 2026-11-12).
  const port = 4191;
  const server = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { env: { ...process.env, PORT: String(port), LOG_LEVEL: 'info' }, stdio: ['ignore', 'pipe', 'pipe'] });
  // Its own words, for the failure message: the first CI run only said it never answered.
  let output = '';
  server.stdout.on('data', chunk => (output += chunk));
  server.stderr.on('data', chunk => (output += chunk));
  const exited = new Promise<number | null>(resolve => server.once('exit', resolve));
  const base = `http://127.0.0.1:${port}/v1`;
  // Like a phone, it keeps its connection afterwards: the server must not wait the 2 minutes for it.
  const phone = new Agent({ keepAlive: true });
  // The start of its output (where "Madmoon Deals backend on" belongs), stack traces cut short.
  const told = () => output.split('\n').map(line => line.replace(/"stack":"[^"]*"/, '"stack":"…"').slice(0, 300)).slice(0, 20).join('\n');
  try {
    let up = false;
    let lastHealth = 'never asked';
    for (let i = 0; i < 120 && !up && server.exitCode === null; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      lastHealth = await fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) }).then(
        async r => `${r.status} ${(await r.text()).slice(0, 200)}`,
        (error: Error) => `${error.name}: ${(error.cause as Error | undefined)?.message ?? error.message}`,
      );
      up = lastHealth.startsWith('200');
    }
    assert.ok(up, `the server didn't answer within 30 s (exit code ${server.exitCode}); the last health check got: ${lastHealth}. Its output:\n${told()}`);
    // A log-in whose second half is sent after the signal: certainly in progress, and its answer still needs
    // the database. (A whole request sent just before the signal sometimes lost the race: CI, 2026-12-26.)
    const body = JSON.stringify({ email: 'nobody@example.com', password: 'not-a-password' });
    const login = request(`${base}/auth/login`, { method: 'POST', agent: phone, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), Expect: '100-continue' } });
    const answered = new Promise<number | undefined>((resolve, reject) => login.once('response', r => (r.resume(), resolve(r.statusCode))).once('error', reject));
    const received = new Promise<void>(resolve => login.once('continue', resolve)); // the server has it
    login.flushHeaders();
    await Promise.race([received, answered]);
    login.write(body.slice(0, 10));
    server.kill('SIGTERM');
    while (!output.includes('Shutting down') && server.exitCode === null) await new Promise(resolve => setTimeout(resolve, 20));
    login.end(body.slice(10));
    assert.equal(await answered, 401, 'the request in progress got its answer');
    assert.equal(await exited, 0, `exit code. Its output:\n${told()}`);
    assert.equal(await fetch(`${base}/health`).then(() => 'up', () => 'down'), 'down');
  } finally {
    phone.destroy();
    // A failed check must not leave it running: the test runner then waits for it for ever (CI, 2026-11-12).
    if (server.exitCode === null) server.kill('SIGKILL');
  }
});
