import { SellPage } from '~/features/sell/SellPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/sell';

// The sell form (PLAN.md W6.1): /ar/sell and /en/sell, signed in only (routes/account-only.tsx sends a
// guest to sign-in first). No loader: the website's server never holds anyone's session (W-D16), so the
// browser fills the page in. Not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.addListing')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Sell() {
  return <SellPage />;
}
