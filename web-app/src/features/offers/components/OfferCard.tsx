// An offer inside a message, as the app's ChatsScreen OfferCard. The buttons follow the turn: the seller
// answers a pending offer (accept, counter, reject), the buyer answers a counter (accept or reject), and
// only the buyer of an accepted offer checks out. Only the newest message about an offer shows its
// buttons (`showActions`). Nothing changes before the server answers (PATTERNS.md §4.4: a turn).
//
// Not the app's: its two buttons share one row and squeeze their words letter by letter on a phone
// (docs/app-screens/20-chat); here they wrap onto their own lines when the card is narrow.
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { formatJOD } from '@app/lib/money';
import type { Offer, OfferStatus } from '@app/lib/types';
import { errorMessageKey } from '~/api/client';
import { Price } from '~/components/Price';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { Text } from '~/components/ui/Text';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import { amountFils } from '../amount';
import { useRespondToOffer } from '../hooks';

/** Whose turn it is to answer this offer: the seller a pending one, the buyer a counter. */
export function isMyTurn(offer: Offer, myId: string | undefined): boolean {
  if (!myId) return false;
  return (offer.status === 'pending' && myId === offer.sellerId) || (offer.status === 'countered' && myId === offer.buyerId);
}

export function OfferCard({ offer, myId, showActions }: { offer: Offer; myId: string | undefined; showActions: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const respond = useRespondToOffer();
  const [countering, setCountering] = useState(false);
  const [counterJod, setCounterJod] = useState('');
  const [answering, setAnswering] = useState<OfferStatus>();

  const isSeller = myId === offer.sellerId;
  const isBuyer = myId === offer.buyerId;
  const myTurn = showActions && isMyTurn(offer, myId);
  const shownFils = offer.status === 'countered' && offer.counterAmountFils ? offer.counterAmountFils : offer.amountFils;
  const counterFils = amountFils(counterJod);
  const counterTooLow = counterJod.trim() !== '' && (counterFils === undefined || counterFils <= offer.amountFils);

  const answer = (status: OfferStatus, counterAmountFils?: number) => {
    if (respond.isPending) return;
    setAnswering(status);
    respond.mutate(
      { offerId: offer.id, status, counterAmountFils },
      {
        onSuccess: () => {
          setCountering(false);
          setCounterJod('');
          if (status === 'accepted') toast.success(t('offers.statusAccepted'));
        },
        onError: error => toast.error(t(errorMessageKey(error))),
        onSettled: () => setAnswering(undefined),
      },
    );
  };

  const sendCounter = (event: FormEvent) => {
    event.preventDefault();
    if (counterFils === undefined || counterTooLow) return;
    answer('countered', counterFils);
  };

  return (
    <Card className="mt-3 flex flex-col gap-2 bg-brand-surface/95 p-3" data-testid="offer-card" data-status={offer.status}>
      <Text className="font-sans-bold text-xs text-brand-warmgray">{t('offers.title')}</Text>
      <Price fils={shownFils} className="text-xl text-brand-primary-text" />

      {offer.status === 'pending' && (
        <Text className="font-sans-bold text-xs text-brand-warmgray">{t(isSeller ? 'offers.statusPending' : 'offers.waitingSeller')}</Text>
      )}
      {offer.status === 'countered' && (
        <Text className="font-sans-bold text-xs text-brand-primary-text">
          {isSeller ? t('offers.waitingBuyer') : t('offers.statusCountered', { amount: formatJOD(shownFils, lang) })}
        </Text>
      )}
      {offer.status === 'accepted' && <Text className="font-sans-bold text-xs text-brand-primary-text">{t('offers.statusAccepted')}</Text>}
      {offer.status === 'rejected' && <Text className="font-sans-bold text-xs text-brand-danger-text">{t('offers.statusRejected')}</Text>}

      {myTurn && !countering && (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="min-w-32 flex-1 px-3"
              label={offer.status === 'countered' ? t('offers.acceptCounter', { amount: formatJOD(shownFils, lang) }) : t('offers.accept')}
              loading={answering === 'accepted'}
              disabled={respond.isPending && answering !== 'accepted'}
              onClick={() => answer('accepted')}
            />
            <Button
              size="sm"
              variant="secondary"
              className="min-w-32 flex-1 px-3"
              label={t('offers.reject')}
              loading={answering === 'rejected'}
              disabled={respond.isPending && answering !== 'rejected'}
              onClick={() => answer('rejected')}
            />
          </div>
          {offer.status === 'pending' && (
            <Button size="sm" variant="secondary" className="px-3" label={t('offers.counter')} disabled={respond.isPending} onClick={() => setCountering(true)} />
          )}
        </div>
      )}

      {myTurn && countering && (
        <form className="flex flex-col gap-2 pt-1" onSubmit={sendCounter} noValidate>
          <TextField
            label={t('offers.counterPrice')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={counterJod}
            onChange={event => setCounterJod(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            error={counterTooLow ? t('validation.counterTooLow') : undefined}
            ltr
            // Opened by pressing Counter Offer: the price is the next thing to type.
            autoFocus
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" className="min-w-32 flex-1 px-3" label={t('common.cancel')} disabled={respond.isPending} onClick={() => setCountering(false)} />
            <Button
              type="submit"
              size="sm"
              className="min-w-32 flex-1 px-3"
              label={t('offers.sendCounter')}
              disabled={counterFils === undefined || counterTooLow}
              loading={answering === 'countered'}
            />
          </div>
        </form>
      )}

      {showActions && offer.status === 'accepted' && isBuyer && (
        <Button size="sm" icon="Lock" className="px-3" label={t('offers.proceedToCheckout')} to={urls.checkout(lang, offer.itemId, offer.id)} />
      )}
    </Card>
  );
}
