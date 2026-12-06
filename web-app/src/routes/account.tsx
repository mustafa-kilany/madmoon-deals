import { i18nFor, isLang } from '~/i18n';
import { AccountPage } from '~/features/account/AccountPage';
import type { Route } from './+types/account';

// The account page (PLAN.md W4.4): /ar|en/account, signed in only (routes/account-only.tsx). No loader: the
// website's server never holds anyone's session (W-D16), so the browser fills the page in. Not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.profile')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Account() {
  return <AccountPage />;
}
