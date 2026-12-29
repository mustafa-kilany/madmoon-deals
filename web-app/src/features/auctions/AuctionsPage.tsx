// The app's frontend/src/features/auctions/screens/AuctionsScreen.tsx (DESIGN.md §6.5): the title (the
// page's h1) with the green "Live" badge and the tagline, the Saved shortcut (on a phone; a computer's
// top bar has its own), then, signed in, the auctions won and waiting for payment, and the auctions-only
// listing browser with its own search (W3.3's ListingBrowser: auctionOnly, searchable, showCategories).
// Every choice is in the address; the route's loader read the first page for it on the website's
// server. On a computer the header is a plain row and the browser has its filters panel.
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Category, CategoryFilters, CategoryId, ListingPage } from '@app/lib/types';
import { BackButton } from '~/components/BackButton';
import { Icon } from '~/components/icons/Icon';
import { ListingBrowser } from '~/components/ListingBrowser';
import { Badge } from '~/components/ui/Badge';
import { Heading, Text } from '~/components/ui/Text';
import { categoryFiltersQuery, useCategories } from '~/features/catalog/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useFavoritesStore } from '~/stores/favorites';
import { WonAuctions } from './WonAuctions';

type AuctionsPageProps = {
  /** From the loader: every category, the filter options, and the first page of auctions for this address. */
  categories: Category[];
  categoryFilters: Record<CategoryId, CategoryFilters>;
  listings: ListingPage;
};

export function AuctionsPage({ categories: initialCategories, categoryFilters: initialFilters, listings }: AuctionsPageProps) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const categories = useCategories(initialCategories).data ?? initialCategories;
  const categoryFilters = useQuery(categoryFiltersQuery(initialFilters)).data;
  const hasSaved = useFavoritesStore(s => s.ids.length > 0);
  return (
    <div className="mx-auto w-full max-w-7xl px-5 lg:px-8">
      <header className="-mx-5 flex items-start gap-3 bg-brand-surface px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-6">
        <BackButton />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Heading level={1} className="text-2xl">
              {t('screens.auctions')}
            </Heading>
            <Badge label={t('auctions.live')} tone="success" dot />
          </div>
          <Text className="mt-1 text-sm text-brand-warmgray">{t('auctions.tagline')}</Text>
        </div>
        <Link
          to={urls.saved(lang)}
          aria-label={t('auctions.savedItems')}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-lightgray text-brand-espresso hover:bg-brand-muted lg:hidden"
        >
          <Icon name="Heart" size={20} filled={hasSaved} />
        </Link>
      </header>
      <WonAuctions className="pb-3 pt-1" />
      <ListingBrowser initial={listings} categories={categories} categoryFilters={categoryFilters} auctionOnly searchable showCategories />
    </div>
  );
}
