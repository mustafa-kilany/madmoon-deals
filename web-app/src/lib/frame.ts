// What the frame around a page shows, decided from the address alone (PLAN.md W3.1, DESIGN.md §3.3):
// pages export nothing for the frame, so pages built side by side never have to agree on anything but
// this file. frame.test.ts holds the rules.
import { isLang, type Lang } from '~/i18n';

export type FrameParts = {
  /** Phone: the app's tab bar (Home · Auctions · Sell · Chats · Account), on the four tabs only. */
  bottomNav: boolean;
  /** Every page but the ones that fill the screen with one job: chats, checkout, the sell form. */
  footer: boolean;
  /** Phone: Home's own header (menu, mark, greeting, bell, Saved, language). Home only. */
  homeHeader: boolean;
  /** Under 1024 px, 96 px at the very bottom for the page's own fixed buy bar (a listing). */
  buyBarRoom: boolean;
};

/** "/ar/c/mobiles/" → ["ar", "c", "mobiles"] */
const partsOf = (pathname: string) => pathname.split('/').filter(Boolean);

/** The address's language: its first part, when that is ar or en. */
export function langOfPath(pathname: string): Lang | undefined {
  const first = partsOf(pathname)[0];
  return isLang(first) ? first : undefined;
}

const TABS = new Set(['', 'auctions', 'chats', 'account']);
const ONE_JOB = new Set(['chats', 'checkout', 'sell']);

export function frameFor(pathname: string): FrameParts {
  const parts = partsOf(pathname);
  if (!isLang(parts[0])) return { bottomNav: false, footer: true, homeHeader: false, buyBarRoom: false };
  const rest = parts.slice(1);
  return {
    bottomNav: rest.length <= 1 && TABS.has(rest[0] ?? ''),
    footer: !ONE_JOB.has(rest[0] ?? ''),
    homeHeader: rest.length === 0,
    buyBarRoom: rest.length === 2 && rest[0] === 'listing',
  };
}

/** The same page in the other language, with its choices (/ar/x?y ↔ /en/x?y). */
export function otherLanguagePath(lang: Lang, pathname: string, search: string): string {
  const other: Lang = lang === 'ar' ? 'en' : 'ar';
  const rest = langOfPath(pathname) ? pathname.replace(/^\/[^/]+/, '') : pathname;
  return `/${other}${rest}${search}`;
}

const SIGN_IN_PAGES = new Set(['sign-in', 'email', 'reset-password']);

/** Where signing in from the side menu comes back to: this page, unless it is a sign-in page. */
export function signInNext(pathname: string, search: string): string | undefined {
  const parts = partsOf(pathname);
  if (parts[1] === 'account' && SIGN_IN_PAGES.has(parts[2] ?? '')) return undefined;
  return pathname + search;
}
