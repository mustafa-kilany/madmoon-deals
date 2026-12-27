// W6.1: the sell form (PLAN.md W6.1, DESIGN.md §6.15). Each test signs up a customer of its own through
// the API (support/accounts.ts) and lists into Kids → Toys (support/sell.ts says why).
import { signUpNewCustomer } from './support/accounts';
import { API_URL, expect, test } from './support/fixtures';
import { cutOut, phonePhoto, savingAtOnce, sentPhotos, watchPhotos } from './support/phonePhoto';
import {
  ADDRESS,
  CATEGORY,
  NINE_WORDS,
  PHONE,
  THREE_PHOTOS,
  addPhotos,
  fillTheRest,
  photo,
  photosUploaded,
  uniqueTitle,
} from './support/sell';

test('a guest is sent to sign-in, with the form as the way back (next)', async ({ page, lang, open }) => {
  await open(`/${lang}/sell`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=%2F${lang}%2Fsell`);
});

test('list an item with three photos, then find it on its page and in its category', async ({ page, lang, open, t, shot, baseURL }) => {
  test.setTimeout(90_000);
  await signUpNewCustomer(page, baseURL!, 'Sell Test');
  await open(`/${lang}/sell`);
  await expect(page.getByRole('heading', { level: 1, name: t('screens.addListing') })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  // The app's first look: Mobiles & Tablets → Phones, Used - Excellent, Fixed Price.
  await shot('W6.1-sell');

  const title = uniqueTitle(lang);
  await fillTheRest(page, t, title);
  // What people type reads the way it's written (an English title on an Arabic page too).
  await expect(page.getByLabel(t('addListing.description'), { exact: true })).toHaveAttribute('dir', 'auto');
  await addPhotos(page, THREE_PHOTOS);
  await photosUploaded(page, 3);

  // The first is the cover; the third moved to the front becomes the cover.
  const tiles = page.getByTestId('sell-photo');
  await expect(tiles.nth(0).getByText(t('web.sell.cover'), { exact: true })).toBeVisible();
  const third = await tiles.nth(2).getByRole('img').getAttribute('src');
  await page.getByRole('button', { name: t('web.sell.moveEarlier').replace('{{n}}', '3') }).click();
  await page.getByRole('button', { name: t('web.sell.moveEarlier').replace('{{n}}', '2') }).click();
  await expect(tiles.nth(0).getByRole('img')).toHaveAttribute('src', third!);
  await expect(tiles.nth(1).getByText(t('web.sell.cover'), { exact: true })).toHaveCount(0);
  await shot('W6.1-sell-filled');

  const sent = page.waitForRequest(request => request.method() === 'POST' && request.url() === `${API_URL}/listings`);
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeEnabled();
  await page.getByRole('button', { name: t('addListing.submit') }).click();
  const body = (await sent).postDataJSON() as { imageUrls: string[]; category: string; type: string; priceFils: number; pickup: { phone: string } };
  expect(body).toMatchObject({ category: CATEGORY, type: 'toys', priceFils: 25_000, pickup: { phone: PHONE } });
  expect(body.imageUrls).toHaveLength(3);

  // The new listing opens.
  await expect(page).toHaveURL(new RegExp(`/${lang}/listing/[^/]+$`));
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  const id = decodeURIComponent(new URL(page.url()).pathname.split('/').pop()!);
  const item = (await (await page.request.get(`${API_URL}/listings/${id}`)).json()) as { imageUrls: string[]; condition: string };
  expect(item.imageUrls).toHaveLength(3);
  expect(item.condition).toBe('good');

  // In its category.
  await open(`/${lang}/c/${CATEGORY}?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole('link', { name: title }).first()).toHaveAttribute('href', `/${lang}/listing/${encodeURIComponent(id)}`);

  // The next listing starts with this one's pickup, as in the app.
  await open(`/${lang}/sell`);
  await expect(page.getByLabel(t('addListing.pickupAddress'), { exact: true })).toHaveValue(ADDRESS);
  await expect(page.getByLabel(t('addListing.pickupPhone'), { exact: true })).toHaveValue(PHONE);
  await expect(page.getByLabel(t('addListing.title'), { exact: true })).toHaveValue('');
});

test('an auction sends its starting bid, its step and when it ends', async ({ page, lang, open, t, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await signUpNewCustomer(page, baseURL!, 'Sell Auction');
  await open(`/${lang}/sell`);
  await fillTheRest(page, t, uniqueTitle(lang));
  await page.getByRole('radio', { name: t('addListing.auction') }).click();
  await expect(page.getByLabel(t('addListing.priceJod'), { exact: true })).toHaveCount(0);
  await page.getByLabel(t('addListing.startingBidJod'), { exact: true }).fill('40');
  await page.getByLabel(t('addListing.minIncrementJod'), { exact: true }).fill('2.5');
  await page.getByRole('button', { name: t('addListing.duration7d') }).click();
  await addPhotos(page, [photo('toy-2.png')]);
  await photosUploaded(page, 1);

  const sent = page.waitForRequest(request => request.method() === 'POST' && request.url() === `${API_URL}/listings`);
  const before = Date.now();
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeEnabled();
  await page.getByRole('button', { name: t('addListing.submit') }).click();
  const body = (await sent).postDataJSON() as { saleType: string; priceFils: number; incrementFils: number; auctionEndsAt: string };
  expect(body).toMatchObject({ saleType: 'auction', priceFils: 40_000, incrementFils: 2_500 });
  const week = 7 * 24 * 60 * 60 * 1000;
  expect(Math.abs(Date.parse(body.auctionEndsAt) - before - week)).toBeLessThan(60_000);
  await expect(page).toHaveURL(new RegExp(`/${lang}/listing/[^/]+$`));
});

test('a 9-word description and missing parts show the app’s messages, Publish stays off, nothing is sent', async ({ page, lang, open, t, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await signUpNewCustomer(page, baseURL!, 'Sell Checks');
  let creates = 0;
  await page.route(`${API_URL}/listings`, route => {
    if (route.request().method() === 'POST') creates++;
    return route.continue();
  });
  await open(`/${lang}/sell`);
  const publish = page.getByRole('button', { name: t('addListing.submit') });
  const missing = page.locator('#sell-missing');
  const titleMessage = page.getByText(t('web.sell.titleRequired').replace('{{max}}', '100'));
  const descriptionMessage = page.getByText(t('addListing.descriptionTooShort').replace('{{min}}', '10'));

  // Off from the start, and the line under it (tied to it for screen readers) says what's missing.
  await expect(publish).toBeDisabled();
  await expect(publish).toHaveAttribute('aria-describedby', 'sell-missing');
  for (const part of ['web.sell.partPhotos', 'addListing.title', 'addListing.description', 'certificate.proofTitle', 'addListing.priceJod']) {
    await expect(missing).toContainText(t(part));
  }
  // No field says anything before it's been touched; the test report's line (Mobiles → Phones) does.
  await expect(titleMessage).toHaveCount(0);
  await expect(page.getByText(t('web.sell.screenshotMissing'))).toBeVisible();

  // Left empty: the title's, the address's and the price's messages.
  const title = page.getByLabel(t('addListing.title'), { exact: true });
  await title.focus();
  await title.blur();
  await expect(titleMessage).toBeVisible();
  for (const label of ['addListing.pickupAddress', 'addListing.priceJod']) {
    await page.getByLabel(t(label), { exact: true }).focus();
    await page.getByLabel(t(label), { exact: true }).blur();
  }
  await expect(page.getByText(t('addListing.pickupAddressError'))).toBeVisible();
  await expect(page.getByText(t('web.sell.priceRequired'))).toBeVisible();
  // While typing, the description shows the app's word count; left at 9 words, the app's message.
  const description = page.getByLabel(t('addListing.description'), { exact: true });
  const wordCount = page.getByText(t('addListing.descriptionWords').replace('{{n}}', '9').replace('{{min}}', '10'));
  await description.fill(NINE_WORDS);
  await expect(wordCount).toBeVisible();
  await expect(descriptionMessage).toHaveCount(0);
  await expect(description).not.toHaveAttribute('aria-invalid', 'true');
  await description.blur();
  await expect(wordCount).toHaveCount(0);
  await expect(descriptionMessage).toBeVisible();
  await expect(description).toHaveAttribute('aria-invalid', 'true');
  // A changed phone number is checked at once.
  await page.getByLabel(t('addListing.pickupPhone'), { exact: true }).fill('0612345');
  await expect(page.getByText(t('addListing.pickupPhoneError'))).toBeVisible();
  await expect(publish).toBeDisabled();

  // Everything but the photos, right: the messages go, Publish stays off, the line names the photos only.
  await fillTheRest(page, t, uniqueTitle(lang));
  await description.fill(`${NINE_WORDS} Gift`);
  await expect(descriptionMessage).toHaveCount(0);
  await expect(description).not.toHaveAttribute('aria-invalid', 'true');
  await expect(titleMessage).toHaveCount(0);
  await expect(page.getByText(t('addListing.pickupPhoneError'))).toHaveCount(0);
  await expect(page.getByText(t('addListing.pickupAddressError'))).toHaveCount(0);
  await expect(page.getByText(t('web.sell.priceRequired'))).toHaveCount(0);
  await expect(page.getByText(t('certificate.missing'))).toHaveCount(0);
  await expect(missing).toHaveText(t('web.sell.stillNeeded').replace('{{parts}}', t('web.sell.partPhotos')));
  await expect(publish).toBeDisabled();
  // Enter in a field doesn't send it either.
  await title.press('Enter');

  // A photo, and it's ready.
  await addPhotos(page, [photo('toy-1.png')]);
  await photosUploaded(page, 1);
  await expect(publish).toBeEnabled();
  await expect(missing).toHaveCount(0);
  await expect(publish).not.toHaveAttribute('aria-describedby');
  await expect(page).toHaveURL(`/${lang}/sell`);
  expect(creates).toBe(0);
});

test('a VALIDATION answer from the server lands on the field it names', async ({ page, lang, open, t, baseURL, allowProblem }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  allowProblem(/status of 422/);
  await signUpNewCustomer(page, baseURL!, 'Sell Server');
  await page.route(`${API_URL}/uploads/listing-photo`, route =>
    route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ url: `${API_URL.replace('/v1', '')}/files/listings/x.jpg` }) }),
  );
  await page.route(`${API_URL}/listings`, route =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'VALIDATION', message: 'pickup.phone: Invalid; description: description: at least 10 words' } }),
        })
      : route.continue(),
  );
  await open(`/${lang}/sell`);
  await fillTheRest(page, t, uniqueTitle(lang));
  await addPhotos(page, [photo('toy-1.png')]);
  await photosUploaded(page, 1);
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeEnabled();
  await page.getByRole('button', { name: t('addListing.submit') }).click();

  const description = page.getByLabel(t('addListing.description'), { exact: true });
  await expect(description).toHaveAttribute('aria-invalid', 'true');
  await expect(description).toBeFocused();
  await expect(page.getByText(t('addListing.descriptionTooShort').replace('{{min}}', '10'))).toBeVisible();
  await expect(page.getByLabel(t('addListing.pickupPhone'), { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(`/${lang}/sell`);
  // Typing in the field takes the server's message away.
  await description.fill(`${await description.inputValue()} more`);
  await expect(description).not.toHaveAttribute('aria-invalid', 'true');
});

test('the photo box: progress, a refused file, a failed upload tried again, remove', async ({ page, lang, open, t, baseURL, allowProblem }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  allowProblem(/status of 429/);
  await signUpNewCustomer(page, baseURL!, 'Sell Photos');
  await open(`/${lang}/sell`);

  // Held until the test lets it go: the progress bar shows meanwhile; then the API says "too many".
  let release!: () => void;
  const held = new Promise<void>(resolve => (release = resolve));
  let calls = 0;
  await page.route(`${API_URL}/uploads/listing-photo`, async route => {
    calls++;
    if (calls === 1) {
      await held;
      return route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Too many' } }) });
    }
    return route.continue();
  });
  await addPhotos(page, [photo('toy-1.png')]);
  await expect(page.getByRole('progressbar', { name: t('web.sell.uploading').replace('{{n}}', '1') })).toBeVisible();
  // Publish waits for the photos as well.
  await expect(page.getByRole('button', { name: t('addListing.submit') })).toBeDisabled();
  release();
  await expect(page.getByText(t('errors.RATE_LIMITED'))).toBeVisible();
  await expect(page.getByText(t('web.sell.uploadFailed').replace('{{n}}', '1'))).toBeVisible();
  await page.getByRole('button', { name: t('web.sell.retryPhoto').replace('{{n}}', '1') }).click();
  await photosUploaded(page, 1);
  await expect(page.getByText(t('errors.RATE_LIMITED'))).toHaveCount(0);
  expect(calls).toBe(2);

  // Not a photo: refused before uploading, with a message.
  await addPhotos(page, [photo('not-a-photo.gif')]);
  await expect(page.getByText(t('web.sell.photoType'))).toBeVisible();
  await expect(page.getByTestId('sell-photo')).toHaveCount(1);

  // Five at most: the "Add Photo" tile goes at five.
  await addPhotos(page, [photo('toy-2.png'), photo('toy-3.png'), photo('toy-1.png'), photo('toy-2.png'), photo('toy-3.png')]);
  await expect(page.getByText(t('web.sell.photoLimit'))).toBeVisible();
  await photosUploaded(page, 5);
  await expect(page.getByRole('button', { name: t('addListing.addPhoto'), exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: t('addListing.removePhoto').replace('{{n}}', '1') }).click();
  await expect(page.getByTestId('sell-photo')).toHaveCount(4);
  await expect(page.getByRole('button', { name: t('addListing.addPhoto'), exact: true })).toBeVisible();
});

test('phone photos of any size go out small, upright and without where they were taken', async ({ page, lang, open, t, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await watchPhotos(page);
  await signUpNewCustomer(page, baseURL!, 'Sell Phone Photos');
  await open(`/${lang}/sell`);
  const large = await phonePhoto(page, 0.99);
  expect(large.length, 'larger than the server takes').toBeGreaterThan(10 * 1024 * 1024);
  const jpeg = { mimeType: 'image/jpeg', buffer: large };
  await addPhotos(page, [{ name: 'IMG_1.jpg', ...jpeg }, { name: 'IMG_2.jpg', ...jpeg }, { name: 'cut-out.png', mimeType: 'image/png', buffer: await cutOut(page) }]);
  await photosUploaded(page, 3);
  await expect(page.getByTestId('sell-photo').getByRole('alert')).toHaveCount(0);

  const sent = await sentPhotos(page);
  expect(sent).toMatchObject([
    { type: 'image/jpeg', size: [1200, 1600], top: 'red', bottom: 'blue', notes: false },
    { type: 'image/jpeg', size: [1200, 1600], top: 'red', bottom: 'blue', notes: false },
    { type: 'image/jpeg', size: [1600, 941], top: 'white', bottom: 'white', notes: false },
  ]);
  for (const one of sent) expect(one.bytes).toBeLessThan(1024 * 1024);
  // One at a time: five open together fill a phone's memory.
  expect(await savingAtOnce(page)).toBe(1);

  // One this browser can't make smaller, too large for the server: said so, not sent.
  await addPhotos(page, { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(page.getByTestId('sell-photo').nth(3).getByRole('alert')).toContainText(t('web.sell.photoTooBig'));
  expect(await sentPhotos(page)).toHaveLength(3);
});

test('a private browser that gives back noise instead of the drawn photo sends the photo whole', async ({ page, lang, open, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== 'computer-en', 'the same in every view');
  await watchPhotos(page);
  await page.addInitScript(() => {
    CanvasRenderingContext2D.prototype.getImageData = (_x, _y, width, height) => new ImageData(width, height);
  });
  await signUpNewCustomer(page, baseURL!, 'Sell Private');
  await open(`/${lang}/sell`);
  const whole = await phonePhoto(page);
  await addPhotos(page, { name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: whole });
  await photosUploaded(page, 1);
  expect(await sentPhotos(page)).toMatchObject([{ bytes: whole.length, size: [3000, 4000], notes: true }]);
});

test('leaving with unsaved work asks first', async ({ page, lang, open, t, baseURL }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  await signUpNewCustomer(page, baseURL!, 'Sell Leave');
  await open(`/${lang}/sell`);
  await page.getByLabel(t('addListing.title'), { exact: true }).fill('Half-written');

  const questions: string[] = [];
  page.once('dialog', dialog => {
    questions.push(dialog.message());
    void dialog.dismiss();
  });
  // The way out: the page's back button (on a computer too, in the plain row above the form).
  await page.getByRole('button', { name: t('common.back') }).click();
  await expect.poll(() => questions).toEqual([t('web.sell.leaveConfirm')]);
  await expect(page).toHaveURL(`/${lang}/sell`);
  await expect(page.getByLabel(t('addListing.title'), { exact: true })).toHaveValue('Half-written');
});
