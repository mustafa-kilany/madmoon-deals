// Reading a proof photo on the seller's own computer (reader.worker.ts). Only where it costs the seller
// nothing they'd notice: a computer with a mouse and some power. Phones skip it: the server reads there.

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

/** The photo's text, or '' if this computer couldn't read it: the seller then types the brand, as before. */
export function readPhotoHere(file: File): Promise<string> {
  return new Promise(resolve => {
    const worker = new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' });
    // One photo, one worker: its memory is free again as soon as it is done.
    const done = (text: string) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(text);
    };
    const timer = setTimeout(() => done(''), PATIENCE_MS);
    worker.onmessage = ({ data }: MessageEvent<{ text?: string }>) => done(data.text ?? '');
    worker.onerror = () => done('');
    worker.postMessage(file);
  });
}
