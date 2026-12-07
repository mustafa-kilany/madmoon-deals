// /sitemap.xml and /robots.txt (PLAN.md W3.6, PATTERNS.md §10).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '~/api/client';
import { loader } from '~/routes/sitemap';
import { disallowedPaths, fixedPages, listingPages, listingsPerFile, robotsTxt, sitemapPlan, urlSet } from './sitemap';

// The route reads the API through api.get: answered here.
const get = vi.hoisted(() => vi.fn());
vi.mock('~/api/client', async original => ({ ...(await original<object>()), api: { get } }));


const SITE = 'https://madmoondeals.com';

describe('the sitemap', () => {
  const xml = urlSet(SITE, [...fixedPages(['mobiles']), ...listingPages([{ id: 'a&b', updatedAt: '2026-12-01T10:00:00.000Z' }])]);
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);

  it('has every fixed page and listing in both languages, absolute', () => {
    expect(locs).toEqual(
      ['', '/refurbished', '/auctions', '/c/mobiles', '/legal/terms', '/legal/privacy', '/listing/a%26b'].flatMap(p => [`${SITE}/ar${p}`, `${SITE}/en${p}`]),
    );
    expect(xml).toContain('<lastmod>2026-12-01T10:00:00.000Z</lastmod>');
  });

  it('links each address to both languages and x-default (Arabic)', () => {
    const first = /<url>.*?<\/url>/.exec(xml)![0];
    expect(first).toContain(`hreflang="ar" href="${SITE}/ar"`);
    expect(first).toContain(`hreflang="en" href="${SITE}/en"`);
    expect(first).toContain(`hreflang="x-default" href="${SITE}/ar"`);
  });

  it('is one file while it fits, an index of parts past the limit', () => {
    expect(sitemapPlan(SITE, fixedPages([]), ['a', 'b'], 14)).toEqual({ whole: true }); // (5 pages + 2 listings) × 2
    expect(listingsPerFile(10)).toBe(5);
    const plan = sitemapPlan(SITE, fixedPages([]), ['a', 'b', 'c', 'd', 'e', 'f', 'g'], 10);
    if (!('index' in plan)) throw new Error('expected an index');
    expect([...plan.index.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1])).toEqual([
      `${SITE}/sitemap.xml?part=pages`,
      `${SITE}/sitemap.xml?part=listings`,
      `${SITE}/sitemap.xml?part=listings&amp;after=e`,
    ]);
  });
});

describe('robots.txt', () => {
  const text = robotsTxt(SITE);

  it('allows all, keeps out search and the signed-in pages in both languages, and points at the sitemap', () => {
    expect(text).toMatch(/^User-agent: \*\nAllow: \/\n/);
    for (const path of ['/ar/search', '/en/search', '/ar/account', '/en/saved', '/ar/listing/*/offer', '/en/listing/*/edit', '/ar/checkout/', '/en/orders', '/ar/sell', '/en/sales', '/ar/chats', '/ar/notifications', '/en/support', '/ar/report']) {
      expect(text).toContain(`Disallow: ${path}\n`);
    }
    expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });

  it('never keeps out a public page', () => {
    for (const path of disallowedPaths()) {
      expect(['/ar', '/ar/refurbished', '/ar/auctions', '/ar/c/', '/ar/listing/x', '/ar/legal/'].some(p => p.startsWith(path))).toBe(false);
    }
  });
});

describe('the /sitemap.xml route', () => {
  afterEach(() => get.mockReset());
  const ask = (query = '') => loader({ request: new Request(`http://site.test/sitemap.xml${query}`) } as Parameters<typeof loader>[0]);

  it('reads every page of the API’s listings and answers XML, kept 10 minutes like the API’s', async () => {
    get.mockImplementation(async (path: string) => {
      if (path === '/categories') return [];
      if (path === '/sitemap/listings?limit=5000') return { items: [{ id: 'a', updatedAt: '2026-12-01T00:00:00.000Z' }], nextCursor: 'a' };
      if (path === '/sitemap/listings?limit=5000&cursor=a') return { items: [{ id: 'b', updatedAt: '2026-12-02T00:00:00.000Z' }], nextCursor: null };
      throw new Error(`unexpected ${path}`);
    });
    const answer = await ask();
    expect(answer.status).toBe(200);
    expect(answer.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(answer.headers.get('Cache-Control')).toBe('public, max-age=600');
    const xml = await answer.text();
    expect(xml).toContain('/ar/listing/a</loc>');
    expect(xml).toContain('/en/listing/b</loc>');
  });

  it('answers 503 with Retry-After when the API can’t be reached, and 404 for an unknown part', async () => {
    get.mockRejectedValue(new ApiError('NETWORK'));
    const down = await ask();
    expect(down.status).toBe(503);
    expect(down.headers.get('Retry-After')).toBe('600');
    expect((await ask('?part=listings')).status).toBe(503);
    expect((await ask('?part=nope')).status).toBe(404);
  });
});
