// The app's frontend/src/features/auth/screens/AuthScreen.tsx (PLAN.md W4.1, DESIGN.md §6.9, `14-auth`):
// the choice of how to sign in. The logo, the title and line, then the buttons in the app's order, and
// the terms note. Only Email is built: Google (W4.2), Apple (W4.3) and "verify with your national ID"
// (W7.3) come later and get their places here, above Email with the app's "or" line between; until
// then no button that does nothing is shown.
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { MadmoonLogo } from '~/components/MadmoonLogo';
import { Button } from '~/components/ui/Button';
import { Heading, Text } from '~/components/ui/Text';
import { useLang } from '~/hooks/useLang';
import { safeNext } from '~/lib/safeNext';
import { urls } from '~/lib/urls';
import { AuthCard, CloseButton } from './components/AuthCard';
import { useLeaveAuth } from './hooks';
import { TermsNote } from './TermsNote';

export function AuthPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const [params] = useSearchParams();
  const next = params.get('next');
  useLeaveAuth(next);
  const nextParam = next && safeNext(next, lang) === next ? next : undefined;

  return (
    <AuthCard header={<CloseButton fallback={safeNext(next, lang)} />}>
      <div className="flex flex-col items-center gap-2">
        <div className="mb-2">
          <MadmoonLogo size={84} />
        </div>
        <Heading level={1} className="text-center text-3xl">
          {t('screens.auth')}
        </Heading>
        <Text className="text-center font-sans-medium text-sm leading-relaxed text-brand-warmgray">{t('auth.subtitle')}</Text>
      </div>

      <div className="flex flex-col gap-3">
        {/* Google (W4.2) and Apple (W4.3) go here, then the app's "or" line. */}
        <Button size="lg" icon="Mail" label={t('auth.continueWithEmail')} to={urls.email(lang, 'login', nextParam)} className="min-h-14 w-full" />
        {/* "Verify with your national ID" (W7.3) goes here. */}
        <TermsNote />
      </div>
    </AuthCard>
  );
}
