import sharp, { type JpegOptions, type Region } from 'sharp';
import { ApiError } from '../../lib/errors';

// Every uploaded photo goes through here (docs/API.md → POST /uploads/listing-photo):
// the real file type is read from its bytes, not its name; it's turned upright
// (camera orientation) and re-encoded, which drops every bit of EXIF data
// (camera GPS position included); it's resized; thumbnails are cropped square.
// A JPEG has no see-through parts: a cut-out's are white, not the black they'd turn into.

const ACCEPTED = new Set(['jpeg', 'png', 'webp']);
const MIN_BYTES = 1024;
// S4.2: a small file can claim a huge picture (a decompression bomb). The app sends at most
// 2000 px photos; 40 million pixels leaves room for any camera, read from the header only.
export const MAX_PIXELS = 40_000_000;

const unusable = (field: string, detail: string) =>
  new ApiError(422, 'VALIDATION', `"${field}" is not a usable photo (${detail})`);

/** Throws VALIDATION unless the bytes are a JPEG, PNG or WebP image. */
export async function checkImage(data: Buffer, field: string) {
  if (data.length < MIN_BYTES) throw unusable(field, `${data.length} bytes`);
  const meta = await sharp(data)
    .metadata()
    .catch(() => {
      throw unusable(field, 'not an image');
    });
  if (!meta.format || !ACCEPTED.has(meta.format)) throw unusable(field, `type ${meta.format ?? 'unknown'}`);
  if ((meta.width ?? 0) * (meta.height ?? 0) * (meta.pages ?? 1) > MAX_PIXELS) throw unusable(field, 'too many pixels');
  return meta;
}

/** A photo cut off on its way (a lost connection) has a good header, so only drawing it finds out. */
const drawn = (image: Promise<Buffer>) =>
  image.catch(() => {
    throw unusable('photo', 'damaged or cut short');
  });

/** Upright JPEG, longest side at most `maxSide` px, no metadata. `part`: only this much of the upright photo. */
export const fullSize = (data: Buffer, maxSide: number, jpeg: JpegOptions = { quality: 82 }, part?: Region) =>
  drawn(
    (part ? sharp(data).rotate().extract(part) : sharp(data).rotate())
      .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' })
      .jpeg({ ...jpeg, mozjpeg: true })
      .toBuffer(),
  );

/** Upright square JPEG of `side` px, centre-cropped, no metadata. */
export const square = (data: Buffer, side: number) =>
  drawn(
    sharp(data)
      .rotate()
      .resize(side, side, { fit: 'cover' })
      .flatten({ background: '#fff' })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer(),
  );
