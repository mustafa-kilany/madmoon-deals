// Offers, chats and blocking (PLAN.md W5.2), the app's frontend/src/services/negotiation/http.ts with its
// converters (services/negotiation/dto.ts), so an offer and a chat are the same objects on both.
// Signed in, in the browser only (W-D16).
import type { ChatMessage, Offer, OfferStatus } from '@app/lib/types';
import { toMessage, toOffer, type MessageDto, type OfferDto } from '@app/services/negotiation/dto';
import { api } from '~/api/client';

const part = encodeURIComponent;

export async function makeOffer({ itemId, amountFils }: { itemId: string; amountFils: number }): Promise<{ offer: Offer; chatId: string }> {
  const { offer, chatId } = await api.post<{ offer: OfferDto; chatId: string }>(`/listings/${part(itemId)}/offers`, { amountFils });
  return { offer: toOffer(offer), chatId };
}

export const getOffer = async (offerId: string): Promise<Offer> => toOffer(await api.get<OfferDto>(`/offers/${part(offerId)}`));

export const respondToOffer = async ({
  offerId,
  status,
  counterAmountFils,
}: {
  offerId: string;
  status: OfferStatus;
  counterAmountFils?: number;
}): Promise<Offer> => toOffer(await api.post<OfferDto>(`/offers/${part(offerId)}/respond`, { status, counterAmountFils }));

export const getChatMessages = async (chatId: string): Promise<ChatMessage[]> =>
  (await api.get<MessageDto[]>(`/chats/${part(chatId)}/messages`)).map(toMessage);

export const sendMessage = async ({ chatId, text }: { chatId: string; text: string }): Promise<ChatMessage> =>
  toMessage(await api.post<MessageDto>(`/chats/${part(chatId)}/messages`, { text }));

export async function markChatRead({ chatId, messageId }: { chatId: string; messageId: string }): Promise<void> {
  await api.post<void>(`/chats/${part(chatId)}/read`, { messageId });
}

export async function blockUser(userId: string): Promise<void> {
  await api.post<void>('/me/blocked', { userId });
}
