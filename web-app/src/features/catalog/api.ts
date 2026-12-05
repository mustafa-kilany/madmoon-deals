// The catalog's calls (docs/API.md → Catalog), like the app's frontend/src/services/catalog/http.ts,
// with the app's own converters (services/catalog/dto.ts, W2.1), so a listing is the same `Item` on
// the phone and the website. Reads only for now: the changes (views, photos, new listings, edits)
// come with their pages (W3.4, W6).
import type { BidDto } from '@app/services/negotiation/dto';
import { toBid } from '@app/services/negotiation/dto';
import {
  listingParams,
  toCategory,
  toItem,
  toListingPage,
  type CategoryDto,
  type ItemDto,
  type ListingPageDto,
} from '@app/services/catalog/dto';
import type { Bid, Category, CategoryFilters, CategoryId, City, Item, ListingPage, ListingQuery } from '@app/lib/types';
import { api } from '~/api/client';

export const getCategories = async (): Promise<Category[]> => (await api.get<CategoryDto[]>('/categories')).map(toCategory);

export const getCategoryFilters = () => api.get<Record<CategoryId, CategoryFilters>>('/categories/filters');

export const getCities = () => api.get<City[]>('/cities');

/** One page of listings; pass the previous page's nextCursor for the next one. */
export const searchListings = async (query: ListingQuery, cursor?: string | null): Promise<ListingPage> =>
  toListingPage(await api.get<ListingPageDto>(`/listings?${listingParams(query, cursor)}`));

export const getItem = async (id: string): Promise<Item> =>
  toItem(await api.get<ItemDto>(`/listings/${encodeURIComponent(id)}`));

/** An auction's bids, newest first (the app's negotiationService.getBids). */
export const getBids = async (itemId: string): Promise<Bid[]> =>
  (await api.get<BidDto[]>(`/listings/${encodeURIComponent(itemId)}/bids`)).map(toBid);

/** Signed in, in the browser only. */
export const getMyListings = async (): Promise<Item[]> => (await api.get<ItemDto[]>('/me/listings')).map(toItem);

/** Signed in, in the browser only: auctions won and waiting for payment. */
export const getAuctionsWon = async (): Promise<Item[]> => (await api.get<ItemDto[]>('/me/auctions-won')).map(toItem);

/** Counts one view when someone opens a listing (W3.4), in the browser only; signed in or not. */
export const recordView = async (id: string): Promise<void> => {
  await api.post(`/listings/${encodeURIComponent(id)}/views`);
};
