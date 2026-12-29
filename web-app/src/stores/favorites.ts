// Saved (favourited) listing ids, like the app's frontend/src/features/favorites/store.ts. Kept in
// this browser for now (PLAN.md W-D18: on the account once the owner decides). Signed in only;
// cleared at sign-out.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { browserStorage, keptStore } from './persist';

type FavoritesState = {
  /** Most recently saved first. */
  ids: string[];
  /** Returns true if the item is now saved. */
  toggle: (id: string) => boolean;
  /** Listings that are gone (sold or taken down): they no longer count as saved. */
  forget: (ids: string[]) => void;
  clear: () => void;
};

export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: id => {
        const saved = get().ids.includes(id);
        set({ ids: saved ? get().ids.filter(x => x !== id) : [id, ...get().ids] });
        return !saved;
      },
      forget: gone => set({ ids: get().ids.filter(id => !gone.includes(id)) }),
      clear: () => set({ ids: [] }),
    }),
    { name: 'favorites', storage: browserStorage, skipHydration: true },
  ),
);

keptStore(useFavoritesStore.persist.rehydrate);
