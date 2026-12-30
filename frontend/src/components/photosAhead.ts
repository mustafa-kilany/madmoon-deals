// Guesses which photos a person scrolling a list reaches next, and fetches only those: more of them the
// faster they go down, none while they stand still or go back up (those photos are on the phone already).

import { useCallback, useRef } from 'react';
import { preloadPhotos } from '@/components/Photo';
import type { Item } from '@/lib/types';

/** Fetch what comes on the screen within this many seconds at the speed of now. */
const SECONDS_AHEAD = 1.5;
/** Two rows for a slow scroll; six for a fast one, so a fling doesn't use up someone's mobile data. */
const FEWEST = 4;
const MOST = 12;

type Seen = { last: number; at: number };

/** How many photos to fetch below the last card on the screen. */
export function photosAhead(before: Seen | undefined, now: Seen): number {
  if (!before || now.last <= before.last) return 0;
  const perSecond =
    (now.last - before.last) / Math.max((now.at - before.at) / 1000, 0.05);
  return Math.min(MOST, Math.max(FEWEST, Math.ceil(perSecond * SECONDS_AHEAD)));
}

/** For a list's onViewableItemsChanged. */
export function usePhotosAhead(items: Item[]) {
  const list = useRef(items);
  list.current = items;
  const seen = useRef<Seen>(undefined);
  return useCallback(
    ({ viewableItems }: { viewableItems: { index: number | null }[] }) => {
      if (!viewableItems.length) return;
      const now = {
        last: Math.max(...viewableItems.map(v => v.index ?? 0)),
        at: Date.now(),
      };
      const count = photosAhead(seen.current, now);
      seen.current = now;
      preloadPhotos(
        list.current
          .slice(now.last + 1, now.last + 1 + count)
          .map(i => i.imageUrl),
      );
    },
    [],
  );
}
