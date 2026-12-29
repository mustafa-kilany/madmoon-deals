// The app's frontend/src/components/FilterSheet.tsx: the filters, as a bottom sheet on a phone. It edits
// a draft; "Show N results" applies it, closing throws it away. The options are the server's facets
// (what exists in scope), and the count is asked of the server as the draft changes (after the app's
// pause). FilterFields is the sheet's body, also used by the computer's FiltersPanel (DESIGN.md §3.4).
//
// Left out on the web: "Near me". The browser would ask for the location, and the website's security
// headers allow that on checkout only (W0.6; W2.7 found the same for CityPicker).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { emptyFilters, validPriceRange } from '@app/lib/browsing';
import { placeLabel } from '@app/lib/places';
import type { ActiveFilters, Category, CategoryFilters, CategoryId, ListingFacets, ListingFormat, ListingQuery } from '@app/lib/types';
import { useListingTotal } from '~/features/catalog/hooks';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useLocalized } from '~/hooks/useLang';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';
import { Select } from './ui/Select';
import { Sheet } from './ui/Sheet';
import { TextField } from './ui/TextField';

type ListKey = 'conditions' | 'locations' | 'types' | 'brands';

export type FilterFieldsProps = {
  /** Options that exist in scope; undefined while the first page loads. */
  facets: ListingFacets | undefined;
  /** A Category picker on Search and Auctions; left out on a category page. */
  categories?: Category[];
  categoryFilters: Record<CategoryId, CategoryFilters> | undefined;
  format: ListingFormat;
  value: ActiveFilters;
  onChange: (filters: ActiveFilters) => void;
};

/** The filters themselves: price, category, condition, place, type, brand, more options. */
export function FilterFields({ facets, categories, categoryFilters, format, value: draft, onChange }: FilterFieldsProps) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const set = (patch: Partial<ActiveFilters>) => onChange({ ...draft, ...patch });
  // Option ids come from the listings themselves, so they're valid values.
  const toggle = (key: ListKey, option: string) => {
    const list: string[] = draft[key];
    set({ [key]: list.includes(option) ? list.filter(x => x !== option) : [...list, option] });
  };

  // Types and brands follow the chosen category; condition and place don't.
  const byCategory = facets?.byCategory ?? {};
  const scoped = (draft.category ? [draft.category] : (Object.keys(byCategory) as CategoryId[])).filter(id => byCategory[id]);
  const typeOptions = scoped.flatMap(id =>
    byCategory[id]!.types.flatMap(typeId => {
      const name = categoryFilters?.[id]?.types.find(x => x.id === typeId)?.name;
      return name ? [{ id: typeId, label: localized(name) }] : [];
    }),
  );
  const brandOptions = [...new Set(scoped.flatMap(id => byCategory[id]!.brands))].map(b => ({ id: b, label: b }));

  const sections: { key: ListKey; title: string; options: { id: string; label: string }[] }[] = [
    { key: 'conditions', title: t('filters.condition'), options: (facets?.conditions ?? []).map(c => ({ id: c, label: t(`condition.${c}`) })) },
    { key: 'locations', title: t('filters.location'), options: (facets?.cities ?? []).map(place => ({ id: place.id, label: placeLabel(place, localized) })) },
    { key: 'types', title: t('filters.type'), options: typeOptions },
    { key: 'brands', title: t('filters.brand'), options: brandOptions },
  ];

  const valid = validPriceRange(draft);
  const priceTitle = format === 'auction' ? t('filters.priceAuction') : format === 'all' ? t('filters.priceAll') : t('filters.priceFixed');
  const heading = 'mb-3 font-heading-black text-sm text-brand-espresso';

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h3 className={heading}>{priceTitle}</h3>
        <div className="flex items-end gap-3">
          <TextField
            className="min-w-0 flex-1"
            label={t('filters.minimum')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={draft.min}
            onChange={event => set({ min: event.target.value })}
            placeholder="0"
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={valid ? undefined : true}
            ltr
          />
          <span aria-hidden className="pb-3 font-sans-bold text-brand-warmgray">
            —
          </span>
          <TextField
            className="min-w-0 flex-1"
            label={t('filters.maximum')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={draft.max}
            onChange={event => set({ max: event.target.value })}
            placeholder={t('filters.noLimit')}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={valid ? undefined : true}
            ltr
          />
        </div>
        {!valid && (
          <p role="alert" className="mt-2 font-sans-bold text-xs text-brand-danger-text">
            {t('filters.rangeError')}
          </p>
        )}
        {format !== 'fixed' && <p className="mt-3 text-xs leading-5 text-brand-warmgray">{t('filters.auctionNote')}</p>}
      </section>

      {categories && (
        <section>
          <h3 className={heading}>{t('filters.category')}</h3>
          <Select
            size="md"
            label={t('filters.category')}
            value={draft.category}
            onChange={category => set({ category, types: [], brands: [] })}
            options={[{ value: '' as const, label: t('filters.allCategories') }, ...categories.map(c => ({ value: c.id, label: localized(c.name) }))]}
          />
        </section>
      )}

      {sections.map(
        section =>
          section.options.length > 0 && (
            <section key={section.key}>
              <h3 className={heading}>{section.title}</h3>
              <div role="group" aria-label={section.title} className="flex flex-wrap gap-2">
                {section.options.map(option => (
                  <Chip
                    key={option.id}
                    label={option.label}
                    selected={(draft[section.key] as string[]).includes(option.id)}
                    onClick={() => toggle(section.key, option.id)}
                  />
                ))}
              </div>
            </section>
          ),
      )}

      <section>
        <h3 className={heading}>{t('filters.moreOptions')}</h3>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('filters.verifiedSellers')} selected={draft.verifiedOnly} onClick={() => set({ verifiedOnly: !draft.verifiedOnly })} />
          {format !== 'fixed' && <Chip label={t('filters.endingWithin24h')} selected={draft.endingSoon} onClick={() => set({ endingSoon: !draft.endingSoon })} />}
        </div>
      </section>
    </div>
  );
}

type FilterSheetProps = Omit<FilterFieldsProps, 'onChange'> & {
  open: boolean;
  /** The browser's query; the draft filters replace its filters for the count. */
  countQuery: ListingQuery;
  onClose: () => void;
  onApply: (filters: ActiveFilters) => void;
};

export function FilterSheet({ open, onClose, countQuery, onApply, value, ...fields }: FilterSheetProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  // Each opening starts from the applied filters (the app mounts its sheet only while open).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  const footer = (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => setDraft(emptyFilters())}
        className="min-h-11 rounded-xl px-3 py-3 font-sans-bold text-sm text-brand-espresso hover:bg-brand-lightgray active:bg-brand-lightgray"
      >
        {t('filters.reset')}
      </button>
      <ShowResults countQuery={countQuery} draft={draft} onApply={onApply} />
    </div>
  );
  // The Sheet draws its body and footer only while it's open, so nothing is counted while closed.
  return (
    <Sheet open={open} onClose={onClose} title={t('filters.title')} footer={footer}>
      <FilterFields {...fields} value={draft} onChange={setDraft} />
    </Sheet>
  );
}

/** "Show N results": the count is asked of the server after the app's pause, so typing a price doesn't send a request per key. */
function ShowResults({ countQuery, draft, onApply }: { countQuery: ListingQuery; draft: ActiveFilters; onApply: (filters: ActiveFilters) => void }) {
  const { t } = useTranslation();
  const counted = useDebouncedValue(draft);
  const count = useListingTotal({ ...countQuery, filters: counted });
  return (
    <Button
      className="flex-1"
      label={count === undefined ? t('browse.filters') : t('filters.showResults', { count })}
      disabled={!validPriceRange(draft)}
      onClick={() => onApply(draft)}
    />
  );
}
