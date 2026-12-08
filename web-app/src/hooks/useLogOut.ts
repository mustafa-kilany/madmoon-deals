// Log out: end the session on the server first (POST /auth/logout, which deletes it and clears the
// cookie), then forget the visitor here (useSessionStore().signOut: saved items, the hint, private
// queries, the private keys in this browser) and go Home. One copy for the side menu (W3.1), the sign-in
// pages (W4.1) and the account page (W4.4).
//
// * The request leaves on the click itself, with `keepalive`, so it still reaches the API if the tab is
//   closed straight after. Until it does, the session is alive on the server: someone reopening the site
//   would be signed in again. So a failed request is tried once more, and if that fails too a message
//   says so (web.frame.logOutFailed: signed out on this device, the session may still be open there).
// * Signed out here before the move: the frame's signed-in calls (the bell, chats) stop at once, so none
//   is made with a cookie that's gone. A signed-in page still showing until Home arrives would send a
//   guest to sign-in (routes/account-only.tsx); `leaving` tells it to show nothing instead. It ends when
//   that page goes, or straight away if the move to Home didn't happen (a page held it, or another move
//   took its place): nothing waits on the move.
// * Already on Home: no move at all, just Home as a guest. A move to the same address would still make a
//   new location (key), and the frame closes a side menu on every new location: a menu opened just after
//   logging out would close by itself. Nothing signed-in is showing there, so nothing has to be held.
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { ApiError, api } from '~/api/client';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';

type Lang = 'ar' | 'en';

const LOGOUT_TIMEOUT_MS = 5_000;

/** POST /auth/logout, tried twice. Resolves to whether the server has ended the session. */
async function endSession(): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await api.post<void>('/auth/logout', undefined, { keepalive: true, timeoutMs: LOGOUT_TIMEOUT_MS });
      return true;
    } catch (error) {
      // No session there any more: what log-out wanted.
      if (error instanceof ApiError && error.code === 'UNAUTHORIZED') return true;
    }
  }
  return false;
}

/** Sign out here and go Home (no call to the API: for when the session has already ended there). */
export function useSignOutHome(): (lang: Lang) => Promise<void> {
  const navigate = useNavigate();
  return async lang => {
    const home = urls.home(lang);
    // /en and /en/ are both Home.
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/$/, '') === home) {
      useSessionStore.getState().signOut();
      return;
    }
    useSessionStore.getState().signOut({ leaving: true });
    try {
      await navigate(home);
    } catch {
      // Signed out all the same; the page stays.
    }
    // The move didn't happen: the signed-in page that stays sends this guest to sign-in.
    if (typeof window === 'undefined' || window.location.pathname !== home) useSessionStore.getState().doneLeaving();
  };
}

export function useLogOut(): (lang: Lang) => Promise<void> {
  const { t } = useTranslation();
  const signOutHome = useSignOutHome();
  return async lang => {
    const ended = endSession(); // on the click itself
    await signOutHome(lang);
    if (!(await ended)) toast.error(t('web.frame.logOutFailed'));
  };
}
