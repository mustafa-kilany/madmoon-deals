// Home's loader reads exactly what the app's HomeScreen shows (W3.2): the categories, the refurbished
// store's cheapest-first page (the banner's "from" price) and the soonest-ending live auctions.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHome } from './home';

const fetchMock = vi.fn();
const API = 'http://localhost:4000/v1';
const page = {
  items: [],
  nextCursor: null,
  total: 0,
  counts: { all: 0, fixed: 0, auction: 0 },
  refurbishedCounts: { all: 0, refurbished: 0 },
  facets: { categories: [], conditions: [], cities: [], byCategory: {} },
};
const category = { id: 'mobiles', name: { ar: 'موبايلات', en: 'Mobiles' }, icon: 'Smartphone', imageUrl: `${API.replace('/v1', '')}/static/categories/mobiles.jpg` };

beforeEach(() => {
  vi.stubEnv('API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(async (url: string) => new Response(JSON.stringify(url.endsWith('/categories') ? [category] : page), { status: 200 }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe('loading Home on the website’s server', () => {
  it('asks for the categories, the store’s cheapest first, the most-bid auctions (Hot bids) and the recommended listings, at the same time', async () => {
    const data = await loadHome();
    expect(fetchMock.mock.calls.map(([url]) => String(url).slice(API.length))).toEqual([
      '/categories',
      '/listings?refurbished=true&sort=price_asc',
      '/listings?format=auction&sort=most_bids',
      '/listings?format=fixed&sort=recommended',
    ]);
    expect(data.categories.map(c => [c.id, c.image])).toEqual([['mobiles', { uri: category.imageUrl }]]);
    expect(data.refurbished.total).toBe(0);
  });
});
