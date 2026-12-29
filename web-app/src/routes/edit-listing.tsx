import { EditListingPage } from '~/features/sell/EditListingPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/edit-listing';

// Edit a listing (PLAN.md W6.3): /ar|en/listing/<id>/edit. Signed in only, so no loader (routes/account-only.tsx
// sends a guest to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('editListing.title')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function EditListing() {
  return <EditListingPage />;
}
