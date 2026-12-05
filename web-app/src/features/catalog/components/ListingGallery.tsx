// The photos of a listing, as the app's ProductScreen (frontend/src/features/catalog/screens/
// ProductScreen.tsx): the big one (square, on espresso), and the others to choose from. On a phone the
// photo is the full width and the thumbnails overlap its bottom edge; on a computer the photo has round
// corners and the thumbnails sit in a row under it (DESIGN.md §6.6). Pressing a thumbnail shows it;
// the arrow keys move between them, in the reading direction.
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWordsLang } from '~/hooks/useLang';
import { dirOf } from '~/i18n';

type ListingGalleryProps = {
  photos: string[];
  /** The listing's title: the big photo's text. */
  title: string;
  selected: number;
  onSelect: (index: number) => void;
  /** Laid over the big photo (the phone's floating buttons). */
  overlay?: ReactNode;
};

export function ListingGallery({ photos, title, selected, onSelect, overlay }: ListingGalleryProps) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const forward = dirOf(lang) === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = dirOf(lang) === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const step = event.key === forward ? 1 : event.key === backward ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + photos.length) % photos.length;
    onSelect(next);
    thumbs.current[next]?.focus();
  };

  return (
    <div>
      <div className="relative aspect-square w-full overflow-hidden bg-brand-espresso lg:rounded-2xl">
        <img src={photos[selected]} alt={title} width={1200} height={1200} className="size-full object-cover" />
        {overlay}
      </div>
      {photos.length > 0 && (
        <div className="relative -mt-8 flex gap-3 overflow-x-auto px-5 py-0.5 [scrollbar-width:none] lg:mt-3 lg:px-0">
          {photos.map((url, i) => (
            <button
              key={`${i}-${url}`}
              ref={element => {
                thumbs.current[i] = element;
              }}
              type="button"
              onClick={() => onSelect(i)}
              onKeyDown={event => onKeyDown(event, i)}
              aria-label={t('product.photo', { index: i + 1 })}
              aria-pressed={i === selected}
              className={`size-16 shrink-0 overflow-hidden rounded-xl border-2 shadow-sm ${
                i === selected ? 'border-brand-primary' : 'border-brand-surface hover:border-brand-primary/50'
              }`}
            >
              <img src={url} alt="" width={64} height={64} loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
