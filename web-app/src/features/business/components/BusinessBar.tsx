// The business side's own bar under the top bar (the prototype's header, PLAN.md W10): the Business badge,
// the board's links (all RFPs, mine, the ones I bid on), Post an RFP, and the company I act for. Before the
// company is verified the links are off: only the verify page makes sense then.
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router';
import { BackButton } from '~/components/BackButton';
import { BusinessMark } from '~/components/BusinessMark';
import { Icon } from '~/components/icons/Icon';
import { Button } from '~/components/ui/Button';
import { useWordsLang } from '~/hooks/useLang';
import { urls, type BusinessView } from '~/lib/urls';
import type { BusinessCompany } from '../api';

export function BusinessBar({ company }: { company: BusinessCompany | null }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onBoard = pathname.replace(/\/$/, '') === urls.business(lang);
  const view = (params.get('view') ?? 'open') as BusinessView;

  return (
    <div className="border-b border-brand-border bg-brand-surface">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-4 px-8 py-3">
        {/* Back one page, at the start of the bar (top left in English, top right in Arabic). */}
        <BackButton />
        <BusinessMark />
        <nav aria-label={t('web.business.nav')} className="flex flex-1 items-center gap-1">
          {(['open', 'mine', 'bids'] as const).map(tab => {
            const active = onBoard && view === tab;
            return company ? (
              <Link
                key={tab}
                to={urls.business(lang, tab)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-10 items-center rounded-lg px-3 font-sans-bold text-sm ${
                  active ? 'bg-brand-success-soft text-brand-primary-text' : 'text-brand-espresso hover:bg-brand-lightgray'
                }`}
              >
                {t(`web.business.tabs.${tab}`)}
              </Link>
            ) : (
              <span key={tab} aria-disabled="true" className="flex min-h-10 items-center rounded-lg px-3 font-sans-bold text-sm text-brand-warmgray">
                {t(`web.business.tabs.${tab}`)}
              </span>
            );
          })}
        </nav>
        {company && (
          <>
            <Link to={urls.businessVerify(lang)} className="flex min-h-10 min-w-0 items-center gap-1 rounded-lg px-2 text-sm text-brand-espresso hover:bg-brand-lightgray">
              <span dir="auto" className="truncate font-sans-bold">
                {company.legalName}
              </span>
              <Icon name="BadgeCheck" size={16} className="shrink-0 text-brand-primary-text" />
              <span className="sr-only">{t('web.business.verifiedCompany')}</span>
            </Link>
            <Button size="sm" icon="Add" label={t('web.business.post.button')} to={urls.businessNewRfp(lang)} />
          </>
        )}
      </div>
    </div>
  );
}
