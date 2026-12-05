// The Certified Refurbished store (PLAN.md W3.2, DESIGN.md §6.4): its header, the type chips, the three
// promises, "Shop by brand" and the grid of the real refurbished listings, sent whole by the server
// (JavaScript off too). The choices are plain address parameters: shared, reloaded and gone Back from.
import { API_URL, expect, test } from './support/fixtures';
import { apiGet, blockedCategoryPhoto, nth, fill, pageWithoutScripts, type ListingPageDto } from './support/home';

// The category photos on the http test API (support/home.ts).
test.beforeEach(({ allowProblem }) => allowProblem(blockedCategoryPhoto));

const brandsOf = (page: ListingPageDto) => [...new Set(Object.values(page.facets.byCategory).flatMap(entry => entry.brands))];

test('the store shows the real refurbished listings, indexed, and asks for nothing twice', async ({ page, lang, open, t, shot }) => {
  const listingReads: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith(`${API_URL}/listings`)) listingReads.push(request.url());
  });
  const store = await apiGet<ListingPageDto>(page, '/listings?refurbished=true&sort=recommended');
  expect(store.total, 'the seeded store has listings').toBeGreaterThan(0);

  await open(`/${lang}/refurbished`);

  await expect(page).toHaveTitle(`${t('screens.refurbished')} | ${t('common.appName')}`);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('screens.refurbished'));
  await expect(page.getByText(t('refurbished.tagline'))).toBeVisible();
  await expect(page.getByText(t('refurbished.brandCertified'))).toBeVisible();

  // The types the store has, "All types" chosen.
  const types = page.getByRole('group', { name: t('filters.type') }).getByRole('button');
  await expect(types.first()).toHaveAccessibleName(t('browse.allTypes'));
  await expect(types.first()).toHaveAttribute('aria-pressed', 'true');
  // The brands the store has, in the API's order.
  await expect(page.getByRole('group', { name: t('filters.brand') }).getByRole('button')).toHaveText(brandsOf(store));

  await expect(page.getByText(fill(t(store.total === 1 ? 'browse.resultsOne' : 'browse.resultsMany'), { count: store.total }))).toBeVisible();
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(store.items.length);
  await expect(cards.first().getByRole('link', { name: nth(store.items, 0, 'refurbished listing').title[lang] })).toHaveAttribute('href', `/${lang}/listing/${nth(store.items, 0, 'refurbished listing').id}`);
  // The server's page seeded the browser's cache.
  expect(listingReads).toEqual([]);

  await shot('W3.2-refurbished');
});

test('the store shows its listings with JavaScript off, for the address’s choices too', async ({ browser, baseURL, viewport, lang }) => {
  const store = (await (await fetch(`${API_URL}/listings?refurbished=true&sort=recommended`)).json()) as ListingPageDto;
  const brand = nth(brandsOf(store), 0, 'brand');
  const chosen = (await (await fetch(`${API_URL}/listings?refurbished=true&brands=${encodeURIComponent(brand)}&sort=recommended`)).json()) as ListingPageDto;
  const { page, close } = await pageWithoutScripts(browser, baseURL!, viewport);
  try {
    await page.goto(`/${lang}/refurbished`);
    await expect(page.getByRole('link', { name: nth(store.items, 0, 'refurbished listing').title[lang] })).toBeVisible();
    await page.goto(`/${lang}/refurbished?brands=${encodeURIComponent(brand)}`);
    await expect(page.getByRole('article')).toHaveCount(chosen.items.length);
    await expect(page.getByRole('button', { name: brand, pressed: true })).toBeVisible();
  } finally {
    await close();
  }
});

test('choosing a brand changes the address and the results; reloading keeps them; Back undoes it', async ({ page, lang, open, t }) => {
  const store = await apiGet<ListingPageDto>(page, '/listings?refurbished=true&sort=recommended');
  const brand = nth(brandsOf(store), 0, 'brand');
  const chosen = await apiGet<ListingPageDto>(page, `/listings?refurbished=true&brands=${encodeURIComponent(brand)}&sort=recommended`);
  expect(chosen.total).toBeLessThan(store.total);
  const results = (n: number) => page.getByText(fill(t(n === 1 ? 'browse.resultsOne' : 'browse.resultsMany'), { count: n }));

  await open(`/${lang}/refurbished`);
  await page.getByRole('group', { name: t('filters.brand') }).getByRole('button', { name: brand }).click();

  await expect(page).toHaveURL(`/${lang}/refurbished?brands=${encodeURIComponent(brand)}`);
  await expect(results(chosen.total)).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(chosen.items.length);
  await expect(page.getByRole('button', { name: brand, pressed: true })).toBeVisible();

  await page.reload();
  await expect(results(chosen.total)).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(chosen.items.length);

  await page.goBack();
  await expect(page).toHaveURL(`/${lang}/refurbished`);
  await expect(results(store.total)).toBeVisible();
  await expect(page.getByRole('button', { name: brand, pressed: false })).toBeVisible();
});

test('a type chip narrows the store to that type, and "All types" brings everything back', async ({ page, lang, open, t }) => {
  const store = await apiGet<ListingPageDto>(page, '/listings?refurbished=true&sort=recommended');
  const type = nth(nth(Object.values(store.facets.byCategory), 0, 'category facet').types, 0, 'type');
  const chosen = await apiGet<ListingPageDto>(page, `/listings?refurbished=true&types=${type}&sort=recommended`);

  await open(`/${lang}/refurbished`);
  const chips = page.getByRole('group', { name: t('filters.type') }).getByRole('button');
  await chips.nth(1).click();

  await expect(page).toHaveURL(`/${lang}/refurbished?types=${type}`);
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(chips.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('article')).toHaveCount(chosen.items.length);

  await chips.first().click();
  await expect(page).toHaveURL(`/${lang}/refurbished`);
  await expect(page.getByRole('article')).toHaveCount(store.items.length);
});

test('a choice that matches nothing shows the app’s empty view, which clears it', async ({ page, lang, open, t }) => {
  await open(`/${lang}/refurbished?brands=NoSuchBrand`);
  await expect(page.getByRole('heading', { name: t('browse.noMatchingItems') })).toBeVisible();
  await page.getByRole('button', { name: t('browse.clearFilters') }).click();
  await expect(page).toHaveURL(`/${lang}/refurbished`);
  await expect(page.getByRole('article').first()).toBeVisible();
});

test('Home’s refurbished banner opens the store', async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  await page.getByRole('link', { name: `${t('screens.refurbished')}: ${t('refurbished.bannerTitle')}` }).click();
  await expect(page).toHaveURL(`/${lang}/refurbished`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('screens.refurbished'));
});
