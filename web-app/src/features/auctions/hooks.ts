// The auction pages' hooks (PLAN.md W3.5), on the catalog's queries with the app's keys
// (frontend/src/features/catalog/hooks/useCatalog.ts: useAuctionsWon; features/offers/hooks/
// useNegotiation.ts: useBids), so the live socket's bids (api/live.ts, the app's applyLiveBid) land in
// exactly what the page shows.
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { config } from '@app/config';
import type { Bid, Item } from '@app/lib/types';
import { applyLiveBid } from '@app/services/negotiation/live';
import { useLiveAuction } from '~/api/live';
import { queryKeys } from '~/api/queryClient';
import { useAuctionsWon, useBids, useItem } from '~/features/catalog/hooks';
import { useIsCustomer } from '~/features/offers/hooks';
import { placeBid } from './api';

/**
 * Auctions this person won and hasn't paid for yet (GET /me/auctions-won): the Auctions page, and the
 * account page after the merge (W4.4). Asked only for a signed-in customer: a guest's call would 401.
 */
export function useWonAuctions() {
  const enabled = useIsCustomer();
  const query = useAuctionsWon({ enabled });
  return { ...query, items: enabled ? (query.data ?? []) : [] };
}

/**
 * One auction, live, as the app's AuctionBiddingScreen: the socket puts each bid straight into the
 * listing and its bids; the polls are the safety net (slow while the socket is up, quick while it's
 * down, and quick again once the end has passed, when the server's closing job decides the winner).
 */
export function useLiveAuctionPage(initial: Item, initialBids?: Bid[]) {
  const live = useLiveAuction(initial.id);
  const { data: item = initial } = useItem(initial.id, {
    initial,
    pollMs: current => (live.connected && current?.auction && Date.now() < current.auction.endsAt ? config.pollMs.auctionLive : config.pollMs.auction),
  });
  const { data: bids = [], isPending: bidsLoading } = useBids(initial.id, live.pollMs, initialBids);
  return { item, bids, bidsLoading, reconnecting: live.reconnecting };
}

/**
 * Places a bid (W5.3), as the app’s usePlaceBid: nothing changes on the page until the server has kept
 * the bid; then its answer goes into the listing and its bids (as a live bid would), and both are asked
 * for again.
 */
export function usePlaceBid() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: placeBid,
    onSuccess: async (bid, { itemId }) => {
      await applyLiveBid(client, bid).catch(() => {}); // the refresh below has it anyway
      void client.invalidateQueries({ queryKey: ['bids', itemId] });
      void client.invalidateQueries({ queryKey: queryKeys.items });
    },
    // Refused (outbid meanwhile, ended): read the listing and its bids again, so the page is the server's.
    onError: (_error, { itemId }) => {
      void client.invalidateQueries({ queryKey: queryKeys.item(itemId) });
      void client.invalidateQueries({ queryKey: ['bids', itemId] });
    },
  });
}

/**
 * The end a late bid moved the auction to, once its end time has moved later while the page is open
 * (a bid in the last 45 seconds adds 45 seconds): the notice shows it. An earlier end (the listing read
 * again) is not a late bid. Worked out while drawing, so there is no extra render.
 */
export function useLateBidEnd(endsAt: number | undefined): number | undefined {
  const [seen, setSeen] = useState(endsAt);
  const [movedTo, setMovedTo] = useState<number>();
  if (endsAt !== seen) {
    setSeen(endsAt);
    if (endsAt !== undefined && seen !== undefined && endsAt > seen) setMovedTo(endsAt);
  }
  return movedTo;
}
