// The app's frontend/src/features/catalog/screens/RefurbishedScreen.tsx, with the parts of its
// ListingBrowser the store uses (components/ListingBrowser.tsx: scope "refurbished", refurbishedOnly,
// quickTypes, quickBrands): the header with the store's title and tagline, the type chips, the three
// promises, "Shop by brand", the number of results and the grid.
//
// The choices (types, brands) are plain address parameters the page reads itself (refurbished.ts), so a
// chosen page can be shared, reloaded and gone Back from: a chip or a brand pushes a new address. The
// server sends the first page for the address (routes/refurbished.tsx); a new choice is then asked of
// the API from the browser, the old results staying, dimmed, until the new ones arrive (the app's
// keepPreviousData). No format tabs: refurbished stock is always a fixed price. The full listing
// browser (Filters, Sort, the computer's filters panel) is W3.3's; a later task may put it here.
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { IconName } from '~/components/icons/Icon';
import { Icon } from '~/components/icons/Icon';
import { ProductGrid } from '~/components/ProductGrid';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { Spinner } from '~/components/ui/Spinner';
import { Heading, Text } from '~/components/ui/Text';
import { useListings } from '~/features/catalog/hooks';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { RefurbishedHeader } from './components/RefurbishedHeader';
import { readStoreChoices, sameChoices, storeFacets, storeQuery, storeSearch, type StoreChoices, type StoreData } from './refurbished';

export function RefurbishedPage({ initial }: { initial: StoreData }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const choices = readStoreChoices(params);
  const listings = useListings(storeQuery(choices), { initial: sameChoices(choices, initial.choices) ? initial.listings : undefined });
  const { items, total, isPending, isError, isPlaceholderData } = listings;
  // The types and brands come before any choice (the API's facets), so they don't change as you choose.
  const { types, brands } = storeFacets(listings.facets ?? initial.listings.facets);
  const maxWarrantyMonths = (listings.facets ?? initial.listings.facets)?.maxWarrantyMonths ?? 0;
  const typeName = (id: string) => (initial.typeNames[id] ? localized(initial.typeNames[id]) : id);

  const choose = (next: StoreChoices) => void navigate(`${urls.refurbished(lang)}${storeSearch(next)}`, { preventScrollReset: true });
  const toggle = (key: keyof StoreChoices, value: string) =>
    choose({ ...choices, [key]: choices[key].includes(value) ? choices[key].filter(x => x !== value) : [...choices[key], value] });
  const chosen = choices.types.length + choices.brands.length > 0;

  const promises: [IconName, string][] = [
    ['Shield', maxWarrantyMonths ? t('refurbished.upToWarranty', { months: maxWarrantyMonths }) : t('card.brandInspected')],
    ['BadgeCheck', t('refurbished.brandCertified')],
    ['Check', t('refurbished.inspected')],
  ];

  return (
    <>
      <RefurbishedHeader>
        {types.length > 0 && (
          <div role="group" aria-label={t('filters.type')} className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
            <Chip label={t('browse.allTypes')} selected={!choices.types.length} onClick={() => choose({ ...choices, types: [] })} />
            {types.map(id => (
              <Chip key={id} label={typeName(id)} selected={choices.types.includes(id)} onClick={() => toggle('types', id)} />
            ))}
          </div>
        )}
      </RefurbishedHeader>

      <div className="mx-auto flex w-full max-w-7xl flex-col px-5 pb-8 pt-5 lg:px-8">
        <ul className="mb-5 flex gap-2 lg:max-w-3xl">
          {promises.map(([icon, label]) => (
            <li key={icon} className="flex flex-1 flex-col items-center gap-2 rounded-2xl border border-brand-border bg-brand-surface p-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-success-soft text-brand-primary-text">
                <Icon name={icon} size={16} />
              </span>
              <Text as="span" className="text-center font-sans-bold text-xs leading-tight">
                {label}
              </Text>
            </li>
          ))}
        </ul>

        {brands.length > 0 && (
          <section aria-labelledby="shop-by-brand" className="mb-5">
            <Heading level={2} id="shop-by-brand" className="mb-3 text-sm">
              {t('browse.shopByBrand')}
            </Heading>
            <div
              role="group"
              aria-label={t('filters.brand')}
              className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0"
            >
              {brands.map(brand => {
                const active = choices.brands.includes(brand);
                return (
                  <button
                    key={brand}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle('brands', brand)}
                    className={`flex h-14 min-w-24 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-4 shadow-sm hover:border-brand-primary ${
                      active ? 'border-brand-primary bg-brand-success-soft text-brand-primary-text' : 'border-brand-border bg-brand-surface'
                    }`}
                  >
                    {active && <Icon name="Check" size={16} />}
                    <Text as="span" className="font-heading-black text-sm">
                      {brand}
                    </Text>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <Text aria-live="polite" className="mb-1 font-sans-bold text-xs text-brand-warmgray">
          {t(total !== 1 ? 'browse.resultsMany' : 'browse.resultsOne', { count: total })}
        </Text>

        <div aria-busy={isPlaceholderData} className={`transition-opacity ${isPlaceholderData ? 'opacity-50' : ''}`}>
          <ProductGrid
            items={items}
            hasMore={listings.hasNextPage}
            loadingMore={listings.isFetchingNextPage}
            onLoadMore={() => void listings.fetchNextPage()}
            empty={
              isPending ? (
                <div className="flex justify-center py-12">
                  <Spinner label={t('web.loading')} />
                </div>
              ) : isError ? (
                <StatusView status="error" onRetry={() => void listings.refetch()} />
              ) : (
                <div className="flex flex-col items-center gap-3 px-3 py-12">
                  <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-success-soft text-brand-primary-text">
                    <Icon name="Search" size={28} />
                  </span>
                  <Heading level={2} className="text-center text-lg">
                    {t('browse.noMatchingItems')}
                  </Heading>
                  <Text className="text-center text-sm text-brand-warmgray">{t('browse.tryAnother')}</Text>
                  {chosen && <Button className="mt-2" label={t('browse.clearFilters')} onClick={() => choose({ types: [], brands: [] })} />}
                </div>
              )
            }
          />
        </div>
      </div>
    </>
  );
}
