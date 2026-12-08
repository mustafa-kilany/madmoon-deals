// Home's header, from the app's frontend/src/features/catalog/screens/HomeScreen.tsx on the white bar of
// ui/Screen.tsx: the menu button, the mark, the greeting (Home's h1), the bell (signed in), Saved with
// its count, the language pill. On a computer the top bar has all of these, so only the greeting stays,
// for screen readers (Home always has its one h1). The server sends the greeting without a name; the
// name fills in once the page has started and knows who this is (DESIGN.md §6.1). A courier (W-D6, W7.4)
// gets neither the bell nor Saved, as on the computer's top bar: Home is "use the app" for them.
import { useTranslation } from 'react-i18next';
import { iconSize } from '@app/theme/spacing';
import { useIsCourier } from '~/features/courier/courier';
import { useSessionStore } from '~/stores/session';
import { useUiStore } from '~/stores/ui';
import { Icon } from '../icons/Icon';
import { MadmoonMark } from '../MadmoonLogo';
import { LanguagePill } from './LanguagePill';
import { NotificationBell } from './NotificationBell';
import { SavedLink } from './SavedLink';

export function HomeHeader() {
  const { t } = useTranslation();
  const openMenu = useUiStore(s => s.openMenu);
  const isOpen = useUiStore(s => s.isMenuOpen);
  const name = useSessionStore(s => s.user?.name ?? s.hint?.name);
  const courier = useIsCourier();
  return (
    <header className="bg-brand-surface lg:bg-transparent">
      <div className="flex min-h-14 items-center gap-3 px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] lg:min-h-0 lg:p-0">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={openMenu}
            aria-label={t('home.openMenu')}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            className="-ms-2 flex size-11 items-center justify-center rounded-xl text-brand-espresso hover:bg-brand-lightgray active:bg-brand-lightgray lg:hidden"
          >
            <Icon name="Menu" size={iconSize.nav} />
          </button>
          <span className="lg:hidden">
            <MadmoonMark size={36} />
          </span>
          <h1 className="min-w-0 flex-1 truncate font-heading-black text-xl text-brand-espresso lg:sr-only">
            {name ? t('home.welcomeUser', { name }) : t('home.welcome')}
          </h1>
        </div>
        <div className="flex items-center gap-1 lg:hidden">
          {!courier && (
            <>
              <NotificationBell />
              <SavedLink />
            </>
          )}
          <LanguagePill />
        </div>
      </div>
    </header>
  );
}
