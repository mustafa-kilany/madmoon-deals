// The app's frontend/src/components/ui/Select.tsx, as the prototype did it on the web: the browser's own
// <select> in the app's box (min-h-11, corners 12, a border, ChevronDown at the end). A phone then
// shows its own picker. `label` names it for screen readers, as the app's panel title does.
import { Icon } from '../icons/Icon';

export type SelectOption<T extends string> = { value: T; label: string };

const boxBySize = { sm: 'ps-3 pe-9 py-2.5', md: 'ps-3 pe-9 py-3', lg: 'ps-4 pe-10 py-4' };
const textBySize = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };

type SelectProps<T extends string> = {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  label: string;
  /** sm = text-xs (the sort bar), md = text-sm (filters), lg = text-base (account). */
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
};

export function Select<T extends string>({ value, options, onChange, label, size = 'sm', disabled, className = '' }: SelectProps<T>) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <select
        value={value}
        aria-label={label}
        disabled={disabled}
        onChange={event => onChange(event.target.value as T)}
        className={`min-h-11 w-full cursor-pointer appearance-none truncate rounded-xl border border-brand-border bg-brand-surface font-sans-bold text-brand-espresso hover:border-brand-primary disabled:cursor-not-allowed disabled:opacity-40 ${boxBySize[size]} ${textBySize[size]}`}
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon name="ChevronDown" size={16} className="pointer-events-none absolute end-3 text-brand-espresso" />
    </div>
  );
}
