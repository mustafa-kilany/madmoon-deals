// Home tab (prototype HomeDashboard): header with menu, the app's name, saved and
// language switch; search shortcut, category grid, the Certified Refurbished
// banner, recently viewed rail, and the featured live auction.

import { useNavigation } from '@react-navigation/native';
import { I18nManager, Image, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CategoryImage } from '@/components/CategoryImage';
import { Icon } from '@/components/icons';
import { MadmoonMark } from '@/components/MadmoonLogo';
import { ItemRail } from '@/components/ItemRail';
import { Photo } from '@/components/Photo';
import { Price } from '@/components/Price';
import { StatusView } from '@/components/StatusView';
import { Heading, Screen, Text } from '@/components/ui';
import { TimeLeft } from '@/components/TimeLeft';
import { useFavoritesStore } from '@/features/favorites/store';
import { changeLanguage, useLang, useLocalized } from '@/i18n';
import { emptyFilters } from '@/lib/browsing';
import { formatJOD } from '@/lib/money';
import type { Item } from '@/lib/types';
import { useUiStore } from '@/store/uiStore';
import { colors } from '@/theme/colors';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { iconSize } from '@/theme/spacing';
import {
  useCatalogMeta,
  useItemsByIds,
  useListings,
  usePreloadRefurbished,
  useRefurbishedSummary,
} from '../hooks/useCatalog';
import { useOpenItem } from '../hooks/useOpenItem';
import { useHistoryStore } from '../historyStore';

/** First page of live auctions, soonest ending first; Home shows the top one. */
const FEATURED_QUERY = {
  format: 'auction',
  sort: 'ending_soon',
  filters: emptyFilters(),
} as const;

export function HomeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const lang = useLang();
  const localized = useLocalized();
  const openSidebar = useUiStore(s => s.openSidebar);
  const savedCount = useFavoritesStore(s => s.ids.length);
  const recentIds = useHistoryStore(s => s.recentItemIds);
  const { categories, isLoading, isError, refetch } = useCatalogMeta();
  // Small, targeted requests: the viewed items, and the soonest-ending auction.
  const { items: recentItems } = useItemsByIds(recentIds);
  const { items: liveAuctions } = useListings(FEATURED_QUERY);

  const featured = liveAuctions[0];

  const header = (
    <>
      <View className="flex-1 flex-row items-center gap-2">
        <Pressable
          onPress={openSidebar}
          accessibilityRole="button"
          accessibilityLabel={t('home.openMenu')}
          className="-ms-2 rounded-xl p-2 active:bg-brand-lightgray"
        >
          <Icon name="Menu" size={iconSize.nav} />
        </Pressable>
        <MadmoonMark size={36} />
        {/* The name, never cut off: on a narrow phone it takes two lines beside the logo. */}
        <Heading className="flex-1 text-lg leading-6" numberOfLines={2}>
          {t('common.appName')}
        </Heading>
      </View>
      <View className="flex-row items-center gap-1">
        <NotificationBell />
        <Pressable
          onPress={() => navigation.navigate('Saved')}
          accessibilityRole="button"
          accessibilityLabel={t('home.saved')}
          className="rounded-xl p-2 active:bg-brand-lightgray"
        >
          <Icon name="Heart" size={iconSize.nav} />
          {savedCount > 0 && (
            <View className="absolute -end-0.5 -top-0.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-brand-surface bg-brand-primary-text px-1">
              <Text className="font-heading-black text-[10px] leading-3 text-brand-on-primary">
                {savedCount}
              </Text>
            </View>
          )}
        </Pressable>
        <Pressable
          onPress={() => changeLanguage(lang === 'ar' ? 'en' : 'ar')}
          accessibilityRole="button"
          accessibilityLabel={t('language.toggleLabel')}
          className="min-h-11 justify-center rounded-xl bg-brand-lightgray px-3"
        >
          <Text className="font-sans-bold text-sm">{t('language.toggle')}</Text>
        </Pressable>
      </View>
    </>
  );

  return (
    <Screen header={header}>
      {isLoading ? (
        <StatusView status="loading" />
      ) : isError ? (
        <StatusView status="error" onRetry={refetch} />
      ) : (
        <ScrollView
          contentContainerClassName="gap-8 px-5 pb-8 pt-4"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => navigation.navigate('Search')}
            accessibilityRole="search"
            className="flex-row items-center gap-3 rounded-full border-2 border-brand-primary-text bg-brand-surface py-2 pe-2 ps-5 shadow-md active:scale-[0.98]"
          >
            {/* leading-7: the dots under Arabic letters need the room. */}
            <Text className="flex-1 font-sans-bold text-base leading-7" numberOfLines={1}>
              {t('home.searchPlaceholder')}
            </Text>
            <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-primary-text">
              <Icon name="Search" size={iconSize.nav} color={colors.onPrimary} />
            </View>
          </Pressable>

          <View className="-mx-1.5 flex-row flex-wrap gap-y-4">
            {categories.map(category => (
              <Pressable
                key={category.id}
                onPress={() =>
                  navigation.navigate('Category', { categoryId: category.id })
                }
                accessibilityRole="button"
                className="w-1/4 items-center gap-2 px-1.5 active:scale-95"
              >
                <View className="aspect-square w-full overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-sm">
                  <CategoryImage category={category} />
                </View>
                {/* Two lines: names like "Mobiles & Tablets" wrap instead of truncating. */}
                <Text
                  className="text-center font-sans-bold text-xs leading-tight"
                  numberOfLines={2}
                >
                  {localized(category.name)}
                </Text>
              </Pressable>
            ))}
          </View>

          <RefurbishedBanner />

          {recentItems.length > 0 && (
            <View>
              <Heading className="mb-4 text-xl">
                {t('home.recentlyViewed')}
              </Heading>
              <ItemRail items={recentItems} />
            </View>
          )}

          {featured?.auction && <FeaturedAuction item={featured} />}
        </ScrollView>
      )}
    </Screen>
  );
}

/** Entry to the Certified Refurbished store; hidden while it has no listings. */
function RefurbishedBanner() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const lang = useLang();
  const { total, fromFils, brands, maxWarrantyMonths } =
    useRefurbishedSummary();
  usePreloadRefurbished(total > 0);
  if (!total || fromFils === undefined) return null;
  const price = formatJOD(fromFils, lang);

  return (
    <Pressable
      onPress={() => navigation.navigate('Refurbished')}
      accessibilityRole="button"
      accessibilityLabel={`${t('screens.refurbished')}: ${t(
        'refurbished.bannerTitle',
      )}`}
      className="flex-row overflow-hidden rounded-2xl border border-brand-border bg-brand-surface shadow-sm active:scale-[0.99]"
    >
      <View className="min-w-0 flex-1 p-4">
        <View className="flex-row items-center gap-1 self-start rounded-full bg-brand-espresso px-2.5 py-1">
          <Icon name="BadgeCheck" size={14} color={colors.onPrimary} />
          <Text className="font-sans-bold text-xs text-brand-on-primary">
            {t('screens.refurbished')}
          </Text>
        </View>
        <Heading className="mt-3 text-lg leading-snug">
          {t('refurbished.bannerTitle')}
        </Heading>
        <Text className="mt-1 text-xs leading-relaxed text-brand-warmgray">
          {maxWarrantyMonths
            ? t('refurbished.bannerBody', { months: maxWarrantyMonths, price })
            : t('refurbished.bannerBodyNoWarranty', { price })}
        </Text>
        <Text className="mt-2 font-sans-bold text-xs" numberOfLines={1}>
          {brands.slice(0, 4).join(' · ')}
        </Text>
        <View className="mt-auto flex-row items-center gap-1 pt-3">
          <Text className="font-sans-bold text-sm text-brand-primary-text">
            {t('refurbished.shop')}
          </Text>
          <Icon
            name={I18nManager.isRTL ? 'ChevronLeft' : 'ChevronRight'}
            size={16}
            color={colors.primaryText}
          />
        </View>
      </View>
      {/* The photo fills the text column's height instead of setting it. */}
      <View className="w-2/5 bg-brand-lightgray">
        <Image
          source={require('../../../../assets/images/refurbished-banner.jpg')}
          className="absolute inset-0 h-full w-full"
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
    </Pressable>
  );
}

function FeaturedAuction({ item }: { item: Item }) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const localized = useLocalized();
  const openItem = useOpenItem();
  const title = localized(item.title);

  return (
    <View>
      <View className="mb-4 flex-row items-center justify-between gap-3">
        <Heading className="text-xl">{t('home.liveAuctions')}</Heading>
        <Pressable
          onPress={() => navigation.navigate('Tabs', { screen: 'Auctions' })}
          accessibilityRole="button"
          className="py-2"
        >
          <Text className="font-sans-bold text-sm text-brand-primary-text">
            {t('home.seeAll')}
          </Text>
        </Pressable>
      </View>

      {/* The whole card opens the auction. Screen readers skip this layer: they read the price and the time
          left one by one, and open it with the button. */}
      <Pressable
        onPress={() => openItem(item)}
        accessible={false}
        focusable={false}
        className="overflow-hidden rounded-2xl bg-brand-espresso shadow-lg active:scale-[0.99]"
      >
        <View className="aspect-[16/10] w-full">
          <Photo uri={item.imageUrl} className="h-full w-full opacity-80" />
          <View className="absolute start-3 top-3 rounded-full bg-brand-primary-text px-3 py-1 shadow-md">
            <Text className="font-sans-bold text-xs text-brand-on-primary">
              {t('home.hotBid')}
            </Text>
          </View>
          <View className="absolute bottom-3 start-3 flex-row items-center gap-2 rounded-xl border border-brand-surface/10 bg-brand-espresso/80 px-3 py-1.5">
            <Icon name="Clock" size={16} color={colors.onPrimary} />
            <TimeLeft
              endsAt={item.auction!.endsAt}
              suffix={false}
              className="font-sans-bold text-sm text-brand-on-primary"
            />
          </View>
          <View className="absolute bottom-3 end-3 items-center rounded-xl bg-brand-surface px-3 py-1.5 shadow-md">
            <Text className="font-sans-bold text-[10px] leading-tight text-brand-warmgray">
              {t('card.currentBid')}
            </Text>
            <Price
              fils={item.priceFils}
              className="text-lg leading-tight"
              unitClassName="text-lg"
            />
          </View>
        </View>
        <View className="bg-brand-espresso p-4">
          <Heading className="text-lg text-brand-on-primary" numberOfLines={1}>
            {title}
          </Heading>
          <Pressable
            onPress={() => openItem(item)}
            accessibilityRole="button"
            accessibilityLabel={`${t('card.bidNow')}: ${title}`}
            className="mt-3 flex-row items-center justify-center gap-2 rounded-xl bg-brand-primary-text py-3 active:scale-[0.98]"
          >
            <Icon name="Gavel" size={20} color={colors.onPrimary} />
            <Text className="font-sans-bold text-base text-brand-on-primary">
              {t('card.bidNow')}
            </Text>
          </Pressable>
        </View>
      </Pressable>
    </View>
  );
}
