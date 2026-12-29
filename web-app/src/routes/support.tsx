import { SupportPage } from '~/features/support/SupportPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/support';

// Help & support (PLAN.md W7.2): /ar|en/support, and ?order=<number> from an order. Signed in only, so no
// loader (routes/account-only.tsx sends a guest to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('support.title')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Support() {
  return <SupportPage />;
}
