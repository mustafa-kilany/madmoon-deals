// POST /test-certificates (BACKEND_PLAN B4.3, B4.4, B4.6) with the fake reader
// and with scripted pages of text: pass, each problem, reuse, the blurred copy.

import assert from 'node:assert/strict';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { app } from '../../app';
import { prisma } from '../../db';
import { privateDir, uploadDir } from '../../lib/storage';
import { fakeOcr } from './fakeOcr';
import type { OcrProvider } from './ocr';
import { useOcrForTests } from './service';

let base = '';
let token = '';
const server = app.listen(0);
const EMAIL = 'cert.seller@example.com';
const IPHONE = { category: 'mobiles', type: 'phones', brand: 'Apple', model: 'iPhone 14 Pro' };

const paper = (seed: number) =>
  sharp({ create: { width: 1400, height: 1000, channels: 3, background: '#ffffff', noise: { type: 'gaussian', mean: 128 + seed, sigma: 50 } } })
    .jpeg()
    .toBuffer();

const check = async (photo: Buffer | null, device: Record<string, string> = IPHONE) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(device)) form.append(key, value);
  if (photo) form.append('photo', new Blob([new Uint8Array(photo)], { type: 'image/jpeg' }), 'report.jpg');
  const r = await fetch(`${base}/test-certificates`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${token}` } });
  return { status: r.status, body: await r.json() };
};

/** A reader that "sees" this page of text. */
const reads = (text: string, confidence = 0.95): OcrProvider => ({
  name: 'scripted',
  read: async () => ({ provider: 'scripted', text, words: [], confidence }),
});
const today = () => new Date().toLocaleDateString('en-GB', { timeZone: 'UTC' }); // dd/mm/yyyy
const report = (lines: Partial<Record<'shop' | 'phone' | 'device' | 'specs' | 'date', string>> = {}) =>
  [
    lines.shop ?? 'مركز النور للخلويات',
    lines.phone ?? 'هاتف 0795551234',
    lines.device ?? 'Apple iPhone 14 Pro',
    lines.specs ?? '256GB Battery 88%',
    lines.date ?? today(),
  ].join('\n');

before(async () => {
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  const r = await fetch(`${base}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Hala', email: EMAIL, password: 'longenough', acceptTerms: true, code: '123456' }),
  });
  token = (await r.json()).token;
});
after(async () => {
  server.close();
  useOcrForTests(null);
  await prisma.listing.deleteMany({ where: { id: 'cert-listing' } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  await prisma.$disconnect();
});

test('development reader: passes, with the shop, date, device and specs; the OCR text stays on the server', async () => {
  useOcrForTests(fakeOcr);
  const r = await check(await paper(1));
  assert.equal(r.status, 201);
  assert.deepEqual([r.body.status, r.body.problems], ['passed', []]);
  assert.equal(r.body.device, 'Apple iPhone 14 Pro');
  assert.match(r.body.shopName, /مضمون ديلز|Madmoon Deals/);
  assert.deepEqual(r.body.specs, ['128GB', 'Battery 91%']);
  assert.equal(r.body.testedAt.slice(0, 10), new Date().toISOString().slice(0, 10));
  assert.equal(r.body.ocrText, undefined);
});

test('buyers get a copy with the IMEI blurred; the original is private', async () => {
  useOcrForTests(fakeOcr);
  const { body } = await check(await paper(2));
  const cert = await prisma.testCertificate.findUniqueOrThrow({ where: { id: body.id } });
  assert.match(cert.photoUrl, /^private:certificates\//);
  assert.match(cert.blurredUrl!, /^\/files\/certificates\/.+_blurred\.jpg$/);
  assert.equal(cert.serialHashes.length, 1);
  assert.ok(!cert.serialHashes[0].startsWith('35'), 'only a hash of the IMEI is kept');

  const origin = base.replace('/v1', '');
  assert.equal((await fetch(origin + cert.blurredUrl)).status, 200);
  assert.equal((await fetch(`${origin}/files/${cert.photoUrl.replace('private:', '')}`)).status, 404);

  // The IMEI number is on line 6 of the fake page (x 216–486, y 410–450): smooth in the copy, noisy in the original.
  const roughness = async (file: string) => {
    // stats() reads the input, so cut the area out first.
    const area = await sharp(file).extract({ left: 240, top: 414, width: 200, height: 32 }).toBuffer();
    const { channels } = await sharp(area).stats();
    return channels[0].stdev;
  };
  const original = await roughness(path.join(privateDir, cert.photoUrl.replace('private:', '')));
  const blurred = await roughness(path.join(uploadDir, cert.blurredUrl!.replace('/files/', '')));
  assert.ok(blurred < original / 3, `blurred ${blurred} vs original ${original}`);
});

test('each problem the reader can find', async () => {
  const cases: [string, OcrProvider, string[]][] = [
    ['too little text', reads('Apple 128GB'), ['unreadable']],
    ['low confidence', reads(report(), 0.3), ['unreadable']],
    ['no phone number', reads(report({ phone: 'هاتف —' })), ['no_shop']],
    ['a bigger model on the paper', reads(report({ device: 'Apple iPhone 14 Pro Max' })), ['device_mismatch']],
    ['another brand', reads(report({ device: 'Samsung Galaxy S23' })), ['device_mismatch']],
    ['no specs', reads(report({ specs: 'جهاز سليم' })), ['no_specs']],
    ['two months old', reads(report({ date: new Date(Date.now() - 60 * 86_400_000).toLocaleDateString('en-GB') })), ['too_old']],
  ];
  let seed = 10;
  for (const [name, reader, problems] of cases) {
    useOcrForTests(() => reader);
    const r = await check(await paper(seed++));
    assert.deepEqual([r.status, r.body.status, r.body.problems], [201, 'failed', problems], name);
  }
  useOcrForTests(() => reads(report()));
  const passed = await check(await paper(seed));
  assert.deepEqual([passed.body.status, passed.body.shopName, passed.body.specs], ['passed', 'مركز النور للخلويات', ['256GB', 'Battery 88%']]);
});

test('a stamp over the date: read again without its ink, and the IMEI only the first reading saw is still blurred', async () => {
  const imei = '356789012345678';
  const box = [{ x: 200, y: 200 }, { x: 600, y: 200 }, { x: 600, y: 260 }, { x: 200, y: 260 }];
  // The page fills the photo: nothing to look at closer.
  const edges = [{ x: 20, y: 20 }, { x: 1380, y: 20 }, { x: 1380, y: 980 }, { x: 20, y: 980 }].map(at => ({ text: '-', confidence: 0.95, box: [at] }));
  const looks: boolean[] = [];
  const reader: OcrProvider = {
    name: 'scripted',
    read: async (_image, { withoutInk = false } = {}) => {
      looks.push(withoutInk);
      return withoutInk
        ? { provider: 'scripted', text: report(), words: [], confidence: 0.95 }
        : { provider: 'scripted', text: `${report({ date: '' })}\nIMEI ${imei}`, words: [...edges, { text: imei, confidence: 0.95, box }], confidence: 0.95 };
    },
  };
  useOcrForTests(() => reader);
  const r = await check(await paper(25));
  assert.deepEqual([r.body.status, r.body.problems, looks], ['passed', [], [false, true]]);
  const row = await prisma.testCertificate.findUniqueOrThrow({ where: { id: r.body.id } });
  assert.equal(row.serialHashes.length, 1);
  const copy = path.join(uploadDir, 'certificates', path.basename(row.blurredUrl!));
  const spread = async (left: number, top: number) => {
    const piece = await sharp(copy).extract({ left, top, width: 300, height: 40 }).toBuffer();
    return (await sharp(piece).stats()).channels[0].stdev;
  };
  assert.ok((await spread(250, 210)) < (await spread(250, 600)) / 2, 'the IMEI is blurred, the rest is not');

  // Fine the first time: no second look.
  looks.length = 0;
  useOcrForTests(() => ({ ...reader, read: async () => (looks.push(false), { provider: 'scripted', text: report(), words: [], confidence: 0.95 }) }));
  assert.equal((await check(await paper(26))).body.status, 'passed');
  assert.deepEqual(looks, [false]);
});

test('a paper photographed from far away: read again closer, from the photo as it was sent; the IMEI only that reading saw is blurred', async () => {
  const imei = '356789012345679';
  const word = (text: string, left: number, top: number, right: number, bottom: number) => ({
    text, confidence: 0.95, box: [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }],
  });
  const looks: { width: number; withoutInk: boolean }[] = [];
  useOcrForTests(() => ({
    name: 'scripted',
    read: async (image, { withoutInk = false } = {}) => {
      const { width } = await sharp(image).metadata();
      looks.push({ width, withoutInk });
      // The whole photo, 2000 px wide: the paper is its middle, 800 to 1200 across and 600 to 900 down.
      if (width === 2000) return { provider: 'scripted', text: report({ device: '' }), words: [word('a', 800, 600, 900, 620), word('b', 1100, 880, 1200, 900)], confidence: 0.95 };
      return { provider: 'scripted', text: `${report()}\nIMEI ${imei}`, words: [word(imei, 0.4 * width, 0.45 * width, 0.6 * width, 0.5 * width)], confidence: 0.95 };
    },
  }));
  const photo = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#fff', noise: { type: 'gaussian', mean: 128, sigma: 50 } } }).jpeg().toBuffer();
  const r = await check(photo);
  assert.deepEqual([r.body.status, r.body.problems], ['passed', []]);
  assert.deepEqual(looks.map(l => l.withoutInk), [false, false], 'the closer look was enough');
  // 400 px of the small copy, with room around it, are over 1000 px of the photo as sent.
  assert.ok(looks[1].width > 1000 && looks[1].width < 1400, `the closer look was ${looks[1].width} px wide`);

  const row = await prisma.testCertificate.findUniqueOrThrow({ where: { id: r.body.id } });
  const copy = path.join(uploadDir, 'certificates', path.basename(row.blurredUrl!));
  const spread = async (left: number, top: number) => {
    const piece = await sharp(copy).extract({ left, top, width: 60, height: 14 }).toBuffer();
    return (await sharp(piece).stats()).channels[0].stdev;
  };
  // The closer look is 1200 × 900 px of the photo, from 700 across and 525 down on the small copy: the IMEI is at 940 to 1060, 795 to 825 there.
  assert.ok((await spread(970, 803)) < (await spread(970, 900)) / 2, 'the IMEI is blurred where it is on the whole photo');
});

test('already_used: the same photo or IMEI on another listing', async () => {
  useOcrForTests(fakeOcr);
  const photo = await paper(30);
  const first = await check(photo);
  assert.equal(first.body.status, 'passed');
  // Not on a listing yet: checking again is fine (the seller retried).
  assert.equal((await check(photo)).body.status, 'passed');

  const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
  await prisma.listing.create({
    data: {
      id: 'cert-listing', category: 'mobiles', type: 'phones', titleAr: 'ايفون', titleEn: 'iPhone', priceFils: 500_000,
      imageUrls: ['/files/listings/x.jpg'], condition: 'good', locationId: 'amman-khalda',
      description: 'iPhone 14 Pro in very good condition with box and charger, battery at ninety one percent.',
      brand: 'Apple', model: 'iPhone 14 Pro', sellerUserId: user.id, testCertificateId: first.body.id,
    },
  });
  const reused = await check(photo);
  assert.deepEqual([reused.body.status, reused.body.problems], ['failed', ['already_used']]);

  // Same IMEI on a new photo of the same paper.
  const imei = (await prisma.testCertificate.findUniqueOrThrow({ where: { id: first.body.id } })).ocrText.match(/IMEI: (\d{15})/)![1];
  useOcrForTests(() => reads(`${report()}\nIMEI ${imei}`));
  assert.deepEqual((await check(await paper(31))).body.problems, ['already_used']);

  // Withdrawn: the report is free again.
  await prisma.listing.update({ where: { id: 'cert-listing' }, data: { status: 'withdrawn' } });
  assert.deepEqual((await check(await paper(32))).body.problems, []);

  // Unless an admin rejected it (B8.3, a fake): withdrawn, but never usable again.
  await prisma.testCertificate.update({ where: { id: first.body.id }, data: { status: 'failed', problems: { push: 'admin_rejected' } } });
  assert.deepEqual((await check(await paper(33))).body.problems, ['already_used']);
});

test('a screenshot of the settings: no shop or date needed, private, and staff look at the unclear ones', async () => {
  const SCREEN = { ...IPHONE, kind: 'device_screenshot' };
  const about = (serial = 'F2LXK9QWJ8') => `About\nModel Name iPhone 14 Pro\nSerial Number ${serial}\nCapacity 128 GB`;
  const shot = async (text: string, seed: number, confidence = 0.97) => {
    useOcrForTests(() => reads(text, confidence));
    const { status, body } = await check(await paper(seed), SCREEN);
    assert.equal(status, 201);
    return { body, row: await prisma.testCertificate.findUniqueOrThrow({ where: { id: body.id } }) };
  };

  const clear = await shot(about(), 60);
  assert.deepEqual([clear.body.kind, clear.body.status, clear.body.problems], ['device_screenshot', 'passed', []]);
  assert.deepEqual([clear.body.device, clear.body.specs], ['Apple iPhone 14 Pro', ['128GB']]);
  assert.equal(clear.row.blurredUrl, null, 'settings can show a phone number: no copy for buyers');
  assert.match(clear.row.photoUrl, /^private:/);
  assert.equal(clear.row.stampChecked, true, 'clear, with a serial number: nobody has to look');

  assert.equal((await shot(about('F2LXK9QWJ9'), 61, 0.8)).row.stampChecked, false, 'not so clear: staff look');
  assert.equal((await shot('About\nModel Name iPhone 14 Pro\nCapacity 128 GB', 62)).row.stampChecked, false, 'no serial: staff look');

  assert.deepEqual((await shot(about(), 63, 0.6)).body.problems, ['unreadable'], 'blurry');
  assert.deepEqual((await shot(about().replace('Pro', 'Pro Max'), 64)).body.problems, ['device_mismatch']);
  assert.deepEqual((await shot('About phone\nModel Name iPhone 14 Pro', 65)).body.problems, ['no_specs']);

  // Older apps send no kind: the shop's rules, so a screenshot isn't enough.
  useOcrForTests(() => reads(about()));
  const old = await check(await paper(66));
  assert.deepEqual([old.body.kind, old.body.status], ['shop_certificate', 'failed']);
  assert.equal((await check(await paper(67), { ...IPHONE, kind: 'selfie' })).status, 422);
});

test('bad requests are 422 VALIDATION', async () => {
  useOcrForTests(fakeOcr);
  const photo = await paper(40);
  const bad: [string, Buffer | null, Record<string, string>][] = [
    ['no photo', null, IPHONE],
    ['not a photo', Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(4096, 1)]), IPHONE],
    ['a photo cut in half', photo.subarray(0, photo.length >> 1), IPHONE],
    ['a zero byte in the brand', photo, { ...IPHONE, brand: 'App\u0000le' }],
    ['a type without certificates', photo, { category: 'furniture', type: 'tables', brand: 'IKEA' }],
    ['a tablet: only phones and laptops have them', photo, { ...IPHONE, type: 'tablets', model: 'iPad Air' }],
    ['unknown type', photo, { ...IPHONE, type: 'drones' }],
    ['no brand', photo, { category: 'mobiles', type: 'phones', brand: '' }],
  ];
  for (const [name, file, device] of bad) {
    const r = await check(file, device);
    assert.deepEqual([r.status, r.body.error?.code], [422, 'VALIDATION'], name);
  }
});
