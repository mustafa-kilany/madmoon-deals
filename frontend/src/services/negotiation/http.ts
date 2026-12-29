// Negotiation, chat and safety API endpoints (docs/API.md → Negotiation &
// Chat, Safety).

import type { BlockedUser } from '@/lib/types';
import { api } from '../api/client';
import {
  toBid,
  toMessage,
  toOffer,
  toThread,
  type BidDto,
  type MessageDto,
  type OfferDto,
  type ThreadDto,
} from './dto';
import type { NegotiationService } from './types';

export const httpNegotiationService: NegotiationService = {
  makeOffer: async ({ itemId, amountFils }) => {
    const { offer, chatId } = await api.post<{
      offer: OfferDto;
      chatId: string;
    }>(`/listings/${encodeURIComponent(itemId)}/offers`, { amountFils });
    return { offer: toOffer(offer), chatId };
  },

  getOffer: async offerId =>
    toOffer(await api.get<OfferDto>(`/offers/${encodeURIComponent(offerId)}`)),

  respondToOffer: async (offerId, status, counterAmountFils) =>
    toOffer(
      await api.post<OfferDto>(
        `/offers/${encodeURIComponent(offerId)}/respond`,
        { status, counterAmountFils },
      ),
    ),

  getBids: async itemId =>
    (
      await api.get<BidDto[]>(`/listings/${encodeURIComponent(itemId)}/bids`)
    ).map(toBid),

  placeBid: async ({ itemId, amountFils }) =>
    toBid(
      await api.post<BidDto>(`/listings/${encodeURIComponent(itemId)}/bids`, {
        amountFils,
      }),
    ),

  getChatThreads: async () =>
    (await api.get<ThreadDto[]>('/chats')).map(toThread),

  getChatMessages: async chatId =>
    (
      await api.get<MessageDto[]>(
        `/chats/${encodeURIComponent(chatId)}/messages`,
      )
    ).map(toMessage),

  sendMessage: async ({ chatId, text }) =>
    toMessage(
      await api.post<MessageDto>(
        `/chats/${encodeURIComponent(chatId)}/messages`,
        { text },
      ),
    ),

  markChatRead: async (chatId, messageId) => {
    await api.post<void>(`/chats/${encodeURIComponent(chatId)}/read`, {
      messageId,
    });
  },

  report: async ({ target, reason, details }) => {
    await api.post('/reports', {
      targetType: target.type,
      targetId: target.id,
      reason,
      details,
    });
  },

  blockUser: async userId => {
    await api.post('/me/blocked', { userId });
  },

  unblockUser: async userId => {
    await api.delete(`/me/blocked/${encodeURIComponent(userId)}`);
  },

  getBlockedUsers: () => api.get<BlockedUser[]>('/me/blocked'),
};
