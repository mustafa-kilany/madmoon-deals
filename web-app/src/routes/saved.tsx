import { SavedPage } from '~/features/favorites/SavedPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/saved';

// Saved items (PLAN.md W5.1): /ar|en/saved. Signed in only, so no loader (routes/account-only.tsx sends a
// guest to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.saved')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Saved() {
  return <SavedPage />;
}
