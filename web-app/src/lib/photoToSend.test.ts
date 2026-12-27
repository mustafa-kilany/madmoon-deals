// What happens around the shrinking itself, which needs a real browser: e2e/sell.spec.ts looks at the photo sent.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHOTO_MAX_BYTES, photoToSend } from './photoToSend';

const photo = (bytes: number) => new File([new Uint8Array(bytes)], 'IMG_0001.jpg', { type: 'image/jpeg' });

afterEach(() => vi.unstubAllGlobals());

describe('photoToSend', () => {
  it('sends the photo as it is when this browser can’t open it', async () => {
    const opened = vi.fn(() => {
      throw new Error('no pictures here');
    });
    vi.stubGlobal('Image', opened);
    const file = photo(2000);
    await expect(photoToSend(file)).resolves.toBe(file);
    expect(opened).toHaveBeenCalledOnce();
  });

  it('says so, without sending it, when it is too large for the server and can’t be made smaller', async () => {
    await expect(photoToSend(photo(PHOTO_MAX_BYTES + 1))).rejects.toMatchObject({ code: 'VALIDATION', status: 413 });
    const file = photo(PHOTO_MAX_BYTES);
    await expect(photoToSend(file)).resolves.toBe(file);
  });

  it('doesn’t open a photo the seller removed while it waited', async () => {
    const opened = vi.fn();
    vi.stubGlobal('Image', opened);
    const stop = new AbortController();
    stop.abort();
    await photoToSend(photo(2000), stop.signal);
    expect(opened).not.toHaveBeenCalled();
  });
});
