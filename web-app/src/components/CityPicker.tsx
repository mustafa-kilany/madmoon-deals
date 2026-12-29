// The app's frontend/src/components/CityPicker.tsx: the area ("البلقاء / السلط") in a box like Select; it
// opens a searchable list grouped by governorate (either language: "اربد" finds "إربد").
//
// Not here yet: the app's "use my current location" row. The website's security headers allow the
// location only on checkout (W0.6), where W5.4 brings it with the checkout's own location prompt.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { matchesPlace, placeLabel } from '@app/lib/places';
import type { City } from '@app/lib/types';
import { useCities } from '~/features/catalog/hooks';
import { useLocalized } from '~/hooks/useLang';
import { Icon } from './icons/Icon';
import { PickerBox, PickerSheet, type PickerSection } from './PickerSheet';

type CityPickerProps = {
  value: string;
  onChange: (cityId: string) => void;
  /** The sheet's title, and the box's name. */
  label: string;
  className?: string;
};

export function CityPicker({ value, onChange, label, className = '' }: CityPickerProps) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const { data: cities = [] } = useCities();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const selected = cities.find(city => city.id === value);
  // Governorates in the API's order, each with its matching areas.
  const sections: PickerSection[] = [];
  for (const city of cities.filter((c: City) => matchesPlace(c, query))) {
    const title = localized(city.governorate);
    const row = {
      key: city.id,
      text: localized(city.name),
      selected: city.id === value,
      onChoose: () => {
        close();
        onChange(city.id);
      },
    };
    const section = sections.find(s => s.title === title);
    if (section) section.rows.push(row);
    else sections.push({ title, rows: [row] });
  }

  return (
    <>
      <PickerBox
        label={label}
        value={selected ? placeLabel(selected, localized) : undefined}
        placeholder={t('location.choose')}
        onOpen={() => setOpen(true)}
        leading={<Icon name="MapPin" size={18} className="text-brand-primary-text" />}
        large
        className={className}
      />
      <PickerSheet
        open={open}
        onClose={close}
        title={label}
        query={query}
        onQuery={setQuery}
        searchLabel={t('location.search')}
        sections={sections}
        empty={<p className="p-6 text-center text-sm text-brand-warmgray">{t('location.noMatch')}</p>}
      />
    </>
  );
}
