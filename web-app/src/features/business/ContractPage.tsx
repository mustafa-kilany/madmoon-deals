// The contract of an awarded RFP (PLAN.md W10, the prototype's last screen), for its two parties: the steps
// (awarded, sent, signed by the vendor, signed by the requester, complete), the contract's versions, each
// side's signatory and signature, and the award decision. Either side signs its side with Sanad for Business
// (back here with `?sanad=<outcome>`), asks for changes, or sends a new version, which clears both signatures.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { formatJOD } from '@app/lib/money';
import { ApiError, errorMessageKey } from '~/api/client';
import { EmptyState } from '~/components/EmptyState';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { useReturnOutcome } from '~/hooks/useReturnOutcome';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import type { BusinessFile, ContractSide, RfpContract } from './api';
import { FileChip } from './components/FileChip';
import { FileUpload } from './components/FileUpload';
import { formatDateTime } from './format';
import { useContract, useContractChanges, useContractVersion, useStartSigning } from './hooks';

export const SIGN_OUTCOMES = ['signed', 'cancelled', 'expired', 'wrong_company', 'inactive', 'failed'] as const;

export function ContractPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { rfpId = '' } = useParams();
  const outcome = useReturnOutcome('sanad', SIGN_OUTCOMES, 'failed');
  const { data, isPending, isError, error, refetch } = useContract(rfpId);

  if (isPending) return <StatusView status="loading" />;
  if (isError) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND')
      return (
        <EmptyState
          icon="ClipboardCheck"
          title={t('web.business.contract.none')}
          body={t('web.business.contract.noneBody')}
          action={{ label: t('web.business.bids.backToRfp'), to: urls.businessRfp(lang, rfpId) }}
        />
      );
    return <StatusView status="error" onRetry={() => void refetch()} />;
  }
  const vendorName = data.vendor.name;
  return (
    <div className="flex flex-col gap-4">
      {outcome && (
        <p
          role="status"
          data-testid="sanad-outcome"
          className={`rounded-xl p-3 font-sans-bold text-sm ${outcome === 'signed' ? 'bg-brand-success-soft text-brand-primary-text' : 'bg-brand-warning-soft text-brand-warning-text'}`}
        >
          {t(`web.business.contract.outcome.${outcome}`)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading-black text-3xl text-brand-espresso">
          {t('web.business.contract.awardedTo')} <bdi>{vendorName}</bdi>
        </h1>
        <span className="rounded-sm bg-brand-espresso px-3 py-1 font-sans-bold text-xs text-brand-on-primary">
          <bdi>{formatJOD(data.award.priceFils, lang)}</bdi>
        </span>
        <span className="text-sm text-brand-warmgray">
          <bdi>{data.code}</bdi> · <bdi>{data.title}</bdi>
        </span>
      </div>
      <Steps contract={data} />
      <div className="grid grid-cols-12 items-start gap-6">
        <Card as="section" aria-labelledby="contract-title" className="col-span-8 flex flex-col gap-4 border border-brand-border p-7">
          <h2 id="contract-title" className="font-sans-bold text-base text-brand-espresso">
            {t('web.business.contract.title')}
          </h2>
          <ul className="flex flex-col gap-2">
            {data.files.map((file, index) => (
              <li key={file.id} className="flex items-center gap-2">
                <FileChip file={file} />
                <span className="text-xs text-brand-warmgray">
                  {t('web.business.contract.version', { version: file.version ?? data.version })}
                  {index === 0 ? ` · ${t('web.business.contract.current')}` : ''}
                </span>
              </li>
            ))}
          </ul>
          {data.changes && (
            <p className="rounded-xl bg-brand-warning-soft p-3 text-sm text-brand-warning-text">
              <strong>{t(`web.business.contract.changesBy.${data.changes.by}`)}</strong> <bdi>{data.changes.note}</bdi>
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 text-sm leading-relaxed">
            <PartyBox title={t('web.business.contract.vendor')} side={data.vendor} you={data.you === 'vendor'} />
            <PartyBox title={t('web.business.contract.requester')} side={data.requester} you={data.you === 'requester'} />
          </div>
          {data.complete ? (
            <p className="rounded-xl bg-brand-success-soft p-3 font-sans-bold text-sm text-brand-primary-text">{t('web.business.contract.completeNote')}</p>
          ) : (
            <Actions contract={data} />
          )}
          <p className="text-xs text-brand-warmgray">{t('web.business.contract.onRecord')}</p>
        </Card>
        <Card as="aside" className="col-span-4 flex flex-col gap-3 border border-brand-border p-6 text-sm leading-relaxed">
          <h2 className="font-sans-bold text-base text-brand-espresso">{t('web.business.contract.decision')}</h2>
          <Info label={t('web.business.contract.reason')} value={data.award.reason ?? ''} />
          <Info label={t('web.business.contract.decidedBy')} value={data.award.decidedBy ?? ''} />
          {data.award.decidedAt && <Info label={t('web.business.contract.decidedAt')} value={formatDateTime(data.award.decidedAt, lang)} />}
          <Info label={t('web.business.contract.delivery')} value={t('web.business.days', { count: data.award.deliveryDays })} />
          <Info label={t('web.business.contract.others')} value={t('web.business.contract.othersNote')} />
        </Card>
      </div>
    </div>
  );
}

function Steps({ contract }: { contract: RfpContract }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const when = (iso: string | null) => (iso ? formatDateTime(iso, lang) : undefined);
  const steps = [
    { label: t('web.business.contract.steps.awarded'), at: when(contract.award.decidedAt) },
    { label: t('web.business.contract.steps.sent'), at: when(contract.sentAt) },
    { label: t('web.business.contract.steps.vendor'), at: when(contract.vendor.signedAt) },
    { label: t('web.business.contract.steps.requester'), at: when(contract.requester.signedAt) },
    { label: t('web.business.contract.steps.complete'), at: contract.complete ? when(contract.vendor.signedAt! > contract.requester.signedAt! ? contract.vendor.signedAt : contract.requester.signedAt) : undefined },
  ];
  const current = steps.findIndex(s => !s.at);
  return (
    <Card as="section" aria-label={t('web.business.contract.progress')} className="border border-brand-border px-5 py-4">
      <ol className="flex gap-4">
        {steps.map((step, index) => (
          <li key={step.label} className="flex flex-1 items-center gap-2.5" aria-current={index === current ? 'step' : undefined}>
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-full font-sans-bold text-sm ${
                step.at
                  ? 'bg-brand-primary-text text-brand-on-primary'
                  : index === current
                    ? 'border-2 border-brand-primary bg-brand-muted text-brand-espresso'
                    : 'border-2 border-brand-border bg-brand-lightgray text-brand-warmgray'
              }`}
            >
              {step.at ? t('web.business.check') : index + 1}
            </span>
            <span className="text-sm">
              <strong className="font-sans-bold text-brand-espresso">{step.label}</strong>
              <br />
              <span className="text-xs text-brand-warmgray">{step.at ? <bdi>{step.at}</bdi> : t('web.business.contract.waiting')}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function PartyBox({ title, side, you }: { title: string; side: ContractSide; you: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  return (
    <div className="rounded-xl border border-brand-border bg-brand-lightgray p-4" data-testid={you ? 'my-side' : 'their-side'}>
      <span className="block font-sans-bold text-xs text-brand-warmgray">
        {title}
        {you ? ` · ${t('web.business.contract.you')}` : ''}
      </span>
      <bdi className="font-sans-bold text-brand-espresso">{side.name}</bdi>
      <br />
      {t('web.business.contract.signatory')} <bdi>{side.signatory}</bdi>
      <br />
      {side.signedAt ? (
        <strong className="text-brand-primary-text">{t('web.business.contract.signedAt', { date: formatDateTime(side.signedAt, lang) })}</strong>
      ) : (
        <strong className="text-brand-warning-text">{t('web.business.contract.notSigned')}</strong>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block font-sans-bold text-xs text-brand-warmgray">{label}</span>
      <bdi className="text-brand-espresso">{value}</bdi>
    </div>
  );
}

function Actions({ contract }: { contract: RfpContract }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const mine = contract.you === 'requester' ? contract.requester : contract.vendor;
  const sign = useStartSigning(contract.rfpId);
  const changes = useContractChanges(contract.rfpId);
  const version = useContractVersion(contract.rfpId);
  const [consent, setConsent] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [mode, setMode] = useState<'none' | 'changes' | 'version'>('none');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<BusinessFile | undefined>();
  const [uploading, setUploading] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {!mine.signedAt && (
        <>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="size-5 shrink-0 cursor-pointer accent-brand-primary" />
            <span className="font-sans-bold text-sm text-brand-espresso">{t('web.business.contract.agree', { version: contract.version })}</span>
          </label>
          {sign.isError && (
            <p role="alert" className="font-sans-bold text-sm text-brand-danger-text">
              {t(errorMessageKey(sign.error))}
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-3">
        {!mine.signedAt && (
          <Button
            label={t('web.business.contract.sign')}
            disabled={!consent}
            loading={sign.isPending || leaving}
            onClick={() =>
              sign.mutate(lang, {
                onSuccess: ({ redirectUrl }) => {
                  setLeaving(true);
                  window.location.assign(redirectUrl);
                },
              })
            }
          />
        )}
        <Button variant="secondary" label={t('web.business.contract.askChanges')} onClick={() => setMode(mode === 'changes' ? 'none' : 'changes')} />
        <Button variant="secondary" label={t('web.business.contract.newVersion')} onClick={() => setMode(mode === 'version' ? 'none' : 'version')} />
      </div>
      {mine.signedAt && <p className="text-sm text-brand-warmgray">{t('web.business.contract.waitingOther')}</p>}
      {mode === 'changes' && (
        <form
          className="flex items-end gap-2"
          onSubmit={event => {
            event.preventDefault();
            changes.mutate(note.trim(), {
              onSuccess: () => {
                setMode('none');
                setNote('');
                toast.success(t('web.business.contract.changesSent'));
              },
              onError: e => toast.error(t(errorMessageKey(e))),
            });
          }}
        >
          <TextField className="flex-1" label={t('web.business.contract.changesNote')} value={note} onChange={e => setNote(e.target.value)} maxLength={1000} autoDirection />
          <Button type="submit" label={t('web.business.contract.sendChanges')} loading={changes.isPending} disabled={note.trim().length < 3} />
        </form>
      )}
      {mode === 'version' && (
        <div className="flex flex-col gap-2">
          <FileUpload
            label={t('web.business.contract.newVersion')}
            hint={t('web.business.contract.newVersionHint')}
            kinds={['pdf']}
            max={1}
            onChange={(ready, busy) => {
              setFile(ready[0]);
              setUploading(busy);
            }}
          />
          <div>
            <Button
              label={t('web.business.contract.sendVersion')}
              disabled={!file || uploading}
              loading={version.isPending}
              onClick={() =>
                version.mutate(file!.id, {
                  onSuccess: () => {
                    setMode('none');
                    toast.success(t('web.business.contract.versionSent'));
                  },
                  onError: e => toast.error(t(errorMessageKey(e))),
                })
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
