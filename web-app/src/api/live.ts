// Live updates (PLAN.md W2.5, PATTERNS.md §6), with the app's own helpers
// (frontend/src/services/negotiation/live.ts): they connect, retry with a growing random wait, notice a
// dead connection, and put what arrives into the app's query keys.
//
// * The account socket (/v1/me/live): one per tab for a signed-in customer, opened in routes/lang.tsx.
//   A browser can't put a header on a socket; it sends the session cookie by itself (W1.4).
// * An auction's socket (/v1/listings/:id/live): public, on that auction's page only.
// Both close while the tab is hidden and open again when it's back, then catch up, as the app does
// when it goes to the background. Polling stays on as the safety net (config.pollMs).
//
// The start* functions hold the logic (and the tests check them); the hooks only wire them to React.
import { useEffect, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { config } from '@app/config';
import { applyAccountEvent, applyLiveBid, connectLiveAccount, connectLiveBids } from '@app/services/negotiation/live';
import { useReconnecting } from '~/hooks/useReconnecting';
import { apiBaseUrl } from './client';
import { getQueryClient, queryKeys } from './queryClient';

const liveBase = () => apiBaseUrl().replace(/^http/, 'ws');
export const liveAccountUrl = () => `${liveBase()}/me/live`;
export const liveBidsUrl = (itemId: string) => `${liveBase()}/listings/${encodeURIComponent(itemId)}/live`;

type Status = { connected: boolean; trying: boolean };
type OnStatus = (status: Status) => void;

/**
 * Runs `connect` while the tab is visible: stops it when the tab is hidden and starts it again when
 * it's back. Returns the function that stops it for good.
 */
export function whileVisible(connect: () => () => void, onStatus: OnStatus, page: Document = document): () => void {
  let disconnect: (() => void) | undefined;
  const start = () => {
    if (disconnect) return;
    onStatus({ connected: false, trying: true });
    disconnect = connect();
  };
  const stop = () => {
    disconnect?.();
    disconnect = undefined;
    onStatus({ connected: false, trying: false });
  };
  const changed = () => (page.visibilityState === 'visible' ? start() : stop());
  if (page.visibilityState === 'visible') start();
  page.addEventListener('visibilitychange', changed);
  return () => {
    page.removeEventListener('visibilitychange', changed);
    stop();
  };
}

/** The signed-in person's socket: says what changed; the app's helper refreshes those queries. */
export function startLiveAccount(client: QueryClient, onStatus: OnStatus, page: Document = document) {
  return whileVisible(
    () =>
      connectLiveAccount(() => new WebSocket(liveAccountUrl()), {
        onEvent: event => applyAccountEvent(client, event),
        onUp: () => {
          onStatus({ connected: true, trying: true });
          // Anything that happened while it wasn't connected (hidden tab, network gap).
          applyAccountEvent(client, { type: 'chat', chatId: '' });
          applyAccountEvent(client, { type: 'support' });
          applyAccountEvent(client, { type: 'notifications' });
        },
        onDown: () => onStatus({ connected: false, trying: true }),
      }),
    onStatus,
    page,
  );
}

/** One auction's socket: each bid goes straight into the listing and its bids. */
export function startLiveAuction(client: QueryClient, itemId: string, onStatus: OnStatus, page: Document = document) {
  return whileVisible(
    () =>
      connectLiveBids(liveBidsUrl(itemId), {
        onBid: (bid, endsAt) => {
          applyLiveBid(client, bid, endsAt).catch(() => {}); // the next poll has it anyway
        },
        onUp: () => {
          onStatus({ connected: true, trying: true });
          void client.invalidateQueries({ queryKey: queryKeys.item(itemId) });
          void client.invalidateQueries({ queryKey: ['bids', itemId] });
        },
        onDown: () => onStatus({ connected: false, trying: true }),
      }),
    onStatus,
    page,
  );
}

const useLiveAccountStore = create(() => ({ connected: false, reconnecting: false }));

/** Pages poll slowly while the account socket is up (config.pollMs.chatLive) and warn when it's been down. */
export const useLiveAccountStatus = () => useLiveAccountStore();

// The browser tests' own build (VITE_E2E, e2e/run.cjs) can see whether the socket is up. Never in a real build.
if (import.meta.env.VITE_E2E === '1' && typeof window !== 'undefined') Object.assign(window, { __madmoonLive: useLiveAccountStore });

/** Mounted once, in routes/lang.tsx: `enabled` for a signed-in customer (not a courier, W-D6). */
export function useLiveAccount(enabled: boolean) {
  const [status, setStatus] = useState<Status>({ connected: false, trying: false });
  const reconnecting = useReconnecting(status.connected, status.trying);

  useEffect(() => {
    useLiveAccountStore.setState({ connected: status.connected, reconnecting });
  }, [status.connected, reconnecting]);

  useEffect(() => {
    if (!enabled) return;
    return startLiveAccount(getQueryClient(), setStatus);
  }, [enabled]);
}

/**
 * An auction page's live bids. `pollMs`: how often its listing and bids should still be fetched
 * (slowly with the socket up, quickly without), as the app's auction screen does.
 */
export function useLiveAuction(itemId: string | undefined) {
  const [status, setStatus] = useState<Status>({ connected: false, trying: false });

  useEffect(() => {
    if (!itemId) return;
    return startLiveAuction(getQueryClient(), itemId, setStatus);
  }, [itemId]);

  return {
    connected: status.connected,
    reconnecting: useReconnecting(status.connected, status.trying),
    pollMs: status.connected ? config.pollMs.auctionLive : config.pollMs.auction,
  };
}
