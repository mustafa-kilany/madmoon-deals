// Catalog from the Madmoon Deals API (docs/API.md → Catalog). Responses are mapped
// to app types by ./dto.ts (shared with the website), so screens never see the wire format.

import type { CategoryFilters, CategoryId, City } from '@/lib/types';
import { api, photoForm } from '../api/client';
import { toIso } from '../api/wire';
import {
  listingParams,
  toCategory,
  toCertificateCheck,
  toItem,
  toListingPage,
  type CategoryDto,
  type CertificateCheckDto,
  type ItemDto,
  type ListingPageDto,
} from './dto';
import type { CatalogService } from './types';

export const httpCatalogService: CatalogService = {
  getCategories: async () =>
    (await api.get<CategoryDto[]>('/categories')).map(toCategory),
  getCategoryFilters: () =>
    api.get<Record<CategoryId, CategoryFilters>>('/categories/filters'),
  getCities: () => api.get<City[]>('/cities'),
  searchListings: async (query, cursor) =>
    toListingPage(
      await api.get<ListingPageDto>(
        `/listings?${listingParams(query, cursor)}`,
      ),
    ),
  getItem: async id =>
    toItem(await api.get<ItemDto>(`/listings/${encodeURIComponent(id)}`)),
  recordView: async id => {
    await api.post(`/listings/${encodeURIComponent(id)}/views`);
  },
  getMyListings: async () =>
    (await api.get<ItemDto[]>('/me/listings')).map(toItem),
  getAuctionsWon: async () =>
    (await api.get<ItemDto[]>('/me/auctions-won')).map(toItem),
  uploadListingPhoto: async photo =>
    (
      await api.post<{ url: string }>(
        '/uploads/listing-photo',
        photoForm('photo', photo),
      )
    ).url,
  checkTestCertificate: async ({ photo, ...device }) =>
    toCertificateCheck(
      await api.post<CertificateCheckDto>(
        '/test-certificates',
        photoForm('photo', photo, device),
      ),
    ),
  createListing: async ({ auctionEndsAt, ...input }) =>
    toItem(
      await api.post<ItemDto>('/listings', {
        ...input,
        auctionEndsAt:
          auctionEndsAt === undefined ? undefined : toIso(auctionEndsAt),
      }),
    ),
  updateListing: async (id, patch) =>
    toItem(
      await api.patch<ItemDto>(`/listings/${encodeURIComponent(id)}`, patch),
    ),
  withdrawListing: async id => {
    await api.delete(`/listings/${encodeURIComponent(id)}`);
  },
  // ~1 m precision is plenty for a street; the server doesn't keep it.
  reverseGeocode: async ({ lat, lng }, lang) =>
    (
      await api.get<{ address: string }>(
        `/geocode/reverse?lat=${lat.toFixed(5)}&lng=${lng.toFixed(
          5,
        )}&lang=${lang}`,
      )
    ).address,
};
