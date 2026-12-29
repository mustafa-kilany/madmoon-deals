// The website draws the app's icons (DESIGN.md §1.4): paths.tsx is made from the app's
// frontend/src/components/icons/index.tsx, with React Native's <Path>, <Circle>, … as the browser's
// <path>, <circle>, …. This test makes it again and fails if paths.tsx differs, so a change to the
// app's icons shows up here. To take the app's change: `npx vitest run src/components/icons -u`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { iconNames } from '@app/components/icons/names';
import { paths } from './paths';

const appIcons = readFileSync(resolve(__dirname, '../../../../frontend/src/components/icons/index.tsx'), 'utf8').replace(/\r\n/g, '\n');

/** The app's `paths` object, for the browser. */
function webPaths(app: string): string {
  const start = app.indexOf('const paths = {');
  const end = app.indexOf('} satisfies Record<IconName, ReactElement>;');
  if (start < 0 || end < 0) throw new Error("The app's icons file changed shape: update paths.test.ts");
  const body = app
    .slice(start, end + 1)
    .replace(/<(\/?)(Path|Circle|Line|Polygon|Polyline|Rect)\b/g, (_, slash: string, tag: string) => `<${slash}${tag.toLowerCase()}`);
  return [
    '// Made by paths.test.ts from the app\'s frontend/src/components/icons/index.tsx. Don\'t edit:',
    '// change the app\'s icons, then `npx vitest run src/components/icons -u`.',
    "import type { ReactElement } from 'react';",
    "import type { IconName } from '@app/components/icons/names';",
    '',
    `export ${body} satisfies Record<IconName, ReactElement>;`,
    '',
  ].join('\n');
}

describe('the icons', () => {
  it('are the app’s drawings', async () => {
    await expect(webPaths(appIcons)).toMatchFileSnapshot('./paths.tsx');
  });

  it('are exactly the names in iconNames', () => {
    expect(Object.keys(paths).sort()).toEqual([...iconNames].sort());
  });
});
