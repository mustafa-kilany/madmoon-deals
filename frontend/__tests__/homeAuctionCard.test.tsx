// Home's live auction opens from anywhere on its card, not only from Bid now (the owner's iPhone, 2027-01-02).

import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomeScreen } from '@/features/catalog/screens/HomeScreen';
import { changeLanguage } from '@/i18n';
import type { Item } from '@/lib/types';

const mockDispatch = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), dispatch: mockDispatch }),
}));
const mockAuction = {
  id: 'auction-1',
  title: { en: 'Acoustic Guitar', ar: 'غيتار' },
  seller: { en: 'Ahmad', ar: 'أحمد' },
  saleType: 'auction',
  priceFils: 85000,
  imageUrl: 'https://example.com/guitar.jpg',
  auction: { endsAt: Date.now() + 3600_000, bidCount: 3 },
} as unknown as Item;
jest.mock('@/features/catalog/hooks/useCatalog', () => ({
  useCatalogMeta: () => ({ categories: [], isLoading: false, isError: false, refetch: jest.fn() }),
  useItemsByIds: () => ({ items: [] }),
  useListings: () => ({ items: [mockAuction] }),
  useRefurbishedSummary: () => ({ total: 0, brands: [] }),
  usePreloadRefurbished: () => {},
}));
jest.mock('@/services/catalog', () => ({ catalogService: { recordView: () => Promise.resolve() } }));
jest.mock('@/features/notifications/NotificationBell', () => ({ NotificationBell: () => null }));

const metrics = { frame: { x: 0, y: 0, width: 393, height: 873 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

beforeEach(async () => {
  mockDispatch.mockClear();
  await changeLanguage('en');
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <HomeScreen />
    </SafeAreaProvider>,
  );
});
afterEach(cleanup);

test.each([
  ['the title', () => screen.getByText('Acoustic Guitar')],
  ['the label on the picture', () => screen.getByText('Hot Bid')],
  ['the current bid', () => screen.getByText('Current bid')],
  ['Bid now', () => screen.getByRole('button', { name: 'Bid now: Acoustic Guitar' })],
])('a tap on %s opens the auction, once', async (_where, part) => {
  await fireEvent.press(part());
  expect(mockDispatch).toHaveBeenCalledTimes(1);
  expect(mockDispatch.mock.calls[0][0].payload).toMatchObject({
    name: 'AuctionBidding',
    params: { itemId: 'auction-1' },
  });
});
