// The demo seed's auctions carry real bids (scripts/seed-listings.ts): as many rows as the
// bid count, from other customers than the seller, rising by the increment up to the
// current price, spread from the listing's creation (hours or days ago) to now. So a
// page never shows "6 bids" over "No bids placed yet", nor 18 bids all "just now". A
// re-seed leaves an auction that has an order as it is.

import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { seedListings } from '../../../scripts/seed-listings';
import { app } from '../../app';
import { prisma } from '../../db';

let base = '';
const server = app.listen(0);

type ApiBid = { bidderId: string; amountFils: number; createdAt: string; itemId: string };

before(async () => {
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  await seedListings();
  // Seeding again places the bids again rather than adding to them.
  await seedListings();
});
after(async () => {
  server.close();
  await prisma.$disconnect();
});

test('every seeded auction has its bid count as bids, as real bidding leaves them', async () => {
  const auctions = await prisma.listing.findMany({ where: { saleType: 'auction', storeId: null } });
  assert.ok(auctions.length >= 8, 'one demo auction per category');
  const now = Date.now();
  for (const listing of auctions) {
    assert.ok(listing.bidCount > 0, `${listing.id} has a bid count`);
    const r = await fetch(`${base}/listings/${listing.id}/bids`);
    assert.equal(r.status, 200);
    const bids = (await r.json()) as ApiBid[];
    assert.equal(bids.length, listing.bidCount, `${listing.id}: as many bids as it says`);

    // Oldest first: each one increment (or more) above the one before.
    const oldest = [...bids].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    for (let i = 1; i < oldest.length; i++)
      assert.ok(
        oldest[i].amountFils >= oldest[i - 1].amountFils + listing.incrementFils!,
        `${listing.id}: bid ${i} rises by the increment`,
      );
    assert.equal(Math.max(...bids.map(b => b.amountFils)), listing.priceFils, `${listing.id}: price = highest bid`);
    assert.ok(oldest[0].amountFils - listing.incrementFils! > 0, `${listing.id}: a starting price above 0`);
    assert.equal(new Set(oldest.map(b => b.createdAt)).size, oldest.length, `${listing.id}: each bid at its own time`);
    for (const bid of oldest) {
      const at = Date.parse(bid.createdAt);
      assert.ok(at > listing.createdAt.getTime() && at < now, `${listing.id}: bid after listing, before now`);
    }

    const bidders = await prisma.user.findMany({ where: { id: { in: bids.map(b => b.bidderId) } } });
    assert.equal(new Set(bids.map(b => b.bidderId)).size, bidders.length);
    for (const bidder of bidders) {
      assert.notEqual(bidder.id, listing.sellerUserId, `${listing.id}: never the seller`);
      assert.equal(bidder.role, null, `${listing.id}: no courier or admin bids`);
    }
    assert.equal(listing.auctionWinnerId, null, `${listing.id}: still running, no winner yet`);

    // Listed as if for 1, 3 or 7 days, and bid on across that time, not all at once.
    const listedFor = listing.auctionEndsAt!.getTime() - listing.createdAt.getTime();
    assert.ok([1, 3, 7].some(days => Math.abs(listedFor - days * 86_400_000) < 1000), `${listing.id}: a 1, 3 or 7 day auction`);
    assert.ok(now - listing.createdAt.getTime() > 2 * 3_600_000, `${listing.id}: listed hours ago`);
    const times = oldest.map(b => Date.parse(b.createdAt));
    assert.ok(times.at(-1)! - times[0] > 3_600_000, `${listing.id}: bids spread over hours`);
    assert.ok(now - times[0] > 3_600_000, `${listing.id}: the first bid is not "just now"`);
  }
});

test('only the auctions moved back in time: fixed-price listings are still listed now', async () => {
  const fixed = await prisma.listing.findMany({ where: { saleType: 'fixed', storeId: null } });
  for (const listing of fixed) assert.ok(Date.now() - listing.createdAt.getTime() < 3_600_000, listing.id);
});

test('re-seeding leaves an auction that was won and ordered as it is', async () => {
  const id = 'auction-kids';
  const { bidderId: buyer } = await prisma.bid.findFirstOrThrow({ where: { listingId: id } });
  await prisma.$transaction([
    prisma.bid.deleteMany({ where: { listingId: id } }),
    prisma.bid.create({ data: { listingId: id, bidderId: buyer, amountFils: 31_000 } }),
  ]);
  const won = await prisma.listing.update({
    where: { id },
    data: { priceFils: 31_000, bidCount: 1, auctionWinnerId: buyer, auctionClosedAt: new Date(), status: 'reserved' },
  });
  await prisma.order.create({
    data: {
      id: 'SA-SEED01', listingId: id, buyerId: buyer, sellerUserId: won.sellerUserId, itemPriceFils: 31_000,
      buyerProtectionFils: 1000, deliveryFils: 2000, totalFils: 34_000, deliveryName: 'Sara',
      deliveryPhone: '0791234567', deliveryCityId: 'amman', deliveryAddress: 'Building 1',
    },
  });
  await seedListings();
  const after = await prisma.listing.findUniqueOrThrow({ where: { id } });
  assert.equal(after.auctionWinnerId, buyer);
  assert.equal(after.status, 'reserved');
  assert.equal(after.priceFils, 31_000);
  assert.equal(after.bidCount, 1);
  const bids = await prisma.bid.findMany({ where: { listingId: id } });
  assert.deepEqual(bids.map(b => [b.bidderId, b.amountFils]), [[buyer, 31_000]]);
  // The others were placed again as usual.
  assert.equal(await prisma.bid.count({ where: { listingId: 'auction-mobiles' } }), 18);
});
