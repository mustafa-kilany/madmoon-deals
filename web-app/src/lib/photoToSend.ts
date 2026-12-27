// A photo made ready to send, on the visitor's own device. A phone takes photos of 3 to 12 MB, but buyers see at
// most 1600 px of one (docs/API.md → POST /uploads/listing-photo), so sending the rest only costs the seller time:
// on a slow connection five full photos didn't arrive within the minute an upload gets. The app does the same
// (frontend/src/features/auth/photoCapture.ts). The server still checks and remakes every photo it is sent.
import { ApiError } from '~/api/client';

/** The server takes no larger file (docs/API.md). */
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
/** Buyers never see more of a photo than this, along its longest side. */
const MAX_SIDE = 1600;
/** Light enough to send as it is, unless it is larger than that. */
const LIGHT_BYTES = 500 * 1024;
/** Measured on 20 real photos: once the server has saved it, nobody can tell it from a photo sent whole. */
const QUALITY = 0.85;

let line: Promise<unknown> = Promise.resolve();

/**
 * The photo to send: upright, at most 1600 px, without the camera's notes (the place it was taken is one of them).
 * It stays as it was when it is light already or this browser can't do it; ApiError 413 when it is then too large
 * for the server. One at a time: five phone photos opened together take about 250 MB of a phone's memory.
 */
export function photoToSend(photo: File, signal?: AbortSignal): Promise<File> {
  const ready = line.then(() => (signal?.aborted ? photo : shrink(photo).catch(() => photo)));
  line = ready;
  return ready.then(file => {
    if (file.size > PHOTO_MAX_BYTES) throw new ApiError('VALIDATION', 'Photo too large', 413);
    return file;
  });
}

async function shrink(photo: File): Promise<File> {
  const address = URL.createObjectURL(photo);
  try {
    // An <img>, not createImageBitmap(photo): Safari has lost the turn there, leaving iPhone photos on their side.
    const picture = new Image();
    await new Promise((resolve, reject) => {
      picture.onload = resolve;
      picture.onerror = reject;
      picture.src = address;
    });
    const { naturalWidth, naturalHeight } = picture;
    const scale = Math.min(1, MAX_SIDE / Math.max(naturalWidth, naturalHeight));
    if (scale === 1 && photo.size <= LIGHT_BYTES) return photo;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(naturalHeight * scale));
    const context = canvas.getContext('2d')!;
    // Some private browsers (Tor, Firefox's resistFingerprinting) give back noise instead of what was drawn, which
    // would ruin the photo. Others only touch the last bits, which nobody sees.
    const colour = [20, 120, 220];
    context.fillStyle = `rgb(${colour.join(' ')})`;
    context.fillRect(0, 0, 1, 1);
    const drawn = context.getImageData(0, 0, 1, 1).data;
    if (colour.some((part, i) => Math.abs(part - drawn[i]!) > 16)) return photo;

    context.fillStyle = '#fff'; // a JPEG has no see-through parts: they'd turn black
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // JPEG, not WebP: Safari can't write WebP.
    const small = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    return small && small.size < photo.size ? new File([small], `${photo.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' }) : photo;
  } finally {
    URL.revokeObjectURL(address);
  }
}
