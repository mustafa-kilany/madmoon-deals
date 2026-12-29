// The new-terms window (features/legal/TermsUpdatePrompt.tsx): it blocks the app, so it may only come up for
// someone it can let through. An app installed before the terms last changed meets accounts that accepted
// newer ones (at sign-up, or on the website): asking those to accept the app's older text never ended.

import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react-native';
import { useSessionStore } from '@/features/auth/sessionStore';
import { TermsUpdatePrompt } from '@/features/legal/TermsUpdatePrompt';
import { changeLanguage } from '@/i18n';
import { LEGAL_VERSION } from '@/legal';
import { demoAccount } from '@/services/mock/users';
import { queryClient } from '@/services/queryClient';

const showFor = async (termsVersion?: string) => {
  useSessionStore.setState({ user: { ...demoAccount, termsVersion } });
  await render(
    <QueryClientProvider client={queryClient}>
      <TermsUpdatePrompt />
    </QueryClientProvider>,
  );
  const asked = !!screen.queryByTestId('terms-accept');
  await cleanup();
  return asked;
};

beforeAll(() => changeLanguage('en'));

test('asks whoever accepted older terms, or none', async () => {
  expect(await showFor('2020-01-01')).toBe(true);
  expect(await showFor(undefined)).toBe(true);
  expect(await showFor(LEGAL_VERSION)).toBe(false);
});

test('never asks someone who accepted newer terms than this app knows', async () => {
  expect(await showFor('2999-01-01')).toBe(false);
});
