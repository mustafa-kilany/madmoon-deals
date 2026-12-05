// The language pill of the app's Home header ("EN" / "عربي"), as a link to the same page in the other
// language, with its choices (lib/frame.ts otherLanguagePath): /ar/c/mobiles?sort=price_asc ↔
// /en/c/mobiles?sort=price_asc. The app switches its language in place; a website has two addresses.
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useWordsLang } from '~/hooks/useLang';
import { otherLanguagePath } from '~/lib/frame';

export function LanguagePill() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { pathname, search } = useLocation();
  const other = lang === 'ar' ? 'en' : 'ar';
  return (
    <Link
      to={otherLanguagePath(lang, pathname, search)}
      hrefLang={other}
      aria-label={t('language.toggleLabel')}
      className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand-lightgray px-3 font-sans-bold text-sm text-brand-espresso hover:bg-brand-muted"
    >
      <span lang={other}>{t('language.toggle')}</span>
    </Link>
  );
}
