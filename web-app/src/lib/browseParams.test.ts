// PLAN.md W3.3 Done when: filters turn into an address and back, both ways.
import { describe, expect, it } from 'vitest';
import { emptyFilters, initialBrowseState } from '@app/lib/browsing';
import { listingParams } from '@app/services/catalog/dto';
import type { BrowseState } from '@app/lib/types';
import { browseQuery, browseSearch, parseBrowse } from './browseParams';

const parse = (search: string, auctionOnly = false) => parseBrowse(new URLSearchParams(search), { auctionOnly });

const everything: BrowseState = {
  format: 'fixed',
  refurbished: true,
  sort: 'price_asc',
  query: 'iphone 14',
  filters: {
    category: 'mobiles',
    types: ['phones', 'tablets'],
    brands: ['Apple', 'Samsung'],
    conditions: ['new', 'refurbished_good'],
    locations: ['amman-abdali', 'irbid'],
    min: '120',
    max: '520.5',
    verifiedOnly: true,
    endingSoon: true,
  },
};

describe('choices → address → choices', () => {
  it('gives back every choice', () => {
    expect(parse(browseSearch(everything))).toEqual(everything);
  });

  it('uses the API’s names, prices in JOD, lists with commas', () => {
    expect(browseSearch(everything)).toBe(
      'q=iphone+14&format=fixed&refurbished=true&category=mobiles&types=phones%2Ctablets&brands=Apple%2CSamsung' +
        '&conditions=new%2Crefurbished_good&cities=amman-abdali%2Cirbid&minPrice=120&maxPrice=520.5' +
        '&verifiedOnly=true&endingSoon=true&sort=price_asc',
    );
  });

  it('leaves the defaults out, so a plain page has a plain address', () => {
    expect(browseSearch(initialBrowseState())).toBe('');
    expect(browseSearch(initialBrowseState(true), { auctionOnly: true })).toBe('');
    // An auctions page sorted by ending soon is its default; "recommended" there is a choice.
    expect(browseSearch({ ...initialBrowseState(true), sort: 'recommended' }, { auctionOnly: true })).toBe('sort=recommended');
  });

  it('one brand, both ways', () => {
    const state = { ...initialBrowseState(), filters: { ...emptyFilters(), brands: ['Apple'] } };
    expect(browseSearch(state)).toBe('brands=Apple');
    expect(parse('brands=Apple')).toEqual(state);
  });
});

describe('address → choices', () => {
  it('an empty address is the starting state', () => {
    expect(parse('')).toEqual(initialBrowseState());
    expect(parse('', true)).toEqual(initialBrowseState(true));
  });

  it('ignores what it doesn’t know', () => {
    expect(parse('format=swap&sort=cheapest&conditions=mint,new&utm_source=x&verifiedOnly=yes')).toEqual({
      ...initialBrowseState(),
      filters: { ...emptyFilters(), conditions: ['new'] },
    });
  });

  it('drops broken prices, and a range with the minimum above the maximum', () => {
    expect(parse('minPrice=abc&maxPrice=-5').filters).toMatchObject({ min: '', max: '' });
    expect(parse('minPrice=500&maxPrice=100').filters).toMatchObject({ min: '', max: '' });
    expect(parse('minPrice=100&maxPrice=500').filters).toMatchObject({ min: '100', max: '500' });
    expect(parse('minPrice=1.2345').filters.min).toBe('');
  });

  it('trims lists and drops repeats and empties', () => {
    expect(parse('brands= Apple ,,Apple,Samsung').filters.brands).toEqual(['Apple', 'Samsung']);
  });

  it('keeps a search within the API’s 200 characters', () => {
    expect(parse(`q=${'a'.repeat(300)}`).query).toHaveLength(200);
  });

  it('an auctions-only browser is always auctions, with no Refurbished switch', () => {
    expect(parse('format=fixed&refurbished=true', true)).toMatchObject({ format: 'auction', refurbished: false });
  });
});

describe('what the browser asks the API for', () => {
  it('the address’s choices become the API’s query, prices in fils', () => {
    const query = browseQuery(parse('q=phone&brands=Apple&minPrice=120&sort=price_desc'));
    expect(listingParams(query)).toBe('q=phone&brands=Apple&minPrice=120000&sort=price_desc');
  });

  it('a category page keeps its own category', () => {
    const query = browseQuery(parse('category=vehicles'), { category: 'mobiles' });
    expect(listingParams(query)).toBe('category=mobiles&sort=recommended');
  });

  it('the store is refurbished only; an auctions page is never refurbished', () => {
    expect(browseQuery(parse(''), { refurbishedOnly: true }).refurbished).toBe(true);
    expect(browseQuery(parse('refurbished=true'), { auctionOnly: true })).toMatchObject({ format: 'auction', refurbished: false });
  });
});
