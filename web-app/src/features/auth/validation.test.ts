// The sign-in forms' checks are the app's (EmailAuthScreen's zod schemas, ResetPasswordScreen), with the
// app's common-password list (@app/lib/commonPasswords), and the server's VALIDATION answers that name a
// field go under that field.
import { describe, expect, it } from 'vitest';
import { ApiError } from '~/api/client';
import { apiErrorField } from './useFieldError';
import { credentialErrors, newPasswordError, resetErrors } from './validation';

const good = { name: 'Layla', email: 'layla@example.com', password: 'Olive-grove-77' };

describe('sign-up', () => {
  it('accepts a good name, email and password', () => {
    expect(credentialErrors(good, 'signup')).toEqual({});
  });

  it("refuses a short name, a bad email and a short password with the app's messages", () => {
    expect(credentialErrors({ name: ' L ', email: 'layla@', password: 'short' }, 'signup')).toEqual({
      name: 'validation.nameRequired',
      email: 'validation.emailInvalid',
      password: 'validation.passwordShort',
    });
  });

  it('refuses a common password, whatever its case and spaces', () => {
    expect(credentialErrors({ ...good, password: 'Password123' }, 'signup')).toEqual({ password: 'validation.passwordCommon' });
    expect(newPasswordError('12345678')).toBe('validation.passwordCommon');
  });
});

describe('log-in', () => {
  it('asks only for an email and some password (no name, no length rule)', () => {
    expect(credentialErrors({ name: '', email: 'layla@example.com', password: 'x' }, 'login')).toEqual({});
    expect(credentialErrors({ name: '', email: ' ', password: '' }, 'login')).toEqual({
      email: 'validation.emailInvalid',
      password: 'validation.passwordRequired',
    });
  });
});

describe('password reset', () => {
  it('wants the 6-digit code and a new password of 8 or more', () => {
    expect(resetErrors({ code: ' 123456 ', password: 'Olive-grove-77' })).toEqual({});
    expect(resetErrors({ code: '12345', password: 'short' })).toEqual({ code: 'validation.codeInvalid', password: 'validation.passwordShort' });
    expect(resetErrors({ code: '12a456', password: 'qwerty123' })).toEqual({ code: 'validation.codeInvalid', password: 'validation.passwordCommon' });
  });
});

describe("the server's errors that go under a field", () => {
  it('a VALIDATION answer names its field when it is about one', () => {
    expect(apiErrorField(new ApiError('VALIDATION', 'password: Too small'))).toBe('password');
    expect(apiErrorField(new ApiError('VALIDATION', 'Body is not valid JSON'))).toBeUndefined();
  });

  it('a wrong code goes under the code, a taken email under the email, the rest above the button', () => {
    expect(apiErrorField(new ApiError('INVALID_CODE'))).toBe('code');
    expect(apiErrorField(new ApiError('EMAIL_TAKEN'))).toBe('email');
    expect(apiErrorField(new ApiError('RATE_LIMITED', 'email: too many'))).toBeUndefined();
    expect(apiErrorField(new Error('email: x'))).toBeUndefined();
  });
});
