// The website's TanStack Query client (PLAN.md W-D16, PATTERNS.md §4.2), like the app's
// frontend/src/services/queryClient.ts: the same defaults and the app's own query keys, so the
// app's live helpers and refreshes work here unchanged. A browser tab already tells Query when it's
// hidden or back in front, so the app's AppState listener isn't needed.
import { QueryClient, type QueryKey } from '@tanstack/react-query';
import { queryKeys } from '@app/services/queryKeys';

export { queryKeys };

export const queryDefaults = { queries: { staleTime: 60_000, retry: 1 } };

/** A new client: on the server, one for each page it renders, so nothing is shared between visitors. */
export const makeQueryClient = () => new QueryClient({ defaultOptions: queryDefaults });

let browserClient: QueryClient | undefined;

/**
 * The client for this page: a new one on the server, and one for the whole tab in the browser, so the
 * session store can clear private data from it at sign-out. root.tsx: useState(getQueryClient).
 */
export function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return makeQueryClient();
  browserClient ??= makeQueryClient();
  return browserClient;
}

/**
 * Data that belongs to the person signed in, removed at sign-out (PATTERNS.md §5). Everything else
 * (listings, categories, bids) is public and stays, so the page doesn't empty itself.
 */
const privateRoots = new Set<unknown>([
  queryKeys.me[0], // me, my listings, blocked people, my orders
  queryKeys.chats[0],
  'offers',
  queryKeys.support[0],
  'notifications',
  'courier',
  'auctions-won',
  'business', // W10: the company, its RFPs, bids and contracts
]);

export const isPrivateQuery = (key: QueryKey) => privateRoots.has(key[0]);

export const removePrivateQueries = (client: QueryClient) => client.removeQueries({ predicate: query => isPrivateQuery(query.queryKey) });
