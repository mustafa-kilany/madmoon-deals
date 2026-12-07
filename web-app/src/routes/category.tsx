// A category's listings: /ar/c/<category>?<choices> (PLAN.md W3.3, DESIGN.md §6.3). Public and rendered
// on the server for the address's choices (lib/browseParams.ts), so a filtered page can be shared and
// Google can read it; indexed. An unknown category is a real 404.
import { data } from 'react-router';
import { loadPublic } from '~/api/loadPublic';
import { getCategories, getCategoryFilters, searchListings } from '~/features/catalog/api';
import { CategoryPage } from '~/features/catalog/CategoryPage';
import { i18nFor, isLang } from '~/i18n';
import { browseQuery, parseBrowse } from '~/lib/browseParams';
import { seo, withSite } from '~/lib/seo';
import { urls } from '~/lib/urls';
import type { CategoryId } from '@app/lib/types';
import type { Route } from './+types/category';

export const loader = ({ params, request }: Route.LoaderArgs) =>
  withSite(
    loadPublic(async () => {
      const id = params.category as CategoryId;
      const state = parseBrowse(new URL(request.url).searchParams);
      const [categories, categoryFilters, listings] = await Promise.all([
        getCategories(),
        getCategoryFilters(),
        searchListings(browseQuery(state, { category: id })),
      ]);
      const category = categories.find(c => c.id === id);
      if (!category) throw data(null, { status: 404 });
      return { category, categories, categoryFilters, listings };
    }),
  );

export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  const { t } = i18nFor(lang);
  if (!loaderData) return [{ title: t('common.appName') }];
  const { category, site } = loaderData;
  const name = category.name[lang];
  // The head (W3.6): the category's address without the choices is the one Google keeps.
  return seo({ lang, site, at: l => urls.category(l, category.id), title: name, description: t('web.browse.categoryDescription', { category: name }) });
};

export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Category({ loaderData }: Route.ComponentProps) {
  return <CategoryPage {...loaderData} />;
}
