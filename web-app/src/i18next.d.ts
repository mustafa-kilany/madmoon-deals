// Type-checks translation keys, as in the app: t('web.notFound') compiles, t('web.typo') doesn't.
import 'i18next';
import type appEn from '@app/i18n/en.json';
import type webEn from './i18n/en.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof appEn & { web: typeof webEn } };
  }
}
