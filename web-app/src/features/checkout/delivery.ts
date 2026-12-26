// The checkout's helpers that need no page (PLAN.md W5.4): the delivery details from last time (the app
// keeps them in its storage as 'checkout.lastDelivery'; here per person in this browser, forgotten at every
// sign-out with the rest of what's personal: stores/session.ts PRIVATE_KEYS), and the address from the
// browser's location, as the app's features/checkout/hooks/useDeliveryLocation.ts: one precise fix → the
// nearest area and, when the fix is close enough, the street from GET /geocode/reverse.
import { SPOT_ACCURACY_M, validSpot } from '@app/lib/delivery';
import { distanceKm, nearestCity } from '@app/lib/places';
import type { City, DeliveryDetails, Position } from '@app/lib/types';
import { PRIVATE_KEYS } from '~/stores/session';

const deliveryKey = (userId: string) => `${PRIVATE_KEYS.lastDelivery}${userId}`;

export function loadDelivery(userId: string): Partial<DeliveryDetails> {
  try {
    const saved = JSON.parse(localStorage.getItem(deliveryKey(userId)) ?? '{}') as unknown;
    if (!saved || typeof saved !== 'object') return {};
    const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
    const { name, phone, cityId, address, notes, spot } = saved as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries({ name: text(name), phone: text(phone), cityId: text(cityId), address: text(address), notes: text(notes), spot: validSpot(spot) }).filter(
        ([, value]) => value !== undefined,
      ),
    );
  } catch {
    return {};
  }
}

export function saveDelivery(userId: string, delivery: DeliveryDetails) {
  try {
    localStorage.setItem(deliveryKey(userId), JSON.stringify(delivery));
  } catch {
    // Storage switched off: next time starts empty, as the first time did.
  }
}

/** As the app: a fix this close gives the street; a rougher one only the area. */
export const STREET_ACCURACY_M = 150;
/** Further than this from every area centre = not in Jordan. */
const MAX_AREA_KM = 60;

export type Fix = Position & { accuracy: number };
/** cityId missing = outside Jordan; address '' = only the area is known; spot missing = too rough to send a driver to. */
export type FoundAddress = { cityId?: string; address: string; spot?: Position };

export async function addressAt(fix: Fix, cities: City[], lookUpStreet: (position: Position) => Promise<string>): Promise<FoundAddress> {
  const area = nearestCity(cities, fix);
  if (!area || distanceKm(area, fix) > MAX_AREA_KM) return { address: '' };
  const address = fix.accuracy <= STREET_ACCURACY_M ? await lookUpStreet(fix).catch(() => '') : '';
  const spot = fix.accuracy <= SPOT_ACCURACY_M ? validSpot(fix) : undefined;
  return { cityId: area.id, address, ...(spot && { spot }) };
}

export class LocateError extends Error {
  constructor(readonly reason: 'denied' | 'unavailable') {
    super(reason);
  }
}

/** The browser's own question, then one precise fix. */
export function locateInBrowser(timeoutMs = 15_000): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return reject(new LocateError('unavailable'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      error => reject(new LocateError(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable')),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/** The app's words for a failed locate. */
export const locateErrorKey = (error: unknown) =>
  error instanceof LocateError && error.reason === 'denied' ? ('location.denied' as const) : ('location.unavailable' as const);
