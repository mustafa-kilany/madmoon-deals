// Format, sort, filters and search for each listing browser, keyed by scope ("auctions", "search",
// "category:tech"), like the app's frontend/src/features/catalog/browseStore.ts. Not kept. On the
// website the address is the truth (PATTERNS.md §3, W3.3); this remembers choices between pages.
import { create } from 'zustand';
import { initialBrowseState } from '@app/lib/browsing';
import type { BrowseState } from '@app/lib/types';

type BrowseStore = {
  states: Record<string, BrowseState>;
  patch: (scope: string, auctionOnly: boolean, patch: Partial<BrowseState>) => void;
};

export const useBrowseStore = create<BrowseStore>()(set => ({
  states: {},
  patch: (scope, auctionOnly, patch) =>
    set(s => ({ states: { ...s.states, [scope]: { ...(s.states[scope] ?? initialBrowseState(auctionOnly)), ...patch } } })),
}));

export function useBrowseState(scope: string, auctionOnly: boolean) {
  const state = useBrowseStore(s => s.states[scope]);
  const patch = useBrowseStore(s => s.patch);
  return [state ?? initialBrowseState(auctionOnly), (p: Partial<BrowseState>) => patch(scope, auctionOnly, p)] as const;
}
