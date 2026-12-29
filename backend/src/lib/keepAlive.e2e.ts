// A phone's quiet connection stays open for 2 minutes. Android checks a line only after 10 quiet seconds and
// Node hung up after 5: a photo sent in between went down a dead line, and the seller read "No connection"
// (the emulator, 2026-12-28). server.ts sets it, so this starts the real server.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';

test('a quiet connection is kept for 2 minutes', async () => {
  const port = 4192;
  const server = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    let kept: string | null | undefined;
    for (let i = 0; i < 120 && kept === undefined && server.exitCode === null; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      kept = await fetch(`http://127.0.0.1:${port}/v1/health`).then(r => r.headers.get('keep-alive'), () => undefined);
    }
    assert.equal(kept, 'timeout=120');
  } finally {
    server.kill('SIGKILL');
  }
});
