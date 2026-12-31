// The seller on a listing, as the app's ProductScreen: a plain figure (no picture of the seller comes with a
// listing), the name with the Verified tick, the rating line, and Chat (which starts an offer, as in the app)
// when the listing is on sale and isn't yours. The rating and the review count are the app's own fixed ones
// until real seller profiles exist ("4.9", product.reviews).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Item } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { Card } from '~/components/ui/Card';
import { Ltr } from '~/components/ui/Ltr';
import { useLocalized } from '~/hooks/useLang';
import { useListingActions } from './BuyBar';

const RATING = '4.9';

export function SellerCard({ item }: { item: Item }) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const actions = useListingActions(item);
  return (
    <Card className="flex items-center gap-3 p-3">
      <div data-testid="seller-picture" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-muted">
        <Icon name="Profile" size={24} className="text-brand-warmgray" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1">
          <span className="font-sans-bold leading-tight text-brand-espresso">{localized(item.seller)}</span>
          {item.verified && <Icon name="BadgeCheck" size={16} label={t('card.verified')} className="text-brand-primary-text" />}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1">
          <Icon name="Star" size={14} filled className="text-brand-secondary" />
          <Ltr className="font-sans-bold text-xs text-brand-espresso">{RATING}</Ltr>
          <span className="font-sans-medium text-xs text-brand-warmgray">
            {['', t('product.reviews'), t('product.replies')].join(' · ')}
          </span>
        </p>
      </div>
      {actions.forSale && !actions.isMine && (
        <Link
          to={actions.makeOffer}
          className="flex min-h-11 items-center rounded-xl bg-brand-primary/10 px-3 font-sans-bold text-xs text-brand-primary-text hover:bg-brand-primary/20"
        >
          {t('product.chat')}
        </Link>
      )}
    </Card>
  );
}
