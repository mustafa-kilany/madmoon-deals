// The filters on a computer (DESIGN.md §3.4): the same fields as the phone's FilterSheet, in a panel at
// the start of the listing browser, always open. Each change applies at once; prices after the app's
// pause, and only once the range is valid (a minimum above the maximum shows the app's message and
// changes nothing). "Reset" stays.
import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { emptyFilters, validPriceRange } from '@app/lib/browsing';
import type { ActiveFilters } from '@app/lib/types';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { FilterFields, type FilterFieldsProps } from './FilterSheet';

type Prices = Pick<ActiveFilters, 'min' | 'max'>;

export function FiltersPanel({ value, onChange, ...fields }: FilterFieldsProps) {
  const { t } = useTranslation();
  // The prices being typed; the address keeps the last valid ones.
  const [prices, setPrices] = useState<Prices>({ min: value.min, max: value.max });
  // When the address's prices change from elsewhere (a chip removed, Back), the fields follow.
  const [applied, setApplied] = useState<Prices>({ min: value.min, max: value.max });
  if (applied.min !== value.min || applied.max !== value.max) {
    setApplied({ min: value.min, max: value.max });
    setPrices({ min: value.min, max: value.max });
  }

  const typed = useDebouncedValue(prices);
  const applyPrices = useEffectEvent((next: Prices) => {
    // Only once typing has paused on these values, and only when they're a valid, new range.
    const settled = next.min === prices.min && next.max === prices.max;
    const changed = next.min !== value.min || next.max !== value.max;
    if (settled && changed && validPriceRange({ ...value, ...next })) onChange({ ...value, ...next });
  });
  useEffect(() => applyPrices(typed), [typed]);

  const change = (next: ActiveFilters) => {
    if (next.min !== prices.min || next.max !== prices.max) setPrices({ min: next.min, max: next.max });
    else onChange({ ...next, min: value.min, max: value.max });
  };

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-brand-border bg-brand-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading-black text-lg text-brand-espresso">{t('filters.title')}</h2>
        <button
          type="button"
          onClick={() => {
            // Typed prices go too, even ones not applied yet (a broken range).
            setPrices({ min: '', max: '' });
            onChange(emptyFilters());
          }}
          className="-me-2 min-h-11 rounded-xl px-3 font-sans-bold text-sm text-brand-espresso hover:bg-brand-lightgray active:bg-brand-lightgray"
        >
          {t('filters.reset')}
        </button>
      </div>
      <FilterFields {...fields} value={{ ...value, ...prices }} onChange={change} />
    </div>
  );
}
