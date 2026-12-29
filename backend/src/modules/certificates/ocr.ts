// Reading the text off a certificate photo. The checks only see OcrResult, so
// the reader can change (docs/OCR.md) without touching them.

export type OcrWord = {
  text: string;
  confidence: number; // 0–1
  /** Corners in pixels, clockwise from top-left: where to blur IMEI / serials. */
  box: { x: number; y: number }[];
};

export type OcrResult = {
  provider: string;
  text: string; // the whole page, line breaks kept
  words: OcrWord[];
  confidence: number; // average over the letters, 0–1
};

export type ReadOptions = {
  /** Without coloured ink: print under a blue or red stamp shows again. */
  withoutInk?: boolean;
  /** No seller waits for it: it may join a long line, and take longer. */
  nobodyWaits?: boolean;
  /** Tests: give up on the photo after this long. */
  tooLongMs?: number;
};

export interface OcrProvider {
  readonly name: string;
  read(image: Buffer, options?: ReadOptions): Promise<OcrResult>;
}
