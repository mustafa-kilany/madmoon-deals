// The app's frontend/src/components/ConditionTag.tsx: the condition with its colour pair (New green,
// Excellent blue, Good yellow, Loved red); refurbished grades in espresso, so they never read as a
// used item's grade.
import { useTranslation } from 'react-i18next';
import type { Condition } from '@app/lib/types';

const refurbished = { box: 'bg-brand-espresso', text: 'text-brand-on-primary' };
const classes: Record<Condition, { box: string; text: string }> = {
  new: { box: 'bg-brand-success-soft', text: 'text-brand-primary-text' },
  excellent: { box: 'bg-brand-info-soft', text: 'text-brand-info-text' },
  good: { box: 'bg-brand-warning-soft', text: 'text-brand-warning-text' },
  loved: { box: 'bg-brand-danger-soft', text: 'text-brand-danger-text' },
  refurbished_like_new: refurbished,
  refurbished_excellent: refurbished,
  refurbished_good: refurbished,
};

type ConditionTagProps = {
  condition: Condition;
  /** "sm" on cards (px-1.5, or px-1 for the long refurbished grades), "md" on the listing page (px-2). */
  size?: 'sm' | 'md';
};

export function ConditionTag({ condition, size = 'sm' }: ConditionTagProps) {
  const { t } = useTranslation();
  const c = classes[condition];
  const long = condition.startsWith('refurbished_');
  return (
    // Two lines at most: a long grade wraps instead of being cut; the minimum width keeps
    // "Refurbished" on one line.
    <span
      className={`line-clamp-2 shrink self-start rounded-md py-0.5 font-sans-bold text-xs ${size === 'md' ? 'px-2' : long ? 'px-1' : 'px-1.5'} ${
        long ? 'min-w-[92px]' : ''
      } ${c.box} ${c.text}`}
    >
      {t(`condition.${condition}`)}
    </span>
  );
}
