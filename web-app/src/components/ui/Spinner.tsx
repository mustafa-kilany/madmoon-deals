// The app's ActivityIndicator as a ring (DESIGN.md §2): 20 px small, 36 px large. `onPrimary`: on a
// green button. `label`: when the spinner stands for a whole loading area (it then says so).
type SpinnerProps = {
  size?: 'small' | 'large';
  tone?: 'primary' | 'onPrimary';
  label?: string;
  className?: string;
};

export function Spinner({ size = 'small', tone = 'primary', label, className = '' }: SpinnerProps) {
  return (
    <span
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-t-transparent ${size === 'small' ? 'size-5' : 'size-9'} ${
        tone === 'primary' ? 'border-brand-primary' : 'border-brand-on-primary'
      } ${className}`}
    />
  );
}
