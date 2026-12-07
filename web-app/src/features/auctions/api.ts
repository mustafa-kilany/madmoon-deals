// Placing a bid (PLAN.md W5.3), as the app's negotiationService.placeBid
// (frontend/src/services/negotiation/http.ts): POST /listings/:id/bids with the amount in fils. The
// server checks everything (signed in, not your own auction, not ended, at least the current bid + the
// step) and answers with the bid it kept.
import type { Bid } from '@app/lib/types';
import { toBid, type BidDto } from '@app/services/negotiation/dto';
import { api } from '~/api/client';

export type PlaceBidInput = { itemId: string; amountFils: number };

export const placeBid = async ({ itemId, amountFils }: PlaceBidInput): Promise<Bid> =>
  toBid(await api.post<BidDto>(`/listings/${encodeURIComponent(itemId)}/bids`, { amountFils }));
