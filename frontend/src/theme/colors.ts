// The approved palette (sage green / brick red / warm cream), copied from the
// Figma prototype's index.css. This is the only place hex values live: Tailwind
// exposes each one as `brand-<kebab-name>` (bg-brand-primary,
// text-brand-on-primary, …) and code that needs a raw value (SVG icons,
// navigation theme) imports `colors`.

export const colors = {
  primary: '#7D9C65',
  // W-D15 (the owner, 2026-12-13): the darker shade of a colour, for its words and
  // icons, and for a fill behind white words. Each is at least 4.5 : 1 on white,
  // on lightgray and on its own soft colour (theme/contrast.test.ts). The brand
  // colours above stay for fills without words, borders, focus rings and dots.
  primaryText: '#5E754B',
  onPrimary: '#FFFFFF',
  secondary: '#B93636',
  espresso: '#2C1E16',
  warmgray: '#78716C',
  lightgray: '#FFFDF4',
  surface: '#FFFFFF',
  muted: '#FFF2A0',
  border: '#EAE6DF',
  success: '#7D9C65',
  successSoft: '#F1F4ED',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  dangerText: '#B91C1C',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
  infoText: '#1D4ED8',
  warningText: '#92400E',
  warningSoft: '#FEF3C7',
} as const;

export type ColorName = keyof typeof colors;
