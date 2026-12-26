// Checkout's delivery details: the exact place the buyer shares is sent with
// the order, saved with the address, and used again without asking. It goes
// when the address becomes another place, or when the buyer removes it.

import { QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSessionStore } from '@/features/auth/sessionStore';
import {
  forgetDelivery,
  loadDelivery,
  saveDelivery,
} from '@/features/checkout/savedDelivery';
import { CheckoutScreen } from '@/features/checkout/screens/CheckoutScreen';
import { changeLanguage } from '@/i18n';
import { lastOrderDelivery, spotFor, validSpot } from '@/lib/delivery';
import { storage } from '@/lib/storage';
import type { DeliveryDetails } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import { demoAccount } from '@/services/mock/users';
import { mockOrdersService as orders } from '@/services/orders/mock';
import { queryClient } from '@/services/queryClient';

jest.mock('@/config', () => {
  const { config } = jest.requireActual('@/config');
  return { config: { ...config, mockLatencyMs: 0 } };
});
jest.mock('@/lib/secureScreen', () => ({ useSecureScreen: jest.fn() }));
jest.mock('@/services/orders', () => ({
  ordersService: jest.requireActual('@/services/orders/mock').mockOrdersService,
}));
jest.mock('@/services/catalog', () => ({
  catalogService: jest.requireActual('@/services/catalog/mock')
    .mockCatalogService,
}));
const mockLocate = jest.fn();
jest.mock('@/features/location/useLocate', () => ({
  ...jest.requireActual('@/features/location/useLocate'),
  locate: () => mockLocate(),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ canGoBack: () => true, goBack: jest.fn() }),
}));

const SALT = { lat: 32.039, lng: 35.727 };
const details: DeliveryDetails = {
  name: 'Ahmad',
  phone: '0791234567',
  cityId: 'salt',
  address: 'Mecca St, Building 12',
  spot: SALT,
};
const timeout = { timeout: 4000 };

describe('the exact place', () => {
  const shared = { spot: SALT, cityId: 'salt', address: 'Mecca St' };
  const at = (address: string, cityId = 'salt') =>
    spotFor(shared, { address, cityId });

  it('stays while the address is the same place', () => {
    expect(at('Mecca St')).toEqual(SALT);
    expect(at('Building 12, mecca street, 3rd floor')).toEqual(SALT);
    // Shared before any street was known: whatever is typed describes it.
    expect(
      spotFor({ ...shared, address: '' }, { cityId: 'salt', address: 'Any St' }),
    ).toEqual(SALT);
  });

  it('goes with another street or area, so the driver is not sent to the old one', () => {
    expect(at('Rainbow St')).toBeUndefined();
    expect(at('')).toBeUndefined();
    expect(at('Mecca St', 'irbid')).toBeUndefined();
    const full = { ...shared, address: 'شارع مكة، بناية 12، الطابق 3' };
    const now = (address: string) => spotFor(full, { cityId: 'salt', address });
    expect(now('شارع مكة، عمارة 12، الطابق 3، قرب المسجد')).toEqual(SALT);
    expect(now('شارع الرينبو، بناية 7، الطابق 2')).toBeUndefined();
    expect(spotFor(undefined, details)).toBeUndefined();
  });

  it('is only ever a place in Jordan, to about a metre', () => {
    expect(validSpot({ lat: 31.9876543, lng: 35.8412345 })).toEqual({
      lat: 31.98765,
      lng: 35.84123,
    });
    for (const bad of [null, 'x', { lat: '31' }, { lat: NaN, lng: 35 }, { lat: 48.8, lng: 2.3 }])
      expect(validSpot(bad)).toBeUndefined();
  });

  it('comes from the last order that still has its address', () => {
    const wiped = { ...details, address: '', phone: '' };
    expect(
      lastOrderDelivery([{ delivery: wiped }, { delivery: details }]),
    ).toEqual(details);
    expect(lastOrderDelivery([])).toEqual({});
    expect(lastOrderDelivery(undefined)).toEqual({});
  });
});

describe('saved on the phone', () => {
  it('for each account alone, and gone with it', () => {
    storage.set('checkout.lastDelivery', JSON.stringify(details)); // the old shared copy
    expect(loadDelivery('u1')).toEqual({});
    expect(storage.getString('checkout.lastDelivery')).toBeUndefined();
    saveDelivery('u1', details);
    expect(loadDelivery('u1')).toEqual(details);
    expect(loadDelivery('u2')).toEqual({});
    forgetDelivery('u1');
    expect(loadDelivery('u1')).toEqual({});
  });
});

describe('CheckoutScreen', () => {
  const userId = demoAccount.id;
  const replace = jest.fn();
  beforeAll(async () => {
    await changeLanguage('en');
    queryClient.setDefaultOptions({
      ...queryClient.getDefaultOptions(),
      mutations: { gcTime: 0 },
    });
  });
  beforeEach(() => {
    useSessionStore.setState({
      user: { ...demoAccount, card: { brand: 'Visa', last4: '4242' } },
    });
    forgetDelivery(userId);
    replace.mockClear();
    mockLocate.mockReset();
  });
  afterEach(async () => {
    await cleanup();
    queryClient.clear();
    jest.restoreAllMocks();
  });
  const show = (itemId: string) =>
    render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <QueryClientProvider client={queryClient}>
          <CheckoutScreen
            {...({
              route: { key: 'Checkout', name: 'Checkout', params: { itemId } },
              navigation: { replace, goBack: jest.fn() },
            } as unknown as RootScreenProps<'Checkout'>)}
          />
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
  const pay = async () => {
    const create = jest.spyOn(orders, 'createOrder');
    await fireEvent.press(screen.getByRole('button', { name: /^Pay/ }));
    await waitFor(() => expect(replace).toHaveBeenCalled(), timeout);
    return create.mock.calls[0]![0].delivery;
  };

  it('shared once, it is sent, saved, and used by the next order without asking', async () => {
    jest.spyOn(orders, 'getMyOrders').mockResolvedValue([]);
    mockLocate.mockResolvedValue({ ...SALT, accuracy: 12 });
    await show('furniture-1');
    await fireEvent.press(await screen.findByText('Use my location', {}, timeout));
    expect(await screen.findByTestId('delivery-spot', {}, timeout)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('delivery-phone'), '0791234567');
    expect((await pay()).spot).toEqual(SALT);
    expect(loadDelivery(userId).spot).toEqual(SALT);

    await cleanup();
    queryClient.clear();
    jest.restoreAllMocks();
    replace.mockClear();
    mockLocate.mockClear();
    await show('furniture-2');
    expect(await screen.findByTestId('delivery-spot', {}, timeout)).toBeTruthy();
    expect(screen.queryByText('Use my location')).toBeNull();
    expect((await pay()).spot).toEqual(SALT);
    expect(mockLocate).not.toHaveBeenCalled();
  }, 20_000);

  it('a new phone takes it from the last order', async () => {
    jest
      .spyOn(orders, 'getMyOrders')
      .mockResolvedValue([{ delivery: details }] as never);
    await show('furniture-3');
    expect(await screen.findByTestId('delivery-spot', {}, timeout)).toBeTruthy();
    expect(screen.getByDisplayValue(details.address)).toBeTruthy();
    expect(screen.queryByText('Use my location')).toBeNull();
  }, 15_000);

  it('removed, or with another street typed, it is not sent', async () => {
    saveDelivery(userId, details);
    await show('furniture-3');
    await screen.findByTestId('delivery-spot', {}, timeout);
    await fireEvent.changeText(screen.getByTestId('delivery-address'), 'Rainbow St 5');
    expect(screen.queryByTestId('delivery-spot')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('delivery-address'), details.address);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Remove the exact location' }),
    );
    expect(screen.queryByTestId('delivery-spot')).toBeNull();
    expect((await pay()).spot).toBeUndefined();
    expect(loadDelivery(userId).spot).toBeUndefined();
  }, 15_000);
});
