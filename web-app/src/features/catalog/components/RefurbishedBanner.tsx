// The app's RefurbishedBanner (frontend/src/features/catalog/screens/HomeScreen.tsx): Home's way into
// the Certified Refurbished store, with the green badge (the owner, 2026-12-16; the app's is espresso),
// the title, the warranty and "from" price, the first brands and "Shop refurbished"; the app's photo
// fills the end. Hidden while the store has no listings. On the web the whole card is one link, named as
// the app names it for screen readers, and on a computer it turns over on hover to its
// photo and "Like new, for less" (FlipCard.tsx).
import { useTranslation } from 'react-i18next';
import bannerUrl from '@app-assets/images/refurbished-banner.jpg';
import { formatJOD } from '@app/lib/money';
import type { ListingPage } from '@app/lib/types';
import { Icon } from '~/components/icons/Icon';
import { Text } from '~/components/ui/Text';
import { useRefurbishedSummary } from '~/features/catalog/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { FlipCard } from './FlipCard';

export function RefurbishedBanner({ initial, className = '' }: { initial?: ListingPage; className?: string }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { total, fromFils, brands, maxWarrantyMonths } = useRefurbishedSummary(initial);
  if (!total || fromFils === undefined) return null;
  const price = formatJOD(fromFils, lang);

  return (
    <FlipCard
      to={urls.refurbished(lang)}
      label={`${t('screens.refurbished')}: ${t('refurbished.bannerTitle')}`}
      photo={bannerUrl}
      backTitle={t('web.home.refurbishedBack')}
      backCta={t('refurbished.shop')}
      testId="refurbished-card"
      frontClassName="bg-brand-surface"
      className={className}
      front={
        <>
          <span className="flex min-w-0 flex-1 flex-col p-3 lg:p-4">
            <span className="flex items-center gap-1 self-start rounded-full bg-brand-primary-text px-2.5 py-1 text-brand-on-primary">
              <Icon name="BadgeCheck" size={14} />
              <Text as="span" className="font-sans-bold text-xs text-brand-on-primary">
                {t('screens.refurbished')}
              </Text>
            </span>
            <Text as="span" className="mt-2 font-heading-black text-base leading-snug">
              {t('refurbished.bannerTitle')}
            </Text>
            <Text as="span" className="mt-1 text-xs leading-relaxed text-brand-warmgray">
              {maxWarrantyMonths
                ? t('refurbished.bannerBody', {
                    months: maxWarrantyMonths,
                    price,
                  })
                : t('refurbished.bannerBodyNoWarranty', { price })}
            </Text>
            <Text as="span" className="mt-2 truncate font-sans-bold text-xs">
              {brands.slice(0, 4).join(' · ')}
            </Text>
            <span className="mt-auto flex items-center gap-1 pt-2 text-brand-primary-text">
              <Text as="span" className="font-sans-bold text-sm text-brand-primary-text">
                {t('refurbished.shop')}
              </Text>
              <Icon name="ChevronRight" size={16} />
            </span>
          </span>
          {/* The photo fills the words' height instead of setting it. */}
          <span className="relative w-1/3 shrink-0 bg-brand-lightgray">
            <img src={bannerUrl} alt="" width={400} height={400} className="absolute inset-0 size-full object-cover" />
          </span>
        </>
      }
    />
  );
}
