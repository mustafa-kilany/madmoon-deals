import { ADDRESS_MAX, ADDRESS_MIN, NOTES_MAX, normalizeJordanMobile, validSpot } from '@/lib/delivery';
import { z } from 'zod';
import { cityIds } from '../../reference';

// docs/API.md → DeliveryDetails. The same limits as the app's checkout form
// (frontend/src/lib/delivery.ts), so the form and the server never disagree.

export const deliveryDetails = z.object({
  name: z.string().trim().min(2).max(60),
  // Sent as typed ("+962 79 123 4567"); stored as 0791234567.
  phone: z
    .string()
    .max(30)
    .transform((value, ctx) => {
      const phone = normalizeJordanMobile(value);
      if (!phone) ctx.addIssue({ code: 'custom', message: 'a Jordanian mobile number (077, 078, 079)' });
      return phone ?? '';
    }),
  cityId: z.string().refine(id => cityIds.has(id), 'an area id from GET /cities'),
  address: z.string().trim().min(ADDRESS_MIN).max(ADDRESS_MAX),
  notes: z
    .string()
    .trim()
    .max(NOTES_MAX)
    .optional()
    .transform(value => value || undefined),
  // The exact place, when the buyer shared it: for the driver's map.
  spot: z
    .object({ lat: z.number(), lng: z.number() })
    .optional()
    .transform((value, ctx) => {
      if (!value) return undefined;
      const spot = validSpot(value);
      if (!spot) ctx.addIssue({ code: 'custom', message: 'a place in Jordan' });
      return spot;
    }),
});

export type DeliveryInput = z.infer<typeof deliveryDetails>;

/**
 * Where the courier collects an item (B14.5), given with the listing: the
 * seller's phone and street address. The name is the seller's and the area is
 * the listing's, so they aren't asked again.
 */
export const pickupDetails = deliveryDetails.pick({ phone: true, address: true, notes: true });
export type PickupInput = z.infer<typeof pickupDetails>;

/** DeliveryDetails → the order's delivery* columns. */
export const deliveryColumns = (d: DeliveryInput) => ({
  deliveryName: d.name,
  deliveryPhone: d.phone,
  deliveryCityId: d.cityId,
  deliveryAddress: d.address,
  deliveryNotes: d.notes ?? null,
  deliveryLat: d.spot?.lat ?? null,
  deliveryLng: d.spot?.lng ?? null,
});

/** The order's exact delivery place, for the buyer and the assigned driver only. */
export const spotOf = (o: { deliveryLat: number | null; deliveryLng: number | null }) =>
  o.deliveryLat !== null && o.deliveryLng !== null ? { spot: { lat: o.deliveryLat, lng: o.deliveryLng } } : {};

/** A listing's pickup → its pickup* columns. */
export const listingPickupColumns = (p: PickupInput) => ({
  pickupPhone: p.phone,
  pickupAddress: p.address,
  pickupNotes: p.notes ?? null,
});
