// The logo at the top of the sign-in pages: the kit's MadmoonMark and the wordmark, as the app's
// MadmoonLogo draws them at 84 (the choice) and 64 (email). The kit's MadmoonLogo sizes its words with
// inline styles, which the security policy blocks in a page the server renders (style-src 'self'), so
// here the same sizes (0.36, 0.52 and 0.14 of the mark) are classes.
import { useTranslation } from 'react-i18next';
import { MadmoonMark } from '~/components/MadmoonLogo';
import { i18nFor } from '~/i18n';

const words = {
  84: { ar: 'text-[30px] leading-[44px]', en: 'text-[12px]' },
  64: { ar: 'text-[23px] leading-[33px]', en: 'text-[9px]' },
} as const;

export function AuthLogo({ size }: { size: 84 | 64 }) {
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
