// Save and unsave, with the app's toasts (frontend/src/features/favorites/hooks/useFavorites.ts). A
// guest can't save: the app's "please log in" toast instead (W2.7; the Saved page is W5.1).
import { useTranslation } from 'react-i18next';
import { useFavoritesStore } from '~/stores/favorites';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';

export function useIsFavorite(id: string): boolean {
  return useFavoritesStore(s => s.ids.includes(id));
}

export function useToggleFavorite(): (id: string) => void {
  const { t } = useTranslation();
  const toggle = useFavoritesStore(s => s.toggle);
  const signedIn = useSessionStore(s => s.status === 'signedIn');
  return id => {
    if (!signedIn) {
      toast.info(t('favorites.signInRequired'));
      return;
    }
    if (toggle(id)) toast.success(t('favorites.saved'));
    else toast.info(t('favorites.removed'));
  };
}
