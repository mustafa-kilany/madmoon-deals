// The app's frontend/src/components/ui/TextField.tsx: a 2 px border, corners 12, bold words, green while
// focused, red with an error; a label above, the error (or a hint, and the count) below; things inside
// at the start and end (a search icon, a clear button). On the web the label is a real <label>, and the
// message is linked to the field for screen readers. `multiline` makes it a <textarea>.
import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { textClasses } from './Text';

type Shared = {
  label?: string;
  /** The app's small grey labels in sheets: "font-sans-bold text-xs text-brand-warmgray". */
  labelClassName?: string;
  error?: string;
  /** Grey help below the field; an error replaces it. */
  hint?: string;
  /** "12 / 2000" below the field, at the end. Needs maxLength. */
  showCount?: boolean;
  /** surface = default; muted = cream (search fields); form = large (sign-up and log-in). */
  variant?: 'surface' | 'muted' | 'form';
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Numbers and prices: always typed and shown left to right. */
  ltr?: boolean;
  /** Text people type (titles, descriptions): reads the way it's written (dir="auto", DESIGN.md §5). */
  autoDirection?: boolean;
  /** Layout of the wrapper (flex-1, mt-4, …). */
  className?: string;
};

// `ref` reaches the input (React 19 passes it as a prop): a form library focuses the first wrong field with it.
type InputProps = Shared & { multiline?: false; ref?: Ref<HTMLInputElement> } & Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>;
type AreaProps = Shared & { multiline: true; ref?: Ref<HTMLTextAreaElement> } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>;

export function TextField(props: InputProps | AreaProps) {
  const {
    label,
    labelClassName = 'font-sans-bold text-sm',
    error,
    hint,
    showCount = false,
    variant = 'surface',
    leading,
    trailing,
    ltr = false,
    autoDirection = false,
    className = '',
    multiline,
    id,
    ...field
  } = props;
  const generated = useId();
  const fieldId = id ?? generated;
  const messageId = `${fieldId}-message`;
  const form = variant === 'form';
  const message = error ?? hint;
  const length = String(field.value ?? '').length;
  const count = showCount && field.maxLength ? `${length} / ${field.maxLength}` : undefined;

  const classes = `w-full rounded-xl border-2 font-sans-bold text-brand-espresso outline-none placeholder:text-brand-warmgray placeholder:font-sans-regular ${
    form ? 'py-4 text-base' : 'py-3 text-sm'
  } ${variant === 'muted' ? 'bg-brand-lightgray' : 'bg-brand-surface'} ${
    error ? 'border-brand-danger' : 'border-brand-border focus:border-brand-primary'
  } ${leading ? 'ps-10' : form ? 'ps-4' : 'ps-3'} ${trailing ? 'pe-9' : form ? 'pe-4' : 'pe-3'} text-start`; // with dir="ltr", the start is the left
  const common = {
    id: fieldId,
    dir: ltr ? ('ltr' as const) : autoDirection ? ('auto' as const) : undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': message ? messageId : undefined,
    className: classes,
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {label && (
        <label htmlFor={fieldId} className={textClasses(labelClassName)}>
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {multiline ? (
          <textarea {...(field as TextareaHTMLAttributes<HTMLTextAreaElement>)} {...common} />
        ) : (
          <input {...(field as InputHTMLAttributes<HTMLInputElement>)} {...common} />
        )}
        {leading && <span className="pointer-events-none absolute start-3 flex text-brand-warmgray">{leading}</span>}
        {trailing && <span className="absolute end-2 flex">{trailing}</span>}
      </div>
      {(message || count) && (
        <div className="flex items-start gap-3">
          <p id={messageId} className={`flex-1 text-xs ${error ? 'font-sans-bold text-brand-danger-text' : 'font-sans-medium text-brand-warmgray'}`}>
            {message}
          </p>
          {count && (
            <span dir="ltr" className="font-sans-bold text-xs text-brand-warmgray">
              {count}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
