// Helpers for e2e/seo.spec.ts (W3.6): reading a page's head, the site's address the test website runs
// with, and a listing of the test's own (a new customer signed up through the API like the phone app, a
// photo uploaded, the listing published in Kids → Toys, which no spec counts), withdrawn again after.
import { readFileSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import { API_URL, expect } from './fixtures';

const CODE = '123456';

/** The test website runs without PUBLIC_SITE_URL (e2e/run.cjs): the development address. */
export const SITE = (process.env.PUBLIC_SITE_URL ?? 'http://localhost:5175').replace(/\/+$/, '');

export type Head = {
  title: string;
  description?: string;
  robots?: string;
  canonical?: string;
  alternates: Record<string, string>;
  og: Record<string, string>;
  twitter: Record<string, string>;
  jsonLd: unknown[];
};

/** What a crawler reads in the page's head. */
export async function readHead(page: Page): Promise<Head> {
  return page.evaluate(() => {
    const attr = (selector: string, name: string) => document.head.querySelector(selector)?.getAttribute(name) ?? undefined;
    const pairs = (selector: string, key: string) =>
      Object.fromEntries([...document.head.querySelectorAll(selector)].map(m => [m.getAttribute(key)!, m.getAttribute('content')!]));
    return {
      title: document.title,
      description: attr('meta[name="description"]', 'content'),
      robots: attr('meta[name="robots"]', 'content'),
      canonical: attr('link[rel="canonical"]', 'href'),
      alternates: Object.fromEntries([...document.head.querySelectorAll('link[rel="alternate"]')].map(l => [l.getAttribute('hreflang')!, l.getAttribute('href')!])),
      og: pairs('meta[property^="og:"]', 'property'),
      twitter: pairs('meta[name^="twitter:"]', 'name'),
      jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent ?? 'null') as unknown),
    };
  });
}

export type ListingDto = {
  id: string;
  title: { ar: string; en: string };
  priceFils: number;
  imageUrl: string;
  imageUrls?: string[];
  description: string;
  status: string;
  saleType: string;
};

export async function getListing(request: APIRequestContext, id: string): Promise<ListingDto> {
  const answer = await request.get(`${API_URL}/listings/${id}`);
  expect(answer.status(), `GET /listings/${id}`).toBe(200);
  return (await answer.json()) as ListingDto;
}

/** "520000" fils → "520.000", as the Product data writes it. */
export const jodText = (fils: number) => `${Math.floor(fils / 1000)}.${String(fils % 1000).padStart(3, '0')}`;

type Seller = { headers: { Authorization: string } };

async function newSeller(request: APIRequestContext): Promise<Seller> {
  const email = `seo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  expect((await request.post(`${API_URL}/auth/send-otp`, { data: { email } })).status(), 'asking for the emailed code').toBe(204);
  const answer = await request.post(`${API_URL}/auth/signup`, {
    data: { name: 'Seo Seller', email, password: 'Seo-check-2026', code: CODE, acceptTerms: true },
  });
  expect(answer.status(), `signing up ${email}`).toBe(201);
  return { headers: { Authorization: `Bearer ${((await answer.json()) as { token: string }).token}` } };
}

/** A new fixed-price listing of a new seller's, titled `title` in both languages; returns it and its seller. */
export async function publishListing(request: APIRequestContext, title: string): Promise<{ listing: ListingDto; seller: Seller }> {
  const seller = await newSeller(request);
  const upload = await request.post(`${API_URL}/uploads/listing-photo`, {
    headers: seller.headers,
    multipart: { photo: { name: 'toy.png', mimeType: 'image/png', buffer: readFileSync(new URL('./photos/toy-1.png', import.meta.url)) } },
  });
  expect(upload.status(), 'uploading the photo').toBe(201);
  const { url } = (await upload.json()) as { url: string };
  const answer = await request.post(`${API_URL}/listings`, {
    headers: seller.headers,
    data: {
      category: 'kids',
      type: 'toys',
      titleAr: title,
      titleEn: title,
      priceFils: 25_500,
      imageUrls: [url],
      condition: 'good',
      description: 'A wooden toy train with six cars. All wheels turn and no pieces are missing at all.',
      locationId: 'salt',
      saleType: 'fixed',
      pickup: { phone: '0791234567', address: 'Wasfi Al-Tal St, building 40, 2nd floor' },
    },
  });
  expect(answer.status(), `publishing ${title}: ${await answer.text()}`).toBe(201);
  return { listing: (await answer.json()) as ListingDto, seller };
}

/** Reserved: a new buyer orders it and pays with the test API's pretend card (PAYMENT_MODE=fake). */
export async function reserveForNewBuyer(request: APIRequestContext, id: string) {
  const buyer = await newSeller(request); // any new customer
  const order = await request.post(`${API_URL}/orders`, {
    headers: buyer.headers,
    data: { listingId: id, delivery: { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' } },
  });
  expect(order.status(), `ordering ${id}: ${await order.text()}`).toBe(201);
  const { id: orderId } = (await order.json()) as { id: string };
  const paid = await request.post(`${API_URL}/orders/${orderId}/pay`, { headers: buyer.headers, data: { cardToken: 'mock_visa_4242' } });
  expect(paid.ok(), `paying for ${id}: ${await paid.text()}`).toBe(true);
}

export async function listingStatus(request: APIRequestContext, id: string): Promise<string> {
  return (await getListing(request, id)).status;
}

export async function withdraw(request: APIRequestContext, id: string, seller: Seller) {
  expect((await request.delete(`${API_URL}/listings/${id}`, { headers: seller.headers })).status(), `withdrawing ${id}`).toBe(204);
}

/** The sitemap's addresses, checked to parse as XML in the browser. */
export async function sitemapLocs(page: Page, xml: string): Promise<{ root: string; locs: string[]; alternates: number }> {
  return page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error(`not XML: ${doc.querySelector('parsererror')!.textContent}`);
    return {
      root: doc.documentElement.localName,
      locs: [...doc.getElementsByTagNameNS('http://www.sitemaps.org/schemas/sitemap/0.9', 'loc')].map(l => l.textContent ?? ''),
      alternates: doc.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link').length,
    };
  }, xml);
}
