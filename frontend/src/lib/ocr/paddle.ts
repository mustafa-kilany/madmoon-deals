// Our own OCR: reads Arabic and English off a photo with two small PaddleOCR models
// (PP-OCRv5 mobile, Apache-2.0): one finds the lines of text, one reads them. This file is
// everything around the models, in plain TypeScript with no image library, so the server
// (onnxruntime-node) and the website (onnxruntime-web) read a photo the same way.
// The steps and numbers follow PaddleOCR's own (each model's inference.yml).

import { ALPHABET } from './alphabet';

export type Pixels = {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
  /** RGB or RGBA. */
  channels: 3 | 4;
};
type Tensor = { data: Float32Array; dims: readonly number[] };
export type RunModel = (input: Tensor) => Promise<Tensor>;
export type OcrModels = { detect: RunModel; read: RunModel };

export type Point = { x: number; y: number };
export type TextWord = {
  text: string;
  /** 0–1 */
  confidence: number;
  /** Corners in the photo's pixels, clockwise from the top left. */
  box: Point[];
};
export type PageText = {
  /** One row per line, top to bottom. */
  text: string;
  words: TextWord[];
  /** Average over the characters read, 0–1. */
  confidence: number;
};

// ── Finding the text ────────────────────────────────────────────────────────

const DETECT_MEAN = [0.485, 0.456, 0.406];
const DETECT_STD = [0.229, 0.224, 0.225];
const INK = 0.3;
const MIN_BOX_SCORE = 0.6;
/** The model marks a line's core; the box grows by this share of its area / outline. */
const GROW = 1.5;
const MIN_SIDE = 3;

/**
 * Adds the photo's colours at a point between pixels (bilinear) to `out`, blue first: the
 * models were trained that way. Runs a million times a photo, so it makes no objects.
 */
function addColour(p: Pixels, x: number, y: number, out: Float32Array) {
  const { data, width, height, channels } = p;
  const cx = x < 0 ? 0 : x > width - 1 ? width - 1 : x;
  const cy = y < 0 ? 0 : y > height - 1 ? height - 1 : y;
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const right = x0 < width - 1 ? channels : 0;
  const down = y0 < height - 1 ? width * channels : 0;
  const fx = cx - x0;
  const fy = cy - y0;
  const a = (1 - fx) * (1 - fy);
  const b = fx * (1 - fy);
  const c = (1 - fx) * fy;
  const d = fx * fy;
  let i = (y0 * width + x0) * channels + 2;
  for (let n = 0; n < 3; n++, i--)
    out[n]! +=
      data[i]! * a +
      data[i + right]! * b +
      data[i + down]! * c +
      data[i + down + right]! * d;
}

function detectInput(p: Pixels, maxSide: number): Tensor {
  const scale = Math.min(1, maxSide / Math.max(p.width, p.height));
  const to32 = (side: number) =>
    Math.max(32, Math.round((side * scale) / 32) * 32);
  const w = to32(p.width);
  const h = to32(p.height);
  const size = w * h;
  const data = new Float32Array(3 * size);
  const [sx, sy] = [p.width / w, p.height / h];
  const colour = new Float32Array(3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      colour.fill(0);
      addColour(p, (x + 0.5) * sx - 0.5, (y + 0.5) * sy - 0.5, colour);
      for (let c = 0; c < 3; c++)
        data[c * size + y * w + x] =
          (colour[c]! / 255 - DETECT_MEAN[c]!) / DETECT_STD[c]!;
    }
  return { data, dims: [1, 3, h, w] };
}

/** A tilted rectangle: its centre, the direction of its long side, and its sides. */
type Box = {
  cx: number;
  cy: number;
  /** Radians, between -90° and 90°. */
  angle: number;
  width: number;
  height: number;
};

/** The outline of a set of points (Andrew's monotone chain). */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const side = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]];
        if ((b!.x - a!.x) * (p.y - a!.y) - (b!.y - a!.y) * (p.x - a!.x) > 0)
          break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...side(sorted), ...side(sorted.reverse())];
}

/** The smallest rectangle, at any angle, around the points. */
function smallestBox(points: Point[]): Box {
  const outline = hull(points);
  let best: (Box & { area: number }) | undefined;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const angle = Math.atan2(b!.y - a!.y, b!.x - a!.x);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    let [minU, maxU, minV, maxV] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of outline) {
      const u = p.x * cos + p.y * sin;
      const v = p.y * cos - p.x * sin;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const [width, height] = [maxU - minU, maxV - minV];
    if (best && width * height >= best.area) continue;
    const [u, v] = [(minU + maxU) / 2, (minV + maxV) / 2];
    best = {
      cx: u * cos - v * sin,
      cy: u * sin + v * cos,
      angle,
      width,
      height,
      area: width * height,
    };
  }
  let { cx, cy, angle, width, height } = best ?? {
    cx: points[0]!.x,
    cy: points[0]!.y,
    angle: 0,
    width: 0,
    height: 0,
  };
  // Text runs along the long side, unless the box is nearly square.
  const upright = (a: number) => {
    while (a > Math.PI / 2 + 1e-9) a -= Math.PI;
    while (a <= -Math.PI / 2 + 1e-9) a += Math.PI;
    return a;
  };
  angle = upright(angle);
  if (Math.abs(angle) > Math.PI / 4) {
    [width, height] = [height, width];
    angle = upright(angle + Math.PI / 2);
  }
  return { cx, cy, angle, width, height };
}

/** The lines of text on the model's map of "ink", as boxes on the photo. */
function boxesOf(map: Tensor, p: Pixels): Box[] {
  const h = map.dims[map.dims.length - 2];
  const w = map.dims[map.dims.length - 1];
  const ink = map.data;
  const seen = new Uint8Array(w! * h!);
  const [sx, sy] = [p.width / w!, p.height / h!];
  const boxes: Box[] = [];
  const stack: number[] = [];
  for (let start = 0; start < w! * h!; start++) {
    if (seen[start] || ink[start]! <= INK) continue;
    // One blob: every touching pixel. Its row ends are enough for the outline.
    seen[start] = 1;
    stack.push(start);
    const rows = new Map<number, [number, number]>();
    let sum = 0;
    let count = 0;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w!;
      const y = (i - x) / w!;
      sum += ink[i]!;
      count++;
      const row = rows.get(y);
      if (!row) rows.set(y, [x, x]);
      else if (x < row[0]) row[0] = x;
      else if (x > row[1]) row[1] = x;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < 0 || ny < 0 || nx >= w! || ny >= h!) continue;
          const n = ny * w! + nx;
          if (seen[n] || ink[n]! <= INK) continue;
          seen[n] = 1;
          stack.push(n);
        }
    }
    if (sum / count < MIN_BOX_SCORE) continue;
    const edge: Point[] = [];
    for (const [y, [x0, x1]] of rows)
      edge.push(
        { x: x0, y },
        { x: x1 + 1, y },
        { x: x0, y: y + 1 },
        { x: x1 + 1, y: y + 1 },
      );
    const box = smallestBox(edge);
    if (Math.min(box.width, box.height) < MIN_SIDE) continue;
    const grow =
      (box.width * box.height * GROW) / (2 * (box.width + box.height));
    // Both scales are within a hair of each other; a tilted box keeps its shape.
    const scale = (sx + sy) / 2;
    boxes.push({
      cx: box.cx * sx,
      cy: box.cy * sy,
      angle: box.angle,
      width: (box.width + 2 * grow) * scale,
      height: (box.height + 2 * grow) * scale,
    });
  }
  return boxes;
}

// ── Reading a line ──────────────────────────────────────────────────────────

const LINE_HEIGHT = 48;
const MAX_LINE_WIDTH = 1600;

/** A point of the box, `u` along it and `v` down it (0–1), on the photo. */
function onPhoto(box: Box, u: number, v: number): Point {
  const [cos, sin] = [Math.cos(box.angle), Math.sin(box.angle)];
  const [dx, dy] = [(u - 0.5) * box.width, (v - 0.5) * box.height];
  return { x: box.cx + dx * cos - dy * sin, y: box.cy + dx * sin + dy * cos };
}

/** The line, straightened and 48 px high. */
function lineInput(p: Pixels, box: Box): Tensor {
  const w = Math.min(
    MAX_LINE_WIDTH,
    Math.max(16, Math.round((LINE_HEIGHT * box.width) / box.height)),
  );
  const size = LINE_HEIGHT * w;
  const data = new Float32Array(3 * size);
  // Big text is averaged down, not skipped over.
  const step = Math.max(1, Math.round(box.height / LINE_HEIGHT));
  const [cos, sin] = [Math.cos(box.angle), Math.sin(box.angle)];
  const colour = new Float32Array(3);
  for (let y = 0; y < LINE_HEIGHT; y++)
    for (let x = 0; x < w; x++) {
      colour.fill(0);
      for (let j = 0; j < step; j++)
        for (let i = 0; i < step; i++) {
          const dx = ((x + (i + 0.5) / step) / w - 0.5) * box.width;
          const dy = ((y + (j + 0.5) / step) / LINE_HEIGHT - 0.5) * box.height;
          addColour(
            p,
            box.cx + dx * cos - dy * sin - 0.5,
            box.cy + dx * sin + dy * cos - 0.5,
            colour,
          );
        }
      for (let c = 0; c < 3; c++)
        data[c * size + y * w + x] = colour[c]! / (step * step) / 127.5 - 1;
    }
  return { data, dims: [1, 3, LINE_HEIGHT, w] };
}

/** Part of a line, from `from` to `to` along it (0–1). */
function partOf(box: Box, from: number, to: number): Box {
  const { x, y } = onPhoto(box, (from + to) / 2, 0.5);
  return { ...box, cx: x, cy: y, width: box.width * (to - from) };
}

/** Whether a point of a line is ink. */
function inkOf({ data, dims }: Tensor): (x: number, y: number) => boolean {
  const w = dims[3]!;
  const size = LINE_HEIGHT * w;
  // The paper's own shade is the middle one; ink is far from it, darker or lighter.
  const green = Array.from(data.subarray(size, 2 * size)).sort((a, b) => a - b);
  const paper = green[Math.floor(green.length / 2)]!;
  const contrast = Math.max(
    paper - green[Math.floor(green.length * 0.02)]!,
    green[Math.floor(green.length * 0.98)]! - paper,
  );
  return (x, y) => Math.abs(data[size + y * w + x]! - paper) > contrast * 0.45;
}

/** Rows of paper left above and below the writing, of the 48. */
const TRIM_ROOM = 4;

/**
 * The box without its empty rows above and below the writing. The model sees each line 48 px
 * high: with half of that empty, small print reached it tiny and it skipped the thin letters
 * (photographed Arabic: 57% of the words right, 97% trimmed; docs/OCR.md).
 */
function trimmed(box: Box, line: Tensor): Box {
  const w = line.dims[3]!;
  const isInk = inkOf(line);
  // A speck is not writing.
  const least = Math.max(2, w * 0.01);
  let first = -1;
  let last = -1;
  for (let y = 0; y < LINE_HEIGHT; y++) {
    let inked = 0;
    for (let x = 0; x < w; x++) if (isInk(x, y)) inked++;
    if (inked < least) continue;
    if (first < 0) first = y;
    last = y;
  }
  const from = Math.max(0, first - TRIM_ROOM);
  const to = Math.min(LINE_HEIGHT, last + 1 + TRIM_ROOM);
  // Nothing written, only a rule or a smudge, or hardly anything to gain.
  if (first < 0 || to - from < 12 || to - from > 42) return box;
  const { x, y } = onPhoto(box, 0.5, (from + to) / 2 / LINE_HEIGHT);
  return {
    ...box,
    cx: x,
    cy: y,
    height: (box.height * (to - from)) / LINE_HEIGHT,
  };
}

/** The gaps between words, as this share of the line's height or more. */
const WORD_GAP = 0.2;

/** Where each word of a line starts and ends (0–1): the stretches with ink in them. */
function wordSpans(line: Tensor): [number, number][] {
  const w = line.dims[3];
  const isInk = inkOf(line);
  const spans: [number, number][] = [];
  let lastInk = -Infinity;
  for (let x = 0; x < w!; x++) {
    let inked = 0;
    for (let y = 3; y < LINE_HEIGHT - 3; y++) if (isInk(x, y)) inked++;
    if (inked < 1) continue;
    if (x - lastInk > LINE_HEIGHT * WORD_GAP) spans.push([x, x + 1]);
    else spans[spans.length - 1]![1] = x + 1;
    lastInk = x;
  }
  const pad = LINE_HEIGHT * WORD_GAP * 0.45;
  return spans.map(([a, b]) => [
    Math.max(0, a - pad) / w!,
    Math.min(w!, b + pad) / w!,
  ]);
}

type Letter = { char: string; confidence: number; at: number };

/** The model's answer, step by step along the line, left to right. */
function letters(out: Tensor): Letter[] {
  const [, steps, classes] = out.dims;
  const found: Letter[] = [];
  let last = 0;
  for (let t = 0; t < steps!; t++) {
    let top = 0;
    let score = -Infinity;
    for (let c = 0; c < classes!; c++) {
      const s = out.data[t * classes! + c]!;
      if (s > score) {
        score = s;
        top = c;
      }
    }
    // The same letter over several steps is one letter; 0 is a gap.
    if (top !== 0 && top !== last)
      found.push({
        char: ALPHABET[top - 1] ?? '',
        confidence: score,
        at: (t + 0.5) / steps!,
      });
    last = top;
  }
  return found;
}

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufefe]/;
const isArabic = ({ char }: { char: string }) =>
  ARABIC.test(char) && !LEFT_TO_RIGHT.test(char);
const MIRROR: Record<string, string> = {
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '<': '>',
  '>': '<',
};
/** Reads left to right even inside Arabic: "iPhone 14", "079 123 4567", "25/10/2026". */
const LEFT_TO_RIGHT = /[A-Za-z0-9\u0660-\u0669\u06f0-\u06f9.,:/+%\-_*#@&]/;

/**
 * The model reads what it sees from left to right, so Arabic comes out backwards. Turns a
 * line with Arabic in it into reading order, keeping numbers and English words as they are.
 */
export function readingOrder<T extends { char: string }>(line: T[]): T[] {
  if (!line.some(isArabic)) return line;
  const groups: T[][] = [];
  let run = false;
  line.forEach((letter, i) => {
    const next = line[i + 1]?.char ?? '';
    const ltr =
      LEFT_TO_RIGHT.test(letter.char) ||
      // A space between two English words belongs to them.
      (letter.char === ' ' && run && LEFT_TO_RIGHT.test(next));
    if (ltr && run) groups[groups.length - 1]!.push(letter);
    else groups.push([letter]);
    run = ltr;
  });
  return groups
    .reverse()
    .flatMap(g =>
      g.length === 1 && MIRROR[g[0]!.char]
        ? [{ ...g[0]!, char: MIRROR[g[0]!.char]! }]
        : g,
    );
}

/** The words of a line, with where each one is on the photo. */
function wordsOf(line: Letter[], box: Box): TextWord[] {
  const words: Letter[][] = [[]];
  for (const letter of line)
    if (letter.char === ' ') words.push([]);
    else words[words.length - 1]!.push(letter);
  const letterWidth = (box.height / box.width) * 0.6;
  return words
    .filter(w => w.length > 0)
    .map(w => {
      const at = w.map(l => l.at);
      const from = Math.max(0, Math.min(...at) - letterWidth);
      const to = Math.min(1, Math.max(...at) + letterWidth);
      return {
        text: w.map(l => l.char).join(''),
        confidence: w.reduce((sum, l) => sum + l.confidence, 0) / w.length,
        box: [
          onPhoto(box, from, 0),
          onPhoto(box, to, 0),
          onPhoto(box, to, 1),
          onPhoto(box, from, 1),
        ],
      };
    });
}

// ── The page ────────────────────────────────────────────────────────────────

type Line = { box: Box; words: TextWord[]; letters: number; sum: number };

/** Lines side by side ("Model name     iPhone 14 Pro") make one row, on a tilted photo too. */
function rowsOf(lines: Line[]): Line[][] {
  // How the page is tilted: the long lines know best.
  const longest = [...lines].sort((a, b) => b.box.width - a.box.width);
  const tilts = longest
    .slice(0, Math.max(1, Math.ceil(lines.length / 2)))
    .map(l => l.box.angle)
    .sort((a, b) => a - b);
  const tilt = tilts[Math.floor(tilts.length / 2)] ?? 0;
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const down = ({ box }: Line) => box.cy * cos - box.cx * sin;
  const along = ({ box }: Line) => box.cx * cos + box.cy * sin;

  const rows: Line[][] = [];
  for (const line of [...lines].sort((a, b) => down(a) - down(b))) {
    const row = rows[rows.length - 1];
    const last = row?.[row.length - 1];
    if (
      last &&
      Math.abs(down(last) - down(line)) <
        0.5 * Math.min(last.box.height, line.box.height)
    )
      row.push(line);
    else rows.push([line]);
  }
  return rows.map(row => {
    row.sort((a, b) => along(a) - along(b));
    if (!row.some(hasArabic)) return row;
    // Right to left, but English pieces next to each other stay in their own order: a stamp
    // can split "iPhone 13 Pro" in two, and "Pro … iPhone 13" is another phone.
    const parts: Line[][] = [];
    for (const line of row) {
      const part = parts[parts.length - 1];
      if (part && !hasArabic(line) && !hasArabic(part[0]!)) part.push(line);
      else parts.push([line]);
    }
    return parts.reverse().flat();
  });
}

const hasArabic = (line: Line) => line.words.some(w => ARABIC.test(w.text));
const textOf = (line: Line) => line.words.map(w => w.text).join(' ');

/** The end of a long device name, alone on the next line: "Redmi Note 10 Pro" / "Max". */
const NAME_END =
  /^(?:(?:pro|max|plus|ultra|mini|lite|fe|edge|neo|fold|flip|[45]g|\+)\s*)+$/i;

/** Such an end joins the line right above it, wherever else on the page a row runs beside it. */
function joinNames(lines: Line[]): Line[] {
  const joined = new Set<Line>();
  for (const end of lines) {
    if (!NAME_END.test(textOf(end))) continue;
    const { cx, cy, width, height } = end.box;
    const above = lines.find(line => {
      const down = cy - line.box.cy;
      return (
        line !== end &&
        /\d/.test(textOf(line)) &&
        down > 0.6 * height &&
        down < 2.2 * height &&
        Math.abs(line.box.height - height) < 0.35 * height &&
        width < line.box.width &&
        Math.abs(cx - line.box.cx) < line.box.width / 2
      );
    });
    if (!above) continue;
    above.words.push(...end.words);
    joined.add(end);
  }
  return lines.filter(line => !joined.has(line));
}

/** Letters below this are noise: a logo, an icon, a pattern. */
const MIN_LINE_CONFIDENCE = 0.5;

/** Below this, the photo may be the wrong way up: worth a second look. */
const CLEAR = 0.8;

type Reading = PageText & {
  /** Lines that could be read, and lines that couldn't. */
  kept: number;
  lost: number;
};

/**
 * Whether the photo may be the wrong way up. Clear letters alone don't settle it: upside
 * down, "986 659" still reads as clear numbers while every word on the page is lost.
 */
const doubtful = ({ confidence, kept, lost }: Reading) =>
  confidence < CLEAR || lost > kept;

/** The photo turned clockwise by quarter turns. */
function turned(p: Pixels, quarters: number): Pixels {
  let out = p;
  for (let n = 0; n < quarters; n++) {
    const { data, width, height, channels } = out;
    const next = new Uint8Array(data.length);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const from = (y * width + x) * channels;
        const to = (x * height + (height - 1 - y)) * channels;
        for (let c = 0; c < channels; c++) next[to + c] = data[from + c]!;
      }
    out = { data: next, width: height, height: width, channels };
  }
  return out;
}

/**
 * Takes coloured ink off a photo's pixels, in place: each dot gets its brightest colour, so a
 * blue or red stamp turns pale and the black print under it stays.
 */
export function withoutInk(
  pixels: Uint8Array | Uint8ClampedArray,
  channels: number,
) {
  for (let i = 0; i < pixels.length; i += channels)
    pixels[i] =
      pixels[i + 1] =
      pixels[i + 2] =
        Math.max(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
}

/** A point on the turned photo, back on the photo as it was sent (`height` before the turn). */
function turnedBack(at: Point, p: Pixels, quarters: number): Point {
  let { x, y } = at;
  for (let n = quarters; n > 0; n--) {
    const height = n % 2 === 1 ? p.height : p.width;
    [x, y] = [y, height - x];
  }
  return { x, y };
}

/**
 * Everything written on a photo, whichever way up it is. `maxSide`: how large the photo is
 * when looking for text; larger finds smaller text and takes longer. Lines are always read
 * at full size.
 */
export async function readPage(
  photo: Pixels,
  models: OcrModels,
  { maxSide = 960 }: { maxSide?: number } = {},
): Promise<PageText> {
  const boxes = boxesOf(
    await models.detect(detectInput(photo, maxSide)),
    photo,
  );
  const tall = boxes.filter(b => b.height > b.width * 1.5).length;
  const sideways = tall > boxes.length / 2;
  let best: Reading = { text: '', words: [], confidence: 0, kept: 0, lost: 0 };
  const weight = (page: Reading) =>
    page.confidence * page.text.replace(/\s/g, '').length;
  if (!sideways) {
    best = await readLines(photo, boxes, models);
    if (!boxes.length || !doubtful(best)) return pageOf(best);
  }
  for (const quarters of sideways ? [1, 3] : [2]) {
    const view = turned(photo, quarters);
    const map = await models.detect(detectInput(view, maxSide));
    const page = await readLines(view, boxesOf(map, view), models);
    if (weight(page) <= weight(best)) continue;
    const words = page.words.map(w => ({
      ...w,
      box: w.box.map(at => turnedBack(at, photo, quarters)),
    }));
    best = { ...page, words };
    if (!doubtful(best)) break;
  }
  return pageOf(best);
}

const pageOf = ({ text, words, confidence }: Reading): PageText => ({
  text,
  words,
  confidence,
});

async function readLines(
  photo: Pixels,
  boxes: Box[],
  models: OcrModels,
): Promise<Reading> {
  const lines: Line[] = [];
  let lost = 0;
  const add = (box: Box, seen: Letter[]) => {
    const sum = seen.reduce((s, l) => s + l.confidence, 0);
    if (!seen.length || sum / seen.length < MIN_LINE_CONFIDENCE) {
      lost++;
      return;
    }
    const words = wordsOf(readingOrder(seen), box);
    lines.push({ box, words, letters: seen.length, sum });
  };
  // One at a time: a phone photo has about 30 lines, and memory stays flat.
  for (const box of boxes) {
    // Read from the trimmed box. What is reported (and blurred: an IMEI) stays the whole one.
    const loose = lineInput(photo, box);
    const tight = trimmed(box, loose);
    const input = tight === box ? loose : lineInput(photo, tight);
    const seen = letters(await models.read(input));
    const parts = seen.some(isArabic) ? wordSpans(input) : [];
    if (parts.length < 2) {
      add(box, seen);
      continue;
    }
    // In a line with Arabic the model passes over the English and the numbers, and reads them
    // well on their own. So: which words are which, then each stretch of one kind together.
    const stretches: { arabic: boolean; from: number; to: number }[] = [];
    for (const [from, to] of parts) {
      const word = letters(
        await models.read(lineInput(photo, partOf(tight, from, to))),
      );
      const last = stretches[stretches.length - 1];
      const arabic = word.length ? word.some(isArabic) : !!last?.arabic;
      if (last?.arabic === arabic) last.to = to;
      else stretches.push({ arabic, from, to });
    }
    if (stretches.length === 1) {
      add(box, seen);
      continue;
    }
    for (const { from, to } of stretches) {
      const part = lineInput(photo, partOf(tight, from, to));
      add(partOf(box, from, to), letters(await models.read(part)));
    }
  }
  const rows = rowsOf(joinNames(lines));
  const total = lines.reduce((n, l) => n + l.letters, 0);
  return {
    text: rows
      .map(row => row.flatMap(l => l.words.map(w => w.text)).join(' '))
      .join('\n'),
    words: rows.flat().flatMap(l => l.words),
    confidence: total ? lines.reduce((n, l) => n + l.sum, 0) / total : 0,
    kept: lines.length,
    lost,
  };
}
