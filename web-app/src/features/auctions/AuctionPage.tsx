// An auction's public page: the public part of the app's AuctionBiddingScreen
// (frontend/src/features/auctions/screens/AuctionBiddingScreen.tsx), DESIGN.md §6.7, at the listing's
// own address (W-D19). The server sends the whole page (routes/listing.tsx read the listing and its
// bids); in the browser it stays live without signing in: the auction's socket puts each new bid into
// the price, the number of bids and the list, and a late bid's later end into the countdown
// (hooks.ts, api/live.ts). The countdown ticks by itself (AuctionClock), never redrawing the page.
// "Reconnecting" shows when the socket has been down a while.
//
// Phone: the app's header (back, "Live Auction", the Live badge), the photo with the countdown over it,
// then the details. Computer: the two columns of the listing page (§6.6), the bid panel in the end
// column, staying in view. W5.3 adds the bidding (BidPanel): the controls, where you stand, the
// notice when a late bid moves the end (LateBidNotice), and the winner's Pay.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatJOD } from '@app/lib/money';
import type { Bid, Item } from '@app/lib/types';
import { BackButton } from '~/components/BackButton';
import { ConditionTag } from '~/components/ConditionTag';
import { ItemRail } from '~/components/ItemRail';
import { Price } from '~/components/Price';
import { ReadMoreText } from '~/components/ReadMoreText';
import { ReconnectingBanner } from '~/components/ReconnectingBanner';
import { Badge } from '~/components/ui/Badge';
import { Card } from '~/components/ui/Card';
import { Heading, Text } from '~/components/ui/Text';
import { ListingGallery } from '~/features/catalog/components/ListingGallery';
import { ShareSaveButtons } from '~/features/catalog/components/ShareSaveButtons';
import { useOpenListing } from '~/features/catalog/ListingPage';
import { useSimilarItems } from '~/features/catalog/similar';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useHasEnded } from '~/hooks/useNow';
import { AuctionClock } from './components/AuctionClock';
import { BidHistory } from './components/BidHistory';
import { BidPanel } from './components/BidPanel';
import { LateBidNotice } from './components/LateBidNotice';
import { useLateBidEnd, useLiveAuctionPage } from './hooks';

export function AuctionPage({ initial, initialBids }: { initial: Item; initialBids?: Bid[] }) {
  const { item, bids, bidsLoading, reconnecting } = useLiveAuctionPage(initial, initialBids);
  useOpenListing(item.id);
  return <AuctionDetail item={item} bids={bids} bidsLoading={bidsLoading} reconnecting={reconnecting} />;
}

type AuctionDetailProps = { item: Item; bids: Bid[]; bidsLoading: boolean; reconnecting: boolean };

export function AuctionDetail({ item, bids, bidsLoading, reconnecting }: AuctionDetailProps) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const [selected, setSelected] = useState(0);
  const auction = item.auction;
  const ended = useHasEnded(auction?.endsAt);
  const lateBidEnd = useLateBidEnd(auction?.endsAt);
  // Same kind of item, any price, most viewed first (the app's useSimilarItems(item, 'views')).
  const similar = useSimilarItems(item, 'views');

  const title = localized(item.title);
  const gallery = item.imageUrls?.length ? item.imageUrls : [item.imageUrl];
  const incrementFils = auction?.incrementFils ?? 1000;
  const minimumFils = item.priceFils + incrementFils;

  return (
    <div>
      {reconnecting && !ended && <ReconnectingBanner message={t('auctionBidding.reconnecting')} />}

      <div className="flex min-h-14 items-center gap-3 bg-brand-surface px-5 pb-3 pt-[max(12px,env(safe-area-inset-top))] lg:hidden">
        <BackButton />
        <Text className="font-heading-black text-xl">{t('auctionBidding.title')}</Text>
        <Badge label={t('auctions.live')} tone="success" dot />
      </div>

      <div className="mx-auto w-full max-w-7xl lg:grid lg:grid-cols-12 lg:gap-x-8 lg:px-8 lg:pb-12 lg:pt-8">
        {/* Start column on a computer: the photos, with the countdown over the big one. */}
        <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1">
          <ListingGallery
            photos={gallery}
            title={title}
            selected={Math.min(selected, gallery.length - 1)}
            onSelect={setSelected}
            overlay={auction && <AuctionClock endsAt={auction.endsAt} className="absolute inset-x-3 bottom-12 lg:bottom-3" />}
          />
        </div>

        {/* End column on a computer, staying in view: the bid panel. */}
        <div className="flex flex-col gap-5 p-5 lg:sticky lg:top-20 lg:col-span-5 lg:col-start-8 lg:row-span-3 lg:row-start-1 lg:self-start lg:p-0">
          <div className="flex flex-col gap-2">
            {/* The phone shows these in its header bar. */}
            <div className="hidden items-center gap-3 lg:flex">
              <BackButton />
              <Badge label={t('auctions.live')} tone="success" dot />
            </div>
            <div className="flex items-start gap-3">
              <Heading level={1} className="flex-1 text-2xl leading-tight">
                {title}
              </Heading>
              <ShareSaveButtons id={item.id} title={title} priceFils={item.priceFils} variant="plain" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ConditionTag condition={item.condition} />
              <Text className="font-sans-bold text-xs text-brand-warmgray">{t('card.by', { name: localized(item.seller) })}</Text>
            </div>
          </div>

          <Card className="flex flex-col gap-2 p-4">
            <Text className="font-sans-bold text-xs text-brand-warmgray">{t('auctionBidding.currentBid')}</Text>
            {/* A new bid is read out politely (DESIGN.md §7). */}
            <div aria-live="polite" aria-atomic data-testid="current-bid">
              <Price fils={item.priceFils} className="text-3xl text-brand-primary-text" unitClassName="text-sm" />
            </div>
            <Text className="font-sans-medium text-xs text-brand-warmgray">
              {t('auctionBidding.minBidNote', { amount: formatJOD(minimumFils, lang) })}
            </Text>
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-brand-border pt-2">
              <Text data-testid="bid-count" className="font-sans-bold text-xs text-brand-espresso">
                {t('card.bids', { count: auction?.bidCount ?? bids.length })}
              </Text>
              <Text className="font-sans-bold text-xs text-brand-espresso">
                {t('web.auctions.step', { amount: formatJOD(incrementFils, lang) })}
              </Text>
            </div>
          </Card>

          {!ended && <LateBidNotice endsAt={lateBidEnd} />}
          <BidPanel item={item} bids={bids} ended={ended} />
          {/* Below the button, as the app: anything above it pushes Place Bid down. */}
          {!ended && <Text className="text-center font-sans-medium text-xs text-brand-warmgray">{t('auctionBidding.extensionNote')}</Text>}

          <BidHistory bids={bids} loading={bidsLoading} />
        </div>

        {/* Start column again on a computer: the description, then similar items. */}
        {item.description && (
          <section className="px-5 pb-5 lg:col-span-7 lg:col-start-1 lg:row-start-2 lg:mt-8 lg:px-0">
            {/* A framed box of its own, bigger than the small cards beside it. */}
            <Card className="border border-brand-border p-5 lg:p-7">
              <Heading level={2} className="mb-3 border-b border-brand-border pb-3 text-lg lg:text-xl">
                {t('product.description')}
              </Heading>
              <ReadMoreText text={item.description} lines={5} className="font-sans-medium text-base leading-relaxed text-brand-espresso" />
            </Card>
          </section>
        )}

        {similar.items.length > 0 && (
          <section className="px-5 pb-5 lg:col-span-7 lg:col-start-1 lg:row-start-3 lg:px-0">
            <Heading level={2} className="text-base">
              {t('product.similar')}
            </Heading>
            <p className="mb-3 mt-0.5 font-sans-medium text-xs text-brand-warmgray">
              {t(similar.fallback ? 'product.similarCategoryMostViewed' : 'product.similarMostViewed')}
            </p>
            <ItemRail items={similar.items} size="sm" />
          </section>
        )}
      </div>
    </div>
  );
}
