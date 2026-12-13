import { SalesPage } from '~/features/sales/SalesPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/sales';

// My sales (PLAN.md W6.3): /ar|en/sales. Signed in only, so no loader (routes/account-only.tsx sends a guest
// to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('sales.title')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Sales() {
  return <SalesPage />;
}
