// Couriers on the website (PLAN.md W-D6, W7.4): drivers work from the phone app only. What decides it,
// for the notice (CourierGate) and the frame's courier parts (the top bar, the bottom bar, the side menu).
import { useSessionStore } from '~/stores/session';

/** The app on Google Play: the app's own address (frontend/src/components/UpdateRequiredScreen.tsx). */
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.madmoondeals';

/** The pages a courier still opens on the website: the terms, the privacy policy and support. */
export function courierMayOpen(pathname: string): boolean {
  const [, page, doc] = pathname.split('/').filter(Boolean);
  if (page === 'support') return true;
  return page === 'legal' && (doc === 'terms' || doc === 'privacy');
}

/**
 * A courier's account is signed in: from `/me`, or, until it answers, from the hint this browser kept
 * last time (so a driver doesn't see the shop for a moment first). `/me` is the truth: a hint whose
 * session has ended turns into a guest.
 */
export function useIsCourier(): boolean {
  return useSessionStore(s =>
    s.status === 'signedIn' ? s.user?.role === 'courier' : s.status === 'unknown' && s.hint?.role === 'courier',
  );
}
