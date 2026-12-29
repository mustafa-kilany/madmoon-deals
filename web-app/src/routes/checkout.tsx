import { CheckoutPage } from '~/features/checkout/CheckoutPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/checkout';

// Secure checkout (PLAN.md W5.4): /ar|en/checkout/<listing id>, and ?offer=<id> for an accepted offer. Signed
// in only, so no loader (routes/account-only.tsx sends a guest to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('checkout.title')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Checkout() {
  return <CheckoutPage />;
}
