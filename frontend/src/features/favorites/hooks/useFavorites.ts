// Save / unsave with the prototype's toast feedback. A guest signs in or up first; then the item is saved.

import { useTranslation } from 'react-i18next';
import { startAuth } from '@/features/auth/authFlow';
import { useUser } from '@/features/auth/sessionStore';
import { toast } from '@/store/toastStore';
import { useFavoritesStore } from '../store';

export function useIsFavorite(id: string): boolean {
  return useFavoritesStore(s => s.ids.includes(id));
}

export function useToggleFavorite(): (id: string) => void {
  const { t } = useTranslation();
  const toggle = useFavoritesStore(s => s.toggle);
  const user = useUser();
  const saveOrRemove = (id: string) => {
    if (toggle(id)) toast.success(t('favorites.saved'));
    else toast.info(t('favorites.removed'));
  };
  // A guest's list is always empty (sessionStore), so after signing in this saves, never removes.
  return id => (user ? saveOrRemove(id) : startAuth(() => saveOrRemove(id)));
}
