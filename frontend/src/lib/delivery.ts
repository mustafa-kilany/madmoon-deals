// Delivery details: Jordanian mobile numbers and the checks the checkout
// form and the server (docs/API.md → POST /orders) both apply.

import type { DeliveryDetails, Position } from './types';

/**
 * "+962 79 123 4567", "00962791234567", "791234567" → "0791234567".
 * Returns undefined unless it is a Jordanian mobile (077 / 078 / 079).
 */
export function normalizeJordanMobile(input: string): string | undefined {
  const digits = input.replace(/\D/g, '');
  const local = digits.startsWith('00962')
    ? digits.slice(5)
    : digits.startsWith('962')
    ? digits.slice(3)
    : digits.startsWith('0')
    ? digits.slice(1)
    : digits;
  return /^7[789]\d{7}$/.test(local) ? `0${local}` : undefined;
}

export const ADDRESS_MIN = 5;
export const ADDRESS_MAX = 200;
export const NOTES_MAX = 200;

export type DeliveryProblem = 'name' | 'phone' | 'cityId' | 'address' | 'notes';

/** Every field that is missing or invalid (empty = ready to send). */
export function deliveryProblems(
  d: Partial<DeliveryDetails> | undefined,
): DeliveryProblem[] {
  const problems: DeliveryProblem[] = [];
  if ((d?.name?.trim().length ?? 0) < 2) problems.push('name');
  if (!normalizeJordanMobile(d?.phone ?? '')) problems.push('phone');
  if (!d?.cityId) problems.push('cityId');
  const address = d?.address?.trim().length ?? 0;
  if (address < ADDRESS_MIN || address > ADDRESS_MAX) problems.push('address');
  if ((d?.notes?.length ?? 0) > NOTES_MAX) problems.push('notes');
  return problems;
}

/** A fix rougher than this is no use to a driver, so it isn't kept. */
export const SPOT_ACCURACY_M = 100;

/** The exact place to about a metre, or undefined if it isn't one in Jordan. */
export function validSpot(value: unknown): Position | undefined {
  const { lat, lng } = (value ?? {}) as Partial<Position>;
  if (typeof lat !== 'number' || typeof lng !== 'number') return undefined;
  if (!(lat >= 29 && lat <= 33.5 && lng >= 34.8 && lng <= 39.4))
    return undefined;
  return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
}

/** An exact place, with the area and address it was shared for. */
export type SharedSpot = { spot: Position; cityId: string; address: string };

// Words nearly every address has, so they don't show that two are the same place.
const COMMON_WORDS = new Set(
  'st street rd road building bldg floor flat apartment apt near the شارع الشارع بناية البناية عمارة العمارة طابق الطابق شقة الشقة قرب'.split(
    ' ',
  ),
);
const placeWords = (address: string) =>
  address
    .toLowerCase()
    .split(/[\s,،.;:/()-]+/)
    .filter(word => word && !COMMON_WORDS.has(word));

/**
 * The exact place, while the address is still the one it was shared for. Adding
 * a building or floor keeps it; another area or street doesn't, or the driver
 * would be sent to the old address.
 */
export function spotFor(
  shared: SharedSpot | undefined,
  delivery: Pick<DeliveryDetails, 'cityId' | 'address'>,
): Position | undefined {
  if (!shared || shared.cityId !== delivery.cityId) return undefined;
  const before = placeWords(shared.address);
  const now = new Set(placeWords(delivery.address));
  const kept = before.filter(word => now.has(word)).length;
  return kept * 2 >= before.length ? shared.spot : undefined;
}

/**
 * Where the buyer's last order went, for a phone or browser that has nothing
 * saved (new, or signed out since). Orders newest first; old ones have lost
 * their address (90 days).
 */
export const lastOrderDelivery = (
  orders: { delivery: DeliveryDetails }[] | undefined,
): Partial<DeliveryDetails> => orders?.find(o => o.delivery.address)?.delivery ?? {};
