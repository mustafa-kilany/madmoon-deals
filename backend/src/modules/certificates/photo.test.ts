import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { findSerials } from '@/lib/deviceProof';
import type { OcrWord } from './ocr';
import { closeUp, imageHash, serialWords } from './photo';

const words = (text: string): OcrWord[] => text.split(/\s+/).map(t => ({ text: t, confidence: 1, box: [] }));

test('only the IMEI / serial is blurred, also when spaced out; not the phone or the date', () => {
  const page = 'Tel 0791234567 IMEI 35 922164 626733 6 S/N: F2LXK9QWJ8 Date ٣٠/١٠/٢٠٢٦';
  const serials = findSerials(page.replace('35 922164 626733 6', '359221646267336'));
  const blurred = serialWords(words(page), serials).map(w => w.text);
  assert.deepEqual(blurred, ['922164', '626733', 'F2LXK9QWJ8']);
});

test('a closer look: the part with the writing, from the full photo, upright, and its words back in their place', async () => {
  // As a phone saves it: 3000 × 4000 upright, kept on its side with a note to turn it. A red paper at 1200–1800 × 1600–2400.
  const upright = await sharp({ create: { width: 3000, height: 4000, channels: 3, background: '#fff' } })
    .composite([{ input: { create: { width: 600, height: 800, channels: 3, background: '#f00' } }, left: 1200, top: 1600 }])
    .png()
    .toBuffer();
  const photo = await sharp(await sharp(upright).rotate(-90).toBuffer()).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const image = await sharp(photo).rotate().resize(1500, 2000).jpeg().toBuffer();
  const box = [{ x: 600, y: 800 }, { x: 900, y: 800 }, { x: 900, y: 1200 }, { x: 600, y: 1200 }];

  const close = (await closeUp(photo, image, [{ text: 'page', confidence: 1, box }]))!;
  const { data, info } = await sharp(close.image).raw().toBuffer({ resolveWithObject: true });
  assert.ok(info.width > 600 && info.width < 1000 && info.height > 800 && info.height < 1200, `${info.width} × ${info.height}`);
  const middle = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 3;
  assert.ok(data[middle] > 200 && data[middle + 1] < 60, 'the paper is in the middle');

  const left = (info.width - 600) / 2;
  const top = (info.height - 800) / 2;
  const [back] = close.onPhoto([{ text: 'x', confidence: 1, box: [{ x: left, y: top }, { x: left + 600, y: top + 800 }] }]);
  for (const [i, corner] of [box[0], box[2]].entries())
    assert.ok(Math.abs(back.box[i].x - corner.x) < 4 && Math.abs(back.box[i].y - corner.y) < 4, JSON.stringify(back.box));

  // Nothing to gain: the writing fills the photo, or there is none.
  const all = [{ x: 60, y: 60 }, { x: 1440, y: 1940 }];
  assert.equal(await closeUp(photo, image, [{ text: 'page', confidence: 1, box: all }]), undefined);
  assert.equal(await closeUp(photo, image, []), undefined);
});

test('the photo fingerprint survives re-saving and resizing, and tells photos apart', async () => {
  // A "paper": a few dark blocks of text on white.
  const paper = (shift: number) =>
    sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#fff"/>
        <rect x="${80 + shift}" y="100" width="500" height="60" fill="#222"/><rect x="80" y="${300 + shift}" width="700" height="40" fill="#444"/>
        <circle cx="${650 - shift}" cy="900" r="140" fill="#3050c0"/></svg>`,
      ),
    )
      .jpeg()
      .toBuffer();
  const a = await paper(0);
  const resaved = await sharp(a).resize(600).jpeg({ quality: 60 }).toBuffer();
  assert.match(await imageHash(a), /^[0-9a-f]{16}$/);
  assert.equal(await imageHash(resaved), await imageHash(a));
  assert.notEqual(await imageHash(await paper(200)), await imageHash(a));
});
