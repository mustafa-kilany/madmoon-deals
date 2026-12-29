// The app's ProfileScreen "My Listings": small square cards, three in a row on a phone (more on wider
// screens), each opening its listing (a box icon when its photo can't be shown), with Reserved or Sold on
// it; "No listings yet." when there are none. Under them, "List an Item" opens the sell form (W6.1).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '~/components/icons/Icon';
import { Price } from '~/components/Price';
import { Badge } from '~/components/ui/Badge';
import { Spinner } from '~/components/ui/Spinner';
import { useMyListings } from '~/features/catalog/hooks';
import { useLang, useLocalized } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { ListError } from './ListError';
import { ListingThumb } from './ListingThumb';
import { SectionLabel } from './SectionLabel';

export function MyListings() {
  const { t } = useTranslation();
  const lang = useLang();
  const localized = useLocalized();
  const { data: listings, isPending, isError, refetch } = useMyListings({ enabled: true });

  return (
    <section aria-labelledby="account-listings">
      <SectionLabel id="account-listings" icon="Tag" label={t('profile.myListings')} />
      {isPending ? (
        <Spinner label={t('web.loading')} />
      ) : isError ? (
        <ListError onRetry={() => void refetch()} />
      ) : listings.length === 0 ? (
        <p className="font-sans-bold text-sm text-brand-warmgray">{t('profile.noListings')}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {listings.map(item => (
            <li key={item.id}>
              <Link
                to={urls.listing(lang, item.id)}
                prefetch="intent"
                aria-label={localized(item.title)}
                className="relative block overflow-hidden rounded-xl bg-brand-surface shadow-sm hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
              >
                <ListingThumb src={item.imageUrl} />
                {item.status !== 'active' && (
                  <Badge label={t(`listing.${item.status}`)} tone={item.status === 'sold' ? 'neutral' : 'warning'} className="absolute start-1 top-1" />
                )}
                <Price fils={item.priceFils} className="p-1.5 text-[11px] text-brand-primary-text" unitClassName="text-[11px]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        to={urls.sell(lang)}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 font-sans-bold text-sm text-brand-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
      >
        <Icon name="Add" size={16} />
        {t('screens.addListing')}
      </Link>
    </section>
  );
}
