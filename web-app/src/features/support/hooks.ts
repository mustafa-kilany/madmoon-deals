// The support conversation (PLAN.md W7.2), like the app's frontend/src/features/support/SupportScreen.tsx:
// the same query key, so the live socket's "support" event (api/live.ts) refreshes it, and the same polls
// (faster while the socket is down). Signed in, in the browser only.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { config } from '@app/config';
import {
  toSupportChat,
  toSupportMessage,
  type SupportChat,
  type SupportChatDto,
  type SupportMessage,
  type SupportMessageDto,
} from '@app/services/support/dto';
import { api } from '~/api/client';
import { useLiveAccountStatus } from '~/api/live';
import { queryKeys } from '~/api/queryClient';

/** The support email and my conversation, oldest first. Reading it marks the team's replies read. */
export const getSupport = async (): Promise<SupportChat> => toSupportChat(await api.get<SupportChatDto>('/support'));

export const sendSupportMessage = async ({ text, orderId }: { text: string; orderId?: string }): Promise<SupportMessage> =>
  toSupportMessage(await api.post<SupportMessageDto>('/support/messages', { text, orderId }));

export function useSupportChat() {
  const { connected } = useLiveAccountStatus();
  return useQuery({
    queryKey: queryKeys.support,
    queryFn: getSupport,
    refetchInterval: connected ? config.pollMs.chatLive : config.pollMs.chat,
  });
}

export function useSendSupportMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: sendSupportMessage,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.support }),
  });
}

/** The order number from `?order=`, as the server takes it (upper case, at most 20), or nothing. */
export function orderFromQuery(value: string | null): string | undefined {
  const order = value?.trim().toUpperCase();
  return order && order.length <= 20 && /^[A-Z0-9-]+$/.test(order) ? order : undefined;
}
