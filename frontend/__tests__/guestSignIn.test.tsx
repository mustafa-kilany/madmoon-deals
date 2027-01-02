// A guest who taps a heart or opens Saved is taken to log in or sign up, and carries on from there
// (the owner's iPhone, 2027-01-02: the heart only said "Please log in", and Saved said "Start Browsing").
// Bidding as a guest: auctionBidding.test.tsx.

import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProductCard } from '@/components/ProductCard';
import { leaveAuth, useAuthFlowStore } from '@/features/auth/authFlow';
import { useSessionStore } from '@/features/auth/sessionStore';
import { SavedScreen } from '@/features/favorites/screens/SavedScreen';
import { useFavoritesStore } from '@/features/favorites/store';
import { changeLanguage } from '@/i18n';
import { navigationRef } from '@/navigation/navigationRef';
import type { RootScreenProps } from '@/navigation/types';
import { mockCatalogService as catalog } from '@/services/catalog/mock';
import { demoAccount } from '@/services/mock/users';
import { queryClient } from '@/services/queryClient';
import { toast } from '@/store/toastStore';

jest.mock('@/services/catalog', () => ({
  catalogService: jest.requireActual('@/services/catalog/mock').mockCatalogService,
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), dispatch: jest.fn() }),
}));
// The grid's list ships code Jest can't read; React Native's own shows the same cards.
jest.mock('@shopify/flash-list', () => ({ FlashList: jest.requireActual('react-native').FlatList }));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));

const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
    >
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );
/** What logging in and signing up both end with (useFinishAuth). */
const signIn = () =>
  act(async () => {
    useSessionStore.setState({ user: { ...demoAccount } });
    leaveAuth();
  });

let openPage: jest.SpyInstance;
let info: jest.SpyInstance;
beforeEach(async () => {
  await changeLanguage('en');
  useSessionStore.setState({ user: null });
  useFavoritesStore.getState().clear();
  useAuthFlowStore.getState().setPending(null);
  jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
  jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
  openPage = jest.spyOn(navigationRef, 'navigate').mockImplementation(() => {});
  info = jest.spyOn(toast, 'info').mockImplementation(() => {});
});
afterEach(async () => {
  await cleanup();
  queryClient.clear();
  jest.restoreAllMocks();
});

describe('the heart on an item', () => {
  const tapHeart = async () => {
    const item = await catalog.getItem('furniture-1');
    await show(<ProductCard item={item} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  };

  it('a guest gets the log in and sign up page, and the item is saved once they are in', async () => {
    await tapHeart();
    expect(openPage).toHaveBeenCalledWith('Auth');
    expect(info).not.toHaveBeenCalled();
    expect(useFavoritesStore.getState().ids).toEqual([]);

    await signIn();
    expect(useFavoritesStore.getState().ids).toEqual(['furniture-1']);
  });

  it('a guest who closes that page has nothing saved, then or at a later log in', async () => {
    await tapHeart();
    useAuthFlowStore.getState().setPending(null); // the page's X
    await signIn();
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });

  it('someone logged in saves at once', async () => {
    useSessionStore.setState({ user: { ...demoAccount } });
    await tapHeart();
    expect(openPage).not.toHaveBeenCalled();
    expect(useFavoritesStore.getState().ids).toEqual(['furniture-1']);
  });
});

describe('the Saved page', () => {
  const open = () =>
    show(
      <SavedScreen
        {...({
          route: { key: 'Saved', name: 'Saved' },
          navigation: { navigate: jest.fn(), goBack: jest.fn() },
        } as unknown as RootScreenProps<'Saved'>)}
      />,
    );

  it('asks a guest to log in or sign up, then shows their list', async () => {
    await open();
    expect(screen.queryByText('Start Browsing')).toBeNull();
    await fireEvent.press(screen.getByText('Sign Up / Log In'));
    expect(openPage).toHaveBeenCalledWith('Auth');
    expect(useAuthFlowStore.getState().pending).toEqual({ name: 'Saved' });

    await signIn();
    expect(screen.queryByText('Sign Up / Log In')).toBeNull();
    expect(await screen.findByText('Start Browsing')).toBeTruthy(); // an empty list, now theirs
  });
});
