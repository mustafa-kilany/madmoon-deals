// The settings screenshot on the sell form: a computer reads the brand and model off it by itself, with the
// real reader in the page (no brand chosen first), and it is enough only under 300 JOD. The server's side
// is the development reader; the real one is tested in backend/src/modules/certificates/paddleOcr.test.ts.
import path from 'node:path';
import { signUpNewCustomer } from './support/accounts';
import { API_URL, expect, test } from './support/fixtures';
import { ADDRESS, PHONE, addPhotos, photo, photosUploaded } from './support/sell';

const SAMPLES = path.join(import.meta.dirname, '../../backend/src/modules/certificates/samples');
const DESCRIPTION = 'Used for a year with a case and a screen protector, never repaired, box and charger with it.';

test('a computer fills in the brand and model from the screenshot; it sells under 300 JOD only', async ({ page, lang, open, t, shot, baseURL }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('computer'), 'phones leave the reading to the server');
  test.setTimeout(120_000);
  // One screenshot sells once (already_used), so each language has its own.
  const [file, brand, model] = lang === 'ar' ? ['iphone-ar.jpg', 'Apple', 'iPhone 13 Pro Max'] : ['samsung-en.jpg', 'Samsung', 'Galaxy S23 Ultra'];
  await signUpNewCustomer(page, baseURL!, 'Reads Here');
  await open(`/${lang}/sell`);
  await expect(page.getByText(t('web.sell.photoFirst'))).toBeVisible();

  const answer = page.waitForResponse(r => r.request().method() === 'POST' && r.url() === `${API_URL}/test-certificates`, { timeout: 60_000 });
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: t('certificate.screenshot.add') }).click();
  await (await chooser).setFiles(path.join(SAMPLES, file));
  await expect(page.getByText(t('web.sell.readingHere'))).toBeVisible();

  // Read here, filled in, then checked by the server for that device.
  const sent = (await answer).request().postDataBuffer()!.toString('latin1');
  for (const value of ['device_screenshot', brand, model]) expect(sent).toContain(value);
  await expect(page.getByRole('button', { name: `${t('addListing.brand')}: ${brand}` })).toBeVisible();
  await expect(page.getByRole('button', { name: `${t('addListing.model')}: ${model}` })).toBeVisible();
  await expect(page.getByLabel(t('addListing.title'), { exact: true })).toHaveValue(`${brand} ${model}`);
  await expect(page.getByText(t('certificate.screenshot.passed'))).toBeVisible();

  await page.getByLabel(t('addListing.description'), { exact: true }).fill(DESCRIPTION);
  await page.getByLabel(t('addListing.pickupAddress'), { exact: true }).fill(ADDRESS);
  await page.getByLabel(t('addListing.pickupPhone'), { exact: true }).fill(PHONE);
  await addPhotos(page, [photo('toy-1.png')]);
  await photosUploaded(page, 1);
  const price = page.getByLabel(t('addListing.priceJod'), { exact: true });
  const publish = page.getByRole('button', { name: t('addListing.submit') });
  await price.fill('300');
  await expect(page.getByText(t('certificate.needsShop'))).toBeVisible();
  await expect(publish).toBeDisabled();
  await shot('sell-screenshot-needs-shop');
  await price.fill('299');
  await expect(page.getByText(t('certificate.needsShop'))).toHaveCount(0);
  await publish.click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/listing/[^/]+$`));
  await expect(page.getByTestId('device-proof')).toContainText(`${brand} ${model}`);
  await shot('listing-device-proof');
});

test('a phone never downloads the reader: the brand comes first, as before', async ({ page, lang, open, t, baseURL }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('phone'), 'phones only');
  const reader: string[] = [];
  page.on('request', r => /\.(onnx|wasm)(\?|$)/.test(r.url()) && reader.push(r.url()));
  await signUpNewCustomer(page, baseURL!, 'Phone Seller');
  await open(`/${lang}/sell`);
  await expect(page.getByRole('button', { name: t('certificate.screenshot.add') })).toBeDisabled();
  await expect(page.getByText(t('certificate.brandFirst'))).toBeVisible();
  expect(reader).toEqual([]);
});
