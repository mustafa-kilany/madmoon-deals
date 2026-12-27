// The app's frontend/src/features/listings/TestCertificateField.tsx in a browser (PLAN.md W6.2): for
// phones and electronics, the photo of a shop's stamped test report. This computer or the server reads it and says
// whether it passes for the brand and model chosen; Publish waits for a pass. The same parts as the app:
// the title with Required, the explanation, a dashed "Add certificate photo" (off until a brand is
// chosen), then the photo beside the result: checking, accepted (shop, date, device and specs), not
// accepted (each of the server's reasons in the app's words), the device changed (check again), or the
// request failed (the app's message for its code). "Use another photo" replaces it.
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@app/lib/dates';
import type { ProofKind } from '@app/lib/deviceProof';
import { errorMessageKey } from '~/api/client';
import { Icon } from '~/components/icons/Icon';
import { Badge } from '~/components/ui/Badge';
import { Spinner } from '~/components/ui/Spinner';
import { useLang } from '~/hooks/useLang';
import { toast } from '~/stores/toast';
import type { Certificate, CertificateStatus } from './certificate';
import { PHOTO_TYPES, photoFileProblem } from './form';

type TestCertificateFieldProps = {
  /** Where the form's focus goes for the report. */
  id: string;
  kind: ProofKind;
  onKind: (kind: ProofKind) => void;
  /** Item type id: the guide says where that device shows its details. */
  type: string;
  /** This computer can read the brand and model off the photo, so it may come first. */
  readsHere: boolean;
  reading: boolean;
  /** A brand is chosen: the report is checked against it. */
  ready: boolean;
  certificate?: Certificate;
  status: CertificateStatus;
  /** The form's line for the report (none added yet). */
  error?: string;
  onPick: (file: File) => void;
  onRecheck: () => void;
};

const box: Record<CertificateStatus, string> = {
  passed: 'border-brand-success bg-brand-success-soft',
  failed: 'border-brand-danger bg-brand-danger-soft',
  error: 'border-brand-danger bg-brand-danger-soft',
  stale: 'border-brand-warning-text bg-brand-warning-soft',
  checking: 'border-brand-border bg-brand-surface',
  none: 'border-brand-border bg-brand-surface',
};

const KINDS: ProofKind[] = ['device_screenshot', 'shop_certificate'];

/** Where a device shows its own details (the app's guideFor). */
const guideFor = (type: string) => (type === 'phones' || type === 'tablets' ? 'phone' : type === 'laptops' ? 'computer' : 'other');

export function TestCertificateField({ id, kind, onKind, type, readsHere, reading, ready: brandChosen, certificate, status, error, onPick, onRecheck }: TestCertificateFieldProps) {
  const { t } = useTranslation();
  const lang = useLang();
  const input = useRef<HTMLInputElement>(null);
  const check = certificate?.check;
  const screenshot = kind === 'device_screenshot';
  /** The server was too busy to read it, and this computer didn't either. */
  const unread = !!check?.pending && !check.device;
  const ready = (brandChosen || readsHere) && !reading;
  /** The same message, worded for this kind of proof. */
  const say = (key: 'add' | 'checking' | 'passed' | 'failed' | 'stale') => t(screenshot ? `certificate.screenshot.${key}` : `certificate.${key}`);
  const take = (file: File | undefined) => {
    if (!file || !ready) return;
    // The same checks as a listing photo (JPEG, PNG or WebP, up to 10 MB); the server reads the bytes.
    const problem = photoFileProblem(file);
    if (problem) toast.error(t(`web.sell.${problem}`));
    else onPick(file);
  };
  const link =
    'inline-flex min-h-11 cursor-pointer items-center font-sans-bold text-xs text-brand-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';

  const choose = () => input.current?.click();

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby="sell-certificate-title"
      className="flex flex-col gap-2 rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-brand-primary"
    >
      <div className="flex items-center gap-2">
        <h2 id="sell-certificate-title" className="font-sans-bold text-sm text-brand-espresso">
          {t('certificate.proofTitle')}
        </h2>
        <Badge tone="warning" label={t('certificate.required')} />
      </div>
      <p className="font-sans-medium text-xs leading-relaxed text-brand-warmgray">{t('certificate.proofExplain')}</p>

      <div role="radiogroup" aria-labelledby="sell-certificate-title" className="flex gap-3">
        {KINDS.map(k => (
          <label
            key={k}
            className={`flex flex-1 cursor-pointer flex-col gap-1 rounded-xl border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-primary ${
              k === kind ? 'border-brand-primary bg-brand-success-soft' : 'border-brand-border bg-brand-surface hover:border-brand-primary'
            }`}
          >
            <input type="radio" name="proof-kind" value={k} checked={k === kind} onChange={() => onKind(k)} className="sr-only" />
            <span className="font-sans-bold text-xs text-brand-espresso">{t(`certificate.kind.${k}`)}</span>
            <span className="font-sans-medium text-[11px] leading-snug text-brand-warmgray">{t(`certificate.kindHint.${k}`)}</span>
          </label>
        ))}
      </div>
      <p className="font-sans-medium text-xs leading-relaxed text-brand-warmgray">
        {screenshot ? t(`certificate.guide.${guideFor(type)}`) : t('certificate.explain')}
      </p>

      {!certificate ? (
        <>
          <button
            type="button"
            onClick={choose}
            disabled={!ready}
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
              event.preventDefault();
              take(event.dataTransfer.files[0]);
            }}
            aria-describedby={!brandChosen ? 'sell-certificate-brand-first' : undefined}
            className="flex min-h-20 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-border bg-brand-surface p-4 hover:border-brand-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-brand-border"
          >
            {reading ? <Spinner /> : <Icon name="ClipboardCheck" size={22} className="text-brand-primary-text" />}
            <span aria-live="polite" className="font-sans-bold text-sm text-brand-primary-text">
              {reading ? t('web.sell.readingHere') : say('add')}
            </span>
          </button>
          {!brandChosen && (
            <p id="sell-certificate-brand-first" className="font-sans-medium text-xs text-brand-warmgray">
              {t(readsHere ? 'web.sell.photoFirst' : 'certificate.brandFirst')}
            </p>
          )}
        </>
      ) : null}
      {/* Always there, so the photo's box and each change in it (checking, then the result) are read out. */}
      <div aria-live="polite">
        {certificate && (
          <div className={`flex gap-3 rounded-xl border-2 p-3 ${box[status]}`} data-testid="sell-certificate-result">
            <img src={certificate.preview} alt={t(`certificate.kind.${kind}`)} className="h-24 w-[72px] shrink-0 rounded-lg bg-brand-lightgray object-cover" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-col gap-1">
                {status === 'checking' && (
                  <p className="flex items-center gap-2 font-sans-bold text-sm text-brand-espresso">
                    <Spinner />
                    {say('checking')}
                  </p>
                )}
                {status === 'error' && <p className="font-sans-bold text-sm text-brand-danger-text">{t(errorMessageKey(certificate.error))}</p>}
                {status === 'stale' && <p className="font-sans-bold text-sm text-brand-warning-text">{say('stale')}</p>}
                {status === 'passed' && check && (
                  <>
                    <p className="flex items-center gap-1 font-sans-bold text-sm text-brand-primary-text">
                      <Icon name="Check" size={16} />
                      {unread ? t('certificate.received') : say('passed')}
                    </p>
                    <p className="font-sans-medium text-xs text-brand-espresso">
                      <Parts parts={[check.shopName, check.testedAt ? formatDate(check.testedAt, lang) : undefined]} />
                    </p>
                    <p className="font-sans-medium text-xs text-brand-warmgray">
                      <Parts parts={[check.device, ...check.specs]} />
                    </p>
                    {check.pending && <p className="font-sans-medium text-xs text-brand-warmgray">{t(unread ? 'certificate.checkedLater' : 'web.sell.serverChecksNext')}</p>}
                  </>
                )}
                {status === 'failed' && check && (
                  <>
                    <p className="font-sans-bold text-sm text-brand-danger-text">{say('failed')}</p>
                    <ul className="flex flex-col gap-0.5">
                      {check.problems.map(problem => (
                        <li key={problem} className="font-sans-medium text-xs text-brand-espresso">
                          {`• ${t(`certificate.problem.${problem}`)}`}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              {status !== 'checking' && (
                <div className="mt-1 flex flex-wrap gap-x-4">
                  {(status === 'stale' || status === 'error') && (
                    <button type="button" onClick={onRecheck} disabled={!brandChosen} className={`${link} disabled:cursor-not-allowed disabled:opacity-50`}>
                      {t('certificate.checkAgain')}
                    </button>
                  )}
                  <button type="button" onClick={choose} disabled={!ready} className={`${link} disabled:cursor-not-allowed disabled:opacity-50`}>
                    {t('certificate.replace')}
                  </button>
                </div>
              )}
              {!brandChosen && <p className="font-sans-medium text-xs text-brand-warmgray">{t('certificate.brandFirst')}</p>}
            </div>
          </div>
        )}
      </div>
      {error &&<p className="font-sans-bold text-xs text-brand-danger-text">{error}</p>}
      <input
        ref={input}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        hidden
        data-testid="sell-certificate-input"
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = ''; // the same file can be chosen again
          take(file);
        }}
      />
    </section>
  );
}

/** "a · b · c", each part in its own direction (an Arabic shop name beside an English date reads right). */
function Parts({ parts }: { parts: (string | undefined)[] }) {
  const shown = parts.filter((part): part is string => !!part);
  return shown.map((part, index) => (
    <span key={`${index}-${part}`}>
      {index > 0 && ' · '}
      <bdi>{part}</bdi>
    </span>
  ));
}
