// Home's header says the app's name, whole, to guests and signed-in people alike, and the app
// opens in Arabic the first time (the owner, 2026-12-26: "Welcome to …" pushed the name off a
// phone's narrow header).

import { cleanup, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSessionStore } from '@/features/auth/sessionStore';
import { HomeScreen } from '@/features/catalog/screens/HomeScreen';
import { changeLanguage } from '@/i18n';
import { demoAccount } from '@/services/mock/users';
import { useSettingsStore } from '@/store/settingsStore';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn() }),
}));
// The header doesn't wait for the catalog: keep it loading, with no requests.
jest.mock('@/features/catalog/hooks/useCatalog', () => ({
  useCatalogMeta: () => ({ categories: [], isLoading: true, isError: false, refetch: jest.fn() }),
  useItemsByIds: () => ({ items: [] }),
  useListings: () => ({ items: [] }),
  useRefurbishedSummary: () => ({ total: 0, brands: [] }),
}));
jest.mock('@/features/notifications/NotificationBell', () => ({ NotificationBell: () => null }));

const metrics = { frame: { x: 0, y: 0, width: 393, height: 873 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <HomeScreen />
    </SafeAreaProvider>,
  );

afterEach(cleanup);

test('the first time, the app opens in Arabic', async () => {
  expect(useSettingsStore.getInitialState().lang).toBe('ar');
  await show();
  expect(screen.getByRole('header', { name: 'مضمون ديلز' })).toBeTruthy();
});

test.each([
  ['a guest', null],
  ['a signed-in person', demoAccount],
])('the header is the app’s name, with room for two lines: %s', async (_who, user) => {
  await changeLanguage('en');
  useSessionStore.setState({ user: user && { ...user } });
  await show();
  const name = screen.getByRole('header', { name: 'Madmoon Deals' });
  expect(name.props.numberOfLines).toBe(2);
  expect(screen.queryByText(/Welcome/)).toBeNull();
});
