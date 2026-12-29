// Links the courier taps: call a phone, or find an address in the maps app.

import type { DeliveryDetails } from '@/lib/types';

/** tel: link, or null when there's no number yet (seller hasn't given the pickup). */
export const callUrl = (phone: string) =>
  phone.trim() ? `tel:${phone.replace(/[^\d+]/g, '')}` : null;

/**
 * The exact place when the buyer shared it; otherwise a maps search for the
 * address in its area, which can land streets away. Google's universal link
 * opens the Google Maps app on Android and iPhone (or the browser without it).
 */
export const mapsUrl = (stop: DeliveryDetails, areaName: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    stop.spot
      ? `${stop.spot.lat},${stop.spot.lng}`
      : [stop.address.trim(), areaName, 'Jordan'].filter(Boolean).join(', '),
  )}`;
