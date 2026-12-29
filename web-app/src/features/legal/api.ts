// The new-terms prompt's one call (PLAN.md W4.5), like the app's authService.acceptTerms
// (frontend/src/services/auth/http.ts): the account accepts the current terms and privacy policy, and the
// API answers with the person, now on that version. Signed in, in the browser only.
import type { User } from '@app/lib/types';
import { api } from '~/api/client';

export const acceptTerms = (version: string) => api.post<User>('/me/terms', { version });
