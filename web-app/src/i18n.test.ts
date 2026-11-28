import { describe, expect, it } from 'vitest';
import webAr from './i18n/ar.json';
import webEn from './i18n/en.json';
import { dirOf, i18nFor, isLang } from './i18n';

/** Every key path in a nested strings object: "notFound", "a.b", … */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('the website words', () => {
  it('has every key in both Arabic and English', () => {
    expect(keys(webAr).sort()).toEqual(keys(webEn).sort());
  });

  it('has no empty text', () => {
    for (const [lang, file] of Object.entries({ ar: webAr, en: webEn })) {
      for (const path of keys(file)) {
        const text = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], file);
        expect(text, `${lang}: ${path}`).toEqual(expect.stringMatching(/\S/));
      }
    }
  });

  it("uses the app's words and the website's own, in the page's language", () => {
    expect(i18nFor('ar').t('common.appName')).toBe('مضمون ديلز');
    expect(i18nFor('en').t('common.appName')).toBe('Madmoon Deals');
    expect(i18nFor('ar').t('web.goHome')).toBe(webAr.goHome);
    expect(i18nFor('en').t('web.goHome')).toBe(webEn.goHome);
  });
});

describe('languages in the address', () => {
  it('knows only ar and en', () => {
    expect(isLang('ar')).toBe(true);
    expect(isLang('en')).toBe(true);
    expect(isLang('fr')).toBe(false);
    expect(isLang(undefined)).toBe(false);
  });

  it('reads Arabic right to left', () => {
    expect(dirOf('ar')).toBe('rtl');
    expect(dirOf('en')).toBe('ltr');
  });
});
