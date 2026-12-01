// Recently viewed listings (Home) and recent searches (Search), kept in this browser, like the app's
// frontend/src/features/catalog/historyStore.ts: 8 listings, 6 searches.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { browserStorage, keptStore } from './persist';

const MAX_ITEMS = 8;
const MAX_SEARCHES = 6;

type HistoryState = {
  recentItemIds: string[];
  recentSearches: string[];
  addRecentItem: (id: string) => void;
  addRecentSearch: (query: string) => void;
};

export const useHistoryStore = create<HistoryState>()(
  persist(
    set => ({
      recentItemIds: [],
      recentSearches: [],
      addRecentItem: id => set(s => ({ recentItemIds: [id, ...s.recentItemIds.filter(x => x !== id)].slice(0, MAX_ITEMS) })),
      addRecentSearch: query => {
        const trimmed = query.trim();
        if (!trimmed) return;
        set(s => ({
          recentSearches: [trimmed, ...s.recentSearches.filter(x => x.toLocaleLowerCase() !== trimmed.toLocaleLowerCase())].slice(
            0,
            MAX_SEARCHES,
          ),
        }));
      },
    }),
    { name: 'history', storage: browserStorage, skipHydration: true },
  ),
);

keptStore(useHistoryStore.persist.rehydrate);
