// Small pieces every business page shares: an RFP's category chip, its state (closes in …, bidding closed,
// awarded), and its budget line.
import { useTranslation } from 'react-i18next';
import { useNow } from '~/hooks/useNow';
import { useWordsLang } from '~/hooks/useLang';
import type { RfpCategory, RfpSummary } from '../api';
import { budgetText, formatDateTime, relativeTime } from '../format';

export function CategoryChip({ category }: { category: RfpCategory }) {
  const { t } = useTranslation();
  return <span className="rounded-sm bg-brand-info-soft px-2.5 py-0.5 font-sans-bold text-xs text-brand-info-text">{t(`web.business.category.${category}`)}</span>;
}

/** "Closes in 6 days · 20 Jan 2027, 17:00", "Bidding closed", "Awarded". Soon (under 3 days) in amber. */
export function PhaseChip({ rfp, withDate = false }: { rfp: Pick<RfpSummary, 'phase' | 'closesAt'>; withDate?: boolean }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const now = useNow();
  if (rfp.phase !== 'open') {
    const done = rfp.phase === 'awarded' || rfp.phase === 'cancelled';
    return (
      <span className={`rounded-sm px-2.5 py-0.5 font-sans-bold text-xs ${done ? 'bg-brand-espresso text-brand-on-primary' : 'bg-brand-lightgray text-brand-espresso'}`}>
        {t(`web.business.phase.${rfp.phase}`)}
      </span>
    );
  }
  const soon = new Date(rfp.closesAt).getTime() - now < 3 * 86_400_000;
  return (
    <span className={`rounded-sm px-2.5 py-0.5 font-sans-bold text-xs ${soon ? 'bg-brand-warning-soft text-brand-warning-text' : 'bg-brand-info-soft text-brand-info-text'}`}>
      {t('web.business.closes', { when: relativeTime(rfp.closesAt, now, lang) })}
      {withDate && <> · <bdi>{formatDateTime(rfp.closesAt, lang)}</bdi></>}
    </span>
  );
}

export function useBudget() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  return (rfp: Pick<RfpSummary, 'budgetMinFils' | 'budgetMaxFils'>) =>
    budgetText(rfp.budgetMinFils, rfp.budgetMaxFils, lang, { from: t('web.business.budgetFrom'), upTo: t('web.business.budgetUpTo') }) ?? t('web.business.budgetHidden');
}
