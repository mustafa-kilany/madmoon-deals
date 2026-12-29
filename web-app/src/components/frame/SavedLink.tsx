// Saved with its count, from the app's Home header (frontend/src/features/catalog/screens/HomeScreen.tsx):
// the heart, and the number of saved items in a small green circle. The count is this browser's
// (stores/favorites.ts), so it shows once the page has started. `label`: the word beside it (the top
// bar from 1280 px); otherwise only screen readers hear it.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { iconSize } from '@app/theme/spacing';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useFavoritesStore } from '~/stores/favorites';
import { Icon } from '../icons/Icon';

export function SavedLink({ label = false }: { label?: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const count = useFavoritesStore(s => s.ids.length);
  return (
    <Link
      to={urls.saved(lang)}
      className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-2 font-sans-bold text-sm text-brand-espresso hover:bg-brand-lightgray active:bg-brand-lightgray"
    >
      <span className="relative">
        <Icon name="Heart" size={iconSize.nav} />
        {count > 0 && (
          <span
            data-testid="saved-count"
            className="absolute -end-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-brand-surface bg-brand-primary-text px-1 font-heading-black text-[10px] leading-3 text-brand-on-primary"
          >
            {count}
          </span>
        )}
      </span>
      <span className={label ? 'sr-only xl:not-sr-only' : 'sr-only'}>{t('home.saved')}</span>
    </Link>
  );
}
