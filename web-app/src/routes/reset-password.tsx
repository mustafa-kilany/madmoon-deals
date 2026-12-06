import { ResetPasswordPage } from '~/features/auth/ResetPasswordPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/reset-password';

// Forgot password (PLAN.md W4.1): /ar|en/account/reset-password. Open to guests, filled in by the browser
// (no loader), kept out of Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('auth.forgotPassword')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function ResetPassword() {
  return <ResetPasswordPage />;
}
