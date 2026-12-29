import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useSessionStatus, useSessionStore } from '~/stores/session';

// The layout around every signed-in page (PATTERNS.md §5). These pages have no loader: the website's
// server never holds anyone's session (W-D16), so it sends this frame and the browser fills it in.
//
// * Until /me answers: a spinner (never "Sign in" to someone who is signed in).
// * A guest: to sign-in, coming back here afterwards (`next`); but not someone who has just logged out
//   and is on the way Home (hooks/useLogOut.ts): the spinner until Home arrives.
// * Later: a courier sees "use the app" (W7.4), old terms get the prompt (W4.5).
export const meta = () => [{ name: 'robots', content: 'noindex' }];

export default function AccountOnly() {
  const status = useSessionStatus();
  const lang = useLang();
  const { pathname, search } = useLocation();
  const { t } = useTranslation();
  const leaving = useSessionStore(s => s.leaving);
  // A log-out on the way Home ends when this layout goes; one left over from before never holds it.
  useEffect(() => {
    const { doneLeaving } = useSessionStore.getState();
    doneLeaving();
    return doneLeaving;
  }, []);

  if (status === 'guest' && !leaving) return <Navigate to={urls.signIn(lang, pathname + search)} replace />;
  // Until /me answers, or on the way Home after logging out.
  if (status === 'unknown' || status === 'guest') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
        {/* The kit's Spinner replaces this in W2.6. */}
        <span role="status" aria-label={t('web.loading')} className="size-8 animate-spin rounded-full border-4 border-brand-border border-t-brand-primary" />
      </div>
    );
  }
  return <Outlet />;
}
