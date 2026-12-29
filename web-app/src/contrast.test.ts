/**
 * W-D15 (the owner, 2026-12-13): words and icons in a brand colour use its
 * darker shade, at least 4.5 : 1, and so does a fill behind white words. The
 * brand colours stay for fills without words, borders, focus rings, dots and
 * the logo (PLAN.md W2.10). The app checks the same pairs in
 * frontend/__tests__/colorContrast.test.ts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { colors } from '@app/theme/colors';

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string) => {
  const hi = Math.max(luminance(a), luminance(b));
  const lo = Math.min(luminance(a), luminance(b));
  return (hi + 0.05) / (lo + 0.05);
};

const pairs = [
  ['primaryText', 'surface'],
  ['primaryText', 'lightgray'],
  ['primaryText', 'successSoft'],
  ['onPrimary', 'primaryText'],
  ['infoText', 'surface'],
  ['infoText', 'infoSoft'],
  ['dangerText', 'surface'],
  ['dangerText', 'lightgray'],
  ['dangerText', 'dangerSoft'],
  ['warningText', 'warningSoft'],
] as const;

function sourceLines(): { where: string; line: string }[] {
  const src = join(__dirname);
  const out: { where: string; line: string }[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$|MadmoonLogo\.tsx$/.test(e.name)) {
        readFileSync(p, 'utf8')
          .split('\n')
          .forEach((line, i) => out.push({ where: `${relative(src, p)}:${i + 1}`, line }));
      }
    }
  };
  walk(src);
  return out;
}

describe('colour contrast (W-D15)', () => {
  it.each(pairs)('%s on %s is at least 4.5 : 1', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('words and icons use the darker shade, not the brand colour', () => {
    const found = sourceLines()
      .filter(({ line }) => /\btext-brand-(primary|success|info|danger)(?![-\w/])/.test(line))
      .map(({ where }) => where);
    expect(found).toEqual([]);
  });

  it('white words never sit on the brand green itself', () => {
    // A white icon alone on the green needs only 3 : 1 (3.08): the sell button,
    // the saved hearts, the toast's tick.
    const iconOnly = ({ where, line }: { where: string; line: string }) =>
      /\bsaved \?|\bicon: '/.test(line) || /^components[\\/]frame[\\/]BottomNav\.tsx/.test(where);
    const found = sourceLines()
      .filter(({ line }) => /\bbg-brand-(primary|success)(?![-\w/])/.test(line) && /\btext-brand-on-primary\b/.test(line))
      .filter((l) => !iconOnly(l))
      .map(({ where }) => where);
    expect(found).toEqual([]);
  });
});
