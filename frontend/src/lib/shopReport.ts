// The rules for a shop's test report (docs/API.md → Shop test certificates, steps 1, 2, 4, 5 and 6), on
// text a reader took off the photo. Pure functions, shared by the server and the website, so a
// seller's computer and the server decide the same way. A settings screenshot's rules, and steps 4 and
// 5, are deviceProof.ts. Step 3 (stamp) and step 7 (already used) are the server's.

import {
  deviceOnPaper,
  findSerials,
  findSpecs,
  specsToShow,
  westernDigits,
  type ChosenDevice,
} from './deviceProof';
import type { CertificateProblem } from './types';

/** What a reader took off a photo. */
export type ReadText = {
  text: string;
  /** Average over the letters, 0–1. */
  confidence: number;
};

export type TextCheck = {
  problems: CertificateProblem[];
  shopName?: string;
  shopPhone?: string;
  testedAt?: Date;
  device?: string;
  specs: string[];
  /** IMEI / serial numbers on the paper: hash them for reuse checks, blur them for buyers. */
  serials: string[];
};

const MIN_TEXT = 30;
const MIN_CONFIDENCE = 0.6;
const MAX_AGE_DAYS = 30;

// ── Step 2: shop ────────────────────────────────────────────────────────────

/** A Jordanian mobile (07[789]XXXXXXX) or landline (0[2356]XXXXXXX), as 0XXXXXXXXX. */
export function findJordanPhone(text: string): string | undefined {
  // Join digits split by spaces or dashes ("079 123 4567").
  const joined = westernDigits(text).replace(/(\d)[ \t-]+(?=\d)/g, '$1');
  const match = joined.match(
    /(?<!\d)(?:\+?962|00962|0)(7[789]\d{7}|[2356]\d{7})(?!\d)/,
  );
  return match ? `0${match[1]}` : undefined;
}

const SHOP_WORDS =
  /(محل|محلات|مؤسسة|موسسة|شركة|مركز|معرض|للخلويات|للهواتف|للإلكترونيات|للالكترونيات|صيانة|mobile|phone|store|shop|center|centre|electronics|tech)/i;

/** The letterhead line that names the shop, or the first line with words in it. */
export function findShopName(text: string): string | undefined {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => /\p{L}{2,}/u.test(line) && line.length <= 80);
  return (lines.find(line => SHOP_WORDS.test(line)) ?? lines[0])?.slice(0, 80);
}

// ── Step 6: date ────────────────────────────────────────────────────────────

/** Every date on the page: dd/mm/yyyy (Jordan's usual), or yyyy-mm-dd. */
export function findDates(text: string): Date[] {
  const t = westernDigits(text);
  const dates: Date[] = [];
  const push = (y: number, m: number, d: number) => {
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCMonth() === m - 1 && date.getUTCDate() === d)
      dates.push(date);
  };
  for (const m of t.matchAll(
    /(?<!\d)(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?!\d)/g,
  ))
    push(+m[1]!, +m[2]!, +m[3]!);
  for (const m of t.matchAll(
    /(?<!\d)(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})(?!\d)/g,
  ))
    push(+m[3]!, +m[2]!, +m[1]!);
  return dates;
}

/** The newest date that isn't in the future, if it is at most 30 days old. */
export function recentTestDate(text: string, now: Date): Date | undefined {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const newest = findDates(text)
    .filter(date => date.getTime() <= today)
    .sort((a, b) => b.getTime() - a.getTime())[0];
  if (!newest) return undefined;
  return today - newest.getTime() <= MAX_AGE_DAYS * 86_400_000
    ? newest
    : undefined;
}

/**
 * Two readings of one paper, with its coloured ink and without: what either one shows, the
 * paper says. A blue pen's words are only in the first, words under the stamp in the second.
 */
export function bothReadings(first: TextCheck, second: TextCheck): TextCheck {
  if (second.problems.includes('unreadable')) return first;
  if (first.problems.includes('unreadable')) return second;
  const shop = first.problems.includes('no_shop') ? second : first;
  return {
    problems: first.problems.filter(problem =>
      second.problems.includes(problem),
    ),
    shopName: shop.shopName,
    shopPhone: shop.shopPhone,
    testedAt: first.testedAt ?? second.testedAt,
    device: first.device ?? second.device,
    specs: second.specs.length > first.specs.length ? second.specs : first.specs,
    serials: [...new Set([...first.serials, ...second.serials])],
  };
}

// ── All text checks ─────────────────────────────────────────────────────────

export function checkCertificateText(
  ocr: ReadText,
  device: ChosenDevice,
  now: Date,
): TextCheck {
  const text = ocr.text;
  if (
    text.replace(/\s/g, '').length < MIN_TEXT ||
    ocr.confidence < MIN_CONFIDENCE
  )
    return { problems: ['unreadable'], specs: [], serials: [] };

  const problems: CertificateProblem[] = [];
  const shopPhone = findJordanPhone(text);
  const shopName = findShopName(text);
  if (!shopPhone || !shopName) problems.push('no_shop');

  const found = deviceOnPaper(text, device);
  if (!found.same) problems.push('device_mismatch');

  const specs = findSpecs(text);
  if (specs.length === 0) problems.push('no_specs');

  const testedAt = recentTestDate(text, now);
  if (!testedAt) problems.push('too_old');

  return {
    problems,
    shopName,
    shopPhone,
    testedAt,
    device: found.same
      ? [device.brand, found.model].filter(Boolean).join(' ')
      : undefined,
    specs: specsToShow(specs),
    serials: findSerials(text),
  };
}
