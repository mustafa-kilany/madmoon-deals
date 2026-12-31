// The behaviour checker on a real database: what is counted (and what isn't), the nightly learning, when
// its points start, what an admin's decision changes, and the dashboard's view of it.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { prisma } from '../../db';
import type { Prisma } from '../../generated/prisma/client';
import { flushJobs } from '../../lib/jobs';
import { startApi } from '../../lib/testkit';
import { hashPassword } from '../auth/password';
import { adminToken } from '../admin/testing';
import { readBehaviour, type Behaviour } from './behaviour';
import { checkAccount } from './checker';
import { learnBehaviour, MIN_ACCOUNTS, SILENT_DAYS } from './learner';
import { checkRecentAccounts } from './triggers';

const api = startApi();
const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);
const P = 'bhv-'; // every id here
const phone = { category: 'mobiles', type: 'phones', brand: 'Apple', model: 'BHV 13' };
let n = 0;

const user = async (id: string, more: Partial<Prisma.UserCreateManyInput> = {}) => {
  await prisma.user.create({ data: { id: P + id, name: id, email: `${P}${id}@example.com`, createdAt: ago(24 * 100), ...more } });
  return P + id;
};
const listing = async (sellerUserId: string, more: Partial<Prisma.ListingUncheckedCreateInput> = {}) => {
  const id = `${P}l${++n}`;
  await prisma.listing.create({
    data: { id, ...phone, titleAr: 'x', titleEn: 'x', priceFils: 400_000, imageUrls: [], condition: 'good', description: 'x', locationId: 'salt', sellerUserId, createdAt: ago(5), ...more },
  });
  return id;
};
const order = async (sellerUserId: string, buyerId: string, more: Partial<Prisma.OrderUncheckedCreateInput> = {}, listingId?: string) => {
  const id = `${P}o${++n}`;
  await prisma.order.create({
    data: {
      id, listingId: listingId ?? (await listing(sellerUserId, { createdAt: ago(24 * 60), status: 'sold', saleType: 'auction' })), sellerUserId, buyerId, itemPriceFils: 1000, buyerProtectionFils: 1000,
      deliveryFils: 2000, totalFils: 4000, status: 'completed', deliveryName: 'x', deliveryPhone: '', deliveryCityId: 'salt', deliveryAddress: '', paidAt: ago(30), createdAt: ago(40), ...more,
    },
  });
  return id;
};
const proof = async (userId: string, more: Partial<Prisma.TestCertificateUncheckedCreateInput> = {}) => {
  const id = `${P}c${++n}`;
  await prisma.testCertificate.create({
    data: { id, userId, status: 'passed', ...phone, photoUrl: '', ocrProvider: 'fake', ocrText: '', imageHash: `${P}${n}`, createdAt: ago(10), ...more },
  });
  return id;
};
const seen = async (id: string) => (await readBehaviour([id]))[0]!;
/** Only these counts are different from nothing. */
const only = async (id: string, counts: Partial<Behaviour>) => {
  const { userId, ageDays, sells, buys, ...rest } = await seen(id);
  assert.deepEqual(Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== 0)), counts);
};
const openFlag = (userId: string) => prisma.riskFlag.findFirst({ where: { userId, status: 'open' } });

let other = '';
before(async () => {
  await api.ready;
  other = await user('other');
});
after(async () => {
  api.server.close();
  const mine = { startsWith: P };
  await prisma.payment.deleteMany({ where: { orderId: mine } });
  await prisma.order.deleteMany({ where: { id: mine } });
  await prisma.listing.deleteMany({ where: { id: mine } });
  await prisma.report.deleteMany({ where: { reporterId: mine } });
  await prisma.user.deleteMany({ where: { id: mine } });
  await prisma.behaviourModel.deleteMany();
  await prisma.$disconnect();
});

test('prices: a device against the usual price of its model, from five sellers; never a car', async () => {
  const car = { category: 'vehicles', type: 'cars', brand: 'Kia', model: 'Cerato' };
  for (let i = 0; i < 4; i++) await listing(await user(`usual${i}`), { priceFils: 390_000 + i * 5000 });
  const bait = await user('bait');
  await listing(bait, { priceFils: 120_000 });
  for (let i = 0; i < 4; i++) await listing(P + `usual${i}`, { ...car, priceFils: 9_000_000 });
  const cars = await user('cars');
  await listing(cars, { ...car, priceFils: 2_000_000 });
  await listing(cars, { model: 'BHV 6', priceFils: 20_000 }); // nobody else sells one: no usual price
  const few = await user('few'); // four sellers of a model are too few to say what's usual
  for (const [i, who] of [P + 'usual0', P + 'usual1', P + 'usual2', few].entries()) await listing(who, { model: 'BHV 12', priceFils: i === 3 ? 50_000 : 300_000 });
  assert.equal((await seen(few)).priceBelow, 0);
  // Five sellers now, bait among them: 390, 395, 400, 405 and 120 → 395 in the middle.
  assert.equal(Math.round((await seen(bait)).priceBelow * 100), 70);
  assert.equal((await seen(P + 'usual0')).priceBelow, 1 - 390 / 395);
  assert.equal((await seen(cars)).priceBelow, 0);
  // A console needs no proof when it's listed, so a price too good to be true matters all the more.
  const console5 = { category: 'electronics', type: 'gaming', brand: 'Sony', model: 'BHV 5' };
  for (let i = 0; i < 4; i++) await listing(P + `usual${i}`, { ...console5, priceFils: 380_000 });
  const consoles = await user('consoles');
  await listing(consoles, { ...console5, priceFils: 95_000 });
  assert.equal((await seen(consoles)).priceBelow, 0.75);
});

test('listings in one day; sellers written to in one day, each once', async () => {
  const seller = await user('lister');
  const noon = new Date(new Date(ago(48)).setUTCHours(12, 0, 0, 0));
  for (let i = 0; i < 4; i++) await listing(seller, { model: null, createdAt: new Date(noon.getTime() + i * 60_000) });
  await listing(seller, { model: null, createdAt: ago(24 * 10) });
  await listing(seller, { model: null, createdAt: ago(24 * 40) });
  await only(seller, { listingsDay: 4 });

  const writer = await user('writer');
  const theirs = await prisma.listing.findMany({ where: { sellerUserId: seller }, take: 2 });
  for (const l of [...theirs, { id: await listing(other, { model: null }) }])
    await prisma.chat.create({ data: { listingId: l.id, buyerId: writer, createdAt: noon } });
  await only(writer, { newPeopleDay: 2 });
  assert.deepEqual([(await seen(writer)).buys, (await seen(writer)).sells, (await seen(seller)).buys, (await seen(seller)).sells], [true, false, false, true]);
});

test('promises not kept: an accepted offer and a won auction, once two days have passed, while it could still be paid', async () => {
  const buyer = await user('dropper');
  const offer = async (hours: number, more = {}) => {
    const listingId = await listing(other, { model: null, ...more });
    const chat = await prisma.chat.create({ data: { listingId, buyerId: buyer, createdAt: ago(24 * 40) } });
    const { id } = await prisma.offer.create({ data: { listingId, buyerId: buyer, chatId: chat.id, amountFils: 1000, status: 'accepted' } });
    await prisma.$executeRaw`UPDATE "Offer" SET "updatedAt" = ${ago(hours)} WHERE "id" = ${id}`;
    return { id, listingId };
  };
  await offer(60);
  await offer(20); // there is still time
  await offer(60, { status: 'sold' }); // someone else paid first
  const paid = await offer(60);
  await order(other, buyer, { offerId: paid.id, status: 'escrow_held' }, paid.listingId);
  const won = (hours: number, more = {}) => listing(other, { saleType: 'auction', auctionWinnerId: buyer, auctionClosedAt: ago(hours), ...more });
  await won(60);
  await won(20);
  await won(60, { reportHidden: true }); // couldn't be paid
  await order(other, buyer, { status: 'escrow_held' }, await won(60));
  await only(buyer, { offersDropped: 1, unpaidWins: 1 });
});

test('sales the seller spoiled, not the ones a buyer or a driver did', async () => {
  const seller = await user('spoiler');
  const buyer = await user('patient');
  await order(seller, buyer);
  await order(seller, buyer, { status: 'refunded', failedStage: 'pickup', failedReason: 'seller_refused' });
  await order(seller, buyer, { status: 'refunded', itemIssueReason: 'not_as_described' });
  await order(seller, buyer, { status: 'cancelled', cancelReason: 'seller_unresponsive' });
  await order(seller, buyer, { status: 'cancelled', cancelReason: 'changed_mind' });
  await order(seller, buyer, { status: 'refunded', failedStage: 'dropoff', failedReason: 'buyer_unavailable' });
  await order(seller, buyer, { status: 'refunded', itemIssueReason: 'damaged_in_delivery' });
  await order(seller, buyer, { status: 'awaiting_payment', paidAt: null });
  await only(seller, { deals: 1, salesPaid: 7, salesFailed: 3 });
  await only(buyer, { deals: 1 });
});

test('proofs: another device or photo, not a blurry one; an IMEI another account showed first, unless it was sold here', async () => {
  const seller = await user('forger');
  await proof(seller, { status: 'failed', problems: ['device_mismatch'], imageHash: 'bhv-same' });
  await proof(seller, { status: 'failed', problems: ['device_mismatch'], imageHash: 'bhv-same' }); // the same photo again
  await proof(seller, { status: 'failed', problems: ['already_used', 'no_specs'] });
  await proof(seller, { status: 'failed', problems: ['unreadable'] });
  await only(seller, { proofsRefused: 2 });

  const owner = await user('owner');
  const thief = await user('thief');
  const next = await user('nextowner');
  await proof(owner, { serialHashes: ['bhv-imei-1'], createdAt: ago(50) });
  await proof(thief, { serialHashes: ['bhv-imei-1', 'bhv-imei-1b'], createdAt: ago(20) });
  await listing(owner, { model: null, status: 'sold', testCertificateId: await proof(owner, { serialHashes: ['bhv-imei-2'], createdAt: ago(50) }) });
  await proof(next, { serialHashes: ['bhv-imei-2'], createdAt: ago(20) }); // bought here, now selling it on
  await only(thief, { sharedSerials: 1 });
  await only(next, {});
  assert.equal((await seen(owner)).sharedSerials, 0); // they had it first
});

test('phones, reports, blocks and cards: people counted once, not the reports an admin closed as nothing wrong', async () => {
  const who = await user('noisy');
  const [a, b, c] = [await user('a'), await user('b'), await user('c')];
  for (const [i, userId] of [who, who, a, b, b].entries())
    await prisma.session.create({ data: { userId, tokenHash: `${P}s${i}`, deviceId: i === 1 ? 'bhv-phone-2' : 'bhv-phone', expiresAt: ago(-24) } });
  const item = await listing(who, { model: null });
  const report = (reporterId: string, targetType: string, targetId: string, more = {}) => prisma.report.create({ data: { reporterId, targetType, targetId, reason: 'scam', ...more } });
  await report(a, 'user', who);
  await report(a, 'listing', item);
  await report(b, 'listing', item);
  await report(c, 'user', who, { resolvedAt: new Date(), resolution: 'dismissed' });
  await prisma.block.create({ data: { blockerId: c, blockedId: who } });
  const unpaid = await order(other, who, { status: 'awaiting_payment', paidAt: null });
  const noon = new Date(new Date(ago(48)).setUTCHours(12, 0, 0, 0));
  for (const [i, status] of (['failed', 'failed', 'failed', 'succeeded'] as const).entries())
    await prisma.payment.create({ data: { orderId: unpaid, provider: 'fake', providerRef: `${P}p${i}`, amountFils: 1, status, createdAt: noon } });
  await only(who, { listingsDay: 1, sharedPhones: 2, reporters: 2, blockers: 1, cardsRefused: 3 });
});

test('staff are never looked at', async () => {
  const staff = await user('staff', { role: 'courier' });
  await listing(staff, { model: null });
  assert.deepEqual(await readBehaviour([staff]), []);
  assert.equal(await checkAccount(staff), undefined);
});

test('from the first day the rules alone catch a bait seller with another account’s phone', async () => {
  const cheap = P + 'bait';
  await proof(cheap, { serialHashes: ['bhv-imei-1'], createdAt: ago(2) });
  await checkAccount(cheap);
  const flag = await openFlag(cheap);
  assert.deepEqual((flag!.signals as { kind: string }[]).map(s => s.kind).sort(), ['price_too_low', 'shared_serial']);
  assert.equal(flag!.score, 45);
  assert.equal((flag!.behaviour as { counts: Behaviour }).counts.sharedSerials, 1); // kept with the decision, to learn from
});

test('after an admin decided, the same signs don’t bring the account back; a new one does', async () => {
  const cheap = P + 'bait';
  await prisma.riskFlag.updateMany({ where: { userId: cheap }, data: { status: 'dismissed', reviewedAt: new Date() } });
  await checkAccount(cheap);
  assert.equal(await openFlag(cheap), null);
  // Only 5 points more than what was decided, but a sign nobody has looked at.
  await prisma.riskFlag.updateMany({ where: { userId: cheap }, data: { signals: [{ kind: 'price_too_low', points: 25 }, { kind: 'shared_serial', points: 30 }] } });
  for (let i = 0; i < 3; i++) await proof(cheap, { status: 'failed', problems: ['device_mismatch'] });
  await checkAccount(cheap);
  assert.equal((await openFlag(cheap))!.score, 60);
});

test('events: a device proof, an offer and a declined card each check the account soon after', async () => {
  const waiting = async (id: string) => prisma.job.count({ where: { name: 'riskCheck', key: `risk:${id}` } });
  await flushJobs();
  const passwordHash = await hashPassword('longenough');
  const id = await user('events', { passwordHash });
  const login = await api.call('POST', '/auth/login', null, { email: `${P}events@example.com`, password: 'longenough' });
  const me = { token: login.body.token as string };
  await flushJobs();
  assert.equal(await waiting(id), 0);
  const target = await listing(other, { model: null, priceFils: 50_000 });
  assert.equal((await api.call('POST', `/listings/${target}/offers`, me, { amountFils: 40_000 })).status, 201);
  assert.equal(await waiting(id), 1);
  await flushJobs();

  const form = new FormData();
  const noise = await sharp({ create: { width: 700, height: 900, channels: 3, background: '#fff', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).jpeg().toBuffer();
  form.append('photo', new Blob([new Uint8Array(noise)], { type: 'image/jpeg' }), 'proof.jpg');
  for (const [name, value] of Object.entries(phone)) form.append(name, value);
  const check = await api.raw('/test-certificates', { method: 'POST', headers: { Authorization: `Bearer ${me.token}` }, body: form });
  assert.equal(check.status, 201, await check.text());
  assert.equal(await waiting(id), 1);
  await flushJobs();

  const card = await api.call('POST', '/orders', me, { listingId: target, delivery: { name: 'Test Person', phone: '0791234567', cityId: 'salt', address: 'Street 1, building 2' } });
  assert.equal(card.status, 201, JSON.stringify(card.body));
  const declined = await api.call('POST', `/orders/${card.body.id}/pay`, me, { cardToken: 'mock_mastercard_0002', returnUrl: 'madmoon://payment' });
  assert.equal(declined.status, 402, JSON.stringify(declined.body));
  assert.equal(await waiting(id), 1);
  await flushJobs();
  await prisma.order.deleteMany({ where: { id: card.body.id, payments: { none: {} } } });
  await prisma.payment.updateMany({ where: { orderId: card.body.id }, data: { orderId: (await prisma.order.findFirstOrThrow({ where: { id: { startsWith: P } } })).id } });
  await prisma.order.deleteMany({ where: { id: card.body.id } });
});

test('it learns at night: silent until there are enough accounts and two weeks have passed, then it adds points', async () => {
  const odd = await user('odd', { createdAt: ago(24) });
  for (let i = 0; i < 24; i++) await listing(odd, { model: null, createdAt: ago(1) }); // 20 points by the old rule
  for (const who of ['a', 'b', 'c']) await prisma.block.create({ data: { blockerId: P + who, blockedId: odd } }); // 15
  const first = new Date();
  await learnBehaviour(first);
  const early = await api.call('GET', '/admin/behaviour', await owner());
  assert.equal(early.body.state, 'learning');
  assert.equal(early.body.accountsNeeded, MIN_ACCOUNTS);
  assert.ok(early.body.accounts > 0 && early.body.accounts < MIN_ACCOUNTS);

  const crowd = Array.from({ length: MIN_ACCOUNTS }, (_, i) => `${P}crowd${i}`);
  await prisma.user.createMany({ data: crowd.map(id => ({ id, name: 'x', email: `${id}@example.com`, createdAt: ago(24 * 60) })) });
  await prisma.listing.createMany({
    data: crowd.map(sellerUserId => ({ id: `${sellerUserId}-l`, category: 'furniture', type: 'sofas', titleAr: 'x', titleEn: 'x', priceFils: 5000, imageUrls: [], condition: 'good' as const, description: 'x', locationId: 'salt', sellerUserId, createdAt: ago(200) })),
  });
  await learnBehaviour(first);
  assert.equal((await api.call('GET', '/admin/behaviour', await owner())).body.state, 'watching');
  const score = (await prisma.behaviourScore.findUniqueOrThrow({ where: { userId: odd } })).score;
  assert.ok(score >= 60, `${score}`);
  assert.equal(await prisma.behaviourScore.count({ where: { userId: { in: crowd } } }), 0, 'nothing is kept about ordinary accounts');
  await checkAccount(odd);
  assert.equal(await openFlag(odd), null); // 35 points: it only watches

  await prisma.behaviourModel.update({ where: { id: 'current' }, data: { readySince: ago(24 * SILENT_DAYS + 1) } });
  await learnBehaviour(); // the date is kept from night to night
  assert.equal((await api.call('GET', '/admin/behaviour', await owner())).body.state, 'on');
  await checkAccount(odd);
  const flag = (await openFlag(odd))!;
  const ai = (flag.signals as { kind: string; points: number; details: { reasons: { kind: string }[] } }[]).find(s => s.kind === 'unusual_behaviour')!;
  assert.ok(ai.points >= 10 && ai.points <= 25);
  assert.ok(ai.details.reasons.some(r => r.kind === 'many_listings'));
  // An account cleared before the AI was on isn't brought back by the AI's points alone.
  const decided = (flag.signals as { kind: string }[]).filter(s => s.kind !== 'unusual_behaviour');
  const done = await prisma.riskFlag.create({ data: { userId: odd, score: 35, signals: decided, status: 'dismissed', reviewedAt: new Date() } });
  await prisma.riskFlag.update({ where: { id: flag.id }, data: { status: 'dismissed', reviewedAt: ago(1) } });
  await checkAccount(odd);
  assert.equal(await openFlag(odd), null);
  await prisma.riskFlag.delete({ where: { id: done.id } });
  await prisma.riskFlag.update({ where: { id: flag.id }, data: { status: 'open', reviewedAt: null } });
  const shown = (await api.call('GET', '/admin/risk-flags', await owner())).body.find((f: { id: string }) => f.id === flag.id);
  assert.ok(shown && !('behaviour' in shown));
});

test('it doesn’t learn what’s normal from suspended accounts or ones an admin dealt with', async () => {
  const all = (await prisma.behaviourModel.findUniqueOrThrow({ where: { id: 'current' } })).accounts;
  await prisma.user.update({ where: { id: `${P}crowd0` }, data: { suspended: true } });
  await prisma.riskFlag.create({ data: { userId: `${P}crowd1`, score: 50, signals: [], status: 'actioned' } });
  await learnBehaviour();
  assert.equal((await prisma.behaviourModel.findUniqueOrThrow({ where: { id: 'current' } })).accounts, all - 2);
});

test('the nightly run also checks someone whose signs grew while they did nothing', async () => {
  // Joined long ago, last seen six days ago: no log-in, listing, report or block in the last two days.
  const idle = await user('idle', { email: 'k8x2q9z7w1@example.com' }); // 10 points
  const gone = ago(24 * 6);
  for (let i = 0; i < 2; i++) await listing(other, { saleType: 'auction', auctionWinnerId: idle, auctionClosedAt: gone }); // 15
  const unpaid = await order(other, idle, { status: 'awaiting_payment', paidAt: null, createdAt: gone });
  for (let i = 0; i < 5; i++) await prisma.payment.create({ data: { orderId: unpaid, provider: 'fake', providerRef: `${P}idle${i}`, amountFils: 1, status: 'failed', createdAt: gone } }); // 20
  assert.ok((await checkRecentAccounts()).learnedFrom >= MIN_ACCOUNTS);
  assert.ok((await openFlag(idle))!.score >= 45);
});

test('the dashboard: only admins who handle suspicious accounts; suspended ones aren’t listed', async () => {
  const finance = await owner('finance');
  assert.equal((await api.call('GET', '/admin/behaviour', finance)).status, 403);
  await prisma.user.update({ where: { id: P + 'odd' }, data: { suspended: true } });
  const { top } = (await api.call('GET', '/admin/behaviour', await owner())).body;
  assert.ok(top.length > 0 && !top.some((t: { user: { id: string } }) => t.user.id === P + 'odd'));
});

const admins = new Map<string, { token: string }>();
async function owner(adminRole: 'owner' | 'finance' = 'owner') {
  if (!admins.has(adminRole)) admins.set(adminRole, { token: await adminToken(await user(`admin-${adminRole}`, { role: 'admin', adminRole })) });
  return admins.get(adminRole)!;
}
