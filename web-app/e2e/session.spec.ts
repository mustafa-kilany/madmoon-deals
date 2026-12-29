// W2.4: who's signed in, and the gate in front of signed-in pages.
import { expect, test } from './support/fixtures';

test('a guest opening a signed-in page is sent to sign-in, with the way back', async ({ page, lang, open }) => {
  await open(`/${lang}/orders`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=%2F${lang}%2Forders`);
});

test('the way back keeps the page’s search parameters', async ({ page, lang, open }) => {
  await open(`/${lang}/support?order=SA-1`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/support?order=SA-1`)}`);
});

test('someone signed in gets the page', async ({ page, lang, open, signIn, t }) => {
  await signIn();
  await open(`/${lang}/account/id`);
  await expect(page.getByRole('heading', { level: 1, name: t('screens.idVerification') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/account/id`);
});

test('every public address of the plan answers', async ({ page, lang }) => {
  for (const path of ['refurbished', 'search?q=x', 'c/mobiles', 'auctions', 'listing/mobiles-0', 'legal/terms', 'account/sign-in', 'account/email?mode=login', 'account/reset-password']) {
    const answer = await page.goto(`/${lang}/${path}`);
    expect(answer?.status(), path).toBe(200);
  }
});
