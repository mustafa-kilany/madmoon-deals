// The app's frontend/src/components/SidebarMenu.tsx: the menu that slides in from the start edge (the
// right in Arabic, the left in English), with the account summary, the app's links, terms and privacy,
// and sign in or log out; a courier gets only the language and log out (PLAN.md W-D6, W7.4). Opened by Home's menu button on
// a phone and the top bar's account button on a computer (useUiStore().openMenu()); only the frame
// draws it. On the browser's own <dialog>: the focus stays inside while it's open, Esc closes it, and
// the focus goes back to the button that opened it.
import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { BusinessMark } from '../BusinessMark';
import { useWordsLang } from '~/hooks/useLang';
import { useLogOut } from '~/hooks/useLogOut';
import { otherLanguagePath, signInNext } from '~/lib/frame';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import { useUiStore } from '~/stores/ui';
import { Icon, type IconName } from '../icons/Icon';
import { Button } from '../ui/Button';

type MenuLink = {
  icon: IconName;
  label:
    | 'tabs.sell'
    | 'sidebar.profileSettings'
    | 'sidebar.myPurchases'
    | 'sidebar.mySales'
    | 'sidebar.refurbished'
    | 'sidebar.myListings'
    | 'sidebar.savedItems'
    | 'sidebar.settings'
    | 'sidebar.support';
  to: (lang: 'ar' | 'en') => string;
};

// The app's links, in its order, after Sell (on a computer the top bar has no Sell: the owner, 2026-12-16).
// "My listings" and "Settings" are on the account page, as in the app.
const links: MenuLink[] = [
  { icon: 'Add', label: 'tabs.sell', to: urls.sell },
  { icon: 'Profile', label: 'sidebar.profileSettings', to: urls.account },
  { icon: 'Box', label: 'sidebar.myPurchases', to: urls.orders },
  { icon: 'Truck', label: 'sidebar.mySales', to: urls.sales },
  { icon: 'BadgeCheck', label: 'sidebar.refurbished', to: urls.refurbished },
  { icon: 'Tag', label: 'sidebar.myListings', to: urls.account },
  { icon: 'Heart', label: 'sidebar.savedItems', to: urls.saved },
  { icon: 'Settings', label: 'sidebar.settings', to: urls.account },
  { icon: 'Mail', label: 'sidebar.support', to: lang => urls.support(lang) },
];

export function SidebarMenu() {
  const lang = useWordsLang();
  const isOpen = useUiStore(s => s.isMenuOpen);
  const close = useUiStore(s => s.closeMenu);
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // The page it was opened on: after a move to another page the frame puts the focus on its heading.
  const openedOn = useRef(location.key);
  const titleId = useId();
  // Here, not in the menu's content, which goes as soon as the menu closes.
  const logOut = useLogOut();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (isOpen && !element.open) {
      opener.current = document.activeElement as HTMLElement | null;
      openedOn.current = location.key;
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
    }
    if (!isOpen && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
      if (openedOn.current === location.key && opener.current?.isConnected) opener.current.focus();
    }
  }, [isOpen, location.key]);

  // Any move to another page closes it.
  useEffect(() => {
    close();
  }, [location.key, close]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}
      // A press on the dimmed page beside the panel closes it.
      onClick={event => event.target === event.currentTarget && close()}
      className="frame-menu fixed inset-y-0 start-0 end-auto m-0 h-dvh max-h-none w-[80vw] max-w-[320px] border-0 bg-brand-surface p-0 text-brand-espresso shadow-2xl shadow-brand-espresso/25 backdrop:bg-brand-espresso/60 [&:not([open])]:hidden"
    >
      {isOpen && <MenuContent titleId={titleId} lang={lang} onClose={close} onLogOut={logOut} search={location.search} pathname={location.pathname} />}
    </dialog>
  );
}

function MenuContent({
  titleId,
  lang,
  onClose,
  onLogOut,
  pathname,
  search,
}: {
  titleId: string;
  lang: 'ar' | 'en';
  onClose: () => void;
  onLogOut: (lang: 'ar' | 'en') => Promise<void>;
  pathname: string;
  search: string;
}) {
  const { t } = useTranslation();
  const status = useSessionStore(s => s.status);
  const user = useSessionStore(s => s.user);
  const courier = user?.role === 'courier';

  const logOut = async () => {
    onClose();
    await onLogOut(lang);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="relative border-b border-brand-border bg-brand-lightgray px-6 pb-6 pt-[max(24px,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('sidebar.close')}
          className="absolute end-3 top-3 flex size-11 items-center justify-center rounded-full text-brand-warmgray hover:bg-brand-surface"
        >
          <Icon name="X" size={20} />
        </button>
        <div className="mb-4 flex size-16 items-center justify-center overflow-hidden rounded-full border-2 border-brand-surface bg-brand-muted text-brand-warmgray shadow-sm">
          {user?.avatarUrl ? <img src={user.avatarUrl} alt="" width={64} height={64} className="size-full object-cover" /> : <Icon name="Profile" size={32} />}
        </div>
        <h2 id={titleId} className="font-heading-black text-2xl text-brand-espresso" dir="auto">
          {user ? user.name : t('sidebar.guest')}
        </h2>
        {courier ? (
          <p className="mt-1 flex items-center gap-1 font-sans-bold text-sm text-brand-primary-text">
            <Icon name="Truck" size={16} />
            {t('courier.role')}
          </p>
        ) : user?.verified ? (
          <p className="mt-1 flex items-center gap-1 font-sans-bold text-sm text-brand-primary-text">
            <Icon name="BadgeCheck" size={16} />
            {t('sidebar.verifiedIdentity')}
          </p>
        ) : (
          <p className="mt-1 font-sans-bold text-sm text-brand-warmgray">{t(user ? 'sidebar.unverified' : 'sidebar.browsingAsGuest')}</p>
        )}
      </div>

      <nav aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
        {courier ? (
          <>
            <MenuRow to={otherLanguagePath(lang, pathname, search)} icon="Settings" label={t('language.toggleLabel')} onClose={onClose} />
          </>
        ) : (
          <>
            {links.map(link => (
              <MenuRow key={link.label} to={link.to(lang)} icon={link.icon} label={t(link.label)} onClose={onClose} />
            ))}
            {/* Business Madmoon (W10) exists on a computer only: no row on a phone or a tablet. Its emblem, not an icon. */}
            <Link to={urls.business(lang)} onClick={onClose} aria-label={t('web.frame.business')} className="hidden items-center gap-3 rounded-xl p-4 hover:bg-brand-lightgray active:bg-brand-lightgray lg:flex">
              <BusinessMark size={40} />
            </Link>
          </>
        )}
        {/* A courier finds support, terms and privacy on the notice that takes every page's place. */}
        {!courier && (
          <div className="mt-2 flex justify-center gap-4">
            <Link to={urls.legal(lang, 'privacy')} onClick={onClose} className="inline-flex min-h-11 items-center rounded-lg px-1 text-xs text-brand-warmgray underline">
              {t('legal.privacy')}
            </Link>
            <Link to={urls.legal(lang, 'terms')} onClick={onClose} className="inline-flex min-h-11 items-center rounded-lg px-1 text-xs text-brand-warmgray underline">
              {t('legal.terms')}
            </Link>
          </div>
        )}
      </nav>

      <div className="p-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        {status === 'signedIn' ? (
          <button
            type="button"
            onClick={() => void logOut()}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-lightgray py-4 font-sans-bold text-brand-espresso hover:bg-brand-muted active:bg-brand-muted"
          >
            {t('sidebar.logOut')}
          </button>
        ) : status === 'guest' ? (
          <Button label={t('sidebar.signIn')} to={urls.signIn(lang, signInNext(pathname, search))} className="w-full" />
        ) : null}
      </div>
    </div>
  );
}

function MenuRow({ to, icon, label, onClose }: { to: string; icon: IconName; label: string; onClose: () => void }) {
  return (
    <Link to={to} onClick={onClose} className={`flex items-center gap-3 rounded-xl p-4 font-sans-bold text-brand-espresso hover:bg-brand-lightgray active:bg-brand-lightgray`}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-lightgray text-brand-primary-text">
        <Icon name={icon} size={20} />
      </span>
      {label}
    </Link>
  );
}
