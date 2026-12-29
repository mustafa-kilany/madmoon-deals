// Reporting a listing or a person (PLAN.md W7.6), as the app's services/negotiation/http.ts `report`:
// POST /reports. The server checks the reason, the details' length and that the target exists.
import { useMutation } from '@tanstack/react-query';
import type { ReportReason } from '@app/lib/types';
import { api } from '~/api/client';

export type ReportTarget = { type: 'listing' | 'user'; id: string };

/** The app's reasons, in its order. */
export const REASONS: ReportReason[] = ['scam', 'prohibited', 'offensive', 'wrong_info', 'other'];
export const DETAILS_MAX = 500;

/** What `?listing=<id>` or `?user=<id>` asks to report; nothing without one (or with both). */
export function reportTarget(params: URLSearchParams): ReportTarget | undefined {
  const listing = params.get('listing')?.trim();
  const user = params.get('user')?.trim();
  if (listing && !user) return { type: 'listing', id: listing };
  if (user && !listing) return { type: 'user', id: user };
  return undefined;
}

export async function sendReport({ target, reason, details }: { target: ReportTarget; reason: ReportReason; details?: string }) {
  await api.post<void>('/reports', { targetType: target.type, targetId: target.id, reason, details });
}

export const useReport = () => useMutation({ mutationFn: sendReport });
