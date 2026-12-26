import { ContractPage } from '~/features/business/ContractPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/business-contract';

// Business RFPs (PLAN.md W10): the contract and its signatures. On a computer only and signed in only (routes/computer-only.tsx,
// account-only.tsx, business.tsx), so no loader and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('web.business.titles.contract')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Page() {
  return <ContractPage />;
}
