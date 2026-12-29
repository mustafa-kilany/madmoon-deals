// The sell form's calls (docs/API.md → Phase 4: Selling), like the app's frontend/src/services/catalog/
// http.ts uploadListingPhoto and createListing. Browser only, signed in.
//
// A photo goes up through client.ts's upload (XMLHttpRequest), for the progress each photo shows.
import type { CreateListingInput, ListingPatch } from '@app/services/catalog/types';
import { toItem, type ItemDto } from '@app/services/catalog/dto';
import type { Item } from '@app/lib/types';
import { ApiError, api } from '~/api/client';
import { photoToSend } from '~/lib/photoToSend';

export type Upload = { done: Promise<string>; abort: () => void };

/** POST /uploads/listing-photo: one photo, made smaller first; `onProgress` gets 0…1 as it's sent. Resolves to its URL. */
export function uploadListingPhoto(photo: File, onProgress: (sent: number) => void): Upload {
  const stop = new AbortController();
  const send = async () => {
    const form = new FormData();
    form.append('photo', await photoToSend(photo, stop.signal));
    const data = await api.upload<{ url?: string }>('/uploads/listing-photo', form, onProgress, stop.signal);
    if (!data?.url) throw new ApiError('UNKNOWN');
    return data.url;
  };
  return { done: send(), abort: () => stop.abort() };
}

/** POST /listings: the photos' URLs (cover first) and the rest of the form. */
export const createListing = async ({ auctionEndsAt, ...input }: CreateListingInput): Promise<Item> =>
  toItem(
    await api.post<ItemDto>('/listings', {
      ...input,
      auctionEndsAt: auctionEndsAt === undefined ? undefined : new Date(auctionEndsAt).toISOString(),
    }),
  );

/** PATCH /listings/:id: only what changed (the app's updateListing). */
export const updateListing = async ({ id, ...patch }: ListingPatch & { id: string }): Promise<Item> =>
  toItem(await api.patch<ItemDto>(`/listings/${encodeURIComponent(id)}`, patch));

/** DELETE /listings/:id: off sale for good. */
export async function withdrawListing(id: string): Promise<void> {
  await api.delete<void>(`/listings/${encodeURIComponent(id)}`);
}
