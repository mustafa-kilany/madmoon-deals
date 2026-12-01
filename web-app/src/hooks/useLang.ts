import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { defaultLang, isLang, type Lang } from '~/i18n';

/** The page's language, from the address (/ar/…, /en/…); Arabic when there is none. */
export function useLang(): Lang {
  const { lang } = useParams();
  return isLang(lang) ? lang : defaultLang;
}

/** The language of the words around this piece (the language frame's i18next), for the kit's pieces. */
export function useWordsLang(): Lang {
  const { i18n } = useTranslation();
  return isLang(i18n.language) ? i18n.language : defaultLang;
}
