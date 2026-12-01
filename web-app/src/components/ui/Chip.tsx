// The app's frontend/src/components/ui/Chip.tsx: a choice that's on or off (categories, filters).
// Selected = green border on soft green; idle = a light border with grey words. A <button aria-pressed>.
import type { ReactNode } from 'react';

type ChipProps = {
  label: string;
  selected?: boolean;
  onClick: () => void;
  /** Something small before the words, e.g. a category's picture. */
  leading?: ReactNode;
  className?: string;
};

export function Chip({ label, selected = false, onClick, leading, className = '' }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border py-2 font-sans-bold text-xs hover:border-brand-primary ${leading ? 'pe-3 ps-1' : 'px-3'} ${
        selected ? 'border-brand-primary bg-brand-success-soft text-brand-espresso' : 'border-brand-border text-brand-warmgray'
      } ${className}`}
    >
      {leading}
      <span>{label}</span>
    </button>
  );
}
