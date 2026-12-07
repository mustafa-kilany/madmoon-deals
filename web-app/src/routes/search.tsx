// Search: /ar/search?q=…&<choices> (PLAN.md W3.3, DESIGN.md §6.2). Rendered on the server for the
// address's search and choices, but kept out of Google (noindex), as every search page is
// (PATTERNS.md §10).
import { loadPublic } from '~/api/loadPublic';
import { getCategories, getCategoryFilters, searchListings } from '~/features/catalog/api';
import { SearchPage } from '~/features/catalog/SearchPage';
import { i18nFor, isLang } from '~/i18n';
import { browseQuery, parseBrowse } from '~/lib/browseParams';
import { seo, withSite } from '~/lib/seo';
import { urls } from '~/lib/urls';
import type { Route } from './+types/search';

export const loader = ({ request }: Route.LoaderArgs) =>
  withSite(
    loadPublic(async () => {
      const state = parseBrowse(new URL(request.url).searchParams);
      const [categories, categoryFilters, listings] = await Promise.all([
        getCategories(),
        getCategoryFilters(),
        // Results only once something is searched for; before that, the page shows shortcuts.
        state.query ? searchListings(browseQuery(state)) : undefined,
      ]);
      return { categories, categoryFilters, listings };
    }),
  );

export const meta = ({ loaderData, params, location }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  const { t } = i18nFor(lang);
  const q = new URLSearchParams(location.search).get('q')?.trim();
  const title = q ? t('web.browse.resultsFor', { q }) : t('search.label');
  if (!loaderData) return [{ title: `${title} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
  // The head (W3.6), noindex: the search's own address, so a shared search shows what was searched.
  return seo({ lang, site: loaderData.site, at: l => urls.search(l, q || undefined), title, noindex: true });
};

export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Search({ loaderData }: Route.ComponentProps) {
  return <SearchPage {...loaderData} />;
}
