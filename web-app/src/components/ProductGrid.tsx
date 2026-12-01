// The app's frontend/src/components/ProductGrid.tsx: listing cards in a grid, the next page as you near
// the end. On the web (DESIGN.md §3.4): 2 columns on a phone, 3 from 640 px, 4 from 1024, 5 from 1280;
// "Show more" is a real button, and the next page also loads when the end comes into view.
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Item } from '@app/lib/types';
import { ProductCard } from './ProductCard';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';

type ProductGridProps = {
  items: Item[];
  /** gap-3 in browsers, gap-4 on Saved (the app's values). */
  gap?: 'gap-3' | 'gap-4';
  /** Shown instead of the grid when there are no items. */
  empty?: ReactNode;
  /** Load the next page (useListings' fetchNextPage). */
  onLoadMore?: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
};

export function ProductGrid({ items, gap = 'gap-3', empty, onLoadMore, hasMore = false, loadingMore = false }: ProductGridProps) {
  const { t } = useTranslation();
  const end = useRef<HTMLDivElement>(null);
  const canLoad = hasMore && !loadingMore && !!onLoadMore;

  // The next page as the end comes into view (about half a screen before it, like the app).
  useEffect(() => {
    const target = end.current;
    if (!canLoad || !target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && onLoadMore?.(), { rootMargin: '0px 0px 50% 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [canLoad, onLoadMore]);

  if (items.length === 0 && empty) return <>{empty}</>;
  return (
    <div className="flex flex-col">
      <ul className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${gap}`}>
        {items.map(item => (
          <li key={item.id} className="flex">
            <div className="flex w-full flex-col [&>article]:grow">
              <ProductCard item={item} />
            </div>
          </li>
        ))}
      </ul>
      <div ref={end} className="flex justify-center py-4">
        {loadingMore ? <Spinner /> : hasMore && onLoadMore && <Button label={t('web.showMore')} variant="secondary" size="sm" onClick={onLoadMore} />}
      </div>
    </div>
  );
}
