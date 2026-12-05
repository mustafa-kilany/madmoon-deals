import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { loadPublic } from '~/api/loadPublic';
import { RefurbishedPage } from '~/features/catalog/RefurbishedPage';
import { loadStore, readStoreChoices } from '~/features/catalog/refurbished';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/refurbished';

// The Certified Refurbished store (PLAN.md W3.2, DESIGN.md §6.4): /ar/refurbished?types=…&brands=….
// The loader reads the page for the address's choices on the website's server, so a chosen store
// arrives whole too. Indexed.
export const loader = ({ request }: Route.LoaderArgs) => loadPublic(() => loadStore(readStoreChoices(new URL(request.url).searchParams)));

// A new choice in the browser is asked of the API by the page itself (useListings, the old results
// staying until the new ones come), not of the website's server again; the language does go back to it.
export const shouldRevalidate = ({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) =>
  currentUrl.pathname === nextUrl.pathname ? false : defaultShouldRevalidate;

export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [
    { title: `${t('screens.refurbished')} | ${t('common.appName')}` },
    { name: 'description', content: t('refurbished.tagline') },
  ];
};

export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Refurbished({ loaderData }: Route.ComponentProps) {
  return <RefurbishedPage initial={loaderData} />;
}
