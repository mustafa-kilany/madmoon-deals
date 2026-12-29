// The app's frontend/src/components/ListingBrowser.tsx: the listing browser of Search, a category, the
// Auctions page and the Certified Refurbished store. One bar with the All / Buy now / Auctions tabs
// (with their counts) and the Refurbished switch; type and category chips; Filters (with the number
// chosen) and Sort; a removable chip for each choice; "Shop by brand"; the grid, and "Show more".
//
// On the web (PATTERNS.md §3, DESIGN.md §6.3) every choice is in the address, not in a store: a
// filtered page can be shared and reloaded, and Back undoes a choice. A chip, a tab or a sort pushes a
// history entry; typing (a search, a price) replaces it. The page's loader read the first page for the
// same address on the website's server and passes it as `initial`. On a phone, Filters opens the
// bottom sheet; from 1024 px the same filters sit in a panel at the start and apply at once.
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigation, useSearchParams } from 'react-router';
import { emptyFilters, filterCount } from '@app/lib/browsing';
import { placeLabel } from '@app/lib/places';
import type { ActiveFilters, BrowseSort, BrowseState, Category, CategoryFilters, CategoryId, ListingFormat, ListingPage } from '@app/lib/types';
import { useListings } from '~/features/catalog/hooks';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useLocalized } from '~/hooks/useLang';
import { browseQuery, browseSearch, parseBrowse, type BrowseOptions } from '~/lib/browseParams';
import { CategoryImage } from './CategoryTile';
import { FilterSheet } from './FilterSheet';
import { FiltersPanel } from './FiltersPanel';
import { Icon } from './icons/Icon';
import { ProductGrid } from './ProductGrid';
import { StatusView } from './StatusView';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';
import { Select, type SelectOption } from './ui/Select';
import { Spinner } from './ui/Spinner';

const unique = <T,>(values: T[]) => [...new Set(values)];

/** The browser's choices, read from the address, and a way to change them there. */
export function useBrowseAddress(options: BrowseOptions = {}) {
  const [params, setParams] = useSearchParams();
  const state = parseBrowse(params, options);
  const change = (patch: Partial<BrowseState>, { replace = false }: { replace?: boolean } = {}) =>
    setParams(new URLSearchParams(browseSearch({ ...state, ...patch }, options)), { replace, preventScrollReset: true });
  return [state, change] as const;
}

type ListingBrowserProps = {
  /** The loader's first page for this address (PATTERNS.md §4.3). */
  initial?: ListingPage;
  /** Only this category's listings (a category page). */
  category?: CategoryId;
  categories: Category[];
  categoryFilters: Record<CategoryId, CategoryFilters> | undefined;
  /** The Auctions page: no format tabs, auction sorts. */
  auctionOnly?: boolean;
  /** Its own search field (the Auctions page); the search goes in the address as `q`. */
  searchable?: boolean;
  /** Category chips, and the category in the filters (Search, Auctions). */
  showCategories?: boolean;
  /** Only brand-certified listings, no Refurbished switch (the store). */
  refurbishedOnly?: boolean;
  /** A row of item-type chips under the tabs. */
  quickTypes?: boolean;
  /** "Shop by brand" above the results. */
  quickBrands?: boolean;
  /** Shown at the top of the results. */
  intro?: ReactNode;
};

export function ListingBrowser({
  initial,
  category: scopeCategory,
  categories,
  categoryFilters,
  auctionOnly = false,
  searchable = false,
  showCategories = false,
  refurbishedOnly = false,
  quickTypes = false,
  quickBrands = false,
  intro,
}: ListingBrowserProps) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const [state, patch] = useBrowseAddress({ auctionOnly });
  const [sheetOpen, setSheetOpen] = useState(false);
  const { pathname } = useLocation();
  const navigation = useNavigation();
  // While the next choices load, the old results stay, dimmed (the app's keepPreviousData).
  const updating = navigation.state === 'loading' && navigation.location?.pathname === pathname;

  const listingQuery = browseQuery(state, { category: scopeCategory, auctionOnly, refurbishedOnly });
  const format = listingQuery.format;
  const refurbished = !!listingQuery.refurbished;
  const listings = useListings(listingQuery, { initial });
  const { items, total, counts, refurbishedCounts, facets } = listings;
  const loadMore = () => {
    if (listings.hasNextPage && !listings.isFetchingNextPage) void listings.fetchNextPage();
  };
  const f = state.filters;
  const count = filterCount(scopeCategory ? { ...f, category: '' } : f);
  const availableCategories = categories.filter(c => facets?.categories.includes(c.id));
  const inScope = Object.values(facets?.byCategory ?? {});
  const facetTypes = unique(inScope.flatMap(c => c.types));
  const facetBrands = unique(inScope.flatMap(c => c.brands));
  const typeName = (id: string) => {
    const type = Object.values(categoryFilters ?? {})
      .flatMap(c => c.types)
      .find(x => x.id === id);
    return type ? localized(type.name) : id;
  };

  const changeFilters = (filters: ActiveFilters) => patch({ filters });
  const clear = () => changeFilters(emptyFilters());
  const toggle = (key: 'types' | 'brands', value: string) =>
    changeFilters({ ...f, [key]: f[key].includes(value) ? f[key].filter(x => x !== value) : [...f[key], value] });
  const setFormat = (selection: ListingFormat) =>
    patch({ format: selection, sort: selection === 'auction' ? 'ending_soon' : 'recommended', filters: { ...f, endingSoon: false } });
  const setCategory = (id: CategoryId | '') => changeFilters({ ...f, category: id, types: [], brands: [] });

  // A removable chip for every choice.
  const chips: { key: string; label: string; remove: () => void }[] = [];
  const chosenCategory = !scopeCategory && categories.find(c => c.id === f.category);
  if (chosenCategory) chips.push({ key: 'category', label: localized(chosenCategory.name), remove: () => setCategory('') });
  const without = (key: 'types' | 'brands' | 'conditions' | 'locations', value: string) =>
    changeFilters({ ...f, [key]: (f[key] as string[]).filter(x => x !== value) });
  for (const id of f.types) chips.push({ key: `type:${id}`, label: typeName(id), remove: () => without('types', id) });
  for (const brand of f.brands) chips.push({ key: `brand:${brand}`, label: brand, remove: () => without('brands', brand) });
  for (const condition of f.conditions)
    chips.push({ key: `condition:${condition}`, label: t(`condition.${condition}`), remove: () => without('conditions', condition) });
  for (const id of f.locations) {
    const place = facets?.cities.find(p => p.id === id);
    chips.push({ key: `location:${id}`, label: place ? placeLabel(place, localized) : id, remove: () => without('locations', id) });
  }
  if (f.min || f.max)
    chips.push({
      key: 'price',
      label: t('browse.priceChip', { min: f.min || '0', max: f.max || t('browse.any') }),
      remove: () => changeFilters({ ...f, min: '', max: '' }),
    });
  if (f.verifiedOnly) chips.push({ key: 'verified', label: t('browse.verifiedOnly'), remove: () => changeFilters({ ...f, verifiedOnly: false }) });
  if (f.endingSoon) chips.push({ key: 'ending', label: t('browse.within24h'), remove: () => changeFilters({ ...f, endingSoon: false }) });

  const sorts: SelectOption<BrowseSort>[] = [
    { value: 'recommended', label: t('browse.sortRecommended') },
    ...(format !== 'fixed' ? [{ value: 'ending_soon' as const, label: t('browse.sortEndingSoon') }] : []),
    { value: 'price_asc', label: t('browse.sortPriceAsc') },
    { value: 'price_desc', label: t('browse.sortPriceDesc') },
    ...(format === 'auction' ? [{ value: 'most_bids' as const, label: t('browse.sortMostBids') }] : []),
    { value: 'most_viewed', label: t('browse.sortMostViewed') },
  ];
  // The closed select reads "Sort: Recommended", as the app's.
  const sortOptions = sorts.map(s => (s.value === state.sort ? { ...s, label: t('browse.sortPrefix', { label: s.label }) } : s));

  const formats: [ListingFormat, string][] = [
    ['all', t('browse.all')],
    ['fixed', t('browse.buyNow')],
    ['auction', t('browse.auctions')],
  ];
  // Refurbished stock is always fixed price: the store has no format tabs, the Auctions page no switch.
  const showFormats = !auctionOnly && !refurbishedOnly;
  const showSwitch = !auctionOnly && !refurbishedOnly;
  const refurbishedMatches = refurbishedCounts?.refurbished ?? 0;
  const switchOff = !refurbished && !refurbishedMatches;
  const row = 'flex gap-2 overflow-x-auto [scrollbar-width:none] -mx-5 px-5 lg:mx-0 lg:px-0 lg:[scrollbar-width:thin]';

  const sheetFields = {
    facets,
    categories: showCategories ? availableCategories : undefined,
    categoryFilters,
    format,
  };

  const header = (
    <div className="-mx-5 flex flex-col gap-3 border-b border-brand-border bg-brand-surface px-5 pb-4 lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0">
      {searchable && <AuctionSearch value={state.query} onChange={query => patch({ query }, { replace: true })} />}

      {(showFormats || showSwitch) && (
        <div className="overflow-hidden rounded-2xl border border-brand-border bg-brand-lightgray">
          <div className="flex grow gap-1 overflow-x-auto p-1 [scrollbar-width:none]">
            {showFormats && (
              <div role="group" aria-label={t('browse.listingFormat')} className="flex grow gap-1">
                {formats.map(([id, label]) => {
                  const active = format === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFormat(id)}
                      aria-pressed={active}
                      className={`flex min-h-11 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2.5 font-sans-bold text-xs ${
                        active ? 'bg-brand-surface text-brand-espresso shadow-sm' : 'text-brand-warmgray hover:bg-brand-surface/60'
                      }`}
                    >
                      <span>{label}</span>
                      <span dir="ltr" className={active ? 'text-brand-primary-text' : 'text-brand-warmgray'}>
                        {counts?.[id] ?? ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {showFormats && showSwitch && <span aria-hidden className="my-2 w-px shrink-0 bg-brand-border" />}
            {showSwitch && (
              // A switch: press again to go back to everything.
              <button
                type="button"
                role="switch"
                aria-checked={refurbished}
                aria-label={`${t('browse.refurbished')} (${refurbishedMatches})`}
                disabled={switchOff}
                onClick={() => patch({ refurbished: !refurbished })}
                className={`flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3 py-2.5 font-sans-bold text-xs ${
                  refurbished ? 'bg-brand-espresso text-brand-on-primary shadow-sm' : 'text-brand-warmgray hover:bg-brand-surface/60'
                } ${switchOff ? 'cursor-not-allowed opacity-40' : ''}`}
              >
                {t('browse.refurbished')}
              </button>
            )}
          </div>
        </div>
      )}

      {quickTypes && facetTypes.length > 0 && (
        <div role="group" aria-label={t('filters.type')} className={row}>
          <Chip label={t('browse.allTypes')} selected={!f.types.length} onClick={() => changeFilters({ ...f, types: [] })} />
          {facetTypes.map(id => (
            <Chip key={id} label={typeName(id)} selected={f.types.includes(id)} onClick={() => toggle('types', id)} />
          ))}
        </div>
      )}

      {showCategories && (
        <div role="group" aria-label={t('browse.category')} className={`${row} py-1`}>
          <Chip label={t('browse.allCategories')} selected={!f.category} onClick={() => setCategory('')} />
          {availableCategories.map(c => (
            <Chip
              key={c.id}
              label={localized(c.name)}
              selected={f.category === c.id}
              onClick={() => setCategory(f.category === c.id ? '' : c.id)}
              leading={
                <span className="size-8 shrink-0 overflow-hidden rounded-lg bg-brand-surface">
                  <CategoryImage category={c} />
                </span>
              }
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-3">
        {/* The sheet's button, on a phone; a computer has the panel. */}
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 font-sans-bold text-xs text-brand-espresso hover:border-brand-primary lg:hidden ${
            count ? 'border-brand-primary bg-brand-success-soft' : 'border-brand-border bg-brand-surface'
          }`}
        >
          <Icon name="Filter" size={16} />
          <span>{t('browse.filters')}</span>
          {count > 0 && (
            <span dir="ltr" className="flex size-5 items-center justify-center rounded-full bg-brand-primary-text text-brand-on-primary">
              {count}
            </span>
          )}
        </button>
        <ResultsCount className="hidden flex-1 lg:block" total={total} auctions={format === 'auction'} />
        <Select className="flex-1 lg:w-64 lg:flex-none" label={t('browse.sortListings')} value={state.sort} options={sortOptions} onChange={sort => patch({ sort })} />
      </div>

      {chips.length > 0 && (
        <div className={`${row} items-center py-1`}>
          <button type="button" onClick={clear} className="min-h-11 shrink-0 px-1 font-sans-bold text-xs text-brand-warmgray underline hover:text-brand-espresso">
            {t('browse.clearAll')}
          </button>
          {chips.map(chip => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.remove}
              aria-label={t('browse.remove', { label: chip.label })}
              className="flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-success-soft px-3 py-1.5 font-sans-bold text-xs text-brand-espresso hover:bg-brand-success-soft/70"
            >
              <span>{chip.label}</span>
              <Icon name="X" size={12} />
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const auctionsView = format === 'auction';
  const empty = listings.isPending ? (
    <div className="flex justify-center py-12">
      <Spinner />
    </div>
  ) : listings.isError ? (
    <StatusView status="error" onRetry={() => void listings.refetch()} />
  ) : (
    <div className="flex flex-col items-center gap-3 px-3 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-success-soft text-brand-primary-text">
        <Icon name={auctionsView ? 'Gavel' : 'Search'} size={28} />
      </span>
      <h2 className="font-heading-black text-lg text-brand-espresso">{auctionsView ? t('browse.noMatchingAuctions') : t('browse.noMatchingItems')}</h2>
      <p className="text-sm text-brand-warmgray">{t('browse.tryAnother')}</p>
      {/* refurbished in the address: the store's own scope isn't a filter to clear. */}
      {(count > 0 || state.refurbished) && (
        <Button className="mt-2" label={t('browse.clearFilters')} onClick={() => patch({ filters: emptyFilters(), refurbished: false })} />
      )}
    </div>
  );

  return (
    <div className="lg:flex lg:items-start lg:gap-8">
      <aside aria-label={t('filters.title')} className="hidden w-72 shrink-0 lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
        <FiltersPanel {...sheetFields} value={scopeCategory ? { ...f, category: '' } : f} onChange={changeFilters} />
      </aside>

      <div className="min-w-0 flex-1">
        {header}
        <div aria-busy={updating || undefined} className={`flex flex-col pt-4 transition-opacity ${updating ? 'opacity-60' : ''}`}>
          {intro}
          {quickBrands && facetBrands.length > 0 && (
            <section className="mb-5">
              <h2 className="mb-3 font-heading-black text-sm text-brand-espresso">{t('browse.shopByBrand')}</h2>
              <div role="group" aria-label={t('filters.brand')} className={`${row} pb-1`}>
                {facetBrands.map(brand => {
                  const active = f.brands.includes(brand);
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => toggle('brands', brand)}
                      aria-pressed={active}
                      className={`flex h-14 min-w-24 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-4 font-heading-black text-sm text-brand-espresso shadow-sm hover:border-brand-primary ${
                        active ? 'border-brand-primary bg-brand-success-soft' : 'border-brand-border bg-brand-surface'
                      }`}
                    >
                      {active && <Icon name="Check" size={16} className="text-brand-primary-text" />}
                      <span>{brand}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          <div className="mb-3 flex items-center justify-between gap-2 lg:hidden">
            <ResultsCount total={total} auctions={auctionsView} />
            {auctionsView && <p className="text-xs text-brand-warmgray">{t('browse.pricesAreBids')}</p>}
          </div>
          <ProductGrid items={items} empty={empty} onLoadMore={loadMore} hasMore={!!listings.hasNextPage} loadingMore={listings.isFetchingNextPage} />
        </div>
      </div>

      <FilterSheet
        open={sheetOpen}
        {...sheetFields}
        countQuery={listingQuery}
        value={scopeCategory ? { ...f, category: '' } : f}
        onClose={() => setSheetOpen(false)}
        onApply={filters => {
          setSheetOpen(false);
          changeFilters(filters);
        }}
      />
    </div>
  );
}

/** "9 results" / "3 live auctions", read out when it changes. */
function ResultsCount({ total, auctions, className = '' }: { total: number; auctions: boolean; className?: string }) {
  const { t } = useTranslation();
  const many = total !== 1;
  return (
    <p aria-live="polite" className={`font-sans-bold text-xs text-brand-warmgray ${className}`}>
      {auctions
        ? t(many ? 'browse.liveAuctionsMany' : 'browse.liveAuctionsOne', { count: total })
        : t(many ? 'browse.resultsMany' : 'browse.resultsOne', { count: total })}
    </p>
  );
}

/** The Auctions page's own search (the app's searchable browser): typed into the address after the app's pause. */
function AuctionSearch({ value, onChange }: { value: string; onChange: (query: string) => void }) {
  const { t } = useTranslation();
  return (
    <SearchField
      label={t('browse.searchAuctions')}
      placeholder={t('browse.findNextBid')}
      value={value}
      onChange={onChange}
    />
  );
}

type SearchFieldProps = {
  label: string;
  placeholder: string;
  /** The search in the address. */
  value: string;
  /** Called after the app's pause with what was typed. */
  onChange: (query: string) => void;
  onSubmit?: (query: string) => void;
  /** Leaving the field submits it too (the search page keeps it as a recent search). Default true. */
  submitOnBlur?: boolean;
  autoFocus?: boolean;
  className?: string;
};

/**
 * A search field whose text goes into the address after the app's pause (replacing the entry, so Back
 * doesn't step through every letter), and follows the address when it changes from elsewhere.
 */
export function SearchField({ label, placeholder, value, onChange, onSubmit, submitOnBlur = true, autoFocus = false, className = '' }: SearchFieldProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const typed = useDebouncedValue(text);
  // When the address changes to something this field didn't just send (Back, the top bar, a recent
  // search), the field follows it; its own change landing never overwrites newer typing.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (value !== typed.trim() && value !== text.trim()) setText(value);
  }
  const send = useEffectEvent((next: string) => {
    if (next === text && next.trim() !== value) onChange(next.trim());
  });
  useEffect(() => send(typed), [typed]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);
  return (
    <form
      role="search"
      className={`relative flex items-center ${className}`}
      onSubmit={event => {
        event.preventDefault();
        onSubmit?.(text);
      }}
    >
      <Icon name="Search" size={20} className="pointer-events-none absolute start-3 text-brand-warmgray" />
      <input
        type="search"
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={() => submitOnBlur && onSubmit?.(text)}
        aria-label={label}
        placeholder={placeholder}
        enterKeyHint="search"
        autoComplete="off"
        ref={input}
        maxLength={200}
        className="min-h-11 w-full appearance-none rounded-xl border-2 border-brand-border bg-brand-lightgray py-3 pe-10 ps-10 font-sans-bold text-sm text-brand-espresso outline-none placeholder:font-sans-regular placeholder:text-brand-warmgray focus:border-brand-primary [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          onClick={() => setText('')}
          aria-label={t('common.clear')}
          className="absolute end-1 flex size-11 items-center justify-center rounded-full text-brand-warmgray hover:bg-brand-surface"
        >
          <Icon name="X" size={16} />
        </button>
      )}
    </form>
  );
}
