// A listing's photo on a card (ProductCard, Home's live auction), or a plain box icon when the photo can't
// be shown, as CategoryImage (CategoryTile.tsx) does for a category: onError, and a photo the server sent
// that had already failed before React started (complete, with nothing drawn), when onError wasn't there
// yet. Never the browser's broken-image icon. It fills its box; the caller sizes the box.
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons/Icon';

type Props = { src: string; width: number; height: number; lazy?: boolean; className?: string };

export function ListingPhoto({ src, width, height, lazy = false, className = '' }: Props) {
  // The photo that failed: a card given another listing tries its photo afresh.
  const [failedSrc, setFailedSrc] = useState<string>();
  const photo = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = photo.current;
    if (image?.complete && image.naturalWidth === 0) setFailedSrc(src);
  }, [src]);
  if (!src || failedSrc === src) {
    return (
      <span className="flex size-full items-center justify-center bg-brand-lightgray text-brand-warmgray">
        <Icon name="Box" size={32} />
      </span>
    );
  }
  return (
    <img
      ref={photo}
      src={src}
      alt=""
      loading={lazy ? 'lazy' : undefined}
      width={width}
      height={height}
      onError={() => setFailedSrc(src)}
      className={`size-full object-cover ${className}`}
    />
  );
}
