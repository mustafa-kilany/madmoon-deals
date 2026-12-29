// Madmoon Deals' support team (BACKEND_PLAN B15.6; docs/API.md → Support): the
// support email and one chat per person. Always the real API (customers and
// drivers both use it), so there is no mock version. Types and converter: ./dto.ts.

import { api } from '../api/client';
import {
  toSupportChat,
  toSupportMessage,
  type SupportChat,
  type SupportChatDto,
  type SupportMessage,
  type SupportMessageDto,
} from './dto';

export type { SupportChat, SupportMessage } from './dto';

export const supportService = {
  /** The support email and my conversation, oldest first. */
  getChat: async (): Promise<SupportChat> =>
    toSupportChat(await api.get<SupportChatDto>('/support')),
  send: async (text: string, orderId?: string): Promise<SupportMessage> =>
    toSupportMessage(
      await api.post<SupportMessageDto>('/support/messages', { text, orderId }),
    ),
};
