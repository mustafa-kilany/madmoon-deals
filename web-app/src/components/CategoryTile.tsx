// Home's category tiles (frontend/src/features/catalog/screens/HomeScreen.tsx) with the app's
// components/CategoryImage.tsx: the category's photo, or its line icon when the photo can't be shown,
// and the name under it on up to two lines. A link to the category.
import { useState } from 'react';
import { Link } from 'react-router';
import type { Category } from '@app/lib/types';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Icon } from './icons/Icon';

export function CategoryImage({ category }: { category: Category }) {
  const [failed, setFailed] = useState(false);
  const source = (category.image as { uri?: string }).uri;
  if (failed || !source) {
    return (
      <span className="flex size-full items-center justify-center text-brand-espresso">
        <Icon name={category.icon} size={28} />
      </span>
    );
  }
  return <img src={source} alt="" loading="lazy" onError={() => setFailed(true)} className="size-full object-cover" />;
}

export function CategoryTile({ category, className = '' }: { category: Category; className?: string }) {
  const lang = useWordsLang();
  const localized = useLocalized();
  return (
    <Link
      to={urls.category(lang, category.id)}
      prefetch="intent"
      className={`group flex flex-col items-center gap-2 px-1.5 transition-transform active:scale-95 ${className}`}
    >
      <span className="aspect-square w-full overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-sm transition-shadow group-hover:shadow-md">
        <CategoryImage category={category} />
      </span>
      {/* Two lines: names like "Mobiles & Tablets" wrap instead of being cut. */}
      <span className="line-clamp-2 text-center font-sans-bold text-xs leading-tight text-brand-espresso">{localized(category.name)}</span>
    </Link>
  );
}
