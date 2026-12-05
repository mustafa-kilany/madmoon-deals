// Not found and errors (DESIGN.md §6.23, the board's frame contract §4.10): the mark, one line, and
// "Go to the home page"; 404 says web.notFound, 503 (the API can't be reached, api/loadPublic.ts) says
// web.serverDown with Try again, anything else common.loadError. Inside the frame when the frame itself
// is fine (routes/lang.tsx), on its own when it isn't (root.tsx). The page's one h1 is the line.
import { isRouteErrorResponse, Link, useLocation } from 'react-router';
import markUrl from '@app-assets/logo/madmoon-mark.svg?url';
import type { Lang } from '~/i18n';
import { i18nFor } from '~/i18n';
import { urls } from '~/lib/urls';

export const errorStatus = (error: unknown) => (isRouteErrorResponse(error) ? error.status : 500);

export function ErrorView({ error, lang }: { error: unknown; lang: Lang }) {
  // The words directly: the language frame may be what failed.
  const { t } = i18nFor(lang);
  const { pathname, search } = useLocation();
  const status = errorStatus(error);
  const message = status === 404 ? t('web.notFound') : status === 503 ? t('web.serverDown') : t('common.loadError');
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center gap-4 px-5 py-10 text-center">
      <title>{t('common.appName')}</title>
      <meta name="robots" content="noindex" />
      <img src={markUrl} alt={t('common.appName')} width={64} height={64} className="rounded-2xl" />
      <h1 className="font-heading-bold text-lg text-brand-espresso">{message}</h1>
      {status === 503 && (
        <Link reloadDocument to={pathname + search} className="inline-flex min-h-11 items-center rounded-xl px-3 font-sans-semibold text-brand-primary hover:underline">
          {t('common.retry')}
        </Link>
      )}
      <Link
        to={urls.home(lang)}
        className="inline-flex min-h-11 items-center rounded-xl bg-brand-primary px-5 py-3 font-sans-bold text-brand-on-primary hover:brightness-95 active:scale-[0.98]"
      >
        {t('web.goHome')}
      </Link>
    </div>
  );
}
