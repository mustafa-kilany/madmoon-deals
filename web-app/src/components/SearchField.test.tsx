// @vitest-environment jsdom
// W3.3's search field (ListingBrowser.tsx): Enter submits what was typed; leaving the field submits it
// too (the search page keeps a recent search), unless submitOnBlur is off (the 404 page's search,
// components/frame/ErrorView.tsx, which opens the search page only on Enter). The 404 itself is checked
// in the browser (e2e/seo.spec.ts: a withdrawn listing's page).
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderIn } from '~/test/render';
import { SearchField } from './ListingBrowser';

afterEach(cleanup);

const field = (submitOnBlur?: boolean) => {
  const onSubmit = vi.fn();
  renderIn('en', <SearchField label="Search" placeholder="Find" value="" onChange={() => {}} onSubmit={onSubmit} submitOnBlur={submitOnBlur} />);
  const input = screen.getByRole('searchbox', { name: 'Search' });
  fireEvent.change(input, { target: { value: 'train' } });
  return { input, onSubmit };
};

describe('SearchField', () => {
  it('Enter and leaving the field both submit, by default', () => {
    const { input, onSubmit } = field();
    fireEvent.blur(input);
    expect(onSubmit).toHaveBeenCalledWith('train');
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('submitOnBlur off: only Enter submits', () => {
    const { input, onSubmit } = field(false);
    fireEvent.blur(input);
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).toHaveBeenCalledWith('train');
  });
});
