// The inbox and its unread number, for the bell's dot, like the app's
// frontend/src/features/notifications/useInbox.ts: the same query key, so the live socket's
// "notifications" event (api/live.ts) refreshes it, and the same polls (faster while the socket is
// down). Signed-in customers only. The notifications page (W7.1) marks them read.
import { queryOptions, useQuery } from '@tanstack/react-query';
import { config } from '@app/config';
import { toInbox, type Inbox, type InboxDto } from '@app/services/notifications/dto';
import { api } from '~/api/client';
import { useLiveAccountStatus } from '~/api/live';
import { queryKeys } from '~/api/queryClient';
import { useWordsLang } from '~/hooks/useLang';
import type { Lang } from '~/i18n';
import { useIsCustomer } from '~/features/offers/hooks';

/** Signed in, in the browser only. Newest first, in the page's language. */
export const getInbox = async (lang: Lang): Promise<Inbox> => toInbox(await api.get<InboxDto>(`/me/notifications?lang=${lang}`));

/** Reads them all (the page does it when it opens). */
export const markInboxRead = () => api.post<void>('/me/notifications/read');

export const inboxQuery = (lang: Lang, { enabled, connected }: { enabled: boolean; connected: boolean }) =>
  queryOptions({
    queryKey: queryKeys.notifications(lang),
    queryFn: () => getInbox(lang),
    enabled,
    refetchInterval: connected ? config.pollMs.chatLive : config.pollMs.chat,
  });

export function useInbox() {
  const enabled = useIsCustomer();
  const lang = useWordsLang();
  const { connected } = useLiveAccountStatus();
  return useQuery(inboxQuery(lang, { enabled, connected }));
}

export function useUnreadNotifications(): number {
  const enabled = useIsCustomer();
  const unread = useInbox().data?.unreadCount ?? 0;
  return enabled ? unread : 0;
}
