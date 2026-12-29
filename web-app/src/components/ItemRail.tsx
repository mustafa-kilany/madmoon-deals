// The app's frontend/src/components/ItemRail.tsx: a sideways row of small listing cards ("Recently
// viewed" on Home: lg; "Similar items" on a listing: sm). Swiped on a phone, where the scrollbar hides
// as in the app; on a computer the same row, with a scrollbar a mouse can use (DESIGN.md §2).
import { Link } from 'react-router';
import type { Item } from '@app/lib/types';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Price } from './Price';

const sizes = {
  lg: { card: 'w-32', body: 'p-2.5', title: 'text-xs', price: 'text-sm', unit: 'text-[10px]' },
  sm: { card: 'w-28', body: 'p-2', title: 'text-[11px]', price: 'text-xs', unit: 'text-[9px]' },
};

export function ItemRail({ items, size = 'lg' }: { items: Item[]; size?: 'lg' | 'sm' }) {
  const lang = useWordsLang();
  const localized = useLocalized();
  const s = sizes[size];
  return (
    <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:-mx-0 lg:px-0 lg:pb-3 lg:[scrollbar-width:thin]">
      {items.map(item => {
        const title = localized(item.title);
        return (
          <li key={item.id} className="shrink-0">
            <Link
              to={urls.listing(lang, item.id)}
              prefetch="intent"
              aria-label={title}
              className={`${s.card} block overflow-hidden rounded-2xl bg-brand-surface shadow-sm transition hover:shadow-md active:scale-[0.98]`}
            >
              <div className="aspect-square w-full bg-brand-lightgray">
                <img src={item.imageUrl} alt="" loading="lazy" width={200} height={200} className="size-full object-cover" />
              </div>
              <div className={s.body}>
                <p dir="auto" className={`truncate font-sans-bold text-brand-espresso ${s.title}`}>{title}</p>
                <Price fils={item.priceFils} className={`mt-0.5 text-brand-primary-text ${s.price}`} unitClassName={s.unit} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
