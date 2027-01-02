// The auction screen's own amount: anything that isn't a bid at or above the
// minimum (letters, nothing, too low) says the minimum required bid, never
// another message; a good amount is sent.

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuctionBiddingScreen } from '@/features/auctions/screens/AuctionBiddingScreen';
import { leaveAuth } from '@/features/auth/authFlow';
import { useSessionStore } from '@/features/auth/sessionStore';
import { usePlaceBid } from '@/features/offers/hooks/useNegotiation';
import { changeLanguage } from '@/i18n';
import type { Item } from '@/lib/types';
import { navigationRef } from '@/navigation/navigationRef';
import type { RootScreenProps } from '@/navigation/types';
import { demoAccount } from '@/services/mock/users';
import { toast } from '@/store/toastStore';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useIsFocused: () => true,
}));
jest.mock('@/features/auctions/hooks/useLiveAuction', () => ({
  useLiveAuction: () => ({ connected: true, reconnecting: false }),
}));
jest.mock('@/features/catalog/hooks/useCatalog', () => ({ useItem: jest.fn() }));
jest.mock('@/features/catalog/hooks/useSimilarItems', () => ({ useSimilarItems: () => ({ items: [] }) }));
jest.mock('@/features/offers/hooks/useNegotiation', () => ({
  useBids: () => ({ data: [], isLoading: false }),
  usePlaceBid: jest.fn(),
}));
jest.mock('@/features/auth/hooks/useRequireAuth', () => ({ useRequireAuth: () => jest.fn() }));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));
jest.mock('@/components/ItemRail', () => ({ ItemRail: () => null }));

const name = (en: string) => ({ ar: en, en });
const item = {
  id: 'auction-1',
  title: name('Camera'),
  seller: name('Seller'),
  sellerId: 'user-seller',
  condition: 'good',
  description: 'Two lenses and the box, bought new last year, no scratches.',
  imageUrl: 'https://example.com/a.jpg',
  priceFils: 100_000,
  status: 'active',
  auction: { endsAt: Date.now() + 3_600_000, incrementFils: 1000, bidCount: 0 },
} as unknown as Item;

const mutate = jest.fn();
const errors = jest.spyOn(toast, 'error').mockImplementation(() => {});

beforeEach(async () => {
  await changeLanguage('en');
  useSessionStore.setState({ user: { ...demoAccount } });
  mutate.mockClear();
  errors.mockClear();
  jest.requireMock('@/features/catalog/hooks/useCatalog').useItem.mockReturnValue({
    data: item,
    isLoading: false,
  });
  (usePlaceBid as jest.Mock).mockReturnValue({ mutate, isPending: false });
});
afterEach(cleanup);

const open = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
    >
      <AuctionBiddingScreen
        {...({ route: { params: { itemId: item.id } }, navigation: {} } as unknown as RootScreenProps<'AuctionBidding'>)}
      />
    </SafeAreaProvider>,
  );
const bid = async (text: string) => {
  await open();
  await fireEvent.changeText(screen.getByPlaceholderText('101'), text);
  await fireEvent.press(screen.getByText('Place Bid'));
};

test.each(['abc', '', '50'])('"%s" asks for the minimum bid', async text => {
  await bid(text);
  expect(errors).toHaveBeenCalledTimes(1);
  expect(errors.mock.calls[0][0]).toMatch(/^Minimum required bid: /);
  expect(errors.mock.calls[0][0]).toContain('101');
  expect(mutate).not.toHaveBeenCalled();
});

test('what the seller wrote can be read before bidding: under Place Bid, above the bids', async () => {
  await open();
  const page = JSON.stringify(screen.toJSON());
  const at = (words: string) => page.indexOf(words);
  expect(at('Two lenses and the box')).toBeGreaterThan(at('Place Bid'));
  expect(at('Two lenses and the box')).toBeLessThan(at('Bid History'));
});

test('a bid at the minimum is sent', async () => {
  await bid('101');
  expect(errors).not.toHaveBeenCalled();
  expect(mutate).toHaveBeenCalledWith({ itemId: item.id, amountFils: 101_000 }, expect.anything());
});

describe('a guest', () => {
  const openPage = jest.spyOn(navigationRef, 'navigate').mockImplementation(() => {});
  beforeEach(() => {
    openPage.mockClear();
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
    useSessionStore.setState({ user: null });
  });

  // Whatever is in the box: logging in comes first.
  test.each(['150', '', '50'])('"%s": Place Bid opens the log in and sign up page, and no bid is sent', async text => {
    await bid(text);
    expect(openPage).toHaveBeenCalledWith('Auth');
    expect(mutate).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  test('once in, the amount is still there, and it is sent only when they press Place Bid again', async () => {
    await bid('150');
    await act(async () => {
      useSessionStore.setState({ user: { ...demoAccount } });
      leaveAuth();
    });
    expect(screen.getByDisplayValue('150')).toBeTruthy();
    expect(mutate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Place Bid'));
    expect(mutate).toHaveBeenCalledWith({ itemId: item.id, amountFils: 150_000 }, expect.anything());
  });
});

test('"Live" is level with the page’s title', async () => {
  await open();
  expect(screen.getByText('Live').parent!.props.className.match(/self-\w+/g)).toEqual(['self-center']);
});
