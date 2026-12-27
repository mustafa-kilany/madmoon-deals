// Test certificates whose shop stamp nobody has checked yet (BACKEND_PLAN B4.3 →
// B8.3). The text checks passed; there is no stamp detector yet, so an admin
// looks at the original photo: approve, or reject (the listing comes off sale,
// the seller gets a push, and the same paper can't be used again). Also photos the seller's own
// computer passed and our server didn't: their listings are hidden until someone decides here.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from './api';
import type { CertificateToCheck } from './types';
import { Badge, ConfirmDialog, Failed, jod, Loading, PrivateImage, when } from './ui';

/** The server's reasons, in words. */
const PROBLEMS: Record<string, string> = {
  unreadable: 'it can’t be read',
  no_stamp: 'no shop stamp',
  no_shop: 'no shop name or phone',
  device_mismatch: 'it shows a different device',
  no_specs: 'no specifications',
  too_old: 'no date from the last 30 days',
  already_used: 'the photo or IMEI is on another listing',
};

export function CertificatesPage() {
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState<{ kind: 'approve' | 'reject'; certificate: CertificateToCheck } | null>(null);
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['certificates'],
    queryFn: () => api.get<CertificateToCheck[]>('/admin/certificates'),
  });
  const changed = () => {
    queryClient.invalidateQueries({ queryKey: ['certificates'] });
    queryClient.invalidateQueries({ queryKey: ['stats'] });
  };

  return (
    <div className="page">
      <h1>Test certificates</h1>
      <p className="muted small">
        A shop’s report: check the stamp is a real testing shop’s and that it matches the device being sold. A settings screenshot: check it
        doesn’t look edited and shows that device. The oldest come first: they have been on sale the longest. A listing marked “hidden” is
        off the shelves until you decide.
      </p>

      {isPending ? (
        <Loading />
      ) : isError ? (
        <Failed error={error} retry={refetch} />
      ) : !data.length ? (
        <p className="muted">Nothing to check. 🎉</p>
      ) : (
        <div className="stack">
          {data.map(c => {
            const screenshot = c.kind === 'device_screenshot';
            const paid = c.listing?.status === 'reserved';
            return (
              <article key={c.id} className={`card box${c.serverProblems ? ' attention' : ''}`}>
                <div className="queue-head">
                  <div className="item">
                    {c.listing?.imageUrl && <img src={c.listing.imageUrl} alt="" />}
                    <div>
                      <strong>{c.listing?.title ?? 'No listing'}</strong>{' '}
                      <Badge tone="grey">{screenshot ? 'settings screenshot' : 'shop report'}</Badge>{' '}
                      {paid && <Badge tone="amber">paid, waiting for delivery</Badge>} {c.listing?.hidden && <Badge tone="red">hidden</Badge>}
                      {c.serverProblems && (
                        <div className="small">
                          The seller’s computer accepted this photo, our server didn’t: {c.serverProblems.map(p => PROBLEMS[p] ?? p).join(', ')}.
                        </div>
                      )}
                      <div className="muted small">
                        {c.listing && <>{jod(c.listing.priceFils)} · </>}
                        uploaded {when(c.createdAt)} · seller <Link to={`/users/${c.seller.id}`}>{c.seller.name}</Link>
                      </div>
                    </div>
                  </div>
                  <div className="actions">
                    <button className="secondary" onClick={() => setDecision({ kind: 'approve', certificate: c })}>
                      {screenshot ? 'Screenshot is fine' : 'Stamp is fine'}
                    </button>
                    <button
                      className="danger"
                      disabled={paid}
                      title={paid ? 'Paid for: refund the order first' : undefined}
                      onClick={() => setDecision({ kind: 'reject', certificate: c })}
                    >
                      Reject
                    </button>
                  </div>
                </div>
                <div className="certificate">
                  <div>
                    <PrivateImage path={`/admin/certificates/${c.id}/photo`} alt="The original certificate photo" />
                    <p className="muted small">
                      The original (IMEI visible: admins only).{screenshot && ' Buyers never see it.'}{' '}
                      {c.blurredUrl && (
                        <a href={c.blurredUrl} target="_blank" rel="noreferrer">
                          What buyers see
                        </a>
                      )}
                    </p>
                  </div>
                  <dl>
                    <dt>Seller chose</dt>
                    <dd>
                      {c.device.brand} {c.device.model ?? ''} <span className="muted">({c.device.type})</span>
                    </dd>
                    <dt>{screenshot ? 'Screenshot says' : 'Paper says'}</dt>
                    <dd>{c.read.device ?? '—'}</dd>
                    {!screenshot && (
                      <>
                        <dt>Shop</dt>
                        <dd>{c.read.shopName ?? '—'}</dd>
                        <dt>Shop phone</dt>
                        <dd>{c.read.shopPhone ?? '—'}</dd>
                        <dt>Tested on</dt>
                        <dd>{c.read.testedAt ? new Date(c.read.testedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '—'}</dd>
                      </>
                    )}
                    <dt>Specs</dt>
                    <dd>{c.read.specs.length ? c.read.specs.join(' · ') : '—'}</dd>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {decision?.kind === 'approve' && (
        <ConfirmDialog
          title={decision.certificate.kind === 'device_screenshot' ? 'The screenshot is fine?' : 'The stamp is fine?'}
          body={<p>The certificate leaves this queue and the listing is on sale. If it was hidden because of this photo, it comes back.</p>}
          confirmLabel="Approve"
          onConfirm={() => api.post(`/admin/certificates/${decision.certificate.id}/approve`).then(changed)}
          onClose={() => setDecision(null)}
        />
      )}
      {decision?.kind === 'reject' && (
        <ConfirmDialog
          title="Reject this certificate?"
          body={
            <p>
              The listing comes off sale and the seller gets a notification. The same paper (photo or IMEI) can’t be used on a new listing.
            </p>
          }
          inputLabel="What’s wrong (kept in the audit log)"
          confirmLabel="Reject and remove listing"
          danger
          onConfirm={reason => api.post(`/admin/certificates/${decision.certificate.id}/reject`, { reason }).then(changed)}
          onClose={() => setDecision(null)}
        />
      )}
    </div>
  );
}
