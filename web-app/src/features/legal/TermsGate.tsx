// The new-terms prompt (PLAN.md W4.5), the app's frontend/src/features/legal/TermsUpdatePrompt.tsx: a
// signed-in customer whose termsVersion is older than LEGAL_VERSION (or none) gets a window that
// blocks the site until they accept (POST /me/terms) or log out. The terms and the privacy policy open
// inside it. Couriers aren't asked, nor guests. Mounted once by routes/lang.tsx, after the side menu.
//
// The window is the browser's modal <dialog> (showModal): everything behind it is out of reach (no
// click, no Tab, hidden from screen readers), so the frame's focus-after-a-move can't take the focus
// out of it. It can't be closed: Esc does nothing, a press on the dimmed page does nothing. When the
// terms are accepted it goes, and the focus goes to the page's h1.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@app/lib/types';
import { LEGAL_VERSION, legalDocs, termsOutdated, type LegalDocId } from '@app/legal';
import { errorMessageKey } from '~/api/client';
import { queryKeys } from '~/api/queryClient';
import { Button } from '~/components/ui/Button';
import { Heading, Text } from '~/components/ui/Text';
import { useLang, useLocalized } from '~/hooks/useLang';
import { useLogOut } from '~/hooks/useLogOut';
import { useSessionStore } from '~/stores/session';
import { acceptTerms } from './api';

/** Whether this person must accept the current terms first: a signed-in customer on an older version, or none. */
export const needsNewTerms = (user: User | null): user is User =>
  !!user && user.role !== 'courier' && termsOutdated(user.termsVersion);

export function TermsGate() {
  const asked = useSessionStore(s => s.status === 'signedIn' && needsNewTerms(s.user));
  return asked ? <TermsPrompt /> : null;
}

function TermsPrompt() {
  const { t } = useTranslation();
  const localized = useLocalized();
  const lang = useLang();
  const logOut = useLogOut();
  const queryClient = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [reading, setReading] = useState<LegalDocId | null>(null);
  /** The document button to go back to after reading. */
  const cameFrom = useRef<LegalDocId | null>(null);
  const [leaving, setLeaving] = useState(false);
  const accept = useMutation({
    mutationFn: () => acceptTerms(LEGAL_VERSION),
    onSuccess: user => {
      queryClient.setQueryData(queryKeys.me, user);
      useSessionStore.getState().setUser(user);
    },
  });

  // Open as a modal on arrival; when it goes (accepted, or logged out), the focus goes to the page.
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) {
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', ''); // jsdom
    }
    return () => {
      const target = document.querySelector<HTMLElement>('h1') ?? document.getElementById('main');
      if (!target) return;
      if (target.tagName === 'H1' && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
  }, []);

  // Each view starts at its title; back from a document, at that document's button.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const back = !reading && cameFrom.current;
    const target = back
      ? Array.from(element.querySelectorAll('button')).find(button => button.textContent === t(`legal.${back}`))
      : element.querySelector<HTMLElement>('h2');
    target?.focus();
  }, [reading, t]);

  const open = (id: LegalDocId) => {
    cameFrom.current = id;
    setReading(id);
  };

  const doc = reading && legalDocs[reading];
  const busy = accept.isPending || leaving;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={doc ? undefined : bodyId}
      // Esc asks to close: never, until accepted or logged out.
      onCancel={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.key === 'Escape') event.preventDefault();
      }}
      // Chrome closes a dialog on a second Esc even when told not to: open it again at once, focus on its title.
      onClose={event => {
        const element = event.currentTarget;
        if (typeof element.showModal !== 'function' || !element.isConnected) return;
        element.showModal();
        element.querySelector<HTMLElement>('h2')?.focus();
      }}
      className="fixed inset-0 m-auto flex h-fit max-h-[85dvh] w-[calc(100%-3rem)] max-w-md flex-col gap-4 rounded-2xl bg-brand-surface p-6 text-brand-espresso backdrop:bg-brand-espresso/60 [&:not([open])]:hidden"
    >
      {doc ? (
        <>
          <Heading level={2} id={titleId} tabIndex={-1} className="text-xl outline-none">
            {localized(doc.title)}
          </Heading>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            {doc.sections.map(section => (
              <section key={section.title.en} className="flex flex-col gap-1">
                <Heading level={3} className="font-sans-bold text-sm">
                  {localized(section.title)}
                </Heading>
                <Text className="whitespace-pre-line text-sm leading-relaxed">{localized(section.body)}</Text>
              </section>
            ))}
          </div>
          <Button variant="secondary" label={t('common.back')} onClick={() => setReading(null)} />
        </>
      ) : (
        <>
          <Heading level={2} id={titleId} tabIndex={-1} className="text-xl outline-none">
            {t('legal.updateTitle')}
          </Heading>
          <Text id={bodyId} className="text-sm leading-relaxed">
            {t('legal.updateBody')}
          </Text>
          <div className="flex gap-2">
            {(['terms', 'privacy'] as const).map(id => (
              <Button key={id} size="sm" variant="secondary" className="flex-1" label={t(`legal.${id}`)} onClick={() => open(id)} />
            ))}
          </div>
          {accept.isError && (
            <Text role="alert" className="font-sans-medium text-sm text-brand-danger-text">
              {t(errorMessageKey(accept.error))}
            </Text>
          )}
          <Button label={t('legal.accept')} loading={accept.isPending} disabled={leaving} onClick={() => accept.mutate()} />
          <Button
            variant="secondary"
            label={t('sidebar.logOut')}
            disabled={busy}
            onClick={() => {
              setLeaving(true);
              void logOut(lang);
            }}
          />
        </>
      )}
    </dialog>
  );
}

