// The website's TanStack Query client (PLAN.md W-D16, PATTERNS.md §4.2), like the app's
// frontend/src/services/queryClient.ts: the same defaults and the app's own query keys, so the
// app's live helpers and refreshes work here unchanged. A browser tab already tells Query when it's
// hidden or back in front, so the app's AppState listener isn't needed.
import { QueryClient } from '@tanstack/react-query';

export { queryKeys } from '@app/services/queryKeys';

export const queryDefaults = { queries: { staleTime: 60_000, retry: 1 } };

/**
 * A new client: one for each page the server renders (so nothing is shared between visitors) and
 * one for each browser tab. root.tsx makes it with useState(() => makeQueryClient()).
 */
export const makeQueryClient = () => new QueryClient({ defaultOptions: queryDefaults });
