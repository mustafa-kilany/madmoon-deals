// The app's frontend/src/features/auctions/WonAuctions.tsx: auctions the person won and hasn't paid for.
// Ended auctions leave every list, and a notification may never arrive, so wins are shown here: on the
// Auctions page (W3.5) and on the account page (W4.4, after the merge). Each card opens the auction;
// Pay goes to checkout, as DESIGN.md §6.5 asks. Nothing for a guest, or with no wins.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Price } from '~/components/Price';
import { Text } from '~/components/ui/Text';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useWonAuctions } from './hooks';

export function WonAuctions({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const { items } = useWonAuctions();
  if (!items.length) return null;
  return (
    <section aria-label={t('web.auctions.won')} className={className}>
      <ul className="flex flex-col gap-2 lg:grid lg:grid-cols-2">
        {items.map(item => {
          const title = localized(item.title);
          return (
            <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-brand-primary bg-brand-surface p-3 shadow-sm">
              <Link to={urls.listing(lang, item.id)} className="flex min-w-0 flex-1 flex-col gap-1 hover:underline">
                <Text as="span" className="font-sans-bold text-sm text-brand-primary-text">
                  {t('auctionBidding.wonBanner')}
                </Text>
                <Text as="span" dir="auto" className="truncate text-sm">
                  {title}
                </Text>
                <Price fils={item.priceFils} as="span" className="text-base" />
              </Link>
              <Link
                to={urls.checkout(lang, item.id)}
                aria-label={`${t('product.payNow')}: ${title}`}
                className="flex min-h-11 shrink-0 items-center rounded-xl bg-brand-primary-text px-4 font-sans-bold text-sm text-brand-on-primary hover:opacity-90"
              >
                {t('product.payNow')}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
