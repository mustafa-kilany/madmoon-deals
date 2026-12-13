import { OrderProblemPage } from '~/features/orders/OrderProblemPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/cancel-order';

// Cancel an order: /ar|en/orders/<id>/cancel (PLAN.md W5.5). Signed in only, so no loader (routes/account-only.tsx sends a guest to sign-in) and
// not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('problem.cancelTitle')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Page() {
  return <OrderProblemPage kind="cancel" />;
}
