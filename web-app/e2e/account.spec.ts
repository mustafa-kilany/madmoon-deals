// The account page (PLAN.md W4.4): a new name and city are still there after a reload; a picture uploads;
// the saved card is added and removed; unblock works; the copy of my data downloads as a JSON file;
// deleting an account with an open order shows the app's OPEN_ORDERS message, and without one ends the
// session; log out; a guest is sent to sign-in. Each test has a new customer of its own (BOARD §4.7).
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { signUpNewCustomer } from './support/accounts';
import { blockASeller, openAnOrder, whoAmI } from './support/account';
import { API_URL, expect, test } from './support/fixtures';
import { phonePhoto, sentPhotos, watchPhotos } from './support/phonePhoto';

type City = { id: string; name: { ar: string; en: string }; governorate?: { ar: string; en: string } };

/** The main journeys run in all four views, the rest on a phone in Arabic and a computer in English. */
const mainViewsOnly = (project: string) => project === 'phone-en' || project === 'computer-ar';

const isPhone = (project: string) => project.startsWith('phone');

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

/** The session hint this browser keeps (stores/session.ts: localStorage "session"), or null. */
const keptHint = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('session') ?? 'null') as { state?: { hint?: { name: string } | null } } | null)?.state?.hint ?? null);

test('the account page shows the person; a new name and city are still there after a reload', async ({ page, baseURL, lang, open, t, shot }) => {
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);

  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('screens.profile'));
  await expect(page.getByText('Rania Test', { exact: true })).toBeVisible();
  await expect(page.getByText(t('profile.becomeVerified'))).toBeVisible();
  await expect(page.getByText(t('profile.noListings'))).toBeVisible();
  await expect(page.getByText(t('profile.noBlocked'))).toBeVisible();
  await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);
  await shot('W4.4-account');

  // The name: a new one, saved with Enter.
  const name = page.getByRole('textbox', { name: t('auth.fullName') });
  await expect(name).toHaveValue('Rania Test');
  await name.fill('Rania Haddad');
  await name.press('Enter');
  await expect(toast(page, t('web.account.nameSaved'))).toBeVisible();

  // The city: another area, from the picker.
  const me = await whoAmI(page);
  const cities = (await (await page.request.get(`${API_URL}/cities`)).json()) as City[];
  const city = cities.filter(c => c.id !== me!.cityId).at(-1)!;
  await page.getByRole('button', { name: new RegExp(`^${escape(t('profile.city'))}`) }).click();
  const sheet = page.getByRole('dialog', { name: t('profile.city') });
  await sheet.getByRole('combobox').fill(city.name[lang]);
  await sheet.getByRole('option', { name: city.name[lang], exact: true }).first().click();
  await expect(sheet).toBeHidden();
  await expect.poll(async () => (await whoAmI(page))?.cityId, { message: 'the city is saved' }).toBe(city.id);

  await page.reload();
  await expect(page.getByRole('textbox', { name: t('auth.fullName') })).toHaveValue('Rania Haddad');
  await expect(page.getByText('Rania Haddad', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`^${escape(t('profile.city'))}: .*${escape(city.name[lang])}`) })).toBeVisible();
  expect((await whoAmI(page))?.name).toBe('Rania Haddad');
});

test('the auctions won and waiting for payment are at the top of the account page, each with Pay', async ({ page, request, baseURL, lang, open, t }) => {
  await signUpNewCustomer(page, baseURL!, 'Won Account');
  // A new customer has won nothing: the API's answer for one who has, as auctions.spec does.
  const won = await (await request.get(`${API_URL}/listings/auction-electronics`)).json();
  let asked = false;
  await page.route(`${API_URL}/me/auctions-won`, route => {
    asked = true;
    return route.fulfill({ json: [won] });
  });
  await open(`/${lang}/account`);
  const wins = page.getByRole('region', { name: t('web.auctions.won') });
  await expect(wins.getByText(t('auctionBidding.wonBanner'))).toBeVisible();
  await expect(wins.getByText(won.title[lang])).toBeVisible();
  await expect(wins.getByRole('link', { name: `${t('product.payNow')}: ${won.title[lang]}` })).toHaveAttribute('href', `/${lang}/checkout/auction-electronics`);
  expect(asked).toBe(true);
});

test('“List an Item” under My listings opens the sell form', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  await expect(page.getByText(t('profile.noListings'))).toBeVisible();
  const listings = page.getByRole('region', { name: t('profile.myListings') });
  await listings.getByRole('link', { name: t('screens.addListing') }).click();
  await expect(page).toHaveURL(`/${lang}/sell`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('screens.addListing'));
});

test('a name too short shows the app’s message under the field and saves nothing', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  const name = page.getByRole('textbox', { name: t('auth.fullName') });
  await name.fill(' ');
  await page.getByRole('region', { name: t('auth.fullName') }).getByRole('button', { name: t('profile.save'), exact: true }).click();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(t('validation.nameRequired'))).toBeVisible();
  expect((await whoAmI(page))?.name).toBe('Rania Test');
});

test('a picture from a phone goes out small and upright, and shows', async ({ page, baseURL, lang, open, t }, testInfo) => {
  await watchPhotos(page);
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  const before = (await whoAmI(page))!.avatarUrl;

  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: t('profile.changePhoto') }).click();
  await (await chooser).setFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) });

  await expect.poll(async () => (await whoAmI(page))?.avatarUrl, { message: 'the picture is saved' }).not.toBe(before);
  expect(await sentPhotos(page)).toMatchObject([{ size: [1200, 1600], top: 'red', bottom: 'blue' }]);
  const after = (await whoAmI(page))!.avatarUrl;
  expect(after).toMatch(/\/files\/avatars\/.+\.jpg$/);
  const picture = page.getByRole('main').locator(`img[src="${after}"]`);
  await expect(picture).toBeVisible();
  // It really arrived: the browser drew it.
  await expect.poll(() => picture.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  // The top bar's account button (a computer's) shows the new picture too, without a reload.
  if (!isPhone(testInfo.project.name)) {
    await expect(page.getByRole('banner').getByRole('button', { name: t('web.frame.account') }).locator('img')).toHaveAttribute('src', after);
  }
});

test('a file that isn’t a JPEG or PNG is refused before uploading', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  const uploads: string[] = [];
  page.on('request', request => request.url().endsWith('/me/avatar') && uploads.push(request.url()));
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: t('profile.changePhoto') }).click();
  await (await chooser).setFiles({ name: 'notes.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
  await expect(toast(page, t('web.account.photoTooBig'))).toBeVisible();
  expect(uploads).toEqual([]);
});

test('the saved card: added with a test card, still there after a reload, then removed', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  const cardCalls: string[] = [];
  page.on('request', request => request.url().endsWith('/me/payment-card') && cardCalls.push(request.postData() ?? ''));
  await open(`/${lang}/account`);

  const field = page.getByRole('textbox', { name: t('profile.cardNumber') });
  const save = page.getByRole('region', { name: t('profile.paymentCard') }).getByRole('button', { name: t('profile.save'), exact: true });
  await field.fill('4242 4242');
  await expect(page.getByText(t('validation.cardInvalid'))).toBeVisible();
  await expect(save).toBeDisabled();
  await field.fill('4242 4242 4242 4242');
  await save.click();

  await expect(page.getByText('•••• •••• •••• 4242')).toBeVisible();
  // Only the test token went to the API, never the number.
  expect(cardCalls).toEqual([JSON.stringify({ cardToken: 'mock_visa_4242' })]);
  await page.reload();
  await expect(page.getByText('•••• •••• •••• 4242')).toBeVisible();

  await page.getByRole('button', { name: t('web.account.removeCard').replace('{{last4}}', '4242') }).click();
  await expect(page.getByRole('textbox', { name: t('profile.cardNumber') })).toBeVisible();
  expect((await whoAmI(page))?.card).toBeUndefined();
});

test('unblocking a person takes them off the list', async ({ page, baseURL, lang, open, t }) => {
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  const name = await blockASeller(page, baseURL!);
  await open(`/${lang}/account`);

  const blocked = page.getByRole('region', { name: t('profile.blockedUsers') });
  await expect(blocked.getByText(name, { exact: true })).toBeVisible();
  await blocked.getByRole('button', { name: t('web.account.unblockName').replace('{{name}}', name) }).click();
  await expect(blocked.getByText(t('profile.noBlocked'))).toBeVisible();
  await expect(toast(page, t('web.account.unblocked').replace('{{name}}', name))).toBeVisible();
  expect(await (await page.request.get(`${API_URL}/me/blocked`)).json()).toEqual([]);
});

test('a copy of my data downloads as a JSON file', async ({ page, baseURL, lang, open, t }) => {
  const email = await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: t('profile.exportData') }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('madmoon-my-data.json');
  const data = JSON.parse(await readFile((await file.path())!, 'utf8')) as unknown;
  expect(JSON.stringify(data)).toContain(email);
  expect(JSON.stringify(data)).toContain('Rania Test');
  await expect(toast(page, t('web.account.dataDownloaded'))).toBeVisible();
});

test('deleting an account with an open order shows the app’s OPEN_ORDERS message and keeps it', async ({ page, baseURL, lang, open, t, allowProblem }, testInfo) => {
  allowProblem(/status of 409/); // the API's answer, which Chrome prints
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await openAnOrder(page, baseURL!, testInfo.project.name);
  await open(`/${lang}/account`);

  await page.getByRole('button', { name: t('profile.deleteAccount') }).click();
  const dialog = page.getByRole('dialog', { name: t('profile.deleteConfirmTitle') });
  await expect(dialog.getByText(t('profile.deleteConfirmBody'))).toBeVisible();
  await dialog.getByRole('button', { name: t('profile.deleteConfirm'), exact: true }).click();

  await expect(page.getByRole('alert').filter({ hasText: t('errors.OPEN_ORDERS') })).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(`/${lang}/account`);
  expect(await whoAmI(page), 'still signed in').not.toBeNull();
});

test('deleting an account without open orders ends the session', async ({ page, baseURL, lang, open, t, allowProblem }, testInfo) => {
  allowProblem(/status of 401/); // anything the page still had on its way when the session ended
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);

  await page.getByRole('button', { name: t('profile.deleteAccount') }).click();
  const dialog = page.getByRole('dialog', { name: t('profile.deleteConfirmTitle') });
  // Cancel first: nothing happens.
  await dialog.getByRole('button', { name: t('common.cancel') }).click();
  await expect(dialog).toBeHidden();
  expect(await whoAmI(page)).not.toBeNull();

  expect((await keptHint(page))?.name, 'the browser keeps who is signed in').toBe('Rania Test');

  await page.getByRole('button', { name: t('profile.deleteAccount') }).click();
  await dialog.getByRole('button', { name: t('profile.deleteConfirm'), exact: true }).click();
  await expect(page).toHaveURL(`/${lang}`);
  await expect(toast(page, t('profile.accountDeleted'))).toBeVisible();
  expect(await whoAmI(page), 'the session has ended').toBeNull();
  // Forgotten in this browser too: no kept hint, and the frame's menu is a guest's.
  await expect.poll(() => keptHint(page), { message: 'the kept session has no hint' }).toBeNull();
  const opener = isPhone(testInfo.project.name) ? t('home.openMenu') : t('web.frame.account');
  await page.getByRole('button', { name: opener }).click();
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('heading', { name: t('sidebar.guest') })).toBeVisible();
  await expect(menu.getByRole('link', { name: t('sidebar.signIn') })).toBeVisible();
  await page.keyboard.press('Escape');

  // The account page now asks a guest to sign in.
  await open(`/${lang}/account`);
  await expect(page).toHaveURL(new RegExp(`/${lang}/account/sign-in\\?next=`));
});

test('Log out goes home, signed out', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  await page.getByRole('button', { name: t('profile.logOut') }).click();
  await expect(page).toHaveURL(`/${lang}`);
  await expect.poll(() => whoAmI(page), { message: 'the session has ended' }).toBeNull();
});

test('Log out tells the API on the click itself', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  // Home's data is held back, so Home can't arrive: the request must not wait for it.
  let release!: () => void;
  const held = new Promise<void>(resolve => (release = resolve));
  await page.route(url => url.pathname.endsWith('.data'), async route => {
    await held;
    await route.continue();
  });
  const sent = page.waitForRequest(request => request.url() === `${API_URL}/auth/logout` && request.method() === 'POST', { timeout: 2_000 });
  await page.getByRole('button', { name: t('profile.logOut') }).click();
  try {
    await sent;
  } finally {
    release();
  }
  await expect(page).toHaveURL(`/${lang}`);
});

test('Log out then closing the tab at once still ends the session on the server', async ({ browser, page, baseURL, lang, open, t }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  // The same cookie, somewhere else (as if the site were opened again): signed in now, gone after.
  const again = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    expect((await again.request.get(`${API_URL}/me`)).status()).toBe(200);
    await page.getByRole('button', { name: t('profile.logOut') }).click();
    await page.close();
    await expect.poll(async () => (await again.request.get(`${API_URL}/me`)).status(), { timeout: 3_000 }).toBe(401);
  } finally {
    await again.close();
  }
});

test('a log-out the API didn’t get is tried again, then a message says so; this browser is signed out anyway', async ({ page, baseURL, lang, open, t, allowProblem }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  // The failed log-out, both tries, and nothing else: the fixture's line names the request; the
  // browser's own console line names no address, but only the log-out answers 503 here (mocked below).
  allowProblem(new RegExp(`^answer 503: POST ${escape(`${API_URL}/auth/logout`)}$`));
  allowProblem(/^console error: Failed to load resource: the server responded with a status of 503 \(Service Unavailable\)$/);
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  let tries = 0;
  await page.route(`${API_URL}/auth/logout`, route => {
    tries++;
    return route.fulfill({ status: 503, json: { error: { code: 'UNKNOWN', message: 'down' } } });
  });
  await page.getByRole('button', { name: t('profile.logOut') }).click();
  await expect(page).toHaveURL(`/${lang}`);
  await expect(page.getByRole('alert').filter({ hasText: t('web.frame.logOutFailed') })).toBeVisible();
  expect(tries).toBe(2);
  // Signed out in this browser all the same: a guest's Home, no kept hint, a guest's menu.
  await expect(page.getByRole('heading', { level: 1, name: t('home.welcome'), exact: true })).toHaveCount(1);
  await expect.poll(() => keptHint(page), { message: 'the kept session has no hint' }).toBeNull();
  const opener = isPhone(testInfo.project.name) ? t('home.openMenu') : t('web.frame.account');
  await page.getByRole('button', { name: opener }).click();
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('heading', { name: t('sidebar.guest') })).toBeVisible();
  await expect(menu.getByRole('link', { name: t('sidebar.signIn') })).toBeVisible();
});

test('the side menu’s Log out on the account page goes home, not to sign-in', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(isPhone(testInfo.project.name), 'the top bar’s account button opens the menu on a computer');
  await signUpNewCustomer(page, baseURL!, 'Rania Test');
  await open(`/${lang}/account`);
  await page.getByRole('button', { name: t('web.frame.account') }).click();
  await page.getByRole('dialog').getByRole('button', { name: t('sidebar.logOut') }).click();
  await expect(page).toHaveURL(`/${lang}`);
  await expect(page.getByRole('heading', { level: 1, name: t('home.welcome'), exact: true })).toHaveCount(1);
  await expect.poll(() => whoAmI(page), { message: 'the session has ended' }).toBeNull();
  // Still Home a moment later: nothing sends the person on to sign-in.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`/${lang}`);
});

test('a guest is sent to sign-in, and comes back here afterwards', async ({ page, lang, open }, testInfo) => {
  test.skip(mainViewsOnly(testInfo.project.name), 'phone-ar and computer-en');
  await open(`/${lang}/account`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/account`)}`);
});
