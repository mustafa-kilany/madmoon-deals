// A category's listings: /ar/c/<category>?<choices> (PLAN.md W3.3, DESIGN.md §6.3). Public and rendered
// on the server for the address's choices (lib/browseParams.ts), so a filtered page can be shared and
// Google can read it; indexed. An unknown category is a real 404.
import { data } from 'react-router';
import { loadPublic } from '~/api/loadPublic';
import { getCategories, getCategoryFilters, searchListings } from '~/features/catalog/api';
import { CategoryPage } from '~/features/catalog/CategoryPage';
import { i18nFor, isLang } from '~/i18n';
import { browseQuery, parseBrowse } from '~/lib/browseParams';
import type { CategoryId } from '@app/lib/types';
import type { Route } from './+types/category';

export const loader = ({ params, request }: Route.LoaderArgs) =>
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
  });

export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  const name = loaderData?.category.name[isLang(params.lang) ? params.lang : 'ar'];
  if (!name) return [{ title: t('common.appName') }];
  return [
    { title: `${name} | ${t('common.appName')}` },
    { name: 'description', content: t('web.browse.categoryDescription', { category: name }) },
  ];
};

export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Category({ loaderData }: Route.ComponentProps) {
  return <CategoryPage {...loaderData} />;
}
