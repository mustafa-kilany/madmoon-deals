import { loadPublic } from '~/api/loadPublic';
import { HomePage } from '~/features/catalog/HomePage';
import { loadHome } from '~/features/catalog/home';
import { i18nFor, isLang } from '~/i18n';
import { seo, withSite } from '~/lib/seo';
import { urls } from '~/lib/urls';
import type { Route } from './+types/home';

// Home (PLAN.md W3.2, DESIGN.md §6.1). The loader reads the categories, the refurbished store at a
// glance and the soonest-ending live auctions on the website's server, so the page arrives whole
// (Google, WhatsApp, JavaScript off) and seeds the browser's cache (PATTERNS.md §4.3). Indexed.
export const loader = () => withSite(loadPublic(loadHome));

// The head Google and WhatsApp read (W3.6): the site's name and description, both languages linked.
export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  if (!loaderData) return [{ title: i18nFor(lang).t('common.appName') }];
  return seo({ lang, site: loaderData.site, at: urls.home });
};

// Prices and bids change, and each page carries its own nonce: no shared cache keeps it (PATTERNS.md §4.6).
export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Home({ loaderData }: Route.ComponentProps) {
  return <HomePage initial={loaderData} />;
}
