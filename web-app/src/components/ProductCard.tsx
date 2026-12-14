// The app's frontend/src/components/ProductCard.tsx: the photo with the Verified badge and the save
// heart, the countdown band on auctions, the title, condition and seller, the price, the place or bid
// count (the warranty on certified refurbished), and Bid now on auctions. A reserved or sold one (Saved and
// recently viewed still show them, W5.1) has the listing page's Reserved or Sold badge above its title.
//
// On the web it's an <article>: the photo and the words are one link to the listing (an auction opens
// at the same address, W-D19); the heart is its own button laid over the photo, never inside the link.
// A photo that fails shows a box icon (ListingPhoto). It never redraws for the clock: TimeLeft ticks by itself, and the card only when its auction ends.
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { placeLabel } from '@app/lib/places';
import type { Item } from '@app/lib/types';
import { useIsFavorite, useToggleFavorite } from '~/features/favorites/hooks';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useHasEnded } from '~/hooks/useNow';
import { urls } from '~/lib/urls';
import { ConditionTag } from './ConditionTag';
import { Icon } from './icons/Icon';
import { ListingPhoto } from './ListingPhoto';
import { Price } from './Price';
import { TimeLeft } from './TimeLeft';
import { Badge } from './ui/Badge';

export const ProductCard = memo(function ProductCard({ item }: { item: Item }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const saved = useIsFavorite(item.id);
  const toggleFavorite = useToggleFavorite();
  const auction = item.saleType === 'auction' ? item.auction : undefined;
  const ended = useHasEnded(auction?.endsAt);
  const title = localized(item.title);
  const to = urls.listing(lang, item.id);
  // The link's name is the title; a reserved or sold one says so too, as its badge does.
  const state = item.status === 'active' ? undefined : t(`listing.${item.status}`);

  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-sm transition-shadow hover:shadow-md">
      <Link to={to} prefetch="intent" aria-label={state ? `${title}, ${state}` : title} className="flex grow flex-col">
        <div className="relative aspect-square w-full bg-brand-lightgray">
          <ListingPhoto src={item.imageUrl} width={400} height={400} lazy />
          {item.verified && (
            <span className="absolute start-2 top-2 flex items-center gap-1 rounded-full bg-brand-primary-text px-2 py-1 font-sans-bold text-xs text-brand-on-primary shadow-sm">
              <Icon name="BadgeCheck" size={12} />
              {t('card.verified')}
            </span>
          )}
          {auction && (
            <span
              className={`absolute inset-x-2 bottom-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 ${
                ended ? 'bg-brand-surface/90 text-brand-warmgray' : 'bg-brand-espresso/85 text-brand-on-primary'
              }`}
            >
              <Icon name="Clock" size={14} />
              <TimeLeft endsAt={auction.endsAt} className={`font-sans-bold text-xs ${ended ? 'text-brand-warmgray' : 'text-brand-on-primary'}`} />
            </span>
          )}
        </div>
        <div className="p-3">
          {state && (
            <Badge label={state} tone={item.status === 'sold' ? 'neutral' : 'warning'} className="mb-1.5" />
          )}
          <h3 dir="auto" className="truncate font-heading-black text-sm text-brand-espresso">{title}</h3>
          <div className="mt-1 flex items-center gap-1.5">
            <ConditionTag condition={item.condition} />
            {!auction && (
              <span className={`truncate font-sans-bold text-xs text-brand-warmgray ${item.refurbished ? 'shrink' : 'flex-1'}`}>
                {t('card.by', { name: localized(item.seller) })}
              </span>
            )}
          </div>
          <p className="mt-3 font-sans-bold text-xs text-brand-warmgray">{auction ? t('card.currentBid') : t('card.buyNow')}</p>
          <Price fils={item.priceFils} className="text-lg" />
          {item.refurbished && !auction ? (
            <p className="mt-1 flex items-center gap-1 font-sans-bold text-xs text-brand-primary-text">
              <Icon name="Shield" size={14} />
              <span className="truncate">
                {item.refurbished.warrantyMonths ? t('card.warranty', { months: item.refurbished.warrantyMonths }) : t('card.brandInspected')}
              </span>
            </p>
          ) : (
            <p className="mt-1 truncate font-sans-regular text-xs text-brand-warmgray">
              {auction ? t('card.bids', { count: auction.bidCount }) : placeLabel(item.location, localized)}
            </p>
          )}
        </div>
      </Link>
      {auction && (
        <div className="px-3 pb-3">
          {ended ? (
            <span aria-disabled="true" className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-primary-text py-2.5 font-sans-bold text-xs text-brand-on-primary opacity-40">
              <Icon name="Gavel" size={16} />
              {t('time.ended')}
            </span>
          ) : (
            <Link
              to={to}
              tabIndex={-1}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-primary-text py-2.5 font-sans-bold text-xs text-brand-on-primary transition-transform hover:brightness-95 active:scale-[0.98]"
            >
              <Icon name="Gavel" size={16} />
              {t('card.bidNow')}
            </Link>
          )}
        </div>
      )}
      {/* After the photo, so it sits on top of it; a 44 px target around the 32 px circle. */}
      <button
        type="button"
        onClick={() => toggleFavorite(item.id)}
        aria-label={saved ? t('card.removeSaved') : t('card.save')}
        aria-pressed={saved}
        className={`absolute end-2 top-2 flex size-8 items-center justify-center rounded-full shadow-sm before:absolute before:-inset-1.5 before:content-[''] ${
          saved ? 'bg-brand-primary text-brand-on-primary' : 'bg-brand-surface/85 text-brand-espresso hover:bg-brand-surface'
        }`}
      >
        <Icon name="Heart" size={16} filled={saved} />
      </button>
    </article>
  );
});
