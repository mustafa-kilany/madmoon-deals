// React Native's Text, with the words in the middle of their line on iPhones as they are on Android.
//
// Our fonts are tall (Cairo asks for 1.874 × its size, IBM Plex Sans Arabic for 1.5 ×), and most lines are
// shorter than that. Android then centres the words in the line. An iPhone takes all of the missing height off
// the top: the words sat too high, and the number in Home's heart was cut (React Native's
// RCTAttributedTextUtils.mm, RCTApplyBaselineOffset, does nothing for a line shorter than the font). So there
// the words move down by half of what is missing; the space they take on the page stays the same.

import {
  PixelRatio,
  Platform,
  StyleSheet,
  Text as RNText,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { cssInterop } from 'nativewind';

/** Each font's own line height, for a size of 1 (ascent + descent in assets/fonts). */
const NATURAL_HEIGHT: [family: string, height: number][] = [
  ['Cairo-', 1.874],
  ['IBMPlexSansArabic-', 1.5],
];

/** How far an iPhone's words have to come down to be in the middle of their line. */
export function wordsDown(
  { fontFamily, fontSize, lineHeight }: TextStyle,
  fontScale = 1,
): number {
  const natural = NATURAL_HEIGHT.find(([f]) => fontFamily?.startsWith(f))?.[1];
  if (!natural || !fontSize || !lineHeight) return 0;
  return Math.max(0, ((natural * fontSize - lineHeight) / 2) * fontScale);
}

/** The first of these that is a number: the exact side wins over the shorthands. */
const size = (...values: unknown[]) =>
  values.find((v): v is number => typeof v === 'number') ?? 0;

function IPhoneText({ style, ...props }: TextProps) {
  const own: TextStyle = StyleSheet.flatten(style) ?? {};
  const down = wordsDown(
    own,
    props.allowFontScaling === false ? 1 : PixelRatio.getFontScale(),
  );
  const moved = down > 0 && {
    paddingTop: down + size(own.paddingTop, own.paddingVertical, own.padding),
    marginBottom: size(own.marginBottom, own.marginVertical, own.margin) - down,
  };
  return <RNText style={moved ? [style, moved] : style} {...props} />;
}
// The classes (text-lg, leading-6, …) arrive as the style they stand for.
cssInterop(IPhoneText, { className: 'style' });

export const LevelText = Platform.OS === 'ios' ? IPhoneText : RNText;
