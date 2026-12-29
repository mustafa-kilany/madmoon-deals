import { AuthPage } from '~/features/auth/AuthPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/sign-in';

// Sign in, the choice (PLAN.md W4.1): /ar|en/account/sign-in?next=…. Open to guests; the browser does
// the work (the website's server never holds a session, W-D16), so there is no loader. Kept out of Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.auth')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function SignIn() {
  return <AuthPage />;
}
