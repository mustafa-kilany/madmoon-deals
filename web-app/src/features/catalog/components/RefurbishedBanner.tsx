// The app's RefurbishedBanner (frontend/src/features/catalog/screens/HomeScreen.tsx): Home's way into
// the Certified Refurbished store, with the espresso badge, the title, the warranty and "from" price,
// the first brands and "Shop refurbished"; the app's photo fills the end. Hidden while the store has no
// listings. On the web the whole card is one link, named as the app names it for screen readers.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import bannerUrl from '@app-assets/images/refurbished-banner.jpg';
import { formatJOD } from '@app/lib/money';
import type { ListingPage } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { Text } from '~/components/ui/Text';
import { useRefurbishedSummary } from '~/features/catalog/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

export function RefurbishedBanner({ initial, className = '' }: { initial?: ListingPage; className?: string }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { total, fromFils, brands, maxWarrantyMonths } = useRefurbishedSummary(initial);
  if (!total || fromFils === undefined) return null;
  const price = formatJOD(fromFils, lang);

  return (
    <Link
      to={urls.refurbished(lang)}
      prefetch="intent"
      aria-label={`${t('screens.refurbished')}: ${t('refurbished.bannerTitle')}`}
      className={`flex overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-sm transition hover:shadow-md active:scale-[0.99] ${className}`}
    >
      <span className="flex min-w-0 flex-1 flex-col p-4">
        <span className="flex items-center gap-1 self-start rounded-full bg-brand-espresso px-2.5 py-1 text-brand-on-primary">
          <Icon name="BadgeCheck" size={14} />
          <Text as="span" className="font-sans-bold text-xs text-brand-on-primary">
            {t('screens.refurbished')}
          </Text>
        </span>
        <Text as="span" className="mt-3 font-heading-black text-lg leading-snug">
          {t('refurbished.bannerTitle')}
        </Text>
        <Text as="span" className="mt-1 text-xs leading-relaxed text-brand-warmgray">
          {maxWarrantyMonths ? t('refurbished.bannerBody', { months: maxWarrantyMonths, price }) : t('refurbished.bannerBodyNoWarranty', { price })}
        </Text>
        <Text as="span" className="mt-2 truncate font-sans-bold text-xs">
          {brands.slice(0, 4).join(' · ')}
        </Text>
        <span className="mt-auto flex items-center gap-1 pt-3 text-brand-primary-text">
          <Text as="span" className="font-sans-bold text-sm text-brand-primary-text">
            {t('refurbished.shop')}
          </Text>
          <Icon name="ChevronRight" size={16} />
        </span>
      </span>
      {/* The photo fills the words' height instead of setting it. */}
      <span className="relative w-2/5 shrink-0 bg-brand-lightgray">
        <img src={bannerUrl} alt="" width={400} height={400} className="absolute inset-0 size-full object-cover" />
      </span>
    </Link>
  );
}
