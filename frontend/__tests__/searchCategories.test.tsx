// The category boxes on the Search page: a long name wraps inside its box. Without flex-1 a text in a row keeps its
// full length and runs out of the box (the owner's iPhone, 2026-12-29: "Mobiles & Tablets").

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { registerCSS } from 'react-native-css-interop/test';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SearchScreen } from '@/features/catalog/screens/SearchScreen';
import { changeLanguage } from '@/i18n';
import type { RootScreenProps } from '@/navigation/types';
import { categories } from '@/services/mock/catalog';

jest.mock('@/features/catalog/hooks/useCatalog', () => ({
  useCatalogMeta: () => ({
    ...jest.requireActual('@/services/mock/catalog'),
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useListings: () => ({ items: [], isPlaceholderData: false, isSuccess: false }),
}));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));
jest.mock('@/components/CategoryImage', () => ({ CategoryImage: () => null }));
jest.mock('@/components/ListingBrowser', () => ({ ListingBrowser: () => null }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

// The class as Tailwind writes it: the texts are checked by the style they end up with.
beforeAll(() => registerCSS('.flex-1 { flex: 1 1 0% }'));

test.each(['en', 'ar'] as const)('every category name stays in its box: %s', async lang => {
  await changeLanguage(lang);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SearchScreen {...({ navigation: { navigate: jest.fn() } } as unknown as RootScreenProps<'Search'>)} />
    </SafeAreaProvider>,
  );
  expect(categories.length).toBeGreaterThan(5);
  for (const c of categories)
    expect(StyleSheet.flatten(screen.getByText(c.name[lang]).props.style)).toMatchObject({ flexGrow: 1, flexShrink: 1 });
});
