// W2.4: who's signed in, and the gate in front of signed-in pages.
import { blockedCategoryPhoto } from './support/browse';
import { expect, test } from './support/fixtures';

test('a guest opening a signed-in page is sent to sign-in, with the way back', async ({ page, lang, open }) => {
  await open(`/${lang}/orders`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=%2F${lang}%2Forders`);
});

test('the way back keeps the page’s search parameters', async ({ page, lang, open }) => {
  await open(`/${lang}/support?order=SA-1`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/support?order=SA-1`)}`);
});

test('someone signed in gets the page (coming soon for now)', async ({ page, lang, open, signIn, t }) => {
  await signIn();
  await open(`/${lang}/orders`);
  await expect(page.getByRole('heading', { name: t('common.comingSoon') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/orders`);
});

test('every address of the plan answers: nothing is a broken link while the website is built', async ({ page, lang, t, allowProblem }) => {
  // Search and the category pages show the category photos, which the test API serves over plain http
  // and the site's security policy blocks (e2e/support/browse.ts, W3.3); only those messages pass.
  allowProblem(blockedCategoryPhoto);
  for (const path of ['refurbished', 'search?q=x', 'c/mobiles', 'auctions', 'listing/mobiles-0', 'legal/terms', 'account/sign-in', 'account/email?mode=login', 'account/reset-password']) {
    const answer = await page.goto(`/${lang}/${path}`);
    expect(answer?.status(), path).toBe(200);
    // A page still "coming soon" stays out of Google. Once its task builds it, that page's own spec
    // checks its robots line (public pages are indexed; searches stay noindex).
    if (await page.getByRole('heading', { name: t('common.comingSoon') }).isVisible()) {
      await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute('content', 'noindex');
    }
  }
});
