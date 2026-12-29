// Not found and errors (DESIGN.md §6.23, the board's frame contract §4.10): the mark, one line, and
// "Go to the home page"; 404 says web.notFound, 503 (the API can't be reached, api/loadPublic.ts) says
// web.serverDown with Try again, anything else common.loadError. Inside the frame when the frame itself
// is fine (routes/lang.tsx), on its own when it isn't (root.tsx). The page's one h1 is the line. A 404
// (a withdrawn listing, a mistyped address) also has the search field (PLAN.md W3.6), on a phone and a
// computer: Enter opens the search page with what was typed.
import { I18nextProvider } from 'react-i18next';
import { isRouteErrorResponse, Link, useLocation, useNavigate } from 'react-router';
import markUrl from '@app-assets/logo/madmoon-mark.svg?url';
import { SearchField } from '~/components/ListingBrowser';
import type { Lang } from '~/i18n';
import { i18nFor } from '~/i18n';
import { urls } from '~/lib/urls';

export const errorStatus = (error: unknown) => (isRouteErrorResponse(error) ? error.status : 500);

export function ErrorView({ error, lang }: { error: unknown; lang: Lang }) {
  // The words directly: the language frame may be what failed.
  const i18n = i18nFor(lang);
  const { t } = i18n;
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const status = errorStatus(error);
  const message = status === 404 ? t('web.notFound') : status === 503 ? t('web.serverDown') : t('common.loadError');
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center gap-4 px-5 py-10 text-center">
      <title>{t('common.appName')}</title>
      <meta name="robots" content="noindex" />
      <img src={markUrl} alt={t('common.appName')} width={64} height={64} className="rounded-2xl" />
      <h1 className="font-heading-bold text-lg text-brand-espresso">{message}</h1>
      {status === 404 && (
        // Its own words provider: outside the frame (root.tsx) there is none.
        <I18nextProvider i18n={i18n}>
          <SearchField
            className="w-full"
            label={t('search.label')}
            placeholder={t('home.searchPlaceholder')}
            value=""
            onChange={() => {}}
            onSubmit={q => {
              if (q.trim()) void navigate(urls.search(lang, q.trim()));
            }}
            submitOnBlur={false}
          />
        </I18nextProvider>
      )}
      {status === 503 && (
        <Link reloadDocument to={pathname + search} className="inline-flex min-h-11 items-center rounded-xl px-3 font-sans-semibold text-brand-primary-text hover:underline">
          {t('common.retry')}
        </Link>
      )}
      <Link
        to={urls.home(lang)}
        className="inline-flex min-h-11 items-center rounded-xl bg-brand-primary-text px-5 py-3 font-sans-bold text-brand-on-primary hover:brightness-95 active:scale-[0.98]"
      >
        {t('web.goHome')}
      </Link>
    </div>
  );
}
