// Reading a device off a photo's text: a shop's test report, or a screenshot of the
// device's own "About" page. Pure functions, shared by the app, the website and the
// server, so what a seller is told before sending is what the server checks. The
// server always reads the photo again and decides (docs/API.md → Shop test certificates).

import {
  brandOnPaper,
  compact,
  modelNamed,
  modelOnPaper,
  westernDigits,
  type ChosenDevice,
} from './modelNames';
import type { ItemType } from './types';

export { brandOnPaper, compact, modelOnPaper, westernDigits };
export type { ChosenDevice };

// ── Step 4: device ──────────────────────────────────────────────────────────

export type DeviceMatch = {
  brand: boolean;
  /** The model on the paper, from our list or as the seller typed it. */
  model?: string;
  /** It is the brand and the model the seller chose. */
  same: boolean;
};

/** The device a shop's paper is for: the brand must be on it, by name or by the model's own. */
export function deviceOnPaper(
  text: string,
  device: ChosenDevice,
  ownScreen = false,
): DeviceMatch {
  const named = device.model ? modelNamed(text, device, ownScreen) : undefined;
  const model = named?.model;
  const brand = !!named?.branded || brandOnPaper(text, device.brand);
  const same =
    brand &&
    (!device.model || (!!model && compact(model) === compact(device.model)));
  return { brand, model, same };
}

// ── Step 5: specs ───────────────────────────────────────────────────────────

export function findSpecs(text: string): string[] {
  const t = westernDigits(text)
    .replace(/٪/g, '%')
    // Windows and Samsung write "16.0 GB" and "8.00 GB".
    .replace(/(\d)[.,]0+(?=\s*(?:gb|tb))/gi, '$1');
  const specs: string[] = [];
  const add = (spec: string) => !specs.includes(spec) && specs.push(spec);

  const ramGb = new Set<string>();
  for (const m of t.matchAll(
    // Windows in Arabic: "ذاكرة الوصول العشوائي المثبتة 16.0 GB".
    // "8GB RAM" only on one line: "Storage: 64GB", then "RAM: 4GB" under it, isn't 64GB of RAM.
    /(?:(?:ram|memory|رام|الرام|ذاكرة عشوائية)\s*[:-]?|ذاكرة الوصول[^\d\n]{0,30})\s*(\d{1,2})\s*(?:gb|g|جيجا|غيغا)|(?<!\d)(\d{1,2})[^\S\n]*(?:gb|g)[^\S\n]*(?:ram|رام|memory|ذاكرة)/gi,
  )) {
    const gb = m[1] ?? m[2];
    ramGb.add(gb!);
    add(`${gb}GB RAM`);
  }
  for (const m of t.matchAll(
    /(?<![\d.,])(\d{1,4})\s*(gb|tb|جيجا|غيغا|جيغا|تيرا)(?![a-z])/gi,
  )) {
    const unit = /tb|تيرا/i.test(m[2]!) ? 'TB' : 'GB';
    // Storage is never under 16 GB; terabytes come in ones and twos.
    if (unit === 'GB' && (ramGb.has(m[1]!) || Number(m[1]) < 16)) continue;
    add(`${m[1]}${unit}`);
  }
  for (const m of t.matchAll(
    /(?:battery|بطارية|البطارية|صحة البطارية|battery health)[^\d%\n]{0,25}(?:(\d{2,3})\s*%|%\s*(\d{2,3})(?!\d))/gi,
  )) {
    // Right-to-left lines put the sign first: "%89".
    const health = m[1] ?? m[2];
    if (Number(health) <= 100) add(`Battery ${health}%`);
  }
  for (const m of t.matchAll(
    /(?<![\d.,])(\d{1,2}(?:\.\d{1,2})?)\s*(?:inch|inches|"|انش|إنش|بوصة)/gi,
  ))
    add(`${m[1]}"`);
  for (const m of t.matchAll(
    /\b(i[3579][\s-]?\d{4,5}[a-z]{0,2}|ryzen\s*[3579](?:\s*\d{4}[a-z]{0,2})?|m[1-5](?:\s*(?:pro|max|ultra))?|snapdragon\s*[\w+]+)\b/gi,
  ))
    add(m[1]!.replace(/\s+/g, ' '));
  // The thin i of "Core i7" is often read as a 1.
  for (const m of t.matchAll(
    /core[^\n]{0,8}?\b[1l|]([3579])[\s-]?(\d{4,5}[a-z]{0,2})\b/gi,
  ))
    add(`i${m[1]}-${m[2]}`);
  return specs;
}

/** Sizes storage and memory are sold in, in GB. */
const SOLD_GB = [
  16, 18, 24, 32, 36, 48, 64, 96, 120, 128, 240, 250, 256, 480, 500, 512, 960,
  1000, 1024, 2000, 2048, 4000, 4096,
];

/**
 * The specs buyers are shown. A size nothing is sold in is a misread digit ("756GB") or the free
 * space: it still counts as a spec on the photo, but isn't repeated to buyers as checked.
 * Windows counts in other units: 512 GB shows as about 477.
 */
export const specsToShow = (specs: string[]) =>
  specs.filter(spec => {
    const gb = Number(/^(\d+)GB$/.exec(spec)?.[1] ?? NaN);
    return (
      Number.isNaN(gb) ||
      SOLD_GB.some(
        sold =>
          gb === sold || (sold >= 120 && Math.abs(gb - sold / 1.0737) <= 3),
      )
    );
  });

// ── Serials (for step 7 and blurring) ───────────────────────────────────────

export function findSerials(text: string): string[] {
  const t = westernDigits(text);
  const serials = new Set<string>();
  // IMEI, also as phones write it: "35 922164 626733 6".
  for (const m of t.matchAll(/(?<!\d)\d{2} ?\d{6} ?\d{6} ?\d(?!\d)/g))
    serials.add(m[0].replace(/ /g, ''));
  for (const m of t.matchAll(
    /(?:s\/n|serial(?:\s*(?:no\.?|number))?|الرقم التسلسلي|سيريال)\s*[:#-]?\s*(?=[A-Z]*\d)([A-Z0-9]{8,20})/gi,
  ))
    serials.add(m[1]!.toUpperCase());
  // Right-to-left pages can put the number before its label.
  for (const m of t.matchAll(
    /(?<![A-Z0-9])(?=[A-Z]*\d)([A-Z0-9]{8,20})[ \t]+(?:[Ss]erial [Nn]umber|الرقم التسلسلي)/g,
  ))
    serials.add(m[1]!);
  return [...serials];
}

// ── Screenshots of the device's settings ────────────────────────────────────

/** What a seller can prove a device with. */
export type ProofKind = 'shop_certificate' | 'device_screenshot';

/** Below this price a screenshot is enough (the owner, 2026-12-26). */
export const SCREENSHOT_LIMIT_FILS = 300_000;

/**
 * A screenshot can be edited, so it proves less than a shop's stamp: it is enough
 * only for a fixed price under the limit. An auction can end at any price.
 */
export const screenshotEnough = (sale: {
  saleType: 'fixed' | 'auction';
  priceFils: number;
}) => sale.saleType === 'fixed' && sale.priceFils < SCREENSHOT_LIMIT_FILS;

export type ScreenshotProblem = 'unreadable' | 'device_mismatch' | 'no_specs';

export type ScreenshotCheck = {
  problems: ScreenshotProblem[];
  /** Brand and model as listed, once found on the screenshot. */
  device?: string;
  specs: string[];
  serials: string[];
};

const MIN_SCREENSHOT_TEXT = 12;

/**
 * An "About" page: the device chosen, and a spec or a serial number. Settings
 * often leave the brand out ("Pura 80 Pro", "XPS 13"), so a model from our own
 * list is fine without it when its name says enough, or the page itself says "Model
 * name" before it (modelNames.ts); a model the seller typed needs the brand.
 */
export function checkScreenshotText(
  text: string,
  device: ChosenDevice,
): ScreenshotCheck {
  if (text.replace(/\s/g, '').length < MIN_SCREENSHOT_TEXT)
    return { problems: ['unreadable'], specs: [], serials: [] };

  const problems: ScreenshotProblem[] = [];
  const found = deviceOnPaper(text, device, true);
  const listed =
    !!device.model &&
    device.knownModels.some(m => compact(m) === compact(device.model!));
  const matches =
    found.same ||
    (listed &&
      !!found.model &&
      compact(found.model) === compact(device.model!));
  if (!matches) problems.push('device_mismatch');

  const specs = findSpecs(text);
  const serials = findSerials(text);
  if (specs.length === 0 && serials.length === 0) problems.push('no_specs');

  return {
    problems,
    device: matches
      ? [device.brand, device.model].filter(Boolean).join(' ')
      : undefined,
    specs: specsToShow(specs),
    serials,
  };
}

/**
 * The brand and model a photo names, from the type's own lists, to offer the
 * seller. The longest model wins ("iPhone 14 Pro Max" over "iPhone 14 Pro").
 */
export function deviceInText(
  text: string,
  type: Pick<ItemType, 'brands' | 'models'>,
): { brand: string; model?: string } | undefined {
  const length = (model: string) => compact(model).length;
  const [best, next] = Object.entries(type.models ?? {})
    .flatMap(([brand, knownModels]) => {
      const model = modelOnPaper(text, { brand, knownModels }, true);
      return model ? [{ brand, model }] : [];
    })
    .sort((a, b) => length(b.model) - length(a.model));
  // Two makers with the same name ("A3"): no guess.
  if (best && (!next || length(next.model) < length(best.model))) return best;
  const brand = type.brands?.find(b => brandOnPaper(text, b));
  return brand ? { brand } : undefined;
}
