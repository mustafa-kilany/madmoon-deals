// ID verification: the app's frontend/src/features/auth/screens/IdVerificationScreen.tsx in a browser
// (PLAN.md W7.3, DESIGN.md §6.10). What Sanad is, MoDEE's consent points (the app's own text, @app/legal),
// "I agree", then "Verify with Sanad" opens Sanad in this tab. Sanad sends the person back here with
// `?sanad=<outcome>`, shown once; the page starts again, so the account (GET /me) already says Verified.
// While MoDEE hasn't given access the API answers SANAD_UNAVAILABLE: the app's "coming soon" message.
// Verification only adds the badge; nothing else waits for it (W-D14). A centred column on a computer.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sanadConsent } from '@app/legal';
import { errorMessageKey } from '~/api/client';
import { Icon } from '~/components/icons/Icon';
import { PageHeader } from '~/components/PageHeader';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useReturnOutcome } from '~/hooks/useReturnOutcome';
import { urls } from '~/lib/urls';
import { useUser } from '~/stores/session';
import { VerificationCard } from './components/VerificationCard';
import { SANAD_OUTCOMES, useStartSanad, type SanadOutcome } from './idVerification';

export function IdVerificationPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const user = useUser();
  const outcome = useReturnOutcome('sanad', SANAD_OUTCOMES, 'failed');

  return (
    <div className="flex flex-1 flex-col bg-brand-surface lg:bg-transparent">
      <PageHeader title={t('screens.idVerification')} border />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-6 lg:px-8">
        {outcome && <OutcomeBanner outcome={outcome} />}
        {!user ? (
          <StatusView status="loading" />
        ) : user.verified ? (
          <>
            <VerificationCard verified />
            <Button variant="secondary" label={t('screens.profile')} to={urls.account(lang)} />
          </>
        ) : (
          <ConsentForm />
        )}
      </div>
    </div>
  );
}

function OutcomeBanner({ outcome }: { outcome: SanadOutcome }) {
  const { t } = useTranslation();
  const good = outcome === 'verified';
  return (
    <p
      role="status"
      data-testid="sanad-outcome"
      data-outcome={outcome}
      className={`rounded-xl p-3 font-sans-bold text-sm ${good ? 'bg-brand-success-soft text-brand-primary-text' : 'bg-brand-warning-soft text-brand-warning-text'}`}
    >
      {good ? t('idVerification.verified') : t(`web.idVerification.outcome.${outcome}`)}
    </p>
  );
}

function ConsentForm() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const start = useStartSanad();
  const [consent, setConsent] = useState(false);
  /** On the way to Sanad: the button stays busy until the page is gone. */
  const [leaving, setLeaving] = useState(false);

  const openSanad = () =>
    start.mutate(lang, {
      onSuccess: ({ redirectUrl }) => {
        setLeaving(true);
        window.location.assign(redirectUrl);
      },
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="rounded-full bg-brand-lightgray p-6 text-brand-primary-text">
          <Icon name="IdCard" size={48} />
        </span>
        <h2 className="font-heading-black text-2xl text-brand-espresso">{t('idVerification.title')}</h2>
        <p className="font-sans-medium text-sm leading-relaxed text-brand-warmgray">{t('idVerification.verifyBody')}</p>
      </div>

      <p className="flex items-center justify-center gap-2 font-sans-bold text-xs text-brand-warmgray">
        <Icon name="Lock" size={16} className="text-brand-primary-text" />
        {t('idVerification.secure')}
      </p>

      <div className="flex flex-col gap-2 rounded-xl bg-brand-lightgray p-4">
        <p className="font-sans-bold text-sm text-brand-espresso">{localized(sanadConsent.title)}</p>
        <ul className="flex list-disc flex-col gap-1 ps-5 text-xs leading-relaxed text-brand-espresso">
          {sanadConsent.points.map(point => (
            <li key={point.en}>{localized(point)}</li>
          ))}
        </ul>
        <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={event => setConsent(event.target.checked)}
            className="size-5 shrink-0 cursor-pointer accent-brand-primary"
          />
          <span className="flex-1 font-sans-bold text-xs text-brand-espresso">{localized(sanadConsent.agree)}</span>
        </label>
      </div>

      {start.isError && (
        <p role="alert" className="text-center font-sans-bold text-sm text-brand-danger-text">
          {t(errorMessageKey(start.error))}
        </p>
      )}
      <Button size="lg" label={t('idVerification.withSanad')} disabled={!consent} loading={start.isPending || leaving} onClick={openSanad} />
    </div>
  );
}
