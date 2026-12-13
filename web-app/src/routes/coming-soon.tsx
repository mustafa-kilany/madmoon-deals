import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useLang } from '~/hooks/useLang';
import { i18nFor, isLang } from '~/i18n';
import { urls } from '~/lib/urls';
import type { Route } from './+types/coming-soon';

// Every address in PLAN.md §4 exists from W2.4 on, so no link is ever broken while the website is
// built. Each shows this page (not for Google: noindex) until its own task replaces it in routes.ts.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: t('common.appName') }, { name: 'robots', content: 'noindex' }];
};

export default function ComingSoon() {
  const { t } = useTranslation();
  const lang = useLang();
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="font-heading-bold text-xl">{t('common.comingSoon')}</h1>
      <Link to={urls.home(lang)} className="inline-flex min-h-11 items-center rounded-xl px-3 font-sans-semibold text-brand-primary-text hover:underline">
        {t('web.goHome')}
      </Link>
    </div>
  );
}
