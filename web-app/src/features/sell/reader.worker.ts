// Our own OCR on the seller's computer, off the page's thread so the form never freezes. The same
// models and the same reading code as the server (backend/docs/OCR.md). What it reads fills in the brand and
// model and decides whether the seller can publish; the server reads the photo again afterwards.
import * as ort from 'onnxruntime-web/wasm';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { readPage, withoutInk, type OcrModels, type RunModel } from '@app/lib/ocr/paddle';
import detectUrl from '../../../../backend/assets/ocr/detect.onnx?url';
import readUrl from '../../../../backend/assets/ocr/read.onnx?url';
import type { ReadAsk } from './readHere';

ort.env.wasm.wasmPaths = { wasm };
ort.env.wasm.numThreads = 1; // more needs headers that would block the photo storage's pictures

const MAX_SIDE = 2000;

async function open(url: string): Promise<RunModel> {
  const session = await ort.InferenceSession.create(url, { executionProviders: ['wasm'], logSeverityLevel: 3 });
  const input = session.inputNames[0]!;
  const output = session.outputNames[0]!;
  return async ({ data, dims }) => {
    const out = (await session.run({ [input]: new ort.Tensor('float32', data, dims) }))[output]!;
    return { data: out.data as Float32Array, dims: out.dims };
  };
}

let models: Promise<OcrModels> | undefined;

self.onmessage = async ({ data: ask }: MessageEvent<ReadAsk>) => {
  try {
    models ??= Promise.all([open(detectUrl), open(readUrl)]).then(([detect, read]) => ({ detect, read }));
    const picture = await createImageBitmap(ask.file); // turned upright, as the photo says
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
    const width = Math.round(picture.width * scale);
    const height = Math.round(picture.height * scale);
    const canvas = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
    canvas.drawImage(picture, 0, 0, width, height);
    picture.close();
    const { data } = canvas.getImageData(0, 0, width, height);
    if (ask.withoutInk) withoutInk(data, 4);
    const { text, confidence } = await readPage({ data, width, height, channels: 4 }, await models);
    self.postMessage({ text, confidence });
  } catch (error) {
    models = undefined;
    self.postMessage({ error: String(error) });
  }
};
