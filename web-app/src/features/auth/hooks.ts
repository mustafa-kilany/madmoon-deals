// The sign-in calls as TanStack Query mutations, like the app's frontend/src/features/auth/hooks/useAccount.ts,
// and the way out of the sign-in pages (the app's leaveAuth): signed in, the session store gets the
// answer's user (it also fills ['me']), the app's welcome toast shows, and the page goes on to `next`,
// checked by lib/safeNext.ts, in place of the sign-in page.
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useNavigationType } from 'react-router';
import type { User } from '@app/lib/types';
import { useLang } from '~/hooks/useLang';
import { safeNext } from '~/lib/safeNext';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';
import { forgotPassword, logIn, resetPassword, sendOtp, signUp } from './api';

/**
 * `finish(user)` after a form signs in. And someone already signed in who opens a sign-in page goes on
 * to `next` too; coming to it by Back, they go on back past it, so Back never gets stuck on these pages.
 */
export function useLeaveAuth(next: string | null | undefined): (user: User) => void {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const lang = useLang();
  const signIn = useSessionStore(s => s.signIn);
  const status = useSessionStore(s => s.status);
  const finished = useRef(false);
  const target = safeNext(next, lang);

  useEffect(() => {
    if (status !== 'signedIn' || finished.current) return;
    finished.current = true;
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (navigationType === 'POP' && idx > 0) void navigate(-1);
    else void navigate(target, { replace: true });
  }, [status, navigationType, navigate, target]);

  return user => {
    finished.current = true;
    signIn(user);
    toast.success(t('auth.welcome', { name: user.name }));
    void navigate(target, { replace: true });
  };
}

export const useSendOtp = () => useMutation({ mutationFn: sendOtp });
export const useForgotPassword = () => useMutation({ mutationFn: forgotPassword });

export function useSignUpWithEmail(finish: (user: User) => void) {
  return useMutation({ mutationFn: signUp, onSuccess: answer => finish(answer.user) });
}

export function useLogInWithEmail(finish: (user: User) => void) {
  return useMutation({ mutationFn: logIn, onSuccess: answer => finish(answer.user) });
}

export function useResetPassword(finish: (user: User) => void) {
  return useMutation({ mutationFn: resetPassword, onSuccess: answer => finish(answer.user) });
}
