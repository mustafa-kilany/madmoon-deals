// The sign-in forms' Zod schemas are the app's rules (EmailAuthScreen's schemas, ResetPasswordScreen), with
// the app's common-password list (@app/lib/commonPasswords), each tested both ways; and the server's
// VALIDATION answers that name a field go under that field.
import { describe, expect, it } from 'vitest';
import { ApiError } from '~/api/client';
import { apiErrorField } from './useFieldError';
import { codeSchema, fieldErrors, forgotSchema, logInSchema, nameSchema, resetSchema, signUpSchema } from './validation';

const good = { name: 'Layla', email: 'layla@example.com', password: 'Olive-grove-77' };

describe('sign-up', () => {
  it('accepts a good name, email and password', () => {
    expect(fieldErrors(signUpSchema, good)).toEqual({});
  });

  it("refuses a short name, a bad email and a short password with the app's messages", () => {
    expect(fieldErrors(signUpSchema, { name: ' L ', email: 'layla@', password: 'short' })).toEqual({
      name: 'validation.nameRequired',
      email: 'validation.emailInvalid',
      password: 'validation.passwordShort',
    });
  });

  it('refuses a common password, whatever its case and spaces', () => {
    expect(fieldErrors(signUpSchema, { ...good, password: 'Password123' })).toEqual({ password: 'validation.passwordCommon' });
    expect(fieldErrors(signUpSchema, { ...good, password: '12345678' })).toEqual({ password: 'validation.passwordCommon' });
  });

  it('a short common password says "too short" first', () => {
    expect(fieldErrors(signUpSchema, { ...good, password: '123456' })).toEqual({ password: 'validation.passwordShort' });
  });
});

describe('log-in', () => {
  it('asks only for an email and some password (no name, no length rule)', () => {
    expect(fieldErrors(logInSchema, { name: '', email: ' layla@example.com ', password: 'x' })).toEqual({});
  });

  it('refuses no email and no password', () => {
    expect(fieldErrors(logInSchema, { name: '', email: ' ', password: '' })).toEqual({
      email: 'validation.emailInvalid',
      password: 'validation.passwordRequired',
    });
  });
});

describe('the emailed code', () => {
  it('takes 6 digits, spaces around them allowed', () => {
    expect(fieldErrors(codeSchema, { code: ' 123456 ' })).toEqual({});
  });

  it('refuses 5 digits or a letter', () => {
    expect(fieldErrors(codeSchema, { code: '12345' })).toEqual({ code: 'validation.codeInvalid' });
    expect(fieldErrors(codeSchema, { code: '12a456' })).toEqual({ code: 'validation.codeInvalid' });
  });
});

describe('password reset', () => {
  it("the first step takes the account's email, and refuses one that isn't", () => {
    expect(fieldErrors(forgotSchema, { email: 'layla@example.com' })).toEqual({});
    expect(fieldErrors(forgotSchema, { email: 'layla.example.com' })).toEqual({ email: 'validation.emailInvalid' });
  });

  it('then wants the 6-digit code and a new password of 8 or more', () => {
    expect(fieldErrors(resetSchema, { code: ' 123456 ', password: 'Olive-grove-77' })).toEqual({});
    expect(fieldErrors(resetSchema, { code: '12345', password: 'short' })).toEqual({ code: 'validation.codeInvalid', password: 'validation.passwordShort' });
    expect(fieldErrors(resetSchema, { code: '12a456', password: 'qwerty123' })).toEqual({ code: 'validation.codeInvalid', password: 'validation.passwordCommon' });
  });
});

describe("the account page's name", () => {
  it('takes 2 letters or more, spaces around them not counted', () => {
    expect(fieldErrors(nameSchema, { name: ' Al ' })).toEqual({});
    expect(fieldErrors(nameSchema, { name: ' A  ' })).toEqual({ name: 'validation.nameRequired' });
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
