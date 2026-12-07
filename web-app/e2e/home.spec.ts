// Home (PLAN.md W3.2, DESIGN.md §6.1): the search pill, the category tiles, the refurbished banner,
// recently viewed and the soonest-ending live auction, all from the real catalog, sent whole by the
// server (JavaScript off too). Home's header and its greeting h1 are the frame's (W3.1), so this spec
// doesn't look for an h1.
import { API_URL, BUYER, expect, test } from './support/fixtures';
import { apiGet, nth, layoutShift, pageWithoutScripts, seedRecentlyViewed, watchLayoutShift, type ListingDto, type ListingPageDto } from './support/home';

type CategoryDto = { id: string; name: { ar: string; en: string } };

test('Home starts in its language with the real catalog, indexed, and asks for nothing twice', async ({ page, lang, open, t, shot, isMobile }) => {
  const listingReads: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith(`${API_URL}/listings`) || request.url().startsWith(`${API_URL}/categories`)) listingReads.push(request.url());
  });
  const categories = await apiGet<CategoryDto[]>(page, '/categories');
  // Home shows the soonest-ending auction. bidding.spec's own auction is that for a few seconds before
  // it closes: read it before and after Home is made, and make Home again if it changed meanwhile.
  const soonestNow = async () => nth((await apiGet<ListingPageDto>(page, '/listings?format=auction&sort=ending_soon')).items, 0, 'live auction');
  let soonest!: ListingDto;
  await expect(async () => {
    const before = await soonestNow();
    await open(`/${lang}`);
    expect((await soonestNow()).id, 'the soonest-ending auction while Home was made').toBe(before.id);
    soonest = before;
  }).toPass({ timeout: 30_000 });

  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  await expect(page).toHaveTitle(t('common.appName'));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', t('web.home.description'));
  // Home is for Google: no noindex.
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);

  // The search pill on a phone only: on a computer the top bar's field is the search (W3.1).
  const pill = page.getByRole('link', { name: t('home.searchPlaceholder') });
  if (isMobile) await expect(pill).toHaveAttribute('href', `/${lang}/search`);
  else await expect(pill).toBeHidden();

  // Every category, as a link to its page, four in a row on a phone and eight on a computer.
  const tiles = page.getByRole('navigation', { name: t('web.home.categories') }).getByRole('link');
  await expect(tiles).toHaveCount(categories.length);
  for (const [i, category] of categories.entries()) {
    await expect(tiles.nth(i)).toHaveAccessibleName(category.name[lang]);
    await expect(tiles.nth(i)).toHaveAttribute('href', `/${lang}/c/${category.id}`);
  }
  const tops = await tiles.evaluateAll(links => links.map(link => Math.round(link.getBoundingClientRect().top)));
  expect(tops.filter(top => top === tops[0])).toHaveLength(isMobile ? 4 : 8);

  // The refurbished banner opens the store.
  await expect(page.getByRole('link', { name: `${t('screens.refurbished')}: ${t('refurbished.bannerTitle')}` })).toHaveAttribute(
    'href',
    `/${lang}/refurbished`,
  );

  // The soonest-ending live auction, with "See all".
  await expect(page.getByRole('heading', { level: 2, name: t('home.liveAuctions') })).toBeVisible();
  await expect(page.getByRole('link', { name: t('home.seeAll') })).toHaveAttribute('href', `/${lang}/auctions`);
  await expect(page.getByRole('heading', { level: 3, name: soonest.title[lang] })).toBeVisible();
  await expect(page.getByRole('link', { name: `${t('card.bidNow')}: ${soonest.title[lang]}` })).toHaveAttribute(
    'href',
    `/${lang}/listing/${soonest.id}`,
  );

  // Nothing opened yet in this browser: no "Recently viewed".
  await expect(page.getByRole('heading', { name: t('home.recentlyViewed') })).toHaveCount(0);
  // The server's data seeded the browser's cache: nothing is asked for again (W2.2).
  expect(listingReads).toEqual([]);

  await shot('W3.2-home');
});

test('Home shows the real catalog with JavaScript off', async ({ browser, baseURL, viewport, lang, t }) => {
  const soonestNow = async () => nth(((await (await fetch(`${API_URL}/listings?format=auction&sort=ending_soon`)).json()) as ListingPageDto).items, 0, 'live auction');
  const categories = await (await fetch(`${API_URL}/categories`)).json() as CategoryDto[];
  const { page, close } = await pageWithoutScripts(browser, baseURL!, viewport);
  try {
    // The soonest-ending auction, read before and after the page is made (bidding.spec's own auction is
    // the soonest for a few seconds before it closes).
    let soonest!: ListingDto;
    await expect(async () => {
      const before = await soonestNow();
      await page.goto(`/${lang}`);
      expect((await soonestNow()).id, 'the soonest-ending auction while Home was made').toBe(before.id);
      soonest = before;
    }).toPass({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: nth(categories, 0, 'category').name[lang], exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: soonest.title[lang] })).toBeVisible();
    await expect(page.getByRole('link', { name: `${t('screens.refurbished')}: ${t('refurbished.bannerTitle')}` })).toBeVisible();
  } finally {
    await close();
  }
});

test('a category tile opens its category', async ({ page, lang, open }) => {
  const category = nth(await apiGet<CategoryDto[]>(page, '/categories'), 0, 'category');
  await open(`/${lang}`);
  await page.getByRole('link', { name: category.name[lang], exact: true }).click();
  await expect(page).toHaveURL(`/${lang}/c/${category.id}`);
});

test('listings opened before show in Recently viewed, newest first, and the page doesn’t jump when they arrive', async ({ page, lang, open, t, shot }) => {
  const { items } = await apiGet<ListingPageDto>(page, '/listings?format=fixed');
  const newest = nth(items, 0, 'listing');
  const older = nth(items, 1, 'listing');
  await seedRecentlyViewed(page, [newest.id, older.id]);
  await watchLayoutShift(page);

  await open(`/${lang}`);

  const section = page.getByRole('region', { name: t('home.recentlyViewed') });
  const cards = section.getByRole('link');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toHaveAccessibleName(newest.title[lang]);
  await expect(cards.nth(0)).toHaveAttribute('href', `/${lang}/listing/${newest.id}`);
  await expect(cards.nth(1)).toHaveAccessibleName(older.title[lang]);
  // The layout moves less than 0.1 (Google's "good") from the first paint to the filled-in page.
  expect(await layoutShift(page)).toBeLessThan(0.1);

  await shot('W3.2-home-recent');
});

test('the sign-in helper gives the browser the website’s session', async ({ page, signIn }) => {
  await signIn();
  const me = await page.request.get(`${API_URL}/me`);
  expect(me.status()).toBe(200);
  expect((await me.json()).email).toBe(BUYER);
});
