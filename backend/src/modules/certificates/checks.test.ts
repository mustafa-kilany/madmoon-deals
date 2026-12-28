import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brandOnPaper, checkScreenshotText, deviceInText, findSerials, findSpecs, modelOnPaper, specsToShow, westernDigits } from '@/lib/deviceProof';
import { bothReadings, checkCertificateText, findDates, findJordanPhone, recentTestDate } from '@/lib/shopReport';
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

test('buyers never see a size nothing is sold in, but it still counts as a spec on the photo', () => {
  assert.deepEqual(specsToShow(['756GB', '457GB', '266GB', '256GB', '477GB', '238GB', '931GB', '1TB', '18GB RAM', 'Battery 89%']), [
    '256GB', '477GB', '238GB', '931GB', '1TB', '18GB RAM', 'Battery 89%',
  ]);
  const device = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  const misread = checkScreenshotText('General About\nModel Name iPhone 14 Pro\nSoftware Version 17.4.1\nCapacity 756GB\nAvailable 154.22 GB\nSongs 0', device);
  assert.deepEqual([misread.problems, misread.specs], [[], []]);
});

test('a screen size with two decimals is read whole', () => {
  assert.deepEqual(findSpecs('2400*1080 6.67 inches'), ['6.67"']);
  assert.deepEqual(findSpecs('Display 6.1" OLED'), ['6.1"']);
  assert.deepEqual(findSpecs('شاشة 55 بوصة'), ['55"']);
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

test('the storage on one line and RAM on the next are two specs', () => {
  assert.deepEqual(findSpecs('Storage: 64GB\nRAM: 4GB'), ['4GB RAM', '64GB']);
  assert.deepEqual(findSpecs('السعة: 64GB\nالرام: 4GB'), ['4GB RAM', '64GB']);
  assert.deepEqual(findSpecs('Stora12GB\nRAM: 4GB'), ['4GB RAM']); // "512GB", cut short
  assert.deepEqual(findSpecs('8GB RAM\n64GB'), ['8GB RAM', '64GB']);
  assert.deepEqual(findSpecs('RAM\n8 GB'), ['8GB RAM']); // a settings page: the name, its value under it
});

test('two readings: the specs come from the one that read more of them', () => {
  const read = (specs: string[]) => ({ problems: [], specs, serials: [] });
  assert.deepEqual(bothReadings(read(['4GB RAM']), read(['4GB RAM', '512GB', 'Battery 81%'])).specs, ['4GB RAM', '512GB', 'Battery 81%']);
  assert.deepEqual(bothReadings(read(['4GB RAM', '512GB']), read(['12GB RAM'])).specs, ['4GB RAM', '512GB']);
  assert.deepEqual(bothReadings(read(['256GB']), read(['128GB'])).specs, ['256GB'], 'as many: the first, with its ink');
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

test('a name that goes on lower down is not the shorter model: refused, and staff look', () => {
  const device = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  for (const paper of ['Apple iPhone 14 Pro\nMax', 'IPHONE 14 PRO\nProduct:\nMAX,NAMM,512GB,BLUE'])
    assert.equal(modelOnPaper(paper, device), undefined, paper);
  for (const paper of ['iPhone 14 Pro\nMax brightness 1000 nits', 'iPhone 14 Pro 256GB\nMax', 'iPhone 14 Pro\nIMEI 1\nSerial\nMax'])
    assert.equal(modelOnPaper(paper, device), 'iPhone 14 Pro', paper);
});

test('from real shop papers (2026-12-26): a model we do not list, a generation, a worn receipt', () => {
  const named = (text: string, model: string, knownModels: string[]) => modelOnPaper(text, { brand: 'Apple', model, knownModels });
  // An iPhone 17e box: its small print was read as "17,".
  const known = ['iPhone 17 Pro', 'iPhone 17'];
  assert.equal(named('iPhone17e\nMHRN4/A iPhone 17,Black, 256GB', 'iPhone 17', known), 'iPhone 17e');
  assert.equal(named('MHRN4/A iPhone 17,Black, 256GB', 'iPhone 17', known), 'iPhone 17');
  const pods = ['AirPods Pro 3', 'AirPods Pro 2', 'AirPods Pro', 'AirPods 4', 'AirPods 3'];
  assert.equal(named('Apple Store\nAirpod Pro (2nd Generatian) $329.00', 'AirPods Pro', pods), 'AirPods Pro 2');
  assert.equal(named('Apple Store\nAirpod Pro (2nd Generatian) $329.00', 'AirPods Pro 2', pods), 'AirPods Pro 2');
  assert.equal(named('AirPods (3rd generation)', 'AirPods 3', pods), 'AirPods 3');
  assert.equal(named('Apple Chadstone\nHOE 14 PRO MAX Space Black 1TB', 'iPhone 14 Pro Max', iphones), 'iPhone 14 Pro Max');
  assert.equal(named('Apple Chadstone\nHOE 14 Space Black', 'iPhone 14', iphones), undefined);
});

test('an Arabic line prints the "+" of a name on its far side', () => {
  const named = (text: string, brand: string, model: string, knownModels: string[]) => modelOnPaper(text, { brand, model, knownModels });
  const galaxy = ['Galaxy S25', 'Galaxy S25+'];
  assert.equal(named('نوع الجهاز +Samsung Galaxy S25', 'Samsung', 'Galaxy S25+', galaxy), 'Galaxy S25+');
  assert.equal(named('نوع الجهاز +Samsung Galaxy S25', 'Samsung', 'Galaxy S25', galaxy), 'Galaxy S25+');
  assert.equal(named('الجهاز: +Xiaomi Redmi Note 14 Pro مستعمل', 'Xiaomi', 'Redmi Note 14 Pro+', ['Redmi Note 14 Pro', 'Redmi Note 14 Pro+']), 'Redmi Note 14 Pro+');
  // A phone number's "+" is not one.
  assert.equal(named('هاتف +962791234567\nSamsung Galaxy S25', 'Samsung', 'Galaxy S25', galaxy), 'Galaxy S25');
});

test('"Pre Mas" is a blurred "Pro Max", not the plain model', () => {
  const iphone = (text: string, model: string) => modelOnPaper(text, { brand: 'Apple', model, knownModels: ['iPhone 15', 'iPhone 15 Pro', 'iPhone 15 Pro Max'] });
  const receipt = 'IPHONE 15 PRO MAX 512GB\niPhone 15 Pre Mas, Blue Titanium';
  assert.equal(iphone(receipt, 'iPhone 15 Pro Max'), 'iPhone 15 Pro Max');
  assert.equal(iphone(receipt, 'iPhone 15'), 'iPhone 15 Pro Max');
  assert.equal(iphone('iPhone 15 pre-owned', 'iPhone 15'), 'iPhone 15');
});

test('names as real photos had them: misread, glued, in Arabic', () => {
  const cases: [text: string, brand: string, model: string, near: string[]][] = [
    ['Model Name iPhe XS Max', 'Apple', 'iPhone XS Max', ['iPhone XS']],
    ['Phone 14 Pro Max', 'Apple', 'iPhone 14 Pro Max', ['iPhone 14 Pro', 'iPhone 14']],
    ['ASUS EXPERTBOOKB9400BA_', 'Asus', 'ExpertBook', ['Vivobook']],
    ['Device: AppleiPhone XR', 'Apple', 'iPhone XR', ['iPhone X']],
    ['iPhone 15 Plus\niPhone15,5 (A3094)', 'Apple', 'iPhone 15 Plus', ['iPhone 15']],
    ['Infinix Hot 401', 'Infinix', 'Hot 40i', ['Hot 40']],
    ['نوع الجهاز: سامسونج جالكسي س 25 التر', 'Samsung', 'Galaxy S25 Ultra', ['Galaxy S25']],
    ['جالكسي يه 16', 'Samsung', 'Galaxy A16', ['Galaxy A15']],
    ['سامسونج جالكسي زد فليب 6', 'Samsung', 'Galaxy Z Flip6', ['Galaxy Z Fold6']],
  ];
  for (const [text, brand, model, near] of cases) {
    const knownModels = [model, ...near];
    assert.equal(modelOnPaper(text, { brand, model, knownModels }), model, text);
    for (const other of near) assert.notEqual(modelOnPaper(text, { brand, model: other, knownModels }), other, `${text} is no ${other}`);
  }
});

test('ordinary words and numbers on real pages are not devices', () => {
  const cases: [text: string, brand: string, model: string][] = [
    ['iPhone XR\n2,523 photos', 'Samsung', 'Galaxy S23'],
    ['Oman Arab Bank', 'HP', 'Omen'],
    ['Page W11 of the manual', 'Nintendo', 'Wii'],
    ['Write the model, e.g. iPhone 16 Pro', 'Apple', 'iPhone 16 Pro'],
    ['Wi-Fi clixs', 'JBL', 'Clip 5'],
    // The 14 is a calendar's, behind the window.
    ['MacBook Pro 14\n16-inch, Nov 2023\nChip Apple M3 Pro', 'Apple', 'MacBook Pro 14" (M3)'],
  ];
  for (const [text, brand, model] of cases) assert.equal(modelOnPaper(text, { brand, model, knownModels: [model] }), undefined, text);
});

test("a short name without its brand: enough on the device's own page, not on a shop's paper", () => {
  const vivo = { brand: 'Vivo', model: 'Y29', knownModels: ['Y29', 'Y28'] };
  const page = 'About phone\nModel name Y29\nRAM 8 GB\nStorage 128 GB';
  assert.deepEqual(checkScreenshotText(page, vivo).problems, []);
  assert.deepEqual(checkScreenshotText(page, { ...vivo, model: 'Y28' }).problems, ['device_mismatch']);
  // Another maker on the page, or no label: not enough.
  assert.deepEqual(checkScreenshotText(`itel\n${page}`, vivo).problems, ['device_mismatch']);
  assert.deepEqual(checkScreenshotText('Room Y29\nStorage 128 GB', vivo).problems, ['device_mismatch']);
  assert.equal(modelOnPaper('Device: Y29', vivo), undefined);
  // Windows puts the model beside a button, with no label.
  const msi = { brand: 'MSI', model: 'Titan', knownModels: ['Titan'] };
  assert.deepEqual(checkScreenshotText('Titan Rename this PC\nInstalled RAM 16.0 GB', msi).problems, []);
  // Two makers sell an "A3": the website offers neither.
  assert.equal(deviceInText('Model name A3', { brands: ['Oppo', 'Realme'], models: { Oppo: ['A3'], Realme: ['A3'] } }), undefined);
});

test('specs and serials on Arabic Windows and Mac pages', () => {
  assert.deepEqual(findSpecs('ذاكرة الوصول العشوائي المثبتة 12.0 GB'), ['12GB RAM']);
  assert.deepEqual(findSpecs('12 GB Memory'), ['12GB RAM']);
  assert.deepEqual(findSpecs('Intel(R) Core(TM) 17-1360P'), ['i7-1360P']);
  assert.deepEqual(findSerials('KJQBKSXF2C7 Serial number'), ['KJQBKSXF2C7']);
});

test('two readings of one paper: what either shows counts, and every serial is kept to blur', () => {
  const device = { brand: 'Apple', model: 'iPhone 14 Pro', knownModels: iphones };
  const read = (text: string) => checkCertificateText(ocr(text), device, now);
  const underStamp = read(report.replace('25/10/2026', ''));
  const withoutPen = read(report.replace('Apple iPhone 14 Pro', '').replace('IMEI: 356789012345678', ''));
  assert.deepEqual([underStamp.problems, withoutPen.problems], [['too_old'], ['device_mismatch']]);
  const both = bothReadings(underStamp, withoutPen);
  assert.deepEqual([both.problems, both.device, both.serials], [[], 'Apple iPhone 14 Pro', ['356789012345678']]);
  assert.ok(both.testedAt);
  // A page nobody can read adds nothing, and doesn't clear the other's problems.
  const blank = read('');
  assert.deepEqual(blank.problems, ['unreadable']);
  assert.deepEqual(bothReadings(underStamp, blank).problems, ['too_old']);
  assert.deepEqual(bothReadings(blank, underStamp).problems, ['too_old']);
});
