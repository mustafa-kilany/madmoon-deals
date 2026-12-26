// Business Madmoon's emblem (W10): the Madmoon Deals mark, a thin rule, and the name, as a logo lockup, so
// the business side carries the brand's own logo instead of a drawn icon. "dark" sits on the espresso strip
// above the top bar (BusinessStrip.tsx), "light" on the business pages' own bar and in the side menu.
import { useTranslation } from 'react-i18next';
import { MadmoonMark } from './MadmoonLogo';

export function BusinessMark({ tone = 'light', size = 28 }: { tone?: 'light' | 'dark'; size?: number }) {
  const { t } = useTranslation();
  const dark = tone === 'dark';
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <span className={`flex rounded-[9px] ${dark ? 'ring-1 ring-brand-surface/40' : ''}`}>
        <MadmoonMark size={size} />
      </span>
      <span aria-hidden className={`h-5 w-px ${dark ? 'bg-brand-surface/40' : 'bg-brand-border'}`} />
      <span className={`font-heading-black text-base ${dark ? 'text-brand-surface' : 'text-brand-espresso'}`}>{t('web.frame.business')}</span>
    </span>
  );
}
