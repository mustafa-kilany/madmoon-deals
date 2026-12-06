// Leave the account page for Home, then do something that signs the person out (log out, after deleting
// the account). In that order: signed out while this page is still showing, the signed-in layout
// (routes/account-only.tsx) would send them to sign-in instead of Home. React Router finishes a move in a
// transition, after `navigate()` has resolved, so the sign-out waits for this page to be gone.
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

export function useLeaveThen(): (then: () => void) => void {
  const navigate = useNavigate();
  const lang = useLang();
  const pending = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      const then = pending.current;
      pending.current = null;
      then?.();
    },
    [],
  );
  return then => {
    pending.current = then;
    void navigate(urls.home(lang));
  };
}
