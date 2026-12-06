// Log out: tell the API (POST /auth/logout, which clears the session cookie), forget the visitor here
// (useSessionStore().signOut: saved items, the hint, private queries), then go Home. One copy for the
// side menu (W3.1), the sign-in pages (W4.1) and the account page (W4.4). A failed request still signs
// out here: the cookie ends with the session on the server anyway.
import { useNavigate } from 'react-router';
import { api } from '~/api/client';
import { urls } from '~/lib/urls';
import { useSessionStore } from '~/stores/session';

export function useLogOut(): (lang: 'ar' | 'en') => Promise<void> {
  const navigate = useNavigate();
  const signOut = useSessionStore(s => s.signOut);
  return async lang => {
    await api.post<void>('/auth/logout').catch(() => {});
    signOut();
    void navigate(urls.home(lang));
  };
}
