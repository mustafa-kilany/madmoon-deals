// The sign-in forms' checks, the app's own rules (frontend/src/features/auth/screens/EmailAuthScreen.tsx's
// zod schemas and ResetPasswordScreen.tsx): a name of 2 or more, a valid email, a password of 8 or more
// that isn't on the common list (the app's lib/commonPasswords.ts, which the server uses too). Each
// answer is the app's `validation.*` key, turned into words by useFieldError. The server checks again.
import type appEn from '@app/i18n/en.json';
import { isCommonPassword } from '@app/lib/commonPasswords';

export type ValidationKey = `validation.${keyof typeof appEn.validation}`;
export type CredentialField = 'name' | 'email' | 'password';
export type FieldErrors<F extends string> = Partial<Record<F, ValidationKey>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;

export const emailValid = (email: string) => EMAIL.test(email.trim());
export const codeValid = (code: string) => CODE.test(code.trim());

/** A new password: 8 or more, not a common one. */
export function newPasswordError(password: string): ValidationKey | undefined {
  if (password.length < 8) return 'validation.passwordShort';
  if (isCommonPassword(password)) return 'validation.passwordCommon';
  return undefined;
}

export function credentialErrors(
  values: { name: string; email: string; password: string },
  mode: 'signup' | 'login',
): FieldErrors<CredentialField> {
  const errors: FieldErrors<CredentialField> = {};
  if (mode === 'signup' && values.name.trim().length < 2) errors.name = 'validation.nameRequired';
  if (!emailValid(values.email)) errors.email = 'validation.emailInvalid';
  const password = mode === 'signup' ? newPasswordError(values.password) : values.password ? undefined : 'validation.passwordRequired';
  if (password) errors.password = password;
  return errors;
}

export function resetErrors(values: { code: string; password: string }): FieldErrors<'code' | 'password'> {
  const errors: FieldErrors<'code' | 'password'> = {};
  if (!codeValid(values.code)) errors.code = 'validation.codeInvalid';
  const password = newPasswordError(values.password);
  if (password) errors.password = password;
  return errors;
}
