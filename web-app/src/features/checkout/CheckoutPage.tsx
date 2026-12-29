// Secure checkout: the app's frontend/src/features/checkout/screens/CheckoutScreen.tsx in a browser
// (PLAN.md W5.4, DESIGN.md §6.13). The item, the delivery details, the card, the breakdown and Pay. The
// price is the listing's, an accepted offer's (`?offer=<id>`) or the winning bid's; it's shown only: the
// server prices the order. Pay sends the order every time, as the app does: the server keeps one unpaid
// order per buyer and listing and updates it, so after a declined card the same order is paid with the
// details as they are now (a corrected address included). It saves the details for next time, then pays: paid → the order's page; the bank's card check →
// the bank's page in this tab, which comes back to the order's page (W1.5). The first time (nothing saved),
// the app's question offers to fill the area and street from the location; the browser then asks too.
//
// Phone: one column, Pay in a bar at the bottom. Computer: the form in the wide column, the summary card
// with Pay in the narrow one, staying in view.
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { deliveryProblems, lastOrderDelivery, spotFor, type DeliveryProblem, type SharedSpot } from '@app/lib/delivery';
import { calculateCheckoutBreakdown, formatJOD } from '@app/lib/money';
import type { DeliveryDetails, Item, Offer, User } from '@app/lib/types';
import { ApiError, errorMessageKey } from '~/api/client';
import { CityPicker } from '~/components/CityPicker';
import { EmptyState } from '~/components/EmptyState';
import { Icon } from '~/components/icons/Icon';
import { ListingPhoto } from '~/components/ListingPhoto';
import { PageHeader } from '~/components/PageHeader';
import { Price } from '~/components/Price';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Ltr } from '~/components/ui/Ltr';
import { Sheet } from '~/components/ui/Sheet';
import { Spinner } from '~/components/ui/Spinner';
import { TextField } from '~/components/ui/TextField';
import { useCities, useItem } from '~/features/catalog/hooks';
import { cardDigits, cardNumberComplete, testCardsAllowed, tokenizeCard } from '~/features/account/card';
import { useOffer } from '~/features/offers/hooks';
import { reverseGeocode, useCreateOrder, useMyOrders, usePayOrder } from '~/features/orders/hooks';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useUser } from '~/stores/session';
import { toast } from '~/stores/toast';
import { addressAt, loadDelivery, locateErrorKey, locateInBrowser, saveDelivery } from './delivery';

/** Tells the server to charge the account's saved card (the app's SAVED_CARD). */
const SAVED_CARD = 'saved';
/** The shape of a Jordanian mobile number (the app's placeholder). */
const PHONE_EXAMPLE = '07X XXX XXXX';

export function CheckoutPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { listingId = '' } = useParams();
  const [params] = useSearchParams();
  const offerId = params.get('offer') ?? undefined;
  const user = useUser();
  const item = useItem(listingId);
  const offer = useOffer(offerId);
  // The details from last time: in this browser, or else from the last order (one try, then the buyer types them).
  const [inBrowser] = useState(() => (user ? loadDelivery(user.id) : {}));
  const orders = useMyOrders(!!user && !inBrowser.address);

  const body = () => {
    if (item.isPending || (offerId && offer.isPending) || (orders.isLoading && orders.failureCount === 0)) return <StatusView status="loading" />;
    if (item.isError && !(item.error instanceof ApiError && item.error.code === 'NOT_FOUND'))
      return <StatusView status="error" onRetry={() => void item.refetch()} />;
    if (!item.data || item.data.status !== 'active' || item.data.sellerId === user?.id) return <Unavailable />;
    const usable = !offerId || (offer.data?.status === 'accepted' && offer.data.itemId === listingId);
    if (!usable)
      return <EmptyState icon="Tag" title={t('checkout.offerNotReady')} action={{ label: t('chats.title'), to: urls.chats(lang) }} />;
    const saved = inBrowser.address ? inBrowser : lastOrderDelivery(orders.data);
    return <CheckoutForm item={item.data} offer={offerId ? offer.data : undefined} user={user!} saved={saved} />;
  };

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('checkout.title')} border />
      {body()}
    </div>
  );
}

/** Sold, reserved, withdrawn or yours: the app's message and a way back to browsing. */
function Unavailable() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  return <EmptyState icon="Tag" title={t('errors.ITEM_UNAVAILABLE')} action={{ label: t('web.goHome'), to: urls.home(lang) }} />;
}

function CheckoutForm({ item, offer, user, saved }: { item: Item; offer?: Offer; user: User; saved: Partial<DeliveryDetails> }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const { data: cities = [] } = useCities();
  const createOrder = useCreateOrder();
  const payOrder = usePayOrder();

  const [delivery, setDelivery] = useState<DeliveryDetails>(() => ({
    name: user.name,
    phone: '',
    cityId: user.cityId ?? 'amman',
    address: '',
    ...saved,
  }));
  const [showErrors, setShowErrors] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [gone, setGone] = useState(false);
  const [toBank, setToBank] = useState(false);
  const set = (field: DeliveryProblem) => (value: string) => setDelivery(d => ({ ...d, [field]: value }));

  // Nothing from last time: offer to fill the address from the location.
  const [promptOpen, setPromptOpen] = useState(!saved.address);
  const [locating, setLocating] = useState(false);
  // The exact place, for the driver: shared now, or with the last order.
  const [shared, setShared] = useState<SharedSpot | undefined>(
    () => saved.spot && { spot: saved.spot, cityId: delivery.cityId, address: delivery.address },
  );
  const spot = spotFor(shared, delivery);
  const [located, setLocated] = useState<'street' | 'area'>();
  const fillFromLocation = async () => {
    setLocating(true);
    try {
      const found = await addressAt(await locateInBrowser(), cities, position => reverseGeocode(position, lang));
      if (!found.cityId) toast.info(t('checkout.locationOutside'));
      else {
        setDelivery(d => ({ ...d, cityId: found.cityId!, address: found.address || d.address }));
        setShared(found.spot && { spot: found.spot, cityId: found.cityId, address: found.address });
        setLocated(found.address ? 'street' : 'area');
      }
    } catch (error) {
      toast.error(t(locateErrorKey(error)));
    } finally {
      setLocating(false);
      setPromptOpen(false);
    }
  };

  const priceFils = offer?.amountFils ?? item.priceFils;
  const breakdown = calculateCheckoutBreakdown(priceFils);
  const savedCard = user.card;
  const cardReady = !!savedCard || cardNumberComplete(cardNumber);
  const busy = createOrder.isPending || payOrder.isPending || toBank;
  const problems = deliveryProblems(delivery);
  const fieldError = (field: DeliveryProblem, message: string) => (showErrors && problems.includes(field) ? message : undefined);

  const pay = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    if (problems.length) {
      setShowErrors(true);
      document.getElementById(`checkout-${problems[0]}`)?.focus();
      return;
    }
    try {
      const cardToken = savedCard ? SAVED_CARD : tokenizeCard(cardNumber);
      // The server reuses this buyer's unpaid order of this listing, with these details.
      const details = { ...delivery, spot };
      const { id } = await createOrder.mutateAsync({ listingId: item.id, offerId: offer?.id, delivery: details });
      saveDelivery(user.id, details);
      const paid = await payOrder.mutateAsync({ orderId: id, cardToken, lang });
      if (paid.status === 'awaiting_payment' && paid.paymentUrl) {
        // The bank's card check, in this tab; it comes back to the order's page.
        setToBank(true);
        toast.info(t('web.checkout.toBank'));
        window.location.assign(paid.paymentUrl);
        return;
      }
      toast.success(t('checkout.paid'));
      void navigate(urls.order(lang, id), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ITEM_UNAVAILABLE') setGone(true);
      toast.error(t(error instanceof ApiError ? errorMessageKey(error) : 'errors.UNKNOWN'));
    }
  };

  if (gone) return <Unavailable />;

  const payLabel = t('checkout.pay', { amount: formatJOD(breakdown.totalFils, lang) });
  const row = (label: string, fils: number) => (
    <div className="flex justify-between gap-3">
      <span className="text-sm text-brand-warmgray">{label}</span>
      <span className="font-sans-bold text-sm text-brand-espresso">
        <Ltr>{formatJOD(fils, lang)}</Ltr>
      </span>
    </div>
  );
  const label = 'font-sans-bold text-xs text-brand-warmgray';

  return (
    <form noValidate onSubmit={event => void pay(event)} className="mx-auto w-full max-w-7xl px-5 pb-28 pt-5 lg:px-8 lg:pb-10">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex items-center gap-4 rounded-2xl border border-brand-border bg-brand-surface p-3 shadow-sm" data-testid="checkout-item">
            <span className="size-20 shrink-0 overflow-hidden rounded-xl">
              <ListingPhoto src={item.imageUrl} width={80} height={80} />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h2 dir="auto" className="line-clamp-2 font-heading-black text-base text-brand-espresso">
                <bdi>{localized(item.title)}</bdi>
              </h2>
              <p className="text-xs text-brand-warmgray">
                <bdi>{localized(item.seller)}</bdi>
              </p>
            </div>
          </div>

          <section aria-labelledby="checkout-delivery" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="checkout-delivery" className="font-heading-black text-sm text-brand-espresso">
                {t('checkout.deliveryDetails')}
              </h2>
              <button
                type="button"
                onClick={() => void fillFromLocation()}
                disabled={locating}
                className="flex min-h-11 items-center gap-1.5 font-sans-bold text-xs text-brand-primary-text hover:underline disabled:opacity-60"
              >
                {locating ? <Spinner tone="primary" /> : <Icon name="MapPin" size={16} />}
                {t('location.useCurrent')}
              </button>
            </div>
            {located && (
              <p role="status" className="flex items-start gap-2 rounded-xl bg-brand-success-soft p-3 font-sans-medium text-xs leading-relaxed text-brand-espresso">
                <Icon name="MapPin" size={16} className="shrink-0 text-brand-primary-text" />
                {t(located === 'street' ? 'checkout.locatedStreet' : 'checkout.locatedArea')}
              </p>
            )}
            {spot && (
              <div data-testid="delivery-spot" className="flex items-center gap-2 rounded-xl border border-brand-border px-3 font-sans-medium text-xs leading-relaxed text-brand-espresso">
                <Icon name="Check" size={16} className="shrink-0 text-brand-primary-text" />
                <p className="flex-1 py-3">{t('checkout.spotSaved')}</p>
                <button
                  type="button"
                  onClick={() => setShared(undefined)}
                  aria-label={t('checkout.spotRemoveLabel')}
                  className="min-h-11 font-sans-bold text-xs text-brand-primary-text hover:underline"
                >
                  {t('checkout.spotRemove')}
                </button>
              </div>
            )}
            <TextField
              id="checkout-name"
              label={t('checkout.name')}
              labelClassName={label}
              value={delivery.name}
              onChange={event => set('name')(event.target.value)}
              autoComplete="name"
              autoDirection
              error={fieldError('name', t('validation.nameRequired'))}
            />
            <TextField
              id="checkout-phone"
              label={t('checkout.phone')}
              labelClassName={label}
              value={delivery.phone}
              onChange={event => set('phone')(event.target.value)}
              placeholder={PHONE_EXAMPLE}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              ltr
              error={fieldError('phone', t('validation.phoneInvalid'))}
            />
            <div id="checkout-cityId" tabIndex={-1} className="flex flex-col gap-2 rounded-xl outline-none">
              <p className={label}>{t('checkout.area')}</p>
              <CityPicker label={t('checkout.area')} value={delivery.cityId} onChange={set('cityId')} />
            </div>
            <TextField
              id="checkout-address"
              label={t('checkout.address')}
              labelClassName={label}
              value={delivery.address}
              onChange={event => set('address')(event.target.value)}
              placeholder={t('checkout.addressPlaceholder')}
              autoComplete="street-address"
              autoDirection
              maxLength={200}
              error={fieldError('address', t('validation.addressRequired'))}
            />
            <TextField
              id="checkout-notes"
              label={t('checkout.notes')}
              labelClassName={label}
              value={delivery.notes ?? ''}
              onChange={event => set('notes')(event.target.value)}
              autoDirection
              maxLength={200}
            />
          </section>

          <section aria-labelledby="checkout-card" className="flex flex-col gap-3">
            <h2 id="checkout-card" className="font-heading-black text-sm text-brand-espresso">
              {t('checkout.payWith')}
            </h2>
            {savedCard ? (
              <div className="flex items-center justify-between rounded-2xl bg-brand-espresso p-4" data-testid="checkout-saved-card">
                <Ltr className="font-sans-bold text-base tracking-widest text-brand-on-primary">{`•••• •••• •••• ${savedCard.last4}`}</Ltr>
                <span className="font-sans-bold text-xs text-brand-secondary">{t('checkout.savedCard')}</span>
              </div>
            ) : testCardsAllowed() ? (
              <TextField
                label={t('checkout.newCard')}
                labelClassName="sr-only"
                value={cardNumber}
                onChange={event => setCardNumber(event.target.value)}
                placeholder={t('checkout.newCard')}
                inputMode="numeric"
                autoComplete="cc-number"
                ltr
                error={cardNumber && !cardNumberComplete(cardNumber) && cardDigits(cardNumber).length > 0 ? t('validation.cardInvalid') : undefined}
              />
            ) : (
              <p className="rounded-xl bg-brand-warning-soft p-3 text-sm text-brand-warning-text">{t('web.account.cardsSoon')}</p>
            )}
          </section>
        </div>

        {/* The summary: under the form on a phone; the narrow column on a computer, staying in view. */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="flex flex-col gap-3 rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm" data-testid="checkout-breakdown">
            <h2 className="font-heading-black text-sm text-brand-espresso">{t('offers.feeBreakdown')}</h2>
            {row(offer ? t('checkout.agreedPrice') : t('offers.itemOffer'), breakdown.itemPriceFils)}
            {row(t('offers.buyerProtection'), breakdown.buyerProtectionFils)}
            {row(t('offers.deliveryFee'), breakdown.deliveryFils)}
            <div className="mt-1 h-px bg-brand-border" />
            <div className="flex items-center justify-between pt-1">
              <span className="font-sans-bold text-base text-brand-espresso">{t('offers.totalToPay')}</span>
              <Price fils={breakdown.totalFils} className="text-xl text-brand-primary-text" />
            </div>
            {/* Computer only: the wrapper hides it (on the Button, its own inline-flex would win over hidden). */}
            <div className="mt-2 hidden lg:block">
              <Button type="submit" size="lg" className="w-full" label={payLabel} disabled={!cardReady} loading={busy} />
            </div>
          </div>
          <p className="flex items-start gap-2 rounded-xl border border-brand-secondary bg-brand-secondary/15 p-3 font-sans-medium text-xs leading-relaxed text-brand-espresso">
            <Icon name="Lock" size={18} className="shrink-0 text-brand-primary-text" />
            {t('checkout.escrowNote')}
          </p>
        </aside>
      </div>

      {/* Phone: Pay in the bottom bar. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-brand-border bg-brand-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
        <Button type="submit" size="lg" className="w-full" label={payLabel} disabled={!cardReady} loading={busy} />
      </div>

      <Sheet open={promptOpen} onClose={() => setPromptOpen(false)} title={t('checkout.locationPrompt.title')}>
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-brand-success-soft text-brand-primary-text">
            <Icon name="MapPin" size={28} />
          </span>
          <p className="font-sans-medium text-sm leading-relaxed text-brand-warmgray">{t('checkout.locationPrompt.body')}</p>
          <Button className="w-full" icon="MapPin" label={t('checkout.locationPrompt.use')} loading={locating} onClick={() => void fillFromLocation()} />
          <Button className="w-full" variant="secondary" label={t('checkout.locationPrompt.skip')} onClick={() => setPromptOpen(false)} />
        </div>
      </Sheet>
    </form>
  );
}
