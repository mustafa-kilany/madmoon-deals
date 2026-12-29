// The app's frontend/src/features/offers/screens/MakeOfferScreen.tsx (PLAN.md W5.2, DESIGN.md §6.8): the
// item (photo, title, "Buy now", the asking price), the offer in JOD (typed left to right), the breakdown
// as it's typed (the app's calculateCheckoutBreakdown: the offer, 3% buyer protection with a 1 JOD
// minimum, 2 JOD delivery, the total), Send Offer. Once the server has it, the conversation opens with
// the offer in it. A computer gets a centred column. Signed in only (routes/account-only.tsx).
//
// Not the app's: its Send stays on for text that isn't a number and then shows "Enter a valid card
// number"; here Send stays off until the amount is a positive number. A refusal shows the server's
// reason (the app's message for its code) above Send, where the app shows "Something went wrong".
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { calculateCheckoutBreakdown, formatJOD } from '@app/lib/money';
import { errorMessageKey } from '~/api/client';
import { ListingPhoto } from '~/components/ListingPhoto';
import { PageHeader } from '~/components/PageHeader';
import { Price } from '~/components/Price';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { Ltr } from '~/components/ui/Ltr';
import { Heading, Text } from '~/components/ui/Text';
import { TextField } from '~/components/ui/TextField';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useItem } from '~/features/catalog/hooks';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';
import { amountFils } from './amount';
import { useMakeOffer } from './hooks';

export function MakeOfferPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data: item, isPending, isError, refetch } = useItem(id);
  const userId = useSessionStore(s => s.user?.id);

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('offers.title')} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-5 pb-10 pt-5">
        {isPending ? (
          <StatusView status="loading" />
        ) : isError || !item ? (
          <StatusView status="error" message={t('product.notFound')} onRetry={() => void refetch()} />
        ) : item.sellerId === userId ? (
          <Text className="py-8 text-center font-sans-bold text-sm text-brand-warmgray">{t('listing.yours')}</Text>
        ) : item.status !== 'active' || item.saleType !== 'fixed' ? (
          // Offers are for fixed-price listings on sale (the server refuses the rest: ITEM_UNAVAILABLE).
          <Text className="py-8 text-center font-sans-bold text-sm text-brand-warmgray">{t('listing.unavailable')}</Text>
        ) : (
          <OfferForm itemId={item.id} title={item.title} imageUrl={item.imageUrl} priceFils={item.priceFils} />
        )}
      </div>
    </div>
  );
}

function OfferForm({ itemId, title, imageUrl, priceFils }: { itemId: string; title: { ar: string; en: string }; imageUrl: string; priceFils: number }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const makeOffer = useMakeOffer();
  const [offerJod, setOfferJod] = useState('');
  const [failure, setFailure] = useState<string>();

  const offerFils = amountFils(offerJod);
  const breakdown = offerFils === undefined ? undefined : calculateCheckoutBreakdown(offerFils);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (offerFils === undefined || makeOffer.isPending) return;
    setFailure(undefined);
    makeOffer.mutate(
      { itemId, amountFils: offerFils },
      {
        onSuccess: ({ chatId }) => {
          toast.success(t('offers.offerSent'));
          // The conversation, with the offer in it; Back from there skips this sent form.
          void navigate(urls.chat(lang, chatId), { replace: true });
        },
        onError: error => setFailure(t(errorMessageKey(error))),
      },
    );
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={submit} noValidate>
      <Card className="flex items-center gap-4 p-3">
        <span className="size-20 shrink-0 overflow-hidden rounded-xl">
          <ListingPhoto src={imageUrl} width={80} height={80} />
        </span>
        <div className="min-w-0 flex-1">
          <Heading level={2} dir="auto" className="truncate text-base">
            <bdi>{localized(title)}</bdi>
          </Heading>
          <Text className="mt-1 text-xs text-brand-warmgray">{t('card.buyNow')}</Text>
          <Price fils={priceFils} className="text-base" />
        </div>
      </Card>

      <TextField
        label={t('offers.offerAmount')}
        value={offerJod}
        onChange={event => {
          setOfferJod(event.target.value);
          setFailure(undefined);
        }}
        inputMode="decimal"
        autoComplete="off"
        placeholder={String(priceFils / 1000)}
        ltr
      />

      {breakdown && (
        <Card className="flex flex-col gap-3 p-4" aria-live="polite" data-testid="offer-breakdown">
          <Heading level={2} className="text-sm">
            {t('offers.feeBreakdown')}
          </Heading>
          <Row label={t('offers.itemOffer')} value={formatJOD(breakdown.itemPriceFils, lang)} />
          <Row label={t('offers.buyerProtection')} value={formatJOD(breakdown.buyerProtectionFils, lang)} />
          <Row label={t('offers.deliveryFee')} value={formatJOD(breakdown.deliveryFils, lang)} />
          <span aria-hidden className="mt-1 h-px bg-brand-border" />
          <div className="flex items-center justify-between pt-1">
            <Text className="font-sans-bold text-base">{t('offers.totalToPay')}</Text>
            <Price fils={breakdown.totalFils} className="text-xl text-brand-primary-text" />
          </div>
        </Card>
      )}

      {failure && (
        <p role="alert" className="text-center font-sans-bold text-sm text-brand-danger-text">
          {failure}
        </p>
      )}

      <Button type="submit" size="lg" className="mt-2" label={t('offers.sendOffer')} loading={makeOffer.isPending} disabled={offerFils === undefined} />
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Text className="text-sm text-brand-warmgray">{label}</Text>
      <Text className="font-sans-bold text-sm">
        <Ltr>{value}</Ltr>
      </Text>
    </div>
  );
}
