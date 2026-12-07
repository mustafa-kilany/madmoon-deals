// Log out: go Home, forget the visitor here (useSessionStore().signOut: saved items, the hint, private
// queries, the private keys in this browser), then tell the API (POST /auth/logout, which clears the
// session cookie). One copy for the side menu (W3.1), the sign-in pages (W4.1) and the account page (W4.4).
// A failed request still signs out here: the cookie ends with the session on the server anyway.
//
// Home first, then sign out: signed out while a signed-in page is still showing, its layout
// (routes/account-only.tsx) would send the person to sign-in instead of Home. React Router commits a move
// in a transition, after `navigate()` has resolved, so the sign-out waits until Home is on screen: the
// address has changed (the frame's side menu, which stays) or the page that asked is gone (the account
// page). If the move didn't happen (it failed, or a page held it), the sign-out happens where we are.
// The API is told last: Home arrives signed in for a moment, and its signed-in calls must still have
// their cookie (with it gone they'd answer 401).
import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '~/api/client';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';

type Lang = 'ar' | 'en';

/** Go Home, then sign out here (no call to the API: for when the session has already ended there). */
export function useSignOutHome(): (lang: Lang) => Promise<void> {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const signOut = useSessionStore(s => s.signOut);
  const pending = useRef<{ home: string; finish: () => void } | null>(null);
  const shown = useRef(pathname);

  const finish = useCallback(() => {
    const waiting = pending.current;
    pending.current = null;
    waiting?.finish();
  }, []);

  // Home is on screen.
  useEffect(() => {
    shown.current = pathname;
    if (pending.current && pathname === pending.current.home) finish();
  }, [pathname, finish]);
  // The page that asked has been replaced by Home.
  useEffect(() => finish, [finish]);

  return async lang => {
    const home = urls.home(lang);
    const done = new Promise<void>(resolve => {
      pending.current = {
        home,
        finish: () => {
          signOut();
          resolve();
        },
      };
    });
    try {
      await navigate(home);
    } catch {
      // Signed out all the same, below.
    }
    // Didn't move (or already Home): sign out now.
    if (typeof window === 'undefined' || window.location.pathname !== home || shown.current === home) finish();
    await done;
  };
}

export function useLogOut(): (lang: Lang) => Promise<void> {
  const signOutHome = useSignOutHome();
  return async lang => {
    await signOutHome(lang);
    await api.post<void>('/auth/logout').catch(() => {});
  };
}
