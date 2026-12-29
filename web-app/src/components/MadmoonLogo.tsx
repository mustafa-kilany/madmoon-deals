// The app's frontend/src/components/MadmoonLogo.tsx: the mark (the letter م in cream on dark brown, a
// green line and a red dot; the same drawing as frontend/assets/logo/madmoon-mark.svg) and the
// wordmark, the name in Arabic over "MADMOON DEALS". The colours are the app's theme, never written here.
import { useTranslation } from 'react-i18next';
import { colors } from '@app/theme/colors';
import { i18nFor } from '~/i18n';

// The letter م from Cairo Black, drawn in a 120 square (the app's MEEM).
const MEEM =
  'M51.86 86L38.09 86Q37.36 81.77 36.75 77.61Q36.14 73.46 36.14 70.12L36.14 70.12Q36.14 63.12 38.99 57.94Q41.84 52.77 47.05 49.92Q52.26 47.07 59.19 47.07L59.19 47.07Q60.41 47.07 61.59 47.07Q62.77 47.07 64.52 47.07Q66.27 47.07 68.75 47.07Q71.24 47.07 74.98 47.07L74.98 47.07L69.85 52.12L69.85 38.69Q69.85 35.51 69.20 33.60Q68.55 31.68 66.60 30.79Q64.64 29.89 60.73 29.89L60.73 29.89Q57.88 29.89 54.75 30.30Q51.61 30.70 49.82 31.44L49.82 31.44L58.62 23.46Q58.13 25.41 57.68 28.26Q57.23 31.11 56.99 34.08Q56.74 37.06 56.74 39.42L56.74 39.42Q56.74 42.02 56.99 44.91Q57.23 47.81 57.60 50.09Q57.96 52.37 58.13 53.18L58.13 53.18L44.77 56.85Q44.45 55.62 43.92 53.02Q43.39 50.41 43.06 46.95Q42.74 43.49 42.74 39.58L42.74 39.58Q42.74 35.59 43.14 31.84Q43.55 28.10 44.12 25.04Q44.69 21.99 45.18 20.20L45.18 20.20Q47.46 19.30 51.82 18.65Q56.17 18 61.06 18L61.06 18Q67.17 18 71.24 19.22Q75.31 20.44 77.83 22.56Q80.36 24.68 81.66 27.32Q82.97 29.97 83.41 32.94Q83.86 35.92 83.86 38.85L83.86 38.85L83.86 58.96Q80.11 58.96 76.29 58.96Q72.46 58.96 68.96 58.96Q65.46 58.96 62.89 58.96Q60.33 58.96 59.19 58.96L59.19 58.96Q57.88 58.96 56.34 59.33Q54.79 59.70 53.36 60.80Q51.94 61.89 51.04 64.13Q50.15 66.37 50.15 70.12L50.15 70.12Q50.15 72.97 50.68 76.84Q51.20 80.71 51.86 86L51.86 86Z';

/** Decorative unless `label` is given (then it's the only thing naming the site there). */
export function MadmoonMark({ size = 64, label }: { size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="shrink-0"
    >
      <rect width={120} height={120} rx={26} fill={colors.espresso} />
      <path d={MEEM} fill={colors.lightgray} />
      <rect x={24} y={94} width={58} height={8} fill={colors.primary} />
      <circle cx={92} cy={98} r={5} fill={colors.secondary} />
    </svg>
  );
}

// The words' sizes (0.36, 0.52 and 0.14 of the mark, as the app's) as classes, never inline styles: the
// security policy (style-src 'self') blocks a style attribute in a page the server renders.
const words = {
  84: { ar: 'text-[30px] leading-[44px]', en: 'text-[12px]' },
  72: { ar: 'text-[26px] leading-[37px]', en: 'text-[10px]' },
  64: { ar: 'text-[23px] leading-[33px]', en: 'text-[9px]' },
} as const;

/** The mark and the wordmark (the sign-in pages at 84 and 64, as the app's). */
export function MadmoonLogo({ size = 72 }: { size?: keyof typeof words }) {
  const { t } = useTranslation();
  return (
    <div role="img" aria-label={t('common.appName')} className="flex items-center gap-3">
      <MadmoonMark size={size} />
      <div aria-hidden className="flex flex-col items-center">
        <span className={`font-heading-black text-brand-espresso ${words[size].ar}`}>{i18nFor('ar').t('common.appName')}</span>
        <span dir="ltr" className={`font-heading-bold uppercase tracking-[2px] text-brand-primary ${words[size].en}`}>
          {i18nFor('en').t('common.appName')}
        </span>
      </div>
    </div>
  );
}
