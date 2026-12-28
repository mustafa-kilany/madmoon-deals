import sharp, { type Region } from 'sharp';
import { westernDigits } from '@/lib/deviceProof';
import { fullSize } from '../uploads/images';
import type { OcrWord } from './ocr';

// The certificate photo: the copy the reader gets, a closer look at a paper photographed from far
// away, a fingerprint to catch the same photo twice (step 7), and the copy buyers see with IMEI /
// serial numbers blurred (BACKEND_PLAN B4.4).

/**
 * Upright and without EXIF, so OCR word boxes match the copy we blur. Sharper than a listing's photos:
 * with those settings small print blurred, and 5 of 49 good screenshots no longer passed (docs/OCR.md).
 */
export const readable = (photo: Buffer, part?: Region) => fullSize(photo, 2000, { quality: 95, chromaSubsampling: '4:4:4' }, part);

/** Writing over more of the photo than this gains nothing from a closer look. */
const FILLS_THE_PHOTO = 0.75;
/** Room around the writing, for lines the first look missed. */
const ROOM = 0.15;

/**
 * The part of a photo with writing on it, as large as the reader takes it: a phone's browser sends the whole
 * photo, table and all, and print on a paper across half of it is too small to read. `photo`: as the seller
 * sent it; `words`: read on `image`, its smaller copy. `onPhoto` puts words read on the part back where they
 * are on `image`. Undefined when the writing fills the photo, or there is none.
 */
export async function closeUp(photo: Buffer, image: Buffer, words: OcrWord[]) {
  const corners = words.flatMap(word => word.box);
  if (!corners.length) return undefined;
  const [small, { autoOrient: full }] = await Promise.all([sharp(image).metadata(), sharp(photo).metadata()]);
  /** From and to along one side, as shares of it. */
  const reach = (at: number[], side: number) => {
    const from = Math.min(...at) / side;
    const to = Math.max(...at) / side;
    const room = (to - from) * ROOM + 0.02;
    return [Math.max(0, from - room), Math.min(1, to + room)];
  };
  const [left, right] = reach(corners.map(p => p.x), small.width);
  const [top, bottom] = reach(corners.map(p => p.y), small.height);
  if ((right - left) * (bottom - top) > FILLS_THE_PHOTO) return undefined;

  const close = await readable(photo, {
    left: Math.floor(left * full.width),
    top: Math.floor(top * full.height),
    width: Math.floor((right - left) * full.width),
    height: Math.floor((bottom - top) * full.height),
  });
  const { width, height } = await sharp(close).metadata();
  const onPhoto = (read: OcrWord[]) =>
    read.map(word => ({
      ...word,
      box: word.box.map(p => ({
        x: (left + (p.x / width) * (right - left)) * small.width,
        y: (top + (p.y / height) * (bottom - top)) * small.height,
      })),
    }));
  return { image: close, onPhoto };
}

/**
 * Difference hash: 64 bits from a 9 × 8 grey thumbnail. The same photo re-saved,
 * resized or slightly recompressed gives the same hash.
 */
export async function imageHash(image: Buffer) {
  const pixels = await sharp(image).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let bits = 0n;
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++)
      bits = (bits << 1n) | (pixels[row * 9 + col] > pixels[row * 9 + col + 1] ? 1n : 0n);
  return bits.toString(16).padStart(16, '0');
}

/**
 * Words that are (part of) an IMEI or serial read off the page, also when the shop
 * spaced it out ("35 922164 626733 6"). The shop's phone and the date stay readable.
 */
export function serialWords(words: OcrWord[], serials: string[]) {
  const compact = (text: string) => westernDigits(text).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return words.filter(word => {
    const text = compact(word.text);
    return text.length >= 3 && serials.some(serial => serial.includes(text));
  });
}

/** A copy with every given word box blurred (padded, so no digit edge survives). */
export async function blurWords(image: Buffer, words: OcrWord[]) {
  const { width = 0, height = 0 } = await sharp(image).metadata();
  const pad = 8;
  const patches = await Promise.all(
    words
      .filter(word => word.box.length > 0)
      .map(async word => {
        const xs = word.box.map(p => p.x);
        const ys = word.box.map(p => p.y);
        const left = Math.max(0, Math.floor(Math.min(...xs)) - pad);
        const top = Math.max(0, Math.floor(Math.min(...ys)) - pad);
        const right = Math.min(width, Math.ceil(Math.max(...xs)) + pad);
        const bottom = Math.min(height, Math.ceil(Math.max(...ys)) + pad);
        if (right - left < 2 || bottom - top < 2) return null;
        const area = { left, top, width: right - left, height: bottom - top };
        const input = await sharp(image).extract(area).blur(Math.max(8, area.height / 2)).toBuffer();
        return { input, left, top };
      }),
  );
  const overlays = patches.filter(p => p !== null);
  return sharp(image).composite(overlays).jpeg({ quality: 82 }).toBuffer();
}
