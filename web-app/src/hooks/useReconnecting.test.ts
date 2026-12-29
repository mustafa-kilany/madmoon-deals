// The website's useReconnecting is a copy of the app's (see the file): this keeps them the same.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

/** The code after the copy note: from the app's own first comment line on, line endings ignored. */
const body = (path: string) => {
  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  return text.slice(text.indexOf('// Whether a live connection'));
};

it('is the same as the app’s useReconnecting', () => {
  const app = body(resolve(__dirname, '../../../frontend/src/hooks/useReconnecting.ts'));
  expect(app.length).toBeGreaterThan(100);
  expect(body(resolve(__dirname, 'useReconnecting.ts'))).toBe(app);
});
