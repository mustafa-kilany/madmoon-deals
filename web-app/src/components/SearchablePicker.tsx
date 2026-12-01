// The app's frontend/src/components/SearchablePicker.tsx: pick one from a long list (brands, models).
// A box like Select opens a sheet with a search field (the app's Arabic-friendly match, lib/text.ts).
// What's typed can be used as it is when it isn't listed, and "Not specified" clears the choice.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { foldText } from '@app/lib/text';
import { PickerBox, PickerSheet, type PickerRow } from './PickerSheet';

type SearchablePickerProps = {
  /** '' when nothing is chosen. */
  value: string;
  options: string[];
  onChange: (value: string) => void;
  /** The sheet's title, and the box's name. */
  label: string;
  /** In the box when nothing is chosen. */
  placeholder: string;
  className?: string;
};

export function SearchablePicker({ value, options, onChange, label, placeholder, className = '' }: SearchablePickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const choose = (option: string) => {
    close();
    onChange(option);
  };

  const q = foldText(query);
  const matches = q ? options.filter(option => foldText(option).includes(q)) : options;
  const custom = q && !options.some(option => foldText(option) === q) ? query.trim() : undefined;
  const rows: PickerRow[] = [
    ...(custom !== undefined ? [{ key: `custom:${custom}`, text: t('picker.useCustom', { value: custom }), onChoose: () => choose(custom) }] : []),
    ...(!q && value !== '' ? [{ key: 'none', text: t('picker.none'), onChoose: () => choose('') }] : []),
    ...matches.map(option => ({ key: option, text: option, selected: option === value, onChoose: () => choose(option) })),
  ];

  return (
    <>
      <PickerBox label={label} value={value} placeholder={placeholder} onOpen={() => setOpen(true)} className={className} />
      <PickerSheet
        open={open}
        onClose={close}
        title={label}
        query={query}
        onQuery={setQuery}
        searchLabel={t('picker.search')}
        sections={[{ rows }]}
        empty={<p className="p-6 text-center text-sm text-brand-warmgray">{t('picker.typeYourOwn')}</p>}
      />
    </>
  );
}
