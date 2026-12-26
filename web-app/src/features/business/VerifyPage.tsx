// Verify your company (PLAN.md W10, the prototype's first screen): RFPs are only for registered Jordanian
// companies. What happens, what Madmoon Deals asks Sanad for, "I agree", then Sanad for Business opens in
// this tab; it sends the person back here with `?sanad=<outcome>`, shown once. Beside it, what Sanad told us
// about the company. While MoDEE hasn't given access, "coming soon" (SANAD_UNAVAILABLE).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { errorMessageKey } from '~/api/client';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { useWordsLang } from '~/hooks/useLang';
import { useReturnOutcome } from '~/hooks/useReturnOutcome';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import type { BusinessCompany } from './api';
import { useBusinessMe, useStartVerify, useWithdrawCompany } from './hooks';

export const VERIFY_OUTCOMES = ['verified', 'cancelled', 'expired', 'company_used', 'other_company', 'inactive', 'failed'] as const;

export function VerifyPage() {
  const { t } = useTranslation();
  const outcome = useReturnOutcome('sanad', VERIFY_OUTCOMES, 'failed');
  const { data } = useBusinessMe();
  const company = data?.company ?? null;

  return (
    <div className="flex flex-col gap-4">
      {outcome && (
        <p
          role="status"
          data-testid="sanad-outcome"
          className={`rounded-xl p-3 font-sans-bold text-sm ${
            outcome === 'verified' ? 'bg-brand-success-soft text-brand-primary-text' : 'bg-brand-warning-soft text-brand-warning-text'
          }`}
        >
          {t(`web.business.verify.outcome.${outcome}`)}
        </p>
      )}
      <div className="grid grid-cols-12 items-start gap-6">
        <ConsentCard verified={!!company} sanadAvailable={data?.sanadAvailable ?? false} />
        <CompanyCard company={company} />
      </div>
    </div>
  );
}

function ConsentCard({ verified, sanadAvailable }: { verified: boolean; sanadAvailable: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const start = useStartVerify();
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
    <Card as="section" className="col-span-7 flex flex-col gap-5 border border-brand-border p-8">
      <p className="font-sans-bold text-xs uppercase tracking-wide text-brand-primary-text">{t('web.business.verify.kicker')}</p>
      <h1 className="font-heading-black text-3xl leading-tight text-brand-espresso">{t('web.business.verify.title')}</h1>
      <p className="text-base leading-relaxed text-brand-warmgray">{t('web.business.verify.intro')}</p>
      <ol className="flex list-decimal flex-col gap-2 ps-5 text-sm leading-relaxed text-brand-espresso">
        {(['one', 'two', 'three'] as const).map(step => (
          <li key={step}>
            <strong>{t(`web.business.verify.steps.${step}.title`)}</strong> {t(`web.business.verify.steps.${step}.body`)}
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2 rounded-xl border border-brand-border bg-brand-lightgray p-4">
        <p className="font-sans-bold text-sm text-brand-espresso">{t('web.business.verify.before')}</p>
        <ul className="flex list-disc flex-col gap-1 ps-5 text-xs leading-relaxed text-brand-espresso">
          <li>{t('web.business.verify.points.ask')}</li>
          <li>{t('web.business.verify.points.shown')}</li>
          <li>{t('web.business.verify.points.withdraw')}</li>
        </ul>
        <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="size-5 shrink-0 cursor-pointer accent-brand-primary" />
          <span className="flex-1 font-sans-bold text-sm text-brand-espresso">{t('web.business.verify.agree')}</span>
        </label>
      </div>
      {!sanadAvailable && <p className="rounded-xl bg-brand-info-soft p-3 text-sm text-brand-info-text">{t('web.business.verify.comingSoon')}</p>}
      {start.isError && (
        <p role="alert" className="font-sans-bold text-sm text-brand-danger-text">
          {t(errorMessageKey(start.error))}
        </p>
      )}
      <div>
        <Button
          label={t(verified ? 'web.business.verify.again' : 'web.business.verify.withSanad')}
          variant={verified ? 'secondary' : 'primary'}
          disabled={!consent || !sanadAvailable}
          loading={start.isPending || leaving}
          onClick={openSanad}
        />
      </div>
    </Card>
  );
}

function CompanyCard({ company }: { company: BusinessCompany | null }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const navigate = useNavigate();
  const withdraw = useWithdrawCompany();
  const [asking, setAsking] = useState(false);

  return (
    <Card as="section" aria-labelledby="sanad-tells" className="col-span-5 flex flex-col gap-4 border border-brand-border p-6">
      <h2 id="sanad-tells" className="font-sans-bold text-base text-brand-espresso">
        {t('web.business.verify.tellsUs')}
      </h2>
      {company ? (
        <>
          <span className="self-start rounded-sm bg-brand-success-soft px-3 py-1 font-sans-bold text-xs text-brand-primary-text">{t('web.business.verifiedCompany')}</span>
          <dl className="grid gap-3 text-sm">
            <Detail label={t('web.business.company.legalName')} value={company.legalName} />
            <Detail label={t('web.business.company.registrationNo')} value={company.registrationNo} ltr />
            <Detail label={t('web.business.company.activity')} value={company.activity} />
            <Detail
              label={t('web.business.company.status')}
              value={company.registeredYear ? t('web.business.company.activeSince', { year: company.registeredYear }) : t('web.business.company.active')}
            />
            <Detail label={t('web.business.company.signatory')} value={`${company.signatoryName} (${company.signatoryTitle})`} />
          </dl>
          <Button label={t('web.business.verify.toBoard')} to={urls.business(lang)} />
          <Button variant="secondary" size="sm" label={t('web.business.verify.withdraw')} onClick={() => setAsking(true)} />
          <ConfirmDialog
            open={asking}
            question={t('web.business.verify.withdrawQuestion')}
            body={t('web.business.verify.withdrawBody')}
            confirmLabel={t('web.business.verify.withdraw')}
            destructive
            loading={withdraw.isPending}
            onCancel={() => setAsking(false)}
            onConfirm={() =>
              withdraw.mutate(undefined, {
                onSuccess: () => {
                  setAsking(false);
                  void navigate(urls.home(lang));
                },
                onError: error => toast.error(t(errorMessageKey(error))),
              })
            }
          />
        </>
      ) : (
        <p className="text-sm leading-relaxed text-brand-warmgray">{t('web.business.verify.notYet')}</p>
      )}
      <p className="rounded-xl bg-brand-warning-soft p-3 text-xs leading-relaxed text-brand-warning-text">{t('web.business.verify.warning')}</p>
    </Card>
  );
}

function Detail({ label, value, ltr = false }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div>
      <dt className="font-sans-bold text-xs text-brand-warmgray">{label}</dt>
      <dd className="font-sans-bold text-brand-espresso">
        <bdi dir={ltr ? 'ltr' : 'auto'}>{value}</bdi>
      </dd>
    </div>
  );
}
