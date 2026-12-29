// The app's frontend/src/components/ui/Button.tsx: primary = sage green with white bold words,
// secondary = white with a 2 px border; sizes sm, md, lg; an icon; `loading` shows a spinner and
// blocks presses while a request runs; `disabled` fades it. On the web it's a <button>, or, with `to`,
// a link that looks the same (moving to a page is a link). Hover per DESIGN.md §2.
import type { MouseEventHandler } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../icons/Icon';
import { Spinner } from './Spinner';

/** danger: the red action in a confirmation (the app's destructive Alert button). */
type Variant = 'primary' | 'secondary' | 'danger';
type Size = 'sm' | 'md' | 'lg';

type ButtonProps = {
  label: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** A page to go to: the button is then a link. */
  to?: string;
  type?: 'button' | 'submit';
  variant?: Variant;
  /** lg = text-lg (page-level actions), sm = py-3 (inside cards). */
  size?: Size;
  /** 24 px on lg, 20 px otherwise; green on secondary buttons. */
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  /** Layout only (w-full, flex-1, mt-4, …). */
  className?: string;
  'aria-label'?: string;
  /** The id of a line that explains the button (why it's off, W6.1). */
  'aria-describedby'?: string;
};

const containerByVariant: Record<Variant, string> = {
  primary: 'bg-brand-primary-text shadow-lg shadow-brand-primary/20 hover:brightness-95',
  secondary: 'bg-brand-surface border-2 border-brand-border hover:border-brand-primary',
  danger: 'bg-brand-danger shadow-lg shadow-brand-danger/20 hover:brightness-95',
};
const textByVariant: Record<Variant, string> = {
  primary: 'text-brand-on-primary',
  secondary: 'text-brand-espresso',
  danger: 'text-brand-on-primary',
};
const paddingBySize: Record<Size, string> = { sm: 'py-3', md: 'py-4', lg: 'py-4' };

export function Button({
  label,
  onClick,
  to,
  type = 'button',
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}: ButtonProps) {
  const inactive = disabled || loading;
  const classes = `inline-flex min-h-11 items-center justify-center gap-3 rounded-xl px-6 font-sans-bold transition-transform active:scale-[0.98] disabled:cursor-not-allowed ${
    paddingBySize[size]
  } ${size === 'lg' ? 'text-lg' : 'text-base'} ${containerByVariant[variant]} ${textByVariant[variant]} ${disabled ? 'opacity-40' : ''} ${className}`;
  const content = (
    <>
      {loading ? (
        <Spinner tone={variant === 'secondary' ? 'primary' : 'onPrimary'} />
      ) : (
        icon && <Icon name={icon} size={size === 'lg' ? 24 : 20} className={variant === 'secondary' ? 'text-brand-primary-text' : 'text-brand-on-primary'} />
      )}
      <span>{label}</span>
    </>
  );

  if (to && !inactive) {
    return (
      <Link to={to} className={classes} aria-label={ariaLabel}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={inactive ? undefined : onClick}
      disabled={disabled}
      aria-disabled={inactive || undefined}
      aria-busy={loading || undefined}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      className={classes}
    >
      {content}
    </button>
  );
}
