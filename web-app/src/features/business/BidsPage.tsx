// The bids on my RFP (PLAN.md W10, the prototype's comparison): sealed until the deadline, then every bid side
// by side, cheapest first: the company and its record here, the total, delivery, how long the bid holds, the
// proposal. Shortlist, and award one: the reason (kept on record) and the contract, a PDF, sent with it. A
// bidder who opens this address sees only its own bid.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { formatJOD } from '@app/lib/money';
import { ApiError, errorMessageKey } from '~/api/client';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import type { BusinessFile, Rfp, RfpBidForRequester } from './api';
import { FileChip } from './components/FileChip';
import { FileUpload } from './components/FileUpload';
import { useBudget } from './components/RfpBits';
import { formatDateTime, formatDay } from './format';
import { useAward, useBids, useRfp, useShortlist } from './hooks';

export function BidsPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { rfpId = '' } = useParams();
  const rfp = useRfp(rfpId);
  const sealed = rfp.data?.mine && rfp.data.phase === 'open';
  const bids = useBids(rfpId, !!rfp.data && !sealed);

  if (rfp.isPending) return <StatusView status="loading" />;
  if (rfp.isError) return <StatusView status="error" onRetry={() => void rfp.refetch()} />;
  const data = rfp.data;
  if (sealed) {
    return (
      <Card className="flex flex-col items-center gap-3 border border-brand-border p-10 text-center">
        <h1 className="font-heading-black text-2xl text-brand-espresso">{t('web.business.bids.sealedTitle')}</h1>
        <p className="text-sm text-brand-warmgray">{t('web.business.rfp.sealedUntil', { date: formatDateTime(data.closesAt, lang) })}</p>
        <Button variant="secondary" label={t('web.business.bids.backToRfp')} to={urls.businessRfp(lang, data.id)} />
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <BidsHeading rfp={data} count={bids.data?.bids.length} />
      {!data.mine && <p className="rounded-xl bg-brand-info-soft p-3 font-sans-bold text-sm text-brand-info-text">{t('web.business.bids.vendorNote')}</p>}
      {bids.isPending ? (
        <StatusView status="loading" />
      ) : bids.isError ? (
        bids.error instanceof ApiError && bids.error.code === 'FORBIDDEN' ? (
          <p className="text-sm text-brand-warmgray">{t('web.business.bids.sealedTitle')}</p>
        ) : (
          <StatusView status="error" onRetry={() => void bids.refetch()} />
        )
      ) : bids.data.bids.length === 0 ? (
        <p className="rounded-xl bg-brand-lightgray p-6 text-center text-sm text-brand-warmgray">{t('web.business.bids.none')}</p>
      ) : (
        <BidsTable rfp={data} bids={bids.data.bids} />
      )}
      <p className="rounded-xl bg-brand-info-soft p-3 text-sm text-brand-info-text">{t('web.business.bids.kept')}</p>
    </div>
  );
}

function BidsHeading({ rfp, count }: { rfp: Rfp; count?: number }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const budget = useBudget();
  return (
    <div className="flex items-end gap-4">
      <div className="flex-1">
        <h1 className="font-heading-black text-3xl text-brand-espresso">
          {t('web.business.bids.title', { count: count ?? rfp.bidCount })} <bdi>{rfp.title}</bdi>
        </h1>
        <p className="mt-1 text-sm text-brand-warmgray">
          {t('web.business.bids.subtitle', { date: formatDateTime(rfp.closesAt, lang) })}{' '}
          {rfp.budgetMinFils != null || rfp.budgetMaxFils != null ? `${t('web.business.rfp.budget')}: ` : ''}
          <bdi>{budget(rfp)}</bdi>
        </p>
      </div>
      {rfp.phase === 'awarded' && <Button label={t('web.business.contract.open')} to={urls.businessContract(lang, rfp.id)} />}
      <Button variant="secondary" label={t('web.business.bids.backToRfp')} to={urls.businessRfp(lang, rfp.id)} />
    </div>
  );
}

function BidsTable({ rfp, bids }: { rfp: Rfp; bids: RfpBidForRequester[] }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const shortlist = useShortlist(rfp.id);
  const [awarding, setAwarding] = useState<RfpBidForRequester | null>(null);
  const canAct = rfp.mine && rfp.phase === 'closed';
  return (
    <>
      <Card className="overflow-x-auto border border-brand-border">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="bg-brand-lightgray text-start text-xs text-brand-warmgray">
              <th scope="col" className="px-4 py-3 text-start font-sans-bold">{t('web.business.bids.company')}</th>
              <th scope="col" className="px-4 py-3 text-start font-sans-bold">{t('web.business.bids.total')}</th>
              <th scope="col" className="px-4 py-3 text-start font-sans-bold">{t('web.business.bids.delivery')}</th>
              <th scope="col" className="px-4 py-3 text-start font-sans-bold">{t('web.business.bids.validUntil')}</th>
              <th scope="col" className="px-4 py-3 text-start font-sans-bold">{t('web.business.bids.proposal')}</th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">{t('web.business.bids.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {bids.map(bid => (
              <tr
                key={bid.id}
                data-testid="bid-row"
                className={`border-t border-brand-border ${bid.awarded ? 'bg-brand-success-soft' : bid.shortlisted ? 'bg-brand-lightgray' : 'bg-brand-surface'}`}
              >
                <td className="px-4 py-3.5 align-top">
                  <bdi className="font-sans-bold text-brand-espresso">{bid.company.name}</bdi> <span className="text-brand-primary-text">{t('web.business.check')}</span>
                  <div className="text-xs text-brand-warmgray">
                    {bid.company.contractsDone > 0 ? t('web.business.bids.record', { count: bid.company.contractsDone }) : t('web.business.bids.new')}
                  </div>
                  {bid.awarded && <div className="font-sans-bold text-xs text-brand-primary-text">{t('web.business.bids.awarded')}</div>}
                </td>
                <td className="px-4 py-3.5 align-top font-sans-bold text-brand-espresso">
                  <bdi>{formatJOD(bid.priceFils, lang)}</bdi>
                </td>
                <td className="px-4 py-3.5 align-top">{t('web.business.days', { count: bid.deliveryDays })}</td>
                <td className="px-4 py-3.5 align-top">
                  <bdi>{formatDay(bid.validUntil, lang)}</bdi>
                </td>
                <td className="px-4 py-3.5 align-top">
                  <ul className="flex flex-col gap-1">
                    {bid.files.map(file => (
                      <li key={file.id}>
                        <FileChip file={file} />
                      </li>
                    ))}
                  </ul>
                  {bid.note && (
                    <p dir="auto" className="mt-1 max-w-xs text-xs text-brand-warmgray">
                      {bid.note}
                    </p>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 align-top">
                  {canAct && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        label={bid.shortlisted ? t('web.business.bids.shortlisted') : t('web.business.bids.shortlist')}
                        aria-label={`${bid.shortlisted ? t('web.business.bids.shortlisted') : t('web.business.bids.shortlist')}: ${bid.company.name}`}
                        loading={shortlist.isPending && shortlist.variables?.bidId === bid.id}
                        onClick={() => shortlist.mutate({ bidId: bid.id, shortlisted: !bid.shortlisted }, { onError: e => toast.error(t(errorMessageKey(e))) })}
                      />
                      <Button size="sm" label={t('web.business.bids.award')} aria-label={`${t('web.business.bids.award')}: ${bid.company.name}`} onClick={() => setAwarding(bid)} />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {awarding && canAct && <AwardBox rfp={rfp} bid={awarding} onCancel={() => setAwarding(null)} />}
    </>
  );
}

function AwardBox({ rfp, bid, onCancel }: { rfp: Rfp; bid: RfpBidForRequester; onCancel: () => void }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const navigate = useNavigate();
  const award = useAward(rfp.id);
  const [reason, setReason] = useState('');
  const [contract, setContract] = useState<BusinessFile | undefined>();
  const [uploading, setUploading] = useState(false);
  const ready = reason.trim().length >= 3 && !!contract && !uploading;
  return (
    <section role="dialog" aria-labelledby="award-title" className="flex flex-col gap-3 rounded-2xl border-2 border-brand-primary bg-brand-surface p-6">
      <h2 id="award-title" className="font-heading-black text-2xl text-brand-espresso">
        {t('web.business.award.question')} <bdi>{bid.company.name}</bdi>
      </h2>
      <p className="text-sm text-brand-espresso">
        <bdi>{formatJOD(bid.priceFils, lang)}</bdi> · {t('web.business.days', { count: bid.deliveryDays })}. {t('web.business.award.others')}
      </p>
      <TextField label={t('web.business.award.reason')} value={reason} onChange={e => setReason(e.target.value)} maxLength={500} autoDirection />
      <FileUpload
        label={t('web.business.award.contract')}
        hint={t('web.business.award.contractHint')}
        kinds={['pdf']}
        max={1}
        onChange={(files, busy) => {
          setContract(files[0]);
          setUploading(busy);
        }}
      />
      {award.isError && (
        <p role="alert" className="font-sans-bold text-sm text-brand-danger-text">
          {t(errorMessageKey(award.error))}
        </p>
      )}
      <div className="flex gap-3">
        <Button
          label={t('web.business.award.confirm')}
          disabled={!ready}
          loading={award.isPending}
          onClick={() =>
            award.mutate(
              { bidId: bid.id, reason: reason.trim(), contractFileId: contract!.id },
              {
                onSuccess: () => {
                  toast.success(t('web.business.award.done'));
                  void navigate(urls.businessContract(lang, rfp.id));
                },
              },
            )
          }
        />
        <Button variant="secondary" label={t('web.business.award.notYet')} onClick={onCancel} />
      </div>
    </section>
  );
}
