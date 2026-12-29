// Suspicious accounts (BACKEND_PLAN B5.3 → B8.3). The checker only flags, it
// never acts: an admin looks at the signals and either dismisses the flag or
// deals with the account (suspend it from the account page) and says so here.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from './api';
import type { Behaviour, BehaviourReason, RiskFlag, RiskFlagStatus } from './types';
import { Badge, ConfirmDialog, Failed, Loading, when } from './ui';

/** docs/ACCOUNT-RISK.md: what each signal means, in plain words. */
const signalLabels: Record<string, string> = {
  disposable_email: 'Throwaway email address',
  random_email: 'Random-looking email address',
  shared_device: 'Phone shared with other accounts',
  listing_burst: 'Many listings in one day',
  new_account_expensive: 'New account selling expensive items',
  reports_received: 'Reported by other users',
  blocks_received: 'Blocked by other users',
  price_too_low: 'Selling a device far below its usual price',
  shared_serial: 'A device another account already showed us',
  proofs_refused: 'Device proofs refused again and again',
  sales_fell_through: 'Sales that failed because of the seller',
  message_burst: 'Wrote to many sellers in one day',
  unpaid_wins: 'Won auctions and didn’t pay',
  cards_refused: 'Many declined cards in one day',
  unusual_behaviour: 'The behaviour checker finds this account unusual',
};

/** What the behaviour checker noticed (backend risk/model.ts SIGNS). */
const reasonText: Record<string, (value: number) => string> = {
  many_listings: n => `${n} listings in one day, with few finished deals`,
  cheap_device: n => `a device ${n}% below its usual price`,
  many_new_people: n => `wrote to ${n} new sellers in one day`,
  offers_dropped: n => `accepted offers never paid: ${n}`,
  unpaid_wins: n => `auctions won and never paid: ${n}`,
  sales_failed: n => `sales failed by the seller: ${n}`,
  proofs_refused: n => `device proofs refused: ${n}`,
  shared_phones: n => `other accounts on the same phone: ${n}`,
  shared_serials: n => `devices another account already showed: ${n}`,
  reported: n => `people who reported them: ${n}`,
  blocked: n => `people who blocked them: ${n}`,
  cards_refused: n => `declined cards in one day: ${n}`,
};

const Reasons = ({ reasons }: { reasons: BehaviourReason[] }) => (
  <ul className="plain small reasons">
    {reasons.map(r => (
      <li key={r.kind}>
        {reasonText[r.kind]?.(r.value) ?? `${r.kind}: ${r.value}`}{' '}
        <span className="muted">(about 1 in {r.oneIn} accounts)</span>
      </li>
    ))}
  </ul>
);

/** What the checker is doing, and whom it finds the most unusual, also while it only watches. */
function BehaviourPanel() {
  const { data } = useQuery({ queryKey: ['risk-flags', 'behaviour'], queryFn: () => api.get<Behaviour>('/admin/behaviour') });
  if (!data) return null;
  return (
    <section className="card box behaviour" data-testid="behaviour">
      <strong>Behaviour checker</strong>{' '}
      <Badge tone={data.state === 'on' ? 'green' : 'grey'}>
        {data.state === 'on' ? 'on' : data.state === 'watching' ? 'watching' : 'learning'}
      </Badge>
      <p className="muted small">
        {data.state === 'learning'
          ? `It learns every night what is normal here. It has ${data.accounts} of the ${data.accountsNeeded} active accounts it needs; until then only the fixed rules flag accounts.`
          : data.state === 'watching'
            ? `It has learned from ${data.accounts} accounts. It adds no points before ${when(data.countsFrom)}: look at the list below and see if it makes sense.`
            : `Learned from ${data.accounts} accounts, last on ${when(data.trainedAt)}. It adds up to 25 points, so it never flags an account alone.`}{' '}
        It counts what accounts do and never reads chats.
      </p>
      {data.top.length > 0 && (
        <details>
          <summary>The most unusual accounts ({data.top.length})</summary>
          <p className="muted small">Unusual isn’t proof: look at the account before you do anything.</p>
          <div className="stack">
            {data.top.map(a => (
              <div key={a.user.id}>
                <Link to={`/users/${a.user.id}`}>{a.user.name}</Link> <Badge tone={a.score >= 60 ? 'amber' : 'grey'}>{a.score} of 100</Badge>{' '}
                <span className="muted small">joined {when(a.user.createdAt)}</span>
                <Reasons reasons={a.reasons} />
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

/** Names of the numbers behind a signal (backend risk/signals.ts); any other is shown as it is. */
const detailNames: Record<string, string> = {
  percentBelow: '% below',
  devices: 'devices',
  refused: 'refused',
  failed: 'failed',
  paid: 'paid sales',
  sellersInADay: 'sellers in a day',
  auctions: 'auctions',
  refusedInADay: 'declined in a day',
  score: 'score, of 100',
};

const detailText = (details: Record<string, unknown>) =>
  Object.entries(details)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([key, value]) => `${detailNames[key] ?? key}: ${value}`)
    .join(' · ');

const tabs: { status: RiskFlagStatus; label: string }[] = [
  { status: 'open', label: 'To review' },
  { status: 'actioned', label: 'Dealt with' },
  { status: 'dismissed', label: 'Dismissed' },
];

export function RiskFlagsPage() {
  const [params, setParams] = useSearchParams();
  const status = (tabs.find(t => t.status === params.get('status'))?.status ?? 'open') as RiskFlagStatus;
  const [review, setReview] = useState<{ flag: RiskFlag; status: 'dismissed' | 'actioned' } | null>(null);
  const queryClient = useQueryClient();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['risk-flags', status],
    queryFn: () => api.get<RiskFlag[]>(`/admin/risk-flags?status=${status}`),
  });

  return (
    <div className="page">
      <h1>Suspicious accounts</h1>
      <p className="muted small">
        The checker flags an account when its signals add up to 40 points or more. It never acts on its own.
      </p>
      <BehaviourPanel />
      <div className="tabs" role="tablist">
        {tabs.map(t => (
          <button
            key={t.status}
            role="tab"
            aria-selected={status === t.status}
            className={`tab${status === t.status ? ' active' : ''}`}
            onClick={() => setParams(t.status === 'open' ? {} : { status: t.status })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isPending ? (
        <Loading />
      ) : isError ? (
        <Failed error={error} retry={refetch} />
      ) : !data.length ? (
        <p className="muted">{status === 'open' ? 'Nothing to review. 🎉' : 'None yet.'}</p>
      ) : (
        <div className="stack">
          {data.map(flag => (
            <article key={flag.id} className="card box">
              <div className="queue-head">
                <div>
                  <strong>
                    <Link to={`/users/${flag.user.id}`}>{flag.user.name}</Link>
                  </strong>{' '}
                  <Badge tone={flag.score >= 70 ? 'red' : 'amber'}>score {flag.score}</Badge>{' '}
                  {flag.user.suspended && <Badge tone="red">suspended</Badge>}
                  <div className="muted small">
                    {flag.user.email} · joined {when(flag.user.createdAt)} · flagged {when(flag.createdAt)}
                  </div>
                </div>
                {flag.status === 'open' && (
                  <div className="actions">
                    <button className="secondary" onClick={() => setReview({ flag, status: 'dismissed' })}>
                      Nothing wrong
                    </button>
                    <button className="secondary" onClick={() => setReview({ flag, status: 'actioned' })}>
                      I dealt with it
                    </button>
                  </div>
                )}
              </div>
              <ul className="plain signals">
                {flag.signals.map((s, i) => (
                  <li key={i}>
                    <span className="points">+{s.points}</span> {signalLabels[s.kind] ?? s.kind}
                    {detailText(s.details) && <span className="muted small"> · {detailText(s.details)}</span>}
                    {Array.isArray(s.details.reasons) && <Reasons reasons={s.details.reasons as BehaviourReason[]} />}
                  </li>
                ))}
              </ul>
              {flag.aiSummary && <p className="quote">AI summary: {flag.aiSummary}</p>}
              {flag.status !== 'open' && (
                <p className="small muted">
                  {flag.status === 'dismissed' ? 'Dismissed' : 'Dealt with'} by {flag.reviewedBy?.name ?? 'a deleted admin'} ·{' '}
                  {when(flag.reviewedAt)}
                  {flag.reviewNote && <> · “{flag.reviewNote}”</>}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {review && (
        <ConfirmDialog
          title={review.status === 'dismissed' ? `Nothing wrong with ${review.flag.user.name}?` : `You dealt with ${review.flag.user.name}?`}
          body={
            review.status === 'dismissed' ? (
              <p>The flag is closed. The checker flags the account again only for something new, or clearly more of the same.</p>
            ) : (
              <p>
                Say what you did (warned them, suspended them…). To suspend, use the{' '}
                <Link to={`/users/${review.flag.user.id}`}>account page</Link>: suspending closes this flag by itself.
              </p>
            )
          }
          inputLabel="Note (kept in the audit log)"
          confirmLabel={review.status === 'dismissed' ? 'Dismiss flag' : 'Close flag'}
          onConfirm={note =>
            api.post(`/admin/risk-flags/${review.flag.id}/review`, { status: review.status, note }).then(() => {
              queryClient.invalidateQueries({ queryKey: ['risk-flags'] });
              queryClient.invalidateQueries({ queryKey: ['stats'] });
            })
          }
          onClose={() => setReview(null)}
        />
      )}
    </div>
  );
}
