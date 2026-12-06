// The sell form's calls (docs/API.md → Phase 4: Selling), like the app's frontend/src/services/catalog/
// http.ts uploadListingPhoto and createListing. Browser only, signed in.
//
// A photo goes up through XMLHttpRequest rather than client.ts's fetch: fetch can't tell how much of an
// upload has been sent, and the form shows each photo's progress. It sends what client.ts sends (the
// cookie, X-Device-Id, X-Requested-With) and fails with the same ApiError codes.
import type { CreateListingInput } from '@app/services/catalog/types';
import { toItem, type ItemDto } from '@app/services/catalog/dto';
import type { ApiErrorCode } from '@app/services/api/errors';
import type { Item } from '@app/lib/types';
import { ApiError, api, apiBaseUrl } from '~/api/client';
import { deviceId } from '~/api/deviceId';
import { useSessionStore } from '~/stores/session';

const UPLOAD_TIMEOUT_MS = 60_000; // as client.ts and the app

/** An answer's status → the code, when the answer names none (as client.ts's codeFor). */
export function codeFor(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 400 || status === 413 || status === 422) return 'VALIDATION';
  if (status === 429) return 'RATE_LIMITED';
  return 'UNKNOWN';
}

export type Upload = { done: Promise<string>; abort: () => void };

/** POST /uploads/listing-photo: one photo; `onProgress` gets 0…1 as it's sent. Resolves to its URL. */
export function uploadListingPhoto(file: File, onProgress: (sent: number) => void): Upload {
  const xhr = new XMLHttpRequest();
  const done = new Promise<string>((resolve, reject) => {
    xhr.open('POST', `${apiBaseUrl()}/uploads/listing-photo`);
    xhr.withCredentials = true;
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('X-Device-Id', deviceId());
    xhr.setRequestHeader('X-Requested-With', 'madmoon-web');
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      let data: { url?: string; error?: { code?: ApiErrorCode; message?: string } } | undefined;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : undefined;
      } catch {
        data = undefined;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.url) {
        resolve(data.url);
        return;
      }
      // The session ended elsewhere: signed out here too, as client.ts does.
      if (xhr.status === 401) useSessionStore.getState().signOut();
      reject(new ApiError(data?.error?.code ?? codeFor(xhr.status), data?.error?.message, xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('NETWORK'));
    xhr.ontimeout = () => reject(new ApiError('NETWORK'));
    xhr.onabort = () => reject(new ApiError('NETWORK', 'aborted'));
    const form = new FormData();
    form.append('photo', file);
    xhr.send(form);
  });
  return { done, abort: () => xhr.abort() };
}

/** POST /listings: the photos' URLs (cover first) and the rest of the form. */
export const createListing = async ({ auctionEndsAt, ...input }: CreateListingInput): Promise<Item> =>
  toItem(
    await api.post<ItemDto>('/listings', {
      ...input,
      auctionEndsAt: auctionEndsAt === undefined ? undefined : new Date(auctionEndsAt).toISOString(),
    }),
  );
