// GET /me/bids: the live auctions this person has bid on, with their highest bid and whether it's still
// the top one (the website's "My activity" menu, 2026-12-16). Ended auctions and other people's bids
// stay out.

import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { app } from '../../app';
import { prisma } from '../../db';

let base = '';
const server = app.listen(0);
const EMAILS = ['mybids.seller@example.com', 'mybids.a@example.com', 'mybids.b@example.com'];
const NAMES = ['Seller', 'Aya', 'Basel'];
const people: { id: string; token: string }[] = [];
const SOON = 'mybids-soon';
const LATER = 'mybids-later';
const ENDED = 'mybids-ended';

const bid = async (who: { token: string }, listing: string, amountFils: number) => {
  const r = await fetch(`${base}/listings/${listing}/bids`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${who.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amountFils }),
  });
  assert.equal(r.status, 201, `bid ${amountFils} on ${listing}`);
};
const myBids = async (who: { token: string }) =>
  (await fetch(`${base}/me/bids`, { headers: { Authorization: `Bearer ${who.token}` } })).json() as Promise<
    { item: { id: string; priceFils: number }; myBidFils: number; leading: boolean }[]
  >;

before(async () => {
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  await prisma.listing.deleteMany({ where: { id: { in: [SOON, LATER, ENDED] } } });
  await prisma.user.deleteMany({ where: { email: { in: EMAILS } } });
  for (const email of EMAILS) {
    const r = await fetch(`${base}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: NAMES[people.length], email, password: 'longenough', acceptTerms: true, code: '123456' }),
    });
    const { token, user } = await r.json();
    people.push({ id: user.id, token });
  }
  const common = {
    category: 'hobbies', type: 'collectibles', imageUrls: ['https://images.example.com/coin.jpg'], condition: 'good' as const,
    locationId: 'irbid', description: 'An old Jordanian coin from 1949 in a clear case, well kept and easy to read.',
    sellerUserId: people[0].id, saleType: 'auction' as const, incrementFils: 1000, priceFils: 10_000,
  };
  await prisma.listing.createMany({
    data: [
      { ...common, id: LATER, titleAr: 'طابع', titleEn: 'Stamp', auctionEndsAt: new Date(Date.now() + 2 * 86_400_000) },
      { ...common, id: SOON, titleAr: 'عملة', titleEn: 'Coin', auctionEndsAt: new Date(Date.now() + 86_400_000) },
      { ...common, id: ENDED, titleAr: 'ساعة', titleEn: 'Clock', auctionEndsAt: new Date(Date.now() + 86_400_000) },
    ],
  });
});
after(async () => {
  server.close();
  await prisma.listing.deleteMany({ where: { id: { in: [SOON, LATER, ENDED] } } });
  await prisma.user.deleteMany({ where: { email: { in: EMAILS } } });
  await prisma.$disconnect();
});

test('my live auctions, soonest first, with my top bid and whether it still leads; ended ones and others’ stay out', async () => {
  const [, a, b] = people;
  await bid(a, LATER, 11_000);
  await bid(a, LATER, 13_000); // my top bid counts, not my first
  await bid(a, SOON, 11_000);
  await bid(b, SOON, 15_000); // Basel outbids Aya here
  await bid(a, ENDED, 11_000);
  await prisma.listing.update({ where: { id: ENDED }, data: { auctionEndsAt: new Date(Date.now() - 1000) } });

  assert.deepEqual(
    (await myBids(a)).map(row => [row.item.id, row.myBidFils, row.leading]),
    [
      [SOON, 11_000, false],
      [LATER, 13_000, true],
    ],
  );
  assert.deepEqual((await myBids(b)).map(row => [row.item.id, row.myBidFils, row.leading]), [[SOON, 15_000, true]]);
  // The seller bid on nothing.
  assert.deepEqual(await myBids(people[0]), []);
});

test('no session: 401', async () => {
  assert.equal((await fetch(`${base}/me/bids`)).status, 401);
});
