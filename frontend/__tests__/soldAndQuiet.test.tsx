// What the app does about listings that end by themselves (backend selling/listingEnd.ts): opening your
// own listing tells the server you still sell it, so it isn't taken down as quiet; one that sold is gone
// from Saved, and Home's heart stops counting it.

import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSessionStore } from '@/features/auth/sessionStore';
import { ProductScreen } from '@/features/catalog/screens/ProductScreen';
import { SavedScreen } from '@/features/favorites/screens/SavedScreen';
import { useFavoritesStore } from '@/features/favorites/store';
import { changeLanguage } from '@/i18n';
import type { RootScreenProps } from '@/navigation/types';
import { mockCatalogService as catalog } from '@/services/catalog/mock';
import { demoAccount } from '@/services/mock/users';
import { queryClient } from '@/services/queryClient';

jest.mock('@/config', () => {
  const { config } = jest.requireActual('@/config');
  return { config: { ...config, mockLatencyMs: 0 } };
});
jest.mock('@/services/catalog', () => ({
  catalogService: jest.requireActual('@/services/catalog/mock')
    .mockCatalogService,
}));
// The grid's list ships code Jest can't read; React Native's own shows the same cards.
jest.mock('@shopify/flash-list', () => ({
  FlashList: jest.requireActual('react-native').FlatList,
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    canGoBack: () => true,
    goBack: jest.fn(),
    navigate: jest.fn(),
  }),
}));

const timeout = { timeout: 4000 };
const navigation = { navigate: jest.fn(), goBack: jest.fn() };
const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );

beforeAll(() => changeLanguage('en'));
afterEach(async () => {
  await cleanup();
  queryClient.clear();
  jest.restoreAllMocks();
  useFavoritesStore.getState().clear();
});

describe('opening a listing', () => {
  const open = async (as: 'the seller' | 'a buyer') => {
    const item = await catalog.getItem('furniture-1');
    useSessionStore.setState({
      user: { ...demoAccount, id: as === 'the seller' ? item.sellerId : 'a-buyer' },
    });
    const visit = jest.spyOn(catalog, 'recordView').mockResolvedValue(undefined);
    await show(
      <ProductScreen
        {...({
          route: { key: 'Product', name: 'Product', params: { itemId: item.id } },
          navigation,
        } as unknown as RootScreenProps<'Product'>)}
      />,
    );
    await screen.findAllByText(item.title.en, {}, timeout);
    return visit;
  };

  it('your own: the server hears you still sell it', async () => {
    const visit = await open('the seller');
    await waitFor(() => expect(visit).toHaveBeenCalledWith('furniture-1'), timeout);
  });

  it('someone else’s: not counted here (the tap that opened it was)', async () => {
    expect(await open('a buyer')).not.toHaveBeenCalled();
  });
});

it('Saved forgets a listing that sold', async () => {
  const kept = await catalog.getItem('furniture-1');
  useSessionStore.setState({ user: { ...demoAccount } });
  useFavoritesStore.setState({ ids: ['sold-and-deleted', kept.id] });
  await show(
    <SavedScreen
      {...({
        route: { key: 'Saved', name: 'Saved' },
        navigation,
      } as unknown as RootScreenProps<'Saved'>)}
    />,
  );
  await screen.findAllByText(kept.title.en, {}, timeout);
  await waitFor(
    () => expect(useFavoritesStore.getState().ids).toEqual([kept.id]),
    timeout,
  );
});
