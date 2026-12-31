// What the owner's iPhone showed (screenshots, 2026-12-30): words too high in their line and the heart's number
// cut, a grey band down the edge of every page, a refurbished item's seller cut off at the card's edge, words
// passing under the clock on an item's page, a shoe as every seller's picture, dark icons on a dark box.

import { QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import { registerCSS } from 'react-native-css-interop/test';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProductCard } from '@/components/ProductCard';
import { SidebarMenu } from '@/components/SidebarMenu';
import { Heading, Ltr, Text } from '@/components/ui';
import { wordsDown } from '@/components/ui/LevelText';
import { ProductScreen } from '@/features/catalog/screens/ProductScreen';
import { changeLanguage } from '@/i18n';
import { emptyFilters } from '@/lib/browsing';
import type { Item } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import { mockCatalogService as catalog } from '@/services/catalog/mock';
import { queryClient } from '@/services/queryClient';
import { useUiStore } from '@/store/uiStore';
import { colors } from '@/theme/colors';

jest.mock('@/config', () => {
  const { config } = jest.requireActual('@/config');
  return { config: { ...config, mockLatencyMs: 0 } };
});
jest.mock('@/services/catalog', () => ({
  catalogService: jest.requireActual('@/services/catalog/mock')
    .mockCatalogService,
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    canGoBack: () => true,
    goBack: jest.fn(),
    navigate: jest.fn(),
  }),
}));
// The stand-in for the animations starts every value again at each redraw: here they are kept, as on a phone.
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  __esModule: true,
  useSharedValue: (value: unknown) =>
    jest.requireActual('react').useRef({ value }).current,
}));
// The phone in the screenshots: 390 wide, the clock in the top 47.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

const onPhone = (ui: ReactElement) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, left: 0, right: 0, bottom: 34 },
    }}
  >
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  </SafeAreaProvider>
);
const show = (ui: ReactElement) => render(onPhone(ui));
const styleOf = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as object) as Record<string, unknown>;

beforeAll(() => changeLanguage('en'));
afterEach(async () => {
  await cleanup();
  queryClient.clear();
});

describe('words sit in the middle of their line', () => {
  // Where an iPhone writes: the line's height less the part of the font below the writing line. Measured in the
  // screenshots: 6.2 of 12 in the heart, whose number was cut at the top.
  const CAIRO = { up: 1.303, down: 0.571 };
  const middle = (size: number, line: number) =>
    line / 2 + ((CAIRO.up - CAIRO.down) / 2) * size;

  it.each([
    ['the number in the heart', 10, 12],
    ['the name beside the logo', 18, 24],
    ['the price on the live auction', 18, 22.5],
  ])('%s', (_what, fontSize, lineHeight) => {
    const iPhone = lineHeight - CAIRO.down * fontSize;
    const down = wordsDown({
      fontFamily: 'Cairo-Black',
      fontSize,
      lineHeight,
    });
    expect(iPhone + down).toBeCloseTo(middle(fontSize, lineHeight), 1);
    expect(down).toBeGreaterThan(3);
  });

  it('a line with room for the font, or without a height, stays as it is; bigger letters move further', () => {
    const plex = { fontFamily: 'IBMPlexSansArabic-Bold', fontSize: 16 };
    expect(wordsDown({ ...plex, lineHeight: 24 })).toBe(0);
    expect(wordsDown({ ...plex, lineHeight: 28 })).toBe(0);
    expect(wordsDown(plex)).toBe(0);
    expect(wordsDown({ fontSize: 16, lineHeight: 10 })).toBe(0);
    expect(wordsDown({ ...plex, lineHeight: 20 }, 1.5)).toBeCloseTo(3);
  });

  it('the app’s texts move down, and take the same space on the page', async () => {
    // The phone's own letter size (Jest's phone has it at double).
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
    const line = { fontFamily: 'Cairo-Black', fontSize: 10, lineHeight: 12 };
    await render(
      <>
        <Text style={line}>1</Text>
        <Heading style={{ ...line, paddingVertical: 4, marginBottom: 8 }}>
          Name
        </Heading>
        <Ltr style={line}>4829</Ltr>
      </>,
    );
    for (const words of ['1', /4829/])
      expect(styleOf(screen.getByText(words))).toMatchObject({
        paddingTop: expect.closeTo(3.37),
        marginBottom: expect.closeTo(-3.37),
      });
    // Its own space is kept.
    expect(styleOf(screen.getByText('Name'))).toMatchObject({
      paddingTop: expect.closeTo(7.37),
      marginBottom: expect.closeTo(4.63),
    });
  });
});

it('the closed menu can’t be seen, its shadow included; open, it can', async () => {
  const view = await show(<SidebarMenu />);
  const panel = () =>
    styleOf(
      screen.getByTestId('sidebar-panel', { includeHiddenElements: true }),
    );
  expect(panel().opacity).toBe(0);
  await act(async () => useUiStore.getState().openSidebar());
  // The stand-in for the animations redraws with the page, not by itself.
  await view.rerender(onPhone(<SidebarMenu />));
  expect(panel().opacity).toBe(1);
  await act(async () => useUiStore.getState().closeSidebar());
});

describe('an item', () => {
  let phone: Item;
  beforeAll(async () => {
    const { items } = await catalog.searchListings({
      refurbished: true,
      format: 'all',
      filters: emptyFilters(),
      sort: 'recommended',
    });
    phone = items.find(i => i.saleType === 'fixed')!;
  });
  const by = () => screen.getByText(`by ${phone.seller.en}`);
  const grade = () => screen.getByText(/^Refurbished - /);

  it('refurbished: the seller is under the grade, not squeezed beside it', async () => {
    await show(<ProductCard item={phone} />);
    // The grade's row holds the grade alone.
    const row = grade().parent!.parent!;
    expect(within(row).queryByText(`by ${phone.seller.en}`)).toBeNull();
    expect(by()).toBeTruthy();
  });

  it('any other: the seller stays beside the condition', async () => {
    await show(
      <ProductCard
        item={{ ...phone, refurbished: undefined, condition: 'good' }}
      />,
    );
    const row = screen.getByText('Used - Good').parent!.parent!;
    expect(within(row).getByText(`by ${phone.seller.en}`)).toBeTruthy();
  });

  describe('its page', () => {
    const open = async () => {
      await show(
        <ProductScreen
          {...({
            route: {
              key: 'Product',
              name: 'Product',
              params: { itemId: phone.id },
            },
            navigation: { navigate: jest.fn(), goBack: jest.fn() },
          } as unknown as RootScreenProps<'Product'>)}
        />,
      );
      await screen.findByTestId('product-page', {}, { timeout: 4000 });
    };
    const scrollTo = (y: number) =>
      fireEvent.scroll(screen.getByTestId('product-page'), {
        nativeEvent: { contentOffset: { x: 0, y } },
      });
    const bar = () => styleOf(screen.getByTestId('product-bar'));

    it('the clock and the buttons stand on a white bar once the photo has gone up', async () => {
      await open();
      expect(bar().backgroundColor).toBe('transparent');
      // The bar is 47 + 64 tall, the photo 390 with the small ones 32 up it: they meet at 247.
      await scrollTo(240);
      expect(bar().backgroundColor).toBe('transparent');
      await scrollTo(250);
      expect(bar().backgroundColor).toBe(colors.surface);
      await scrollTo(0);
      expect(bar().backgroundColor).toBe('transparent');
    });

    it('the description stands out: its words are the dark ones', async () => {
      registerCSS(`
        .text-brand-espresso { color: ${colors.espresso} }
        .text-brand-warmgray { color: ${colors.warmgray} }
      `);
      await open();
      const words = screen.getAllByText(phone.description!).at(-1)!;
      expect(String(styleOf(words).color).toLowerCase()).toBe(
        colors.espresso.toLowerCase(),
      );
    });

    it('the seller has no made-up photo, and the guarantee’s icons can be seen', async () => {
      await open();
      const seller = screen.getByTestId('seller-picture');
      expect(JSON.stringify(seller.toJSON())).not.toMatch(/unsplash|"uri"/);
      expect(JSON.stringify(seller.toJSON())).toContain('RNSVG');

      const point = screen.getByText('Fully tested').parent!;
      expect(JSON.stringify(point.toJSON())).not.toContain(colors.primaryText);
    });
  });
});
