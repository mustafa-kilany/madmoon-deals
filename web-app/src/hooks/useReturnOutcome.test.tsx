// @vitest-environment jsdom
// Back from the bank or Sanad (W1.5): the outcome in the address is read once, an unknown value falls back,
// and the address drops it while keeping anything else. The browser tests are checkout.spec and id-verification.spec.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router';
import { useReturnOutcome } from './useReturnOutcome';

const OUTCOMES = ['verified', 'cancelled', 'failed'] as const;

function Probe() {
  const outcome = useReturnOutcome('sanad', OUTCOMES, 'failed');
  const { search } = useLocation();
  return (
    <>
      <output data-testid="outcome">{outcome ?? 'none'}</output>
      <output data-testid="search">{search}</output>
    </>
  );
}

const openAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Probe />
    </MemoryRouter>,
  );

afterEach(cleanup);

describe('useReturnOutcome', () => {
  it('reads a known outcome and takes it out of the address, keeping the rest', async () => {
    openAt('/en/account/id?sanad=verified&from=menu');
    expect(screen.getByTestId('outcome').textContent).toBe('verified');
    await screen.findByText('?from=menu');
  });

  it('an outcome it doesn’t know is the fallback', async () => {
    openAt('/en/account/id?sanad=hacked');
    expect(screen.getByTestId('outcome').textContent).toBe('failed');
    await expect.poll(() => screen.getByTestId('search').textContent).toBe('');
  });

  it('nothing in the address: no outcome, the address left alone', () => {
    openAt('/en/account/id?from=menu');
    expect(screen.getByTestId('outcome').textContent).toBe('none');
    expect(screen.getByTestId('search').textContent).toBe('?from=menu');
  });
});
