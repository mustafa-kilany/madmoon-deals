// A listing browser's choices in the address (PATTERNS.md §3, PLAN.md W3.3): the app's BrowseState
// (frontend/src/lib/browsing.ts) turned into search parameters and back, so a filtered page can be
// shared, reloaded and gone Back from. The names are the API's own (GET /listings): q, format,
// refurbished, category, types, brands, conditions, cities, minPrice, maxPrice, verifiedOnly,
// endingSoon, sort. Prices are in JOD as typed (minPrice=120), not fils. Defaults are left out, and
// anything unknown or broken in an address is ignored, so a hand-made address can never make the API
// refuse the page.
import { emptyFilters, initialBrowseState, validPriceRange } from '@app/lib/browsing';
import type { ActiveFilters, BrowseSort, BrowseState, Condition, ListingFormat, ListingQuery } from '@app/lib/types';

const FORMATS: readonly ListingFormat[] = ['all', 'fixed', 'auction'];
const SORTS: readonly BrowseSort[] = ['recommended', 'ending_soon', 'price_asc', 'price_desc', 'most_bids', 'most_viewed'];
const CONDITIONS: readonly Condition[] = [
  'new',
  'excellent',
  'good',
  'loved',
  'refurbished_like_new',
  'refurbished_excellent',
  'refurbished_good',
];
/** The API's own limits (backend listingQuery): a search of 200 characters, an id of 40. */
const MAX_QUERY = 200;
const MAX_ID = 40;
/** Whole or decimal dinars, at most 3 decimals (fils). */
const AMOUNT = /^\d{1,9}(\.\d{1,3})?$/;

export type BrowseOptions = {
  /** An auctions-only browser (W3.5): always auctions, sorted by ending soonest unless chosen. */
  auctionOnly?: boolean;
};

const one = <T extends string>(value: string | null, allowed: readonly T[]): T | undefined =>
  allowed.includes(value as T) ? (value as T) : undefined;

/** "a,b,,a" → ["a", "b"]: trimmed, no empties, no repeats. */
function list(value: string | null): string[] {
  if (!value) return [];
  const items = value
    .split(',')
    .map(v => v.trim())
    .filter(v => v && v.length <= MAX_ID);
  return [...new Set(items)];
}

/** The choices in an address. Unknown values are dropped; a price range with min above max too. */
export function parseBrowse(params: URLSearchParams, { auctionOnly = false }: BrowseOptions = {}): BrowseState {
  const initial = initialBrowseState(auctionOnly);
  const amount = (key: string) => {
    const value = params.get(key)?.trim() ?? '';
    return AMOUNT.test(value) ? value : '';
  };
  const category = params.get('category')?.trim() ?? '';
  const filters: ActiveFilters = {
    ...emptyFilters(),
    category: (category.length <= MAX_ID ? category : '') as ActiveFilters['category'],
    types: list(params.get('types')),
    brands: list(params.get('brands')),
    conditions: list(params.get('conditions')).filter((c): c is Condition => CONDITIONS.includes(c as Condition)),
    locations: list(params.get('cities')),
    min: amount('minPrice'),
    max: amount('maxPrice'),
    verifiedOnly: params.get('verifiedOnly') === 'true',
    endingSoon: params.get('endingSoon') === 'true',
  };
  if (!validPriceRange(filters)) Object.assign(filters, { min: '', max: '' });
  return {
    format: auctionOnly ? 'auction' : (one(params.get('format'), FORMATS) ?? initial.format),
    refurbished: !auctionOnly && params.get('refurbished') === 'true',
    sort: one(params.get('sort'), SORTS) ?? initial.sort,
    filters,
    query: (params.get('q') ?? '').trim().slice(0, MAX_QUERY),
  };
}

/** The search parameters for these choices, without the defaults, in a fixed order; "" when none. */
export function browseSearch(state: BrowseState, { auctionOnly = false }: BrowseOptions = {}): string {
  const initial = initialBrowseState(auctionOnly);
  const f = state.filters;
  const params = new URLSearchParams();
  const add = (key: string, value: string | false | undefined) => value && params.set(key, value);
  add('q', state.query.trim().slice(0, MAX_QUERY));
  add('format', !auctionOnly && state.format !== initial.format && state.format);
  add('refurbished', !auctionOnly && state.refurbished && 'true');
  add('category', f.category);
  add('types', f.types.join(','));
  add('brands', f.brands.join(','));
  add('conditions', f.conditions.join(','));
  add('cities', f.locations.join(','));
  add('minPrice', f.min.trim());
  add('maxPrice', f.max.trim());
  add('verifiedOnly', f.verifiedOnly && 'true');
  add('endingSoon', f.endingSoon && 'true');
  add('sort', state.sort !== initial.sort && state.sort);
  return params.toString();
}

/** What a browser asks the API for: its choices, plus what the page fixes (a category, the store). */
export function browseQuery(
  state: BrowseState,
  { category, auctionOnly = false, refurbishedOnly = false }: BrowseOptions & { category?: ListingQuery['category']; refurbishedOnly?: boolean } = {},
): ListingQuery {
  return {
    q: state.query,
    category,
    format: auctionOnly ? 'auction' : state.format,
    // Auctions are never refurbished stock, so the switch doesn't apply to them.
    refurbished: refurbishedOnly || (!auctionOnly && state.refurbished),
    // A category page's own category wins over one in its address.
    filters: category ? { ...state.filters, category: '' } : state.filters,
    sort: state.sort,
  };
}
