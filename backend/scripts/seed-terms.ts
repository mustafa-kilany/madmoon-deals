// Demo accounts (scripts/seed.ts, seed-listings.ts) have accepted the current
// terms, as POST /me/terms records it, so the app's and the website's new-terms
// prompt doesn't stop a demo log-in.

import { LEGAL_VERSION } from '@/legal';

export const acceptedTerms = () => ({ termsVersion: LEGAL_VERSION, termsAcceptedAt: new Date() });
