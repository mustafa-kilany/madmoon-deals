// The app's frontend/src/features/legal/TermsNote.tsx (BACKEND_PLAN B15.8): "By continuing, you agree to
// Madmoon Deals' Terms and Privacy Policy", with links to the two documents (W3.7). Shown with the
// sign-up button and the choice: pressing them accepts the terms (api.ts sends acceptTerms).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useLang } from '~/hooks/useLang';
import { urls, type LegalDoc } from '~/lib/urls';

export function TermsNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const lang = useLang();
  const link = (doc: LegalDoc, label: string) => (
    <Link
      to={urls.legal(lang, doc)}
      className="rounded-sm font-sans-bold text-xs text-brand-primary-text underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
    >
      {label}
    </Link>
  );
  return (
    <p className={`text-center font-sans-regular text-xs leading-relaxed text-brand-warmgray ${className}`}>
      {t('legal.agreeStart')}
      {link('terms', t('legal.terms'))}
      {t('legal.agreeAnd')}
      {link('privacy', t('legal.privacy'))}
      {t('legal.agreeEnd')}
    </p>
  );
}
