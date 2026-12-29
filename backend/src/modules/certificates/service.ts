import { randomUUID } from 'node:crypto';
import { checkScreenshotText, type ChosenDevice, type ProofKind } from '@/lib/deviceProof';
import { bothReadings, checkCertificateText, type ReadText, type TextCheck } from '@/lib/shopReport';
import type { CertificateProblem } from '@/lib/types';
import { prisma } from '../../db';
import { env } from '../../env';
import { reportError } from '../../lib/errorReporter';
import { ApiError } from '../../lib/errors';
import { keyedHash } from '../../lib/hash';
import { privateStorage, storage } from '../../lib/storage';
import { findType } from '../../reference';
import { fakeOcr, type FakeDevice } from './fakeOcr';
import type { OcrProvider, OcrWord, ReadOptions } from './ocr';
import { OcrBusy, paddleOcr } from './paddleOcr';
import { blurWords, closeUp, imageHash, readable, serialWords } from './photo';
import { noStampDetector } from './stamp';

// POST /test-certificates (BACKEND_PLAN B4.3): docs/API.md → Shop test
// certificates, steps 1–8. The seller's computer may have read the photo already (the website), or the
// server may be too busy to: no seller is turned down for that. Then this answers at once and the
// server's own reading follows (serverCheck.ts).

export type CertificateDevice = { kind: ProofKind; category: string; type: string; brand: string; model?: string };

/** What the seller's computer read: the page, and a shop's report again without its coloured ink. */
export type SellerReading = ReadText[];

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

/** The rules on one page of text; the server and the seller's computer use the same ones. */
function checkText(page: ReadText, kind: ProofKind, chosen: ChosenDevice): TextCheck {
  return kind === 'device_screenshot'
    ? checkScreenshotText(page.confidence < MIN_SCREENSHOT_CONFIDENCE ? '' : page.text, chosen)
    : checkCertificateText(page, chosen, new Date());
}

type Page = ReadText & { words: OcrWord[] };
type Reading = { provider: string; pages: Page[]; text: TextCheck };

/** `ocrProvider` of a photo the server hasn't read yet: read by the seller's computer, or by nobody. */
export const SELLER_COMPUTER = 'seller-computer';
const NOT_READ = 'not-read-yet';

const chosenDevice = (device: CertificateDevice): ChosenDevice => ({
  brand: device.brand,
  model: device.model,
  knownModels: findType(device.category, device.type)?.models?.[device.brand] ?? [],
});

/** The server reads the photo. `photo`: as the seller sent it, when it is still here (only `image` is kept). */
export async function readProof(image: Buffer, device: CertificateDevice, { nobodyWaits = false, photo = image } = {}): Promise<Reading> {
  const read = (from: Buffer, options?: ReadOptions) => ocrFor(device).read(from, { ...options, nobodyWaits });
  const chosen = chosenDevice(device);
  const first = await read(image);
  const pages = [first];
  let text = checkText(first, device.kind, chosen);
  if (device.kind === 'shop_certificate' && text.problems.length) {
    // Photographed from far away: look closer first. And the stamp may sit on the name or the date: look without its ink.
    const close = await closeUp(photo, image, first.words);
    for (const withoutInk of close ? [false, true] : [true]) {
      const seen = await read(close?.image ?? image, { withoutInk });
      const again = close ? { ...seen, words: close.onPhoto(seen.words) } : seen;
      text = bothReadings(text, checkText(again, device.kind, chosen));
      pages.push(again);
      if (!text.problems.length) break;
    }
  }
  return { provider: first.provider, pages, text };
}

/**
 * The seller's computer read it, and by our rules that passes: enough to publish with. Anyone can
 * send any text, so it only counts until the server has read the photo too (serverCheck.ts), and
 * not at all from a seller whose computer was wrong before.
 */
async function sellerReading(userId: string, device: CertificateDevice, sent: SellerReading): Promise<Reading | undefined> {
  if (!sent.length) return undefined;
  const chosen = chosenDevice(device);
  const text = sent.map(page => checkText(page, device.kind, chosen)).reduce(bothReadings);
  if (text.problems.length) return undefined; // the server's own reading decides
  const wrongBefore = await prisma.testCertificate.findFirst({ where: { userId, serverCheck: 'disagreed' }, select: { id: true } });
  return wrongBefore ? undefined : { provider: SELLER_COMPUTER, pages: sent.map(page => ({ ...page, words: [] })), text };
}

/** The server can't read it now (too many in line, too slow, broken): that is our problem, not the seller's. */
function readLater(error: unknown): Reading {
  if (!(error instanceof OcrBusy)) void reportError(error, 'reading a proof photo');
  return { provider: NOT_READ, pages: [], text: { problems: [], specs: [], serials: [] } };
}

/** Step 7: the same photo, or the same IMEI / serial, on another listing, or on one an admin rejected (B8.3: a fake doesn't come back on a new listing). */
async function alreadyUsed(hash: string, serialHashes: string[], except?: string) {
  const reused = await prisma.testCertificate.findFirst({
    where: {
      ...(except && { id: { not: except } }),
      OR: [{ imageHash: hash }, ...(serialHashes.length ? [{ serialHashes: { hasSome: serialHashes } }] : [])],
      AND: [{ OR: [liveListing, { problems: { has: ADMIN_REJECTED } }] }],
    },
    select: { id: true },
  });
  return !!reused;
}

/** Everything a reading says about the photo, as the certificate's row keeps it. `name`: where its files go. */
export async function judge(image: Buffer, device: CertificateDevice, { provider, pages, text }: Reading, name: string, except?: string) {
  const screenshot = device.kind === 'device_screenshot';
  const byServer = provider !== SELLER_COMPUTER && provider !== NOT_READ;
  const [stamp, hash] = await Promise.all([screenshot ? null : noStampDetector.detect(image), imageHash(image)]);
  const serialHashes = text.serials.map(serial => keyedHash('serial', serial));
  const problems: CertificateProblem[] = [...text.problems];
  if (stamp?.found === false) problems.push('no_stamp');
  if (await alreadyUsed(hash, serialHashes, except)) problems.push('already_used');
  // Buyers never see a screenshot: settings can show a phone number, not only the IMEI. And only the
  // server knows where on the photo the IMEI is: no copy for buyers before it has read it.
  const blurredUrl =
    screenshot || !byServer
      ? null
      : await storage.put(`${name}_blurred.jpg`, await blurWords(image, serialWords(pages.flatMap(page => page.words), text.serials)));
  return {
    problems,
    shopName: text.shopName ?? null,
    shopPhone: text.shopPhone ?? null,
    testedAt: text.testedAt ?? null,
    device: text.device ?? null,
    specs: text.specs,
    blurredUrl,
    imageHash: hash,
    // Only IMEIs the server saw: with made-up ones, a scammer could block somebody else's device.
    serialHashes: byServer ? serialHashes : [],
    ocrProvider: provider,
    ocrText: pages.map(page => page.text).join('\n\n'), // for disputes; never returned to the app
    // false = an admin looks at it (admin/queues.ts).
    stampChecked: byServer && (stamp ? stamp.found !== null : pages[0].confidence >= CLEAR_SCREENSHOT && text.serials.length > 0),
  };
}

export async function checkCertificate(userId: string, photo: Buffer, device: CertificateDevice, sent: SellerReading = []) {
  const type = findType(device.category, device.type);
  if (!type) throw new ApiError(422, 'VALIDATION', `No type ${device.type} in ${device.category}`);
  if (!type.requiresTestCertificate)
    throw new ApiError(422, 'VALIDATION', `${device.type} listings don't need a test certificate`);

  const image = await readable(photo);
  const reading = (await sellerReading(userId, device, sent)) ?? (await readProof(image, device, { photo }).catch(readLater));
  const readYet = reading.provider !== SELLER_COMPUTER && reading.provider !== NOT_READ;
  const name = `certificates/${randomUUID()}`;
  const judged = await judge(image, device, reading, name);
  const photoUrl = await privateStorage.put(`${name}.jpg`, image); // the original: admins only
  const status = judged.problems.length ? 'failed' : 'passed';
  return prisma.testCertificate.create({
    data: {
      ...judged,
      userId,
      kind: device.kind,
      status,
      category: device.category,
      type: device.type,
      brand: device.brand,
      model: device.model,
      photoUrl,
      // A failed one can't be published with: nothing to look at again.
      ...(!readYet && status === 'passed' && { serverCheck: 'pending' as const, serverCheckAt: new Date() }),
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
  // Not read by the server yet: buyers see the proof once it has. Without `device`, nobody has read it.
  ...(c.serverCheck === 'pending' && { pending: true }),
});
