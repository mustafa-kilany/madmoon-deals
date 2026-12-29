// The app's frontend/src/features/catalog/screens/CategoryScreen.tsx: one category's listings in the
// shared listing browser (DESIGN.md §6.3). The header is the app's: back, the category's picture and
// its name (the page's h1); on a computer a plain row at the top of the content (DESIGN.md §3.3).
import { useQuery } from '@tanstack/react-query';
import type { Category, CategoryFilters, CategoryId, ListingPage } from '@app/lib/types';
import { BackButton } from '~/components/BackButton';
import { CategoryImage } from '~/components/CategoryTile';
import { ListingBrowser } from '~/components/ListingBrowser';
import { useLocalized } from '~/hooks/useLang';
import { categoryFiltersQuery, useCategories } from './hooks';

type CategoryPageProps = {
  category: Category;
  /** From the loader: every category, the filter options, and the first page for this address. */
  categories: Category[];
  categoryFilters: Record<CategoryId, CategoryFilters>;
  listings: ListingPage;
};

export function CategoryPage({ category, categories: initialCategories, categoryFilters: initialFilters, listings }: CategoryPageProps) {
  const localized = useLocalized();
  const categories = useCategories(initialCategories).data ?? initialCategories;
  const categoryFilters = useQuery(categoryFiltersQuery(initialFilters)).data;
  return (
    <div className="mx-auto w-full max-w-7xl px-5 lg:px-8">
      <header className="-mx-5 flex min-h-14 items-center gap-3 bg-brand-surface px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-4 lg:pt-6">
        <BackButton />
        <span className="size-9 shrink-0 overflow-hidden rounded-lg border border-brand-border bg-brand-surface">
          <CategoryImage category={category} />
        </span>
        <h1 className="flex-1 truncate font-heading-black text-xl text-brand-espresso">{localized(category.name)}</h1>
      </header>
      <ListingBrowser initial={listings} category={category.id} categories={categories} categoryFilters={categoryFilters} />
    </div>
  );
}
