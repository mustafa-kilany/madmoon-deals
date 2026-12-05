// The Certified Refurbished store's data (the app's RefurbishedScreen and the parts of its
// ListingBrowser the store uses): its listings for the choices in the address, the types and brands
// it has, and the names of those types. The route's loader reads it on the website's server; the page
// keeps it fresh in the browser (PATTERNS.md §4).
//
// The choices are plain address parameters with the API's own names, lists comma-separated as the
// API takes them: /ar/refurbished?types=phones,laptops&brands=Apple (PATTERNS.md §3).
import { emptyFilters } from '@app/lib/browsing';
import type { CategoryFilters, CategoryId, ListingFacets, ListingPage, ListingQuery, Localized } from '@app/lib/types';
import { getCategoryFilters, searchListings } from './api';

/** What the visitor chose: item types and brands, in the order they were chosen (the app's toggles). */
export type StoreChoices = { types: string[]; brands: string[] };

/** More than any store has, and an address can't grow without end. */
const MAX_VALUES = 20;
/** The API's longest brand (docs/API.md: brands are trimmed to about 60 characters). */
const MAX_LENGTH = 60;

const unique = <T>(values: T[]) => [...new Set(values)];

function listIn(params: URLSearchParams, key: keyof StoreChoices): string[] {
  const values = (params.get(key) ?? '').split(',').map(value => value.trim());
  return unique(values.filter(value => value && value.length <= MAX_LENGTH)).slice(0, MAX_VALUES);
}

/** The choices in the address. Anything else in it (sort, utm_…) is ignored. */
export const readStoreChoices = (params: URLSearchParams): StoreChoices => ({ types: listIn(params, 'types'), brands: listIn(params, 'brands') });

/** The search part of the address for these choices ("" when there are none); the commas stay readable. */
export function storeSearch({ types, brands }: StoreChoices): string {
  const parts = (
    [
      ['types', types],
      ['brands', brands],
    ] as const
  )
    .filter(([, values]) => values.length > 0)
    .map(([key, values]) => `${key}=${values.map(encodeURIComponent).join(',')}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

export const sameChoices = (a: StoreChoices, b: StoreChoices) => a.types.join() === b.types.join() && a.brands.join() === b.brands.join();

/** The store's listings: certified refurbished only (always a fixed price), recommended first, as the app's browser starts. */
export const storeQuery = ({ types, brands }: StoreChoices): ListingQuery => ({
  format: 'all',
  refurbished: true,
  sort: 'recommended',
  filters: { ...emptyFilters(), types, brands },
});

/** The types and brands the store has, before any choice (the API's facets), each once, as the app's browser lists them. */
export function storeFacets(facets: ListingFacets | undefined): StoreChoices {
  const inScope = Object.values(facets?.byCategory ?? {}).filter(entry => entry !== undefined);
  return { types: unique(inScope.flatMap(entry => entry.types)), brands: unique(inScope.flatMap(entry => entry.brands)) };
}

/**
 * The names of the store's item types, from the catalog's filters (GET /categories/filters), looked up
 * as the app's browser does (the first type with that id). Only those: the page then doesn't carry
 * every brand and model of the catalog to the browser.
 */
export function typeNamesFor(facets: ListingFacets | undefined, filters: Record<CategoryId, CategoryFilters>): Record<string, Localized> {
  const all = Object.values(filters).flatMap(category => category.types);
  const names: Record<string, Localized> = {};
  for (const id of storeFacets(facets).types) {
    const type = all.find(candidate => candidate.id === id);
    if (type) names[id] = type.name;
  }
  return names;
}

export type StoreData = { choices: StoreChoices; listings: ListingPage; typeNames: Record<string, Localized> };

/** On the website's server: the first page for these choices, and the names of the store's types. */
export async function loadStore(choices: StoreChoices): Promise<StoreData> {
  const [listings, filters] = await Promise.all([searchListings(storeQuery(choices)), getCategoryFilters()]);
  return { choices, listings, typeNames: typeNamesFor(listings.facets, filters) };
}
