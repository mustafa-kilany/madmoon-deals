import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parentPort } from 'node:worker_threads';
import { readPage, withoutInk, type OcrModels, type RunModel } from '@/lib/ocr/paddle';
import * as ort from 'onnxruntime-node';
import sharp from 'sharp';

// The reading itself, on a thread of its own (paddleOcr.ts starts it): a photo takes about a
// second of solid work, and live bids and chat must not wait for it.

const MODELS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../assets/ocr');

/** When to give up on the photo being read. */
let until = Infinity;

async function open(file: string): Promise<RunModel> {
  const session = await ort.InferenceSession.create(path.join(MODELS, file), {
    // The API shares this processor: one core, and memory given back after each photo.
    intraOpNumThreads: 1,
    interOpNumThreads: 1,
    enableCpuMemArena: false,
    enableMemPattern: false,
    logSeverityLevel: 3, // errors only: the models carry harmless warnings
  });
  const [input] = session.inputNames;
  const [output] = session.outputNames;
  return async ({ data, dims }) => {
    if (Date.now() > until) throw new Error('it took too long');
    const out = (await session.run({ [input]: new ort.Tensor('float32', data, dims) }))[output];
    return { data: out.data as Float32Array, dims: out.dims };
  };
}

const models: Promise<OcrModels> = Promise.all([open('detect.onnx'), open('read.onnx')]).then(([detect, read]) => ({ detect, read }));
models.catch(() => {}); // each photo below reports it

parentPort!.on('message', async (ask: { image: Uint8Array; withoutInk: boolean; until: number }) => {
  try {
    until = ask.until;
    const { data, info } = await sharp(ask.image)
      .flatten({ background: '#fff' })
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (ask.withoutInk) withoutInk(data, info.channels);
    const page = await readPage({ data, width: info.width, height: info.height, channels: info.channels as 3 | 4 }, await models);
    parentPort!.postMessage({ page });
  } catch (error) {
    parentPort!.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
});
