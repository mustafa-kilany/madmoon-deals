// How a listing leaves (selling/listingEnd.ts): sold = deleted when the driver confirms the delivery, with the
// order and the money records kept; quiet for two months = a warning, then taken down a week later.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { prisma } from '../../db';
import { flushJobs } from '../../lib/jobs';
import { privateFilePath, privateStorage, storage, uploadDir } from '../../lib/storage';
import { cleanUp, newListing, newPerson, paidOrder, startApi, type Person } from '../../lib/testkit';
import { runRetention } from '../privacy/retention';
import { QUIET_DAYS, takeDownIfQuiet, warnQuietListings } from './listingEnd';

const api = startApi();
const EMAILS = ['end.seller@example.com', 'end.buyer@example.com', 'end.rider@madmoondeals.com'];
const QUIET = ['end-quiet', 'end-looked-at', 'end-opened', 'end-chat', 'end-offer', 'end-order', 'end-hidden', 'end-newer', 'end-auction', 'end-auction-live'];
const LISTINGS = ['end-sold', 'end-back', 'end-reported', ...QUIET];
const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);
let seller: Person, buyer: Person, rider: Person;

before(async () => {
  await api.ready;
  await cleanUp(LISTINGS, EMAILS);
  seller = await newPerson(api, EMAILS[0]);
  buyer = await newPerson(api, EMAILS[1]);
  rider = await newPerson(api, EMAILS[2], { role: 'courier' });
});
after(async () => {
  api.close();
  await cleanUp(LISTINGS, EMAILS);
  await prisma.$disconnect();
});

const row = (id: string) => prisma.listing.findUniqueOrThrow({ where: { id } });
const publicFile = (name: string) => existsSync(path.join(uploadDir, name));

/** On sale with a real photo, its small copy, and a proof with its blurred copy and private original. */
async function listed(id: string) {
  const url = await storage.put(`listings/${id}.jpg`, Buffer.from('photo'));
  const thumbUrl = await storage.put(`listings/${id}_400.jpg`, Buffer.from('small'));
  await prisma.upload.create({ data: { userId: seller.id, kind: 'listing', url, thumbUrl, bytes: 5, usedAt: new Date() } });
  const proof = await prisma.testCertificate.create({
    data: {
      userId: seller.id, status: 'passed', category: 'mobiles', type: 'phones', brand: 'Apple', ocrProvider: 'fake', ocrText: 'IMEI', specs: [],
      photoUrl: await privateStorage.put(`certificates/${id}.jpg`, Buffer.from('IMEI')),
      blurredUrl: await storage.put(`certificates/${id}_blurred.jpg`, Buffer.from('blurred')),
    },
  });
  await newListing(seller.id, id, { imageUrls: [url], testCertificateId: proof.id });
  return { proof, files: [`listings/${id}.jpg`, `listings/${id}_400.jpg`, `certificates/${id}_blurred.jpg`] };
}

async function deliver(id: string) {
  const order = await paidOrder(api, buyer, id);
  assert.equal((await api.call('GET', `/listings/${id}`)).body.status, 'reserved', 'paid for: still there, it may come back on sale');
  await prisma.order.update({ where: { id: order.id }, data: { courierId: rider.id, courierStatus: 'picked_up' } });
  assert.equal((await api.call('POST', '/courier/confirm-delivery', rider, { orderId: order.id, pin: order.pin })).status, 200);
  return order.id;
}

test('sold: the page, the photos and the words go at once; the order and the money stay', async () => {
  const { proof, files } = await listed('end-sold');
  const orderId = await deliver('end-sold');

  // Gone from every place that shows listings, before any background job ran.
  assert.equal((await api.call('GET', '/listings/end-sold')).status, 404);
  assert.equal((await api.call('POST', '/listings/end-sold/views')).status, 404);
  assert.equal((await api.call('GET', '/listings/end-sold/bids')).status, 404);
  assert.deepEqual((await api.call('GET', '/listings?ids=end-sold')).body.items, []);
  assert.deepEqual((await api.call('GET', '/me/listings', seller)).body, []);

  await flushJobs();
  for (const file of files) assert.ok(!publicFile(file), file);
  assert.equal(await prisma.upload.count({ where: { userId: seller.id } }), 0);
  const kept = await row('end-sold');
  assert.deepEqual([kept.status, kept.imageUrls, kept.description, kept.searchText, kept.pickupPhone, kept.pickupAddress, kept.pickupNotes], ['sold', [], '', '', null, null, null]);

  // The proof's public copy went; the private original stays its 180 days (a stolen phone can come up later).
  assert.equal((await prisma.testCertificate.findUniqueOrThrow({ where: { id: proof.id } })).blurredUrl, null);
  assert.ok(existsSync(privateFilePath(proof.photoUrl)!));
  await privateStorage.remove(proof.photoUrl);

  // Both sides still see what it was and what was paid.
  const order = (await api.call('GET', `/orders/${orderId}`, buyer)).body;
  assert.deepEqual([order.status, order.itemTitle.en, order.itemPriceFils, order.itemImageUrl], ['completed', 'end-sold', 90_000, '']);
  assert.equal((await api.call('GET', '/me/sales', seller)).body[0].itemTitle.en, 'end-sold');
  assert.equal(await prisma.payment.count({ where: { orderId, status: 'succeeded' } }), 1);
  assert.equal(await prisma.payout.count({ where: { orderId } }), 1);
});

test('paid, then cancelled before pickup: back on sale with everything', async () => {
  const { proof, files } = await listed('end-back');
  const order = await paidOrder(api, buyer, 'end-back');
  assert.equal((await api.call('POST', `/orders/${order.id}/cancel`, buyer, { reason: 'changed_mind' })).status, 200);
  await flushJobs();
  await runRetention();
  const back = (await api.call('GET', '/listings/end-back')).body;
  assert.equal(back.status, 'active');
  assert.equal(back.imageUrls.length, 1);
  assert.ok(back.description);
  for (const file of files) {
    assert.ok(publicFile(file), file);
    await storage.remove(`/files/${file}`);
  }
  await privateStorage.remove(proof.photoUrl);
});

test('sold with an open report: hidden at once, deleted by the nightly run once staff answered', async () => {
  const { proof, files } = await listed('end-reported');
  const report = await prisma.report.create({ data: { reporterId: buyer.id, targetType: 'listing', targetId: 'end-reported', reason: 'scam' } });
  await deliver('end-reported');
  await flushJobs();
  await runRetention();
  assert.equal((await api.call('GET', '/listings/end-reported')).status, 404);
  for (const file of files) assert.ok(publicFile(file), `staff still need ${file}`);

  await prisma.report.update({ where: { id: report.id }, data: { resolvedAt: new Date(), resolution: 'kept' } });
  await runRetention();
  for (const file of files) assert.ok(!publicFile(file), file);
  assert.equal((await row('end-reported')).description, '');
  await privateStorage.remove(proof.photoUrl);
});

test('quiet for two months: one warning, down a week later; any sign of life keeps it up', async () => {
  const old = daysAgo(QUIET_DAYS.warn + 1);
  const auction = { saleType: 'auction' as const, incrementFils: 1000 };
  for (const id of QUIET)
    await newListing(seller.id, id, {
      createdAt: daysAgo(200),
      ...(id === 'end-hidden' && { reportHidden: true }),
      ...(id === 'end-auction' && { ...auction, auctionEndsAt: old, auctionClosedAt: old }),
      ...(id === 'end-auction-live' && { ...auction, auctionEndsAt: daysAgo(-1) }),
    });
  await prisma.chat.create({ data: { listingId: 'end-chat', buyerId: buyer.id } });
  const quietChat = await prisma.chat.create({ data: { listingId: 'end-offer', buyerId: buyer.id, updatedAt: old } });
  await prisma.offer.create({ data: { listingId: 'end-offer', buyerId: buyer.id, chatId: quietChat.id, amountFils: 80_000 } });
  assert.equal((await api.call('POST', '/orders', buyer, { listingId: 'end-order', delivery: { name: 'Sara', phone: '0771234567', cityId: 'irbid', address: 'University St, building 7' } })).status, 201);
  const age = (id: string, at: Date) => prisma.$executeRaw`UPDATE "Listing" SET "updatedAt" = ${at} WHERE "id" = ${id}`;
  for (const id of QUIET) await age(id, id === 'end-newer' ? daysAgo(QUIET_DAYS.warn - 1) : old);

  // A buyer looking isn't a sign of life; the seller opening it is.
  assert.equal((await api.call('POST', '/listings/end-looked-at/views', buyer)).status, 204);
  assert.equal((await row('end-looked-at')).views, 1);
  assert.equal((await api.call('POST', '/listings/end-opened/views', seller)).status, 204);

  const told = async () =>
    (await prisma.notification.findMany({ where: { userId: seller.id, type: 'listing' }, orderBy: { refId: 'asc' } })).map(n => n.refId);
  const mine = { args: { path: ['listingId'], string_starts_with: 'end-' }, name: 'takeDownQuietListing' };
  await warnQuietListings();
  // The jobs are saved a moment after the call.
  for (let i = 0; i < 100 && (await prisma.job.count({ where: mine })) < 3; i++) await new Promise(done => setTimeout(done, 20));
  const jobs = await prisma.job.findMany({ where: mine });
  assert.deepEqual(jobs.map(job => (job.args as { listingId: string }).listingId).sort(), ['end-auction', 'end-looked-at', 'end-quiet']);
  assert.equal(await warnQuietListings(), 0, 'the next day: nobody is told twice');
  for (const job of jobs) assert.ok(Math.abs(job.runAt.getTime() - Date.now() - 7 * DAY) < 60_000, 'a week from now');

  await flushJobs(); // runs them all now: too early to take anything down
  assert.deepEqual(await told(), ['end-auction', 'end-looked-at', 'end-quiet']);
  for (const id of QUIET) assert.equal((await row(id)).status, 'active', id);
  const words = await prisma.notification.findFirstOrThrow({ where: { userId: seller.id, refId: 'end-quiet' } });
  assert.match(words.bodyEn, /Tap here to keep it up/);
  assert.match(words.bodyAr, /اضغط هنا/);

  // One seller taps the warning. A week later only the ones nobody touched are down.
  assert.equal((await api.call('POST', '/listings/end-looked-at/views', seller)).status, 204);
  const inAWeek = Date.now() + 7 * DAY;
  const down: string[] = [];
  for (const id of QUIET) if (await takeDownIfQuiet(id, inAWeek)) down.push(id);
  assert.deepEqual(down, ['end-quiet', 'end-auction']);
  assert.equal((await api.call('GET', '/listings/end-quiet')).status, 404);
  assert.equal((await api.call('GET', '/listings/end-looked-at')).body.status, 'active');
  await flushJobs();
  const gone = await prisma.notification.findFirstOrThrow({ where: { userId: seller.id, type: 'sale', refId: 'end-quiet' } });
  assert.match(gone.bodyEn, /quiet for 2 months/);
});
