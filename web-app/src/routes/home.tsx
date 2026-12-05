import { loadPublic } from '~/api/loadPublic';
import { HomePage } from '~/features/catalog/HomePage';
import { loadHome } from '~/features/catalog/home';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/home';

// Home (PLAN.md W3.2, DESIGN.md §6.1). The loader reads the categories, the refurbished store at a
// glance and the soonest-ending live auctions on the website's server, so the page arrives whole
// (Google, WhatsApp, JavaScript off) and seeds the browser's cache (PATTERNS.md §4.3). Indexed.
export const loader = () => loadPublic(loadHome);

export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: t('common.appName') }, { name: 'description', content: t('web.home.description') }];
};

// Prices and bids change, and each page carries its own nonce: no shared cache keeps it (PATTERNS.md §4.6).
export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Home({ loaderData }: Route.ComponentProps) {
  return <HomePage initial={loaderData} />;
}
