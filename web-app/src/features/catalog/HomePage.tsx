// Home, under the frame's header (its greeting h1 is the frame's: routes/lang.tsx, W3.1). It started as
// the app's HomeScreen; the owner (2026-12-16) asked for a fuller Home that needn't match the app's:
//
// * the 21 categories, small and close together: on a phone two rows that scroll sideways; on a
//   computer two rows of 11 (the owner, 2026-12-16);
// * the Certified Refurbished banner, smaller, beside the Sell card (on a computer the top bar has no Sell);
// * Hot bids (the owner, 2026-12-18): the live auctions with the most bids, as cards with their countdowns
//   and "See all" (sideways on a phone);
// * recently viewed (this browser's, stores/history.ts, so it fills in once the page has started);
// * Recommended: fixed-price listings, verified sellers first, then newest, with "See all".
//
// The server sends it whole from the loader's data (routes/home.tsx), for Google and WhatsApp. On a
// phone the search pill leads (on a computer the top bar has the search field).
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import sellPhotoUrl from '@app-assets/images/sell-banner.jpg';
import type { Item } from '@app/lib/types';
import { CategoryTile } from '~/components/CategoryTile';
import { Icon } from '~/components/icons/Icon';
import { ItemRail } from '~/components/ItemRail';
import { ProductCard } from '~/components/ProductCard';
import { Heading, Text } from '~/components/ui/Text';
import { useCategories, useItemsByIds, useListings } from '~/features/catalog/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useHistoryStore } from '~/stores/history';
import { FlipCard } from './components/FlipCard';
import { RefurbishedBanner } from './components/RefurbishedBanner';
import { HOT_BIDS_QUERY, RECOMMENDED_QUERY, type HomeData } from './home';

/** Hot bids on Home: a computer shows 4 (5 from 1280 px); a phone scrolls through up to 10. */
const AUCTIONS_SHOWN = 10;
/** Recommended on Home: two full rows on a computer (4 or 5 a row), five rows of two on a phone. */
const RECOMMENDED_SHOWN = 10;

export function HomePage({ initial }: { initial: HomeData }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data: categories = [] } = useCategories(initial.categories);
  const { items: auctions } = useListings(HOT_BIDS_QUERY, { initial: initial.auctions });
  const { items: recommended } = useListings(RECOMMENDED_QUERY, { initial: initial.recommended });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 pb-8 pt-4 lg:gap-10 lg:px-8 lg:pt-8">
      {/* A phone's way to Search (on a computer the top bar's field is the search). */}
      <Link
        to={urls.search(lang)}
        className="flex items-center gap-3 rounded-full border border-brand-border bg-brand-surface px-4 py-4 text-brand-warmgray shadow-sm transition hover:border-brand-primary lg:hidden"
      >
        <Icon name="Search" size={20} />
        <Text as="span" className="font-sans-bold text-sm text-brand-warmgray">
          {t('home.searchPlaceholder')}
        </Text>
      </Link>

      <nav aria-label={t('web.home.categories')} className="min-w-0">
        {/* Phone: two rows that scroll sideways, each tile a fixed 80 px. Computer: two rows of 11. */}
        <ul className="-mx-5 grid auto-cols-[5rem] grid-flow-col grid-rows-2 gap-x-2 gap-y-4 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid-flow-row lg:grid-cols-11 lg:grid-rows-none lg:gap-x-2 lg:gap-y-5 lg:overflow-visible lg:px-0 lg:pb-0">
          {categories.map(category => (
            <li key={category.id} className="min-w-0">
              <CategoryTile category={category} />
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        <RefurbishedBanner initial={initial.refurbished} />
        <SellCard />
      </div>

      <HotBids items={auctions.slice(0, AUCTIONS_SHOWN)} />

      <RecentlyViewed />

      <Section id="recommended" title={t('web.home.recommended')} seeAll={urls.search(lang)} items={recommended}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {recommended.slice(0, RECOMMENDED_SHOWN).map((item, index) => (
            // A computer under 1280 px shows 4 a row: two rows of 4, so the 9th and 10th wait for a wider screen.
            <li key={item.id} className={`min-w-0 ${index >= 8 ? 'lg:hidden xl:block' : ''}`}>
              <ProductCard item={item} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

/**
 * Sell's way in on Home, beside the refurbished banner and in its shape: the words and the green "Start
 * selling" on the brand's yellow, a real photo at the end (someone packing a sale; StockSnap, CC0).
 * Square-ish corners and no shadow; on a computer it turns over on hover (FlipCard.tsx). On a phone the
 * bottom bar has Sell too.
 */
function SellCard() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  return (
    <FlipCard
      to={urls.sell(lang)}
      label={`${t('tabs.sell')}: ${t('web.home.sellTitle')}`}
      photo={sellPhotoUrl}
      backTitle={t('web.home.sellBack')}
      backCta={t('web.home.sellCta')}
      testId="sell-card"
      frontClassName="bg-brand-muted"
      front={
        <>
          <span className="flex min-w-0 flex-1 flex-col p-3 lg:p-4">
            <Text as="span" className="font-heading-black text-base leading-snug">
              {t('web.home.sellTitle')}
            </Text>
            <Text as="span" className="mt-1 text-xs leading-relaxed">
              {t('web.home.sellBody')}
            </Text>
            <span className="mt-auto pt-3">
              <span className="inline-flex min-h-11 items-center rounded-md bg-brand-primary-text px-4 font-sans-bold text-sm text-brand-on-primary">
                {t('web.home.sellCta')}
              </span>
            </span>
          </span>
          {/* The photo fills the words' height instead of setting it, as on the refurbished banner. */}
          <span className="relative w-1/3 shrink-0 bg-brand-lightgray">
            <img src={sellPhotoUrl} alt="" width={400} height={400} className="absolute inset-0 size-full object-cover" />
          </span>
        </>
      }
    />
  );
}

/** The live auctions with the most bids, as cards with their countdowns: a sideways row on a phone, a row of 4 or 5 on a computer. */
function HotBids({ items }: { items: Item[] }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  return (
    <Section id="hot-bids" title={t('web.home.hotBids')} seeAll={urls.auctions(lang)} items={items} live>
      <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0 xl:grid-cols-5">
        {items.map((item, index) => (
          <li key={item.id} className={`w-44 shrink-0 lg:w-auto lg:min-w-0 ${index >= 5 ? 'lg:hidden' : index === 4 ? 'lg:hidden xl:block' : ''}`}>
            <ProductCard item={item} browsePhotos />
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** A Home section: its h2 (with the red "live" dot on auctions) and "See all", then its cards; nothing when it has none. */
function Section({
  id,
  title,
  seeAll,
  items,
  live = false,
  children,
}: {
  id: string;
  title: string;
  seeAll: string;
  items: Item[];
  live?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Heading level={2} id={id} className="flex items-center gap-2 text-xl lg:text-2xl">
          {live && <span aria-hidden className="size-2.5 rounded-full motion-safe:animate-pulse bg-brand-danger" />}
          {title}
        </Heading>
        {/* "Browse all", as a button (the owner, 2026-12-16): outlined green, filled on hover. */}
        <Link
          to={seeAll}
          className="inline-flex min-h-11 items-center gap-1 rounded-md border-2 border-brand-primary-text px-4 font-sans-bold text-sm text-brand-primary-text transition-colors hover:bg-brand-primary-text hover:text-brand-on-primary"
        >
          {t('web.home.browseAll')}
          <Icon name="ChevronRight" size={16} className="rtl:rotate-180" />
        </Link>
      </div>
      {children}
    </section>
  );
}

/** The listings this browser opened last (8 at most), newest first; nothing until there are some. */
function RecentlyViewed() {
  const { t } = useTranslation();
  const ids = useHistoryStore(s => s.recentItemIds);
  const { items } = useItemsByIds(ids);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="recently-viewed" className="min-w-0">
      <Heading level={2} id="recently-viewed" className="mb-4 text-xl lg:text-2xl">
        {t('home.recentlyViewed')}
      </Heading>
      <ItemRail items={items} />
    </section>
  );
}
