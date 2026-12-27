// The account page's calls (PLAN.md W4.4), like the app's frontend/src/services/auth/http.ts (profile,
// picture, card, a copy of my data, delete) and services/negotiation/http.ts (blocked people). Signed in,
// in the browser only. My listings are the catalog's (features/catalog/api.ts: getMyListings).
import type { BlockedUser, User } from '@app/lib/types';
import type { ProfilePatch } from '@app/services/auth/types';
import { api } from '~/api/client';
import { photoToSend } from '~/lib/photoToSend';

export const updateProfile = (patch: ProfilePatch) => api.patch<User>('/me', patch);

/** The picture, made smaller first; the server checks the bytes and makes the JPEG. Uploaded as photos are (client.ts). */
export async function changeAvatar(photo: File): Promise<User> {
  const form = new FormData();
  form.append('avatar', await photoToSend(photo));
  return api.upload<User>('/me/avatar', form);
}

/** The provider's token, never the card number (S3.2). */
export const savePaymentCard = (cardToken: string) => api.post<User>('/me/payment-card', { cardToken });

export const removePaymentCard = () => api.delete<User>('/me/payment-card');

export const getBlockedUsers = () => api.get<BlockedUser[]>('/me/blocked');

export const unblockUser = (userId: string) => api.delete<void>(`/me/blocked/${encodeURIComponent(userId)}`);

export const exportMyData = () => api.get<unknown>('/me/export');

export const deleteAccount = () => api.delete<void>('/me');
