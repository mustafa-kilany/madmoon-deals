// The sign-in pages' frame (DESIGN.md §6.9): on a phone the app's white screen, its back or close button
// at the top and the content in the middle; on a computer a centred card (max-w-md) on the cream page.
// `header` is the button row; `footer` sits under a line at the bottom (the app's trust row).
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { iconSize } from '@app/theme/spacing';
import { Icon } from '~/components/icons/Icon';

type AuthCardProps = {
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** center: the app's choice and email screens; top: the password reset, under its titled header. */
  align?: 'center' | 'top';
  /** The app's line under the header (the password reset). */
  headerBorder?: boolean;
};

export function AuthCard({ header, children, footer, align = 'center', headerBorder = false }: AuthCardProps) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-brand-surface lg:min-h-0 lg:bg-transparent lg:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:rounded-2xl lg:border lg:border-brand-border lg:bg-brand-surface lg:shadow-sm">
        <div className={`flex min-h-14 items-center gap-3 px-5 pb-3 pt-[max(12px,env(safe-area-inset-top))] ${headerBorder ? 'border-b border-brand-border' : ''}`}>
          {header}
        </div>
        <div className={`flex flex-1 flex-col gap-6 px-6 pb-8 ${align === 'center' ? 'justify-center pt-4' : 'pt-6'}`}>{children}</div>
        {footer && <div className="flex flex-col gap-5 border-t border-brand-border px-6 pb-6 pt-4">{footer}</div>}
      </div>
    </div>
  );
}

/** The app's X at the top of the choice: back where the visitor came from, or to `fallback`. */
export function CloseButton({ fallback }: { fallback: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const close = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate(fallback));
  return (
    <button
      type="button"
      onClick={() => void close()}
      aria-label={t('common.close')}
      className="-ms-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-brand-espresso hover:bg-brand-lightgray active:bg-brand-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
    >
      <Icon name="X" size={iconSize.nav} />
    </button>
  );
}
