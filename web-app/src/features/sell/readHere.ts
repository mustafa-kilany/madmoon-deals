// Reading a proof photo on the seller's own computer (reader.worker.ts), so they can publish without waiting
// for the server. Only where it costs the seller nothing they'd notice: a computer with a mouse and some
// power. Phones skip it: the server reads there.
import type { ChosenDevice, ProofKind } from '@app/lib/deviceProof';
import { checkCertificateText, type ReadText } from '@app/lib/shopReport';

export function canReadHere(): boolean {
  if (typeof window === 'undefined' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
  const { deviceMemory, connection, hardwareConcurrency } = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    (deviceMemory ?? 8) >= 4 &&
    hardwareConcurrency >= 4 &&
    !connection?.saveData
  );
}

/** The first photo also downloads the reader (about 28 MB, kept by the browser). */
const PATIENCE_MS = 45_000;
/** The server takes no longer page (docs/API.md). */
const MAX_TEXT = 3000;

/** What the worker is asked: a photo, and whether to look without its coloured ink (a stamp over the print). */
export type ReadAsk = { file: File; withoutInk: boolean };

/** The photo's text, or undefined if this computer couldn't read it: the server then does, as for phones. */
export function readPhotoHere(file: File, withoutInk = false): Promise<ReadText | undefined> {
  return new Promise(resolve => {
    const worker = new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' });
    // One photo, one worker: its memory is free again as soon as it is done.
    const done = (page?: ReadText) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(page?.text ? { text: page.text.slice(0, MAX_TEXT), confidence: page.confidence } : undefined);
    };
    const timer = setTimeout(done, PATIENCE_MS);
    worker.onmessage = ({ data }: MessageEvent<Partial<ReadText>>) => done(data.text ? { text: data.text, confidence: data.confidence ?? 0 } : undefined);
    worker.onerror = () => done();
    worker.postMessage({ file, withoutInk } satisfies ReadAsk);
  });
}

/** Everything the server wants to know from this computer: a shop's report that doesn't pass is read again without its ink, as the server does. */
export async function readProofHere(first: ReadText, file: File, kind: ProofKind, chosen: ChosenDevice, read = readPhotoHere): Promise<ReadText[]> {
  if (kind !== 'shop_certificate' || !checkCertificateText(first, chosen, new Date()).problems.length) return [first];
  const again = await read(file, true);
  return again ? [first, again] : [first];
}
