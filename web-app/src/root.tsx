import { useEffect, useState } from 'react';
import { Link, Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse, useLocation, useParams } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import markUrl from '@app-assets/logo/madmoon-mark.svg?url';
import type { Route } from './+types/root';
import { getQueryClient } from './api/queryClient';
import { defaultLang, dirOf, i18nFor, isLang } from './i18n';
import { urls } from './lib/urls';
import { useNonce } from './nonce';
import { rehydrateStores } from './stores/persist';
import { startSession } from './stores/session';
import './app.css';

export const links: Route.LinksFunction = () => [{ rel: 'icon', type: 'image/svg+xml', href: markUrl }];

/** The language of the page being shown: from the address, Arabic when there is none. */
function usePageLang() {
  const { lang } = useParams();
  return isLang(lang) ? lang : defaultLang;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const lang = usePageLang();
  const nonce = useNonce();
  return (
    <html lang={lang} dir={dirOf(lang)}>
      <head>
        <meta charSet="utf-8" />
        {/* viewport-fit=cover: the page may use the whole screen; bars keep clear of the phone's edges with env(safe-area-inset-*) (DESIGN.md §3.3). */}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <Meta />
        <Links nonce={nonce} />
      </head>
      <body>
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  // One cache for each page the server renders and for each browser tab (PATTERNS.md §4.2).
  const [queryClient] = useState(getQueryClient);
  useEffect(() => {
    // What this browser kept (saved items, history, who was signed in), only now that the page has
    // started, then who's signed in according to the API (PATTERNS.md §4.5, §5).
    void rehydrateStores().then(startSession);
    // Marks the page as started in the browser: browser tests wait for it (W2.3).
    document.documentElement.dataset.hydrated = 'true';
    // The browser tests' own build (e2e/run.cjs sets VITE_E2E) lets them look into the cache, to check
    // live updates arrive. Never in a real build.
    if (import.meta.env.VITE_E2E === '1') Object.assign(window, { __madmoonQueryClient: queryClient });
  }, [queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  // Outside the language frame (it may be what failed), so it asks for the words directly.
  const lang = usePageLang();
  const { t } = i18nFor(lang);
  const { pathname, search } = useLocation();
  const status = isRouteErrorResponse(error) ? error.status : 500;
  // 503: the API can't be reached (api/loadPublic.ts); trying again reloads the same page.
  const message = status === 404 ? t('web.notFound') : status === 503 ? t('web.serverDown') : t('common.loadError');
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <title>{t('common.appName')}</title>
      <img src={markUrl} alt={t('common.appName')} width={64} height={64} className="rounded-2xl" />
      <p className="font-heading-bold text-lg">{message}</p>
      {status === 503 && (
        <Link reloadDocument to={pathname + search} className="font-sans-semibold text-brand-primary">
          {t('common.retry')}
        </Link>
      )}
      <Link to={urls.home(lang)} className="rounded-xl bg-brand-primary px-5 py-3 font-sans-bold text-brand-on-primary">
        {t('web.goHome')}
      </Link>
    </main>
  );
}
