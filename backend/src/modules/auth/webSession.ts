// The customer website's session (web-app/PLAN.md W1.2, SECURITY_PLAN S12.2). The phone keeps its
// token in the keychain and sends it as a header; a browser page can't keep a secret like that, so
// the website gets the same session as a cookie no script can read:
//
// * __Host- : only ever set by this host, over https, for the whole site, with no Domain: the
//   cookie never goes to madmoondeals.com's own server or any other subdomain.
// * HttpOnly: page scripts can't read it; Secure: https only (browsers allow it on localhost too);
//   SameSite=Lax: other sites' requests don't carry it.
// * The value is the session token itself, so the Session table decides as for the phone: log-out,
//   password reset, account deletion and suspension end it the same way.
import type { Request, Response } from 'express';
import { env } from '../../env';

export const SESSION_COOKIE = '__Host-madmoon_session';

const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' } as const;

/** A request from the customer website's pages (WEB_ORIGIN, W1.1). Phones send no Origin. */
export const fromWebsite = (req: Request) => !!env.WEB_ORIGIN && req.get('origin') === env.WEB_ORIGIN;

/** The session token in the website's cookie, if any. */
export function cookieToken(req: Request): string | undefined {
  const header = req.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === SESSION_COOKIE) return part.slice(at + 1).trim() || undefined;
  }
  return undefined;
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: env.SESSION_DAYS * 86_400_000 });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}
