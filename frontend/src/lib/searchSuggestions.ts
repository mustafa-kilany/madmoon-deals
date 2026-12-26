// What the Search screen offers while someone types. Suggestions come from their
// recent searches, the app's categories, and the listings that match so far (types,
// brands, models, titles), so choosing one always leads to real results.

import { foldText } from './text';
import type {
  Category,
  CategoryFilters,
  CategoryId,
  Item,
  ListingFacets,
  Localized,
} from './types';

export const MAX_SUGGESTIONS = 8;

export type SearchSuggestion = {
  key: string;
  kind: 'recent' | 'category' | 'type' | 'brand' | 'model' | 'title';
  /** Shown, and searched for when chosen (a category opens its page instead). */
  text: string;
  /** Set on categories. */
  categoryId?: CategoryId;
};

type Sources = {
  query: string;
  lang: keyof Localized;
  recentSearches: string[];
  categories: Category[];
  categoryFilters: Record<CategoryId, CategoryFilters>;
  /** Listings that match `query`, or what was typed just before while those load. */
  items: Item[];
  facets?: ListingFacets;
  /** `items` answer exactly this query, so each one is a match whatever its title says. */
  fresh: boolean;
};

const NO_MATCH = 9;
/** A listing the server matched by its brand or type: "lap" → "Dell XPS 13". */
const MATCHED_ELSEWHERE = 3;

/** How well `text` completes `query` (both folded): lower is better. */
function rank(text: string, query: string): number {
  if (text.startsWith(query)) return 0;
  const words = query.split(/\s+/);
  const textWords = text.split(/\s+/);
  if (words.every(w => textWords.some(x => x.startsWith(w)))) return 1;
  // One letter is inside almost everything.
  if (query.length > 1 && words.every(w => text.includes(w))) return 2;
  return NO_MATCH;
}

export function searchSuggestions({
  query,
  lang,
  recentSearches,
  categories,
  categoryFilters,
  items,
  facets,
  fresh,
}: Sources): SearchSuggestion[] {
  const q = foldText(query);
  if (!q) return [];

  const found: (SearchSuggestion & { rank: number })[] = [];
  const add = (
    kind: SearchSuggestion['kind'],
    text: string,
    extra: { categoryId?: CategoryId; atWorst?: number } = {},
  ) => {
    const { atWorst = NO_MATCH, categoryId } = extra;
    const score = Math.min(rank(foldText(text), q), atWorst);
    if (score < NO_MATCH)
      found.push({ key: `${kind}:${text}`, kind, text, categoryId, rank: score });
  };
  /** In the language being typed, when only that one matches; otherwise the app's. */
  const wording = (name: Localized): string => {
    const other = lang === 'ar' ? name.en : name.ar;
    return rank(foldText(name[lang]), q) === NO_MATCH &&
      rank(foldText(other), q) < NO_MATCH
      ? other
      : name[lang];
  };

  // In this order, so the sort below keeps it among equally good matches.
  recentSearches.forEach(text => add('recent', text));
  categories.forEach(c =>
    add('category', wording(c.name), { categoryId: c.id }),
  );
  for (const [categoryId, entry] of Object.entries(facets?.byCategory ?? {}))
    for (const id of entry.types) {
      const type = categoryFilters[categoryId as CategoryId]?.types.find(
        x => x.id === id,
      );
      if (type) add('type', wording(type.name));
    }
  items.forEach(i => i.brand && add('brand', i.brand));
  items.forEach(i => i.model && add('model', i.model));
  items.forEach(i =>
    add('title', wording(i.title), {
      atWorst: fresh ? MATCHED_ELSEWHERE : NO_MATCH,
    }),
  );

  const seen = new Set<string>();
  return found
    .sort((a, b) => a.rank - b.rank)
    .filter(({ kind, text }) => {
      const folded = foldText(text);
      // Exactly what is typed is already the "Search for …" row.
      if (seen.has(folded) || (folded === q && kind !== 'category'))
        return false;
      seen.add(folded);
      return true;
    })
    .slice(0, MAX_SUGGESTIONS)
    .map(({ rank: _rank, ...suggestion }) => suggestion);
}
