// The computer's one top bar (DESIGN.md §3.3), from 1024 px, instead of the phone's headers and bottom
// bar: the mark and the name (home); the search field in the style of Home's search pill; Auctions,
// Certified Refurbished, Sell, Chats with the unread count, the bell, Saved with its count, the account
// button (it opens the side menu), the language pill. Under 1280 px the links show their icon only
// (screen readers still hear the name); from 1280 px the label too.
//
// Search (the board's frame contract §4.8): Enter opens the search page with `q`. On the search page the
// field shows the address's `q` and replaces it as the person types, after the app's pause (300 ms,
// frontend/src/hooks/useDebouncedValue.ts), without adding to the history.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { iconSize } from '@app/theme/spacing';
import { useIsCourier } from '~/features/courier/courier';
import { useUnreadChats } from '~/features/offers/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Icon, type IconName } from '../icons/Icon';
import { MadmoonMark } from '../MadmoonLogo';
import { UnreadBadge } from '../UnreadBadge';
import { AccountButton } from './AccountButton';
import { LanguagePill } from './LanguagePill';
import { NotificationBell } from './NotificationBell';
import { SavedLink } from './SavedLink';

const SEARCH_PAUSE_MS = 300;

export function TopBar() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const unread = useUnreadChats();
  const courier = useIsCourier();
  const home = (
    <Link to={urls.home(lang)} className="flex shrink-0 items-center gap-3 rounded-xl">
      <MadmoonMark size={36} />
      <span className="font-heading-black text-xl text-brand-espresso">{t('common.appName')}</span>
    </Link>
  );
  // A courier (W-D6, W7.4): every page is "use the app", so no search and none of the shop's links;
  // the account button (the side menu: the language, log out) and the language pill.
  if (courier) {
    return (
      <header className="sticky top-0 z-30 hidden h-16 border-b border-brand-border bg-brand-surface lg:block">
        <nav aria-label={t('web.frame.mainNav')} className="mx-auto flex h-full w-full max-w-7xl items-center justify-between gap-4 px-8">
          {home}
          <div className="flex shrink-0 items-center gap-1">
            <AccountButton />
            <LanguagePill />
          </div>
        </nav>
      </header>
    );
  }
  return (
    <header className="sticky top-0 z-30 hidden h-16 border-b border-brand-border bg-brand-surface lg:block">
      <nav aria-label={t('web.frame.mainNav')} className="mx-auto flex h-full w-full max-w-7xl items-center gap-4 px-8">
        {home}
        <SearchField />
        <div className="flex shrink-0 items-center gap-1">
          <BarLink to={urls.auctions(lang)} icon="Gavel" label={t('tabs.auctions')} />
          <BarLink to={urls.refurbished(lang)} icon="BadgeCheck" label={t('sidebar.refurbished')} />
          <Link
            to={urls.sell(lang)}
            className="mx-1 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary-text px-4 font-sans-bold text-base text-brand-on-primary shadow-lg shadow-brand-primary/20 hover:brightness-95 active:scale-[0.98]"
          >
            <Icon name="Add" size={20} />
            <span>{t('tabs.sell')}</span>
          </Link>
          <BarLink
            to={urls.chats(lang)}
            icon="Chat"
            label={t('tabs.chats')}
            badge={
              <span className="absolute -end-3 -top-1">
                <UnreadBadge count={unread} />
              </span>
            }
          />
          <NotificationBell />
          <SavedLink label />
          <AccountButton />
          <LanguagePill />
        </div>
      </nav>
    </header>
  );
}

function BarLink({ to, icon, label, badge }: { to: string; icon: IconName; label: string; badge?: ReactNode }) {
  const { pathname } = useLocation();
  const active = pathname.replace(/\/$/, '') === to;
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-2 font-sans-bold text-sm hover:bg-brand-lightgray ${
        active ? 'text-brand-primary-text' : 'text-brand-espresso'
      }`}
    >
      <span className="relative">
        <Icon name={icon} size={iconSize.nav} />
        {badge}
      </span>
      {/* A badge hangs past the icon's end: the word, shown on a wide screen, starts after it. */}
      <span className={`sr-only xl:not-sr-only ${badge ? 'xl:ms-1.5' : ''}`}>{label}</span>
    </Link>
  );
}

function SearchField() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onSearchPage = pathname.replace(/\/$/, '') === urls.search(lang);
  const addressQ = onSearchPage ? (params.get('q') ?? '') : '';
  const [value, setValue] = useState(addressQ);
  // What the field last put in the address, so the address coming back doesn't overwrite typing.
  const sent = useRef(addressQ);

  // The address changed by itself (Back, a link, another page): the field follows it.
  useEffect(() => {
    if (addressQ !== sent.current) {
      sent.current = addressQ;
      setValue(addressQ);
    }
  }, [addressQ]);

  // On the search page, typing replaces `q` in the address after the app's pause.
  useEffect(() => {
    if (!onSearchPage || value === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = value;
      const next = new URLSearchParams(params);
      if (value.trim()) next.set('q', value);
      else next.delete('q');
      const query = next.toString();
      void navigate(`${urls.search(lang)}${query ? `?${query}` : ''}`, { replace: true, preventScrollReset: true });
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value, onSearchPage, params, lang, navigate]);

  return (
    <form
      role="search"
      // min-w-0 and the input's w-0: the field gives way to the links (their labels from 1280 px), so the bar
      // never runs past the screen's edge, whatever the language's words.
      className="mx-auto w-full min-w-0 max-w-xl"
      onSubmit={event => {
        event.preventDefault();
        const q = value.trim();
        sent.current = value;
        void navigate(urls.search(lang, q || undefined), { replace: onSearchPage });
      }}
    >
      <label className="flex min-h-11 min-w-0 items-center gap-3 rounded-full border border-brand-border bg-brand-surface px-4 hover:border-brand-primary focus-within:border-brand-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-primary">
        <Icon name="Search" size={20} className="shrink-0 text-brand-warmgray" />
        <span className="sr-only">{t('web.frame.search')}</span>
        <input
          type="search"
          name="q"
          value={value}
          onChange={event => setValue(event.target.value)}
          placeholder={t('home.searchPlaceholder')}
          enterKeyHint="search"
          autoComplete="off"
          className="w-0 min-w-0 flex-1 bg-transparent py-2 font-sans-bold text-sm text-brand-espresso outline-none placeholder:text-brand-warmgray"
        />
      </label>
    </form>
  );
}
