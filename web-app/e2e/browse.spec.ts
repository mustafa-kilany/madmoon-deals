// Categories, search and filters (PLAN.md W3.3): the listing browser keeps every choice in the address.
// Choosing a brand changes the address and the results, reloading that address gives the same results,
// Back undoes it; a minimum price above the maximum shows the app's message; "Show more" loads the next
// page; a category is indexed and a search isn't. On a phone the filters are the bottom sheet, on a
// computer the panel at the start.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { categoryName, listings, resultsText } from './support/browse';
import { API_URL, expect, test, waitUntilStarted } from './support/fixtures';

const CATEGORY = 'mobiles';

const isPhone = (project: string) => project.startsWith('phone');

/** The results line ("9 results"), wherever the view shows it. */
const results = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true });

/** The filters: the sheet on a phone (opened here), the panel on a computer. */
async function openFilters(page: Page, phone: boolean, t: (key: string) => string) {
  if (!phone) return page.getByRole('complementary', { name: t('filters.title') });
  await page.getByRole('button', { name: t('browse.filters') }).click();
  const sheet = page.getByRole('dialog', { name: t('filters.title') });
  await expect(sheet).toBeVisible();
  return sheet;
}

test('a category arrives whole from the server, indexed, and the browser asks for nothing again', async ({ page, lang, open, t, shot }) => {
  const listingReads: string[] = [];
  page.on('request', request => request.url().startsWith(`${API_URL}/listings`) && listingReads.push(request.url()));
  const expected = await listings(page.request, { category: CATEGORY });

  await open(`/${lang}/c/${CATEGORY}`);

  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(await categoryName(page, lang));
  await expect(results(page, resultsText(t, expected.total))).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(Math.min(expected.total, 20));
  await expect(page.getByRole('button', { name: new RegExp(`^${t('browse.all')}`) })).toHaveAttribute('aria-pressed', 'true');
  // Categories are for Google: no robots line keeps them out.
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  expect(listingReads).toEqual([]);
  await shot('W3.3-category');
});

test('an unknown category is a real 404', async ({ page, lang, allowProblem }) => {
  allowProblem(/status of 404/);
  const answer = await page.goto(`/${lang}/c/not-a-category`);
  expect(answer?.status()).toBe(404);
});

test('choosing a brand changes the address and the results; reloading gives the same; Back undoes it', async ({ page, lang, open, t }, testInfo) => {
  const phone = isPhone(testInfo.project.name);
  const all = await listings(page.request, { category: CATEGORY });
  const brand = all.facets.byCategory[CATEGORY]!.brands.find(() => true)!;
  const chosen = await listings(page.request, { category: CATEGORY, brands: brand });
  expect(chosen.total, 'the brand narrows the results').toBeLessThan(all.total);

  await open(`/${lang}/c/${CATEGORY}`);
  await expect(results(page, resultsText(t, all.total))).toBeVisible();

  const filters = await openFilters(page, phone, t);
  // The sheet as the phone shows it: the screen, not the whole page behind it.
  if (phone) await page.screenshot({ path: join(dirname(fileURLToPath(import.meta.url)), 'shots', `W3.3-filter-sheet-${testInfo.project.name}.png`) });
  await filters.getByRole('button', { name: brand, exact: true }).click();
  if (phone) {
    // The sheet asks the server for the count of its draft, then applies it.
    await filters.getByRole('button', { name: t('filters.showResults').replace('{{count}}', String(chosen.total)) }).click();
    await expect(filters).toBeHidden();
  }

  await expect(page).toHaveURL(`/${lang}/c/${CATEGORY}?brands=${encodeURIComponent(brand)}`);
  await expect(results(page, resultsText(t, chosen.total))).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(Math.min(chosen.total, 20));
  // Its removable chip.
  await expect(page.getByRole('button', { name: t('browse.remove').replace('{{label}}', brand) })).toBeVisible();
  const shown = await page.getByRole('article').evaluateAll(cards => cards.map(card => card.querySelector('a')?.getAttribute('href')));
  expect(shown).toEqual(chosen.items.slice(0, 20).map(item => `/${lang}/listing/${encodeURIComponent(item.id)}`));

  await page.reload();
  await waitUntilStarted(page);
  await expect(results(page, resultsText(t, chosen.total))).toBeVisible();
  expect(await page.getByRole('article').evaluateAll(cards => cards.map(card => card.querySelector('a')?.getAttribute('href')))).toEqual(shown);

  await page.goBack();
  await expect(page).toHaveURL(`/${lang}/c/${CATEGORY}`);
  await expect(results(page, resultsText(t, all.total))).toBeVisible();
});

test('a minimum price above the maximum shows the app’s message and applies nothing', async ({ page, lang, open, t }, testInfo) => {
  const phone = isPhone(testInfo.project.name);
  await open(`/${lang}/c/${CATEGORY}`);
  const filters = await openFilters(page, phone, t);

  await filters.getByRole('textbox', { name: t('filters.minimum') }).fill('500');
  await filters.getByRole('textbox', { name: t('filters.maximum') }).fill('100');
  await expect(filters.getByRole('alert')).toHaveText(t('filters.rangeError'));

  if (phone) {
    // "Show N results" can't be pressed while the range is wrong.
    const [before, after] = t('filters.showResults').split('{{count}}');
    await expect(filters.getByRole('button', { name: new RegExp(`^${before}\\d+${after}$`) })).toBeDisabled();
  } else {
    // The panel applies each change at once, but never a broken range.
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(`/${lang}/c/${CATEGORY}`);
    // Fixed, it applies after the pause, replacing the entry (typing doesn't fill the history).
    await filters.getByRole('textbox', { name: t('filters.maximum') }).fill('900');
    await expect(filters.getByRole('alert')).toBeHidden();
    await expect(page).toHaveURL(`/${lang}/c/${CATEGORY}?minPrice=500&maxPrice=900`);
    const expected = await listings(page.request, { category: CATEGORY, minPrice: '500000', maxPrice: '900000' });
    await expect(results(page, resultsText(t, expected.total))).toBeVisible();
    // Reset clears everything, typed prices that were never applied included.
    await filters.getByRole('textbox', { name: t('filters.maximum') }).fill('100');
    await expect(filters.getByRole('alert')).toBeVisible();
    await filters.getByRole('button', { name: t('filters.reset') }).click();
    await expect(page).toHaveURL(`/${lang}/c/${CATEGORY}`);
    await expect(filters.getByRole('textbox', { name: t('filters.minimum') })).toHaveValue('');
    await expect(filters.getByRole('textbox', { name: t('filters.maximum') })).toHaveValue('');
    await expect(filters.getByRole('alert')).toBeHidden();
  }
});

test('"Show more" loads the next page', async ({ page, lang, open, t }) => {
  // A search with more than one page of results (20), from the seeded listings.
  let q = '';
  let first;
  for (const word of ['a', 'e', 'o', 'i', 'n']) {
    first = await listings(page.request, { q: word });
    if (first.nextCursor) {
      q = word;
      break;
    }
  }
  expect(q, 'a search with more than one page').not.toBe('');

  await open(`/${lang}/search?q=${q}`);
  await expect(page.getByRole('article')).toHaveCount(20);
  // Pressed without scrolling to it (scrolling there loads the next page by itself, as the app).
  // The next page arrives from the API with its cursor. (Not an exact count: other specs, run at the
  // same time, may take listings off sale, e.g. W3.4's reserved and sold ones.)
  const next = page.waitForResponse(answer => answer.url().startsWith(`${API_URL}/listings?`) && answer.url().includes('cursor='));
  await page.getByRole('button', { name: t('web.showMore') }).dispatchEvent('click');
  const added = ((await (await next).json()) as { items: unknown[] }).items.length;
  expect(added).toBeGreaterThan(0);
  await expect(page.getByRole('article')).toHaveCount(20 + added);
});

test('search: shortcuts while empty, results as you type, the address follows without filling the history', async ({ page, lang, open, t, shot }, testInfo) => {
  test.skip(!isPhone(testInfo.project.name), 'on a computer the top bar’s field is the search (W3.1); the next test covers the page there');
  // Arrive from a category, so Back has somewhere to go.
  await open(`/${lang}/c/${CATEGORY}`);
  await open(`/${lang}/search`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const field = page.getByRole('searchbox', { name: t('search.label') });
  await expect(field).toBeFocused();
  await expect(page.getByRole('heading', { name: t('search.browseByCategory') })).toBeVisible();
  await expect(page.getByRole('link', { name: await categoryName(page, lang) })).toHaveAttribute('href', `/${lang}/c/${CATEGORY}`);
  await shot('W3.3-search');

  const expected = await listings(page.request, { q: 'iphone' });
  await field.pressSequentially('iphone', { delay: 30 });
  await expect(page).toHaveURL(`/${lang}/search?q=iphone`);
  await expect(results(page, resultsText(t, expected.total))).toBeVisible();
  await field.press('Enter');
  await shot('W3.3-search-results');

  // Typing replaced the entry each time: Back goes straight to the category.
  await page.goBack();
  await expect(page).toHaveURL(`/${lang}/c/${CATEGORY}`);

  // The search is kept in this browser's recent searches.
  await open(`/${lang}/search`);
  await page.getByRole('button', { name: 'iphone' }).click();
  await expect(page).toHaveURL(`/${lang}/search?q=iphone`);
  await expect(field).toHaveValue('iphone');
});

test('search on a computer: the page reads the address’s q, with the filters panel', async ({ page, lang, open, t }, testInfo) => {
  test.skip(isPhone(testInfo.project.name), 'the phone’s field is covered above');
  const expected = await listings(page.request, { q: 'iphone' });
  await open(`/${lang}/search?q=iphone`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('web.browse.resultsFor').replace('{{q}}', 'iphone'));
  // The page draws no field of its own: on a computer the top bar's field is the search, showing q.
  await expect(page.getByRole('main').getByRole('searchbox')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveValue('iphone');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(results(page, resultsText(t, expected.total))).toBeVisible();
  await expect(page.getByRole('complementary', { name: t('filters.title') })).toBeVisible();
});
