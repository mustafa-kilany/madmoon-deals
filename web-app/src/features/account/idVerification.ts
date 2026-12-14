// ID verification with Sanad from the website (PLAN.md W7.3, W-D14), as the app's useStartIdVerification:
// the person agrees first (MoDEE's pledge, B15.8), the API answers with Sanad's page, and Sanad sends them
// back through the API to /<lang>/account/id?sanad=<outcome> (W1.5): the page's language goes with it.
import { useMutation } from '@tanstack/react-query';
import { api } from '~/api/client';
import type { Lang } from '~/i18n';

/** What the API's callback puts in `?sanad=` (backend modules/identity/sanad.ts). */
export const SANAD_OUTCOMES = ['verified', 'cancelled', 'expired', 'id_used', 'failed'] as const;
export type SanadOutcome = (typeof SANAD_OUTCOMES)[number];

/** Sanad's page for this check. 503 SANAD_UNAVAILABLE until MoDEE gives access ("coming soon"). */
export const startSanad = (lang: Lang) => api.post<{ redirectUrl: string }>('/me/id-verification/sanad', { consent: true, lang });

export const useStartSanad = () => useMutation({ mutationFn: startSanad });
