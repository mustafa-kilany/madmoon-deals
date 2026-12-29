// @vitest-environment jsdom
// Button's aria-describedby (W6.1): a button that's off says why, through a line beside it, for screen
// readers too. The rest of Button: kit.test.tsx.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderIn } from '~/test/render';
import { Button } from './Button';

afterEach(cleanup);

describe('Button aria-describedby', () => {
  it('ties the button to the line that explains it', () => {
    renderIn('en', <><Button label="Publish" disabled aria-describedby="why" /><p id="why">Still needed: photos.</p></>);
    const button = screen.getByRole('button', { name: 'Publish' });
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe('why');
  });

  it('has none unless given', () => {
    renderIn('en', <Button label="Publish" />);
    expect(screen.getByRole('button', { name: 'Publish' }).hasAttribute('aria-describedby')).toBe(false);
  });
});
