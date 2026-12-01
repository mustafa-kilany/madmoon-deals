import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useSessionStatus } from '~/stores/session';

// The layout around every signed-in page (PATTERNS.md §5). These pages have no loader: the website's
// server never holds anyone's session (W-D16), so it sends this frame and the browser fills it in.
//
// * Until /me answers: a spinner (never "Sign in" to someone who is signed in).
// * A guest: to sign-in, coming back here afterwards (`next`).
// * Later: a courier sees "use the app" (W7.4), old terms get the prompt (W4.5).
export const meta = () => [{ name: 'robots', content: 'noindex' }];

export default function AccountOnly() {
  const status = useSessionStatus();
  const lang = useLang();
  const { pathname, search } = useLocation();
  const { t } = useTranslation();

  if (status === 'guest') return <Navigate to={urls.signIn(lang, pathname + search)} replace />;
  if (status === 'unknown') {
    return (
      <main className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
        {/* The kit's Spinner replaces this in W2.6. */}
        <span role="status" aria-label={t('web.loading')} className="size-8 animate-spin rounded-full border-4 border-brand-border border-t-brand-primary" />
      </main>
    );
  }
  return <Outlet />;
}
