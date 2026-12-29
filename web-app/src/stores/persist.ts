// Stores kept in this browser (localStorage) load only after the page has started (PATTERNS.md §4.5):
// the server knows nothing of them, so the first render in the browser must be the server's (a guest),
// or React reports a mismatch. Each one is made with `skipHydration`, and root.tsx calls
// rehydrateStores() in an effect.
import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/** Keeps nothing: the website's server, which renders every page as a guest would see it. */
const nowhere: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

/**
 * localStorage in the browser. On the server the stores are shared by every page it renders, so they
 * are only ever read there, never changed (changes happen in the browser, after the page starts).
 */
export const browserStorage = createJSONStorage(() => (typeof localStorage === 'undefined' ? nowhere : localStorage));

const rehydrators: (() => unknown)[] = [];

/** Each kept store registers its persist.rehydrate here. */
export const keptStore = (rehydrate: () => unknown) => {
  rehydrators.push(rehydrate);
};

export const rehydrateStores = () => Promise.all(rehydrators.map(rehydrate => rehydrate()));
