// The app's frontend/src/features/catalog/screens/HomeScreen.tsx, the part under its header (the header
// and its greeting h1 are the frame's: routes/lang.tsx, W3.1): the search pill, the category tiles,
// the Certified Refurbished banner, recently viewed and the soonest-ending live auction.
//
// The server sends it whole from the loader's data (routes/home.tsx). Recently viewed is this
// browser's (stores/history.ts), so it fills in once the page has started; until then the page is
// what a guest sees. On a computer (DESIGN.md §6.1): no search pill (the top bar has the search),
// eight tiles in a row, the banner and the live auction side by side, recently viewed under them.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { CategoryTile } from '~/components/CategoryTile';
import { Icon } from '~/components/icons/Icon';
import { ItemRail } from '~/components/ItemRail';
import { Heading, Text } from '~/components/ui/Text';
import { useCategories, useItemsByIds, useListings } from '~/features/catalog/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useHistoryStore } from '~/stores/history';
import { LiveAuctionCard } from './components/LiveAuctionCard';
import { RefurbishedBanner } from './components/RefurbishedBanner';
import { LIVE_AUCTIONS_QUERY, type HomeData } from './home';

export function HomePage({ initial }: { initial: HomeData }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data: categories = [] } = useCategories(initial.categories);
  const { items: auctions } = useListings(LIVE_AUCTIONS_QUERY, { initial: initial.auctions });
  const featured = auctions[0];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 pb-8 pt-4 lg:px-8 lg:pt-8">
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

      <nav aria-label={t('web.home.categories')}>
        <ul className="-mx-1.5 grid grid-cols-4 gap-y-4 lg:grid-cols-8">
          {categories.map(category => (
            <li key={category.id}>
              <CategoryTile category={category} />
            </li>
          ))}
        </ul>
      </nav>

      {/* In the app's order on a phone. On a computer the banner and the auction share the first row
          and recently viewed takes the second, whole. */}
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        <RefurbishedBanner initial={initial.refurbished} />
        <RecentlyViewed className="lg:col-span-2 lg:row-start-2" />
        {featured?.auction && <LiveAuctionCard item={{ ...featured, auction: featured.auction }} />}
      </div>
    </div>
  );
}

/** The listings this browser opened last (8 at most), newest first; nothing until there are some. */
function RecentlyViewed({ className }: { className: string }) {
  const { t } = useTranslation();
  const ids = useHistoryStore(s => s.recentItemIds);
  const { items } = useItemsByIds(ids);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="recently-viewed" className={`min-w-0 ${className}`}>
      <Heading level={2} id="recently-viewed" className="mb-4 text-xl">
        {t('home.recentlyViewed')}
      </Heading>
      <ItemRail items={items} />
    </section>
  );
}
