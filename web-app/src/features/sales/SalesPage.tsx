// My sales: the app's frontend/src/features/orders/screens/MySalesScreen.tsx in a browser (PLAN.md W6.3,
// DESIGN.md §6.16). Every sale from the moment the buyer paid, newest first: the item, the order number,
// where it stands (a badge and the three steps: get it ready → the driver has it → delivered), why a
// delivery failed or the buyer cancelled, and the money once delivered. Above them, the bank account:
// asked for here, when it matters (SECURITY_PLAN S3.7). Refreshed while open, as in the app.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { reasonLabel } from '@app/lib/deliveryProblems';
import type { Order } from '@app/lib/types';
import { EmptyState } from '~/components/EmptyState';
import { Icon } from '~/components/icons/Icon';
import { ListingPhoto } from '~/components/ListingPhoto';
import { PageHeader } from '~/components/PageHeader';
import { Price } from '~/components/Price';
import { StatusView } from '~/components/StatusView';
import { Badge, type BadgeTone } from '~/components/ui/Badge';
import { Button } from '~/components/ui/Button';
import { ltr } from '~/components/ui/Ltr';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useMySales, usePayoutAccount } from './hooks';

type SaleKey = 'cancelled' | 'refunded' | 'paidOut' | 'delivered' | 'problem' | 'withDriver' | 'getReady';

/** Where a sale stands, from the seller's side (the app's saleState). */
export function saleState(order: Order): { key: SaleKey; tone: BadgeTone; step: 0 | 1 | 2 | 3 } {
  if (order.status === 'cancelled') return { key: 'cancelled', tone: 'neutral', step: 0 };
  if (order.status === 'refunded') return { key: 'refunded', tone: 'danger', step: 0 };
  if (order.status === 'completed')
    return order.payout?.status === 'paid' ? { key: 'paidOut', tone: 'success', step: 3 } : { key: 'delivered', tone: 'success', step: 3 };
  if (order.courierStatus === 'failed') return { key: 'problem', tone: 'danger', step: 0 };
  if (order.courierStatus === 'picked_up') return { key: 'withDriver', tone: 'info', step: 2 };
  return { key: 'getReady', tone: 'warning', step: 1 };
}

export function SalesPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data: sales, isPending, isError, refetch } = useMySales();

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('sales.title')} border />
      <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl flex-1 flex-col px-5 py-5 lg:px-8">
        <div className="flex w-full max-w-3xl flex-1 flex-col gap-4">
          <BankAccountNote />
          {isError ? (
            <StatusView status="error" onRetry={() => void refetch()} />
          ) : isPending ? (
            <StatusView status="loading" />
          ) : sales.length === 0 ? (
            <EmptyState icon="Tag" title={t('sales.title')} body={t('sales.empty')} action={{ label: t('screens.addListing'), to: urls.sell(lang) }} />
          ) : (
            <ul className="flex flex-col gap-4" data-testid="sales">
              {sales.map(order => (
                <li key={order.id}>
                  <SaleCard order={order} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** Sellers need a bank account to be paid: asked for here, when it matters. */
function BankAccountNote() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data } = usePayoutAccount();
  if (!data) return null;
  return data.account ? (
    <Button variant="secondary" icon="CreditCard" label={t('payout.title')} to={urls.payout(lang)} data-testid="sales-bank-account" />
  ) : (
    <div className="flex flex-col gap-3 rounded-xl border border-brand-border bg-brand-surface p-4" data-testid="sales-add-bank">
      <p className="text-sm text-brand-espresso">{t('payout.needed')}</p>
      <Button label={t('payout.add')} to={urls.payout(lang)} />
    </div>
  );
}

function SaleCard({ order }: { order: Order }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const state = saleState(order);
  const reason = (code: string) => localized(reasonLabel(code));

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-brand-border bg-brand-surface p-3 shadow-sm" data-testid={`sale-${order.id}`} data-state={state.key}>
      <div className="flex items-center gap-4">
        {/* The photo opens the listing; its name is the item's, so a screen reader says what it opens. */}
        <Link to={urls.listing(lang, order.itemId)} aria-label={localized(order.itemTitle)} className="size-16 shrink-0 overflow-hidden rounded-xl">
          <ListingPhoto src={order.itemImageUrl} width={64} height={64} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 dir="auto" className="truncate font-heading-black text-base text-brand-espresso">
            <bdi>{localized(order.itemTitle)}</bdi>
          </h2>
          <Price fils={order.itemPriceFils} className="text-base" />
          <p className="text-xs text-brand-warmgray">
            {t('orders.number', { id: ltr(order.id) })}
          </p>
        </div>
        <Badge label={t(`sales.${state.key}`)} tone={state.tone} />
      </div>

      {state.step !== 0 && <Steps step={state.step} />}

      {order.status === 'escrow_held' && !order.courierStatus && <p className="text-xs text-brand-warmgray">{t('sales.getReadyHint')}</p>}
      {order.status === 'cancelled' && order.cancel && (
        <p className="text-xs text-brand-warmgray">{t('sales.cancelledWhy', { reason: reason(order.cancel.reason) })}</p>
      )}
      {order.deliveryFailed && order.status !== 'completed' && (
        <p className="rounded-xl bg-brand-warning-soft p-3 text-xs text-brand-warning-text">
          {t(order.deliveryFailed.stage === 'pickup' ? 'orders.failedPickup' : 'orders.failedDropoff', { reason: reason(order.deliveryFailed.reason) })}{' '}
          {order.status === 'escrow_held' ? t('orders.failedNext') : ''}
        </p>
      )}
      {order.status === 'completed' && order.payout && (
        <p className="text-xs text-brand-warmgray">{t(order.payout.status === 'paid' ? 'sales.payoutSent' : 'sales.payoutPending')}</p>
      )}
    </article>
  );
}

/** The three steps, done ones in green: get it ready → the driver has it → delivered. */
function Steps({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useTranslation();
  const names = ['sales.getReady', 'sales.withDriver', 'sales.delivered'] as const;
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label={t(`sales.${step === 1 ? 'getReady' : step === 2 ? 'withDriver' : 'delivered'}`)}>
      {names.map((name, i) => {
        const reached = i < step;
        return (
          <li key={name} className="flex min-w-0 flex-col gap-1.5" data-reached={reached || undefined}>
            <span className={`h-1.5 rounded-full ${reached ? 'bg-brand-primary' : 'bg-brand-border'}`} />
            <span className={`flex items-center gap-1 text-[11px] ${reached ? 'font-sans-bold text-brand-espresso' : 'text-brand-warmgray'}`}>
              {reached && <Icon name="Check" size={12} className="shrink-0 text-brand-primary-text" />}
              <span className="truncate">{t(name)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
