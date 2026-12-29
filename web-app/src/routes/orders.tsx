import { OrdersPage } from '~/features/orders/OrdersPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/orders';

// My orders: /ar|en/orders (PLAN.md W5.5). Signed in only, so no loader (routes/account-only.tsx sends a guest to sign-in) and
// not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.orderTracking')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Page() {
  return <OrdersPage />;
}
