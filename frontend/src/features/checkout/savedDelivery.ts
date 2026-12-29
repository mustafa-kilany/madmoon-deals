// The delivery details from the last order, kept on the phone for each account,
// so the next order needs no typing and no location. Per account: they hold a
// home address and its exact place, and someone else may sign in on this phone.

import { validSpot } from '@/lib/delivery';
import { storage } from '@/lib/storage';
import type { DeliveryDetails } from '@/lib/types';

/** Before 2026-12-26: one address for the whole phone, whoever was signed in. */
const SHARED_KEY = 'checkout.lastDelivery';
const keyOf = (userId: string) => `${SHARED_KEY}:${userId}`;

export function loadDelivery(userId: string): Partial<DeliveryDetails> {
  storage.remove(SHARED_KEY);
  try {
    const { spot, ...saved } = JSON.parse(
      storage.getString(keyOf(userId)) ?? '{}',
    ) as Partial<DeliveryDetails>;
    const place = validSpot(spot);
    return { ...saved, ...(place && { spot: place }) };
  } catch {
    return {};
  }
}

export const saveDelivery = (userId: string, delivery: DeliveryDetails) =>
  storage.set(keyOf(userId), JSON.stringify(delivery));

/** The account was deleted. */
export const forgetDelivery = (userId: string) => {
  storage.remove(keyOf(userId));
};
