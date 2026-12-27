// The photos part of the app's AddListingScreen (frontend/src/features/listings/screens/AddListingScreen.tsx):
// the photos in a row of tiles with a dashed "Add Photo" tile, a red × on each. What the web adds
// (DESIGN.md §6.15): drop photos on the box or choose them; the first is the cover, marked; drag a
// tile, or use its arrow buttons, to reorder; each uploads at once with its progress; a failed one says
// why and can be tried again.
import { useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '~/api/client';
import { Icon } from '~/components/icons/Icon';
import { toast } from '~/stores/toast';
import { MAX_PHOTOS, PHOTO_TYPES } from '../form';
import type { Photo, Rejected } from '../hooks';

/** What a tile carries while it's dragged to another place (not files from the computer). */
const TILE = 'application/x-madmoon-photo';

type PhotoBoxProps = {
  photos: Photo[];
  onAdd: (files: File[]) => Rejected[];
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (from: number, to: number) => void;
  /** The form's message for the photos (none yet, still uploading). */
  error?: string;
};

export function PhotoBox({ photos, onAdd, onRetry, onRemove, onMove, error }: PhotoBoxProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);

  const add = (files: File[]) => {
    const rejected = onAdd(files);
    // One message per kind of problem, as the app's toasts.
    for (const reason of new Set(rejected)) toast.error(t(`web.sell.${reason}`));
  };

  const isFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');
  const onDragOver = (event: DragEvent) => {
    if (!isFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDropping(true);
  };
  const onDrop = (event: DragEvent) => {
    setDropping(false);
    if (!isFiles(event)) return;
    event.preventDefault();
    add([...event.dataTransfer.files]);
  };

  return (
    <section aria-labelledby="sell-photos-title" className="flex flex-col gap-2">
      <h2 id="sell-photos-title" className="font-sans-bold text-sm text-brand-espresso">
        {t('addListing.photos')}
      </h2>
      <div
        onDragOver={onDragOver}
        onDragLeave={() => setDropping(false)}
        onDrop={onDrop}
        className={`flex flex-col gap-3 rounded-2xl ${dropping ? 'outline-2 outline-offset-4 outline-dashed outline-brand-primary' : ''}`}
      >
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-5">
          {photos.map((photo, index) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              index={index}
              last={index === photos.length - 1}
              onRetry={() => onRetry(photo.id)}
              onRemove={() => onRemove(photo.id)}
              onMove={to => onMove(index, to)}
              onDropFrom={from => onMove(from, index)}
            />
          ))}
          {photos.length < MAX_PHOTOS && (
            <li>
              <button
                type="button"
                id="sell-photos"
                onClick={() => input.current?.click()}
                aria-describedby={error ? 'sell-photos-message' : 'sell-photos-hint'}
                className={`flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed bg-brand-surface hover:border-brand-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary ${
                  error ? 'border-brand-danger' : 'border-brand-border'
                }`}
              >
                <Icon name="Camera" size={20} className="text-brand-warmgray" />
                <span className="font-sans-bold text-[10px] text-brand-warmgray">{t('addListing.addPhoto')}</span>
              </button>
            </li>
          )}
        </ul>
        <p id="sell-photos-hint" className="font-sans-medium text-xs text-brand-warmgray">
          {t('web.sell.dropHint')}
        </p>
      </div>
      {error && (
        <p id="sell-photos-message" className="font-sans-bold text-xs text-brand-danger-text">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        multiple
        hidden
        data-testid="sell-photo-input"
        onChange={event => {
          add([...(event.target.files ?? [])]);
          event.target.value = ''; // the same file can be chosen again after removing it
        }}
      />
    </section>
  );
}

type PhotoTileProps = {
  photo: Photo;
  index: number;
  last: boolean;
  onRetry: () => void;
  onRemove: () => void;
  onMove: (to: number) => void;
  /** Another tile was dropped on this one: it takes this one's place. */
  onDropFrom: (from: number) => void;
};

function PhotoTile({ photo, index, last, onRetry, onRemove, onMove, onDropFrom }: PhotoTileProps) {
  const { t } = useTranslation();
  const n = index + 1;
  const percent = Math.round(photo.progress * 100);
  const arrow = 'flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg text-brand-espresso hover:bg-brand-lightgray focus-visible:outline-2 focus-visible:outline-brand-primary disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <li
      draggable
      onDragStart={event => {
        event.dataTransfer.setData(TILE, String(index));
        event.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={event => {
        if (event.dataTransfer.types.includes(TILE)) event.preventDefault();
      }}
      onDrop={event => {
        const from = event.dataTransfer.getData(TILE);
        if (from === '') return;
        event.preventDefault();
        event.stopPropagation();
        onDropFrom(Number(from));
      }}
      className="flex flex-col gap-1"
      data-testid="sell-photo"
    >
      <div className="relative aspect-square">
        <img src={photo.preview} alt={t('web.sell.photo', { n })} className="size-full rounded-xl bg-brand-lightgray object-cover" />
        {index === 0 && (
          <span className="absolute start-1.5 top-1.5 rounded-full bg-brand-espresso px-2 py-0.5 font-sans-bold text-[10px] text-brand-on-primary">
            {t('web.sell.cover')}
          </span>
        )}
        {photo.status === 'uploading' && (
          <div
            role="progressbar"
            aria-label={t('web.sell.uploading', { n })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-brand-surface/85"
          >
            <div className="h-full rounded-full bg-brand-primary transition-[width]" style={{ width: `${percent}%` }} />
          </div>
        )}
        {photo.status === 'failed' && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-brand-espresso/60 p-2">
            <button
              type="button"
              onClick={onRetry}
              aria-label={t('web.sell.retryPhoto', { n })}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg bg-brand-surface px-2 font-sans-bold text-xs text-brand-espresso hover:brightness-95 focus-visible:outline-2 focus-visible:outline-brand-primary"
            >
              <Icon name="AlertCircle" size={16} className="text-brand-danger-text" />
              {t('common.retry')}
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('addListing.removePhoto', { n })}
          className="absolute -end-3 -top-3 flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-brand-primary"
        >
          <span className="flex size-6 items-center justify-center rounded-full bg-brand-danger shadow-sm">
            <Icon name="X" size={12} className="text-brand-on-primary" />
          </span>
        </button>
      </div>
      {photo.status === 'failed' && (
        <p role="alert" className="font-sans-bold text-[11px] text-brand-danger-text">
          {t('web.sell.uploadFailed', { n })} {t(photo.error?.status === 413 ? 'web.sell.photoTooBig' : errorMessageKey(photo.error))}
        </p>
      )}
      {!(index === 0 && last) && (
        <div className="flex gap-1">
          <button type="button" onClick={() => onMove(index - 1)} disabled={index === 0} aria-label={t('web.sell.moveEarlier', { n })} className={arrow}>
            <Icon name="ChevronLeft" size={16} />
          </button>
          <button type="button" onClick={() => onMove(index + 1)} disabled={last} aria-label={t('web.sell.moveLater', { n })} className={arrow}>
            <Icon name="ChevronRight" size={16} />
          </button>
        </div>
      )}
    </li>
  );
}
