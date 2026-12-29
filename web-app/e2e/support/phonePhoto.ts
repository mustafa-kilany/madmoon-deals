// A photo as a phone saves it, and a look at what the page then sends (src/lib/photoToSend.ts).
import type { Page } from '@playwright/test';

/** The notes a camera adds: "turn it a quarter to the right", and that it was taken in Amman. */
function cameraNotes(): Buffer {
  const tiff = Buffer.alloc(140);
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.writeUInt16LE(tag, at);
    tiff.writeUInt16LE(type, at + 2);
    tiff.writeUInt32LE(count, at + 4);
    tiff.writeUInt32LE(value, at + 8);
  };
  const degrees = (at: number, [d, m, s]: number[]) => [d, m, s].forEach((n, i) => (tiff.writeUInt32LE(n!, at + i * 8), tiff.writeUInt32LE(1, at + i * 8 + 4)));
  tiff.write('II*\0', 0, 'latin1');
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  entry(10, 0x0112, 3, 1, 6); // orientation
  entry(22, 0x8825, 4, 1, 38); // where the place is
  tiff.writeUInt16LE(4, 38);
  entry(40, 1, 2, 2, 'N'.charCodeAt(0));
  entry(52, 2, 5, 3, 92);
  entry(64, 3, 2, 2, 'E'.charCodeAt(0));
  entry(76, 4, 5, 3, 116);
  degrees(92, [31, 57, 14]);
  degrees(116, [35, 54, 38]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(2 + 6 + tiff.length, 2);
  return Buffer.concat([head, Buffer.from('Exif\0\0', 'latin1'), tiff]);
}

/** Red on the left, blue on the right, with grain so it weighs what a real photo does. A PNG has nothing on the left. */
async function draw(page: Page, type: 'image/jpeg' | 'image/png', width: number, height: number, quality?: number): Promise<Buffer> {
  const address = await page.evaluate(
    ([type, width, height, quality]) => {
      const sheet = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
      const canvas = sheet(width, height);
      const context = canvas.getContext('2d')!;
      const grain = sheet(512, 512);
      const dots = new ImageData(512, 512);
      for (let i = 0; i < dots.data.length; i += 4) dots.data.set([Math.random() * 255, Math.random() * 255, Math.random() * 255, 70], i);
      grain.getContext('2d')!.putImageData(dots, 0, 0);
      const half = (left: number, colour: string) => {
        for (const paint of [colour, context.createPattern(grain, 'repeat')!]) {
          context.fillStyle = paint;
          context.fillRect(left, 0, width / 2, height);
        }
      };
      if (type === 'image/jpeg') half(0, 'rgb(210, 20, 20)');
      half(width / 2, 'rgb(20, 20, 210)');
      return canvas.toDataURL(type, quality);
    },
    [type, width, height, quality] as const,
  );
  return Buffer.from(address.split(',')[1]!, 'base64');
}

/** 12 megapixels, lying on its side as phones save them: turned as its notes say, the top is red and the bottom blue. */
export async function phonePhoto(page: Page, quality = 0.92): Promise<Buffer> {
  const jpeg = await draw(page, 'image/jpeg', 4000, 3000, quality);
  return Buffer.concat([jpeg.subarray(0, 2), cameraNotes(), jpeg.subarray(2)]);
}

/** A product cut out of its photo: a PNG with nothing on the left. */
export const cutOut = (page: Page) => draw(page, 'image/png', 1700, 1000);

type Watched = Window & { sentPhotos: File[]; savingAtOnce: number };

/** Keeps the photos the page sends (Playwright can't read a file inside a form) and how many it made at the same time. */
export const watchPhotos = (page: Page) =>
  page.addInitScript(() => {
    const watched = window as unknown as Watched;
    watched.sentPhotos = [];
    watched.savingAtOnce = 0;
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (body) {
      const file = body instanceof FormData ? (body.get('photo') ?? body.get('avatar')) : null;
      if (file instanceof File) watched.sentPhotos.push(file);
      return send.call(this, body);
    };
    let saving = 0;
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (done, ...how) {
      saving++;
      watched.savingAtOnce = Math.max(watched.savingAtOnce, saving);
      return toBlob.call(this, blob => (saving--, done(blob)), ...how);
    };
  });

export const savingAtOnce = (page: Page) => page.evaluate(() => (window as unknown as Watched).savingAtOnce);

/** Each photo sent: its type and size, how it looks opened, and whether the camera's notes are still in it. */
export const sentPhotos = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      (window as unknown as Watched).sentPhotos.map(async file => {
        const picture = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = picture.width;
        canvas.height = picture.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(picture, 0, 0);
        // Left of the middle, averaged over the grain.
        const colour = (y: number) => {
          const { data } = context.getImageData(picture.width * 0.3, y, 40, 40);
          const [r, g, b] = [0, 1, 2].map(part => data.reduce((sum, value, i) => (i % 4 === part ? sum + value : sum), 0) / 1600);
          return Math.min(r!, g!, b!) > 240 ? 'white' : r! > b! ? 'red' : 'blue';
        };
        return {
          type: file.type,
          bytes: file.size,
          size: [picture.width, picture.height],
          top: colour(picture.height * 0.1),
          bottom: colour(picture.height * 0.9),
          notes: new TextDecoder('latin1').decode(await file.slice(0, 65_536).arrayBuffer()).includes('Exif'),
        };
      }),
    ),
  );
