// Offers and chats, like the app's frontend/src/features/offers/hooks/useNegotiation.ts: the same hook
// names, options and query keys, so the live socket's "chat" event (api/live.ts, the app's
// applyAccountEvent) refreshes exactly what the pages show. The frame uses the chats list for the number
// on the Chats tab and link; the offer and chat pages (W5.2) use the rest.
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { config } from '@app/config';
import type { ChatThread } from '@app/lib/types';
import { toThread, type ThreadDto } from '@app/services/negotiation/dto';
import { api } from '~/api/client';
import { useLiveAccountStatus } from '~/api/live';
import { queryKeys } from '~/api/queryClient';
import { useSessionStore } from '~/stores/session';
import { blockUser, getChatMessages, getOffer, makeOffer, markChatRead, respondToOffer, sendMessage } from './api';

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

/**
 * How often the chat pages ask again: slowly while the live socket carries the changes, quickly while it
 * is down (the app's ChatsScreen). A hidden tab asks for nothing (TanStack Query pauses polls there).
 */
export function useChatPollMs(): number {
  const { connected } = useLiveAccountStatus();
  return connected ? config.pollMs.chatLive : config.pollMs.chat;
}

export const useOffer = (offerId: string | undefined) =>
  useQuery({ queryKey: queryKeys.offer(offerId ?? ''), queryFn: () => getOffer(offerId!), enabled: !!offerId });

export function useMakeOffer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: makeOffer,
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKeys.chats }),
  });
}

export function useRespondToOffer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: respondToOffer,
    onSuccess: offer => {
      client.setQueryData(queryKeys.offer(offer.id), offer);
      // Threads and every conversation (the answer is posted as a message).
      void client.invalidateQueries({ queryKey: queryKeys.chats });
    },
  });
}

export const useChatMessages = (chatId: string, pollMs: number | false) =>
  useQuery({ queryKey: queryKeys.chatMessages(chatId), queryFn: () => getChatMessages(chatId), enabled: !!chatId, refetchInterval: pollMs });

/** Read up to this message. The count clears at once; the server tells this person's other devices. */
export function useMarkChatRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: markChatRead,
    onSuccess: (_, { chatId }) => {
      client.setQueryData<ChatThread[]>(queryKeys.chats, threads =>
        threads?.map(thread => (thread.id === chatId ? { ...thread, unreadCount: 0 } : thread)),
      );
    },
  });
}

export function useSendMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: sendMessage,
    onSuccess: (_, { chatId }) => {
      void client.invalidateQueries({ queryKey: queryKeys.chatMessages(chatId) });
      void client.invalidateQueries({ queryKey: queryKeys.chats });
    },
  });
}

/** Blocking hides their chats and listings: refresh both, as the app. */
export function useBlockUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: blockUser,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.blocked });
      void client.invalidateQueries({ queryKey: queryKeys.chats });
      void client.invalidateQueries({ queryKey: queryKeys.items });
    },
  });
}
