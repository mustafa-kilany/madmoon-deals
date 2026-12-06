// The sell form's hooks. useCreateListing follows the app's (frontend/src/features/catalog/hooks/
// useCatalog.ts) with one difference: the app uploads every photo when Publish is pressed, the website
// uploads each one as soon as it's added (DESIGN.md §6.15), so Publish only sends their URLs.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CreateListingInput } from '@app/services/catalog/types';
import { ApiError } from '~/api/client';
import { queryKeys } from '~/api/queryClient';
import { createListing, uploadListingPhoto } from './api';
import { MAX_PHOTOS, moveItem, photoFileProblem, type PhotoStatus } from './form';

export const useCreateListing = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateListingInput) => createListing(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.items });
      void client.invalidateQueries({ queryKey: queryKeys.myListings });
    },
  });
};

export type Photo = {
  id: string;
  file: File;
  /** A blob: address of the chosen file, shown while and after it uploads. */
  preview: string;
  status: PhotoStatus;
  /** 0…1 while uploading. */
  progress: number;
  url?: string;
  /** Why it failed. */
  error?: ApiError;
};

export type Rejected = 'photoType' | 'photoTooBig' | 'photoLimit';

let nextId = 1;

/** The photo box: add (checked, then uploaded at once), retry, remove, reorder. The first is the cover. */
export function usePhotoUploads() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const aborts = useRef(new Map<string, () => void>());
  const previews = useRef(new Set<string>());

  const update = useCallback((id: string, change: Partial<Photo>) => {
    setPhotos(list => list.map(photo => (photo.id === id ? { ...photo, ...change } : photo)));
  }, []);

  const start = useCallback(
    (id: string, file: File) => {
      update(id, { status: 'uploading', progress: 0, error: undefined });
      const upload = uploadListingPhoto(file, progress => update(id, { progress }));
      aborts.current.set(id, upload.abort);
      upload.done.then(
        url => {
          aborts.current.delete(id);
          update(id, { status: 'done', progress: 1, url });
        },
        (error: unknown) => {
          // Removed while uploading: nothing left to update.
          if (!aborts.current.delete(id)) return;
          update(id, { status: 'failed', error: error instanceof ApiError ? error : new ApiError('UNKNOWN') });
        },
      );
    },
    [update],
  );

  /** Adds what fits (up to 5) and starts their uploads; returns why any file was left out. */
  const add = useCallback(
    (files: File[]): Rejected[] => {
      const have = photos.length;
      const rejected: Rejected[] = [];
      const accepted: Photo[] = [];
      for (const file of files) {
        const problem = photoFileProblem(file);
        if (problem) rejected.push(problem);
        else if (have + accepted.length >= MAX_PHOTOS) rejected.push('photoLimit');
        else {
          const preview = URL.createObjectURL(file);
          previews.current.add(preview);
          accepted.push({ id: `photo-${nextId++}`, file, preview, status: 'uploading', progress: 0 });
        }
      }
      if (accepted.length) {
        setPhotos(list => [...list, ...accepted]);
        for (const photo of accepted) start(photo.id, photo.file);
      }
      return rejected;
    },
    [photos.length, start],
  );

  const retry = useCallback(
    (id: string) => {
      const photo = photos.find(p => p.id === id);
      if (photo) start(id, photo.file);
    },
    [photos, start],
  );

  const remove = useCallback((id: string) => {
    const abort = aborts.current.get(id);
    aborts.current.delete(id);
    abort?.();
    setPhotos(list => {
      const photo = list.find(p => p.id === id);
      if (photo) {
        URL.revokeObjectURL(photo.preview);
        previews.current.delete(photo.preview);
      }
      return list.filter(p => p.id !== id);
    });
  }, []);

  const move = useCallback((from: number, to: number) => setPhotos(list => moveItem(list, from, to)), []);

  // Leaving the page: stop the uploads and free the previews.
  useEffect(() => {
    const running = aborts.current;
    const shown = previews.current;
    return () => {
      const stops = [...running.values()];
      running.clear();
      stops.forEach(stop => stop());
      shown.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  return { photos, add, retry, remove, move };
}
