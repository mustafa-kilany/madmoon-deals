// @vitest-environment jsdom
// Saved items (PLAN.md W5.1): the query in the order saved, in parts of 100; the page's states; and the
// card's Reserved and Sold badge.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, ListingPage, ListingQuery } from '@app/lib/types';
import { makeQueryClient } from '~/api/queryClient';
import { ProductCard } from '~/components/ProductCard';
import { useFavoritesStore } from '~/stores/favorites';
import { useSessionStore } from '~/stores/session';
import { useToastStore } from '~/stores/toast';
import { renderIn, wordsIn } from '~/test/render';

const searchListings = vi.fn<(query: ListingQuery) => Promise<ListingPage>>();
vi.mock('~/features/catalog/api', () => ({ searchListings: (query: ListingQuery) => searchListings(query) }));

const { IDS_PER_REQUEST, savedItemsQuery } = await import('./hooks');
const { SavedPage } = await import('./SavedPage');

const en = wordsIn('en');
const ar = wordsIn('ar');

const item = (id: string, overrides: Partial<Item> = {}): Item =>
  ({
    id,
    category: 'kids',
    title: { ar: `عنصر ${id}`, en: `Item ${id}` },
    priceFils: 20_000,
    imageUrl: 'https://cdn.example/a.jpg',
    condition: 'good',
    seller: { ar: 'سامي', en: 'Sami' },
    sellerId: 'u2',
    description: '',
    status: 'active',
    type: 'toy',
    verified: false,
    location: { id: 'amman', name: { ar: 'عمّان', en: 'Amman' }, governorate: { ar: 'عمّان', en: 'Amman' } },
    saleType: 'fixed',
    views: 0,
    ...overrides,
  }) as Item;

/** The API: the asked ids, in the asked order, each as an item (`status` for some). */
const answerWith = (status: Record<string, Item['status']> = {}) =>
  searchListings.mockImplementation(async query => ({
    items: (query.ids ?? []).map(id => item(id, { status: status[id] ?? 'active' })),
    total: query.ids?.length ?? 0,
    nextCursor: null,
  }) as unknown as ListingPage);

beforeEach(() => {
  searchListings.mockReset();
  useFavoritesStore.setState({ ids: [] });
  useSessionStore.setState({ status: 'signedIn' });
});
afterEach(cleanup);

describe('savedItemsQuery', () => {
  it('asks for nothing when nothing is saved', async () => {
    answerWith();
    await expect(makeQueryClient().fetchQuery(savedItemsQuery([]))).resolves.toEqual([]);
    expect(searchListings).not.toHaveBeenCalled();
  });

  it('asks for the ids in the order saved, reserved and sold included (format all)', async () => {
    answerWith({ b: 'sold' });
    const items = await makeQueryClient().fetchQuery(savedItemsQuery(['c', 'b', 'a']));
    expect(items.map(i => [i.id, i.status])).toEqual([['c', 'active'], ['b', 'sold'], ['a', 'active']]);
    expect(searchListings).toHaveBeenCalledWith(expect.objectContaining({ ids: ['c', 'b', 'a'], format: 'all' }));
  });

  it('asks in parts of 100 (the API’s most), keeping the order', async () => {
    answerWith();
    const ids = Array.from({ length: 2 * IDS_PER_REQUEST + 5 }, (_, n) => `kids-${n}`);
    const items = await makeQueryClient().fetchQuery(savedItemsQuery(ids));
    expect(searchListings.mock.calls.map(([q]) => q.ids?.length)).toEqual([100, 100, 5]);
    expect(items.map(i => i.id)).toEqual(ids);
  });
});

describe('SavedPage', () => {
  it('nothing saved: the app’s empty view, with a button to browse and no count', async () => {
    answerWith();
    renderIn('en', <SavedPage />, { path: '/en/saved' });
    expect(screen.getByRole('heading', { level: 1, name: en('screens.saved') })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: en('saved.emptyTitle') })).toBeTruthy();
    expect(screen.getByText(en('saved.emptyBody'))).toBeTruthy();
    expect(screen.getByRole('link', { name: en('saved.startBrowsing') }).getAttribute('href')).toBe('/en');
    expect(screen.queryByLabelText(en('web.saved.count', { count: 0 }))).toBeNull();
  });

  it('the saved cards newest first, the count in the header, a sold one marked; unsaving takes it off', async () => {
    answerWith({ 'kids-1': 'sold' });
    useFavoritesStore.setState({ ids: ['kids-2', 'kids-1'] });
    renderIn('ar', <SavedPage />, { path: '/ar/saved', client: makeQueryClient() });
    const cards = await screen.findAllByRole('article');
    expect(cards.map(card => within(card).getByRole('heading').textContent)).toEqual(['عنصر kids-2', 'عنصر kids-1']);
    expect(screen.getByLabelText(ar('web.saved.count', { count: 2 })).textContent).toBe('2');
    expect(within(cards[1]!).getByText(ar('listing.sold'))).toBeTruthy();
    expect(within(cards[0]!).queryByText(ar('listing.sold'))).toBeNull();

    await userEvent.click(within(cards[0]!).getByRole('button', { name: ar('card.removeSaved') }));
    expect(useFavoritesStore.getState().ids).toEqual(['kids-1']);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByLabelText(ar('web.saved.count', { count: 1 })).textContent).toBe('1');
  });

  it('one that sold is gone from the server: off the page, and no longer counted as saved', async () => {
    searchListings.mockImplementation(async query => ({
      items: (query.ids ?? []).filter(id => id !== 'kids-1').map(id => item(id)),
      total: 1,
      nextCursor: null,
    }) as unknown as ListingPage);
    useFavoritesStore.setState({ ids: ['kids-2', 'kids-1'] });
    renderIn('en', <SavedPage />, { path: '/en/saved', client: makeQueryClient() });
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    await waitFor(() => expect(useFavoritesStore.getState().ids).toEqual(['kids-2']));
  });

  it('the API failing: the app’s message and Try again', async () => {
    searchListings.mockRejectedValue(new Error('down'));
    useFavoritesStore.setState({ ids: ['kids-2'] });
    const client = makeQueryClient();
    client.setDefaultOptions({ queries: { retry: false } });
    renderIn('en', <SavedPage />, { path: '/en/saved', client });
    expect((await screen.findByRole('alert')).textContent).toBe(en('common.loadError'));
    answerWith();
    await userEvent.click(screen.getByRole('button', { name: en('common.retry') }));
    expect(await screen.findAllByRole('article')).toHaveLength(1);
  });
});

describe('ProductCard’s state', () => {
  it('reserved and sold show the listing page’s badge, and the link says so; active shows none', () => {
    renderIn('en', (
      <>
        <ProductCard item={item('a')} />
        <ProductCard item={item('r', { status: 'reserved' })} />
        <ProductCard item={item('s', { status: 'sold' })} />
      </>
    ));
    expect(screen.getByRole('link', { name: 'Item a' })).toBeTruthy();
    expect(within(screen.getByRole('link', { name: `Item r, ${en('listing.reserved')}` })).getByText(en('listing.reserved'))).toBeTruthy();
    expect(within(screen.getByRole('link', { name: `Item s, ${en('listing.sold')}` })).getByText(en('listing.sold'))).toBeTruthy();
    expect(screen.getAllByText(new RegExp(`^(${en('listing.reserved')}|${en('listing.sold')})$`))).toHaveLength(2);
  });
});

describe('the heart before GET /me answers', () => {
  const hint = { id: 'u1', name: 'Huda', role: 'customer', verified: false } as unknown as NonNullable<ReturnType<typeof useSessionStore.getState>['hint']>;
  const press = async () => {
    useToastStore.setState({ toasts: [] });
    renderIn('en', <ProductCard item={item('kids-0')} />);
    await userEvent.click(screen.getByRole('button', { name: en('card.save') }));
    return useToastStore.getState().toasts.map(toast => toast.message);
  };

  it('someone was signed in here (the kept hint): it saves', async () => {
    useSessionStore.setState({ status: 'unknown', hint });
    expect(await press()).toEqual([en('favorites.saved')]);
    expect(useFavoritesStore.getState().ids).toEqual(['kids-0']);
  });

  it('no hint: nothing happens, and no "please log in"', async () => {
    useSessionStore.setState({ status: 'unknown', hint: null });
    expect(await press()).toEqual([]);
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });

  it('a guest: the app’s "please log in" toast, nothing saved', async () => {
    useSessionStore.setState({ status: 'guest', hint: null });
    expect(await press()).toEqual([en('favorites.signInRequired')]);
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });
});
