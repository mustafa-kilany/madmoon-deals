// The app's frontend/src/components/ui/Badge.tsx: a small rounded label (the "Live" auction badge,
// counts), in one of the palette's soft/strong pairs, with an optional dot.
export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

const toneClasses: Record<BadgeTone, { box: string; text: string; dot: string }> = {
  success: { box: 'bg-brand-success-soft', text: 'text-brand-primary-text', dot: 'bg-brand-success' },
  info: { box: 'bg-brand-info-soft', text: 'text-brand-info-text', dot: 'bg-brand-info' },
  warning: { box: 'bg-brand-warning-soft', text: 'text-brand-warning-text', dot: 'bg-brand-warning-text' },
  danger: { box: 'bg-brand-danger-soft', text: 'text-brand-danger-text', dot: 'bg-brand-danger' },
  neutral: { box: 'bg-brand-lightgray', text: 'text-brand-warmgray', dot: 'bg-brand-warmgray' },
};

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  /** A status dot before the words, as on the Auctions "Live" badge. */
  dot?: boolean;
  className?: string;
};

export function Badge({ label, tone = 'neutral', dot = false, className = '' }: BadgeProps) {
  const c = toneClasses[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 self-start rounded-full px-2 py-1 font-sans-bold text-xs ${c.box} ${c.text} ${className}`}>
      {dot && <span aria-hidden className={`size-1.5 rounded-full ${c.dot}`} />}
      {label}
    </span>
  );
}
