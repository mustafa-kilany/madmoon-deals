// Who is signed in (PATTERNS.md §5), like the app's frontend/src/features/auth/sessionStore.ts. The
// session itself is the API's cookie, which no script can read (W1.2), so in the browser `GET /me`
// decides: until it answers, `status` is 'unknown' (never show "Sign in" to someone who is signed in).
//
// Only a hint is kept in this browser (id, name, picture, role, verified: no email), so the frame can
// show the name as soon as the page starts. `/me` is the truth.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@app/lib/types';
import { ApiError, api, setSignedOutHandler } from '~/api/client';
import { getQueryClient, queryKeys, removePrivateQueries } from '~/api/queryClient';
import { useFavoritesStore } from './favorites';
import { browserStorage, keptStore } from './persist';

export type SessionStatus = 'unknown' | 'guest' | 'signedIn';
export type SessionHint = Pick<User, 'id' | 'name' | 'avatarUrl' | 'role' | 'verified'>;

type SessionState = {
  status: SessionStatus;
  /** null until /me answers, and for a guest. */
  user: User | null;
  /** Kept in this browser: who was signed in last time. */
  hint: SessionHint | null;
  /** After signing in (the answer's `user`; W4.1) or when /me answers. */
  signIn: (user: User) => void;
  setUser: (user: User) => void;
  /** Log-out, or the API said the session is over (401): everything private goes. */
  signOut: (options?: { leaving?: boolean }) => void;
  /**
   * Signed out on the way Home (hooks/useLogOut.ts): the signed-in page still showing until Home arrives
   * (routes/account-only.tsx) shows nothing instead of sending the person to sign-in.
   */
  leaving: boolean;
  /** Home has arrived, or the move didn't happen. */
  doneLeaving: () => void;
};

/**
 * What this browser keeps for one person outside the stores, by key prefix (PATTERNS.md §11): it goes at
 * every sign-out (log-out, a deleted account, a 401), whichever page is open. Features take their key from
 * here, so this store never imports a feature.
 */
export const PRIVATE_KEYS = {
  /** The sell form's place and pickup (address, phone), per person (features/sell/form.ts). */
  sellPickup: 'madmoon-sell-pickup:',
  /** The checkout's delivery details from last time, per person (features/checkout/delivery.ts). */
  lastDelivery: 'madmoon-last-delivery:',
} as const;

function forgetPrivateKeys() {
  try {
    const prefixes = Object.values(PRIVATE_KEYS);
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '');
    for (const key of keys) if (prefixes.some(prefix => key.startsWith(prefix))) localStorage.removeItem(key);
  } catch {
    // No storage (the server, or switched off): nothing kept.
  }
}

const hintOf = ({ id, name, avatarUrl, role, verified }: User): SessionHint => ({ id, name, avatarUrl, role, verified });

export const useSessionStore = create<SessionState>()(
  persist(
    set => ({
      status: 'unknown',
      user: null,
      hint: null,
      leaving: false,
      signIn: user => {
        getQueryClient().setQueryData(queryKeys.me, user);
        set({ status: 'signedIn', user, hint: hintOf(user), leaving: false });
      },
      setUser: user => set({ user, hint: hintOf(user) }),
      signOut: options => {
        removePrivateQueries(getQueryClient());
        useFavoritesStore.getState().clear();
        forgetPrivateKeys();
        set({ status: 'guest', user: null, hint: null, leaving: options?.leaving ?? false });
      },
      doneLeaving: () => set({ leaving: false }),
    }),
    {
      name: 'session',
      storage: browserStorage,
      skipHydration: true,
      partialize: state => ({ hint: state.hint }),
    },
  ),
);

keptStore(useSessionStore.persist.rehydrate);

// A signed-in call answered 401 (client.ts): the session ended elsewhere (log-out on another device,
// a password reset, the account deleted or suspended).
setSignedOutHandler(() => {
  if (useSessionStore.getState().status !== 'guest') useSessionStore.getState().signOut();
});

/** In the browser, once, when the page starts: ask the API who this is. */
export async function startSession(): Promise<void> {
  try {
    useSessionStore.getState().signIn(await api.get<User>('/me'));
  } catch (error) {
    // 401: a guest (client.ts has already signed out). Anything else (no connection): stay 'unknown',
    // and the next signed-in call or page start tries again.
    if (error instanceof ApiError && error.code === 'UNAUTHORIZED') useSessionStore.getState().signOut();
  }
}

export const useUser = () => useSessionStore(s => s.user);
export const useSessionStatus = () => useSessionStore(s => s.status);
