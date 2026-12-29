// The RFP board (PLAN.md W10, the prototype's "Requests for proposals"): every RFP this company can see,
// newest first, with tabs for its own and the ones it bid on (`?view=`). Each row: the code, category, the
// title, the company and the budget; at the end the state and how many bids (sealed: the count only), and
// what to do: see the bids, view and bid, or view.
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '~/components/EmptyState';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { useWordsLang } from '~/hooks/useLang';
import { urls, type BusinessView } from '~/lib/urls';
import type { RfpSummary } from './api';
import { CategoryChip, PhaseChip, useBudget } from './components/RfpBits';
import { useRfps } from './hooks';

const VIEWS: readonly BusinessView[] = ['open', 'mine', 'bids'];

export function BoardPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const [params] = useSearchParams();
  const asked = params.get('view');
  const view: BusinessView = VIEWS.includes(asked as BusinessView) ? (asked as BusinessView) : 'open';
  const { data, isPending, isError, refetch } = useRfps(view);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end gap-4">
        <div className="flex-1">
          <h1 className="font-heading-black text-3xl text-brand-espresso">{t(`web.business.board.title.${view}`)}</h1>
          <p className="mt-1 text-sm text-brand-warmgray">{t('web.business.board.subtitle')}</p>
        </div>
        {/* Posting is the business bar's button: not a second one here. */}
      </div>
      {isPending ? (
        <StatusView status="loading" />
      ) : isError ? (
        <StatusView status="error" onRetry={() => void refetch()} />
      ) : data.rfps.length === 0 ? (
        <EmptyState
          icon="Briefcase"
          title={t(`web.business.board.empty.${view}`)}
          action={view === 'bids' ? { label: t('web.business.tabs.open'), to: urls.business(lang) } : { label: t('web.business.post.button'), to: urls.businessNewRfp(lang) }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {data.rfps.map(rfp => (
            <RfpRow key={rfp.id} rfp={rfp} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RfpRow({ rfp }: { rfp: RfpSummary }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const budget = useBudget();
  const seeBids = rfp.mine && rfp.phase !== 'open';
  const to = seeBids ? urls.businessBids(lang, rfp.id) : urls.businessRfp(lang, rfp.id);
  const action = rfp.mine
    ? seeBids
      ? t('web.business.board.seeBids')
      : t('web.business.board.view')
    : rfp.phase === 'open'
      ? rfp.bidding
        ? t('web.business.board.yourBid')
        : t('web.business.board.viewAndBid')
      : t('web.business.board.view');
  return (
    <Card as="li" className="flex items-center gap-6 border border-brand-border px-5 py-4" data-testid="rfp-row">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-sans-bold text-xs text-brand-warmgray">
            <bdi>{rfp.code}</bdi>
          </span>
          <CategoryChip category={rfp.category} />
          {rfp.mine && <span className="rounded-sm bg-brand-muted px-2.5 py-0.5 font-sans-bold text-xs text-brand-espresso">{t('web.business.board.yourRfp')}</span>}
          {rfp.bidding && <span className="rounded-sm bg-brand-success-soft px-2.5 py-0.5 font-sans-bold text-xs text-brand-primary-text">{t('web.business.board.bidIn')}</span>}
        </div>
        <h2 className="text-lg font-sans-bold text-brand-espresso">
          <Link to={to} dir="auto" className="hover:underline">
            {rfp.title}
          </Link>
        </h2>
        <p className="text-sm text-brand-warmgray">
          <bdi className="font-sans-bold text-brand-espresso">{rfp.company.name}</bdi> {t('web.business.verifiedMark')} · <bdi>{budget(rfp)}</bdi>
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5 text-sm text-brand-warmgray">
        <PhaseChip rfp={rfp} />
        <span>{t('web.business.bidCount', { count: rfp.bidCount })}</span>
      </div>
      <Button className="shrink-0" variant={rfp.phase === 'open' || seeBids ? 'primary' : 'secondary'} label={action} to={to} />
    </Card>
  );
}
