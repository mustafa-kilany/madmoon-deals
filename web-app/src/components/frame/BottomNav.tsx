// The app's frontend/src/components/BottomNav.tsx, on a phone (under 1024 px) on its four tabs only
// (lib/frame.ts): Home · Auctions · the raised round Sell · Chats (with the unread count) · Account.
// Fixed to the bottom, clear of the phone's home bar; the frame leaves room for it. Each tab is a link;
// Sell goes to the sell page, whose sign-in gate (routes/account-only.tsx) asks a guest to sign in
// first and comes back, as the app's requireAuth does.
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { iconSize } from '@app/theme/spacing';
import { useIsCourier } from '~/features/courier/courier';
import { useUnreadChats } from '~/features/offers/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Icon, type IconName } from '../icons/Icon';
import { UnreadBadge } from '../UnreadBadge';

type Tab = { to: string; icon: IconName; label: 'tabs.home' | 'tabs.auctions' | 'tabs.chats' | 'tabs.profile' };

export function BottomNav() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { pathname } = useLocation();
  const unread = useUnreadChats();
  // A courier (W-D6, W7.4): every tab would be "use the app"; the notice has what they need.
  const courier = useIsCourier();
  if (courier) return null;
  const tabs: Tab[] = [
    { to: urls.home(lang), icon: 'Home', label: 'tabs.home' },
    { to: urls.auctions(lang), icon: 'Gavel', label: 'tabs.auctions' },
    { to: urls.chats(lang), icon: 'Chat', label: 'tabs.chats' },
    { to: urls.account(lang), icon: 'Profile', label: 'tabs.profile' },
  ];
  const here = pathname.replace(/\/$/, '');

  const renderTab = ({ to, icon, label }: Tab) => {
    const active = here === to;
    return (
      <Link
        key={to}
        to={to}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-11 min-w-12 flex-col items-center gap-1 rounded-xl ${active ? 'text-brand-primary-text' : 'text-brand-warmgray'}`}
      >
        <span className="relative">
          <Icon name={icon} size={iconSize.nav} />
          {label === 'tabs.chats' && (
            <span className="absolute -end-3 -top-1">
              <UnreadBadge count={unread} />
            </span>
          )}
        </span>
        <span className="font-sans-bold text-xs">{t(label)}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label={t('web.frame.tabs')}
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-brand-border bg-brand-surface px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden"
    >
      {renderTab(tabs[0]!)}
      {renderTab(tabs[1]!)}
      <Link to={urls.sell(lang)} className="-mt-8 flex flex-col items-center gap-1 rounded-full text-brand-espresso">
        <span className="rounded-full border-4 border-brand-surface bg-brand-primary p-4 text-brand-on-primary shadow-lg shadow-brand-primary/30">
          <Icon name="Add" size={iconSize.nav} />
        </span>
        <span className="font-sans-bold text-xs">{t('tabs.sell')}</span>
      </Link>
      {renderTab(tabs[2]!)}
      {renderTab(tabs[3]!)}
    </nav>
  );
}
