/**
 * W-D15 (the owner, 2026-12-13): words in a brand colour use its darker shade,
 * at least 4.5 : 1 on white, on the cream page and on the colour's soft tint.
 * The brand colours themselves stay for fills without words, borders and
 * spinners (web-app/PLAN.md W2.10).
 */
import { colors } from '../src/theme/colors';

const { readFileSync, readdirSync } = jest.requireActual('fs') as {
  readFileSync: (file: string, encoding: 'utf8') => string;
  readdirSync: (dir: string, options: { withFileTypes: true }) => { name: string; isDirectory(): boolean }[];
};

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const hi = Math.max(luminance(a), luminance(b));
  const lo = Math.min(luminance(a), luminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

const pairs: [keyof typeof colors, keyof typeof colors, string][] = [
  ['primaryText', 'surface', 'words on white'],
  ['primaryText', 'lightgray', 'words on the page'],
  ['primaryText', 'successSoft', '"New" and other green tags'],
  ['onPrimary', 'primaryText', 'white words on a green button'],
  ['infoText', 'surface', 'words on white'],
  ['infoText', 'infoSoft', 'the "Used - Excellent" tag'],
  ['dangerText', 'surface', 'error lines'],
  ['dangerText', 'lightgray', 'error lines on the page'],
  ['dangerText', 'dangerSoft', 'the "Used - Loved" tag'],
  ['warningText', 'warningSoft', 'the "Used - Good" tag'],
];

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(`${dir}/${entry.name}`)
      : /\.tsx?$/.test(entry.name)
      ? [`${dir}/${entry.name}`]
      : [],
  );

describe('colour contrast (W-D15)', () => {
  it.each(pairs)('%s on %s (%s) is at least 4.5 : 1', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('no screen colours words or icons with a brand colour instead of its darker shade', () => {
    const found: string[] = [];
    for (const file of walk('src')) {
      if (/MadmoonLogo\.tsx$|theme\/colors\.ts$/.test(file)) continue;
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        // Spinners and pull-to-refresh aren't words: they keep the brand green.
        const near = lines.slice(Math.max(0, i - 2), i + 1).join(' ');
        const spinner = /ActivityIndicator|tintColor|colors=\{\[/.test(near);
        if (
          /\btext-brand-(primary|success|info|danger)(?![-\w/])/.test(line) ||
          (!spinner && /\bcolors\.(primary|success|info|danger)\b(?!Text)/.test(line))
        ) {
          found.push(`${file}:${i + 1}`);
        }
      });
    }
    expect(found).toEqual([]);
  });
});
