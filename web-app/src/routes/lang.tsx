import { I18nextProvider, useTranslation } from 'react-i18next';
import { Link, Outlet, data, useLocation } from 'react-router';
import markUrl from '@app-assets/logo/madmoon-mark.svg?url';
import { i18nFor, isLang, type Lang } from '~/i18n';
import { useLiveAccount } from '~/api/live';
import { Toast } from '~/components/Toast';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import type { Route } from './+types/lang';

// The frame around every page in one language: the words for that language, and the header. The
// header is a placeholder until W2/W3.1 (the app's design pieces). Only /ar and /en exist.
export const loader = ({ params }: Route.LoaderArgs) => {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  return { lang: params.lang };
};

export default function LanguageFrame({ loaderData }: Route.ComponentProps) {
  // One live connection per tab for a signed-in customer (W2.5); drivers use the app (W-D6).
  const liveFor = useSessionStore(s => s.status === 'signedIn' && s.user?.role !== 'courier');
  useLiveAccount(liveFor);
  return (
    <I18nextProvider i18n={i18nFor(loaderData.lang)}>
      <Header lang={loaderData.lang} />
      <Outlet />
      <Toast />
    </I18nextProvider>
  );
}

function Header({ lang }: { lang: Lang }) {
  const { t } = useTranslation();
  const other: Lang = lang === 'ar' ? 'en' : 'ar';
  const { pathname, search } = useLocation();
  // The same page in the other language: /ar/x?y ↔ /en/x?y
  const otherPath = `/${other}${pathname.slice(lang.length + 1)}${search}`;
  return (
    <header className="border-b border-brand-border bg-brand-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3">
        <Link to={urls.home(lang)} className="flex items-center gap-3">
          <img src={markUrl} alt="" width={36} height={36} className="rounded-xl" />
          <span className="font-heading-black text-xl">{t('common.appName')}</span>
        </Link>
        <Link to={otherPath} hrefLang={other} lang={other} className="font-sans-semibold text-sm text-brand-warmgray">
          {t('web.otherLanguage')}
        </Link>
      </div>
    </header>
  );
}
