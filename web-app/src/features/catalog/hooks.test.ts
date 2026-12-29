// A page the server rendered starts with the loader's data in the cache, so the browser doesn't ask
// the API for it again when the page starts (PATTERNS.md §4.3). An observer subscribing is what a
// component's useQuery does when it mounts.
import { InfiniteQueryObserver, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyFilters } from '@app/lib/browsing';
import type { Item, ListingPage, ListingQuery } from '@app/lib/types';
import { makeQueryClient } from '~/api/queryClient';
import { bidsQuery, categoriesQuery, itemQuery, listingsQuery } from './hooks';

const fetchMock = vi.fn();
const item = { id: 'mobiles-0', priceFils: 520_000 } as Item;
const page: ListingPage = {
  items: [item],
  nextCursor: 'next',
  total: 30,
  counts: { all: 30, fixed: 20, auction: 10 },
  refurbishedCounts: { all: 30, refurbished: 4 },
  facets: {} as ListingPage['facets'],
};
const query: ListingQuery = { format: 'all', sort: 'recommended', filters: emptyFilters() };

/** Mounts one observer on a fresh client (a new page) and lets anything it starts run. */
async function startPage<R>(observer: (client: ReturnType<typeof makeQueryClient>) => { subscribe(f: () => void): () => void; getCurrentResult(): R }) {
  const client = makeQueryClient();
  const watching = observer(client);
  const stop = watching.subscribe(() => {});
  await new Promise(resolve => setTimeout(resolve, 20));
  stop();
  return watching.getCurrentResult();
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(page), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a page seeded by its loader', () => {
  it('shows the loader’s listing without asking again', async () => {
    const result = await startPage(c => new QueryObserver(c, itemQuery('mobiles-0', item)));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.data).toBe(item);
  });

  it('shows the loader’s first page of listings without asking again, and can load the next', async () => {
    const result = await startPage(c => new InfiniteQueryObserver(c, listingsQuery(query, page)));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.data?.pages).toEqual([page]);
    expect(result.hasNextPage).toBe(true);
  });

  it('does the same for categories and bids', async () => {
    await startPage(c => new QueryObserver(c, categoriesQuery([])));
    await startPage(c => new QueryObserver(c, bidsQuery('mobiles-0', [])));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // The other side: without the loader's data the page does ask, so the checks above can fail.
  it('asks the API once when nothing was loaded on the server', async () => {
    await startPage(c => new QueryObserver(c, itemQuery('mobiles-0')));
    await startPage(c => new InfiniteQueryObserver(c, listingsQuery(query)));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.map(([url]) => new URL(url as string).pathname)).toEqual(['/v1/listings/mobiles-0', '/v1/listings']);
  });
});
