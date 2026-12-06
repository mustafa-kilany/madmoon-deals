// The app's ProfileScreen payment card: the saved card as the espresso strip with its last 4 digits and
// Remove, or the card number field and Save. The number becomes a test token in the browser (card.ts) and
// never reaches the API. A real build has no test cards: until the provider's own card fields come (D2),
// it says so instead of showing a field that can't work.
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@app/lib/types';
import { errorMessageKey } from '~/api/client';
import { Button } from '~/components/ui/Button';
import { Ltr } from '~/components/ui/Ltr';
import { TextField } from '~/components/ui/TextField';
import { toast } from '~/stores/toast';
import { cardDigits, cardNumberComplete, testCardsAllowed } from '../card';
import { useRemovePaymentCard, useSavePaymentCard } from '../hooks';
import { SectionLabel } from './SectionLabel';

export function PaymentCard({ user }: { user: User }) {
  const { t } = useTranslation();
  const saveCard = useSavePaymentCard();
  const removeCard = useRemovePaymentCard();
  const [cardNumber, setCardNumber] = useState('');
  const onError = (error: unknown) => toast.info(t(errorMessageKey(error)));
  const complete = cardNumberComplete(cardNumber);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete || saveCard.isPending) return;
    saveCard.mutate(cardNumber, { onSuccess: () => setCardNumber(''), onError });
  };

  return (
    <section aria-labelledby="account-card">
      <SectionLabel id="account-card" icon="CreditCard" label={t('profile.paymentCard')} />
      {user.card ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-espresso p-4 shadow-sm">
          <Ltr className="font-sans-bold text-base tracking-widest text-brand-on-primary">{`•••• •••• •••• ${user.card.last4}`}</Ltr>
          <button
            type="button"
            onClick={() => removeCard.mutate(undefined, { onError })}
            disabled={removeCard.isPending}
            aria-busy={removeCard.isPending || undefined}
            aria-label={t('web.account.removeCard', { last4: user.card.last4 })}
            className="-me-2 inline-flex min-h-11 cursor-pointer items-center rounded-xl px-2 font-sans-bold text-xs text-brand-secondary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            {t('profile.remove')}
          </button>
        </div>
      ) : testCardsAllowed() ? (
        <form onSubmit={onSubmit} noValidate className="flex items-start gap-2">
          <TextField
            className="flex-1"
            value={cardNumber}
            onChange={e => setCardNumber(e.target.value)}
            placeholder={t('profile.cardNumber')}
            aria-label={t('profile.cardNumber')}
            inputMode="numeric"
            autoComplete="cc-number"
            maxLength={23}
            ltr
            error={cardNumber && cardDigits(cardNumber).length < 12 ? t('validation.cardInvalid') : undefined}
          />
          <Button type="submit" size="sm" className="px-5" label={t('profile.save')} disabled={!complete} loading={saveCard.isPending} />
        </form>
      ) : (
        <p className="font-sans-bold text-sm text-brand-warmgray">{t('web.account.cardsSoon')}</p>
      )}
    </section>
  );
}
