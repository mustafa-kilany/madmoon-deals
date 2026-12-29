// The app's frontend/src/features/catalog/screens/SearchScreen.tsx (DESIGN.md §6.2). The search is the
// address's `q`, and only that (the frame contract): on a phone the page's header has its own field, as
// the app, which puts what's typed into the address after the app's pause; from 1024 px the top bar's
// field does it and the page's field is hidden. While the search is empty: recent searches (this
// browser) and the category shortcuts; then the results, in the shared listing browser.
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { Category, CategoryFilters, CategoryId, ListingPage } from '@app/lib/types';
import { BackButton } from '~/components/BackButton';
import { CategoryImage } from '~/components/CategoryTile';
import { Icon } from '~/components/icons/Icon';
import { ListingBrowser, SearchField } from '~/components/ListingBrowser';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { browseSearch, parseBrowse } from '~/lib/browseParams';
import { urls } from '~/lib/urls';
import { useHistoryStore } from '~/stores/history';
import { categoryFiltersQuery, useCategories } from './hooks';

type SearchPageProps = {
  /** From the loader: every category, the filter options, and the first page of results (when searching). */
  categories: Category[];
  categoryFilters: Record<CategoryId, CategoryFilters>;
  listings?: ListingPage;
};

export function SearchPage({ categories: initialCategories, categoryFilters: initialFilters, listings }: SearchPageProps) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const state = parseBrowse(params);
  const query = state.query;
  const categories = useCategories(initialCategories).data ?? initialCategories;
  const categoryFilters = useQuery(categoryFiltersQuery(initialFilters)).data;
  const addRecentSearch = useHistoryStore(s => s.addRecentSearch);

  /** A new search keeps the filters already chosen, as the app's search browser does. */
  const search = (q: string, { replace }: { replace: boolean }) =>
    setParams(new URLSearchParams(browseSearch({ ...state, query: q })), { replace, preventScrollReset: true });

  return (
    <div className="mx-auto w-full max-w-7xl px-5 lg:px-8">
      <header className="-mx-5 flex min-h-14 items-center gap-3 bg-brand-surface px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] lg:hidden">
        <BackButton />
        <SearchField
          className="flex-1"
          label={t('search.label')}
          placeholder={t('home.searchPlaceholder')}
          value={query}
          onChange={q => search(q, { replace: true })}
          onSubmit={addRecentSearch}
          autoFocus
        />
      </header>
      <h1 className="sr-only lg:not-sr-only lg:block lg:pb-4 lg:pt-6 lg:font-heading-black lg:text-xl lg:text-brand-espresso">
        {query ? t('web.browse.resultsFor', { q: query }) : t('search.label')}
      </h1>

      {query ? (
        <ListingBrowser initial={listings} categories={categories} categoryFilters={categoryFilters} showCategories />
      ) : (
        <SearchStart categories={categories} onSearch={q => search(q, { replace: false })} />
      )}
    </div>
  );
}

/** Before anything is typed: recent searches and the categories. */
function SearchStart({ categories, onSearch }: { categories: Category[]; onSearch: (q: string) => void }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const recentSearches = useHistoryStore(s => s.recentSearches);
  return (
    <div className="flex flex-col gap-6 py-5 lg:pt-0">
      {recentSearches.length > 0 && (
        <section>
          <h2 className="mb-3 font-heading-black text-sm text-brand-espresso">{t('search.recent')}</h2>
          <ul className="flex flex-wrap gap-2">
            {recentSearches.map(s => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => onSearch(s)}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-brand-border bg-brand-surface px-3 py-2 hover:border-brand-primary"
                >
                  <Icon name="Clock" size={14} className="text-brand-warmgray" />
                  <span dir="auto" className="font-sans-bold text-sm text-brand-espresso">
                    {s}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-heading-black text-sm text-brand-espresso">{t('search.browseByCategory')}</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {categories.map(category => (
            <li key={category.id} className="flex">
              <Link
                to={urls.category(lang, category.id)}
                prefetch="intent"
                className="flex w-full items-center gap-3 rounded-2xl bg-brand-surface p-3 shadow-sm transition-shadow hover:shadow-md active:scale-[0.98]"
              >
                <span className="size-11 shrink-0 overflow-hidden rounded-lg border border-brand-border bg-brand-surface">
                  <CategoryImage category={category} />
                </span>
                <span className="font-sans-bold text-sm text-brand-espresso">{localized(category.name)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
