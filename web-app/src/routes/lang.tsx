import { useEffect, useRef, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Outlet, data, useLocation, useParams, useRouteLoaderData, type ShouldRevalidateFunctionArgs } from 'react-router';
import { api } from '~/api/client';
import { useLiveAccount } from '~/api/live';
import { BottomNav } from '~/components/frame/BottomNav';
import { ChatButton } from '~/components/frame/ChatButton';
import { ErrorView } from '~/components/frame/ErrorView';
import { Footer } from '~/components/frame/Footer';
import { HomeHeader } from '~/components/frame/HomeHeader';
import { LoadingBar } from '~/components/frame/LoadingBar';
import { SidebarMenu } from '~/components/frame/SidebarMenu';
import { SkipLink } from '~/components/frame/SkipLink';
import { TopBar } from '~/components/frame/TopBar';
import { Toast } from '~/components/Toast';
import { useIsCourier } from '~/features/courier/courier';
import { CourierGate } from '~/features/courier/CourierGate';
import { TermsGate } from '~/features/legal/TermsGate';
import { i18nFor, isLang, type Lang } from '~/i18n';
import { frameFor } from '~/lib/frame';
import { useSessionStore } from '~/stores/session';
import type { Route } from './+types/lang';

// The frame around every page in one language (PLAN.md W3.1, DESIGN.md §3.3, the board's frame
// contract §4): the words for that language, then, in order, the skip link, the computer's top bar,
// Home's phone header, <main> with the page, the footer, the phone's bottom bar, the side menu and the
// toast. What it shows is decided from the address alone (lib/frame.ts); pages draw only their content.
// Only /ar and /en exist.

/** The support email in the footer: the API's own (GET /legal), asked once by this server. A slow API
 * never holds a page up for it: after a moment the footer goes without it. */
const EMAIL_WAIT_MS = 1_500;
let supportEmail: Promise<string | undefined> | undefined;
const readSupportEmail = () => {
  supportEmail ??= api
    .get<{ supportEmail?: string }>('/legal')
    .then(answer => answer.supportEmail)
    .catch(() => {
      supportEmail = undefined; // asked again next time; the footer goes without it meanwhile
      return undefined;
    });
  let timer: Parameters<typeof clearTimeout>[0];
  const cutOff = new Promise<undefined>(done => {
    timer = setTimeout(done, EMAIL_WAIT_MS);
  });
  // The email came (or the API failed) first: the cut-off timer goes.
  return Promise.race([supportEmail.finally(() => clearTimeout(timer)), cutOff]);
};

export const loader = async ({ params }: Route.LoaderArgs) => {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  return { lang: params.lang, supportEmail: await readSupportEmail() };
};

// Nothing in it changes with the page: asked again only when the language does.
export const shouldRevalidate = ({ currentParams, nextParams, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) =>
  currentParams.lang !== nextParams.lang ? defaultShouldRevalidate : false;

export default function LanguageFrame({ loaderData }: Route.ComponentProps) {
  return (
    <Frame lang={loaderData.lang} supportEmail={loaderData.supportEmail}>
      <Outlet />
    </Frame>
  );
}

/** A page's loader failed (a listing not found, the API down): the error inside the frame. */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const { lang } = useParams();
  const frame = useRouteLoaderData<typeof loader>('routes/lang');
  // The frame's own loader failed (/fr/…): the root's error page, without the frame.
  if (!isLang(lang) || !frame) return <ErrorView error={error} lang={isLang(lang) ? lang : 'ar'} />;
  return (
    <Frame lang={lang} supportEmail={frame.supportEmail}>
      <ErrorView error={error} lang={lang} />
    </Frame>
  );
}

function Frame({ lang, supportEmail, children }: { lang: Lang; supportEmail?: string; children: ReactNode }) {
  // One live connection per tab for a signed-in customer (W2.5); drivers use the app (W-D6).
  const liveFor = useSessionStore(s => s.status === 'signedIn' && s.user?.role !== 'courier');
  useLiveAccount(liveFor);
  const { pathname } = useLocation();
  const parts = frameFor(pathname);
  useFocusHeadingAfterMove(pathname);
  // Under 1024 px: room at the very bottom for the bottom bar, or for a listing's own buy bar. A courier
  // has neither (W7.4: no bottom bar, and the notice instead of a listing).
  const courier = useIsCourier();
  const bottomRoom = !courier && (parts.bottomNav || parts.buyBarRoom);
  return (
    <I18nextProvider i18n={i18nFor(lang)}>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <LoadingBar />
        <TopBar />
        {parts.homeHeader && <HomeHeader />}
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          <CourierGate>{children}</CourierGate>
        </main>
        {parts.footer && <Footer supportEmail={supportEmail} />}
        {bottomRoom && <div aria-hidden data-testid="bottom-room" className="h-24 shrink-0 lg:hidden" />}
        {parts.bottomNav && <BottomNav />}
      </div>
      <ChatButton />
      <SidebarMenu />
      <TermsGate />
      <Toast />
    </I18nextProvider>
  );
}

/**
 * After a move to another page inside the website, the focus goes to the new page's h1, so a keyboard
 * or screen-reader user starts there and hears its title (DESIGN.md §7). Not when the page first opens
 * (the browser starts at the top), and not when only the choices change (?sort=…, typing a search).
 * Nor when the new page has already put the focus somewhere inside itself (the phone's search page
 * focuses its field): the page knows best where the person goes next.
 */
function useFocusHeadingAfterMove(pathname: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const main = document.getElementById('main');
    const active = document.activeElement;
    if (main && active && active !== main && main.contains(active)) return;
    const heading = document.querySelector<HTMLElement>('h1');
    const target = heading ?? main;
    if (!target) return;
    if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }, [pathname]);
}
