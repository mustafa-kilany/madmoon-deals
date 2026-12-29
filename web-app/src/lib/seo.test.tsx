// What Google and WhatsApp read (PLAN.md W3.6, PATTERNS.md §10): seo()'s head, a listing's Product data,
// and that nothing in a listing's text can end the JSON-LD script it is written into.
import { renderToString } from 'react-dom/server';
import { Meta, createRoutesStub, type MetaDescriptor } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Item } from '@app/lib/types';
import { DEFAULT_SITE_URL, absolute, firstSentence, jodText, listingSeo, productJsonLd, seo, siteUrl, withSite } from './seo';
import { urls } from './urls';

const SITE = 'https://madmoondeals.com';

const item: Item = {
  id: 'phone-1',
  category: 'mobiles',
  title: { ar: 'آيفون 13', en: 'iPhone 13' },
  priceFils: 520_000,
  imageUrl: 'https://cdn.example.com/a.jpg',
  imageUrls: ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg'],
  condition: 'excellent',
  seller: { ar: 'سامي', en: 'Sami' },
  sellerId: 'u1',
  description: 'Barely used, always in a case. Battery at 91 percent and no scratches anywhere on it.',
  status: 'active',
  brand: 'Apple',
  type: 'phones',
  verified: true,
  location: { id: 'amman', name: { ar: 'عمّان', en: 'Amman' } },
  saleType: 'fixed',
};

const at = (l: 'ar' | 'en') => urls.listing(l, item.id);
const find = (meta: MetaDescriptor[], key: string, value: string) =>
  meta.find(m => (m as Record<string, unknown>)[key] === value) as Record<string, string> | undefined;

/** The head React Router writes for these descriptors, as the server sends it. */
function headHtml(meta: MetaDescriptor[]): string {
  const Stub = createRoutesStub([{ id: 'page', path: '/', meta: () => meta, Component: () => <Meta /> }]);
  return renderToString(<Stub />);
}

describe('seo()', () => {
  const meta = seo({ lang: 'en', site: SITE, at: urls.refurbished, title: 'Certified Refurbished', description: 'Like new.' });

  it('gives the title with the site name, the description, and no noindex', () => {
    expect(meta[0]).toEqual({ title: 'Certified Refurbished | Madmoon Deals' });
    expect(find(meta, 'name', 'description')?.content).toBe('Like new.');
    expect(find(meta, 'name', 'robots')).toBeUndefined();
  });

  it('links the canonical address and both languages, x-default to Arabic', () => {
    expect(find(meta, 'rel', 'canonical')?.href).toBe(`${SITE}/en/refurbished`);
    const alternates = meta.filter(m => (m as Record<string, unknown>).rel === 'alternate') as Record<string, string>[];
    expect(alternates.map(a => [a.hrefLang, a.href])).toEqual([
      ['ar', `${SITE}/ar/refurbished`],
      ['en', `${SITE}/en/refurbished`],
      ['x-default', `${SITE}/ar/refurbished`],
    ]);
  });

  it('gives Open Graph and the large Twitter card, the logo when there is no photo', () => {
    expect(find(meta, 'property', 'og:title')?.content).toBe('Certified Refurbished | Madmoon Deals');
    expect(find(meta, 'property', 'og:url')?.content).toBe(`${SITE}/en/refurbished`);
    expect(find(meta, 'property', 'og:type')?.content).toBe('website');
    expect(find(meta, 'property', 'og:locale')?.content).toBe('en_US');
    expect(find(meta, 'property', 'og:site_name')?.content).toBe('Madmoon Deals');
    expect(find(meta, 'property', 'og:image')?.content).toMatch(new RegExp(`^${SITE}/.*madmoon-logo-1024.*\\.png$`));
    expect(find(meta, 'name', 'twitter:card')?.content).toBe('summary_large_image');
  });

  it('in Arabic: the Arabic name, ar_JO, and the site description by default; noindex when asked', () => {
    const ar = seo({ lang: 'ar', site: SITE, at: urls.home, noindex: true });
    expect(ar[0]).toEqual({ title: 'مضمون ديلز' });
    expect(find(ar, 'property', 'og:locale')?.content).toBe('ar_JO');
    expect(find(ar, 'name', 'description')?.content).toMatch(/\S/);
    expect(find(ar, 'name', 'robots')?.content).toBe('noindex');
    expect(find(ar, 'rel', 'canonical')?.href).toBe(`${SITE}/ar`);
  });
});

describe('a listing', () => {
  it('has its title and price, its first sentence and first photo, as a product', () => {
    const meta = listingSeo(item, 'en', SITE, at);
    expect(meta[0]).toEqual({ title: 'iPhone 13 – 520 JOD | Madmoon Deals' });
    expect(find(meta, 'name', 'description')?.content).toBe('Barely used, always in a case.');
    expect(find(meta, 'property', 'og:image')?.content).toBe('https://cdn.example.com/a.jpg');
    expect(find(meta, 'property', 'og:type')?.content).toBe('product');
    expect(find(meta, 'name', 'robots')).toBeUndefined();
  });

  it('is out of Google once reserved or sold, but not as an auction', () => {
    expect(find(listingSeo({ ...item, status: 'reserved' }, 'ar', SITE, at), 'name', 'robots')?.content).toBe('noindex');
    expect(find(listingSeo({ ...item, status: 'sold' }, 'ar', SITE, at), 'name', 'robots')?.content).toBe('noindex');
    expect(find(listingSeo({ ...item, saleType: 'auction' }, 'ar', SITE, at), 'name', 'robots')).toBeUndefined();
  });

  it('gives Product data: price in JOD with 3 decimals, condition, availability, the address', () => {
    expect(productJsonLd(item, 'ar', `${SITE}/ar/listing/phone-1`)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'آيفون 13',
      image: item.imageUrls,
      description: item.description,
      brand: { '@type': 'Brand', name: 'Apple' },
      offers: {
        '@type': 'Offer',
        price: '520.000',
        priceCurrency: 'JOD',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/UsedCondition',
        url: `${SITE}/ar/listing/phone-1`,
      },
    });
    const offer = (i: Partial<Item>) => productJsonLd({ ...item, ...i }, 'en', SITE).offers as Record<string, string>;
    expect(offer({ condition: 'new' }).itemCondition).toBe('https://schema.org/NewCondition');
    expect(offer({ condition: 'refurbished_good' }).itemCondition).toBe('https://schema.org/RefurbishedCondition');
    expect(offer({ status: 'sold' }).availability).toBe('https://schema.org/SoldOut');
    expect(offer({ status: 'reserved' }).availability).toBe('https://schema.org/SoldOut');
    expect(offer({ priceFils: 12_345 }).price).toBe('12.345');
    expect(offer({ priceFils: 7 }).price).toBe('0.007');
  });

  it('a < in the title cannot end the JSON-LD script: one script, which parses back to the same title', () => {
    const separators = String.fromCharCode(0x2028, 0x2029); // the two line separators
    const title = `Toy </script><script>alert(1)</script> & <!-- ${separators} >`;
    const html = headHtml(listingSeo({ ...item, title: { ar: title, en: title }, description: title }, 'en', SITE, at));
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    expect(scripts[0]![0]).toContain('type="application/ld+json"');
    const body = scripts[0]![1]!;
    for (const unsafe of ['<', '>', '&', ...separators]) expect(body).not.toContain(unsafe);
    expect((JSON.parse(body) as { name: string }).name).toBe(title);
  });
});

describe('the helpers', () => {
  it('first sentence: up to the first full stop, question mark (also Arabic), else the whole text, cut at a word', () => {
    expect(firstSentence('One two. Three.')).toBe('One two.');
    expect(firstSentence('هل هو جديد؟ نعم')).toBe('هل هو جديد؟');
    expect(firstSentence('  no   full stop here ')).toBe('no full stop here');
    expect(firstSentence('v1.5 works well. Yes.')).toBe('v1.5 works well.');
    expect(firstSentence('aaaa bbbb cccc', 10)).toBe('aaaa bbbb…');
  });

  it('JOD text never sums floats', () => {
    expect(jodText(0)).toBe('0.000');
    expect(jodText(100_100)).toBe('100.100');
  });

  it('absolute: photos from the API stay, the site’s own files get the address', () => {
    expect(absolute('https://x.test/a.jpg', SITE)).toBe('https://x.test/a.jpg');
    expect(absolute('/assets/l.png', SITE)).toBe(`${SITE}/assets/l.png`);
  });

  it('reads PUBLIC_SITE_URL on the server, without a trailing slash, the development address by default', async () => {
    const before = process.env.PUBLIC_SITE_URL;
    try {
      delete process.env.PUBLIC_SITE_URL;
      expect(siteUrl()).toBe(DEFAULT_SITE_URL);
      process.env.PUBLIC_SITE_URL = 'https://madmoondeals.com/';
      expect(siteUrl()).toBe('https://madmoondeals.com');
      expect(await withSite(Promise.resolve({ a: 1 }))).toEqual({ a: 1, site: 'https://madmoondeals.com' });
    } finally {
      if (before === undefined) delete process.env.PUBLIC_SITE_URL;
      else process.env.PUBLIC_SITE_URL = before;
    }
  });
});
