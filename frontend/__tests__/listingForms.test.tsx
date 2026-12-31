// The Sell and Edit forms: Publish / Save wait until everything required is
// filled in and passes the listing rules, each field says what is wrong once
// the seller has been there, and a line by the button lists what's missing.

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useCategories,
  useCategoryFilters,
  useCheckTestCertificate,
  useCities,
  useCreateListing,
  useItem,
  useUpdateListing,
  useWithdrawListing,
} from '@/features/catalog/hooks/useCatalog';
import { AddListingScreen } from '@/features/listings/screens/AddListingScreen';
import { EditListingScreen } from '@/features/listings/screens/EditListingScreen';
import { pickListingPhotos } from '@/features/auth/photoCapture';
import { changeLanguage } from '@/i18n';
import type { Item } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';

jest.mock('@/features/catalog/hooks/useCatalog', () => ({
  useCategories: jest.fn(),
  useCategoryFilters: jest.fn(),
  useCities: jest.fn(),
  useCreateListing: jest.fn(),
  useCheckTestCertificate: jest.fn(),
  useItem: jest.fn(),
  useUpdateListing: jest.fn(),
  useWithdrawListing: jest.fn(),
}));
jest.mock('@/features/auth/photoCapture', () => ({
  pickListingPhotos: jest.fn(async () => [
    { uri: 'file:///photo.jpg', type: 'image/jpeg', name: 'photo.jpg' },
  ]),
  pickCertificatePhoto: jest.fn(async () => ({
    uri: 'file:///report.jpg',
    type: 'image/jpeg',
    name: 'report.jpg',
  })),
}));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));
jest.mock('@/components/CityPicker', () => ({ CityPicker: () => null }));
// The brand / model lists open a sheet; here the seller just types.
jest.mock('@/components/SearchablePicker', () => {
  const { TextInput: Input } = jest.requireActual('react-native');
  return {
    SearchablePicker: (props: {
      label: string;
      value: string;
      onChange: (v: string) => void;
    }) => (
      <Input
        testID={`picker-${props.label}`}
        value={props.value}
        onChangeText={props.onChange}
      />
    ),
  };
});

const name = (en: string) => ({ ar: en, en });
const filters = {
  furniture: {
    types: [{ id: 'sofas', name: name('Sofas'), brands: ['IKEA'] }],
    brands: ['IKEA'],
  },
  mobiles: {
    types: [
      {
        id: 'phones',
        name: name('Phones'),
        brands: ['Samsung'],
        requiresTestCertificate: true,
      },
      { id: 'tablets', name: name('Tablets'), brands: ['Samsung'] },
    ],
    brands: ['Samsung'],
  },
};
const createMutate = jest.fn();
const updateMutate = jest.fn();
const checkMutate = jest.fn();

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const wrap = (node: React.ReactNode) =>
  render(<SafeAreaProvider initialMetrics={metrics}>{node}</SafeAreaProvider>);

const props = <T extends 'AddListing' | 'EditListing'>(
  name_: T,
  params?: object,
) =>
  ({
    route: { key: name_, name: name_, params },
    navigation: { goBack: jest.fn(), pop: jest.fn() },
  } as unknown as RootScreenProps<T>);

const DESCRIPTION =
  'A solid three seat sofa, light grey fabric, no stains, smoke free home, pickup only.';

beforeEach(async () => {
  await changeLanguage('en');
  createMutate.mockReset();
  updateMutate.mockReset();
  checkMutate.mockReset();
  jest.mocked(useCategories).mockReturnValue({
    data: [
      { id: 'furniture', name: name('Furniture'), icon: 'Sofa' },
      { id: 'mobiles', name: name('Mobiles'), icon: 'Smartphone' },
    ],
    isLoading: false,
  } as never);
  jest
    .mocked(useCategoryFilters)
    .mockReturnValue({ data: filters, isLoading: false } as never);
  jest.mocked(useCities).mockReturnValue({
    data: [{ id: 'amman', name: name('Amman') }],
    isLoading: false,
  } as never);
  jest
    .mocked(useCreateListing)
    .mockReturnValue({ mutate: createMutate, isPending: false } as never);
  jest.mocked(useCheckTestCertificate).mockReturnValue({
    mutate: checkMutate,
    reset: jest.fn(),
    isPending: false,
    error: null,
  } as never);
  jest
    .mocked(useUpdateListing)
    .mockReturnValue({ mutate: updateMutate, isPending: false } as never);
  jest
    .mocked(useWithdrawListing)
    .mockReturnValue({ mutate: jest.fn(), isPending: false } as never);
});
afterEach(cleanup);

const type = async (testID: string, text: string) => {
  const input = screen.getByTestId(testID);
  await fireEvent.changeText(input, text);
  await fireEvent(input, 'blur');
};
const publish = () => screen.getByTestId('listing-publish');
const stillNeeded = () => screen.queryByTestId('still-needed');

/** Everything a sofa at a fixed price needs, but the fields left out. */
async function fillSofa(skip: string[] = []) {
  await wrap(<AddListingScreen {...props('AddListing')} />);
  if (!skip.includes('photo'))
    await fireEvent.press(screen.getByLabelText('Add Photo'));
  const fields: Record<string, [string, string]> = {
    title: ['listing-title', 'Grey three seat sofa'],
    description: ['listing-description', DESCRIPTION],
    address: ['listing-pickup-address', 'Wasfi Al-Tal St, building 40'],
    phone: ['listing-pickup-phone', '0795550123'],
    price: ['listing-price', '120'],
  };
  for (const [key, [id, text]] of Object.entries(fields))
    if (!skip.includes(key)) await type(id, text);
}

describe('Sell form: Publish waits for a complete form', () => {
  it('is disabled on an empty form and lists everything missing', async () => {
    await wrap(<AddListingScreen {...props('AddListing')} />);
    expect(publish()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: a photo, a title, a description of 10+ words, the pickup street and building, the pickup phone, a price.',
    );
    // Nothing touched yet: no red messages.
    expect(screen.queryByText('Enter a title.')).toBeNull();
  });

  it('takes several photos at once, up to five in all', async () => {
    const some = (n: number, from: number) =>
      Array.from({ length: n }, (_, i) => ({
        uri: `file:///${from + i}.jpg`,
        mimeType: 'image/jpeg',
        fileName: 'a.jpg',
      }));
    await wrap(<AddListingScreen {...props('AddListing')} />);
    jest.mocked(pickListingPhotos).mockResolvedValueOnce(some(3, 0));
    await fireEvent.press(screen.getByLabelText('Add Photo'));
    expect(pickListingPhotos).toHaveBeenLastCalledWith(5);
    expect(screen.getAllByLabelText(/^Remove photo/)).toHaveLength(3);
    // Room for two more.
    jest.mocked(pickListingPhotos).mockResolvedValueOnce(some(2, 3));
    await fireEvent.press(screen.getByLabelText('Add Photo'));
    expect(pickListingPhotos).toHaveBeenLastCalledWith(2);
    expect(screen.getAllByLabelText(/^Remove photo/)).toHaveLength(5);
    expect(screen.queryByLabelText('Add Photo')).toBeNull();
  });

  it('is enabled when everything is filled in, and publishes it', async () => {
    await fillSofa();
    expect(publish()).toBeEnabled();
    expect(stillNeeded()).toBeNull();
    await fireEvent.press(publish());
    expect(createMutate).toHaveBeenCalledTimes(1);
    expect(createMutate.mock.calls[0][0]).toMatchObject({
      category: 'furniture',
      type: 'sofas',
      titleEn: 'Grey three seat sofa',
      priceFils: 120_000,
      saleType: 'fixed',
      pickup: { phone: '0795550123', address: 'Wasfi Al-Tal St, building 40' },
    });
  });

  it.each([
    ['photo', 'a photo'],
    ['title', 'a title'],
    ['description', 'a description of 10+ words'],
    ['address', 'the pickup street and building'],
    ['phone', 'the pickup phone'],
    ['price', 'a price'],
  ])('stays disabled without the %s', async (field, need) => {
    await fillSofa([field]);
    expect(publish()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(`Still needed: ${need}.`);
    await fireEvent.press(publish());
    expect(createMutate).not.toHaveBeenCalled();
  });

  it('a short description keeps it disabled, with the message once left', async () => {
    await fillSofa(['description']);
    await type('listing-description', 'Nice sofa, barely used.');
    expect(publish()).toBeDisabled();
    expect(
      screen.getByText('Write at least 10 words about the item.'),
    ).toBeTruthy();
  });

  it('an empty title says "Enter a title.", not the name message', async () => {
    await fillSofa(['title']);
    await type('listing-title', ' ');
    expect(screen.getByText('Enter a title.')).toBeTruthy();
    expect(screen.queryByText('Enter your name.')).toBeNull();
    expect(publish()).toBeDisabled();
  });

  it('a title stops at 100 characters, and Publish agrees', async () => {
    await fillSofa();
    expect(screen.getByTestId('listing-title')).toHaveProp('maxLength', 100);
    await type('listing-title', 'a'.repeat(100));
    expect(publish()).toBeEnabled();
    // Pasted past the limit some other way: still not publishable.
    await type('listing-title', 'a'.repeat(101));
    expect(publish()).toBeDisabled();
    expect(screen.getByText('Enter a title.')).toBeTruthy();
  });

  it('an auction needs a starting bid and a step of 0.1 JOD or more', async () => {
    await fillSofa(['price']);
    await fireEvent.press(screen.getByText('Auction'));
    expect(publish()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent('Still needed: a starting bid.');
    await type('listing-starting-bid', '50');
    expect(publish()).toBeEnabled();
    await type('listing-increment', '0.05');
    expect(publish()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: a bid increment of 0.1 JOD or more.',
    );
    expect(screen.getByText('Enter 0.1 JOD or more.')).toBeTruthy();
    await type('listing-increment', '2');
    expect(publish()).toBeEnabled();
    await fireEvent.press(publish());
    expect(createMutate.mock.calls[0][0]).toMatchObject({
      saleType: 'auction',
      priceFils: 50_000,
      incrementFils: 2_000,
    });
  });

  it('a phone needs the brand and a passing test certificate', async () => {
    await fillSofa();
    // The category Select: switch to Mobiles (Phones need a certificate).
    await fireEvent.press(screen.getByLabelText('Category'));
    await fireEvent.press(screen.getByText('Mobiles'));
    expect(publish()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: the brand, a test certificate that passes.',
    );
    await fireEvent.changeText(screen.getByTestId('picker-Brand (optional)'), 'Samsung');
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: a test certificate that passes.',
    );
    checkMutate.mockImplementation((_input: unknown, { onSuccess }: { onSuccess: (c: object) => void }) =>
      onSuccess({ id: 'cert-1', status: 'passed', problems: [], specs: ['256GB'] }),
    );
    // Under 300 JOD, a screenshot of the phone's settings is enough.
    expect(screen.getByText(/About phone/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Add the screenshot'));
    expect(checkMutate.mock.calls[0][0]).toMatchObject({
      kind: 'device_screenshot',
      brand: 'Samsung',
    });
    expect(screen.getByText('The details match')).toBeTruthy();
    expect(publish()).toBeEnabled();

    // From 300 JOD it isn't, and the form says so.
    await type('listing-price', '300');
    expect(publish()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: a certificate from a shop (from 300 JOD, and for auctions).',
    );
    await type('listing-price', '299.999');
    expect(publish()).toBeEnabled();
    await type('listing-price', '520');

    // The other kind of proof needs its own photo.
    await fireEvent.press(screen.getByTestId('proof-shop_certificate'));
    expect(screen.queryByText('The details match')).toBeNull();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: a test certificate that passes.',
    );
    await fireEvent.press(screen.getByText('Add certificate photo'));
    expect(checkMutate.mock.calls[1][0]).toMatchObject({
      kind: 'shop_certificate',
    });
    expect(publish()).toBeEnabled();

    await fireEvent.press(publish());
    expect(createMutate.mock.calls[0][0]).toMatchObject({
      testCertificateId: 'cert-1',
    });
  });

  it('the proof boxes are there for a phone, and gone for a type that needs none', async () => {
    await fillSofa();
    expect(screen.queryByText('Proof of the device')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Category'));
    await fireEvent.press(screen.getByText('Mobiles'));
    expect(screen.getByText('Proof of the device')).toBeTruthy();
    expect(screen.getByTestId('proof-device_screenshot')).toBeTruthy();
    expect(screen.getByTestId('proof-shop_certificate')).toBeTruthy();
    expect(publish()).toBeDisabled();

    await fireEvent.press(screen.getByLabelText('Item Type'));
    await fireEvent.press(screen.getByText('Tablets'));
    expect(screen.queryByText('Proof of the device')).toBeNull();
    expect(screen.queryByTestId('proof-device_screenshot')).toBeNull();
    expect(screen.queryByTestId('proof-shop_certificate')).toBeNull();
    // No proof and no brand asked for: it can go up as it is.
    expect(stillNeeded()).toBeNull();
    await fireEvent.press(publish());
    expect(createMutate.mock.calls[0][0]).toMatchObject({ type: 'tablets' });
    expect(createMutate.mock.calls[0][0].testCertificateId).toBeUndefined();
  });

  it('a photo the busy server hasn’t read yet: received, and it can be published', async () => {
    await fillSofa();
    await fireEvent.press(screen.getByLabelText('Category'));
    await fireEvent.press(screen.getByText('Mobiles'));
    await fireEvent.changeText(screen.getByTestId('picker-Brand (optional)'), 'Samsung');
    checkMutate.mockImplementation((_input: unknown, { onSuccess }: { onSuccess: (c: object) => void }) =>
      onSuccess({ id: 'cert-2', status: 'passed', problems: [], specs: [], pending: true }),
    );
    await fireEvent.press(screen.getByText('Add the screenshot'));
    expect(screen.getByText('Photo received')).toBeTruthy();
    expect(screen.getByText(/We check the photo within 24 hours/)).toBeTruthy();
    expect(screen.queryByText('The details match')).toBeNull(); // nobody has read it
    await fireEvent.press(publish());
    expect(createMutate.mock.calls[0][0]).toMatchObject({ testCertificateId: 'cert-2' });
  });

  it('a screenshot is never enough for an auction', async () => {
    await fillSofa(['price']);
    await fireEvent.press(screen.getByLabelText('Category'));
    await fireEvent.press(screen.getByText('Mobiles'));
    await fireEvent.changeText(screen.getByTestId('picker-Brand (optional)'), 'Samsung');
    expect(screen.queryByText(/for auctions, a certificate/)).toBeNull();
    await fireEvent.press(screen.getByText('Auction'));
    expect(
      screen.getByText('From 300 JOD, and for auctions, a certificate from a shop is needed.'),
    ).toBeTruthy();
  });
});

const listing: Item = {
  id: 'l1',
  category: 'furniture',
  title: name('Grey three seat sofa'),
  priceFils: 120_000,
  imageUrl: 'https://example.com/1.jpg',
  condition: 'good',
  seller: name('Sara'),
  sellerId: 'u1',
  description: DESCRIPTION,
  status: 'active',
  type: 'sofas',
  verified: false,
  location: { id: 'amman', name: name('Amman') },
  saleType: 'fixed',
} as Item;

describe('Edit form: Save follows the same rule', () => {
  beforeEach(() => {
    jest.mocked(useItem).mockReturnValue({
      data: listing,
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    } as never);
  });
  const save = () => screen.getByTestId('edit-save');

  it('is enabled as the listing is', async () => {
    await wrap(<EditListingScreen {...props('EditListing', { itemId: 'l1' })} />);
    expect(save()).toBeEnabled();
    expect(stillNeeded()).toBeNull();
  });

  it('takes several photos at once too, as many as there is room for', async () => {
    await wrap(<EditListingScreen {...props('EditListing', { itemId: 'l1' })} />);
    const had = screen.getAllByLabelText(/^Remove photo/).length;
    jest.mocked(pickListingPhotos).mockResolvedValueOnce([
      { uri: 'file:///1.jpg', mimeType: 'image/jpeg', fileName: '1.jpg' },
      { uri: 'file:///2.jpg', mimeType: 'image/jpeg', fileName: '2.jpg' },
    ]);
    await fireEvent.press(screen.getByLabelText('Add Photo'));
    expect(pickListingPhotos).toHaveBeenLastCalledWith(5 - had);
    expect(screen.getAllByLabelText(/^Remove photo/)).toHaveLength(had + 2);
  });

  // A photo's X sticks out of it by 6 points, and a scrolling row cuts off what is outside (seen on an iPhone).
  it('the photo row leaves room for the X buttons, on both forms', async () => {
    for (const form of [
      <AddListingScreen key="add" {...props('AddListing')} />,
      <EditListingScreen key="edit" {...props('EditListing', { itemId: 'l1' })} />,
    ]) {
      const view = await wrap(form);
      expect(JSON.stringify(view.toJSON())).toContain(
        '"contentContainerClassName":"pe-2 pt-2"',
      );
      await view.unmount();
    }
  });

  it('an empty title disables Save and says "Enter a title."', async () => {
    await wrap(<EditListingScreen {...props('EditListing', { itemId: 'l1' })} />);
    await fireEvent.changeText(screen.getByTestId('edit-title'), '');
    expect(save()).toBeDisabled();
    expect(screen.getByText('Enter a title.')).toBeTruthy();
    expect(screen.queryByText('Enter your name.')).toBeNull();
    expect(stillNeeded()).toHaveTextContent('Still needed: a title.');
    await fireEvent.press(save());
    expect(updateMutate).not.toHaveBeenCalled();
  });

  it('a title stops at 100 characters on the edit form too', async () => {
    await wrap(<EditListingScreen {...props('EditListing', { itemId: 'l1' })} />);
    expect(screen.getByTestId('edit-title')).toHaveProp('maxLength', 100);
    await fireEvent.changeText(screen.getByTestId('edit-title'), 'a'.repeat(101));
    expect(save()).toBeDisabled();
  });

  it('a short description or no price disables Save', async () => {
    await wrap(<EditListingScreen {...props('EditListing', { itemId: 'l1' })} />);
    await fireEvent.changeText(screen.getByTestId('edit-description'), 'Too short.');
    await fireEvent.changeText(screen.getByTestId('edit-price'), '');
    expect(save()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: a description of 10+ words, a price.',
    );
  });

  it('a half-written new pickup disables Save', async () => {
    await wrap(<EditListingScreen {...props('EditListing', { itemId: 'l1' })} />);
    const phone = screen.getByLabelText('Phone for the courier');
    await fireEvent.changeText(phone, '0795550123');
    expect(save()).toBeDisabled();
    expect(stillNeeded()).toHaveTextContent(
      'Still needed: the pickup street and building.',
    );
  });
});
