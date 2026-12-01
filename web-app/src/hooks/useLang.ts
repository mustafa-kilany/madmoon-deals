import { useParams } from 'react-router';
import { defaultLang, isLang, type Lang } from '~/i18n';

/** The page's language, from the address (/ar/…, /en/…); Arabic when there is none. */
export function useLang(): Lang {
  const { lang } = useParams();
  return isLang(lang) ? lang : defaultLang;
}
