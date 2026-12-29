// The listing's buy buttons, as the app's ProductScreen bar: Make an offer (outlined) and Pay now. Your
// own listing: Edit (on sale) or My sales (sold), instead. Reserved or sold: "not available" and no
// buttons. On a phone the bar is fixed to the bottom of the screen and stays under 96 px (the frame
// leaves that room, BOARD §4.7); on a computer the same buttons sit in the listing's column
// (DESIGN.md §6.6).
//
// Buying needs an account. A guest goes to sign-in, and comes back to this listing afterwards
// (DESIGN.md §6.6), so `next` is the listing's own address. While GET /me hasn't answered, someone signed
// in last time goes straight on, as useRequireAuth does: the signed-in page's own gate waits for it.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Item } from '@app/lib/types';
import { Button } from '~/components/ui/Button';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';

/** Who is looking and where each action goes. */
export function useListingActions(item: Item) {
  const lang = useWordsLang();
  const status = useSessionStore(s => s.status);
  const hasHint = useSessionStore(s => !!s.hint);
  const userId = useSessionStore(s => s.user?.id ?? (s.status === 'unknown' ? s.hint?.id : undefined));
  const signedIn = status === 'signedIn' || (status === 'unknown' && hasHint);
  const gate = (to: string) => (signedIn ? to : urls.signIn(lang, urls.listing(lang, item.id)));
  return {
    isMine: !!userId && userId === item.sellerId,
    forSale: item.status === 'active',
    makeOffer: gate(urls.makeOffer(lang, item.id)),
    payNow: gate(urls.checkout(lang, item.id)),
    /** The report page is signed in only: its own gate sends a guest to sign-in and back. */
    report: urls.report(lang, { listing: item.id }),
    edit: urls.editListing(lang, item.id),
    sales: urls.sales(lang),
  };
}

export function BuyBar({ item, variant }: { item: Item; variant: 'fixed' | 'column' }) {
  const { t } = useTranslation();
  const actions = useListingActions(item);
  const box =
    variant === 'fixed'
      ? 'fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-brand-border bg-brand-surface px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] lg:hidden'
      : 'hidden items-center gap-3 lg:flex';

  return (
    <div className={box} data-testid={variant === 'fixed' ? 'buy-bar' : undefined}>
      {actions.isMine ? (
        <Button
          size="lg"
          variant={actions.forSale ? 'primary' : 'secondary'}
          icon={actions.forSale ? 'Settings' : 'Truck'}
          className="flex-1"
          label={t(actions.forSale ? 'editListing.open' : 'sales.open')}
          to={actions.forSale ? actions.edit : actions.sales}
        />
      ) : !actions.forSale ? (
        <p className="flex-1 py-4 text-center font-sans-bold text-sm text-brand-warmgray">{t('listing.unavailable')}</p>
      ) : (
        <>
          <Link
            to={actions.makeOffer}
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl border-2 border-brand-primary bg-brand-surface py-4 font-sans-bold text-base text-brand-primary-text transition-transform hover:bg-brand-lightgray active:scale-[0.98]"
          >
            {t('product.makeOffer')}
          </Link>
          <Button className="flex-1" label={t('product.payNow')} to={actions.payNow} />
        </>
      )}
    </div>
  );
}
