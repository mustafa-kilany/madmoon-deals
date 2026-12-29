// The catalog's calls: the path each one asks for, and that the app's converters turn the answer
// into the app's types (ISO times → milliseconds, photo addresses → image sources).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyFilters } from '@app/lib/browsing';
import { getAuctionsWon, getBids, getCategories, getCategoryFilters, getCities, getItem, getMyListings, searchListings } from './api';

const fetchMock = vi.fn();
const API = 'http://localhost:4000/v1';

const reply = (body: unknown) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status: 200 }));
const askedFor = () => (fetchMock.mock.calls[0] as [string])[0].slice(API.length);

const itemDto = {
  id: 'mobiles-0',
  category: 'mobiles',
  title: { ar: 'آيفون', en: 'iPhone' },
  priceFils: 520_000,
  imageUrl: 'https://cdn.example/a.jpg',
  condition: 'excellent',
  seller: { ar: 'سامي', en: 'Sami' },
  sellerId: 'u1',
  description: 'one two three four five six seven eight nine ten',
  status: 'active',
  type: 'phone',
  verified: true,
  location: { ar: 'عمّان', en: 'Amman' },
  saleType: 'auction',
  auction: { endsAt: '2026-12-01T10:00:00.000Z', bidCount: 2, stepFils: 5_000 },
  testCertificate: { imageUrl: 'https://cdn.example/c.jpg', shopName: 'Shop', testedAt: '2026-11-20T00:00:00.000Z', specs: {} },
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('API_URL', API);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('the catalog calls', () => {
  it('reads a listing and converts its times and photos', async () => {
    reply(itemDto);
    const item = await getItem('mobiles-0');
    expect(askedFor()).toBe('/listings/mobiles-0');
    expect(item.auction?.endsAt).toBe(Date.parse('2026-12-01T10:00:00.000Z'));
    expect(item.testCertificate?.image).toEqual({ uri: 'https://cdn.example/c.jpg' });
    expect(item.testCertificate?.testedAt).toBe(Date.parse('2026-11-20T00:00:00.000Z'));
  });

  it('keeps an id that needs escaping inside its part of the path', async () => {
    reply(itemDto);
    await getItem('a/b?c');
    expect(askedFor()).toBe('/listings/a%2Fb%3Fc');
  });

  it('searches with the app’s query string and the next page’s cursor', async () => {
    reply({ items: [itemDto], nextCursor: null, total: 1, counts: {}, refurbishedCounts: {}, facets: {} });
    const page = await searchListings(
      { q: 'iphone', format: 'auction', sort: 'price_asc', filters: { ...emptyFilters(), brands: ['Apple'], min: '100' } },
      'abc',
    );
    expect(askedFor()).toBe('/listings?q=iphone&format=auction&brands=Apple&minPrice=100000&sort=price_asc&cursor=abc');
    expect(page.items[0]?.auction?.endsAt).toBe(Date.parse('2026-12-01T10:00:00.000Z'));
  });

  it('reads the categories as the app’s Category, with their picture as an image source', async () => {
    reply([{ id: 'mobiles', name: { ar: 'هواتف', en: 'Phones' }, imageUrl: 'https://cdn.example/m.png', icon: 'phone' }]);
    const [first] = await getCategories();
    expect(askedFor()).toBe('/categories');
    expect(first?.image).toEqual({ uri: 'https://cdn.example/m.png' });
  });

  it('reads an auction’s bids with their times in milliseconds', async () => {
    reply([{ id: 'b1', amountFils: 10_000, bidder: { ar: 'س', en: 'S' }, createdAt: '2026-11-30T12:00:00.000Z' }]);
    const [bid] = await getBids('mobiles-0');
    expect(askedFor()).toBe('/listings/mobiles-0/bids');
    expect(bid?.createdAt).toBe(Date.parse('2026-11-30T12:00:00.000Z'));
  });

  it.each([
    ['/categories/filters', getCategoryFilters],
    ['/cities', getCities],
    ['/me/listings', getMyListings],
    ['/me/auctions-won', getAuctionsWon],
  ] as const)('asks for %s', async (path, call) => {
    reply([]);
    await call();
    expect(askedFor()).toBe(path);
  });
});
