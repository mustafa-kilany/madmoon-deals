// Words on the website: the phone app's own files (frontend/src/i18n), so both say the same thing,
// plus a few words only the website needs (src/i18n). Every key goes in both languages.
// W0.3 replaces this with react-i18next and a check that both languages have every key.
import appAr from '@app/i18n/ar.json';
import appEn from '@app/i18n/en.json';
import webAr from './i18n/ar.json';
import webEn from './i18n/en.json';

export const languages = ['ar', 'en'] as const;
export type Lang = (typeof languages)[number];
export const defaultLang: Lang = 'ar';

export const isLang = (value: string | undefined): value is Lang => languages.includes(value as Lang);
export const dirOf = (lang: Lang) => (lang === 'ar' ? 'rtl' : 'ltr');

export function strings(lang: Lang) {
  return lang === 'ar' ? { ...appAr, web: webAr } : { ...appEn, web: webEn };
}
