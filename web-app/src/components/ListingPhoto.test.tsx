// @vitest-environment jsdom
// A listing card's photo that can't be shown: a box icon, never the browser's broken-image icon, on
// ProductCard and Home's live auction card, whether it fails in the page or failed before React started.
import { act, cleanup, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@app/lib/types';
import { LiveAuctionCard } from '~/features/catalog/components/LiveAuctionCard';
import { useFavoritesStore } from '~/stores/favorites';
import { useSessionStore } from '~/stores/session';
import { renderIn } from '~/test/render';
import { ProductCard } from './ProductCard';

const item = {
  id: 'auction-electronics',
  category: 'electronics',
  title: { ar: 'سماعات', en: 'Headphones' },
  priceFils: 80_000,
  imageUrl: 'https://cdn.example/broken.jpg',
  condition: 'excellent',
  seller: { ar: 'سامي', en: 'Sami' },
  sellerId: 'u2',
  description: '',
  status: 'active',
  verified: false,
  location: { id: 'amman', name: { ar: 'عمّان', en: 'Amman' } },
  saleType: 'auction',
  auction: { endsAt: Date.now() + 3_600_000, bidCount: 2, minIncrementFils: 1_000, startingBidFils: 50_000 },
} as unknown as Item & { auction: NonNullable<Item['auction']> };

const cards: [string, () => ReactElement][] = [
  ['ProductCard', () => <ProductCard item={item} />],
  ['LiveAuctionCard', () => <LiveAuctionCard item={item} />],
];

beforeEach(() => {
  useSessionStore.setState({ status: 'guest', user: null, hint: null });
  useFavoritesStore.setState({ ids: [] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each(cards)('%s', (_, card) => {
  it('a photo that fails to load shows the box icon instead; the card still opens the listing', () => {
    const { container } = renderIn('en', card());
    expect(container.querySelector('img')!.getAttribute('src')).toBe(item.imageUrl);
    act(() => {
      container.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg[data-icon="Box"]')).toBeTruthy();
    expect(screen.getAllByRole('link').some(link => link.getAttribute('href') === '/en/listing/auction-electronics')).toBe(true);
  });

  it('a photo that failed before React started shows the box icon too; one that loaded stays', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    const broken = renderIn('en', card());
    expect(broken.container.querySelector('img')).toBeNull();
    expect(broken.container.querySelector('svg[data-icon="Box"]')).toBeTruthy();
    broken.unmount();
    width.mockReturnValue(400);
    const loaded = renderIn('en', card());
    expect(loaded.container.querySelector('img')).toBeTruthy();
    expect(loaded.container.querySelector('svg[data-icon="Box"]')).toBeNull();
  });
});
