// Our own reader, with the real models, on sample pages (samples/: drawn for these
// tests, no real person's device): what it reads, and what the checks make of it.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { checkScreenshotText, findSerials } from '@/lib/deviceProof';
import { readingOrder } from '@/lib/ocr/paddle';
import sharp from 'sharp';
import { checkCertificateText } from '@/lib/shopReport';
import { OcrBusy, paddleOcr, stopOcr } from './paddleOcr';

const sample = (name: string) => readFileSync(new URL(`./samples/${name}.jpg`, import.meta.url));
after(() => stopOcr());

const order = (text: string) => readingOrder([...text].map(char => ({ char }))).map(l => l.char).join('');

test('Arabic lines come out in reading order, with numbers and English kept', () => {
  assert.equal(order('GB 256 ةعسلا'), 'السعة GB 256');
  assert.equal(order('iPhone 14 Pro زاهجلا عون'), 'نوع الجهاز iPhone 14 Pro');
  assert.equal(order('(دايز)'), '(زياد)');
  assert.equal(order('Model iPhone 14'), 'Model iPhone 14');
});

test('an Arabic iPhone, a Samsung and a Windows screenshot: the right device passes, a near one does not', async () => {
  const cases: [string, string, string, string, string[]][] = [
    ['iphone-ar', 'Apple', 'iPhone 13 Pro Max', 'iPhone 13 Pro', ['256GB']],
    ['samsung-en', 'Samsung', 'Galaxy S23 Ultra', 'Galaxy S23', ['12GB RAM', '512GB']],
    ['windows-en', 'Dell', 'XPS 13', 'XPS 15', ['16GB RAM']],
  ];
  for (const [name, brand, model, near, specs] of cases) {
    const { text } = await paddleOcr.read(sample(name));
    const knownModels = [model, near];
    const right = checkScreenshotText(text, { brand, model, knownModels });
    assert.deepEqual([right.problems, right.device], [[], `${brand} ${model}`], text);
    for (const spec of specs) assert.ok(right.specs.includes(spec), `${name}: ${spec} in ${right.specs}`);
    assert.deepEqual(checkScreenshotText(text, { brand, model: near, knownModels }).problems, ['device_mismatch'], name);
  }
});

test('a tilted, dark, noisy photo of an Arabic shop report passes, and turned any way it reads the same', async () => {
  const photo = sample('report-ar');
  const { width, height } = await sharp(photo).metadata();
  for (const turn of [0, 90, 180, 270]) {
    const page = await paddleOcr.read(await sharp(photo).rotate(turn).jpeg().toBuffer());
    const check = checkCertificateText(
      page,
      { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: ['iPhone 14', 'iPhone 14 Pro'] },
      new Date('2026-11-01T12:00:00Z'),
    );
    assert.deepEqual([check.problems, check.specs], [[], ['128GB', 'Battery 89%']], `turned ${turn}: ${page.text}`);
    assert.deepEqual(findSerials(page.text), ['356789012345678']);

    // Where the IMEI is, on the photo as sent: that is what gets blurred for buyers.
    const imei = page.words.find(w => w.text === '356789012345678')!;
    const [x, y] = [0, 1].map(i => imei.box.reduce((sum, p) => sum + (i ? p.y : p.x), 0) / 4);
    const [w, h] = [width!, height!];
    const upright = { 0: [x, y], 90: [y, h - x], 180: [w - x, h - y], 270: [w - y, x] }[turn]!;
    assert.ok(Math.abs(upright[0] - 457) < 25 && Math.abs(upright[1] - 972) < 25, `turned ${turn}: IMEI at ${upright}`);
  }
});

test('small Arabic print in Arial is read, thin letters and all', async () => {
  const { text } = await paddleOcr.read(sample('small-print-ar'));
  const written =
    'محل السوسنة للخلويات والصيانة شارع الجامعة 0791234567 تقرير فحص جهاز مستعمل قبل البيع صدر بتاريخ 20/12/2026 بطلب من صاحب ' +
    'تم الشاشة والبطارية والكاميرات والسماعات ومنفذ الشحن وتبين أنها تعمل الجهاز المذكور أدناه لم يسبق فتحه تبديل قطعة حسب ' +
    'صحة البطارية 89 بالمئة ولا توجد خدوش عميقة على الزجاج الأمامي الخلفي صالح لمدة ثلاثين يوما تاريخ إصداره يعتبر كفالة';
  const missed = written.split(' ').filter(word => !text.includes(word));
  // 44 of these 58 words were missed while the letters filled only half the height the model sees.
  assert.ok(missed.length <= 3, `missed ${missed.length}: ${missed.join(' ')}\n${text}`);
});

test('a long name that runs onto a second line stays one name', async () => {
  const { text } = await paddleOcr.read(sample('wrapped-name'));
  const knownModels = ['Redmi Note 10 Pro', 'Redmi Note 10 Pro Max'];
  const check = (model: string) => checkScreenshotText(text, { brand: 'Xiaomi', model, knownModels }).problems;
  assert.deepEqual(check('Redmi Note 10 Pro Max'), [], text);
  assert.deepEqual(check('Redmi Note 10 Pro'), ['device_mismatch'], text);
});

test('a photo upside down is turned, though its numbers read clearly either way', async () => {
  const { text } = await paddleOcr.read(sample('upside-down'));
  assert.deepEqual(checkScreenshotText(text, { brand: 'Apple', model: 'iPhone XS Max', knownModels: ['iPhone XS', 'iPhone XS Max'] }).problems, [], text);
});

test('a stamp across the name: the words keep their order, and show again without the ink', async () => {
  const paper = async (name: string, brand: string, model: string, near: string, withoutInk: boolean) => {
    const page = await paddleOcr.read(sample(name), { withoutInk });
    return [model, near].map(m => checkCertificateText(page, { brand, model: m, knownModels: [model, near] }, new Date('2026-12-26T12:00:00Z')).problems);
  };
  assert.deepEqual(await paper('stamp-ar', 'Apple', 'iPhone 13 Pro', 'iPhone 13', false), [[], ['device_mismatch']]);
  assert.deepEqual((await paper('stamp-en', 'Vivo', 'X100 Pro', 'X200 Pro', false))[0], ['device_mismatch']);
  assert.deepEqual(await paper('stamp-en', 'Vivo', 'X100 Pro', 'X200 Pro', true), [[], ['device_mismatch']]);
});

test('a photo that cannot be read fails alone; the next one is read', async () => {
  await assert.rejects(paddleOcr.read(Buffer.from('not a photo')), /OCR failed/);
  assert.match((await paddleOcr.read(sample('samsung-en'))).text, /Galaxy S23 Ultra/);
});

test('a photo that takes too long fails alone: the server lives, and the next one is read', async () => {
  await paddleOcr.read(sample('samsung-en')); // the models are open
  for (const tooLongMs of [0, 150, 400]) await assert.rejects(paddleOcr.read(sample('report-ar'), { tooLongMs }), /too long/);
  assert.match((await paddleOcr.read(sample('samsung-en'))).text, /Galaxy S23 Ultra/);
});

test('behind a slow photo a seller waits no longer than that in all, and theirs isn’t read for nothing', async () => {
  const slow = paddleOcr.read(await sharp(sample('report-ar')).rotate(90).jpeg().toBuffer(), { nobodyWaits: true });
  const started = Date.now();
  await assert.rejects(paddleOcr.read(sample('samsung-en'), { tooLongMs: 100 }), OcrBusy);
  assert.ok(Date.now() - started < 400, `${Date.now() - started} ms`);
  assert.match((await slow).text, /iPhone 14 Pro/);
});

test('with 4 photos in line, a fifth seller doesn’t wait; a photo nobody waits for joins the line', async () => {
  const photo = sample('samsung-en');
  const all = await Promise.allSettled([...Array.from({ length: 5 }, () => paddleOcr.read(photo)), paddleOcr.read(photo, { nobodyWaits: true })]);
  assert.deepEqual(all.map(r => r.status === 'rejected' && r.reason instanceof OcrBusy), [false, false, false, false, true, false]);
});
