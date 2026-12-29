// Business Madmoon's place (W10, the owner 2026-12-18): a thin espresso strip above the computer's top bar,
// like a marketplace's "for business" door, with the brand's emblem and its name always written out. A
// computer's only (the business side is), and not a courier's (couriers can't use it).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { BusinessMark } from '../BusinessMark';
import { Icon } from '../icons/Icon';

export function BusinessStrip() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  return (
    <div className="hidden bg-brand-espresso lg:block">
      <div className="mx-auto flex h-11 w-full max-w-7xl items-center justify-between gap-4 px-8">
        <p className="truncate text-sm text-brand-lightgray/85">{t('web.frame.businessStrip')}</p>
        <Link
          to={urls.business(lang)}
          aria-label={t('web.frame.business')}
          className="flex shrink-0 items-center gap-2 rounded-lg px-2 py-1 hover:bg-brand-surface/10 focus-visible:outline-2 focus-visible:outline-brand-secondary"
        >
          <BusinessMark tone="dark" size={26} />
          <Icon name="ChevronRight" size={16} className="text-brand-surface" />
        </Link>
      </div>
    </div>
  );
}
