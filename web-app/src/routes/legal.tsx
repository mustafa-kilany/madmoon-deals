import { data } from 'react-router';
import { legalDocs, type LegalDocId } from '@app/legal';
import { LegalPage } from '~/features/legal/LegalPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/legal';

// Terms and privacy (PLAN.md W3.7): /ar|en/legal/terms and /ar|en/legal/privacy, rendered on the server
// and open to Google. The text is the app's own (@app/legal) and comes with the page, so the loader only
// checks the address.

/** The two documents only. Anything else is a real 404, `constructor` too (an object lookup finds it). */
const isLegalDoc = (doc: string): doc is LegalDocId => doc === 'terms' || doc === 'privacy';

export const loader = ({ params }: Route.LoaderArgs) => {
  if (!isLegalDoc(params.doc)) throw data(null, { status: 404 });
  return { doc: params.doc };
};

export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  const { t } = i18nFor(lang);
  // No data when the loader answered 404: the error page keeps the root's title.
  if (!loaderData) return [];
  return [{ title: `${legalDocs[loaderData.doc].title[lang]} | ${t('common.appName')}` }];
};

// Each page carries its own nonce (W0.6): no shared cache may keep one (PATTERNS.md §4.6).
export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Legal({ loaderData }: Route.ComponentProps) {
  return <LegalPage doc={loaderData.doc} />;
}
