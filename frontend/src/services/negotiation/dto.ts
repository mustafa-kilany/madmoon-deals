// Offers, bids and chats as they travel (docs/API.md → Negotiation & Chat) and their converters
// to app types. No client and no React Native here: the customer website uses these same
// converters (web-app/PLAN.md W-D17).

import type { Bid, ChatMessage, ChatThread, Offer } from '@/lib/types';
import { fromIso, type Dated } from '../api/wire';

export type OfferDto = Dated<Offer, 'createdAt'>;
export type BidDto = Dated<Bid, 'createdAt'>;
export type ThreadDto = Dated<ChatThread, 'updatedAt'>;
export type MessageDto = Omit<Dated<ChatMessage, 'createdAt'>, 'offer'> & {
  offer?: OfferDto;
};

export const toOffer = (o: OfferDto): Offer => ({
  ...o,
  createdAt: fromIso(o.createdAt),
});
export const toBid = (b: BidDto): Bid => ({
  ...b,
  createdAt: fromIso(b.createdAt),
});
export const toThread = (t: ThreadDto): ChatThread => ({
  ...t,
  updatedAt: fromIso(t.updatedAt),
});
export const toMessage = ({ offer, ...m }: MessageDto): ChatMessage => ({
  ...m,
  createdAt: fromIso(m.createdAt),
  offer: offer && toOffer(offer),
});
