import { Worker } from 'node:worker_threads';
import type { PageText } from '@/lib/ocr/paddle';
import type { OcrProvider, ReadOptions } from './ocr';

// Our own OCR (docs/OCR.md): PaddleOCR's two small models on this server's processor. No
// outside service, no key, no cost per photo, and the photo never leaves the server. This is
// the server's side of the thread that does the work (paddleWorker.ts); everything around the
// models is @/lib/ocr/paddle, which the website shares.

/**
 * A photo that takes longer than this has gone wrong. The thread gives up by itself, between two runs of a
 * model: ending a thread in the middle of a run ends the whole server (onnxruntime, seen 2026-12-26).
 */
const TOO_LONG_MS = 45_000;
/** No answer even then: the photo fails, and the thread is left alone until it does answer. */
const GRACE_MS = 15_000;
/** With no photos for a while, the thread ends and its memory (about 200 MB) is free again. */
const IDLE_MS = 5 * 60_000;

let worker: Worker | undefined;
let idle: NodeJS.Timeout | undefined;

function stop() {
  clearTimeout(idle);
  const old = worker;
  worker = undefined;
  return old?.terminate();
}

function readOne(image: Buffer, { withoutInk = false, tooLongMs = TOO_LONG_MS }: ReadOptions): Promise<PageText> {
  clearTimeout(idle);
  // tsx runs this file; a new thread has to be told to as well.
  worker ??= new Worker(new URL('./paddleWorker.ts', import.meta.url), { execArgv: ['--import', 'tsx'] });
  const mine = worker;
  mine.ref();
  return new Promise<PageText>((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      // Only ours: Node keeps listeners of its own on a thread.
      mine.off('message', onMessage).off('error', onError).off('exit', onExit);
      if (worker !== mine) return;
      mine.unref(); // a waiting reader never keeps the server from shutting down
      idle = setTimeout(stop, IDLE_MS);
      idle.unref();
    };
    const fail = (error: Error) => {
      void stop();
      done();
      reject(error);
    };
    const timer = setTimeout(() => {
      worker = undefined; // the next photo gets a new thread
      mine.once('message', () => void mine.terminate()).on('error', () => {});
      mine.unref();
      done();
      reject(new Error('OCR took too long'));
    }, tooLongMs + GRACE_MS);
    const onMessage = (answer: { page?: PageText; error?: string }) => {
      if (!answer.page) return fail(new Error(`OCR failed: ${answer.error}`));
      done();
      resolve(answer.page);
    };
    const onError = (error: unknown) => fail(error instanceof Error ? error : new Error(String(error)));
    const onExit = () => fail(new Error('The OCR thread stopped'));
    mine.on('message', onMessage).on('error', onError).on('exit', onExit);
    mine.postMessage({ image: new Uint8Array(image), withoutInk, until: Date.now() + tooLongMs });
  });
}

let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;
/** Beyond this many photos in line, a seller would wait too long: better to say so. */
const MAX_WAITING = 8;

export class OcrBusy extends Error {}

/** A seller is waiting for a photo right now. */
export const ocrIsBusy = () => waiting > 0;

export const paddleOcr: OcrProvider = {
  name: 'paddleocr',
  async read(image, options = {}) {
    if (waiting >= MAX_WAITING) throw new OcrBusy('Too many photos waiting to be read');
    waiting++;
    // One photo at a time, so many sellers at once can't use up the server's memory.
    const mine = queue.then(() => readOne(image, options)).finally(() => waiting--);
    queue = mine.catch(() => {});
    return { provider: 'paddleocr', ...(await mine) };
  },
};

/** Tests: end the thread so the process can finish. */
export const stopOcr = stop;
