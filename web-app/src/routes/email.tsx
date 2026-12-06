import { EmailAuthPage } from '~/features/auth/EmailAuthPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/email';

// Email sign-up or log-in (PLAN.md W4.1): /ar|en/account/email?mode=signup|login&next=…. Open to guests,
// filled in by the browser (no loader), kept out of Google.
export const meta = ({ params, location }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  const signUp = new URLSearchParams(location.search).get('mode') === 'signup';
  return [{ title: `${t(signUp ? 'auth.signUpTitle' : 'auth.logInTitle')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Email() {
  return <EmailAuthPage />;
}
