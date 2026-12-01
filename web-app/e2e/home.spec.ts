// The first browser test (PLAN.md W2.3): the home page starts in the four views with the right
// language and direction and nothing wrong in the console. The home page itself comes in W3.2.
import { API_URL, BUYER, expect, test } from './support/fixtures';

test('the home page starts in its language, the right way round, with nothing wrong', async ({ page, lang, open, t, shot }) => {
  const listingReads: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith(`${API_URL}/listings`)) listingReads.push(request.url());
  });

  await open(`/${lang}`);

  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  await expect(page).toHaveTitle(t('common.appName'));
  await expect(page.getByRole('heading', { level: 1, name: t('common.appName') })).toBeVisible();
  await expect(page.getByTestId('listings').getByRole('listitem')).toHaveCount(8);
  // The server's listings seeded the browser's cache: nothing is asked for again (W2.2).
  expect(listingReads).toEqual([]);

  await shot('W2.3-home');
});

test('the language switch opens the same page in the other language', async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  await page.getByRole('link', { name: t('web.otherLanguage') }).click();
  const other = lang === 'ar' ? 'en' : 'ar';
  await expect(page).toHaveURL(new RegExp(`/${other}$`));
  await expect(page.locator('html')).toHaveAttribute('lang', other);
});

test('the sign-in helper gives the browser the website’s session', async ({ page, signIn }) => {
  await signIn();
  const me = await page.request.get(`${API_URL}/me`);
  expect(me.status()).toBe(200);
  expect((await me.json()).email).toBe(BUYER);
});
