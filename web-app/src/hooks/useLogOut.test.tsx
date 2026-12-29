// @vitest-environment jsdom
// Logging out on Home (/en or /en/) doesn't move: a move, even to the same address, is a new location,
// which closes a side menu opened just after. Elsewhere it goes Home. The browser test is e2e/frame.spec.ts.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@app/lib/types';
import { MemoryRouter, useLocation } from 'react-router';
import { useSessionStore } from '~/stores/session';
import { useSignOutHome } from './useLogOut';

function Probe() {
  const signOutHome = useSignOutHome();
  const { pathname, key } = useLocation();
  return (
    <>
      <output data-testid="where">{`${pathname} ${key}`}</output>
      <button type="button" onClick={() => void signOutHome('en')}>
        out
      </button>
    </>
  );
}

const user = { id: 'u1', name: 'Ahmad', email: 'a@example.com', avatarUrl: '', verified: true, cityId: 'amman', method: 'email' } as User;

/** The browser's address (what the hook reads) and the router's, both at `path`. */
const openAt = (path: string) => {
  window.history.replaceState(null, '', path);
  render(
    <MemoryRouter initialEntries={[path]}>
      <Probe />
    </MemoryRouter>,
  );
  return screen.getByTestId('where').textContent;
};

beforeEach(() => {
  useSessionStore.setState({ status: 'signedIn', user, hint: null, leaving: false });
});
afterEach(cleanup);

describe('useSignOutHome', () => {
  for (const home of ['/en', '/en/']) {
    it(`on Home (${home}): signed out, no move`, async () => {
      const before = openAt(home);
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'out' })));
      expect(screen.getByTestId('where').textContent).toBe(before);
      expect(useSessionStore.getState()).toMatchObject({ status: 'guest', leaving: false });
    });
  }

  it('elsewhere: signed out and Home', async () => {
    openAt('/en/account');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'out' })));
    expect(screen.getByTestId('where').textContent).toMatch(/^\/en /);
    expect(useSessionStore.getState().status).toBe('guest');
  });
});
