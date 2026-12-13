// The shop's test report on a phone or electronics listing, as the app's ShopTested (frontend/src/
// features/catalog/screens/ProductScreen.tsx): a green card with the report's photo, the shop, the date
// and the specs; pressing it shows the report. The app shows it full screen; the website opens it in the
// kit's Sheet (DESIGN.md §6.6): Esc closes it and the focus goes back to the card.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@app/lib/dates';
import type { TestCertificate } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { Sheet } from '~/components/ui/Sheet';
import { useWordsLang } from '~/hooks/useLang';

/** The report's photo (the app's own seed data may be a bundled file, which the API never sends). */
const photoOf = (certificate: TestCertificate) => (typeof certificate.image === 'number' ? undefined : certificate.image.uri || undefined);

export function TestReportSheet({ certificate }: { certificate: TestCertificate }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const [open, setOpen] = useState(false);
  const testedBy = t('certificate.testedBy', { shop: certificate.shopName });
  const details = [formatDate(certificate.testedAt, lang), ...certificate.specs].join(' · ');
  const photo = photoOf(certificate);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex w-full items-center gap-3 rounded-2xl border border-brand-success bg-brand-success-soft p-3 text-start transition hover:shadow-md active:opacity-80"
      >
        {photo ? (
          <img src={photo} alt="" width={44} height={56} className="h-14 w-11 shrink-0 rounded-md bg-brand-surface object-cover" />
        ) : (
          <span aria-hidden className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md bg-brand-surface text-brand-primary-text">
            <Icon name="ClipboardCheck" size={20} />
          </span>
        )}
        <span className="flex flex-1 flex-col">
          <span className="flex items-center gap-1">
            <Icon name="ClipboardCheck" size={16} className="text-brand-primary-text" />
            <span className="flex-1 font-sans-bold text-sm text-brand-primary-text">{testedBy}</span>
          </span>
          <span className="mt-0.5 font-sans-medium text-xs text-brand-espresso">{details}</span>
          <span className="mt-0.5 font-sans-bold text-xs text-brand-primary-text">{t('certificate.view')}</span>
        </span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('certificate.title')}>
        <p className="font-sans-bold text-sm text-brand-primary-text">{testedBy}</p>
        <p className="mb-3 mt-0.5 font-sans-medium text-xs text-brand-espresso">{details}</p>
        {photo && <img src={photo} alt={testedBy} className="mx-auto max-h-[70dvh] w-full rounded-xl bg-brand-espresso object-contain" />}
      </Sheet>
    </>
  );
}
