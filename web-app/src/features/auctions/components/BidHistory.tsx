// The bids so far, as the app's AuctionBiddingScreen: newest (highest) first, each with the bidder's
// name as the API gives it, the time and the amount; "No bids placed yet" before the first. The time is
// Jordan's clock in 24 hours, the same on the website's server and in the browser (PATTERNS.md §4.5),
// with the day in front ("3 Dec 14:07") when the bid isn't from today.
import { useTranslation } from 'react-i18next';
import type { Bid } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { Price } from '~/components/Price';
import { Card } from '~/components/ui/Card';
import { Ltr } from '~/components/ui/Ltr';
import { Spinner } from '~/components/ui/Spinner';
import { Heading, Text } from '~/components/ui/Text';
import { useWordsLang } from '~/hooks/useLang';
import { useNow } from '~/hooks/useNow';

const TIME_ZONE = 'Asia/Amman';
const localeOf = (lang: 'ar' | 'en') => (lang === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB');
/** The day in Amman, as a key to compare. */
const dayOf = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: TIME_ZONE });

export function bidTime(ms: number, lang: 'ar' | 'en', now = Date.now()) {
  const locale = localeOf(lang);
  const time = new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TIME_ZONE });
  if (dayOf(ms) === dayOf(now)) return time;
  return `${new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: TIME_ZONE })} ${time}`;
}

export function BidHistory({ bids, loading }: { bids: Bid[]; loading: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  // The page's clock: one left open past midnight puts the day in front of yesterday's bids.
  const now = useNow();
  return (
    <section aria-labelledby="bid-history" className="flex flex-col gap-3">
      <Heading level={2} id="bid-history" className="text-lg">
        {t('auctionBidding.bidHistory')}
      </Heading>
      {loading ? (
        <Spinner label={t('web.loading')} />
      ) : bids.length === 0 ? (
        <Text className="font-sans-medium text-sm text-brand-warmgray">{t('auctionBidding.noBidsYet')}</Text>
      ) : (
        <ul data-testid="bid-history" className="flex flex-col gap-2">
          {bids.map(bid => (
            <li key={bid.id}>
              <Card className="flex items-center justify-between gap-3 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lightgray text-brand-primary-text">
                    <Icon name="Gavel" size={16} />
                  </span>
                  <div className="min-w-0">
                    <Text dir="auto" className="truncate font-sans-bold text-sm">{bid.bidderName}</Text>
                    <Text className="text-[10px] text-brand-warmgray">
                      <Ltr>{bidTime(bid.createdAt, lang, now)}</Ltr>
                    </Text>
                  </div>
                </div>
                <Price fils={bid.amountFils} className="shrink-0 text-base text-brand-primary-text" />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
