// The app's texts get their size and line from classes (text-lg, leading-6): those reach the part that brings an
// iPhone's words down to the middle of their line (components/ui/LevelText.tsx). NativeWind's own test tool
// turns classes into styles here, as the app's build does; these few are written out as Tailwind writes them.

import { render, screen } from '@testing-library/react-native';
import { PixelRatio, StyleSheet } from 'react-native';
import { registerCSS } from 'react-native-css-interop/test';
import { Heading, Text } from '@/components/ui';
import { wordsDown } from '@/components/ui/LevelText';
import { fontFamilies } from '@/theme/typography';

const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (file: string) => {
    readInt16BE(at: number): number;
    readUInt16BE(at: number): number;
    readUInt32BE(at: number): number;
    toString(encoding: 'latin1', from: number, to: number): string;
  };
};

beforeAll(() => {
  // The phone's own letter size (Jest's phone has it at double).
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
  registerCSS(`
    .font-heading-black { font-family: Cairo-Black }
    .text-count { font-size: 10px }
    .leading-3 { line-height: 12px }
    .text-lg { font-size: 18px; line-height: 28px }
    .leading-6 { line-height: 24px }
    .mt-1 { margin-top: 4px }
  `);
});

it('the number in the heart and the name beside the logo, with their classes', async () => {
  await render(
    <>
      <Text className="text-count font-heading-black leading-3">1</Text>
      <Heading className="mt-1 text-lg leading-6">Name</Heading>
    </>,
  );
  expect(StyleSheet.flatten(screen.getByText('1').props.style)).toMatchObject({
    fontFamily: 'Cairo-Black',
    fontSize: 10,
    lineHeight: 12,
    paddingTop: expect.closeTo(3.37),
    marginBottom: expect.closeTo(-3.37),
  });
  expect(
    StyleSheet.flatten(screen.getByText('Name').props.style),
  ).toMatchObject({
    marginTop: 4,
    paddingTop: expect.closeTo(4.87),
    marginBottom: expect.closeTo(-4.87),
  });
});

it.each(Object.values(fontFamilies))(
  '%s: the height the app counts with is the one in the font file',
  family => {
    const font = readFileSync(`assets/fonts/${family}.ttf`);
    const table = (tag: string) => {
      for (let at = 12; at < 12 + 16 * font.readUInt16BE(4); at += 16)
        if (font.toString('latin1', at, at + 4) === tag)
          return font.readUInt32BE(at + 8);
      throw new Error(`${family} has no ${tag}`);
    };
    const hhea = table('hhea');
    const height =
      (font.readInt16BE(hhea + 4) - font.readInt16BE(hhea + 6)) /
      font.readUInt16BE(table('head') + 18);
    // In a line of the letters' own size, half of the rest is missing on top.
    expect(
      wordsDown({ fontFamily: family, fontSize: 100, lineHeight: 100 }),
    ).toBeCloseTo((height * 100 - 100) / 2, 0);
  },
);
