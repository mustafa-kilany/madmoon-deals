// For e2e/courier.spec.ts (W7.4): the seeded courier (backend/scripts/seed.ts) and the views that sign
// it in. The test API allows 10 log-ins per email in 15 minutes from one address, and listing.spec and
// saved.spec sign the courier in too: this spec signs it in at most 3 times a run, one per view below.
import type { Page } from '@playwright/test';

export const COURIER = 'courier@madmoondeals.com';

/** The views the signed-in courier test runs in: both phones (beside the app's screens) and a computer. */
export const COURIER_VIEWS = ['phone-ar', 'phone-en', 'computer-en'];

/** How each of those views logs out: from the notice on a signed-in page, or on Home, or from the menu on Home. */
export const LOG_OUT_WAYS: Record<string, { on: string; from: 'notice' | 'menu' }> = {
  'phone-ar': { on: '/account', from: 'notice' },
  'phone-en': { on: '', from: 'notice' },
  'computer-en': { on: '', from: 'menu' },
};

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;
