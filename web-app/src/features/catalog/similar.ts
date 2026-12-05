// "Similar items" under a listing, as the app's frontend/src/features/catalog/hooks/useSimilarItems.ts:
// the same kind of item (other cars, say), at a similar price (a listing page) or most viewed first, any
// price (an auction page, W3.5). The server does the matching. When nothing else matches, the same
// category instead, so the row is rarely empty. (The app's file imports its React Native data layer, so
// the website has its own copy of these few lines, on the website's useListings.)
import { emptyFilters } from '@app/lib/browsing';
import { FILS_PER_JOD } from '@app/lib/money';
import type { ActiveFilters, Item, ListingQuery } from '@app/lib/types';
import { useListings } from './hooks';

/** How far "similar price" reaches either side of the item's price. */
const SIMILAR_PRICE_SPREAD = 0.3;

const MAX_SIMILAR = 6;

/** Whole-dinar price range for similar items, e.g. 10,000 → 7,000–13,000. */
export function similarPriceRange(priceFils: number) {
  const price = priceFils / FILS_PER_JOD;
  return {
    min: Math.floor(price * (1 - SIMILAR_PRICE_SPREAD)),
    max: Math.ceil(price * (1 + SIMILAR_PRICE_SPREAD)),
  };
}

export type SimilarBy = 'price' | 'views';

/** The two queries the row asks for: close matches, then the same category when there are none. */
export function similarQueries(item: Pick<Item, 'category' | 'type' | 'priceFils'>, by: SimilarBy) {
  const range = similarPriceRange(item.priceFils);
  const query = (filters: ActiveFilters): ListingQuery => ({
    category: item.category,
    format: 'all',
    sort: by === 'views' ? 'most_viewed' : 'recommended',
    filters,
  });
  return {
    range,
    matching: query({
      ...emptyFilters(),
      types: item.type ? [item.type] : [],
      ...(by === 'price' && { min: String(range.min), max: String(range.max) }),
    }),
    sameCategory: query(emptyFilters()),
  };
}

/** `item` may still be loading; the queries wait for it. */
export function useSimilarItems(item: Item | undefined, by: SimilarBy) {
  const { range, matching: matchingQuery, sameCategory: sameCategoryQuery } = similarQueries(
    item ?? { category: 'mobiles', type: '', priceFils: 0 },
    by,
  );
  const matching = useListings(matchingQuery, { enabled: !!item });
  const matchingItems = matching.items.filter(i => i.id !== item?.id);
  const fallback = !!item && !matching.isPending && !matchingItems.length;
  const sameCategory = useListings(sameCategoryQuery, { enabled: fallback });

  return {
    items: (fallback ? sameCategory.items.filter(i => i.id !== item?.id) : matchingItems).slice(0, MAX_SIMILAR),
    /** True when showing the same category instead of close matches. */
    fallback,
    range,
  };
}
