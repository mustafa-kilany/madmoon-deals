// My orders (PLAN.md W5.5, DESIGN.md §6.14): /ar/orders lists them, newest first; /ar/orders/<id> shows one,
// where the bank's card check and the notifications come back to. After the bank, `?payment=<outcome>`
// shows a banner once and leaves the address. Both refresh every 15 s (the app's), so the courier's steps
// show by themselves. A centred column on a computer.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { EmptyState } from '~/components/EmptyState';
import { PageHeader } from '~/components/PageHeader';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { ApiError } from '~/api/client';
import { useMyOrders, useOrder } from './hooks';
import { OrderCard } from './OrderCard';

const OUTCOMES = ['paid', 'already_paid', 'sold', 'failed', 'pending', 'unknown'] as const;
type Outcome = (typeof OUTCOMES)[number];
const isOutcome = (value: string | null): value is Outcome => OUTCOMES.includes(value as Outcome);

/** The bank's answer from the address, shown once: the address drops it straight away. */
function usePaymentOutcome(): Outcome | undefined {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [outcome] = useState(() => {
    const value = params.get('payment');
    return isOutcome(value) ? value : value ? 'unknown' : undefined;
  });
  useEffect(() => {
    if (params.has('payment')) {
      const rest = new URLSearchParams(params);
      rest.delete('payment');
      const search = rest.toString();
      void navigate({ search: search ? `?${search}` : '' }, { replace: true, preventScrollReset: true });
    }
  }, [params, navigate]);
  return outcome;
}

function PaymentBanner({ outcome }: { outcome: Outcome }) {
  const { t } = useTranslation();
  const good = outcome === 'paid';
  return (
    <p
      role="status"
      data-testid="payment-banner"
      data-outcome={outcome}
      className={`rounded-xl p-3 font-sans-bold text-sm ${good ? 'bg-brand-success-soft text-brand-primary-text' : 'bg-brand-warning-soft text-brand-warning-text'}`}
    >
      {t(`web.orders.payment.${outcome}`)}
    </p>
  );
}

const Column = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-1 flex-col gap-4 px-5 py-5 lg:px-8">{children}</div>
);

export function OrdersPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const outcome = usePaymentOutcome();
  const { data: orders, isPending, isError, refetch } = useMyOrders();
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('screens.orderTracking')} border />
      <Column>
        {outcome && <PaymentBanner outcome={outcome} />}
        {isError ? (
          <StatusView status="error" onRetry={() => void refetch()} />
        ) : isPending ? (
          <StatusView status="loading" />
        ) : orders.length === 0 ? (
          <EmptyState icon="Box" title={t('orders.empty')} action={{ label: t('web.goHome'), to: urls.home(lang) }} />
        ) : (
          <ul className="flex flex-col gap-4" data-testid="orders">
            {orders.map(order => (
              <li key={order.id}>
                <OrderCard order={order} linkToOrder />
              </li>
            ))}
          </ul>
        )}
      </Column>
    </div>
  );
}

export function OrderPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { orderId = '' } = useParams();
  const outcome = usePaymentOutcome();
  const { data: order, isPending, isError, error, refetch } = useOrder(orderId);
  const notFound = isError && error instanceof ApiError && (error.code === 'NOT_FOUND' || error.code === 'FORBIDDEN');
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('screens.orderTracking')} border />
      <Column>
        {outcome && <PaymentBanner outcome={outcome} />}
        {notFound ? (
          <EmptyState icon="Box" title={t('web.notFound')} action={{ label: t('web.orders.all'), to: urls.orders(lang) }} />
        ) : isError ? (
          <StatusView status="error" onRetry={() => void refetch()} />
        ) : isPending ? (
          <StatusView status="loading" />
        ) : (
          <>
            <OrderCard order={order} />
            <Button variant="secondary" label={t('web.orders.all')} to={urls.orders(lang)} />
          </>
        )}
      </Column>
    </div>
  );
}
