// Catalog queries, with the app's names, keys and options (frontend/src/features/catalog/hooks/
// useCatalog.ts, and useBids from features/offers/hooks/useNegotiation.ts). One difference: a public
// page's loader fetched the first data on the website's server, and the hooks take it as `initial`,
// so the cache starts with it and nothing is fetched twice when the page starts (PATTERNS.md §4.3).
//
// Each query's options are built by a *Query() function, which the hook uses and the tests check.
import { infiniteQueryOptions, keepPreviousData, queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { emptyFilters, validPriceRange } from '@app/lib/browsing';
import type { Bid, Category, Item, ListingPage, ListingQuery } from '@app/lib/types';
import { queryKeys } from '~/api/queryClient';
import { getAuctionsWon, getBids, getCategories, getCategoryFilters, getCities, getItem, getMyBids, getMyListings, searchListings } from './api';

/** How often to refresh an open listing or bid list (the app's config.pollMs values), or false. */
type PollMs = number | false;

export const categoriesQuery = (initial?: Category[]) =>
  queryOptions({ queryKey: queryKeys.categories, queryFn: getCategories, initialData: initial });

export const useCategories = (initial?: Category[]) => useQuery(categoriesQuery(initial));

export const useCategoryFilters = () => useQuery({ queryKey: queryKeys.categoryFilters, queryFn: getCategoryFilters });

export const useCities = () => useQuery({ queryKey: queryKeys.cities, queryFn: getCities });

export const listingsQuery = (query: ListingQuery, initial?: ListingPage) =>
  infiniteQueryOptions({
    queryKey: queryKeys.listings(query),
    queryFn: ({ pageParam }) => searchListings(query, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last: ListingPage) => last.nextCursor,
    initialData: initial && { pages: [initial], pageParams: [null] },
  });

/** Pages of listings; call fetchNextPage() when the list nears its end. `initial`: the loader's first page. */
export function useListings(query: ListingQuery, { enabled = true, initial }: { enabled?: boolean; initial?: ListingPage } = {}) {
  const result = useInfiniteQuery({
    ...listingsQuery(query, initial),
    // Keep showing the old results while a changed filter loads.
    placeholderData: keepPreviousData,
    enabled: enabled && validPriceRange(query.filters),
  });
  const first = result.data?.pages[0];
  return {
    ...result,
    items: result.data?.pages.flatMap(p => p.items) ?? [],
    total: first?.total ?? 0,
    counts: first?.counts,
    refurbishedCounts: first?.refurbishedCounts,
    facets: first?.facets,
  };
}

/** Cheapest first, so the first page's first item is the "from" price. */
const REFURBISHED_QUERY: ListingQuery = { refurbished: true, format: 'all', sort: 'price_asc', filters: emptyFilters() };

/** The Certified Refurbished store at a glance (Home banner, store intro), from one small request. */
export function useRefurbishedSummary(initial?: ListingPage) {
  const { items, total, facets } = useListings(REFURBISHED_QUERY, { initial });
  return {
    total,
    fromFils: items[0]?.priceFils,
    brands: [...new Set(Object.values(facets?.byCategory ?? {}).flatMap(c => c.brands))],
    maxWarrantyMonths: facets?.maxWarrantyMonths ?? 0,
  };
}

/** Just the number of matches (the filters' "Show N results"). */
export function useListingTotal(query: ListingQuery) {
  const { data } = useQuery({
    queryKey: [...queryKeys.listings(query), 'total'],
    queryFn: () => searchListings(query),
    select: page => page.total,
    placeholderData: keepPreviousData,
    enabled: validPriceRange(query.filters),
  });
  return validPriceRange(query.filters) ? data : 0;
}

export const itemQuery = (id: string, initial?: Item) =>
  queryOptions({ queryKey: queryKeys.item(id), queryFn: () => getItem(id), initialData: initial });

/** One listing. `pollMs`: keep refreshing while open, this often. `initial`: the loader's copy. */
export const useItem = (
  id: string | undefined,
  { pollMs, initial }: { pollMs?: (item: Item | undefined) => PollMs; initial?: Item } = {},
) =>
  useQuery({
    ...itemQuery(id ?? '', initial),
    enabled: !!id,
    refetchInterval: pollMs ? query => pollMs(query.state.data) : false,
  });

/** Specific listings in the given order (Saved, recently viewed). */
export function useItemsByIds(ids: string[]) {
  const result = useQuery({
    queryKey: [...queryKeys.items, 'ids', ids],
    queryFn: async () =>
      ids.length
        ? (await searchListings({ ids, format: 'all', sort: 'recommended', filters: emptyFilters() })).items
        : ([] as Item[]),
  });
  return { ...result, items: result.data ?? [] };
}

// The app keeps these two keys outside queryKeys; the same ones here, so its refreshes reach them.
export const bidsQuery = (itemId: string, initial?: Bid[]) =>
  queryOptions({ queryKey: ['bids', itemId], queryFn: () => getBids(itemId), initialData: initial });

export const useBids = (itemId: string, pollMs: PollMs, initial?: Bid[]) =>
  useQuery({ ...bidsQuery(itemId, initial), enabled: !!itemId, refetchInterval: pollMs });

// Signed in only. The app turns them on with !!useUser(); here the caller says so until the
// session store arrives (W2.4).
export const useAuctionsWon = ({ enabled }: { enabled: boolean }) =>
  useQuery({ queryKey: ['auctions-won'], queryFn: getAuctionsWon, enabled });

/**
 * The live auctions this person has bid on (the top bar's "My activity" menu): asked again each time
 * the menu opens and every 15 s while it's open, since being outbid is the news.
 */
export const useMyBids = ({ enabled }: { enabled: boolean }) =>
  useQuery({ queryKey: ['my-bids'], queryFn: getMyBids, enabled, refetchOnMount: 'always', refetchInterval: 15_000 });

export const useMyListings = ({ enabled }: { enabled: boolean }) =>
  useQuery({ queryKey: queryKeys.myListings, queryFn: getMyListings, enabled });

/** Categories and their filter options: small tables every browser needs. */
export function useCatalogMeta(initialCategories?: Category[]) {
  const categories = useCategories(initialCategories);
  const categoryFilters = useCategoryFilters();
  const queries = [categories, categoryFilters];
  return {
    categories: categories.data ?? [],
    categoryFilters: categoryFilters.data,
    isLoading: queries.some(q => q.isPending),
    isError: queries.some(q => q.isError),
    refetch: () => queries.forEach(q => q.refetch()),
  };
}

/** The filter options by category (W3.3), seeded from a public page's loader like categoriesQuery. */
export const categoryFiltersQuery = (initial?: Awaited<ReturnType<typeof getCategoryFilters>>) =>
  queryOptions({ queryKey: queryKeys.categoryFilters, queryFn: getCategoryFilters, initialData: initial });
