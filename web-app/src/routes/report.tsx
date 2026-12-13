import { ReportPage } from '~/features/safety/ReportPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/report';

// Report a listing or a person (PLAN.md W7.6): /ar|en/report?listing=<id> or ?user=<id>. Signed in only,
// so no loader (routes/account-only.tsx sends a guest to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('chats.report')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Report() {
  return <ReportPage />;
}
