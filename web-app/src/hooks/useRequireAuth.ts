// `requireAuth(to)`: go to `to` when signed in, otherwise to sign-in first and on to `to` afterwards,
// like the app's frontend/src/features/auth/hooks/useRequireAuth.ts.
import { useNavigate } from 'react-router';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import { useLang } from './useLang';

export function useRequireAuth(): (to: string) => void {
  const navigate = useNavigate();
  const lang = useLang();
  const status = useSessionStore(s => s.status);
  const hint = useSessionStore(s => s.hint);
  // While /me hasn't answered, someone signed in last time goes straight on: the page's own gate
  // (routes/account-only.tsx) waits for the answer.
  const signedIn = status === 'signedIn' || (status === 'unknown' && !!hint);
  return to => {
    void navigate(signedIn ? to : urls.signIn(lang, to));
  };
}
