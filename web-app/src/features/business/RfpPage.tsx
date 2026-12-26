// One RFP (PLAN.md W10, the prototype's RFP screen): what is asked, by whom, the budget, where, how many bids
// (sealed: the count only), the documents, and the questions and answers shared with every bidder. Beside it,
// what this company can do: send a sealed bid, change or withdraw it until the deadline; or, on its own RFP,
// wait for the deadline and then compare the bids; once awarded, the contract.
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { formatJOD } from '@app/lib/money';
import { ApiError, errorMessageKey } from '~/api/client';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { EmptyState } from '~/components/EmptyState';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import type { BusinessFile, Rfp, RfpBid } from './api';
import { FileChip } from './components/FileChip';
import { FileUpload } from './components/FileUpload';
import { CategoryChip, PhaseChip, useBudget } from './components/RfpBits';
import { filsOf, formatDateTime, formatDay } from './format';
import { useAnswerQuestion, useAskQuestion, useRfp, useSendBid, useWithdrawBid } from './hooks';
import { bidSchema, endOfDay, type BidValues } from './schemas';

export function RfpPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { rfpId = '' } = useParams();
  const { data: rfp, isPending, isError, error, refetch } = useRfp(rfpId);
  const budget = useBudget();

  if (isPending) return <StatusView status="loading" />;
  if (isError) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND')
      return <EmptyState icon="Briefcase" title={t('web.business.rfp.notFound')} action={{ label: t('web.business.tabs.open'), to: urls.business(lang) }} />;
    return <StatusView status="error" onRetry={() => void refetch()} />;
  }

  return (
    <div className="grid grid-cols-12 items-start gap-6">
      <Card as="article" className="col-span-8 flex flex-col gap-4 border border-brand-border p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-sans-bold text-xs text-brand-warmgray">
            <bdi>{rfp.code}</bdi>
          </span>
          <CategoryChip category={rfp.category} />
          <PhaseChip rfp={rfp} withDate />
        </div>
        <h1 dir="auto" className="font-heading-black text-3xl leading-tight text-brand-espresso">
          {rfp.title}
        </h1>
        <p className="text-sm">
          <bdi className="font-sans-bold text-brand-espresso">{rfp.company.name}</bdi>{' '}
          <span className="text-brand-warmgray">
            {t('web.business.verifiedMark')} · <bdi>{rfp.company.city}</bdi>
          </span>
        </p>
        <div className="grid grid-cols-3 gap-3">
          <Fact label={t('web.business.rfp.budget')} value={budget(rfp)} />
          <Fact label={t('web.business.rfp.delivery')} value={rfp.deliveryPlace} />
          <Fact label={t('web.business.rfp.bidsSoFar')} value={t('web.business.rfp.bidsSealed', { count: rfp.bidCount })} />
        </div>
        <p dir="auto" className="text-base leading-relaxed text-brand-espresso">
          {rfp.summary}
        </p>
        {rfp.details && (
          <p dir="auto" className="whitespace-pre-line text-sm leading-relaxed text-brand-espresso">
            {rfp.details}
          </p>
        )}
        {rfp.files.length > 0 && (
          <section aria-labelledby="rfp-documents" className="flex flex-col gap-2">
            <h2 id="rfp-documents" className="font-sans-bold text-sm text-brand-espresso">
              {t('web.business.rfp.documents')}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {rfp.files.map(file => (
                <li key={file.id} className="max-w-full">
                  <FileChip file={file} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {rfp.mine && rfp.invites && rfp.invites.length > 0 && (
          <p className="text-sm text-brand-warmgray">
            {t('web.business.rfp.invited')} <bdi dir="ltr">{rfp.invites.join(', ')}</bdi>
          </p>
        )}
        <Questions rfp={rfp} />
      </Card>
      <Card as="aside" className="col-span-4 flex flex-col gap-4 border border-brand-border p-6">
        <SidePanel rfp={rfp} />
      </Card>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-brand-lightgray p-4">
      <span className="block font-sans-bold text-xs text-brand-warmgray">{label}</span>
      <strong dir="auto" className="font-sans-bold text-brand-espresso">
        {value}
      </strong>
    </div>
  );
}

function Questions({ rfp }: { rfp: Rfp }) {
  const { t } = useTranslation();
  const ask = useAskQuestion(rfp.id);
  const [question, setQuestion] = useState('');
  const canAsk = !rfp.mine && rfp.phase === 'open';
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim().length < 3) return;
    ask.mutate(question.trim(), {
      onSuccess: () => {
        setQuestion('');
        toast.success(t('web.business.qa.sent'));
      },
    });
  };
  return (
    <section aria-labelledby="rfp-qa" className="flex flex-col gap-3 rounded-xl bg-brand-lightgray p-4">
      <h2 id="rfp-qa" className="font-sans-bold text-sm text-brand-espresso">
        {t('web.business.qa.title')}
      </h2>
      {rfp.questions.length === 0 ? (
        <p className="text-sm text-brand-warmgray">{t('web.business.qa.none')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rfp.questions.map(q => (
            <li key={q.id} className="flex flex-col gap-1 text-sm" data-testid="rfp-question">
              <p className="font-sans-bold text-brand-espresso">
                {t('web.business.qa.q')} <bdi>{q.question}</bdi>
              </p>
              {q.answer ? (
                <p className="text-brand-warmgray">
                  {t('web.business.qa.a')} <bdi>{q.answer}</bdi>
                </p>
              ) : rfp.mine && rfp.phase !== 'awarded' ? (
                <AnswerForm rfpId={rfp.id} questionId={q.id} />
              ) : (
                <p className="text-xs text-brand-warmgray">{t('web.business.qa.waiting')}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {canAsk && (
        <form onSubmit={send} className="flex items-end gap-2">
          <TextField className="flex-1" label={t('web.business.qa.ask')} value={question} onChange={e => setQuestion(e.target.value)} maxLength={1000} autoDirection />
          <Button type="submit" variant="secondary" label={t('web.business.qa.send')} loading={ask.isPending} disabled={question.trim().length < 3} />
        </form>
      )}
      {ask.isError && <p className="font-sans-bold text-xs text-brand-danger-text">{t(errorMessageKey(ask.error))}</p>}
    </section>
  );
}

function AnswerForm({ rfpId, questionId }: { rfpId: string; questionId: string }) {
  const { t } = useTranslation();
  const answer = useAnswerQuestion(rfpId);
  const [text, setText] = useState('');
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={event => {
        event.preventDefault();
        if (text.trim().length >= 3) answer.mutate({ questionId, answer: text.trim() }, { onError: e => toast.error(t(errorMessageKey(e))) });
      }}
    >
      <TextField className="flex-1" label={t('web.business.qa.answer')} hint={t('web.business.qa.shared')} value={text} onChange={e => setText(e.target.value)} maxLength={2000} autoDirection />
      <Button type="submit" variant="secondary" label={t('web.business.qa.publish')} loading={answer.isPending} disabled={text.trim().length < 3} />
    </form>
  );
}

function SidePanel({ rfp }: { rfp: Rfp }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const sealedUntil = <p className="rounded-xl bg-brand-warning-soft p-3 font-sans-bold text-xs text-brand-warning-text">{t('web.business.rfp.sealedUntil', { date: formatDateTime(rfp.closesAt, lang) })}</p>;

  if (rfp.mine) {
    return (
      <>
        <h2 className="font-heading-black text-xl text-brand-espresso">{t('web.business.rfp.yours')}</h2>
        {rfp.phase === 'open' ? (
          <>
            {sealedUntil}
            <p className="text-sm text-brand-warmgray">{t('web.business.rfp.yoursOpen')}</p>
          </>
        ) : rfp.phase === 'closed' ? (
          <>
            <p className="text-sm text-brand-espresso">{t('web.business.rfp.yoursClosed')}</p>
            <Button label={t('web.business.rfp.compare')} to={urls.businessBids(lang, rfp.id)} />
          </>
        ) : (
          <>
            <p className="text-sm text-brand-espresso">{t('web.business.rfp.awardedTo', { name: rfp.award?.companyName ?? '' })}</p>
            <Button label={t('web.business.contract.open')} to={urls.businessContract(lang, rfp.id)} />
            <Button variant="secondary" label={t('web.business.rfp.seeBids')} to={urls.businessBids(lang, rfp.id)} />
          </>
        )}
      </>
    );
  }
  if (rfp.phase === 'awarded') {
    return (
      <>
        <h2 className="font-heading-black text-xl text-brand-espresso">{t('web.business.phase.awarded')}</h2>
        {rfp.award?.youWon ? (
          <>
            <p className="rounded-xl bg-brand-success-soft p-3 font-sans-bold text-sm text-brand-primary-text">{t('web.business.rfp.youWon')}</p>
            <Button label={t('web.business.contract.open')} to={urls.businessContract(lang, rfp.id)} />
          </>
        ) : (
          <p className="text-sm text-brand-warmgray">{t(rfp.bidding ? 'web.business.rfp.notChosen' : 'web.business.rfp.awardedOther')}</p>
        )}
      </>
    );
  }
  return (
    <>
      <h2 className="font-heading-black text-xl text-brand-espresso">{t('web.business.bid.title')}</h2>
      {rfp.phase === 'open' ? sealedUntil : <p className="text-sm text-brand-warmgray">{t('web.business.rfp.closedForBids')}</p>}
      <BidPanel rfp={rfp} />
    </>
  );
}

function BidPanel({ rfp }: { rfp: Rfp }) {
  const [editing, setEditing] = useState(false);
  const open = rfp.phase === 'open';
  if (rfp.myBid && !editing) return <BidSent rfp={rfp} bid={rfp.myBid} onChange={open ? () => setEditing(true) : undefined} />;
  if (!open) return null;
  return <BidForm rfp={rfp} bid={rfp.myBid} onDone={() => setEditing(false)} />;
}

function BidSent({ rfp, bid, onChange }: { rfp: Rfp; bid: RfpBid; onChange?: () => void }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const withdraw = useWithdrawBid(rfp.id);
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-brand-success-soft p-4 text-sm leading-relaxed text-brand-espresso" data-testid="my-bid">
        <strong>{t('web.business.bid.sent', { price: formatJOD(bid.priceFils, lang), days: bid.deliveryDays })}</strong>
        <br />
        {t('web.business.bid.validUntil', { date: formatDay(bid.validUntil, lang) })}
        <br />
        {onChange ? t('web.business.bid.canChange') : t('web.business.bid.waiting')}
      </div>
      <ul className="flex flex-wrap gap-2">
        {bid.files.map(file => (
          <li key={file.id} className="max-w-full">
            <FileChip file={file} />
          </li>
        ))}
      </ul>
      {onChange && (
        <div className="flex flex-col gap-2">
          <Button variant="secondary" label={t('web.business.bid.change')} onClick={onChange} />
          <Button variant="secondary" label={t('web.business.bid.withdraw')} onClick={() => setAsking(true)} />
        </div>
      )}
      <ConfirmDialog
        open={asking}
        question={t('web.business.bid.withdrawQuestion')}
        body={t('web.business.bid.withdrawBody')}
        confirmLabel={t('web.business.bid.withdraw')}
        destructive
        loading={withdraw.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={() =>
          withdraw.mutate(undefined, {
            onSuccess: () => {
              setAsking(false);
              toast.success(t('web.business.bid.withdrawn'));
            },
            onError: e => toast.error(t(errorMessageKey(e))),
          })
        }
      />
    </div>
  );
}

const amountText = (fils: number) => String(fils / 1000);

function BidForm({ rfp, bid, onDone }: { rfp: Rfp; bid: RfpBid | null; onDone: () => void }) {
  const { t } = useTranslation();
  const send = useSendBid(rfp.id);
  const [files, setFiles] = useState<BusinessFile[]>(bid?.files ?? []);
  const [uploading, setUploading] = useState(false);
  const [filesMissing, setFilesMissing] = useState(false);
  const form = useForm<BidValues>({
    resolver: zodResolver(bidSchema),
    defaultValues: {
      price: bid ? amountText(bid.priceFils) : '',
      days: bid ? String(bid.deliveryDays) : '',
      validUntil: (bid?.validUntil ?? new Date(new Date(rfp.closesAt).getTime() + 60 * 86_400_000).toISOString()).slice(0, 10),
      note: bid?.note ?? '',
    },
  });
  const error = (field: keyof BidValues) => {
    const key = form.formState.errors[field]?.message;
    return key ? t(key as 'web.business.errors.text') : undefined;
  };
  const submit = form.handleSubmit(values => {
    if (files.length === 0) {
      setFilesMissing(true);
      return;
    }
    send.mutate(
      { priceFils: filsOf(values.price)!, deliveryDays: Number(values.days), validUntil: endOfDay(values.validUntil), note: values.note.trim(), fileIds: files.map(f => f.id) },
      {
        onSuccess: () => {
          toast.success(t('web.business.bid.submitted'));
          onDone();
        },
      },
    );
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <TextField label={t('web.business.bid.price')} inputMode="decimal" ltr error={error('price')} {...form.register('price')} />
      <TextField label={t('web.business.bid.days')} inputMode="numeric" ltr error={error('days')} {...form.register('days')} />
      <TextField label={t('web.business.bid.valid')} type="date" ltr error={error('validUntil')} {...form.register('validUntil')} />
      <TextField label={t('web.business.bid.note')} multiline rows={3} maxLength={2000} autoDirection {...form.register('note')} />
      <FileUpload
        label={t('web.business.bid.files')}
        hint={t('web.business.bid.filesHint')}
        kinds={['pdf', 'word', 'powerpoint', 'excel']}
        max={5}
        initial={bid?.files}
        error={filesMissing && files.length === 0 ? t('web.business.errors.proposal') : undefined}
        onChange={(ready, busy) => {
          setFiles(ready);
          setUploading(busy);
        }}
      />
      {send.isError && (
        <p role="alert" className="font-sans-bold text-sm text-brand-danger-text">
          {t(errorMessageKey(send.error))}
        </p>
      )}
      <Button type="submit" label={t(bid ? 'web.business.bid.saveChange' : 'web.business.bid.submit')} loading={send.isPending} disabled={uploading} />
      {bid && <Button variant="secondary" label={t('common.cancel')} onClick={onDone} />}
    </form>
  );
}
