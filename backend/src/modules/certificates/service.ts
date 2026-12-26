import { randomUUID } from 'node:crypto';
import { checkScreenshotText, type ProofKind } from '@/lib/deviceProof';
import { prisma } from '../../db';
import { env } from '../../env';
import { ApiError } from '../../lib/errors';
import { keyedHash } from '../../lib/hash';
import { privateStorage, storage } from '../../lib/storage';
import { findType } from '../../reference';
import { fullSize } from '../uploads/images';
import { bothReadings, checkCertificateText, type CertificateProblem, type TextCheck } from './checks';
import { fakeOcr, type FakeDevice } from './fakeOcr';
import type { OcrProvider, OcrResult, ReadOptions } from './ocr';
import { OcrBusy, paddleOcr } from './paddleOcr';
import { blurWords, imageHash, serialWords } from './photo';
import { noStampDetector } from './stamp';

// POST /test-certificates (BACKEND_PLAN B4.3): docs/API.md → Shop test
// certificates, steps 1–8. Answers in a few seconds: one OCR call, the rest local.

export type CertificateDevice = { kind: ProofKind; category: string; type: string; brand: string; model?: string };

let ocrOverride: ((device: FakeDevice) => OcrProvider) | null = null;
/** Tests only: read certificates with this instead (e.g. a scripted page of text). */
export const useOcrForTests = (ocr: typeof ocrOverride) => {
  ocrOverride = ocr;
};

/** Our own reader (docs/OCR.md). OCR_MODE=fake is for tests, whose photos are only noise. */
function ocrFor(device: FakeDevice): OcrProvider {
  if (ocrOverride) return ocrOverride(device);
  return env.OCR_MODE === 'fake' ? fakeOcr(device) : paddleOcr;
}

/** A listing that counts as "another listing" for reuse: still for sale or sold through Madmoon Deals. */
const liveListing = { listing: { status: { not: 'withdrawn' as const } } };

/** In `problems` of a certificate an admin rejected in the review queue (B8.3); never sent to the app. */
export const ADMIN_REJECTED = 'admin_rejected';

/** A screenshot read this clearly, with a serial number to catch it twice, needs no person to look at it. */
const CLEAR_SCREENSHOT = 0.85;
/** Below this it is blurry: say so, rather than "a different device". */
const MIN_SCREENSHOT_CONFIDENCE = 0.75;

export async function checkCertificate(userId: string, photo: Buffer, device: CertificateDevice) {
  const type = findType(device.category, device.type);
  if (!type) throw new ApiError(422, 'VALIDATION', `No type ${device.type} in ${device.category}`);
  if (!type.requiresTestCertificate)
    throw new ApiError(422, 'VALIDATION', `${device.type} listings don't need a test certificate`);

  // Upright and without EXIF, so OCR word boxes match the copy we blur.
  const image = await fullSize(photo, 2000);
  const screenshot = device.kind === 'device_screenshot';
  const read = (options?: ReadOptions) =>
    ocrFor(device)
      .read(image, options)
      .catch(error => {
        if (error instanceof OcrBusy) throw new ApiError(503, 'INTERNAL', 'Many photos are being checked: try again in a minute');
        throw error;
      });
  const [ocr, stamp, hash] = await Promise.all([
    read(),
    screenshot ? null : noStampDetector.detect(image),
    imageHash(image),
  ]);
  const knownModels = type.models?.[device.brand] ?? [];
  const chosen = { brand: device.brand, model: device.model, knownModels };
  const check = (page: OcrResult): TextCheck =>
    screenshot
      ? checkScreenshotText(page.confidence < MIN_SCREENSHOT_CONFIDENCE ? '' : page.text, chosen)
      : checkCertificateText(page, chosen, new Date());
  let text = check(ocr);
  const pages = [ocr];
  if (!screenshot && text.problems.length) {
    // The stamp may sit on the name or the date: look again without its ink.
    const again = await read({ withoutInk: true });
    text = bothReadings(text, check(again));
    pages.push(again);
  }
  const problems: CertificateProblem[] = [...text.problems];
  if (stamp?.found === false) problems.push('no_stamp');

  // Step 7: the same photo, or the same IMEI / serial, on another listing, or
  // on one an admin rejected (B8.3: a fake doesn't come back on a new listing).
  const serialHashes = text.serials.map(serial => keyedHash('serial', serial));
  const reused = await prisma.testCertificate.findFirst({
    where: {
      OR: [{ imageHash: hash }, ...(serialHashes.length ? [{ serialHashes: { hasSome: serialHashes } }] : [])],
      AND: [{ OR: [liveListing, { problems: { has: ADMIN_REJECTED } }] }],
    },
    select: { id: true },
  });
  if (reused) problems.push('already_used');

  const name = `certificates/${randomUUID()}`;
  const [photoUrl, blurredUrl] = await Promise.all([
    privateStorage.put(`${name}.jpg`, image), // the original: admins only
    // Buyers never see a screenshot: settings can show a phone number, not only the IMEI.
    screenshot
      ? null
      : blurWords(image, serialWords(pages.flatMap(page => page.words), text.serials)).then(blurred => storage.put(`${name}_blurred.jpg`, blurred)),
  ]);

  return prisma.testCertificate.create({
    data: {
      userId,
      kind: device.kind,
      status: problems.length ? 'failed' : 'passed',
      problems,
      category: device.category,
      type: device.type,
      brand: device.brand,
      model: device.model,
      shopName: text.shopName,
      shopPhone: text.shopPhone,
      testedAt: text.testedAt,
      device: text.device,
      specs: text.specs,
      photoUrl,
      blurredUrl,
      imageHash: hash,
      serialHashes,
      ocrProvider: ocr.provider,
      ocrText: pages.map(page => page.text).join('\n\n'), // for disputes; never returned to the app
      // false = an admin looks at it (admin/queues.ts).
      stampChecked: stamp ? stamp.found !== null : ocr.confidence >= CLEAR_SCREENSHOT && text.serials.length > 0,
    },
  });
}

/** docs/API.md `CertificateCheck`: what the seller sees (no OCR text, no photo). */
export const toCertificateCheck = (c: Awaited<ReturnType<typeof checkCertificate>>) => ({
  id: c.id,
  kind: c.kind,
  status: c.status,
  problems: c.problems,
  ...(c.shopName && { shopName: c.shopName }),
  ...(c.testedAt && { testedAt: c.testedAt.toISOString() }),
  ...(c.device && { device: c.device }),
  specs: c.specs,
});
