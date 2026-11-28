// Words on the website: the phone app's own files (frontend/src/i18n), so both say the same thing,
// plus the words only the website needs (src/i18n/*.json, under the key "web"). Every key goes in
// both languages: i18n.test.ts checks it. Same i18next version and settings as the app, so {{count}}
// and plurals work the same.
import { createInstance, type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import appAr from '@app/i18n/ar.json';
import appEn from '@app/i18n/en.json';
import webAr from './i18n/ar.json';
import webEn from './i18n/en.json';

export const languages = ['ar', 'en'] as const;
export type Lang = (typeof languages)[number];
export const defaultLang: Lang = 'ar';

export const isLang = (value: string | undefined): value is Lang => languages.includes(value as Lang);
export const dirOf = (lang: Lang) => (lang === 'ar' ? 'rtl' : 'ltr');

export const resources = {
  ar: { translation: { ...appAr, web: webAr } },
  en: { translation: { ...appEn, web: webEn } },
} as const;

// One instance per language, made once. Each page is in one language (its address says which), so
// the server never has to switch a shared instance between two visitors' requests.
const instances = new Map<Lang, I18n>();

export function i18nFor(lang: Lang): I18n {
  let instance = instances.get(lang);
  if (!instance) {
    instance = createInstance();
    void instance.use(initReactI18next).init({
      resources,
      lng: lang,
      fallbackLng: 'en',
      interpolation: { escapeValue: false }, // React escapes already
      initAsync: false,
    });
    instances.set(lang, instance);
  }
  return instance;
}
