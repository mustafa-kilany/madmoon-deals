// The notification inbox (BACKEND_REVIEW M2; docs/API.md → Live Updates & Notifications): every push
// the server sent is kept, so nothing is missed with notifications off or on a new phone. Always the
// real API (customers and drivers both get pushes), so there is no mock version. Types and
// converter: ./dto.ts.

import type { Lang } from '@/lib/types';
import { api } from '../api/client';
import { toInbox, type Inbox, type InboxDto } from './dto';

export type { Inbox, InboxItem } from './dto';

export const notificationsService = {
  /** Newest first, in the app's language. */
  get: async (lang: Lang): Promise<Inbox> =>
    toInbox(await api.get<InboxDto>(`/me/notifications?lang=${lang}`)),
  /** Opening the inbox reads everything in it. */
  markRead: () => api.post<void>('/me/notifications/read'),
};
