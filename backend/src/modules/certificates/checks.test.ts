import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  brandOnPaper,
  checkCertificateText,
  findDates,
  findJordanPhone,
  findSpecs,
  modelOnPaper,
  recentTestDate,
  westernDigits,
} from './checks';
import type { OcrResult } from './ocr';

const ocr = (text: string, confidence = 0.95): OcrResult => ({
  provider: 'test',
  text,
  words: [],
  confidence,
});

const iphones = ['iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14'];
const now = new Date('2026-10-30T10:00:00Z');

const report = `محل النجم للخلويات
عمان - شارع الجاردنز  هاتف: ٠٧٩ ١٢٣ ٤٥٦٧
تقرير فحص جهاز
Apple iPhone 14 Pro
Storage: 128GB   RAM 6GB
Battery health: 89%
IMEI: 356789012345678
التاريخ: 25/10/2026`;

test('Arabic digits become western digits', () => {
  assert.equal(westernDigits('٠٧٩١٢٣٤٥٦٧ ۲۵'), '0791234567 25');
});

test('Jordanian phone numbers, spaced, Arabic digits or +962', () => {
  assert.equal(findJordanPhone('هاتف ٠٧٩ ١٢٣ ٤٥٦٧'), '0791234567');
  assert.equal(findJordanPhone('Tel +962 78 555 1234'), '0785551234');
  assert.equal(findJordanPhone('06 5512345'), '065512345');
  assert.equal(findJordanPhone('call 0712345678'), undefined); // 071 isn't a mobile prefix
});

test('brands match as whole words, in Arabic too', () => {
  assert.equal(brandOnPaper('جهاز آبل أصلي', 'Apple'), true);
  assert.equal(brandOnPaper('Apple iPhone14 Pro', 'Apple'), true);
  assert.equal(brandOnPaper('الجهاز قابل للتشغيل', 'Apple'), false);
  assert.equal(brandOnPaper('تم تعديل الشاشة', 'Dell'), false);
  assert.equal(brandOnPaper('لابتوب ديل', 'Dell'), true);
});

test('the longest model wins, so Pro Max is not accepted as Pro', () => {
  const device = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  assert.equal(modelOnPaper('Apple iPhone 14 Pro Max 256GB', device), 'iPhone 14 Pro Max');
  assert.equal(modelOnPaper('apple iphone14pro', device), 'iPhone 14 Pro');
});

test('specs: storage, RAM, battery', () => {
  assert.deepEqual(findSpecs('Storage: 128GB RAM 6GB Battery health: 89%'), [
    '6GB RAM',
    '128GB',
    'Battery 89%',
  ]);
  assert.deepEqual(findSpecs('ذاكرة 256 جيجا، البطارية ٩٢٪'), [
    '256GB',
    'Battery 92%',
  ]);
});

test('dates: dd/mm/yyyy and yyyy-mm-dd, impossible dates ignored', () => {
  assert.deepEqual(
    findDates('25/10/2026 and 2026-10-01 and 31/02/2026').map(d => d.toISOString().slice(0, 10)),
    ['2026-10-01', '2026-10-25'],
  );
  assert.equal(recentTestDate('01/08/2026', now), undefined); // older than 30 days
  assert.equal(recentTestDate('05/11/2026', now), undefined); // in the future
});

test('a good report passes every text check', () => {
  const result = checkCertificateText(
    ocr(report),
    { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones },
    now,
  );
  assert.deepEqual(result.problems, []);
  assert.equal(result.shopName, 'محل النجم للخلويات');
  assert.equal(result.shopPhone, '0791234567');
  assert.equal(result.device, 'Apple iPhone 14 Pro');
  assert.deepEqual(result.serials, ['356789012345678']);
  assert.equal(result.testedAt?.toISOString().slice(0, 10), '2026-10-25');
});

test('wrong model, missing phone, old date and blurry photos are caught', () => {
  const device = { brand: 'Apple', model: 'iPhone 14', knownModels: iphones };
  assert.deepEqual(
    checkCertificateText(
      ocr(report.replace(/هاتف.*\n/, '\n').replace('25/10/2026', '01/01/2026')),
      device,
      now,
    ).problems,
    ['no_shop', 'device_mismatch', 'too_old'],
  );
  assert.deepEqual(checkCertificateText(ocr(report, 0.3), device, now).problems, ['unreadable']);
});

// A letter starting the next line (here "S", as in a shop's "S/N" or "Storage")
// isn't part of the model: an honest report for each of these reads right.
const honest = (brand: string, model: string, knownModels: string[]) => {
  const paper = `محل النجم للخلويات
هاتف: 0791234567
${brand} ${model}
S/N: ABC12345678
Storage 512GB
25/10/2026`;
  const device = { brand, model, knownModels };
  assert.equal(modelOnPaper(paper, device), model, `${model} read as another model`);
  assert.deepEqual(checkCertificateText(ocr(paper), device, now).problems, [], model);
};

test('a model followed by a letter on the next line is still that model', () => {
  honest('Microsoft', 'Xbox One', ['Xbox One X', 'Xbox One S', 'Xbox One']);
  honest('Apple', 'iPhone X', ['iPhone XS Max', 'iPhone XS', 'iPhone XR', 'iPhone X']);
  honest('Lenovo', 'Legion Go', ['Legion Go S', 'Legion Go']);
  honest('Meta', 'Quest 3', ['Quest 3', 'Quest 3S', 'Quest 2', 'Quest Pro']);
  honest('DJI', 'Air 3', ['Air 3S', 'Air 3']);
});

test('a model counts only as whole words, never inside a longer one', () => {
  const xbox = { brand: 'Microsoft', model: 'Xbox One', knownModels: ['Xbox One X', 'Xbox One S', 'Xbox One'] };
  assert.equal(modelOnPaper('Microsoft Xbox One S 1TB', xbox), 'Xbox One S');
  assert.equal(modelOnPaper('Microsoft Xbox-One-S', xbox), 'Xbox One S');
  const quest = { brand: 'Meta', model: 'Quest 3', knownModels: ['Quest 3', 'Quest 3S'] };
  assert.equal(modelOnPaper('Meta Quest 3S 128GB', quest), 'Quest 3S');
  const x = { brand: 'Apple', model: 'iPhone X', knownModels: ['iPhone XS', 'iPhone XR', 'iPhone X'] };
  assert.equal(modelOnPaper('Apple iPhone XR', x), 'iPhone XR');
  assert.equal(modelOnPaper('Apple iPhone Xtreme', { ...x, knownModels: ['iPhone X'] }), undefined);
});

test('a report really for another model is still refused', () => {
  const device = { brand: 'Microsoft', model: 'Xbox One', knownModels: ['Xbox One X', 'Xbox One S', 'Xbox One'] };
  const paper = `محل النجم للخلويات
هاتف: 0791234567
Microsoft Xbox One S
Storage 500GB
25/10/2026`;
  assert.deepEqual(checkCertificateText(ocr(paper), device, now).problems, ['device_mismatch']);
  const iphone = { brand: 'Apple', model: 'iPhone 14', knownModels: iphones };
  assert.deepEqual(
    checkCertificateText(ocr(report.replace('iPhone 14 Pro', 'iPhone 14 Plus')), iphone, now).problems,
    ['device_mismatch'],
  );
});

test("the chosen model wins when it is on the paper by itself", () => {
  const device = { brand: 'Microsoft', model: 'Xbox One', knownModels: ['Xbox One X', 'Xbox One S', 'Xbox One'] };
  assert.equal(modelOnPaper('Xbox One\nController for Xbox One S also tested', device), 'Xbox One');
});

test('mixed Arabic and English: a non-breaking space, and Arabic glued to the model', () => {
  const device = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  for (const line of ['Apple iPhone 14 Pro', 'Apple جهازiPhone 14 Pro', 'Apple iPhone 14 Proأسود']) {
    assert.equal(modelOnPaper(line, device), 'iPhone 14 Pro', line);
    assert.deepEqual(checkCertificateText(ocr(report.replace('Apple iPhone 14 Pro', line)), device, now).problems, [], line);
  }
  // A Latin letter or digit glued on is still another word.
  assert.notEqual(modelOnPaper('Apple iPhone 14 ProX', device), 'iPhone 14 Pro');
});

test('another known model on the paper as well is refused', () => {
  const device = { brand: 'Apple', model: 'iPhone 14', knownModels: [...iphones, 'iPhone 15'] };
  assert.equal(modelOnPaper('Apple iPhone 14\nfor iPhone 15 parts', device), 'iPhone 15');
  assert.deepEqual(
    checkCertificateText(ocr(report.replace('Apple iPhone 14 Pro', 'Apple iPhone 14\nscreen from iPhone 15')), device, now).problems,
    ['device_mismatch'],
  );
  // The chosen one alone passes.
  assert.equal(modelOnPaper('Apple iPhone 14\nScreen OK', device), 'iPhone 14');
  // A longer model that only adds words to the chosen one doesn't count against it.
  const pro = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  assert.equal(modelOnPaper('iPhone 14 Pro\ncase for iPhone 14 Pro Max', pro), 'iPhone 14 Pro');
});

test('one line only: "iPhone 14 Pro" then "Max" on the next line reads as Pro (the trade-off)', () => {
  const device = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  assert.equal(modelOnPaper('Apple iPhone 14 Pro\nMax', device), 'iPhone 14 Pro');
});
