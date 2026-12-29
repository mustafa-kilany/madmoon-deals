// The top bar's "My activity" menu (the owner, 2026-12-16, in place of a Settings button): at a glance,
// the live auctions the person is bidding on (their bid, highest or outbid, the time left) and what they
// have on sale, then the quick ways to purchases, sales, saved, chats and settings. As shops' account
// menus work (eBay's "My eBay", Amazon's "Account & Lists"): it opens when the pointer rests on the
// button (150 ms), stays while the pointer is on the button or the panel, and closes a moment after it
// leaves; the button also opens and closes it, Esc closes it (the focus goes back to the button), and so
// do a click outside and a move to another page. Its reads are made only while it is open, and never
// for a guest, who is offered sign-in instead.
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { formatJOD } from '@app/lib/money';
import type { Item } from '@app/lib/types';
import { useMyBids, useMyListings } from '~/features/catalog/hooks';
import { useIsCustomer } from '~/features/offers/hooks';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { signInNext } from '~/lib/frame';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import { Icon, type IconName } from '../icons/Icon';
import { ListingPhoto } from '../ListingPhoto';
import { Price } from '../Price';
import { TimeLeft } from '../TimeLeft';
import { Button } from '../ui/Button';

const OPEN_AFTER_MS = 150;
const CLOSE_AFTER_MS = 250;
const BIDS_SHOWN = 4;
const LISTINGS_SHOWN = 3;

export function ActivityMenu() {
  const { t } = useTranslation();
  const location = useLocation();
  // Open on the page it was opened on: another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === location.key;
  const setOpen = (next: boolean) => setOpenOn(next ? location.key : null);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const panelId = useId();

  const later = (next: boolean, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  // Esc and a click outside close it.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenOn(null);
      button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpenOn(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div
      ref={wrapper}
      className="relative"
      onPointerEnter={event => event.pointerType === 'mouse' && later(true, OPEN_AFTER_MS)}
      onPointerLeave={event => event.pointerType === 'mouse' && later(false, CLOSE_AFTER_MS)}
    >
      <button
        ref={button}
        type="button"
        onClick={() => {
          clearTimeout(timer.current);
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`flex min-h-11 items-center gap-1 rounded-xl px-2 font-sans-bold text-sm hover:bg-brand-lightgray ${
          open ? 'bg-brand-lightgray text-brand-primary-text' : 'text-brand-espresso'
        }`}
      >
        <Icon name="Clock" size={22} />
        <span className="sr-only xl:not-sr-only">{t('web.frame.myActivity')}</span>
        <Icon name="ChevronDown" size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        // pt-2: the gap between the button and the panel is the menu's own, so the pointer crossing it stays "on" the menu.
        <div className="absolute end-0 top-full z-40 pt-2">
          <div
            id={panelId}
            role="region"
            aria-label={t('web.frame.myActivity')}
            className="w-[24rem] rounded-lg border border-brand-border bg-brand-surface p-4 shadow-xl"
          >
            <ActivityPanel />
          </div>
        </div>
      )}
    </div>
  );
}

function ActivityPanel() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { pathname, search } = useLocation();
  const customer = useIsCustomer();
  const status = useSessionStore(s => s.status);
  if (!customer) {
    if (status !== 'guest') return <p className="text-sm text-brand-warmgray">{t('web.loading')}</p>;
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-brand-espresso">{t('web.frame.activitySignIn')}</p>
        <Button label={t('sidebar.signIn')} to={urls.signIn(lang, signInNext(pathname, search))} className="w-full" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <MyBids />
      <MySelling />
      <nav aria-label={t('web.frame.myActivity')} className="grid grid-cols-2 gap-1 border-t border-brand-border pt-3">
        <QuickLink to={urls.orders(lang)} icon="Box" label={t('sidebar.myPurchases')} />
        <QuickLink to={urls.sales(lang)} icon="Truck" label={t('sidebar.mySales')} />
        <QuickLink to={urls.saved(lang)} icon="Heart" label={t('sidebar.savedItems')} />
        <QuickLink to={urls.chats(lang)} icon="Chat" label={t('tabs.chats')} />
        <QuickLink to={urls.account(lang)} icon="Settings" label={t('sidebar.settings')} />
      </nav>
    </div>
  );
}

function MyBids() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data, isPending, isError } = useMyBids({ enabled: true });
  return (
    <section aria-labelledby="activity-bids">
      <SectionHeading id="activity-bids" label={t('web.frame.biddingOn')} />
      {isPending ? (
        <p className="text-xs text-brand-warmgray">{t('web.loading')}</p>
      ) : isError ? (
        <p className="text-xs text-brand-danger-text">{t('web.frame.couldNotLoad')}</p>
      ) : data.length === 0 ? (
        <p className="text-xs text-brand-warmgray">
          {t('web.frame.notBidding')}{' '}
          <Link to={urls.auctions(lang)} className="font-sans-bold text-brand-primary-text underline">
            {t('web.frame.browseAuctions')}
          </Link>
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {data.slice(0, BIDS_SHOWN).map(({ item, myBidFils, leading }) => (
            <li key={item.id}>
              <Row item={item}>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-sans-bold text-brand-espresso">{t('web.frame.yourBid', { price: formatJOD(myBidFils, lang) })}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-sans-bold ${
                      leading ? 'bg-brand-success-soft text-brand-primary-text' : 'bg-brand-danger-soft text-brand-danger-text'
                    }`}
                  >
                    {leading ? t('web.frame.leading') : t('web.frame.outbid')}
                  </span>
                  {item.auction && <TimeLeft endsAt={item.auction.endsAt} className="text-brand-warmgray" />}
                </span>
              </Row>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MySelling() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data, isPending, isError } = useMyListings({ enabled: true });
  const onSale = (data ?? []).filter(item => item.status === 'active');
  return (
    <section aria-labelledby="activity-selling">
      <SectionHeading id="activity-selling" label={t('web.frame.selling')} to={urls.account(lang)} more={t('sidebar.myListings')} />
      {isPending ? (
        <p className="text-xs text-brand-warmgray">{t('web.loading')}</p>
      ) : isError ? (
        <p className="text-xs text-brand-danger-text">{t('web.frame.couldNotLoad')}</p>
      ) : onSale.length === 0 ? (
        <p className="text-xs text-brand-warmgray">{t('web.frame.nothingOnSale')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {onSale.slice(0, LISTINGS_SHOWN).map(item => (
            <li key={item.id}>
              <Row item={item}>
                <span className="flex items-center gap-2 text-xs">
                  <Price fils={item.priceFils} as="span" className="text-sm" />
                  {item.auction && <span className="font-sans-bold text-brand-warmgray">{t('card.bids', { count: item.auction.bidCount })}</span>}
                </span>
              </Row>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SectionHeading({ id, label, to, more }: { id: string; label: string; to?: string; more?: string }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 id={id} className="font-heading-black text-sm text-brand-espresso">
        {label}
      </h2>
      {to && more && (
        <Link to={to} className="font-sans-bold text-xs text-brand-primary-text hover:underline">
          {more}
        </Link>
      )}
    </div>
  );
}

/** One listing: its photo, its title, and the line under it; a link to it. */
function Row({ item, children }: { item: Item; children: React.ReactNode }) {
  const lang = useWordsLang();
  const localized = useLocalized();
  return (
    <Link to={urls.listing(lang, item.id)} className="flex items-center gap-3 rounded-md p-1.5 hover:bg-brand-lightgray">
      <span className="size-12 shrink-0 overflow-hidden rounded-md bg-brand-lightgray">
        <ListingPhoto src={item.imageUrl} width={48} height={48} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span dir="auto" className="truncate font-sans-bold text-sm text-brand-espresso">
          {localized(item.title)}
        </span>
        {children}
      </span>
    </Link>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return (
    <Link to={to} className="flex min-h-11 items-center gap-2 rounded-md px-2 font-sans-bold text-sm text-brand-espresso hover:bg-brand-lightgray">
      <Icon name={icon} size={18} className="text-brand-primary-text" />
      {label}
    </Link>
  );
}
