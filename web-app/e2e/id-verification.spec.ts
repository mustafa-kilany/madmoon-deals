// W7.3 (DESIGN.md §6.10, W-D14) against the real API with SANAD_MODE=fake (the fake Sanad approves straight
// away and sends the person to the API's callback, which sends them back to the website, W1.5). Each test
// has a new account of its own, never verified:
// * From the account page: the consent points, "I agree", Sanad, and back on the ID page verified once;
//   the badge on the account page, on the person's listing and on its card in search.
// * Sanad not set up yet (SANAD_UNAVAILABLE, a mocked answer): the app's "coming soon", nothing else.
// * A check that's no longer valid (the API's real callback): back on the ID page with "expired", still
//   able to try again.
import { API_URL, expect, test } from './support/fixtures';
import { fitsScreen, listFixed, newSeller, sellerBrowser } from './support/offers';

test('consent, Sanad, and back verified: the badge on the account and on the person’s listings', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const person = await newSeller(request, 'Sanad Seller');
  const id = await listFixed(request, person.token, `sanad-${testInfo.project.name}`);
  const title = ((await (await request.get(`${API_URL}/listings/${id}`)).json()) as { title: Record<string, string> }).title[lang]!;
  const page = await sellerBrowser(browser, testInfo, baseURL!, person.email);

  await page.goto(`/${lang}/account`);
  await expect(page.getByText(t('profile.becomeVerified'))).toBeVisible({ timeout: 15_000 });
  await page.getByRole('link', { name: t('profile.addIdVerify') }).click();
  await expect(page).toHaveURL(`/${lang}/account/id`);
  await expect(page.getByRole('heading', { level: 1, name: t('screens.idVerification') })).toBeVisible();
  await expect(page.getByText(t('idVerification.secure'))).toBeVisible();

  // Nothing goes to Sanad before "I agree".
  const go = page.getByRole('button', { name: t('idVerification.withSanad') });
  await expect(go).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(go).toBeEnabled();
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W7.3-id-verification-${testInfo.project.name}.png`, fullPage: true });
  await go.click();

  // Sanad → the API → back here, with the outcome shown once and gone from the address.
  await expect(page.getByTestId('sanad-outcome')).toHaveAttribute('data-outcome', 'verified', { timeout: 15_000 });
  await expect(page.getByTestId('sanad-outcome')).toHaveText(t('idVerification.verified'));
  await expect(page).toHaveURL(`/${lang}/account/id`);
  await expect(page.getByText(t('profile.verifiedTitle'))).toBeVisible();
  await expect(go).toHaveCount(0);
  await page.screenshot({ path: `e2e/shots/W7.3-verified-${testInfo.project.name}.png`, fullPage: true });
  const me = (await (await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${person.token}` } })).json()) as { verified: boolean };
  expect(me.verified).toBe(true);

  // The badge wherever the app shows it.
  await page.goto(`/${lang}/account`);
  await expect(page.getByText(t('profile.verifiedTitle'))).toBeVisible({ timeout: 15_000 });
  await page.goto(`/${lang}/listing/${id}`);
  await expect(page.getByRole('img', { name: t('card.verified') })).toBeVisible();
  await page.goto(`/${lang}/search?q=${encodeURIComponent(title)}`);
  const card = page.getByRole('article').filter({ hasText: title });
  await expect(card.getByText(t('card.verified'), { exact: true })).toBeVisible();
  await page.context().close();
});

test('Sanad not set up yet: the app’s “coming soon”', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  const person = await newSeller(request, 'Sanad Soon');
  const page = await sellerBrowser(browser, testInfo, baseURL!, person.email);
  await page.route(`${API_URL}/me/id-verification/sanad`, route =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'SANAD_UNAVAILABLE', message: 'coming soon' } }) }),
  );
  await page.goto(`/${lang}/account/id`);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: t('idVerification.withSanad') }).click();
  await expect(page.getByRole('alert').filter({ hasText: t('errors.SANAD_UNAVAILABLE') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/account/id`);
  await page.screenshot({ path: `e2e/shots/W7.3-coming-soon-${testInfo.project.name}.png`, fullPage: true });
  await page.context().close();
});

test('a check that’s no longer valid comes back “expired”, and can be tried again', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  const person = await newSeller(request, 'Sanad Late');
  const page = await sellerBrowser(browser, testInfo, baseURL!, person.email);
  // Sanad answering for a check the API doesn't have (too old, or already used), started on the website.
  await page.goto(`${API_URL}/id-verification/sanad/callback?code=fake-2123456789&state=gone.web-${lang}`);
  await expect(page.getByTestId('sanad-outcome')).toHaveAttribute('data-outcome', 'expired', { timeout: 15_000 });
  await expect(page.getByTestId('sanad-outcome')).toHaveText(t('web.idVerification.outcome.expired'));
  await expect(page).toHaveURL(`/${lang}/account/id`);
  await expect(page.getByRole('button', { name: t('idVerification.withSanad') })).toBeVisible();
  await page.context().close();
});
