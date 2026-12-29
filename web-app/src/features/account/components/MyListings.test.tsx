// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@app/lib/types';
import { makeQueryClient, queryKeys } from '~/api/queryClient';
import { renderIn } from '~/test/render';
import { MyListings } from './MyListings';

const item = (overrides: Partial<Item> = {}) =>
  ({ id: 'kids-9', title: { ar: 'دراجة', en: 'Bike' }, imageUrl: 'https://cdn.example/bike.jpg', priceFils: 25_000, status: 'active', ...overrides }) as Item;

function renderListings(items: Item[]) {
  const client = makeQueryClient();
  client.setQueryData(queryKeys.myListings, items);
  return renderIn('en', <MyListings />, { client });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('My listings', () => {
  it('each opens its listing, named by its title, with Sold on a sold one', () => {
    renderListings([item(), item({ id: 'kids-8', title: { ar: 'سرير', en: 'Cot' }, status: 'sold' })]);
    expect(screen.getByRole('link', { name: 'Bike' }).getAttribute('href')).toBe('/en/listing/kids-9');
    expect(screen.getByRole('link', { name: 'Cot' }).textContent).toContain('Sold');
  });

  it('a photo that fails to load shows the box icon instead, and the link keeps its name', () => {
    const { container } = renderListings([item()]);
    act(() => {
      container.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg[data-icon="Box"]')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Bike' })).toBeTruthy();
  });

  it('a photo that failed before React started shows the box icon too; one that loaded stays', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    const broken = renderListings([item()]);
    expect(broken.container.querySelector('img')).toBeNull();
    expect(broken.container.querySelector('svg[data-icon="Box"]')).toBeTruthy();
    broken.unmount();
    width.mockReturnValue(400);
    const loaded = renderListings([item()]);
    expect(loaded.container.querySelector('img')).toBeTruthy();
  });

  it('none: the app’s line', () => {
    renderListings([]);
    expect(screen.getByText('No listings yet.')).toBeTruthy();
  });
});
