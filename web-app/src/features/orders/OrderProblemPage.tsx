// Cancel an order, or report a problem with the item at the door: the app's frontend/src/features/orders/
// screens/OrderProblemScreen.tsx for the buyer's two cases (PLAN.md W5.5, DESIGN.md §6.14). The reasons
// shared with the server (lib/deliveryProblems.ts) as large choices; "another reason" needs a few words;
// then the app's "done" message and back to the order.
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import {
  CANCEL_REASONS,
  ITEM_ISSUE_REASONS,
  NOTE_MAX,
  needsNote,
  reasonLabel,
  type CancelReason,
  type ItemIssueReason,
} from '@app/lib/deliveryProblems';
import { errorMessageKey } from '~/api/client';
import { PageHeader } from '~/components/PageHeader';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { Ltr } from '~/components/ui/Ltr';
import { TextField } from '~/components/ui/TextField';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import { useCancelOrder, useReportItemIssue } from './hooks';

const NOTE_MIN = 3;

const COPY = {
  cancel: { title: 'problem.cancelTitle', why: 'problem.cancelWhy', submit: 'problem.cancelSubmit', done: 'problem.cancelDone', reasons: CANCEL_REASONS },
  issue: { title: 'problem.issueTitle', why: 'problem.issueWhy', submit: 'problem.issueSubmit', done: 'problem.issueDone', reasons: ITEM_ISSUE_REASONS },
} as const;

export function OrderProblemPage({ kind }: { kind: 'cancel' | 'issue' }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const { orderId = '' } = useParams();
  const cancel = useCancelOrder();
  const issue = useReportItemIssue();
  const [reason, setReason] = useState<string>();
  const [note, setNote] = useState('');
  const copy = COPY[kind];

  const noteNeeded = !!reason && needsNote(reason);
  const ready = !!reason && (!noteNeeded || note.trim().length >= NOTE_MIN);
  const pending = cancel.isPending || issue.isPending;

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!reason || !ready || pending) return;
    const input = { orderId, note: note.trim() || undefined };
    const callbacks = {
      onSuccess: () => {
        toast.success(t(copy.done));
        void navigate(urls.order(lang, orderId), { replace: true });
      },
      onError: (error: unknown) => toast.error(t(errorMessageKey(error))),
    };
    if (kind === 'cancel') cancel.mutate({ ...input, reason: reason as CancelReason }, callbacks);
    else issue.mutate({ ...input, reason: reason as ItemIssueReason }, callbacks);
  };

  return (
    <div className="flex flex-1 flex-col bg-brand-surface lg:bg-transparent">
      <PageHeader title={t(copy.title)} border />
      <form noValidate onSubmit={send} className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 py-5 lg:px-8">
        <Ltr className="text-xs text-brand-warmgray">{orderId}</Ltr>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-3 font-sans-bold text-sm text-brand-espresso">{t(copy.why)}</legend>
          {copy.reasons.map(r => (
            <Chip key={r} label={localized(reasonLabel(r))} selected={reason === r} onClick={() => setReason(r)} className="min-h-12 w-full" />
          ))}
        </fieldset>
        <TextField
          multiline
          autoDirection
          label={t(noteNeeded ? 'problem.note' : 'problem.noteOptional')}
          value={note}
          onChange={event => setNote(event.target.value)}
          maxLength={NOTE_MAX}
          rows={4}
          error={noteNeeded && note.trim().length < NOTE_MIN ? t('problem.noteNeeded') : undefined}
        />
        <Button type="submit" size="lg" label={t(copy.submit)} disabled={!ready} loading={pending} />
      </form>
    </div>
  );
}
