import { Link, Outlet, data, useLocation } from 'react-router';
import markUrl from '@app-assets/logo/madmoon-mark.svg?url';
import { isLang, strings, type Lang } from '~/i18n';
import type { Route } from './+types/lang';

// The frame around every page in one language. The header is a placeholder until W2/W3.1
// (the app's design pieces); only /ar and /en exist, anything else is a 404.
export const loader = ({ params }: Route.LoaderArgs) => {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  return { lang: params.lang };
};

export default function LanguageFrame({ loaderData }: Route.ComponentProps) {
  const { lang } = loaderData;
  const t = strings(lang);
  const other: Lang = lang === 'ar' ? 'en' : 'ar';
  const { pathname, search } = useLocation();
  const otherPath = `/${other}${pathname.slice(lang.length + 1)}${search}`;
  return (
    <>
      <header className="border-b border-brand-border bg-brand-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3">
          <Link to={`/${lang}`} className="flex items-center gap-3">
            <img src={markUrl} alt="" width={36} height={36} className="rounded-xl" />
            <span className="font-heading-black text-xl">{t.common.appName}</span>
          </Link>
          <Link to={otherPath} hrefLang={other} className="font-sans-semibold text-sm text-brand-warmgray">
            {t.web.otherLanguage}
          </Link>
        </div>
      </header>
      <Outlet />
    </>
  );
}
