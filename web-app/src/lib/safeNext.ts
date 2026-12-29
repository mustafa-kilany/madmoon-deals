// Where to go after signing in (`?next=`) comes from the address, so anyone can write it: only a page
// of this website, in one of its languages, is followed (PATTERNS.md §5, §11). Anything else goes home.
import { languages, type Lang } from '~/i18n';
import { urls } from './urls';

// Anywhere: control characters and backslashes (browsers read "\" as "/").
// eslint-disable-next-line no-control-regex
const unsafeAnywhere = /[\u0000-\u001f\u007f\\]/;
// In the path: "//" (another host), and encoded slashes, backslashes, control characters or "%"
// (decoded later, they could become any of those).
const unsafeInPath = /\/\/|%(?:2f|5c|0[0-9a-f]|1[0-9a-f]|7f|25)/i;

export function isSafeNext(next: unknown): next is string {
  if (typeof next !== 'string' || next.length > 2000 || unsafeAnywhere.test(next)) return false;
  const path = next.split(/[?#]/)[0]!;
  if (!languages.some(lang => path === `/${lang}` || path.startsWith(`/${lang}/`))) return false;
  if (unsafeInPath.test(path)) return false;
  // Read it the way a browser would: it must stay on this site, at exactly this path ("/ar/../x" moves).
  try {
    const base = 'https://madmoondeals.invalid';
    const url = new URL(next, base);
    return url.origin === base && url.pathname === path;
  } catch {
    return false;
  }
}

/** `next` when it's one of our pages, else the home page in this language. */
export const safeNext = (next: unknown, lang: Lang): string => (isSafeNext(next) ? next : urls.home(lang));
