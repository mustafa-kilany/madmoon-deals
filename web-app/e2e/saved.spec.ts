// W5.1: saved items. The heart on the listing page and on cards, the Saved page newest first, gone at
// log-out, and a sold one marked as sold. Each test signs up a customer of its own through the API
// (BOARD §4.7); saved ids are kept in this browser (PLAN.md W-D18).
import type { Page } from '@playwright/test';
import { signUpNewCustomer } from './support/accounts';
import { API_URL, expect, test } from './support/fixtures';
import { listingTitle, sellToNewBuyer } from './support/saved';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

/** The listing page's heart: over the photo on a phone, beside the title on a computer. */
const pageHeart = (page: Page, name: string) => page.getByRole('button', { name }).locator('visible=true');

/**
 * Opens a page and waits until GET /me has said who this is. Still needed: in a new browser nobody was
 * signed in before, so there is no kept hint, and a heart pressed before /me answers does nothing.
 */
async function openSignedIn(page: Page, path: string) {
  const me = page.waitForResponse(answer => answer.url() === `${API_URL}/me` && answer.request().method() === 'GET');
  await page.goto(path);
  expect((await me).status(), 'GET /me').toBe(200);
  await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
}

async function saveOnListingPage(page: Page, lang: string, id: string, t: (key: string) => string) {
  await openSignedIn(page, `/${lang}/listing/${id}`);
  await pageHeart(page, t('card.save')).click();
  await expect(page.getByText(t('favorites.saved'))).toBeVisible();
  await expect(pageHeart(page, t('card.removeSaved'))).toHaveAttribute('aria-pressed', 'true');
}

test('save two listings, one on its page and one on a card: Saved shows them newest first, with the count', async ({ page, lang, open, t, shot, baseURL, request }) => {
  const [first, second] = await Promise.all([listingTitle(request, 'kids-0'), listingTitle(request, 'kids-3')]);
  await signUpNewCustomer(page, baseURL!, 'Huda');

  await saveOnListingPage(page, lang, 'kids-0', t);

  // Found by its exact title (search), so listings added to Kids in the same run can't push it off the page.
  await openSignedIn(page, `/${lang}/search?q=${encodeURIComponent(second[lang])}`);
  const card = page.getByRole('article').filter({ has: page.getByRole('link', { name: second[lang], exact: true }) });
  await card.getByRole('button', { name: t('card.save') }).click();
  await expect(card.getByRole('button', { name: t('card.removeSaved') })).toHaveAttribute('aria-pressed', 'true');

  await open(`/${lang}/saved`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('screens.saved'));
  await expect(page).toHaveTitle(`${t('screens.saved')} | ${t('common.appName')}`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.getByLabel(t('web.saved.count').replace('{{count}}', '2'))).toHaveText('2');
  const cards = page.getByRole('main').getByRole('article');
  await expect(cards.getByRole('heading', { level: 3 })).toHaveText([second[lang], first[lang]]);
  await expect(cards.first().getByRole('link', { name: second[lang], exact: true })).toHaveAttribute('href', `/${lang}/listing/kids-3`);
  await shot('W5.1-saved');

  // Unsaving on the page takes the card off at once, and it stays off after a reload.
  await cards.first().getByRole('button', { name: t('card.removeSaved') }).click();
  await expect(page.getByText(t('favorites.removed'))).toBeVisible();
  await expect(cards.getByRole('heading', { level: 3 })).toHaveText([first[lang]]);
  await open(`/${lang}/saved`);
  await expect(cards.getByRole('heading', { level: 3 })).toHaveText([first[lang]]);
});

test('log out and the saved items are gone: the next person in this browser starts empty', async ({ page, lang, open, t, shot, baseURL }) => {
  await signUpNewCustomer(page, baseURL!, 'Huda');
  await saveOnListingPage(page, lang, 'kids-0', t);
  await open(`/${lang}`);
  await expect(page.getByTestId('saved-count').locator('visible=true')).toHaveText('1');

  // Log out from the menu (the phone's Home header, the computer's top bar).
  await page.getByRole('button', { name: isPhone(page) ? t('home.openMenu') : t('web.frame.account') }).click();
  await page.getByRole('dialog').getByRole('button', { name: t('sidebar.logOut') }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByTestId('saved-count')).toHaveCount(0);

  // A guest is sent to sign in.
  await open(`/${lang}/saved`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=%2F${lang}%2Fsaved`);

  // Someone else signs in here: nothing saved, the app's empty view, a way to browse.
  await signUpNewCustomer(page, baseURL!, 'Sara');
  await open(`/${lang}/saved`);
  await expect(page.getByRole('heading', { name: t('saved.emptyTitle') })).toBeVisible();
  await expect(page.getByText(t('saved.emptyBody'))).toBeVisible();
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(0);
  await expect(page.getByLabel(t('web.saved.count').replace('{{count}}', '0'))).toHaveCount(0);
  await shot('W5.1-saved-empty');
  await page.getByRole('link', { name: t('saved.startBrowsing') }).click();
  await expect(page).toHaveURL(`/${lang}`);
});

test('a saved listing that has sold shows as sold', async ({ page, lang, t, shot, baseURL, request }, testInfo) => {
  // A phone in Arabic and a computer in English (PATTERNS.md §12): each sale signs the demo courier and
  // the admin in, and the test API allows 10 log-ins per email in 15 minutes.
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'two views are enough here');
  test.setTimeout(60_000);
  const title = await listingTitle(request, 'kids-2');
  await signUpNewCustomer(page, baseURL!, 'Huda');
  await saveOnListingPage(page, lang, 'kids-2', t);

  await sellToNewBuyer(request, 'kids-2');

  await page.goto(`/${lang}/saved`);
  const card = page.getByRole('main').getByRole('article');
  await expect(card).toHaveCount(1);
  await expect(card.getByRole('link', { name: `${title[lang]}, ${t('listing.sold')}` })).toHaveAttribute('href', `/${lang}/listing/kids-2`);
  await expect(card.getByText(t('listing.sold'), { exact: true })).toBeVisible();
  await shot('W5.1-saved-sold');
});
