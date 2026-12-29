import { i18nFor, isLang } from '~/i18n';
import { IdVerificationPage } from '~/features/account/IdVerificationPage';
import type { Route } from './+types/id-verification';

// ID verification with Sanad (PLAN.md W7.3): /ar|en/account/id, signed in only (routes/account-only.tsx),
// where Sanad sends the person back (?sanad=…, W1.5). Filled in by the browser (W-D16). Not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.idVerification')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function IdVerification() {
  return <IdVerificationPage />;
}
