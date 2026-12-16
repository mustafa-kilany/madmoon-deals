// Home (PLAN.md W3.2, DESIGN.md §6.1, the owner's fuller Home of 2026-12-16): the search pill, the
// category tiles, the refurbished banner, the live auctions ending soonest, recently viewed and the
// recommended listings, all from the real catalog, sent whole by the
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

  // Every category, as a link to its page: on a phone two rows that scroll sideways (so 11 in the first),
  // on a computer two rows of 11 (the owner, 2026-12-16).
  const tiles = page.getByRole('navigation', { name: t('web.home.categories') }).getByRole('link');
  await expect(tiles).toHaveCount(categories.length);
  for (const [i, category] of categories.entries()) {
    await expect(tiles.nth(i)).toHaveAccessibleName(category.name[lang]);
    await expect(tiles.nth(i)).toHaveAttribute('href', `/${lang}/c/${category.id}`);
  }
  const tops = await tiles.evaluateAll(links => links.map(link => Math.round(link.getBoundingClientRect().top)));
  expect(tops.filter(top => top === tops[0])).toHaveLength(isMobile ? Math.ceil(categories.length / 2) : 11);
  if (!isMobile) expect(new Set(tops).size).toBe(Math.ceil(categories.length / 11));

  // The refurbished banner opens the store.
  await expect(page.getByRole('link', { name: `${t('screens.refurbished')}: ${t('refurbished.bannerTitle')}` })).toHaveAttribute(
    'href',
    `/${lang}/refurbished`,
  );
  // Beside it, Sell's card opens the sell page (on a computer the top bar has no Sell).
  await expect(page.getByRole('link', { name: `${t('tabs.sell')}: ${t('web.home.sellTitle')}` })).toHaveAttribute('href', `/${lang}/sell`);

  // Live auctions, soonest ending first, as cards with "See all": 5 on a 1280 px computer, a sideways row on a phone.
  const auctions = page.getByRole('region', { name: t('home.liveAuctions') });
  await expect(auctions.getByRole('link', { name: t('web.home.browseAll') })).toHaveAttribute('href', `/${lang}/auctions`);
  const auctionCards = auctions.getByRole('article');
  await expect(auctionCards.first().getByRole('heading', { level: 3, name: soonest.title[lang] })).toBeVisible();
  await expect(auctionCards.first().getByRole('link', { name: soonest.title[lang], exact: true })).toHaveAttribute(
    'href',
    `/${lang}/listing/${soonest.id}`,
  );
  if (!isMobile) await expect(auctionCards.locator('visible=true')).toHaveCount(5);

  // Recommended: fixed-price listings, two rows of 5 on a 1280 px computer, with "See all" to the search page.
  const recommended = page.getByRole('region', { name: t('web.home.recommended') });
  await expect(recommended.getByRole('link', { name: t('web.home.browseAll') })).toHaveAttribute('href', `/${lang}/search`);
  await expect(recommended.getByRole('article')).toHaveCount(10);
  await expect(recommended.getByText(t('card.buyNow'), { exact: true })).toHaveCount(10);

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

test("a card's photo stays square whatever the photo's shape", async ({ page, lang, open }) => {
  // Medical & Mobility's demo listings include a portrait photo (the wheelchair with a cushion).
  await open(`/${lang}/c/medical`);
  const photos = page.getByRole('article').locator('img');
  await expect(photos.first()).toBeVisible();
  await expect.poll(() => photos.evaluateAll(images => images.every(image => (image as HTMLImageElement).complete))).toBe(true);
  const boxes = await photos.evaluateAll(images =>
    images.map(image => {
      const img = image as HTMLImageElement;
      const box = img.parentElement!.getBoundingClientRect();
      return { portrait: img.naturalHeight > img.naturalWidth, width: Math.round(box.width), height: Math.round(box.height) };
    }),
  );
  expect(boxes.some(box => box.portrait), 'a portrait photo among them').toBe(true);
  for (const box of boxes) expect(Math.abs(box.height - box.width)).toBeLessThanOrEqual(1);
});

test("Home's Sell and refurbished cards turn over on hover on a computer, never on a phone", async ({ page, lang, open, t, isMobile }) => {
  await open(`/${lang}`);
  const cards = [
    { id: 'sell-card', back: t('web.home.sellBack') },
    { id: 'refurbished-card', back: t('web.home.refurbishedBack') },
  ];
  for (const { id, back } of cards) {
    const card = page.getByTestId(id);
    const flip = card.locator('[data-flip]');
    // The back's line is there for the eye, not for screen readers (the link has its own name).
    await expect(card.getByText(back, { exact: true })).toHaveCount(1);
    await card.hover();
    // rotateY(180deg) comes back as matrix3d(-1, …); a phone has no hover, so its card stays as it is.
    await expect.poll(() => flip.evaluate(element => getComputedStyle(element).transform)).toMatch(isMobile ? /^none$/ : /^matrix3d\(-1,/);
    // Only the card under the pointer turns.
    const other = page.getByTestId(cards.find(c => c.id !== id)!.id).locator('[data-flip]');
    expect(await other.evaluate(element => getComputedStyle(element).transform)).toBe('none');
    await page.mouse.move(0, 0);
    await expect.poll(() => flip.evaluate(element => getComputedStyle(element).transform)).toMatch(/^(none|matrix3d\(1,)/);
  }
  if (isMobile) return;
  // Straight from one card to the other: the first turns back and stays back, the second turns.
  const transform = (id: string) => page.getByTestId(id).locator('[data-flip]').evaluate(element => getComputedStyle(element).transform);
  await page.getByTestId('sell-card').hover();
  await expect.poll(() => transform('sell-card')).toMatch(/^matrix3d\(-1,/);
  await page.getByTestId('refurbished-card').hover();
  await expect.poll(() => transform('refurbished-card')).toMatch(/^matrix3d\(-1,/);
  await expect.poll(() => transform('sell-card')).toBe('none');
});

test("Home's auction cards page through their photos without leaving Home", async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  const auctions = page.getByRole('region', { name: t('home.liveAuctions') });
  const next = page.getByRole('button', { name: t('web.home.nextPhoto') });
  // A demo auction with more than one photo (frontend/src/services/mock/catalog.ts, auctionPhotos).
  // Visible: a computer shows the first 5 (the iMac's ends 50 minutes after the seed, second after the iPhone).
  const card = auctions.getByRole('article').filter({ has: next, visible: true }).first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  const photo = card.locator('img').first();
  const first = await photo.getAttribute('src');
  await card.getByRole('button', { name: t('web.home.nextPhoto') }).click();
  await expect(photo).not.toHaveAttribute('src', first!);
  await expect(page).toHaveURL(new RegExp(`/${lang}/?$`));
  await card.getByRole('button', { name: t('web.home.previousPhoto') }).click();
  await expect(photo).toHaveAttribute('src', first!);
});
