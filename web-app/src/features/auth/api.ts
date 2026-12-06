// Signing in by email (PLAN.md W4.1), like the app's frontend/src/services/auth/http.ts. From the
// website the API sets its session cookie and answers `{ user }` with no token (W1.2); the browser keeps
// the cookie by itself. Log-out is the shared hooks/useLogOut.ts.
import type { User } from '@app/lib/types';
import { api } from '~/api/client';

export type SignUpInput = { name: string; email: string; password: string; code: string };
export type LogInInput = { email: string; password: string };
export type ResetInput = { email: string; code: string; password: string };
type SignedIn = { user: User };

/** Emails a 6-digit code to the address, before sign-up. */
export const sendOtp = (input: { email: string }) => api.post<void>('/auth/send-otp', input);

/** The terms note is shown with the button (TermsNote), so pressing it accepts them (B15.8). */
export const signUp = (input: SignUpInput) => api.post<SignedIn>('/auth/signup', { ...input, acceptTerms: true });

export const logIn = (input: LogInInput) => api.post<SignedIn>('/auth/login', input);

/** Answers the same whether or not the email has an account. */
export const forgotPassword = (input: { email: string }) => api.post<void>('/auth/forgot-password', input);

/** The emailed code and a new password: signs in. */
export const resetPassword = (input: ResetInput) => api.post<SignedIn>('/auth/reset-password', input);
