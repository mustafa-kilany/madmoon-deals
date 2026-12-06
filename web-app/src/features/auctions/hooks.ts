// The auction pages' hooks (PLAN.md W3.5), on the catalog's queries with the app's keys
// (frontend/src/features/catalog/hooks/useCatalog.ts: useAuctionsWon; features/offers/hooks/
// useNegotiation.ts: useBids), so the live socket's bids (api/live.ts, the app's applyLiveBid) land in
// exactly what the page shows.
import { config } from '@app/config';
import type { Bid, Item } from '@app/lib/types';
import { useLiveAuction } from '~/api/live';
import { useAuctionsWon, useBids, useItem } from '~/features/catalog/hooks';
import { useIsCustomer } from '~/features/offers/hooks';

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
