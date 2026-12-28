// @vitest-environment jsdom
// The new-terms prompt (PLAN.md W4.5): who is asked (a signed-in customer on another version, never a
// guest or a courier), the documents inside it, accepting and its error. The browser test
// (e2e/terms-prompt.spec.ts) checks it blocks real pages, stays accepted and logs out.
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@app/lib/types';
import { LEGAL_VERSION, legalDocs } from '@app/legal';
import { ApiError } from '~/api/client';
import { makeQueryClient, queryKeys } from '~/api/queryClient';
import { useSessionStore } from '~/stores/session';
import { renderIn, wordsIn } from '~/test/render';
import { TermsGate, needsNewTerms } from './TermsGate';

const acceptTerms = vi.fn<(version: string) => Promise<User>>();
vi.mock('./api', () => ({ acceptTerms: (version: string) => acceptTerms(version) }));

const en = wordsIn('en');
const ar = wordsIn('ar');

const rania = { id: 'u1', name: 'Rania', email: 'rania@example.com', avatarUrl: '', verified: false, cityId: 'amman', method: 'email', termsVersion: '2000-01-01' } as User;
const signIn = (user: User) => useSessionStore.setState({ status: 'signedIn', user, hint: null });

beforeEach(() => {
  useSessionStore.setState({ status: 'guest', user: null, hint: null });
  acceptTerms.mockReset();
});

afterEach(cleanup);

describe('who is asked', () => {
  it('a signed-in customer on an older version, or on none', () => {
    expect(needsNewTerms(rania)).toBe(true);
    expect(needsNewTerms({ ...rania, termsVersion: undefined })).toBe(true);
    expect(needsNewTerms({ ...rania, termsVersion: LEGAL_VERSION })).toBe(false);
    expect(needsNewTerms({ ...rania, role: 'courier' })).toBe(false);
    expect(needsNewTerms(null)).toBe(false);
  });

  it('never someone who accepted newer terms than this page knows: they could not get past it', () => {
    expect(needsNewTerms({ ...rania, termsVersion: '2999-01-01' })).toBe(false);
  });

  it('draws nothing for a guest, while unknown, for a courier or on the current terms', () => {
    for (const state of [
      { status: 'guest' as const, user: null },
      { status: 'unknown' as const, user: null },
      { status: 'signedIn' as const, user: { ...rania, role: 'courier' as const } },
      { status: 'signedIn' as const, user: { ...rania, termsVersion: LEGAL_VERSION } },
    ]) {
      useSessionStore.setState({ ...state, hint: null });
      renderIn('en', <TermsGate />);
      expect(screen.queryByRole('dialog')).toBeNull();
      cleanup();
    }
  });
});

describe('the prompt', () => {
  it('asks with the app’s words, in Arabic too, and starts at its title', () => {
    signIn(rania);
    renderIn('ar', <TermsGate />);
    const dialog = screen.getByRole('dialog', { name: ar('legal.updateTitle') });
    expect(dialog.textContent).toContain(ar('legal.updateBody'));
    for (const name of [ar('legal.terms'), ar('legal.privacy'), ar('legal.accept'), ar('sidebar.logOut')]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: ar('legal.updateTitle') }));
  });

  it('opens a document inside it, and Back returns to its button', async () => {
    signIn(rania);
    renderIn('en', <TermsGate />);
    await userEvent.click(screen.getByRole('button', { name: en('legal.privacy') }));
    expect(screen.getByRole('dialog', { name: legalDocs.privacy.title.en })).toBeTruthy();
    expect(screen.getByText(legalDocs.privacy.sections[0]!.title.en)).toBeTruthy();
    expect(screen.queryByRole('button', { name: en('legal.accept') })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: en('common.back') }));
    expect(screen.getByRole('dialog', { name: en('legal.updateTitle') })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: en('legal.privacy') }));
  });

  it('accepting sends the current version, and the person on it closes the prompt', async () => {
    signIn(rania);
    const accepted = { ...rania, termsVersion: LEGAL_VERSION };
    acceptTerms.mockResolvedValue(accepted);
    const client = makeQueryClient();
    renderIn('en', <TermsGate />, { client });
    await userEvent.click(screen.getByRole('button', { name: en('legal.accept') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(acceptTerms).toHaveBeenCalledWith(LEGAL_VERSION);
    expect(useSessionStore.getState().user?.termsVersion).toBe(LEGAL_VERSION);
    expect(client.getQueryData(queryKeys.me)).toEqual(accepted);
  });

  it('a failed accept says why inside the prompt, which stays', async () => {
    signIn(rania);
    acceptTerms.mockRejectedValue(new ApiError('NETWORK'));
    renderIn('en', <TermsGate />);
    await userEvent.click(screen.getByRole('button', { name: en('legal.accept') }));
    expect((await screen.findByRole('alert')).textContent).toBe(en('errors.NETWORK'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    await act(async () => {});
  });
});
