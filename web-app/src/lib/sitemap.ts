// /sitemap.xml and /robots.txt (PLAN.md W3.6, PATTERNS.md §10): what they hold, as text. The routes
// (routes/sitemap.ts, routes/robots.ts) read the API and answer with these.
//
// Each page is there in both languages, each address with its other language and x-default (→ ar)
// linked. Past 50,000 addresses in one file, /sitemap.xml becomes an index of several.
import type { CategoryId } from '@app/lib/types';
import { languages, type Lang } from '~/i18n';
import { urls } from './urls';

/** The most addresses one sitemap file may hold (sitemaps.org). */
export const MAX_ADDRESSES = 50_000;

/** A page in the sitemap: its address in either language, and when it last changed. */
export type SitemapPage = { at: (lang: Lang) => string; lastmod?: string };

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** The pages that are always there: Home, the store, auctions, each category, terms and privacy. */
export function fixedPages(categories: CategoryId[]): SitemapPage[] {
  return [
    { at: urls.home },
    { at: urls.refurbished },
    { at: urls.auctions },
    ...categories.map(id => ({ at: (l: Lang) => urls.category(l, id) })),
    { at: (l: Lang) => urls.legal(l, 'terms') },
    { at: (l: Lang) => urls.legal(l, 'privacy') },
  ];
}

export const listingPages = (listings: { id: string; updatedAt?: string }[]): SitemapPage[] =>
  listings.map(({ id, updatedAt }) => ({ at: (l: Lang) => urls.listing(l, id), lastmod: updatedAt }));

/** One sitemap file: each page twice (ar, en), each with both languages and x-default linked. */
export function urlSet(site: string, pages: SitemapPage[]): string {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
  for (const page of pages) {
    const links = [
      ...languages.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${xml(site + page.at(l))}"/>`),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${xml(site + page.at('ar'))}"/>`,
    ].join('');
    for (const lang of languages) {
      const lastmod = page.lastmod ? `<lastmod>${xml(page.lastmod)}</lastmod>` : '';
      lines.push(`<url><loc>${xml(site + page.at(lang))}</loc>${lastmod}${links}</url>`);
    }
  }
  lines.push('</urlset>', '');
  return lines.join('\n');
}

/** An index of sitemap files (`locs`: their absolute addresses). */
export function sitemapIndex(locs: string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...locs.map(loc => `<sitemap><loc>${xml(loc)}</loc></sitemap>`),
    '</sitemapindex>',
    '',
  ].join('\n');
}

/** How many listings one file of the index holds: each is two addresses. */
export const listingsPerFile = (max = MAX_ADDRESSES) => Math.floor(max / languages.length);

/**
 * /sitemap.xml: one file while everything fits, else an index: the fixed pages' file (`?part=pages`),
 * then the listings in files of `listingsPerFile`, each starting after the id that ends the one before
 * (`?part=listings&after=<id>`; the first has no `after`), as the API's sitemap pages by id.
 */
export function sitemapPlan(site: string, fixed: SitemapPage[], listingIds: string[], max = MAX_ADDRESSES): { index: string } | { whole: true } {
  if ((fixed.length + listingIds.length) * languages.length <= max) return { whole: true };
  const per = listingsPerFile(max);
  const locs = [`${site}/sitemap.xml?part=pages`];
  for (let start = 0; start < listingIds.length; start += per) {
    locs.push(`${site}/sitemap.xml?part=listings${start ? `&after=${encodeURIComponent(listingIds[start - 1]!)}` : ''}`);
  }
  return { index: sitemapIndex(locs) };
}

/** The paths only a signed-in person sees, in both languages, and search: robots.txt keeps crawlers out. */
export function disallowedPaths(): string[] {
  return languages.flatMap(l => [
    urls.search(l),
    urls.account(l),
    urls.saved(l),
    urls.makeOffer(l, '*'),
    urls.editListing(l, '*'),
    urls.chats(l),
    urls.checkout(l, ''),
    urls.orders(l),
    urls.sell(l),
    urls.sales(l),
    urls.notifications(l),
    urls.support(l),
    urls.report(l, { listing: '' }), // no choice: /<lang>/report
    urls.business(l), // W10: every page under it
  ]);
}

export function robotsTxt(site: string): string {
  return ['User-agent: *', 'Allow: /', ...disallowedPaths().map(p => `Disallow: ${p}`), '', `Sitemap: ${site}/sitemap.xml`, ''].join('\n');
}
