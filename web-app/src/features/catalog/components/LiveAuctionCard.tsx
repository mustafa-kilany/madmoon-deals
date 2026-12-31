// The app's FeaturedAuction (frontend/src/features/catalog/screens/HomeScreen.tsx): "Live Auctions" with
// "See all", then the soonest-ending auction's big espresso card: the photo with "Hot Bid", the time
// left and the current bid over it, the title and Bid now. As in the app, Bid now is what opens the
// listing (an auction opens at the listing's address, W-D19); it carries the app's name for screen
// readers. The countdown ticks by itself (TimeLeft), so the card never redraws for the clock.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Item } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { ListingPhoto } from '~/components/ListingPhoto';
import { Price } from '~/components/Price';
import { TimeLeft } from '~/components/TimeLeft';
import { Heading, Text } from '~/components/ui/Text';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

type Props = { item: Item & { auction: NonNullable<Item['auction']> }; className?: string };

export function LiveAuctionCard({ item, className = '' }: Props) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const title = localized(item.title);

  return (
    <section aria-labelledby="live-auctions" className={className}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Heading level={2} id="live-auctions" className="text-xl">
          {t('home.liveAuctions')}
        </Heading>
        <Link
          to={urls.auctions(lang)}
          className="-me-2 inline-flex min-h-11 items-center rounded-xl px-2 font-sans-bold text-sm text-brand-primary-text hover:underline"
        >
          {t('home.seeAll')}
        </Link>
      </div>

      <article className="overflow-hidden rounded-2xl bg-brand-espresso shadow-lg">
        <div className="relative aspect-[16/10] w-full">
          <ListingPhoto src={item.imageUrl} width={400} height={250} className="opacity-80" />
          <Text as="span" className="absolute start-3 top-3 rounded-full bg-brand-primary-text px-3 py-1 font-sans-bold text-xs text-brand-on-primary shadow-md">
            {t('home.hotBid')}
          </Text>
          <span className="absolute bottom-3 start-3 flex items-center gap-2 rounded-xl border border-brand-surface/10 bg-brand-espresso/80 px-3 py-1.5 text-brand-on-primary">
            <Icon name="Clock" size={16} />
            <TimeLeft endsAt={item.auction.endsAt} suffix={false} className="font-sans-bold text-sm text-brand-on-primary" />
          </span>
          <span className="absolute bottom-3 end-3 flex flex-col items-center rounded-xl bg-brand-surface px-3 py-1.5 shadow-md">
            <Text as="span" className="font-sans-bold text-[10px] leading-tight text-brand-warmgray">
              {t('card.currentBid')}
            </Text>
            <Price fils={item.priceFils} as="span" className="text-lg leading-tight" unitClassName="text-lg" />
          </span>
        </div>
        <div className="bg-brand-espresso p-4">
          <Heading level={3} dir="auto" className="truncate text-lg text-brand-on-primary">
            {title}
          </Heading>
          <Link
            to={urls.listing(lang, item.id)}
            prefetch="intent"
            aria-label={`${t('card.bidNow')}: ${title}`}
            className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary-text py-3 font-sans-bold text-base text-brand-on-primary transition-transform hover:brightness-95 active:scale-[0.98]"
          >
            <Icon name="Gavel" size={20} />
            {t('card.bidNow')}
          </Link>
        </div>
      </article>
    </section>
  );
}
