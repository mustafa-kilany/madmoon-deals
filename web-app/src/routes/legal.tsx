import { data } from 'react-router';
import { legalDocs, type LegalDocId } from '@app/legal';
import { LegalPage } from '~/features/legal/LegalPage';
import { isLang } from '~/i18n';
import { firstSentence, seo, withSite } from '~/lib/seo';
import { urls } from '~/lib/urls';
import type { Route } from './+types/legal';

// Terms and privacy (PLAN.md W3.7): /ar|en/legal/terms and /ar|en/legal/privacy, rendered on the server
// and open to Google. The text is the app's own (@app/legal) and comes with the page, so the loader only
// checks the address.

/** The two documents only. Anything else is a real 404, `constructor` too (an object lookup finds it). */
const isLegalDoc = (doc: string): doc is LegalDocId => doc === 'terms' || doc === 'privacy';

export const loader = ({ params }: Route.LoaderArgs) => {
  if (!isLegalDoc(params.doc)) throw data(null, { status: 404 });
  return withSite({ doc: params.doc });
};

export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  // No data when the loader answered 404: the error page keeps the root's title.
  if (!loaderData) return [];
  const { doc, site } = loaderData;
  const { title, sections } = legalDocs[doc];
  // The head (W3.6): the document's title, its first sentence, both languages linked.
  return seo({ lang, site, at: l => urls.legal(l, doc), title: title[lang], description: sections[0] && firstSentence(sections[0].body[lang]) });
};

// Each page carries its own nonce (W0.6): no shared cache may keep one (PATTERNS.md §4.6).
export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Legal({ loaderData }: Route.ComponentProps) {
  return <LegalPage doc={loaderData.doc} />;
}
