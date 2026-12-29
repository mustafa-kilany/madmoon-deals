// What Google, WhatsApp and the rest read in a page's head (PLAN.md W3.6, PATTERNS.md §10): the title,
// description, canonical address, both languages linked, Open Graph and Twitter's card, noindex, and a
// listing's Product data (JSON-LD). Every public route's `meta` is `seo({...})`.
//
// The site's own address (PUBLIC_SITE_URL, https://madmoondeals.com at launch) is read on the website's
// server only: each public loader hands it to `meta` (`withSite`), so the server and the browser draw the
// same head (no hydration mismatch) and the browser never needs the setting.
import type { MetaDescriptor } from 'react-router';
import logoUrl from '@app-assets/logo/madmoon-logo-1024.png?url';
import { formatJOD } from '@app/lib/money';
import type { Condition, Item } from '@app/lib/types';
import { i18nFor, type Lang } from '~/i18n';

/** Where the site is when PUBLIC_SITE_URL isn't set: the development server. */
export const DEFAULT_SITE_URL = 'http://localhost:5175';

/** The site's own address, without a trailing slash. On the server only (a loader). */
export function siteUrl(): string {
  const set = typeof process === 'undefined' ? undefined : process.env.PUBLIC_SITE_URL?.trim();
  return (set || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

/** A loader's data plus the site's address, for `meta`. */
export async function withSite<T extends object>(data: T | Promise<T>): Promise<T & { site: string }> {
  return { ...(await data), site: siteUrl() };
}

/** `url` made absolute on the site (photos from the API are absolute already). */
export const absolute = (url: string, site: string) => (/^https?:\/\//i.test(url) ? url : `${site}${url.startsWith('/') ? '' : '/'}${url}`);

const ogLocale: Record<Lang, string> = { ar: 'ar_JO', en: 'en_US' };

export type SeoInput = {
  lang: Lang;
  /** The site's address (`withSite`). */
  site: string;
  /** The page's address in either language, from lib/urls.ts: `l => urls.listing(l, id)`. */
  at: (lang: Lang) => string;
  /** The page's own title; the site's name is added. None: the site's name alone (Home). */
  title?: string;
  /** None: the site's own description. */
  description?: string;
  /** A photo for the preview; none: the logo. */
  image?: string;
  noindex?: boolean;
  type?: 'website' | 'product';
  /** Structured data (schema.org), as JSON-LD. */
  jsonLd?: Record<string, unknown>;
};

/** A page's head, as React Router's `meta` returns it. */
export function seo({ lang, site, at, title, description, image, noindex, type = 'website', jsonLd }: SeoInput): MetaDescriptor[] {
  const { t } = i18nFor(lang);
  const appName = t('common.appName');
  const fullTitle = title ? `${title} | ${appName}` : appName;
  const text = description || t('web.home.description');
  const url = `${site}${at(lang)}`;
  const picture = absolute(image || logoUrl, site);
  return [
    { title: fullTitle },
    { name: 'description', content: text },
    ...(noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    { tagName: 'link', rel: 'canonical', href: url },
    { tagName: 'link', rel: 'alternate', hrefLang: 'ar', href: `${site}${at('ar')}` },
    { tagName: 'link', rel: 'alternate', hrefLang: 'en', href: `${site}${at('en')}` },
    { tagName: 'link', rel: 'alternate', hrefLang: 'x-default', href: `${site}${at('ar')}` },
    { property: 'og:title', content: fullTitle },
    { property: 'og:description', content: text },
    { property: 'og:image', content: picture },
    { property: 'og:url', content: url },
    { property: 'og:type', content: type },
    { property: 'og:locale', content: ogLocale[lang] },
    { property: 'og:locale:alternate', content: ogLocale[lang === 'ar' ? 'en' : 'ar'] },
    { property: 'og:site_name', content: appName },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: fullTitle },
    { name: 'twitter:description', content: text },
    { name: 'twitter:image', content: picture },
    // React Router writes it as <script type="application/ld+json"> after JSON.stringify, escaping <, >,
    // & and the two line separators (U+2028, U+2029): no text in it can end the script (seo.test.tsx).
    ...(jsonLd ? [{ 'script:ld+json': jsonLd }] : []),
  ];
}

/** The text's first sentence, at most `max` characters (whole words, then "…"). */
export function firstSentence(text: string, max = 200): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const sentence = /^.*?[.!?؟](?=\s|$)/.exec(flat)?.[0] ?? flat;
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max); // one more than fits with "…": tells a whole last word from a cut one
  const end = cut.lastIndexOf(' ');
  return `${cut.slice(0, end > 0 ? end : max - 1)}…`;
}

/** Integer fils → JOD as text with 3 decimals ("520.000"), with no floating-point sum. */
export function jodText(fils: number): string {
  const whole = Math.floor(fils / 1000);
  return `${whole}.${String(fils - whole * 1000).padStart(3, '0')}`;
}

const conditionOf = (condition: Condition) =>
  condition === 'new' ? 'NewCondition' : condition.startsWith('refurbished_') ? 'RefurbishedCondition' : 'UsedCondition';

/** A listing on Google: Product data with its offer (PATTERNS.md §10). */
export function productJsonLd(item: Item, lang: Lang, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.title[lang],
    image: item.imageUrls?.length ? item.imageUrls : [item.imageUrl],
    description: item.description,
    ...(item.brand ? { brand: { '@type': 'Brand', name: item.brand } } : {}),
    offers: {
      '@type': 'Offer',
      price: jodText(item.priceFils),
      priceCurrency: 'JOD',
      availability: `https://schema.org/${item.status === 'active' ? 'InStock' : 'SoldOut'}`,
      itemCondition: `https://schema.org/${conditionOf(item.condition)}`,
      url,
    },
  };
}

/** A listing's head: its title and price, the description's first sentence, its first photo, Product
 * data; out of Google once reserved or sold. An auction is indexed too (its price is the current bid). */
export function listingSeo(item: Item, lang: Lang, site: string, at: (lang: Lang) => string): MetaDescriptor[] {
  return seo({
    lang,
    site,
    at,
    title: `${item.title[lang]} – ${formatJOD(item.priceFils, lang)}`,
    description: firstSentence(item.description),
    image: item.imageUrls?.[0] ?? item.imageUrl,
    noindex: item.status !== 'active',
    type: 'product',
    jsonLd: productJsonLd(item, lang, `${site}${at(lang)}`),
  });
}
