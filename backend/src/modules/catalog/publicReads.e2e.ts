// W1.8 (web-app/PLAN.md): every page the website's server renders asks the API from ONE address.
// Public reads must not be limited per address, or a busy day takes the website down. This test
// keeps it that way: if a limit is ever put on public reads, it fails. (Limits: app.ts, lib/rateLimit.ts.)
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.RATE_LIMIT_MULTIPLIER = '1'; // the real limits, not the test runner's 50×, before the app reads its settings

const { prisma } = await import('../../db');
const { cleanUp, newListing, newPerson, startApi } = await import('../../lib/testkit');

const api = startApi();
const EMAILS = ['publicreads.seller@example.com'];
const LISTINGS = ['publicreads-one'];

before(async () => {
  await api.ready;
  await cleanUp(LISTINGS, EMAILS);
  const seller = await newPerson(api, EMAILS[0]!);
  await newListing(seller.id, LISTINGS[0]!);
});
after(async () => {
  await cleanUp(LISTINGS, EMAILS);
  api.close();
  await prisma.$disconnect();
});

test('300 quick public reads from one address all answer 200', async () => {
  const paths = ['/listings', `/listings/${LISTINGS[0]}`, '/categories', '/cities'];
  const statuses: number[] = [];
  for (let round = 0; round < 12; round++) {
    // 25 at a time, as a server rendering several pages at once would.
    const batch = Array.from({ length: 25 }, (_, n) => paths[(round * 25 + n) % paths.length]!);
    for (const r of await Promise.all(batch.map(path => api.raw(path))))
      statuses.push(r.status), await r.arrayBuffer();
  }
  assert.equal(statuses.length, 300);
  const refused = statuses.filter(s => s !== 200);
  assert.deepEqual(refused, [], `${refused.length} of 300 public reads refused (${[...new Set(refused)].join(', ')})`);
});
