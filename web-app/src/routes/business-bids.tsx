import { BidsPage } from '~/features/business/BidsPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/business-bids';

// Business RFPs (PLAN.md W10): the bids, compared after the deadline, and the award. On a computer only and signed in only (routes/computer-only.tsx,
// account-only.tsx, business.tsx), so no loader and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('web.business.titles.bids')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Page() {
  return <BidsPage />;
}
