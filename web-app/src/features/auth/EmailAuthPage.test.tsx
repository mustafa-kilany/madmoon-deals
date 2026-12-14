// @vitest-environment jsdom
// The email page (PLAN.md W4.1, DESIGN.md §6.9): one h1, the fields browsers and password managers can
// fill (autocomplete), the terms note with sign-up only, and the app's messages under the wrong fields,
// the first of them focused, before anything is sent (React Hook Form checks a moment after the press).
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { languages } from '~/i18n';
import { renderIn, wordsIn } from '~/test/render';
import { EmailAuthPage } from './EmailAuthPage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each(languages)('in %s', lang => {
  const t = wordsIn(lang);

  it('log-in: one h1, email and current password, the forgot-password link, no terms note', () => {
    renderIn(lang, <EmailAuthPage />, { path: `/${lang}/account/email?mode=login` });
    expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual([t('auth.logInTitle')]);
    expect(screen.getByLabelText(t('auth.email')).getAttribute('autocomplete')).toBe('email');
    expect(screen.getByLabelText(t('auth.email')).getAttribute('dir')).toBe('ltr');
    expect(screen.getByLabelText(t('auth.password')).getAttribute('autocomplete')).toBe('current-password');
    expect(screen.queryByLabelText(t('auth.fullName'))).toBeNull();
    expect(screen.getByRole('link', { name: t('auth.forgotPassword') }).getAttribute('href')).toBe(`/${lang}/account/reset-password`);
    expect(screen.queryByRole('link', { name: t('legal.terms') })).toBeNull();
  });

  it('sign-up: name, email and new password, with the terms note linking both documents', () => {
    renderIn(lang, <EmailAuthPage />, { path: `/${lang}/account/email?mode=signup` });
    expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual([t('auth.signUpTitle')]);
    expect(screen.getByLabelText(t('auth.fullName')).getAttribute('autocomplete')).toBe('name');
    expect(screen.getByLabelText(t('auth.password')).getAttribute('autocomplete')).toBe('new-password');
    expect(screen.getByRole('link', { name: t('legal.terms') }).getAttribute('href')).toBe(`/${lang}/legal/terms`);
    expect(screen.getByRole('link', { name: t('legal.privacy') }).getAttribute('href')).toBe(`/${lang}/legal/privacy`);
  });

  it("sign-up sent empty or with a common password: the app's messages, the first wrong field focused, nothing sent", async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderIn(lang, <EmailAuthPage />, { path: `/${lang}/account/email?mode=signup` });
    fireEvent.click(screen.getByRole('button', { name: t('auth.createAccount') }));
    expect(await screen.findByText(t('validation.nameRequired'))).toBeTruthy();
    expect(screen.getByText(t('validation.emailInvalid'))).toBeTruthy();
    expect(screen.getByText(t('validation.passwordShort'))).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(t('auth.fullName'))));
    expect(screen.getByLabelText(t('auth.fullName')).getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(screen.getByLabelText(t('auth.fullName')), { target: { value: 'Layla' } });
    fireEvent.change(screen.getByLabelText(t('auth.email')), { target: { value: 'layla@example.com' } });
    fireEvent.change(screen.getByLabelText(t('auth.password')), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: t('auth.createAccount') }));
    expect(await screen.findByText(t('validation.passwordCommon'))).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(t('auth.password'))));
    expect(fetch).not.toHaveBeenCalled();
  });
});
