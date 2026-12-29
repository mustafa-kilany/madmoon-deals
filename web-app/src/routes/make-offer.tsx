import { MakeOfferPage } from '~/features/offers/MakeOfferPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/make-offer';

// Make an offer (PLAN.md W5.2): /ar|en/listing/<id>/offer. Signed in only (routes/account-only.tsx sends a
// guest to sign-in and back), so no loader (W-D16) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.makeOffer')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function MakeOffer() {
  return <MakeOfferPage />;
}
