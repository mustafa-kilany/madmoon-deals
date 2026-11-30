// W1.5 (web-app/PLAN.md, SECURITY_PLAN S12.5): after the bank's card check or Sanad, a person who
// started on the customer website goes back to it, not to a "go back to the app" page.
//
// There is no free "return to" address anywhere: the start only records "web-ar" or "web-en", and
// the way back is always WEB_ORIGIN + a fixed page built here + ids from our own database. Nothing a
// visitor sends can point it at another site.
import type { Request } from 'express';
import { env } from '../env';
import { fromWebsite } from '../modules/auth/webSession';

export type Lang = 'ar' | 'en';
export type WebReturn = `web-${Lang}`;

/** At the start: "web-ar" / "web-en" when the request comes from the website, else undefined (the phone). */
export function webReturnFor(req: Request): WebReturn | undefined {
  if (!fromWebsite(req)) return undefined;
  const lang = (req.body as { lang?: unknown } | undefined)?.lang === 'en' ? 'en' : 'ar';
  return `web-${lang}`;
}

/** On the way back: the website's language, if this marker is one of ours and the website is set up. */
export function websiteLang(marker: unknown): Lang | undefined {
  if (!env.WEB_ORIGIN) return undefined;
  return marker === 'web-ar' ? 'ar' : marker === 'web-en' ? 'en' : undefined;
}

/** An address on the website. `path` is built by the caller from fixed text and our own ids. */
export const websitePage = (lang: Lang, path: string) => `${env.WEB_ORIGIN}/${lang}${path}`;
