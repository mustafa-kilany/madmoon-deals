// The website's footer (DESIGN.md §3.5): Google wants the terms and privacy linked from every public
// page, and people look for them at the bottom. White, a line above, small warm-grey words, in the page
// container: the mark, terms and privacy, the support email (the API's own, GET /legal, read by
// routes/lang.tsx), the language. Not on chats, checkout or the sell form (lib/frame.ts). The app store
// links come with W9.4.
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useWordsLang } from '~/hooks/useLang';
import { otherLanguagePath } from '~/lib/frame';
import { urls } from '~/lib/urls';
import { MadmoonMark } from '../MadmoonLogo';

const linkClass = 'inline-flex min-h-11 items-center rounded-lg hover:text-brand-espresso hover:underline';

export function Footer({ supportEmail }: { supportEmail?: string }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { pathname, search } = useLocation();
  const other = lang === 'ar' ? 'en' : 'ar';
  return (
    <footer className="border-t border-brand-border bg-brand-surface text-sm text-brand-warmgray">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-6 lg:flex-row lg:items-center lg:gap-8 lg:px-8">
        <Link to={urls.home(lang)} className="flex items-center gap-3 self-start rounded-xl lg:self-auto">
          <MadmoonMark size={32} />
          <span className="font-heading-black text-base text-brand-espresso">{t('common.appName')}</span>
        </Link>
        <nav aria-label={t('web.frame.footerNav')} className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-1">
          <Link to={urls.legal(lang, 'terms')} className={linkClass}>
            {t('legal.terms')}
          </Link>
          <Link to={urls.legal(lang, 'privacy')} className={linkClass}>
            {t('legal.privacy')}
          </Link>
          {supportEmail && (
            <a href={`mailto:${supportEmail}`} className={linkClass}>
              <span className="sr-only">{t('web.frame.contactUs')} </span>
              <span dir="ltr">{supportEmail}</span>
            </a>
          )}
          <Link to={otherLanguagePath(lang, pathname, search)} hrefLang={other} lang={other} className={`${linkClass} font-sans-bold`}>
            {t('web.otherLanguage')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
