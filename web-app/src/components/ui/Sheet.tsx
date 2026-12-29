// The app's bottom panels (components/ui/Select.tsx's list, FilterSheet.tsx) on the browser's own
// <dialog>: focus stays inside while it's open, Esc closes it, and focus goes back to whatever opened it.
// The page behind is dimmed (bg-brand-espresso/60). From the bottom with a handle on a phone; a centred
// window on a computer (DESIGN.md §3.4).
//
// The first thing to type in gets the focus when it opens if it's marked `data-autofocus` (not React's
// autoFocus, which would move the focus before the sheet knows what opened it).
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/Icon';

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Something fixed under the list (a "Show N results" button). */
  footer?: ReactNode;
};

export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      opener.current = document.activeElement as HTMLElement | null;
      // showModal: the rest of the page can't be reached until it closes. (jsdom has no showModal.)
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
      element.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
      opener.current?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      // Esc: the browser's "cancel"; closed here so the page's state stays the truth.
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
      // A press on the dimmed page outside the panel closes it.
      onClick={event => event.target === event.currentTarget && onClose()}
      className="fixed inset-x-0 bottom-0 top-auto m-0 flex max-h-[85dvh] w-full max-w-full flex-col rounded-t-3xl bg-brand-surface p-0 text-brand-espresso backdrop:bg-brand-espresso/60 [&:not([open])]:hidden lg:inset-0 lg:m-auto lg:h-fit lg:max-w-md lg:rounded-3xl"
    >
      {open && (
        <>
          <span aria-hidden className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-brand-border lg:hidden" />
          <div className="flex items-center gap-3 px-5 pb-2 pt-4">
            <h2 id={titleId} className="flex-1 font-heading-black text-lg">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="-me-2 flex size-11 items-center justify-center rounded-full hover:bg-brand-lightgray">
              <Icon name="X" size={20} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
          {footer && <div className="border-t border-brand-border px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">{footer}</div>}
        </>
      )}
    </dialog>
  );
}
