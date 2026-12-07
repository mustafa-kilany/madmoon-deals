// /sitemap.xml (PLAN.md W3.6, PATTERNS.md §10): the public pages and every listing a visitor can browse
// (the API's GET /sitemap/listings, W1.6), in both languages, on the site's own address. One file while
// it fits; past 50,000 addresses an index of files (?part=pages, ?part=listings&after=<id>).
import { api } from '~/api/client';
import { getCategories } from '~/features/catalog/api';
import { siteUrl } from '~/lib/seo';
import { fixedPages, listingPages, listingsPerFile, sitemapPlan, urlSet } from '~/lib/sitemap';
import type { Route } from './+types/sitemap';

type SitemapListing = { id: string; updatedAt: string };
type SitemapAnswer = { items: SitemapListing[]; nextCursor: string | null };

/** Listings by id, after `after`, until `limit` (or the end). */
async function readListings(after: string | undefined, limit: number): Promise<SitemapListing[]> {
  const listings: SitemapListing[] = [];
  let cursor = after;
  do {
    const page = await api.get<SitemapAnswer>(`/sitemap/listings?limit=5000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    listings.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && listings.length < limit);
  return listings.slice(0, limit);
}

const answer = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' },
  });

export async function loader({ request }: Route.LoaderArgs) {
  const site = siteUrl();
  const query = new URL(request.url).searchParams;
  const part = query.get('part');
  const after = query.get('after') ?? undefined;
  if ((part !== null && part !== 'pages' && part !== 'listings') || (after && after.length > 200)) return new Response('Not found', { status: 404 });
  try {
    if (part === 'listings') return answer(urlSet(site, listingPages(await readListings(after, listingsPerFile()))));
    const fixed = fixedPages((await getCategories()).map(c => c.id));
    if (part === 'pages') return answer(urlSet(site, fixed));
    const listings = await readListings(undefined, Infinity);
    const plan = sitemapPlan(site, fixed, listings.map(l => l.id));
    return answer('index' in plan ? plan.index : urlSet(site, [...fixed, ...listingPages(listings)]));
  } catch {
    // The API can't be reached: try again later, as a crawler understands it.
    return new Response('', { status: 503, headers: { 'Retry-After': '600' } });
  }
}
