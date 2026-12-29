// The sign-in forms' checks as Zod schemas (W-D21, PATTERNS.md §7), the app's own rules
// (frontend/src/features/auth/screens/EmailAuthScreen.tsx's schemas and ResetPasswordScreen.tsx): a name of
// 2 or more, a valid email, a password of 8 or more that isn't on the common list (the app's
// lib/commonPasswords.ts, which the server uses too), a 6-digit code. Each message is the app's
// `validation.*` key, turned into words by useFieldError. The server checks again.
import { z } from 'zod';
import type appEn from '@app/i18n/en.json';
import { isCommonPassword } from '@app/lib/commonPasswords';

export type ValidationKey = `validation.${keyof typeof appEn.validation}`;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;

const message = (key: ValidationKey) => ({ message: key });

const email = z.string().refine(value => EMAIL.test(value.trim()), message('validation.emailInvalid'));
const code = z.string().refine(value => CODE.test(value.trim()), message('validation.codeInvalid'));
const name = z.string().refine(value => value.trim().length >= 2, message('validation.nameRequired'));
/** A new password: 8 or more, not a common one (a form shows the first: too short). */
const newPassword = z
  .string()
  .min(8, message('validation.passwordShort'))
  .refine(value => !isCommonPassword(value), message('validation.passwordCommon'));

export const logInSchema = z.object({ name: z.string(), email, password: z.string().min(1, message('validation.passwordRequired')) });
export const signUpSchema = z.object({ name, email, password: newPassword });
export const codeSchema = z.object({ code });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ code, password: newPassword });
/** The account page's name (W4.4): the server's rule is 2 to 60. */
export const nameSchema = z.object({ name });

export type CredentialValues = z.infer<typeof signUpSchema>;
export type CredentialField = keyof CredentialValues;
export type FieldErrors<F extends string> = Partial<Record<F, ValidationKey>>;

/** Each field's first message (what the form shows), for the tests and anyone checking without a form. */
export function fieldErrors<T extends z.ZodType>(schema: T, values: unknown): FieldErrors<string> {
  const result = schema.safeParse(values);
  const errors: FieldErrors<string> = {};
  if (result.success) return errors;
  for (const issue of result.error.issues) {
    const field = String(issue.path[0]);
    errors[field] ??= issue.message as ValidationKey;
  }
  return errors;
}
