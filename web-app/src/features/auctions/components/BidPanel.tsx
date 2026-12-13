// Bidding on an auction's page (PLAN.md W5.3, DESIGN.md §6.7), the rest of the app's AuctionBiddingScreen
// (frontend/src/features/auctions/screens/AuctionBiddingScreen.tsx):
//
// * Open, signed in: "you're the highest bidder" or "you've been outbid" once you have bid; Quick Add
//   (+1, +5, +10 and +25 JOD on the current bid, as the app's buttons); your own amount (JOD, left to right,
//   at least the current bid + the step, the app's message on the field otherwise); Place Bid (loading
//   while it's sent: nothing shows as placed before the server says so).
// * Open, a guest: "Sign in to bid", back to this auction afterwards (as the listing page's buy bar).
// * Your own auction: the app's note instead of the controls.
// * Ended: "This auction has ended", or for the winner the app's "You won" and Pay → checkout.
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { formatJOD } from '@app/lib/money';
import type { Bid, Item } from '@app/lib/types';
import { ApiError, errorMessageKey } from '~/api/client';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { Chip } from '~/components/ui/Chip';
import { Text } from '~/components/ui/Text';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';
import { usePlaceBid } from '../hooks';

/** The app's Quick Add amounts in JOD (its four buttons). */
export const QUICK_ADD_JOD = [1, 5, 10, 25] as const;

/** "26.5" → 26500 fils; anything that isn't a positive amount → undefined. */
export function bidFils(text: string): number | undefined {
  const value = Number(text.trim().replace(',', '.'));
  if (!text.trim() || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value * 1000);
}

/** Where this person stands: only once they have bid. Bids come highest first. */
export function standing(bids: Bid[], userId: string | undefined): 'highest' | 'outbid' | undefined {
  if (!userId || !bids.some(bid => bid.bidderId === userId)) return undefined;
  return bids[0]?.bidderId === userId ? 'highest' : 'outbid';
}

/** Who is looking: as the listing page's buy bar, someone signed in last time counts until GET /me answers. */
function useViewer() {
  const userId = useSessionStore(s => s.user?.id ?? (s.status === 'unknown' ? s.hint?.id : undefined));
  const signedIn = useSessionStore(s => s.status === 'signedIn' || (s.status === 'unknown' && !!s.hint));
  return { userId, signedIn };
}

export function BidPanel({ item, bids, ended }: { item: Item; bids: Bid[]; ended: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { userId, signedIn } = useViewer();
  const isMine = !!userId && userId === item.sellerId;

  if (isMine) {
    return <Text className="text-center font-sans-bold text-sm text-brand-warmgray">{t('listing.yours')}</Text>;
  }

  if (ended) {
    const won = !!userId && item.auction?.winnerId === userId;
    return (
      <Card className="flex flex-col gap-3 p-4" data-testid="auction-outcome">
        <Text className="font-sans-bold text-sm">{t(won ? 'auctionBidding.won' : 'auctionBidding.ended')}</Text>
        {won && item.status === 'active' && <Button size="lg" icon="Lock" label={t('product.payNow')} to={urls.checkout(lang, item.id)} />}
      </Card>
    );
  }

  if (!signedIn) {
    return <Button size="lg" icon="Gavel" label={t('web.bidding.signIn')} to={urls.signIn(lang, urls.listing(lang, item.id))} />;
  }

  return <BidForm item={item} bids={bids} userId={userId} />;
}

function BidForm({ item, bids, userId }: { item: Item; bids: Bid[]; userId: string | undefined }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const placeBid = usePlaceBid();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const quickAddLabel = useId();

  const minimumFils = item.priceFils + (item.auction?.incrementFils ?? 1000);
  const minimumNote = t('auctionBidding.minBidNote', { amount: formatJOD(minimumFils, lang) });
  const where = standing(bids, userId);

  const change = (text: string) => {
    setAmount(text);
    setError(undefined);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (placeBid.isPending) return;
    const amountFils = bidFils(amount);
    // Too low (or not an amount): the app's message, before anything is sent.
    if (amountFils === undefined || amountFils < minimumFils) {
      setError(minimumNote);
      return;
    }
    placeBid.mutate(
      { itemId: item.id, amountFils },
      {
        onSuccess: () => {
          toast.success(t('auctionBidding.bidSuccess'));
          setAmount('');
        },
        // Someone may have bid since this page last heard (VALIDATION: below the minimum now): the
        // listing is read again, so the minimum above the field is the server's.
        onError: failure => setError(failure instanceof ApiError && failure.code === 'VALIDATION' ? t('web.bidding.tooLowNow') : t(errorMessageKey(failure))),
      },
    );
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate data-testid="bid-form">
      {where && (
        <p
          role="status"
          data-testid="bid-standing"
          className={`rounded-xl px-4 py-3 font-sans-bold text-sm ${where === 'highest' ? 'bg-brand-primary/10 text-brand-primary-text' : 'bg-brand-secondary/10 text-brand-secondary'}`}
        >
          {t(where === 'highest' ? 'web.bidding.highest' : 'web.bidding.outbid')}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Text as="span" id={quickAddLabel} className="font-sans-bold text-sm">
          {t('auctionBidding.quickAdd')}
        </Text>
        <div role="group" aria-labelledby={quickAddLabel} className="grid grid-cols-4 gap-2">
          {QUICK_ADD_JOD.map(jod => (
            <Chip
              key={jod}
              label={`+${jod} JOD`}
              onClick={() => change(String((item.priceFils + jod * 1000) / 1000))}
              className="justify-center py-3"
            />
          ))}
        </div>
      </div>

      <TextField
        label={t('auctionBidding.yourBidJod')}
        value={amount}
        onChange={event => change(event.target.value)}
        inputMode="decimal"
        autoComplete="off"
        placeholder={String(minimumFils / 1000)}
        error={error}
        ltr
      />

      <Button type="submit" size="lg" icon="Gavel" label={t('auctionBidding.placeBid')} loading={placeBid.isPending} />
    </form>
  );
}
