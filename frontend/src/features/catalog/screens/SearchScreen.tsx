// Full-screen search (prototype SearchScreen): field with clear button;
// recent searches and category shortcuts while empty, suggestions while typing
// (lib/searchSuggestions), and the results in a ListingBrowser once a suggestion
// is chosen or the search key is pressed.

import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { CategoryImage } from '@/components/CategoryImage';
import { Icon } from '@/components/icons';
import { ListingBrowser } from '@/components/ListingBrowser';
import { StatusView } from '@/components/StatusView';
import { Heading, Screen, Text, TextField } from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useLang, useLocalized } from '@/i18n';
import { emptyFilters } from '@/lib/browsing';
import { searchSuggestions, type SearchSuggestion } from '@/lib/searchSuggestions';
import type { RootScreenProps } from '@/navigation/types';
import { colors } from '@/theme/colors';
import { useCatalogMeta, useListings } from '../hooks/useCatalog';
import { useHistoryStore } from '../historyStore';

export function SearchScreen({ navigation }: RootScreenProps<'Search'>) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const lang = useLang();
  const [query, setQuery] = useState('');
  /** Chosen or searched for: show the results instead of suggestions. */
  const [submitted, setSubmitted] = useState(false);
  /**
   * Is the field being typed in? When Enter closes the keyboard, an iPhone can report the text once more
   * (its autocorrect). That is not typing, and took the page back from the results to the suggestions.
   */
  const typing = useRef(true);
  const recentSearches = useHistoryStore(s => s.recentSearches);
  const addRecentSearch = useHistoryStore(s => s.addRecentSearch);
  const { categories, categoryFilters, isLoading, isError, refetch } =
    useCatalogMeta();

  const trimmed = query.trim();

  // The same request the results start with, so they are usually ready when asked for.
  const typed = useDebouncedValue(trimmed);
  const matches = useListings(
    {
      q: typed,
      format: 'all',
      refurbished: false,
      filters: emptyFilters(),
      sort: 'recommended',
    },
    !!typed && !submitted,
  );
  const settled = typed === trimmed && !matches.isPlaceholderData;
  const fresh = settled && matches.isSuccess;
  const suggestions =
    submitted || !categoryFilters
      ? []
      : searchSuggestions({
          query: trimmed,
          lang,
          recentSearches,
          categories,
          categoryFilters,
          items: matches.items,
          facets: matches.facets,
          fresh,
        });
  // Nothing to suggest: go straight to the results, which say so (or show the error).
  const showSuggestions =
    !submitted &&
    (suggestions.length > 0 || !(fresh || (settled && matches.isError)));

  const type = (text: string) => {
    setQuery(text);
    setSubmitted(false);
  };
  const search = (text: string) => {
    if (!text.trim()) return;
    typing.current = false;
    setQuery(text);
    setSubmitted(true);
    addRecentSearch(text);
    Keyboard.dismiss();
  };
  const choose = ({ text, categoryId }: SearchSuggestion) =>
    categoryId
      ? navigation.navigate('Category', { categoryId })
      : search(text);

  const row = (
    key: string,
    icon: 'Search' | 'Clock' | 'Grid',
    text: string,
    onPress: () => void,
    note?: string,
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-14 flex-row items-center gap-3 border-b border-brand-border px-5 py-3 active:bg-brand-lightgray"
    >
      <Icon name={icon} size={20} color={colors.warmgray} />
      <Text
        className="flex-1 font-sans-bold text-base leading-7"
        numberOfLines={2}
      >
        {text}
      </Text>
      {note && <Text className="text-xs text-brand-warmgray">{note}</Text>}
    </Pressable>
  );

  const header = (
    <>
      <BackButton />
      <TextField
        className="flex-1"
        variant="muted"
        value={query}
        onChangeText={text => {
          if (typing.current) type(text);
        }}
        onFocus={() => {
          typing.current = true;
        }}
        // The text that comes with Enter: after fast typing, `query` can still be the text before it.
        onSubmitEditing={e => search(e.nativeEvent.text)}
        autoFocus
        returnKeyType="search"
        accessibilityLabel={t('search.label')}
        placeholder={t('home.searchPlaceholder')}
        leading={<Icon name="Search" size={20} color={colors.warmgray} />}
        trailing={
          query ? (
            <Pressable
              onPress={() => type('')}
              accessibilityRole="button"
              accessibilityLabel={t('common.clear')}
              hitSlop={8}
              className="p-1"
            >
              <Icon name="X" size={16} color={colors.warmgray} />
            </Pressable>
          ) : undefined
        }
      />
    </>
  );

  return (
    <Screen header={header}>
      {isLoading || !categoryFilters ? (
        isError ? (
          <StatusView status="error" onRetry={refetch} />
        ) : (
          <StatusView status="loading" />
        )
      ) : trimmed && showSuggestions ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          {row(
            'typed',
            'Search',
            t('search.searchFor', { query: trimmed }),
            () => search(trimmed),
          )}
          {suggestions.map(s =>
            row(
              s.key,
              s.kind === 'recent'
                ? 'Clock'
                : s.kind === 'category'
                ? 'Grid'
                : 'Search',
              s.text,
              () => choose(s),
              s.kind === 'category' ? t('search.category') : undefined,
            ),
          )}
          {suggestions.length === 0 && (
            <ActivityIndicator className="m-6" color={colors.primary} />
          )}
        </ScrollView>
      ) : trimmed ? (
        <ListingBrowser
          scope="search"
          query={trimmed}
          categories={categories}
          categoryFilters={categoryFilters}
          showCategories
        />
      ) : (
        <ScrollView
          contentContainerClassName="gap-6 p-5"
          keyboardShouldPersistTaps="handled"
        >
          {recentSearches.length > 0 && (
            <View>
              <Heading className="mb-3 text-sm">{t('search.recent')}</Heading>
              <View className="flex-row flex-wrap gap-2">
                {recentSearches.map(s => (
                  <Pressable
                    key={s}
                    onPress={() => search(s)}
                    accessibilityRole="button"
                    className="flex-row items-center gap-2 rounded-full border border-brand-border bg-brand-surface px-3 py-2"
                  >
                    <Icon name="Clock" size={14} color={colors.warmgray} />
                    <Text className="font-sans-bold text-sm">{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <View>
            <Heading className="mb-3 text-sm">
              {t('search.browseByCategory')}
            </Heading>
            <View className="flex-row flex-wrap gap-3">
              {categories.map(category => (
                <Pressable
                  key={category.id}
                  onPress={() =>
                    navigation.navigate('Category', { categoryId: category.id })
                  }
                  accessibilityRole="button"
                  className="min-w-[45%] flex-1 basis-[45%] flex-row items-center gap-3 rounded-2xl bg-brand-surface p-3 shadow-sm"
                >
                  <View className="h-11 w-11 overflow-hidden rounded-lg border border-brand-border bg-brand-surface">
                    <CategoryImage category={category} />
                  </View>
                  <Text className="flex-1 font-sans-bold">
                    {localized(category.name)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}
