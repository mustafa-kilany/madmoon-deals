// The website reuses the phone app's rules and data (PLAN.md W0.4) through the @app/ alias. That
// only works while those files stay free of React Native, which can't load in a browser or in the
// website's server. This test follows every import from the files the website may use and fails on
// any React Native package; it also checks a few shared rules give the same answers here.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatJOD, jod } from '@app/lib/money';
import { descriptionValid } from '@app/lib/listing';
import { iconNames } from '@app/components/icons/names';

const appSrc = resolve(__dirname, '../../frontend/src');

/** What the website may import from the app (storage.ts and secureScreen.ts are phone-only). */
const shared = [
  'lib/browsing.ts',
  'lib/commonPasswords.ts',
  'lib/dates.ts',
  'lib/delivery.ts',
  'lib/deliveryProblems.ts',
  'lib/iban.ts',
  'lib/listing.ts',
  'lib/money.ts',
  'lib/places.ts',
  'lib/text.ts',
  'lib/types.ts',
  'legal/index.ts',
  'services/api/errors.ts',
  'components/icons/names.ts',
  'theme/colors.ts',
  'theme/typography.ts',
  'theme/spacing.ts',
];

const phoneOnly = /from '(react-native[^']*|@react-native[^']*|@react-navigation\/[^']*|nativewind)'/;

function resolveImport(from: string, spec: string): string | undefined {
  const base = spec.startsWith('@/') ? join(appSrc, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(from), spec) : undefined;
  if (!base) return undefined; // a package: checked by the phoneOnly pattern
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // try the next one
    }
  }
  throw new Error(`${from}: can't find ${spec}`);
}

describe("the app's shared code", () => {
  it('pulls in no React Native, however deep', () => {
    const seen = new Set<string>();
    const problems: string[] = [];
    const visit = (file: string) => {
      if (seen.has(file) || file.endsWith('.json')) return;
      seen.add(file);
      const text = readFileSync(file, 'utf8');
      const bad = phoneOnly.exec(text);
      if (bad) problems.push(`${file.slice(appSrc.length + 1)} imports ${bad[1]}`);
      for (const [, spec] of text.matchAll(/from '([^']+)'/g)) {
        const next = spec && resolveImport(file, spec);
        if (next) visit(next);
      }
    };
    shared.forEach(file => visit(join(appSrc, file)));
    expect(problems).toEqual([]);
    expect(seen.size).toBeGreaterThanOrEqual(shared.length);
  });

  it('gives the same answers on the website', () => {
    expect(jod(12.5)).toBe(12_500);
    expect(formatJOD(jod(12.5), 'en')).toContain('12.5');
    expect(descriptionValid('one two three')).toBe(false);
    expect(iconNames).toContain('Gavel');
  });
});
