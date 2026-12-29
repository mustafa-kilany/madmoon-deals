// A small listing photo on the account page, or a plain box icon when the photo can't be shown, like the
// kit's CategoryImage (components/CategoryTile.tsx): onError, and a photo that had already failed before
// React started (complete, with nothing drawn).
import { useEffect, useRef, useState } from 'react';
import { Icon } from '~/components/icons/Icon';

export function ListingThumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  const photo = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = photo.current;
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed || !src) {
    return (
      <span className="flex aspect-square w-full items-center justify-center bg-brand-lightgray text-brand-warmgray">
        <Icon name="Box" size={28} />
      </span>
    );
  }
  return (
    <img
      ref={photo}
      src={src}
      alt=""
      loading="lazy"
      width={400}
      height={400}
      onError={() => setFailed(true)}
      className="aspect-square w-full bg-brand-lightgray object-cover"
    />
  );
}
