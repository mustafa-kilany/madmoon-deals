// Chats, as the frame needs them: the number on the Chats tab and the top bar's Chats link, like the
// app's frontend/src/features/offers/hooks/useNegotiation.ts (useChatThreads, totalUnread), with its
// query key, so the live socket's "chat" event (api/live.ts) refreshes it. The chats page (W5.2) adds
// the rest of the app's hooks here.
import { queryOptions, useQuery } from '@tanstack/react-query';
import { config } from '@app/config';
import type { ChatThread } from '@app/lib/types';
import { toThread, type ThreadDto } from '@app/services/negotiation/dto';
import { api } from '~/api/client';
import { queryKeys } from '~/api/queryClient';
import { useSessionStore } from '~/stores/session';

/** Signed in, in the browser only. */
export const getChatThreads = async (): Promise<ChatThread[]> => (await api.get<ThreadDto[]>('/chats')).map(toThread);

export const chatThreadsQuery = ({ pollMs, enabled = true }: { pollMs: number | false; enabled?: boolean }) =>
  queryOptions({ queryKey: queryKeys.chats, queryFn: getChatThreads, enabled, refetchInterval: pollMs });

export const useChatThreads = (options: { pollMs: number | false; enabled?: boolean }) => useQuery(chatThreadsQuery(options));

/** Every chat's unread messages together: the number on the Chats tab. */
export const totalUnread = (threads: ChatThread[] = []) => threads.reduce((sum, thread) => sum + thread.unreadCount, 0);

/** Whether the frame may ask for this person's chats and inbox: a signed-in customer (never a guest: a 401 signs out). */
export const useIsCustomer = () => useSessionStore(s => s.status === 'signedIn' && !!s.user && s.user.role !== 'courier');

/** The number on the Chats tab and link, wherever the person is (the app's BottomNav). Guests have no chats. */
export function useUnreadChats(): number {
  const enabled = useIsCustomer();
  const { data } = useChatThreads({ pollMs: config.pollMs.chatLive, enabled });
  return enabled ? totalUnread(data) : 0;
}
