// The list inside the app's SearchablePicker and CityPicker sheets, for the web: a search field and the
// choices under it. The keyboard works as in any list box: ↓ and ↑ move through the choices, Enter takes
// the one marked, and the search field keeps the focus while it does (aria-activedescendant).
import { useId, useState, type ReactNode } from 'react';
import { Icon } from './icons/Icon';
import { Sheet } from './ui/Sheet';
import { TextField } from './ui/TextField';

export type PickerRow = { key: string; text: string; selected?: boolean; onChoose: () => void };
export type PickerSection = { title?: string; rows: PickerRow[] };

type PickerSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  query: string;
  onQuery: (query: string) => void;
  searchLabel: string;
  sections: PickerSection[];
  /** Above the list (CityPicker's "use my location"), or a line when nothing matches. */
  top?: ReactNode;
  empty?: ReactNode;
};

export function PickerSheet({ open, onClose, title, query, onQuery, searchLabel, sections, top, empty }: PickerSheetProps) {
  const listId = useId();
  const rows = sections.flatMap(section => section.rows);
  const [marked, setActive] = useState(0);
  const active = Math.min(marked, Math.max(0, rows.length - 1));
  const optionId = (index: number) => `${listId}-${index}`;
  // Where each section's rows start in the whole list (for the keyboard's marked row).
  const starts = sections.map((_, s) => sections.slice(0, s).reduce((n, section) => n + section.rows.length, 0));
  // Back to the first choice when the search changes or the sheet closes.
  const search = (text: string) => {
    setActive(0);
    onQuery(text);
  };
  const close = () => {
    setActive(0);
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(i => Math.min(rows.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(i => Math.max(0, i - 1));
    } else if (event.key === 'Enter' && rows[active]) {
      event.preventDefault();
      rows[active].onChoose();
    }
  };

  return (
    <Sheet open={open} onClose={close} title={title}>
      <div className="flex flex-col gap-3">
        <TextField
          variant="muted"
          type="search"
          value={query}
          onChange={event => search(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={searchLabel}
          placeholder={searchLabel}
          autoComplete="off"
          data-autofocus
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={rows[active] ? optionId(active) : undefined}
          leading={<Icon name="Search" size={18} />}
        />
        {top}
        <div id={listId} role="listbox" aria-label={title} className="flex flex-col">
          {sections.map((section, s) => (
            <div key={section.title ?? s} role="group" aria-label={section.title}>
              {section.title && <p className="px-3 pb-1 pt-3 font-sans-bold text-xs text-brand-warmgray">{section.title}</p>}
              {section.rows.map((row, r) => {
                const mine = starts[s]! + r;
                return (
                  <div
                    key={row.key}
                    id={optionId(mine)}
                    role="option"
                    aria-selected={!!row.selected}
                    onClick={row.onChoose}
                    onMouseMove={() => setActive(mine)}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-3 ${mine === active ? 'bg-brand-lightgray' : ''}`}
                  >
                    <span className={`flex-1 text-sm ${row.selected ? 'font-sans-bold text-brand-primary-text' : 'font-sans-medium text-brand-espresso'}`}>{row.text}</span>
                    {row.selected && <Icon name="Check" size={18} className="text-brand-primary-text" />}
                  </div>
                );
              })}
            </div>
          ))}
          {rows.length === 0 && empty}
        </div>
      </div>
    </Sheet>
  );
}

/** The closed box that opens a picker, like the app's: the choice (or a hint) and ChevronDown. */
export function PickerBox({
  label,
  value,
  placeholder,
  onOpen,
  leading,
  large = false,
  className = '',
}: {
  label: string;
  value?: string;
  placeholder: string;
  onOpen: () => void;
  leading?: ReactNode;
  large?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={value ? `${label}: ${value}` : label}
      className={`flex min-h-11 w-full items-center gap-2 rounded-xl border border-brand-border bg-brand-surface text-start hover:border-brand-primary ${large ? 'px-4 py-4' : 'px-3 py-3'} ${className}`}
    >
      {leading}
      <span className={`flex-1 truncate ${large ? 'text-base' : 'text-sm'} ${value ? 'font-sans-bold text-brand-espresso' : 'font-sans-medium text-brand-warmgray'}`}>
        {value || placeholder}
      </span>
      <Icon name="ChevronDown" size={16} className="text-brand-espresso" />
    </button>
  );
}
