import { useEffect, useState } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation, useParams } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import markUrl from '@app-assets/logo/madmoon-mark.svg?url';
import type { Route } from './+types/root';
import { getQueryClient } from './api/queryClient';
import { ErrorView } from './components/frame/ErrorView';
import { defaultLang, dirOf, isLang } from './i18n';
import { langOfPath } from './lib/frame';
import { useNonce } from './nonce';
import { rehydrateStores } from './stores/persist';
import { startSession } from './stores/session';
import './app.css';

export const links: Route.LinksFunction = () => [{ rel: 'icon', type: 'image/svg+xml', href: markUrl }];

/** The language of the page being shown: from the address (also /en/no-such-page, which no route
 * with a language matches), Arabic when there is none. */
function usePageLang() {
  const { lang } = useParams();
  const { pathname } = useLocation();
  return isLang(lang) ? lang : (langOfPath(pathname) ?? defaultLang);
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
  // An address no page matches, or the language frame itself failed (routes/lang.tsx draws a page's
  // errors inside the frame): the same error page (components/frame/ErrorView.tsx), on its own.
  const lang = usePageLang();
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center">
      <ErrorView error={error} lang={lang} />
    </main>
  );
}
