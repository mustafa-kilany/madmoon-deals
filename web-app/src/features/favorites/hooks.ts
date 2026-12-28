// Save and unsave, with the app's toasts (frontend/src/features/favorites/hooks/useFavorites.ts). A
// guest can't save: the app's "please log in" toast, and on the web the sign-in page, coming back to
// the page they were on (the owner, 2026-12-16; W2.7 had the toast only). The Saved page's query (W5.1) is
// the app's useItemsByIds (features/catalog/hooks/useCatalog.ts) for the saved ids, in the order saved.
import { useEffect } from 'react';
import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { emptyFilters } from '@app/lib/browsing';
import type { Item } from '@app/lib/types';
import { queryKeys } from '~/api/queryClient';
import { searchListings } from '~/features/catalog/api';
import { useWordsLang } from '~/hooks/useLang';
import { signInNext } from '~/lib/frame';
import { urls } from '~/lib/urls';
import { useFavoritesStore } from '~/stores/favorites';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';

export function useIsFavorite(id: string): boolean {
  return useFavoritesStore(s => s.ids.includes(id));
}

export function useToggleFavorite(): (id: string) => void {
  const { t } = useTranslation();
  const toggle = useFavoritesStore(s => s.toggle);
  const lang = useWordsLang();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  // Until GET /me answers (or for the whole visit when it can't be reached) the status is 'unknown':
  // save if someone was signed in here (the kept hint), else do nothing. Only a guest is told to log in.
  const can = useSessionStore(s => (s.status === 'unknown' ? (s.hint ? 'save' : 'wait') : s.status === 'signedIn' ? 'save' : 'logIn'));
  return id => {
    if (can === 'wait') return;
    if (can === 'logIn') {
      toast.info(t('favorites.signInRequired'));
      void navigate(urls.signIn(lang, signInNext(pathname, search)));
      return;
    }
    if (toggle(id)) toast.success(t('favorites.saved'));
    else toast.info(t('favorites.removed'));
  };
}

/** GET /listings takes at most 100 ids at once (backend/src/modules/catalog/listingQuery.ts). */
export const IDS_PER_REQUEST = 100;

/**
 * The saved listings, in the order of `ids` (newest saved first), reserved ones with their
 * status; one that sold or was taken down doesn't come back. The app's key, so the cache is shared with it. A browser
 * that saved more than 100 asks in parts of 100, side by side.
 */
export const savedItemsQuery = (ids: string[]) =>
  queryOptions({
    queryKey: [...queryKeys.items, 'ids', ids],
    queryFn: async (): Promise<Item[]> => {
      const parts: string[][] = [];
      for (let at = 0; at < ids.length; at += IDS_PER_REQUEST) parts.push(ids.slice(at, at + IDS_PER_REQUEST));
      const pages = await Promise.all(
        parts.map(part => searchListings({ ids: part, format: 'all', sort: 'recommended', filters: emptyFilters() })),
      );
      return pages.flatMap(page => page.items);
    },
  });

/**
 * The Saved page's list. Unsaving a card there takes it off at once: while the smaller list is asked
 * for, the last answer shows without the ids no longer saved. What the server left out (sold, taken down) is
 * forgotten, so the heart in the top bar stops counting it too.
 */
export function useSavedItems() {
  const ids = useFavoritesStore(s => s.ids);
  const result = useQuery({ ...savedItemsQuery(ids), placeholderData: keepPreviousData });
  const { data, isPlaceholderData } = result;
  const forget = useFavoritesStore(s => s.forget);
  useEffect(() => {
    if (!data || isPlaceholderData) return; // the answer to another list
    const gone = ids.filter(id => !data.some(item => item.id === id));
    if (gone.length) forget(gone);
  }, [data, isPlaceholderData, ids, forget]);
  const saved = new Set(ids);
  return { ...result, items: (result.data ?? []).filter(item => saved.has(item.id)) };
}
