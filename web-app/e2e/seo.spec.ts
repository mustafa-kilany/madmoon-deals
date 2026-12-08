// What Google and WhatsApp read (PLAN.md W3.6, PATTERNS.md §10): a listing's head in the view's
// language (title and price, description, canonical, both languages, Open Graph, Twitter's card, Product
// data), sent by the server; the head of every public page; /sitemap.xml (XML, absolute addresses, both
// languages, a new listing in it, a withdrawn one gone and a 404) and /robots.txt.
import { expect, test } from './support/fixtures';
import { SITE, getListing, jodText, listingStatus, publishListing, readHead, reserveForNewBuyer, sitemapLocs, withdraw } from './support/seo';

const LISTING = 'mobiles-0';

test('a listing’s head: title and price, description, both languages, Open Graph and Product data', async ({ page, request, lang, open, t }) => {
  const item = await getListing(request, LISTING);
  await open(`/${lang}/listing/${LISTING}`);
  const head = await readHead(page);
  const url = `${SITE}/${lang}/listing/${LISTING}`;

  // As the app writes a price: whole dinars bare, else three decimals.
  const amount = item.priceFils % 1000 === 0 ? String(item.priceFils / 1000) : jodText(item.priceFils);
  const price = `${amount} ${lang === 'ar' ? 'د.أ' : 'JOD'}`;
  expect(head.title).toBe(`${item.title[lang]} – ${price} | ${t('common.appName')}`);
  expect(head.description && item.description.replace(/\s+/g, ' ').startsWith(head.description)).toBe(true);
  expect(head.robots).toBeUndefined();
  expect(head.canonical).toBe(url);
  expect(head.alternates).toEqual({ ar: `${SITE}/ar/listing/${LISTING}`, en: `${SITE}/en/listing/${LISTING}`, 'x-default': `${SITE}/ar/listing/${LISTING}` });
  expect(head.og).toMatchObject({
    'og:title': head.title,
    'og:description': head.description,
    'og:image': item.imageUrls?.[0] ?? item.imageUrl,
    'og:url': url,
    'og:type': 'product',
    'og:locale': lang === 'ar' ? 'ar_JO' : 'en_US',
    'og:site_name': t('common.appName'),
  });
  expect(head.twitter['twitter:card']).toBe('summary_large_image');
  expect(head.jsonLd).toEqual([
    expect.objectContaining({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: item.title[lang],
      description: item.description,
      offers: expect.objectContaining({
        '@type': 'Offer',
        price: jodText(item.priceFils),
        priceCurrency: 'JOD',
        availability: 'https://schema.org/InStock',
        url,
      }),
    }),
  ]);

  // Sent by the server itself: a crawler that runs no script reads the same.
  const html = await (await page.request.get(`/${lang}/listing/${LISTING}`)).text();
  expect(html).toContain(`<link rel="canonical" href="${url}"/>`);
  expect(html).toContain('<script type="application/ld+json">');
  expect(html).toContain(`<meta property="og:image" content="${(item.imageUrls?.[0] ?? item.imageUrl).replace(/&/g, '&amp;')}"/>`);
});

test('every public page has its canonical address, both languages and Open Graph; search stays out of Google', async ({ page, lang, open, t }) => {
  for (const path of ['', '/refurbished', '/c/mobiles', '/auctions', '/legal/terms', '/legal/privacy', '/search?q=phone']) {
    await open(`/${lang}${path}`);
    const head = await readHead(page);
    expect(head.canonical, path).toBe(`${SITE}/${lang}${path}`);
    expect(head.alternates, path).toEqual({ ar: `${SITE}/ar${path}`, en: `${SITE}/en${path}`, 'x-default': `${SITE}/ar${path}` });
    expect(head.title, path).toContain(t('common.appName'));
    expect(head.description, path).toMatch(/\S/);
    expect(head.og['og:url'], path).toBe(head.canonical);
    expect(head.og['og:site_name'], path).toBe(t('common.appName'));
    expect(head.og['og:image'], path).toMatch(/^https?:\/\//);
    expect(head.og['og:type'], path).toBe('website');
    expect(head.twitter['twitter:card'], path).toBe('summary_large_image');
    expect(head.jsonLd, path).toEqual([]);
    expect(head.robots, path).toBe(path.startsWith('/search') ? 'noindex' : undefined);
  }
});

test('an auction is indexed too, with Product data at its current bid', async ({ page, request, lang, open, t }) => {
  const auction = await getListing(request, 'auction-mobiles');
  await open(`/${lang}/listing/auction-mobiles`);
  // With W5.3's live bid panel on the page, the head still holds.
  await expect(page.getByTestId('current-bid')).toBeVisible();
  await expect(page.getByRole('region', { name: t('auctionBidding.bidHistory') })).toBeVisible();
  const head = await readHead(page);
  expect(head.robots).toBeUndefined();
  expect(head.canonical).toBe(`${SITE}/${lang}/listing/auction-mobiles`);
  expect(head.jsonLd).toEqual([expect.objectContaining({ '@type': 'Product', offers: expect.objectContaining({ price: jodText(auction.priceFils) }) })]);
});

test('sitemap.xml: XML, absolute addresses in both languages; a new listing is in it, its head safe, a reserved one is not; withdrawn, it is gone and a 404', async ({ page, request, lang, open, t, allowProblem }) => {
  // A title with a script's end in it: the Product data must still hold it as text.
  const title = `Toy </script><b>train</b> ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const { listing, seller } = await publishListing(request, title);
  // Another of the test's own, paid for by a new buyer: reserved, so out of the sitemap.
  const { listing: reserved } = await publishListing(request, `Toy reserved ${Date.now().toString(36)}`);
  await reserveForNewBuyer(request, reserved.id);
  expect(await listingStatus(request, reserved.id)).toBe('reserved');

  await open(`/${lang}`); // somewhere to parse XML
  const answer = await page.request.get('/sitemap.xml');
  expect(answer.status()).toBe(200);
  expect(answer.headers()['content-type']).toContain('application/xml');
  expect(answer.headers()['cache-control']).toBe('public, max-age=600');
  const sitemap = await sitemapLocs(page, await answer.text());
  expect(sitemap.root).toBe('urlset');
  expect(sitemap.locs.length).toBeGreaterThan(10);
  for (const loc of sitemap.locs) expect(loc).toMatch(new RegExp(`^${SITE.replace(/[.]/g, '\\.')}/(ar|en)(/|$)`));
  expect(sitemap.alternates).toBe(sitemap.locs.length * 3);
  for (const l of ['ar', 'en']) {
    for (const path of ['', '/refurbished', '/auctions', '/c/mobiles', '/legal/terms', `/listing/${LISTING}`, `/listing/${listing.id}`]) {
      expect(sitemap.locs, `${l}${path}`).toContain(`${SITE}/${l}${path}`);
    }
  }
  // Nothing signed in, no search, nothing reserved. (The 503 when the API is down: sitemap.test.ts.)
  expect(sitemap.locs.filter(loc => /\/(account|saved|sell|orders|chats|checkout|search)\b/.test(loc))).toEqual([]);
  expect(sitemap.locs.filter(loc => loc.endsWith(`/listing/${reserved.id}`))).toEqual([]);

  await open(`/${lang}/listing/${listing.id}`);
  const head = await readHead(page);
  expect(head.jsonLd).toEqual([expect.objectContaining({ name: title })]);
  // Nothing of the title became an element.
  expect(await page.locator('head b').count()).toBe(0);

  await withdraw(request, listing.id, seller);
  allowProblem(/status of 404/); // the page's own answer, which Chrome prints
  const gone = await page.goto(`/${lang}/listing/${listing.id}`);
  expect(gone?.status()).toBe(404);
  await expect(page.getByText(t('web.notFound'))).toBeVisible();
  await expect(page.getByRole('link', { name: t('web.goHome') })).toHaveAttribute('href', `/${lang}`);
  // The 404's own search (on a phone too, where there is no top bar): Enter opens the search page.
  const search = page.getByRole('main').getByRole('searchbox', { name: t('search.label') });
  await expect(search).toBeVisible();
  await search.fill('train');
  await search.press('Enter');
  await expect(page).toHaveURL(`/${lang}/search?q=train`);
  const after = await sitemapLocs(page, await (await page.request.get('/sitemap.xml')).text());
  expect(after.locs).not.toContain(`${SITE}/${lang}/listing/${listing.id}`);
});

test('robots.txt keeps search and signed-in pages out and points at the sitemap', async ({ page }) => {
  const answer = await page.request.get('/robots.txt');
  expect(answer.status()).toBe(200);
  expect(answer.headers()['content-type']).toContain('text/plain');
  const text = await answer.text();
  expect(text).toMatch(/^User-agent: \*\nAllow: \/\n/);
  for (const l of ['ar', 'en']) {
    for (const path of ['search', 'account', 'saved', 'sell', 'orders', 'chats', 'checkout/', 'listing/*/offer']) {
      expect(text).toContain(`Disallow: /${l}/${path}\n`);
    }
  }
  expect(text).not.toMatch(/Disallow: \/(ar|en)\/(c|listing|auctions|refurbished|legal)\n/);
  expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});
