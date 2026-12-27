// The website's sellers read the proof photo on their own computer and publish with that
// (service.ts), and when the server is too busy the photo is taken unread; the server reads it
// afterwards (serverCheck.ts). What a made-up reading
// can and can't do, what buyers and staff see, and that a listing never slips past the second reading.

import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import sharp from 'sharp';
import { app } from '../../app';
import { prisma } from '../../db';
import { flushJobs } from '../../lib/jobs';
import { adminToken } from '../admin/testing';
import type { OcrProvider } from './ocr';
import { OcrBusy } from './paddleOcr';
import { checkNextProof } from './serverCheck';
import { useOcrForTests } from './service';

let base = '';
const server = app.listen(0);
const mail = (who: string) => `servercheck.${who}@example.com`;
const tokens: Record<string, string> = {};
const SCREEN = { kind: 'device_screenshot', category: 'mobiles', type: 'phones', brand: 'Apple', model: 'iPhone 14 Pro' };
const DESCRIPTION = 'iPhone 14 Pro in very good condition with box and charger, battery at ninety one percent.';

let seed = 0;
/** A new picture each time: the same one twice is already_used. */
const picture = () => {
  seed++;
  const cells = Buffer.from(Array.from({ length: 9 * 8 }, (_, i) => (Math.imul(Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(seed, 0x85ebca6b), 0xc2b2ae35) >>> 13) & 255));
  return sharp(cells, { raw: { width: 9, height: 8, channels: 1 } }).resize(900, 800, { kernel: 'nearest' }).jpeg().toBuffer();
};
const about = (serial: string, model = 'iPhone 14 Pro') => `About\nModel Name ${model}\nSerial Number ${serial}\nCapacity 128 GB`;
const reading = (text: string, confidence = 0.97) => JSON.stringify([{ text, confidence }]);

let looks = 0;
/** What the server's own reader sees from now on; `looks` counts its readings. */
const serverSees = (text: string, confidence = 0.97) => {
  looks = 0;
  const reader: OcrProvider = {
    name: 'scripted',
    read: async () => (looks++, { provider: 'scripted', text, words: [], confidence }),
  };
  useOcrForTests(() => reader);
};

/** The server can't read anything now. */
const serverCant = (error: Error) => {
  useOcrForTests(() => ({ name: 'scripted', read: () => Promise.reject(error) }));
};
/** The newest notice in a person's inbox, in English and Arabic. */
const notice = async (who: string) => {
  await flushJobs();
  const n = await prisma.notification.findFirst({ where: { user: { email: mail(who) } }, orderBy: { createdAt: 'desc' } });
  return n && [n.refId, n.bodyEn, n.bodyAr, n.type];
};

const call = async (method: string, path: string, who?: string, body?: object) => {
  const r = await fetch(base + path, {
    method,
    headers: { ...(who && { Authorization: `Bearer ${tokens[who]}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: r.status === 204 ? undefined : await r.json() };
};
const send = async (who: string, sent?: string, photo?: Buffer, device: Record<string, string> = SCREEN) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(device)) form.append(key, value);
  if (sent !== undefined) form.append('reading', sent);
  form.append('photo', new Blob([new Uint8Array(photo ?? (await picture()))], { type: 'image/jpeg' }), 'about.jpg');
  const r = await fetch(`${base}/test-certificates`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${tokens[who]}` } });
  return { status: r.status, body: await r.json() };
};
const publish = async (who: string, testCertificateId: string) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: mail(who) } });
  const path = `/files/listings/servercheck-${testCertificateId}.jpg`;
  await prisma.upload.create({ data: { userId: user.id, kind: 'listing', url: path, bytes: 1 } });
  return call('POST', '/listings', who, {
    category: 'mobiles', type: 'phones', brand: 'Apple', model: 'iPhone 14 Pro', titleAr: 'ايفون 14 برو', titleEn: 'iPhone 14 Pro',
    priceFils: 250_000, imageUrls: [`http://x${path}`], condition: 'good', description: DESCRIPTION, locationId: 'amman-khalda',
    saleType: 'fixed', testCertificateId, pickup: { phone: '0791112223', address: 'Some Street, building 5' },
  });
};
const row = (id: string) => prisma.testCertificate.findUniqueOrThrow({ where: { id }, include: { listing: true } });
/** In the lists people browse (`ids=`, the Saved page, shows what is off the shelves too). */
const forSale = async (id: string) => (await call('GET', '/listings?q=iphone%2014%20pro&category=mobiles')).body.items.some((i: { id: string }) => i.id === id);

const clean = async () => {
  const mine = { sellerUser: { email: { startsWith: 'servercheck.' } } };
  await prisma.report.deleteMany({ where: { reporter: { email: { startsWith: 'servercheck.' } } } });
  await prisma.listing.deleteMany({ where: mine });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'servercheck.' } } });
};
before(async () => {
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  await clean();
  for (const who of ['seller', 'liar', 'late', 'staff', 'one', 'two', 'three', 'broken', 'phone', 'honest', 'waits']) {
    const r = await call('POST', '/auth/signup', undefined, { name: `Check ${who}`, email: mail(who), password: 'longenough', acceptTerms: true, code: '123456' });
    tokens[who] = r.body.token;
  }
  const staff = await prisma.user.update({ where: { email: mail('staff') }, data: { role: 'admin', adminRole: 'owner' } });
  tokens.staff = await adminToken(staff.id);
});
beforeEach(async () => {
  // Nothing waiting from another test.
  await prisma.testCertificate.updateMany({ where: { serverCheck: 'pending' }, data: { serverCheckAt: null } });
});
after(async () => {
  server.close();
  useOcrForTests(null);
  await clean();
  await prisma.$disconnect();
});

test('the seller’s computer read it: on sale at once, and buyers see the proof once the server has read it too', async () => {
  serverSees(about('F2LXK9QWJ1'));
  const check = await send('seller', reading(about('F2LXK9QWJ1')));
  assert.deepEqual([check.status, check.body.status, check.body.pending, check.body.device], [201, 'passed', true, 'Apple iPhone 14 Pro']);
  assert.equal(looks, 0, 'the seller waits for no reading on the server');

  const { status, body: item } = await publish('seller', check.body.id);
  assert.equal(status, 201);
  assert.equal(item.deviceProof, undefined, 'the seller’s word is no proof for buyers');
  assert.equal(await forSale(item.id), true);
  assert.equal((await call('GET', '/admin/certificates', 'staff')).body.some((c: { id: string }) => c.id === check.body.id), false, 'the server looks first, not staff');

  assert.equal(await checkNextProof(), true);
  assert.equal(looks, 1);
  const after = await row(check.body.id);
  assert.deepEqual([after.serverCheck, after.status, after.stampChecked, after.serialHashes.length], ['agreed', 'passed', true, 1]);
  const [seen] = (await call('GET', `/listings?ids=${item.id}`)).body.items;
  assert.deepEqual([seen.deviceProof.device, seen.deviceProof.specs], ['Apple iPhone 14 Pro', ['128GB']]);
  assert.equal(await checkNextProof(), false, 'read once');
});

test('a made-up reading: the listing is hidden and goes to staff, who can bring it back; that seller’s computer isn’t believed again', async () => {
  const lie = await send('liar', reading(about('F2LXK9QWJ2')));
  assert.equal(lie.body.pending, true);
  const { body: item } = await publish('liar', lie.body.id);

  serverSees('A photo of a cat on a red sofa, no phone at all');
  await checkNextProof();
  const after = await row(lie.body.id);
  assert.deepEqual([after.serverCheck, after.problems, after.listing?.reportHidden, after.listing?.status], ['disagreed', ['device_mismatch', 'no_specs'], true, 'active']);
  assert.match(after.ocrText, /cat on a red sofa[\s\S]*seller's computer said[\s\S]*iPhone 14 Pro/);
  assert.equal(await forSale(item.id), false);
  const order = { listingId: item.id, delivery: { name: 'Omar Haddad', phone: '0791234567', cityId: 'amman', address: 'Rainbow St, building 12' } };
  assert.equal((await call('POST', '/orders', 'one', order)).status, 409);

  const shown = (await call('GET', '/admin/certificates', 'staff')).body.find((c: { id: string }) => c.id === lie.body.id);
  assert.deepEqual([shown.serverProblems, shown.listing.hidden, shown.read.device], [['device_mismatch', 'no_specs'], true, null]);

  // "Nothing wrong" on its reports doesn't bring it back: the photo is still open.
  assert.equal((await call('POST', `/admin/listings/${item.id}/keep`, 'staff', { reason: 'Reports were wrong' })).status, 204);
  assert.equal(await forSale(item.id), false);

  // His next photo waits for the server, whatever his computer says.
  const next = await send('liar', reading(about('F2LXK9QWJ3')));
  assert.deepEqual([looks > 1, next.body.status, next.body.pending], [true, 'failed', undefined]);

  // Staff looked and it is fine: back on sale, with the proof.
  assert.equal((await call('POST', `/admin/certificates/${lie.body.id}/approve`, 'staff')).status, 204);
  assert.equal(await forSale(item.id), true);
  assert.equal((await call('GET', `/listings/${item.id}`)).body.deviceProof.device, 'Apple iPhone 14 Pro');
});

test('staff approve the photo of a listing three people reported: the reports still keep it hidden', async () => {
  const check = await send('seller', reading(about('F2LXK9QWJ4')));
  const { body: item } = await publish('seller', check.body.id);
  serverSees('nothing here that names a device');
  await checkNextProof();
  for (const who of ['one', 'two', 'three'])
    assert.equal((await call('POST', '/reports', who, { targetType: 'listing', targetId: item.id, reason: 'scam' })).status, 204);
  assert.equal((await call('POST', `/admin/certificates/${check.body.id}/approve`, 'staff')).status, 204);
  assert.equal(await forSale(item.id), false);
  assert.equal((await call('POST', `/admin/listings/${item.id}/keep`, 'staff', { reason: 'All checked now' })).status, 204);
  assert.equal(await forSale(item.id), true);
});

test('the server disagrees before Publish: the check fails and can’t be published with', async () => {
  const check = await send('late', reading(about('F2LXK9QWJ5')));
  serverSees(about('F2LXK9QWJ5', 'iPhone 14 Pro Max'));
  await checkNextProof();
  const after = await row(check.body.id);
  assert.deepEqual([after.status, after.serverCheck, after.problems], ['failed', 'disagreed', ['device_mismatch']]);
  const refused = await publish('late', check.body.id);
  assert.deepEqual([refused.status, refused.body.error.message.startsWith('testCertificateId')], [422, true]);
});

test('Publish and the server’s reading at the same moment: hidden or refused, never on sale', async () => {
  for (let round = 0; round < 6; round++) {
    await prisma.testCertificate.deleteMany({ where: { user: { email: mail('two') }, listing: null } });
    await prisma.testCertificate.updateMany({ where: { user: { email: mail('two') } }, data: { serverCheck: 'agreed' } }); // believed again
    const check = await send('two', reading(about(`F2LXK9QX0${round}`)));
    assert.equal(check.body.pending, true);
    serverSees('no device on this one at all');
    const [published] = await Promise.all([publish('two', check.body.id), checkNextProof()]);
    if (published.status === 201) assert.equal(await forSale(published.body.id), false, `round ${round}`);
    else assert.equal(published.status, 422);
  }
});

test('a reading that doesn’t pass, or isn’t one, counts for nothing: the server reads the photo while the seller waits', async () => {
  serverSees(about('F2LXK9QWJ6'));
  const odd: [string, string | undefined][] = [
    ['none (a phone)', undefined],
    ['another model', reading(about('F2LXK9QWJ6', 'iPhone 14 Pro Max'))],
    ['blurry', reading(about('F2LXK9QWJ6'), 0.5)],
    ['not JSON', '{oops'],
    ['another shape', JSON.stringify({ status: 'passed', problems: [] })],
    ['too long', reading(about('F2LXK9QWJ6') + 'x'.repeat(3000))],
    ['a confidence above 1', reading(about('F2LXK9QWJ6'), 7)],
  ];
  for (const [name, sent] of odd) {
    looks = 0;
    const r = await send('seller', sent);
    assert.deepEqual([r.status, r.body.status, r.body.pending, looks], [201, 'passed', undefined, 1], name);
  }
});

test('the server is too busy, or its reader fails: nobody is turned down; the proof shows once the server has read it', async () => {
  const cases: [string, Error][] = [['F2LXK9QWK1', new OcrBusy('Too many photos waiting')], ['F2LXK9QWK2', new Error('OCR failed: it took too long')]];
  for (const [serial, error] of cases) {
    serverCant(error);
    const check = await send('phone');
    assert.deepEqual([check.status, check.body.status, check.body.pending, check.body.device, check.body.problems], [201, 'passed', true, undefined, []], error.message);
    const { status, body: item } = await publish('phone', check.body.id);
    assert.deepEqual([status, item.deviceProof, await forSale(item.id)], [201, undefined, true]);

    serverSees(about(serial));
    await checkNextProof();
    assert.equal((await call('GET', `/listings/${item.id}`)).body.deviceProof.device, 'Apple iPhone 14 Pro');
    assert.equal(await notice('phone'), null, 'nothing to warn about');
  }
});

test('taken unread, and it doesn’t match: hidden, the seller is warned with the reason; staff find it fine: back, and told so', async () => {
  serverCant(new OcrBusy('Too many photos waiting'));
  const check = await send('phone');
  const { body: item } = await publish('phone', check.body.id);
  serverSees(about('F2LXK9QWK3', 'iPhone 11'));
  await checkNextProof();
  assert.equal(await forSale(item.id), false);
  const warned = await notice('phone');
  assert.deepEqual([warned?.[0], warned?.[3]], [item.id, 'listing'], 'a tap opens the listing, where it can be removed');
  assert.match(warned![1]!, /^Warning: we hid your listing because the proof photo doesn’t show this device\./);
  assert.match(warned![2]!, /^تنبيه: أخفينا إعلانك لأن صورة الإثبات لا تُظهر هذا الجهاز/);

  assert.equal((await call('POST', `/admin/certificates/${check.body.id}/approve`, 'staff')).status, 204);
  assert.equal(await forSale(item.id), true);
  assert.match((await notice('phone'))![1]!, /on sale again/);
});

test('too busy to read it, but the same photo is on another listing: refused at once', async () => {
  serverSees(about('F2LXK9QWK4'));
  const photo = await picture();
  assert.equal((await publish('one', (await send('one', undefined, photo)).body.id)).status, 201);
  serverCant(new OcrBusy('Too many photos waiting'));
  const again = await send('phone', undefined, photo);
  assert.deepEqual([again.body.status, again.body.problems], ['failed', ['already_used']]);
});

test('the server only makes out less than the seller’s computer did: not hidden, no warning, staff look', async () => {
  const page = (model: string, serial = 'F2LXK9QWK5') => `Settings\nGeneral\nAbout\nName My phone\nSoftware Version 17.4.1\nModel Name ${model}\nModel Number MQ0G3AA\nSerial Number ${serial}\nCapacity 128 GB\nSongs 0\nVideos 116\nPhotos 4791`;
  const check = await send('honest', reading(page('iPhone 14 Pro')));
  const { body: item } = await publish('honest', check.body.id);
  serverSees(page('Pd ne l4 Pr'));
  await checkNextProof();
  const after = await row(check.body.id);
  assert.deepEqual([after.serverCheck, after.serverCheckAt, after.status, after.listing?.reportHidden], ['pending', null, 'passed', false]);
  assert.deepEqual([await forSale(item.id), await notice('honest')], [true, null]);
  assert.equal((await call('GET', `/listings/${item.id}`)).body.deviceProof, undefined, 'no proof for buyers yet');
  assert.equal((await call('GET', '/admin/certificates', 'staff')).body.some((c: { id: string }) => c.id === check.body.id), true);
  assert.equal(await checkNextProof(), false, 'not again and again');
  assert.equal((await send('honest', reading(about('F2LXK9QWK6')))).body.pending, true, 'their computer is still believed');

  // The same words, but the server does make out another device: that is a trick, not a poor reading.
  const trick = await send('honest', reading(page('iPhone 14 Pro', 'F2LXK9QWK8')));
  const { status, body: other } = await publish('honest', trick.body.id);
  assert.equal(status, 201);
  await prisma.testCertificate.updateMany({ where: { serverCheck: 'pending', id: { not: trick.body.id } }, data: { serverCheckAt: null } });
  serverSees(page('iPhone 11', 'F2LXK9QWK8'));
  await checkNextProof();
  assert.equal(await forSale(other.id), false);
  assert.match((await notice('honest'))![1]!, /^Warning/);
});

test('sellers go first, but a photo that has waited 12 hours no longer lets them', async () => {
  serverCant(new OcrBusy('Too many photos waiting'));
  const { body } = await send('waits');
  serverSees(about('F2LXK9QWK7'));
  assert.equal(await checkNextProof({ sellersWait: true }), false);
  await prisma.testCertificate.update({ where: { id: body.id }, data: { createdAt: new Date(Date.now() - 12.1 * 60 * 60_000) } });
  assert.equal(await checkNextProof({ sellersWait: true }), true);
  assert.equal((await row(body.id)).serverCheck, 'agreed');
});

test('zero bytes in a reading are dropped: the database can’t keep them', async () => {
  const check = await send('honest', reading(about('F2LXK9QWK9').replace('Capacity', '\u0000Capacity\u0000')));
  assert.equal(check.status, 201);
  assert.equal((await row(check.body.id)).ocrText.includes('\u0000'), false);
});

test('somebody else’s IMEI in a made-up reading doesn’t block their device', async () => {
  const theirs = 'F2LXK9QWZZ';
  const fake = await send('one', reading(about(theirs)));
  assert.equal((await publish('one', fake.body.id)).status, 201);
  assert.deepEqual((await row(fake.body.id)).serialHashes, []);
  serverSees(about(theirs));
  assert.deepEqual((await send('seller')).body.problems, [], 'the real owner sells theirs');
});

test('a shop’s report read by the seller’s computer: no photo for buyers until the server has found the IMEI to blur', async () => {
  const today = new Date().toLocaleDateString('en-GB', { timeZone: 'UTC' });
  const report = (date: string) => `مركز النور للخلويات\nهاتف 0795551234\nApple iPhone 14 Pro\n256GB Battery 88%\n${date}`;
  const paper = { ...SCREEN, kind: 'shop_certificate' };
  // With its ink the date is under the stamp; without it, it shows (two pages, as readHere.ts sends them).
  const check = await send('three', JSON.stringify([{ text: report(''), confidence: 0.9 }, { text: report(today), confidence: 0.9 }]), undefined, paper);
  assert.deepEqual([check.body.status, check.body.pending, check.body.shopName], ['passed', true, 'مركز النور للخلويات']);
  assert.equal((await row(check.body.id)).blurredUrl, null);
  const { body: item } = await publish('three', check.body.id);
  assert.equal(item.testCertificate, undefined);

  serverSees(report(today));
  await checkNextProof();
  const seen = (await call('GET', `/listings/${item.id}`)).body.testCertificate;
  assert.equal(seen.shopName, 'مركز النور للخلويات');
  assert.match(seen.imageUrl, /_blurred\.jpg$/);
});

test('a photo the server can’t read back is tried five times, then staff look; the listing stays', async () => {
  const check = await send('broken', reading(about('F2LXK9QWJ8')));
  const { body: item } = await publish('broken', check.body.id);
  useOcrForTests(() => ({ name: 'broken', read: async () => { throw new Error('reader down'); } }));
  for (let i = 0; i < 5; i++) {
    assert.equal(await checkNextProof(), true, `try ${i + 1}`);
    assert.equal(await checkNextProof(), false, 'not again at once');
    await prisma.testCertificate.updateMany({ where: { id: check.body.id, serverCheckAt: { not: null } }, data: { serverCheckAt: new Date(0) } });
  }
  assert.equal(await checkNextProof(), false);
  assert.equal(await forSale(item.id), true);
  assert.ok((await call('GET', '/admin/certificates', 'staff')).body.some((c: { id: string }) => c.id === check.body.id));
});

test('two servers never read the same photo', async () => {
  serverSees(about('F2LXK9QWJ9'));
  await send('seller', reading(about('F2LXK9QWJ9')));
  const took = await Promise.all([checkNextProof(), checkNextProof(), checkNextProof()]);
  assert.deepEqual([took.filter(Boolean).length, looks], [1, 1]);
});
