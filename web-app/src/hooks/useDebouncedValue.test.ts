// The website's useDebouncedValue is a copy of the app's (see the file): this keeps them the same.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

/** The code after the copy note: from the app's own first comment line on, line endings ignored. */
const body = (path: string) => {
  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  return text.slice(text.indexOf('// The value, updated only'));
};

it('is the same as the app’s useDebouncedValue', () => {
  const app = body(resolve(__dirname, '../../../frontend/src/hooks/useDebouncedValue.ts'));
  expect(app.length).toBeGreaterThan(100);
  expect(body(resolve(__dirname, 'useDebouncedValue.ts'))).toBe(app);
});
