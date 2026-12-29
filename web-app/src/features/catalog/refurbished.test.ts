// The Certified Refurbished store's choices live in the address (PATTERNS.md §3, W3.2): read and written
// both ways, with the API's own names, so a chosen page can be shared, reloaded and gone Back from.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CategoryFilters, CategoryId, ListingFacets } from '@app/lib/types';
import { readStoreChoices, sameChoices, storeFacets, storeQuery, storeSearch, typeNamesFor, loadStore } from './refurbished';

const read = (search: string) => readStoreChoices(new URLSearchParams(search));

describe('the store’s choices in the address', () => {
  it('reads types and brands, in the order they were chosen', () => {
    expect(read('?types=phones,laptops&brands=Apple')).toEqual({ types: ['phones', 'laptops'], brands: ['Apple'] });
    expect(read('')).toEqual({ types: [], brands: [] });
  });

  it('writes them back the same way, with readable commas, and nothing when there is no choice', () => {
    expect(storeSearch({ types: ['phones', 'laptops'], brands: ['Apple'] })).toBe('?types=phones,laptops&brands=Apple');
    expect(storeSearch({ types: [], brands: ['Dell'] })).toBe('?brands=Dell');
    expect(storeSearch({ types: [], brands: [] })).toBe('');
  });

  it('goes there and back unchanged, even with spaces and & in a brand', () => {
    const choices = { types: ['phones'], brands: ['Bang & Olufsen', 'HP'] };
    expect(storeSearch(choices)).toBe('?types=phones&brands=Bang%20%26%20Olufsen,HP');
    expect(read(storeSearch(choices))).toEqual(choices);
  });

  it('ignores what it doesn’t know, empty values, repeats, and values no store has', () => {
    expect(read('?types=phones,,phones, laptops &utm_source=x&sort=price_asc&brands=')).toEqual({ types: ['phones', 'laptops'], brands: [] });
    expect(read(`?brands=${'x'.repeat(61)},Apple`)).toEqual({ types: [], brands: ['Apple'] });
    expect(read(`?types=${Array.from({ length: 30 }, (_, i) => `t${i}`).join(',')}`).types).toHaveLength(20);
  });

  it('tells the loader’s choices from new ones', () => {
    expect(sameChoices(read('?types=phones&brands=Apple'), { types: ['phones'], brands: ['Apple'] })).toBe(true);
    expect(sameChoices(read('?types=phones'), { types: ['phones'], brands: ['Apple'] })).toBe(false);
    expect(sameChoices(read('?types=laptops'), { types: ['phones'], brands: [] })).toBe(false);
  });
});

describe('the store’s listings', () => {
  it('asks for certified refurbished only, recommended first, with the choices as filters', () => {
    const query = storeQuery({ types: ['phones'], brands: ['Apple'] });
    expect(query).toMatchObject({ format: 'all', refurbished: true, sort: 'recommended' });
    expect(query.filters.types).toEqual(['phones']);
    expect(query.filters.brands).toEqual(['Apple']);
    expect(query.filters.conditions).toEqual([]);
  });

  it('lists the types and brands the store has, once each, as the app’s browser does', () => {
    const facets = {
      byCategory: { mobiles: { types: ['phones', 'tablets'], brands: ['Apple', 'Samsung'] }, electronics: { types: ['laptops'], brands: ['Apple', 'Dell'] } },
    } as unknown as ListingFacets;
    expect(storeFacets(facets)).toEqual({ types: ['phones', 'tablets', 'laptops'], brands: ['Apple', 'Samsung', 'Dell'] });
    expect(storeFacets(undefined)).toEqual({ types: [], brands: [] });
  });

  it('keeps only the names of the types the store has, not every brand and model of the catalog', () => {
    const facets = { byCategory: { mobiles: { types: ['phones'], brands: [] } } } as unknown as ListingFacets;
    const filters = {
      mobiles: { types: [{ id: 'phones', name: { ar: 'هواتف', en: 'Phones' }, brands: ['Apple'], models: { Apple: ['iPhone 13'] } }], brands: ['Apple'] },
      electronics: { types: [{ id: 'laptops', name: { ar: 'لابتوبات', en: 'Laptops' } }], brands: [] },
    } as unknown as Record<CategoryId, CategoryFilters>;
    expect(typeNamesFor(facets, filters)).toEqual({ phones: { ar: 'هواتف', en: 'Phones' } });
  });
});

describe('loading the store on the website’s server', () => {
  const fetchMock = vi.fn();
  const page = {
    items: [],
    nextCursor: null,
    total: 0,
    counts: { all: 0, fixed: 0, auction: 0 },
    refurbishedCounts: { all: 0, refurbished: 0 },
    facets: { categories: [], conditions: [], cities: [], byCategory: { mobiles: { types: ['phones'], brands: ['Apple'] } } },
  };
  const filters = { mobiles: { types: [{ id: 'phones', name: { ar: 'هواتف', en: 'Phones' } }], brands: ['Apple'] } };

  beforeEach(() => {
    vi.stubEnv('API_URL', 'http://localhost:4000/v1');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(async (url: string) => new Response(JSON.stringify(url.includes('/categories/filters') ? filters : page), { status: 200 }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it('asks for the chosen page of the store and the type names, at the same time', async () => {
    const data = await loadStore({ types: ['phones'], brands: ['Apple'] });
    const asked = fetchMock.mock.calls.map(([url]) => decodeURIComponent(String(url).replace('http://localhost:4000/v1', '')));
    expect(asked).toEqual(['/listings?refurbished=true&types=phones&brands=Apple&sort=recommended', '/categories/filters']);
    expect(data.choices).toEqual({ types: ['phones'], brands: ['Apple'] });
    expect(data.typeNames).toEqual({ phones: { ar: 'هواتف', en: 'Phones' } });
  });
});
