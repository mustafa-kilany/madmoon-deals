// One order from the buyer's side: the app's frontend/src/features/orders/screens/OrderTrackingScreen.tsx
// OrderCard (PLAN.md W5.5, DESIGN.md §6.14). The order number, the item, its status, where it goes, and the
// escrow steps (paid and held → on the way → delivered); while the money is held, the PIN, large, left to
// right; while it waits for the bank, "open the bank's page again"; cancel (before pickup); "a problem
// with the item" (at the door, instead of the PIN); why a delivery failed; support with the order number.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { reasonLabel } from '@app/lib/deliveryProblems';
import { placeLabel } from '@app/lib/places';
import type { Order, OrderStatus } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { ListingPhoto } from '~/components/ListingPhoto';
import { Price } from '~/components/Price';
import { Button } from '~/components/ui/Button';
import { Ltr, ltr } from '~/components/ui/Ltr';
import { useCities } from '~/features/catalog/hooks';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

const STATUS_KEY = {
  awaiting_payment: 'orders.statusAwaiting_payment',
  escrow_held: 'orders.statusEscrow_held',
  completed: 'orders.statusCompleted',
  refunded: 'orders.statusRefunded',
  cancelled: 'orders.statusCancelled',
} as const satisfies Record<OrderStatus, string>;

const STEPS = ['orders.stepPaid', 'orders.stepDelivery', 'orders.stepDelivered'] as const;

/** How many steps are done: paid → picked up, on the way → delivered (the app's stepsDone). */
export const stepsDone = (order: Order) =>
  order.status === 'completed' ? 3 : order.status !== 'escrow_held' ? 0 : order.courierStatus === 'picked_up' ? 2 : 1;

/** What the buyer can still do (the app's rules). */
export const orderActions = (order: Order) => ({
  canCancel: (order.status === 'awaiting_payment' || order.status === 'escrow_held') && (!order.courierStatus || order.courierStatus === 'to_pickup'),
  canReport: order.status === 'escrow_held' && order.courierStatus === 'picked_up' && !order.itemIssue,
  failed: order.status === 'escrow_held' && order.courierStatus === 'failed' ? order.deliveryFailed : undefined,
});

export function OrderCard({ order, linkToOrder = false }: { order: Order; linkToOrder?: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const { data: cities } = useCities();
  const done = stepsDone(order);
  const { canCancel, canReport, failed } = orderActions(order);
  const label = (reason: string) => localized(reasonLabel(reason));
  const area = cities?.find(c => c.id === order.delivery.cityId);
  const title = (
    <h2 dir="auto" className="truncate font-heading-black text-base text-brand-espresso">
      <bdi>{localized(order.itemTitle)}</bdi>
    </h2>
  );

  return (
    <article
      className="flex flex-col gap-3 rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-sm"
      data-testid={`order-${order.id}`}
      data-status={order.status}
      data-courier={order.courierStatus}
    >
      <div className="flex items-center gap-4">
        <Link to={urls.listing(lang, order.itemId)} className="size-16 shrink-0 overflow-hidden rounded-xl" tabIndex={-1} aria-hidden>
          <ListingPhoto src={order.itemImageUrl} width={64} height={64} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {linkToOrder ? (
            <Link to={urls.order(lang, order.id)} className="min-w-0 hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
          <Price fils={order.totalFils} className="text-base" />
          <p className="text-xs text-brand-warmgray" data-testid="order-number">
            {t('orders.number', { id: ltr(order.id) })}
          </p>
        </div>
      </div>

      <p className="font-sans-bold text-xs text-brand-primary-text">{t(STATUS_KEY[order.status])}</p>
      <p className="line-clamp-2 text-xs text-brand-warmgray">
        {t('orders.deliverTo', { name: order.delivery.name, area: area ? placeLabel(area, localized) : order.delivery.cityId })}
      </p>

      {order.status === 'awaiting_payment' && order.paymentUrl && (
        <div className="flex flex-col gap-2 rounded-xl bg-brand-lightgray p-3">
          <p className="text-xs text-brand-espresso">{t('orders.awaitingBank')}</p>
          {/* The bank's own page: a whole-page move, as Pay made. */}
          <a
            href={order.paymentUrl}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 font-sans-bold text-sm text-brand-espresso hover:border-brand-primary"
          >
            <Icon name="CreditCard" size={18} />
            {t('orders.openBank')}
          </a>
        </div>
      )}

      {order.status === 'cancelled' ? (
        <p className="text-xs text-brand-warmgray" data-testid="order-cancelled">
          {t('orders.cancelledNote', { reason: order.cancel ? label(order.cancel.reason) : '' })} {order.refundedAt ? t('orders.cancelledRefund') : ''}
        </p>
      ) : order.status === 'refunded' ? (
        <p className="text-xs text-brand-warmgray">
          {order.deliveryFailed
            ? `${t(order.deliveryFailed.stage === 'pickup' ? 'orders.failedPickup' : 'orders.failedDropoff', { reason: label(order.deliveryFailed.reason) })} `
            : ''}
          {t('orders.refundedNote')}
        </p>
      ) : failed ? (
        <Notice testId="order-failed">
          {t(failed.stage === 'pickup' ? 'orders.failedPickup' : 'orders.failedDropoff', { reason: label(failed.reason) })} {t('orders.failedNext')}
        </Notice>
      ) : (
        <ol className="flex flex-col gap-2" data-testid="order-steps">
          {STEPS.map((step, index) => {
            const complete = index < done;
            const current = index === done && done > 0;
            return (
              <li key={step} className="flex items-center gap-3" data-done={complete || undefined}>
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full ${
                    complete ? 'bg-brand-primary-text text-brand-on-primary' : current ? 'border-2 border-brand-primary' : 'border-2 border-brand-border'
                  }`}
                >
                  {complete && <Icon name="Check" size={14} />}
                </span>
                <span className={`flex-1 text-xs ${complete || current ? 'font-sans-bold text-brand-espresso' : 'text-brand-warmgray'}`}>{t(step)}</span>
              </li>
            );
          })}
        </ol>
      )}

      {order.itemIssue && order.status === 'escrow_held' && (
        <Notice testId="order-issue">{t('orders.issueSent', { reason: label(order.itemIssue.reason) })}</Notice>
      )}

      {order.pin && order.status === 'escrow_held' && !failed && (
        <div className="flex flex-col items-center gap-1 rounded-xl bg-brand-lightgray p-3">
          <p className="text-xs text-brand-warmgray">{t('orders.pin')}</p>
          <Ltr data-testid="order-pin" className="font-heading-black text-3xl tracking-[8px] text-brand-espresso">
            {order.pin}
          </Ltr>
          <p className="text-center text-xs text-brand-warmgray">{t('orders.pinHint')}</p>
        </div>
      )}

      {canReport && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-brand-warmgray">{t('orders.reportIssueHint')}</p>
          <Button size="sm" variant="secondary" icon="Flag" label={t('orders.reportIssue')} to={urls.orderProblem(lang, order.id)} />
        </div>
      )}

      {(order.status === 'escrow_held' || order.status === 'refunded') && (
        <Button size="sm" variant="secondary" icon="Mail" label={t('support.contact')} to={urls.support(lang, order.id)} />
      )}

      {canCancel && (
        <div className="flex flex-col gap-2">
          {order.status === 'escrow_held' && <p className="text-xs text-brand-warmgray">{t('orders.cancelHint')}</p>}
          <Button size="sm" variant="secondary" label={t('orders.cancel')} to={urls.cancelOrder(lang, order.id)} />
        </div>
      )}
    </article>
  );
}

function Notice({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <p data-testid={testId} className="rounded-xl bg-brand-warning-soft p-3 text-xs leading-relaxed text-brand-warning-text">
      {children}
    </p>
  );
}
