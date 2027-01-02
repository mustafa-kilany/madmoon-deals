// A badge beside a title sits in the middle of the line, not at its top (the owner's iPhone, 2027-01-02: "Live" was
// higher than "Live Auction"). The auction's own page: auctionBidding.test.tsx.

import { cleanup, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui';
import { AuctionsScreen } from '@/features/auctions/screens/AuctionsScreen';
import { DeliveryStatus } from '@/features/courier/screens/DeliveryStatus';
import { changeLanguage } from '@/i18n';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn() }),
}));
jest.mock('@/features/catalog/hooks/useCatalog', () => ({
  useCatalogMeta: () => ({ categories: [], isLoading: true, isError: false, refetch: jest.fn() }),
}));
// The grid's list ships code Jest can't read; React Native's own shows the same cards.
jest.mock('@shopify/flash-list', () => ({ FlashList: jest.requireActual('react-native').FlatList }));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));

beforeAll(() => changeLanguage('en'));
afterEach(cleanup);

/** Every class that says where in its row or column the badge sits: two of them would fight. */
const place = (label: string | RegExp) =>
  screen.getByText(label).parent!.props.className.match(/self-\w+/g);

test('Live, on the Auctions page', async () => {
  await render(
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
    >
      <AuctionsScreen />
    </SafeAreaProvider>,
  );
  expect(place('Live')).toEqual(['self-center']);
});

test('a delivery’s state, beside its number', async () => {
  await render(<DeliveryStatus status="to_pickup" />);
  expect(place(/\w/)).toEqual(['self-center']);
});

test('on its own in a column it still doesn’t stretch across', async () => {
  await render(<Badge label="Sold" />);
  expect(place('Sold')).toEqual(['self-start']);
});
