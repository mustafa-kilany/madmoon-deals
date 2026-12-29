// The app's frontend/src/features/safety/screens/ReportScreen.tsx (PLAN.md W7.6, DESIGN.md §6.20): report a
// listing (`?listing=<id>`, from its buy bar) or a person (`?user=<id>`, from a conversation's menu) to
// the team. What's reported, the reasons as large choices, details if you like (with the count), Send;
// then the app's "thank you" and back. Signed in only: routes/account-only.tsx is around it.
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { ReportReason } from '@app/lib/types';
import { errorMessageKey } from '~/api/client';
import { EmptyState } from '~/components/EmptyState';
import { ListingPhoto } from '~/components/ListingPhoto';
import { PageHeader } from '~/components/PageHeader';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { TextField } from '~/components/ui/TextField';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import { useItem } from '~/features/catalog/hooks';
import { DETAILS_MAX, REASONS, reportTarget, useReport, type ReportTarget } from './hooks';

export function ReportPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const [params] = useSearchParams();
  const target = reportTarget(params);

  if (!target)
    return (
      <div className="flex flex-1 flex-col">
        <PageHeader title={t('chats.report')} border />
        <EmptyState icon="Flag" title={t('web.notFound')} action={{ label: t('web.goHome'), to: urls.home(lang) }} />
      </div>
    );
  return <ReportForm target={target} />;
}

function ReportForm({ target }: { target: ReportTarget }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const navigate = useNavigate();
  const report = useReport();
  const [reason, setReason] = useState<ReportReason>();
  const [details, setDetails] = useState('');

  const back = () => {
    // Back where they came from, or to the listing when the page was opened straight from a link.
    if ((window.history.state as { idx?: number } | null)?.idx) void navigate(-1);
    else void navigate(target.type === 'listing' ? urls.listing(lang, target.id) : urls.home(lang), { replace: true });
  };

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!reason || report.isPending) return;
    report.mutate(
      { target, reason, details: details.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(t('report.thanks'));
          back();
        },
        onError: error => toast.error(t(errorMessageKey(error))),
      },
    );
  };

  return (
    <div className="flex flex-1 flex-col bg-brand-surface lg:bg-transparent">
      <PageHeader title={t(target.type === 'listing' ? 'report.listingTitle' : 'report.userTitle')} border />
      <form onSubmit={send} className="mx-auto flex w-full max-w-7xl flex-col px-5 py-5 lg:px-8">
        <div className="flex w-full max-w-xl flex-col gap-5">
          {target.type === 'listing' && <ReportedListing id={target.id} />}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-3 font-sans-bold text-sm text-brand-espresso">{t('report.why')}</legend>
            {REASONS.map(r => (
              <Chip key={r} label={t(`report.${r}`)} selected={reason === r} onClick={() => setReason(r)} className="min-h-12 w-full" />
            ))}
          </fieldset>
          <TextField
            multiline
            label={t('report.details')}
            value={details}
            onChange={event => setDetails(event.target.value)}
            maxLength={DETAILS_MAX}
            showCount
            rows={4}
          />
          <Button type="submit" size="lg" icon="Flag" label={t('report.submit')} disabled={!reason} loading={report.isPending} />
        </div>
      </form>
    </div>
  );
}

/** The listing being reported: its photo and title, so nobody reports the wrong one. */
function ReportedListing({ id }: { id: string }) {
  const localized = useLocalized();
  const { data: item } = useItem(id);
  if (!item) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-brand-border bg-brand-surface p-3" data-testid="reported-listing">
      <span className="size-12 shrink-0 overflow-hidden rounded-lg">
        <ListingPhoto src={item.imageUrl} width={48} height={48} />
      </span>
      <bdi className="min-w-0 truncate font-sans-bold text-sm text-brand-espresso">{localized(item.title)}</bdi>
    </div>
  );
}
