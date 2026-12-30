// Photos of items: they fade in instead of popping up, a card used again never shows the last item's photo,
// and the item page opens with the card's photo instead of an empty square (the owner's iPhone, 2026-12-29).

import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Image, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProductCard } from '@/components/ProductCard';
import { ProductGrid } from '@/components/ProductGrid';
import { useListings, usePreloadRefurbished } from '@/features/catalog/hooks/useCatalog';
import { ProductScreen } from '@/features/catalog/screens/ProductScreen';
import { changeLanguage } from '@/i18n';
import { emptyFilters } from '@/lib/browsing';
import type { Item } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import { mockCatalogService as catalog } from '@/services/catalog/mock';
import { queryClient } from '@/services/queryClient';

jest.mock('@/config', () => {
  const { config } = jest.requireActual('@/config');
  return { config: { ...config, mockLatencyMs: 0 } };
});
jest.mock('@/services/catalog', () => ({
  catalogService: jest.requireActual('@/services/catalog/mock').mockCatalogService,
}));
// Reanimated's stand-in forgets a value at every render; the app's keeps it.
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual('react');
  const mock = jest.requireActual('react-native-reanimated/mock');
  return { ...mock, useSharedValue: (value: unknown) => useRef({ value }).current };
});
// FlashList doesn't run in tests: this one hands over what it was given.
let mockList: { onViewableItemsChanged: (now: { viewableItems: { index: number }[] }) => void };
jest.mock('@shopify/flash-list', () => ({
  FlashList: (props: typeof mockList) => {
    mockList = props;
    return null;
  },
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ canGoBack: () => true, goBack: jest.fn(), navigate: jest.fn() }),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const wrap = (ui: ReactElement) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  </SafeAreaProvider>
);
const photo = () => {
  const { source, style } = screen.getByTestId('photo').props;
  return { uri: [source].flat()[0].uri, opacity: StyleSheet.flatten(style).opacity };
};

let a: Item;
let b: Item;
beforeAll(async () => {
  await changeLanguage('en');
  a = { ...(await catalog.getItem('furniture-1')), imageUrl: 'https://photos.test/a_400.jpg' };
  b = { ...a, id: 'another', imageUrl: 'https://photos.test/b_400.jpg' };
});
afterEach(async () => {
  await cleanup();
  queryClient.clear();
  jest.restoreAllMocks();
});

test('a photo is invisible until it is here, and a card used again starts afresh', async () => {
  const card = await render(wrap(<ProductCard item={a} />));
  expect(photo()).toEqual({ uri: a.imageUrl, opacity: 0 });
  await fireEvent(screen.getByTestId('photo'), 'load');
  await card.rerender(wrap(<ProductCard item={{ ...a }} />));
  expect(photo()).toEqual({ uri: a.imageUrl, opacity: 1 });

  await card.rerender(wrap(<ProductCard item={b} />)); // the list gives the card to another item
  expect(photo()).toEqual({ uri: b.imageUrl, opacity: 0 });
  await card.rerender(wrap(<ProductCard item={a} />)); // and back: this one is on the phone already
  expect(photo()).toEqual({ uri: a.imageUrl, opacity: 1 });
});

const page = (id: string) => (
  <ProductScreen
    route={{ params: { itemId: id } } as RootScreenProps<'Product'>['route']}
    navigation={{ goBack: jest.fn() } as unknown as RootScreenProps<'Product'>['navigation']}
  />
);

test('the item page opens at once with what the card had, its small photo under the big one', async () => {
  const item = { ...a, imageUrls: ['https://photos.test/a.jpg', 'https://photos.test/a2.jpg'] };
  jest.spyOn(catalog, 'searchListings').mockResolvedValue({ items: [item], total: 1, nextCursor: null } as never);
  let arrive = (_: Item) => {};
  jest.spyOn(catalog, 'getItem').mockReturnValue(new Promise(resolve => { arrive = resolve; }));
  const List = () => {
    useListings({ format: 'all', sort: 'recommended', filters: emptyFilters() });
    return null;
  };
  const app = await render(wrap(<List />));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));

  await app.rerender(wrap(page(item.id))); // the server hasn't answered yet
  expect(photo().uri).toBe('https://photos.test/a.jpg');
  expect(screen.getByTestId('photo-behind', { includeHiddenElements: true }).props.source).toMatchObject({ uri: a.imageUrl });

  await fireEvent.press(screen.getByLabelText('Photo 2')); // the open photo stays until the next is here
  expect(photo()).toEqual({ uri: 'https://photos.test/a2.jpg', opacity: 0 });
  expect(screen.getByTestId('photo-behind', { includeHiddenElements: true }).props.source).toMatchObject({ uri: 'https://photos.test/a.jpg' });
  arrive(item);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
});

test('a listing that is gone still says so, although a list has it', async () => {
  const { ApiError } = jest.requireActual('@/services/api/errors');
  jest.spyOn(catalog, 'searchListings').mockResolvedValue({ items: [a], total: 1, nextCursor: null } as never);
  jest.spyOn(catalog, 'getItem').mockRejectedValue(new ApiError('NOT_FOUND', 'gone', 404));
  queryClient.setQueryData(['items', 'listings', {}], { pages: [{ items: [a] }], pageParams: [null] });
  await render(wrap(page(a.id)));
  await waitFor(() => expect(screen.getByText('This listing is no longer available.')).toBeTruthy(), { timeout: 5000 });
  expect(screen.queryByTestId('photo')).toBeNull();
});

test('Home fetches the photos on the Refurbished page’s first screen', async () => {
  const items = Array.from({ length: 9 }, (_, i) => ({ ...a, id: 'r' + i, imageUrl: 'https://photos.test/r' + i + '.jpg' }));
  jest.spyOn(catalog, 'searchListings').mockResolvedValue({ items, total: 9, nextCursor: null } as never);
  const prefetch = jest.spyOn(Image, 'prefetch').mockRejectedValue(new Error('no signal')); // must not matter
  const Home = () => {
    usePreloadRefurbished(true);
    return null;
  };
  await render(wrap(<Home />));
  await waitFor(() => expect(prefetch.mock.calls.map(([uri]) => uri)).toEqual(items.slice(0, 6).map(i => i.imageUrl)));
});

test('a list fetches the photos you are scrolling towards: more when fast, none when still or going up', async () => {
  const items = Array.from({ length: 60 }, (_, i) => ({ ...a, id: 's' + i, imageUrl: 'https://photos.test/s' + i + '.jpg' }));
  const prefetch = jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
  let now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  await render(wrap(<ProductGrid items={items} />));
  /** `last` is the last card on the screen; gives the numbers of the photos asked for. */
  const scrollTo = (last: number, afterMs: number) => {
    now += afterMs;
    prefetch.mockClear();
    mockList.onViewableItemsChanged({ viewableItems: [last - 3, last - 2, last - 1, last].map(index => ({ index })) });
    return prefetch.mock.calls.map(([uri]) => Number(uri.match(/s(\d+)\.jpg/)![1]));
  };
  expect(scrollTo(3, 0)).toEqual([]); // just opened: only what is on the screen
  expect(scrollTo(5, 2000)).toEqual([6, 7, 8, 9]); // slowly down: two rows
  expect(scrollTo(11, 1000)).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20]); // faster: more
  expect(scrollTo(31, 500)).toHaveLength(12); // a fling: never more than six rows
  expect(scrollTo(31, 1000)).toEqual([]); // standing still
  expect(scrollTo(21, 500)).toEqual([]); // back up
  expect(scrollTo(59, 500)).toEqual([]); // the end of the list
});
