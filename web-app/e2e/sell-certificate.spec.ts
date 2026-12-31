// W6.2: the shop's test report on the sell form (PLAN.md W6.2, the app's TestCertificateField), against the
// backend's development reader (fakeOcr.ts). Each test signs up a customer of its own through the API and
// lists into Electronics → Laptops (support/certificate.ts says why).
import { signUpNewCustomer } from './support/accounts';
import { API_URL, expect, test } from './support/fixtures';
import { ADDRESS, PHONE, addPhotos, photo, photosUploaded } from './support/sell';
import { CATEGORY, OTHER_MODEL, PASSING, TYPE, addReport, chooseDevice, chooseShopReport, pick } from './support/certificate';
import type { Page } from '@playwright/test';

const DESCRIPTION = 'A laptop in its box with the charger, every port works, no scratches on the lid or screen.';
const uniqueTitle = (lang: string) => `Laptop ${lang} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Every part but the device and the report. */
async function fillTheRest(page: Page, t: (key: string) => string, title: string) {
  await page.getByLabel(t('addListing.title'), { exact: true }).fill(title);
  await page.getByLabel(t('addListing.description'), { exact: true }).fill(DESCRIPTION);
  await page.getByLabel(t('addListing.pickupAddress'), { exact: true }).fill(ADDRESS);
  await page.getByLabel(t('addListing.pickupPhone'), { exact: true }).fill(PHONE);
  await page.getByLabel(t('addListing.priceJod'), { exact: true }).fill('320');
  await addPhotos(page, [photo('toy-1.png')]);
  await photosUploaded(page, 1);
}

const checked = (page: Page) =>
  page.waitForResponse(response => response.request().method() === 'POST' && response.url() === `${API_URL}/test-certificates`);

// On a computer each of these reads its photo in the page with the real reader (sell-read-here.spec.ts), which
// takes a whole core and some 400 MB: one after another, not all at once.
test.describe.configure({ mode: 'default', timeout: 90_000 });

type Check = { id: string; status: string; problems: string[]; device?: string; specs: string[] };

test('a passing report unlocks Publish, and the new listing carries it', async ({ page, lang, open, t, shot, baseURL }) => {
  test.setTimeout(90_000);
  await signUpNewCustomer(page, baseURL!, 'Report Pass');
  await open(`/${lang}/sell`);
  const publish = page.getByRole('button', { name: t('addListing.submit') });
  const missing = page.locator('#sell-missing');
  const add = page.getByRole('button', { name: t('certificate.add') });

  // The app's first choice (Mobiles → Phones) needs a proof; the report waits for the brand, except on a
  // computer, which can read it off the photo (sell-read-here.spec.ts).
  await chooseShopReport(page, t);
  await expect(page.getByRole('heading', { level: 2, name: t('certificate.proofTitle') })).toBeVisible();
  await expect(page.getByText(t('certificate.explain'))).toBeVisible();
  if (await page.evaluate(() => matchMedia('(pointer: fine)').matches)) await expect(page.getByText(t('web.sell.photoFirst'))).toBeVisible();
  else {
    await expect(add).toBeDisabled();
    await expect(page.getByText(t('certificate.brandFirst'))).toBeVisible();
  }
  await expect(missing).toContainText(t('web.sell.partBrand'));
  await expect(missing, 'the brand is needed here: not “(optional)”').not.toContainText(t('addListing.brand'));
  await expect(missing).toContainText(t('certificate.proofTitle'));

  await chooseDevice(page, t, PASSING);
  await expect(add).toBeEnabled();
  await expect(page.getByText(t('certificate.brandFirst'))).toHaveCount(0);
  await expect(page.getByText(t('web.sell.photoFirst'))).toHaveCount(0);
  const title = uniqueTitle(lang);
  await fillTheRest(page, t, title);
  // Everything else is there: only the report is missing, and Publish stays off.
  await expect(missing).toHaveText(t('web.sell.stillNeeded').replace('{{parts}}', t('certificate.proofTitle')));
  await expect(publish).toBeDisabled();
  await expect(page.getByText(t('certificate.missing'))).toBeVisible();

  // The photo goes to the server with the device; it reads it and it passes.
  const answer = checked(page);
  await addReport(page, add);
  const request = (await answer).request();
  const sentForm = request.postDataBuffer()!.toString('latin1');
  for (const value of [CATEGORY, TYPE, PASSING.brand, PASSING.model]) expect(sentForm).toContain(value);
  const check = (await (await answer).json()) as Check;
  expect(check).toMatchObject({ status: 'passed', problems: [], device: `${PASSING.brand} ${PASSING.model}` });
  const result = page.getByTestId('sell-certificate-result');
  await expect(result.getByText(t('certificate.passed'))).toBeVisible();
  await expect(result).toContainText(`${PASSING.brand} ${PASSING.model}`);
  await expect(result).toContainText(check.specs[0]!);
  await expect(page.getByText(t('certificate.missing'))).toHaveCount(0);
  await expect(missing).toHaveCount(0);
  await expect(publish).toBeEnabled();
  await shot('W6.2-sell-certificate');

  // Publish sends the passed report; the listing opens and carries it for buyers.
  const sent = page.waitForRequest(r => r.method() === 'POST' && r.url() === `${API_URL}/listings`);
  await publish.click();
  const body = (await sent).postDataJSON() as { testCertificateId?: string; category: string; type: string; brand: string; model: string };
  expect(body).toMatchObject({ testCertificateId: check.id, category: CATEGORY, type: TYPE, brand: PASSING.brand, model: PASSING.model });
  await expect(page).toHaveURL(new RegExp(`/${lang}/listing/[^/]+$`));
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  const id = decodeURIComponent(new URL(page.url()).pathname.split('/').pop()!);
  const item = (await (await page.request.get(`${API_URL}/listings/${id}`)).json()) as { testCertificate?: { specs: string[] } };
  expect(item.testCertificate?.specs).toEqual(check.specs);
});

// The owner's rule (2026-12-31).
test('only a phone or a laptop asks for proof: for anything else the boxes are gone', async ({ page, lang, open, t, shot, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await signUpNewCustomer(page, baseURL!, 'No Proof');
  await open(`/${lang}/sell`);
  const proof = page.locator('#sell-certificate');
  const missing = page.locator('#sell-missing');
  const choose = async (category: string, type: string) => {
    await page.getByRole('combobox', { name: t('addListing.category') }).selectOption(category);
    await page.getByRole('combobox', { name: t('addListing.itemType') }).selectOption(type);
  };
  // Mobiles → Phones, the form's first choice.
  await expect(proof).toBeVisible();
  for (const [category, type] of [['mobiles', 'tablets'], ['mobiles', 'smartwatches'], ['electronics', 'gaming'], ['electronics', 'tvs'], ['vehicles', 'cars']] as const) {
    await choose(category, type);
    await expect(proof, type).toHaveCount(0);
    await expect(missing, type).not.toContainText(t('certificate.proofTitle'));
    await expect(missing, type).not.toContainText(t('web.sell.partBrand'));
  }
  await shot('W6.2-sell-no-proof');
  await choose('electronics', 'laptops');
  await expect(proof).toBeVisible();
  await expect(missing).toContainText(t('certificate.proofTitle'));
  // A tablet without a brand or a proof goes up.
  await choose('mobiles', 'tablets');
  const title = uniqueTitle(lang);
  await fillTheRest(page, t, title);
  await expect(missing).toHaveCount(0);
  await page.getByRole('button', { name: t('addListing.submit') }).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/listing/[^/]+$`));
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
});

test('a photo the busy server hasn’t read yet: received, not “it matches”, and it can be published', async ({ page, lang, open, t, shot, baseURL }) => {
  await signUpNewCustomer(page, baseURL!, 'Report Unread');
  await open(`/${lang}/sell`);
  await chooseDevice(page, t, PASSING);
  await chooseShopReport(page, t);
  await fillTheRest(page, t, uniqueTitle(lang));
  // The answer of a server with too many photos in line (docs/API.md: passed, pending, no device).
  await page.route(`${API_URL}/test-certificates`, route =>
    route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'unread-check', status: 'passed', pending: true, problems: [], specs: [] }) }),
  );
  await addReport(page, page.getByRole('button', { name: t('certificate.add') }));
  const result = page.getByTestId('sell-certificate-result');
  await expect(result.getByText(t('certificate.received'))).toBeVisible();
  await expect(result.getByText(t('certificate.checkedLater'))).toBeVisible();
  await expect(result.getByText(t('certificate.passed'))).toHaveCount(0);
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeEnabled();
  await shot('W6.2-sell-certificate-unread');
});

test('a report for another model is refused with the server’s reason, and another photo can be used', async ({ page, lang, open, t, shot, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await signUpNewCustomer(page, baseURL!, 'Report Refused');
  await open(`/${lang}/sell`);
  await chooseDevice(page, t, PASSING);
  await chooseShopReport(page, t);
  await fillTheRest(page, t, uniqueTitle(lang));
  const publish = page.getByRole('button', { name: t('addListing.submit') });

  // The development reader always reads the device it's sent, so the server's answer for a report naming
  // another model is mocked, in its own shape (docs/API.md CertificateCheck: a failed check is a 201).
  const refused: Check = { id: 'refused-check', status: 'failed', problems: ['device_mismatch'], device: `${PASSING.brand} ${OTHER_MODEL}`, specs: ['825GB'] };
  await page.route(`${API_URL}/test-certificates`, route =>
    route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(refused) }),
  );
  await addReport(page, page.getByRole('button', { name: t('certificate.add') }));
  const result = page.getByTestId('sell-certificate-result');
  await expect(result.getByText(t('certificate.failed'))).toBeVisible();
  await expect(result.getByRole('listitem')).toHaveText([`• ${t('certificate.problem.device_mismatch')}`]);
  await expect(result.getByText(t('certificate.passed'))).toHaveCount(0);
  await expect(publish).toBeDisabled();
  await expect(page.locator('#sell-missing')).toHaveText(t('web.sell.stillNeeded').replace('{{parts}}', t('certificate.proofTitle')));
  await shot('W6.2-sell-certificate-refused');

  // Another photo, read by the server for real: it passes and Publish comes on.
  await page.unroute(`${API_URL}/test-certificates`);
  const answer = checked(page);
  await addReport(page, result.getByRole('button', { name: t('certificate.replace') }));
  expect(((await (await answer).json()) as Check).status).toBe('passed');
  await expect(result.getByText(t('certificate.passed'))).toBeVisible();
  await expect(publish).toBeEnabled();
});

test('the server refuses a report checked for another model at Publish, on the report', async ({ page, lang, open, t, baseURL, allowProblem }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  allowProblem(/status of 422/);
  await signUpNewCustomer(page, baseURL!, 'Report Publish');
  await open(`/${lang}/sell`);
  await chooseDevice(page, t, PASSING);
  await chooseShopReport(page, t);
  await fillTheRest(page, t, uniqueTitle(lang));
  const publish = page.getByRole('button', { name: t('addListing.submit') });
  await addReport(page, page.getByRole('button', { name: t('certificate.add') }));
  await expect(page.getByTestId('sell-certificate-result').getByText(t('certificate.passed'))).toBeVisible();

  // The form won't send a report for a model it wasn't checked for (it asks to check again), so the
  // request is changed on its way: the same passed report, for another model. The real server refuses it.
  await page.route(`${API_URL}/listings`, route => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataJSON() as Record<string, unknown>;
    return route.continue({ postData: JSON.stringify({ ...body, model: OTHER_MODEL }) });
  });
  const answer = page.waitForResponse(r => r.request().method() === 'POST' && r.url() === `${API_URL}/listings`);
  await publish.click();
  const refused = await answer;
  expect(refused.status()).toBe(422);
  const { error } = (await refused.json()) as { error: { code: string; message: string } };
  expect(error.code).toBe('VALIDATION');
  expect(error.message).toMatch(/^testCertificateId:/);

  // The server's answer lands on the report, which gets the focus; nothing was listed.
  const report = page.locator('#sell-certificate');
  await expect(report).toBeFocused();
  await expect(report.getByText(t('certificate.missing'))).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/sell`);
});

test('a changed model asks for the report to be checked again', async ({ page, lang, open, t, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await signUpNewCustomer(page, baseURL!, 'Report Stale');
  await open(`/${lang}/sell`);
  await chooseDevice(page, t, PASSING);
  await chooseShopReport(page, t);
  await fillTheRest(page, t, uniqueTitle(lang));
  const publish = page.getByRole('button', { name: t('addListing.submit') });
  const result = page.getByTestId('sell-certificate-result');

  await addReport(page, page.getByRole('button', { name: t('certificate.add') }));
  await expect(result.getByText(t('certificate.passed'))).toBeVisible();
  await expect(publish).toBeEnabled();

  // Another model: the pass no longer counts.
  await pick(page, t('addListing.model'), OTHER_MODEL);
  await expect(result.getByText(t('certificate.stale'))).toBeVisible();
  await expect(publish).toBeDisabled();

  // Checked again against the new model, it passes for it.
  const answer = checked(page);
  await result.getByRole('button', { name: t('certificate.checkAgain') }).click();
  expect((await (await answer).request().postDataBuffer())!.toString('latin1')).toContain(OTHER_MODEL);
  await expect(result.getByText(t('certificate.passed'))).toBeVisible();
  await expect(result).toContainText(`${PASSING.brand} ${OTHER_MODEL}`);
  await expect(publish).toBeEnabled();
});

test('a check that couldn’t be made says why, and can be tried again', async ({ page, lang, open, t, baseURL, allowProblem }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  allowProblem(/status of 429/);
  await signUpNewCustomer(page, baseURL!, 'Report Retry');
  await open(`/${lang}/sell`);
  await chooseDevice(page, t, PASSING);
  await chooseShopReport(page, t);
  await fillTheRest(page, t, uniqueTitle(lang));
  let calls = 0;
  await page.route(`${API_URL}/test-certificates`, route => {
    calls++;
    return calls === 1
      ? route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Too many certificate checks today' } }) })
      : route.continue();
  });
  const result = page.getByTestId('sell-certificate-result');
  await addReport(page, page.getByRole('button', { name: t('certificate.add') }));
  await expect(result.getByText(t('errors.RATE_LIMITED'))).toBeVisible();
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeDisabled();
  await result.getByRole('button', { name: t('certificate.checkAgain') }).click();
  await expect(result.getByText(t('certificate.passed'))).toBeVisible();
  await expect(result.getByText(t('errors.RATE_LIMITED'))).toHaveCount(0);
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeEnabled();
  expect(calls).toBe(2);
});
