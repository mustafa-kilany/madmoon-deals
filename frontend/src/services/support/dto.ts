// The support chat as it travels (docs/API.md → Support) and its converter. No client and no
// React Native here: the customer website uses the same types and converter (web-app/PLAN.md W-D17).

import { fromIso } from '../api/wire';

export type SupportMessage = {
  id: string;
  /** true = Madmoon Deals support wrote it. */
  fromSupport: boolean;
  text: string;
  /** The order it's about, if any. */
  orderId?: string;
  createdAt: number;
};

export type SupportChat = { email: string; messages: SupportMessage[] };

export type SupportMessageDto = Omit<SupportMessage, 'createdAt'> & {
  createdAt: string;
};
export type SupportChatDto = { email: string; messages: SupportMessageDto[] };

export const toSupportMessage = (m: SupportMessageDto): SupportMessage => ({
  ...m,
  createdAt: fromIso(m.createdAt),
});

export const toSupportChat = (chat: SupportChatDto): SupportChat => ({
  email: chat.email,
  messages: chat.messages.map(toSupportMessage),
});
