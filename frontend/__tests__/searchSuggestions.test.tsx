// Search suggestions (the owner, 2026-12-26): while someone types, the Search screen offers
// what they may mean, from listings that exist; choosing one, or the search key, shows results.

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useHistoryStore } from '@/features/catalog/historyStore';
import { useListings } from '@/features/catalog/hooks/useCatalog';
import { SearchScreen } from '@/features/catalog/screens/SearchScreen';
import { changeLanguage } from '@/i18n';
import { emptyFilters, queryListings } from '@/lib/browsing';
import { MAX_SUGGESTIONS, searchSuggestions } from '@/lib/searchSuggestions';
import type { ListingQuery } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import {
  buildItems,
  categories,
  categoryFilters,
} from '@/services/mock/catalog';

const mockListings = jest.mocked(useListings);
jest.mock('@/features/catalog/hooks/useCatalog', () => ({
  useCatalogMeta: () => ({
    ...jest.requireActual('@/services/mock/catalog'),
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useListings: jest.fn(),
}));
jest.mock('@/components/BackButton', () => ({ BackButton: () => null }));
jest.mock('@/components/CategoryImage', () => ({ CategoryImage: () => null }));
jest.mock('@/components/ListingBrowser', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ListingBrowser: ({ query }: { query: string }) => (
      <Text>{`results: ${query}`}</Text>
    ),
  };
});

const now = 1_700_000_000_000;
const pool = buildItems(now);
const answer = (q: string) =>
  queryListings(
    pool,
    { q, format: 'all', sort: 'recommended', filters: emptyFilters() },
    categoryFilters,
    now,
  );
const suggest = (
  query: string,
  over: Partial<Parameters<typeof searchSuggestions>[0]> = {},
) => {
  const { items, facets } = answer(query);
  return searchSuggestions({
    query,
    lang: 'en',
    recentSearches: [],
    categories,
    categoryFilters,
    items,
    facets,
    fresh: true,
    ...over,
  });
};
const texts = (list: { text: string }[]) => list.map(s => s.text);

describe('searchSuggestions', () => {
  test('completes the start of a word, once each, and no more than the limit', () => {
    const found = texts(suggest('ipho'));
    expect(found).toContain('iPhone 14 Pro');
    expect(new Set(found).size).toBe(found.length);
    for (const q of ['a', 's', 'ma', 'pro'])
      expect(suggest(q).length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });

  test('every suggestion but a category leads to listings', () => {
    for (const q of ['ipho', 'sam', 'lap', 'wood', 'سامس', 'كنب', 'لاب'])
      for (const s of suggest(q))
        if (s.kind !== 'category')
          expect([s.text, answer(s.text).total > 0]).toEqual([s.text, true]);
  });

  test('Arabic, however it is spelled, and Arabic typed in the English app', () => {
    const arabic = texts(suggest('ايف', { lang: 'ar' }));
    expect(arabic.length).toBeGreaterThan(0);
    expect(arabic[0]).toMatch(/^آيفون/);
    expect(texts(suggest('آيف', { lang: 'ar' }))).toEqual(arabic);
    expect(texts(suggest('ايف'))).toEqual(arabic);
  });

  test('recent searches first, then closer matches before looser ones', () => {
    const found = suggest('ip', { recentSearches: ['ipad case', 'sofa'] });
    expect(found[0]).toMatchObject({ kind: 'recent', text: 'ipad case' });
    expect(texts(found)).not.toContain('sofa');
  });

  test('a listing matched by its brand counts only when the answer is for this text', () => {
    // "Apple" is the brand; the title is only "iPhone 14 Pro".
    expect(texts(suggest('apple 14'))).toContain('iPhone 14 Pro');
    expect(texts(suggest('apple 14', { fresh: false }))).not.toContain(
      'iPhone 14 Pro',
    );
  });

  test('nothing for blanks, or for exactly what is typed', () => {
    expect(suggest('  ')).toEqual([]);
    expect(texts(suggest('iphone 14 pro'))).not.toContain('iPhone 14 Pro');
  });
});

describe('SearchScreen', () => {
  const navigate = jest.fn();
  const show = async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 393, height: 873 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <SearchScreen
          {...({
            navigation: { navigate },
          } as unknown as RootScreenProps<'Search'>)}
        />
      </SafeAreaProvider>,
    );
  };
  const field = () => screen.getByLabelText('Search marketplace');
  const type = async (text: string) => {
    await fireEvent.changeText(field(), text);
    await act(async () => {
      jest.advanceTimersByTime(400); // the pause before asking the server
    });
  };

  const enter = (text: string) =>
    fireEvent(field(), 'submitEditing', { nativeEvent: { text } });

  beforeEach(async () => {
    jest.useFakeTimers();
    navigate.mockClear();
    await changeLanguage('en');
    useHistoryStore.setState({ recentSearches: [] });
    mockListings.mockImplementation(((query: ListingQuery, enabled: boolean) => {
      const page = enabled ? answer(query.q ?? '') : undefined;
      return {
        items: page?.items ?? [],
        facets: page?.facets,
        isSuccess: !!page,
        isError: false,
        isPlaceholderData: false,
      };
    }) as unknown as typeof useListings);
  });
  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
  });

  test('typing offers suggestions; choosing one shows its results and remembers it', async () => {
    await show();
    await type('ipho');
    expect(screen.queryByText(/^results:/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'iPhone 14 Pro' }));
    expect(screen.getByText('results: iPhone 14 Pro')).toBeTruthy();
    expect(field().props.value).toBe('iPhone 14 Pro');
    // The whole suggestion, not the "ipho" typed on the way to it.
    expect(useHistoryStore.getState().recentSearches).toEqual(['iPhone 14 Pro']);
  });

  test('the search key and the first row search for what was typed; typing again suggests again', async () => {
    await show();
    await type('ipho');
    await enter('ipho');
    expect(screen.getByText('results: ipho')).toBeTruthy();
    await fireEvent(field(), 'focus');
    await type('iph');
    expect(screen.queryByText(/^results:/)).toBeNull();
    await fireEvent.press(screen.getByText('Search for "iph"'));
    expect(screen.getByText('results: iph')).toBeTruthy();
  });

  test('text the iPhone reports after Enter, as the keyboard closes, does not undo the search', async () => {
    await show();
    await type('ipho');
    await enter('ipho');
    await type('ipho');
    await type('phone'); // autocorrected
    expect(screen.getByText('results: ipho')).toBeTruthy();
    expect(field().props.value).toBe('ipho');
    // The X still empties it.
    await fireEvent.press(screen.getByLabelText('Clear'));
    expect(screen.queryByText(/^results:/)).toBeNull();
    expect(field().props.value).toBe('');
  });

  // Found on the iPhone tests: Enter closed the keyboard, and the suggestions stayed. A busy phone hands
  // over the typing and Enter together, before the page is drawn again with the text.
  test('Enter right after fast typing searches for all of it', async () => {
    await show();
    const { onChangeText, onSubmitEditing } = field().props;
    await act(async () => {
      onChangeText('ipho');
      onSubmitEditing({ nativeEvent: { text: 'ipho' } });
    });
    expect(screen.getByText('results: ipho')).toBeTruthy();
    expect(useHistoryStore.getState().recentSearches).toEqual(['ipho']);
  });

  test('a category opens its page', async () => {
    await show();
    const { id, name } = categories[0];
    await type(name.en.slice(0, 4));
    await fireEvent.press(screen.getByText(name.en));
    expect(navigate).toHaveBeenCalledWith('Category', { categoryId: id });
  });

  test('with nothing to suggest, the results say so', async () => {
    await show();
    await type('zzzz');
    expect(screen.getByText('results: zzzz')).toBeTruthy();
  });
});
