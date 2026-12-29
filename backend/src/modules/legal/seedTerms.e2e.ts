// The demo accounts scripts/seed.ts adds (the app's demo logins and the
// website's browser tests use them) have accepted the current terms, so the
// new-terms prompt (B15.8) doesn't stop them. Runs the real seed on the test
// database, then empties it again for the files after this one.

import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { LEGAL_VERSION } from '@/legal';
import { app } from '../../app';
import { prisma } from '../../db';
import { env } from '../../env';

const name = new URL(env.DATABASE_URL).pathname.slice(1);
if (!name.endsWith('_test')) throw new Error(`Refusing to seed "${name}": only *_test databases.`);

let base = '';
const server = app.listen(0);
const run = (script: string) => execSync(`npx tsx ${script}`, { stdio: 'pipe', env: process.env });

before(async () => {
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  run('scripts/seed.ts');
});

after(async () => {
  server.close();
  await prisma.$disconnect();
  run('scripts/empty-db.ts');
});

test('every seeded customer, seller and courier has accepted the current terms', async () => {
  const demo = await prisma.user.findMany({
    where: {
      OR: [
        { email: { in: ['ahmad@madmoondeals.com', 'courier@madmoondeals.com'] } },
        { email: { endsWith: '@demo.madmoondeals.com' } },
      ],
    },
    select: { email: true, role: true, termsVersion: true, termsAcceptedAt: true },
  });
  assert.ok(demo.some(user => user.role === 'courier'), 'the courier is seeded');
  assert.ok(demo.filter(user => user.email?.endsWith('@demo.madmoondeals.com')).length > 3, 'the sellers are seeded');
  for (const user of demo) {
    assert.equal(user.termsVersion, LEGAL_VERSION, user.email ?? '');
    assert.ok(user.termsAcceptedAt, user.email ?? '');
  }
});

test("the demo buyer's log-in answers with the current terms version", async () => {
  const r = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ahmad@madmoondeals.com', password: 'madmoon1234' }),
  });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).user.termsVersion, LEGAL_VERSION);
});
