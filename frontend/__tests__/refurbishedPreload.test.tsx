// The Refurbished page opens with its listings: Home has asked for them before the tap. If the two pages ever ask
// differently, the page loads again after the tap (the owner's iPhone, 2026-12-29: about 2 seconds).

import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomeScreen } from '@/features/catalog/screens/HomeScreen';
import { RefurbishedScreen } from '@/features/catalog/screens/RefurbishedScreen';
import { changeLanguage } from '@/i18n';
import { catalogService } from '@/services/catalog';
import { queryClient } from '@/services/queryClient';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@/services/catalog', () => ({
  catalogService: jest.requireActual('@/services/catalog/mock').mockCatalogService,
}));
jest.mock('@/features/notifications/NotificationBell', () => ({ NotificationBell: () => null }));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));
// FlashList doesn't run in tests: the number of cards is enough.
jest.mock('@/components/ProductGrid', () => {
  const { Text } = jest.requireActual('react-native');
  return { ProductGrid: ({ items }: { items: unknown[] }) => <Text>{'cards: ' + items.length}</Text> };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const wrap = (page: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <QueryClientProvider client={queryClient}>{page}</QueryClientProvider>
  </SafeAreaProvider>
);

afterEach(async () => {
  await cleanup();
  queryClient.clear(); // its timers would keep the tests from ending
});

test('Home has the store’s first page ready, so opening it asks for nothing', async () => {
  await changeLanguage('en');
  const search = jest.spyOn(catalogService, 'searchListings');
  const store = () => search.mock.calls.filter(([q]) => q.refurbished && q.sort === 'recommended');
  const home = await render(wrap(<HomeScreen />));
  await waitFor(() => expect(store()).toHaveLength(1), { timeout: 5000 });
  await waitFor(() => expect(queryClient.isFetching()).toBe(0), { timeout: 5000 });
  const before = search.mock.calls.length;

  await home.rerender(wrap(<RefurbishedScreen />));
  expect(screen.getByText(/^cards: [1-9]/)).toBeTruthy(); // its listings, at once
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(search.mock.calls.length).toBe(before);
});
