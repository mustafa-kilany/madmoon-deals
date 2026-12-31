// Product page (prototype ProductDetail): photo gallery with floating back /
// share / save, title and price, condition and location, trust badges,
// seller card, description, similar items, and the Make an Offer / Pay Now bar.
// Certified refurbished listings add the brand's guarantee box; phones and
// electronics, the shop's test certificate.
// Buying actions need an account: guests sign in first, then continue. Your
// own listings and reserved / sold ones show a note instead of the buy bar.

import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { ConditionTag } from '@/components/ConditionTag';
import { Icon, type IconName } from '@/components/icons';
import { ItemRail } from '@/components/ItemRail';
import { Photo } from '@/components/Photo';
import { Price } from '@/components/Price';
import { ReadMoreText } from '@/components/ReadMoreText';
import { StatusView } from '@/components/StatusView';
import { Badge, Button, Card, Heading, Text } from '@/components/ui';
import { useRequireAuth } from '@/features/auth/hooks/useRequireAuth';
import { useUser } from '@/features/auth/sessionStore';
import {
  useIsFavorite,
  useToggleFavorite,
} from '@/features/favorites/hooks/useFavorites';
import { useLang, useLocalized } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { formatJOD, jod } from '@/lib/money';
import { placeLabel } from '@/lib/places';
import type { Item, DeviceProof, TestCertificate } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import { ApiError } from '@/services/api/errors';
import { catalogService } from '@/services/catalog';
import { colors } from '@/theme/colors';
import { useItem } from '../hooks/useCatalog';
import { useSimilarItems } from '../hooks/useSimilarItems';

/** The buttons over the photo (a 40 px circle), with 12 px above and below. */
const BUTTON_ROW = 40 + 2 * 12;
/** How far the small photos climb onto the big one (-mt-8). */
const THUMBS_OVERLAP = 32;

const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.code === 'NOT_FOUND';

export function ProductScreen({
  route,
  navigation,
}: RootScreenProps<'Product'>) {
  const { t } = useTranslation();
  const {
    data: item,
    isPending,
    isError,
    error,
    refetch,
  } = useItem(route.params.itemId, { fromList: true });

  if (isError && !isNotFound(error))
    return <StatusView status="error" onRetry={refetch} />;
  if (isPending && !isError) return <StatusView status="loading" />;
  if (!item)
    return (
      <StatusView
        status="error"
        message={t('product.notFound')}
        onRetry={() => navigation.goBack()}
      />
    );
  return <ProductDetail item={item} />;
}

function ProductDetail({ item }: { item: Item }) {
  const { t } = useTranslation();
  const lang = useLang();
  const localized = useLocalized();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Once the photo (as tall as the screen is wide) has gone up, the words pass under the clock and the
  // buttons: from there on the buttons stand on a white bar.
  const [pastPhoto, setPastPhoto] = useState(false);
  const barFrom = width - THUMBS_OVERLAP - (insets.top + BUTTON_ROW);
  const saved = useIsFavorite(item.id);
  const toggleFavorite = useToggleFavorite();
  const [selected, setSelected] = useState(0);
  // What the big photo fades in over: the card's small cover, then the photo that was open.
  const [behind, setBehind] = useState(item.imageUrl);
  const requireAuth = useRequireAuth();
  const navigation = useNavigation();
  const user = useUser();
  const isMine = !!user && user.id === item.sellerId;
  const forSale = item.status === 'active';
  // Opening your own listing keeps it up: one nobody touches for two months is taken down. A tap on that
  // warning lands here without useOpenItem, which counts the other visits (the server counts one a day).
  useEffect(() => {
    if (isMine) catalogService.recordView(item.id).catch(() => {});
  }, [isMine, item.id]);

  const title = localized(item.title);
  // Every photo, full size (a list card only has the cover until the listing loads).
  const gallery = item.imageUrls?.length ? item.imageUrls : [item.imageUrl];
  // Same kind of item at a similar price, e.g. other cars around 10,000 JOD.
  const similar = useSimilarItems(item, 'price');
  // Prototype: the seller's Chat button also starts an offer.
  const makeOffer = () =>
    requireAuth({ name: 'MakeOffer', params: { itemId: item.id } });
  const payNow = () =>
    requireAuth({ name: 'Checkout', params: { itemId: item.id } });
  const report = () =>
    requireAuth({ name: 'Report', params: { type: 'listing', id: item.id } });

  const share = () =>
    Share.share({
      message: t('product.shareText', {
        title,
        price: formatJOD(item.priceFils, lang),
      }),
    });

  return (
    <View className="flex-1 bg-brand-lightgray">
      <ScrollView
        testID="product-page"
        contentContainerClassName="pb-5"
        onScroll={e => setPastPhoto(e.nativeEvent.contentOffset.y > barFrom)}
        scrollEventThrottle={16}
      >
        <View className="aspect-square w-full bg-brand-espresso">
          <Photo
            uri={gallery[selected]}
            behind={behind}
            accessibilityLabel={title}
          />
        </View>
        <View className="-mt-8 flex-row gap-3 px-5">
          {gallery.map((uri, i) => (
            <Pressable
              key={`${i}-${uri}`}
              onPress={() => {
                if (i === selected) return;
                setBehind(gallery[selected]);
                setSelected(i);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('product.photo', { index: i + 1 })}
              accessibilityState={{ selected: i === selected }}
              className={`h-16 w-16 overflow-hidden rounded-xl border-2 bg-brand-lightgray shadow-sm ${
                i === selected ? 'border-brand-primary' : 'border-brand-surface'
              }`}
            >
              <Photo uri={uri} testID="gallery-thumb" />
            </Pressable>
          ))}
        </View>

        <View className="gap-5 p-5">
          <View>
            {item.status !== 'active' && (
              <Badge
                label={t(`listing.${item.status}`)}
                tone={item.status === 'sold' ? 'neutral' : 'warning'}
                className="mb-2"
              />
            )}
            <Heading className="text-2xl leading-tight">{title}</Heading>
            <Price
              fils={item.priceFils}
              className="mt-2 text-3xl text-brand-primary-text"
              unitClassName="text-lg"
            />
          </View>

          <View className="flex-row gap-3">
            <Card className="flex-1 p-3">
              <Text className="font-sans-bold text-[11px] text-brand-warmgray">
                {t('product.condition')}
              </Text>
              <View className="mt-1">
                <ConditionTag condition={item.condition} size="md" />
              </View>
            </Card>
            <Card className="flex-1 p-3">
              <Text className="font-sans-bold text-[11px] text-brand-warmgray">
                {t('product.location')}
              </Text>
              <View className="mt-0.5 flex-row items-center gap-1">
                <Icon name="MapPin" size={14} color={colors.primaryText} />
                <Text className="font-sans-bold text-sm">
                  {placeLabel(item.location, localized)}
                </Text>
              </View>
            </Card>
          </View>

          {item.refurbished && (
            <RefurbishedGuarantee
              brand={item.brand}
              warrantyMonths={item.refurbished.warrantyMonths}
            />
          )}

          {item.testCertificate && (
            <ShopTested certificate={item.testCertificate} />
          )}
          {item.deviceProof && <DetailsChecked proof={item.deviceProof} />}

          {item.brand && (
            <Card className="p-3">
              <Text className="font-sans-bold text-[11px] text-brand-warmgray">
                {t('product.brand')}
              </Text>
              <Text className="mt-0.5 font-sans-bold text-sm">
                {[item.brand, item.model].filter(Boolean).join(' · ')}
              </Text>
            </Card>
          )}

          <View className="flex-row gap-2">
            <Card className="flex-1 flex-row items-center gap-2 p-3">
              <Icon name="Shield" size={20} color={colors.primaryText} />
              <Text className="flex-1 font-sans-bold text-[11px] leading-tight">
                {t('product.buyerProtection')}
              </Text>
            </Card>
            <Card className="flex-1 flex-row items-center gap-2 p-3">
              <Icon name="Truck" size={20} color={colors.primaryText} />
              <Text className="flex-1 font-sans-bold text-[11px] leading-tight">
                {t('product.delivery48h')}
              </Text>
            </Card>
          </View>

          <Card className="flex-row items-center gap-3 p-3">
            {/* No picture of the seller comes with a listing: the same figure as a guest's in the menu. */}
            <View
              testID="seller-picture"
              className="h-11 w-11 items-center justify-center rounded-full bg-brand-muted"
            >
              <Icon name="Profile" size={24} color={colors.warmgray} />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center gap-1">
                <Text className="font-sans-bold leading-tight">
                  {localized(item.seller)}
                </Text>
                {item.verified && (
                  <Icon name="BadgeCheck" size={16} color={colors.primaryText} />
                )}
              </View>
              <View className="mt-0.5 flex-row flex-wrap items-center gap-1">
                <Icon name="Star" size={14} color={colors.secondary} filled />
                <Text className="font-sans-bold text-xs">4.9</Text>
                <Text className="font-sans-medium text-xs text-brand-warmgray">
                  · {t('product.reviews')} · {t('product.replies')}
                </Text>
              </View>
            </View>
            {forSale && !isMine && (
              <Pressable
                onPress={makeOffer}
                accessibilityRole="button"
                className="rounded-xl bg-brand-primary/10 px-3 py-2"
              >
                <Text className="font-sans-bold text-xs text-brand-primary-text">
                  {t('product.chat')}
                </Text>
              </Pressable>
            )}
          </Card>

          {item.description && (
            // A framed box of its own with dark words: grey on the page, it was easy to miss.
            <Card className="border border-brand-border p-5">
              <View className="mb-3 border-b border-brand-border pb-3">
                <Heading className="text-lg">
                  {t('product.description')}
                </Heading>
              </View>
              <ReadMoreText
                text={item.description}
                className="font-sans-medium text-base leading-relaxed text-brand-espresso"
              />
            </Card>
          )}

          {!isMine && (
            <Pressable
              onPress={report}
              accessibilityRole="button"
              className="min-h-11 flex-row items-center gap-2 self-start"
            >
              <Icon name="Flag" size={16} color={colors.warmgray} />
              <Text className="font-sans-bold text-xs text-brand-warmgray">
                {t('listing.report')}
              </Text>
            </Pressable>
          )}

          {similar.items.length > 0 && (
            <View>
              <Heading className="text-base">{t('product.similar')}</Heading>
              <Text className="mb-3 mt-0.5 font-sans-medium text-xs text-brand-warmgray">
                {similar.fallback
                  ? t('product.similarCategory')
                  : t('product.similarPrice', {
                      min: formatJOD(jod(similar.range.min), lang),
                      max: formatJOD(jod(similar.range.max), lang),
                    })}
              </Text>
              <ItemRail items={similar.items} size="sm" />
            </View>
          )}
        </View>
      </ScrollView>

      <View
        testID="product-bar"
        // Clear, it lets a finger through to the photo between the buttons.
        pointerEvents={pastPhoto ? 'auto' : 'box-none'}
        className="absolute inset-x-0 top-0 flex-row items-center justify-between border-b px-5 pb-3"
        style={{
          paddingTop: insets.top + 12,
          backgroundColor: pastPhoto ? colors.surface : 'transparent',
          borderBottomColor: pastPhoto ? colors.border : 'transparent',
        }}
      >
        <BackButton variant="floating" />
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={share}
            accessibilityRole="button"
            accessibilityLabel={t('product.share')}
            className="rounded-full bg-brand-surface/80 p-2 shadow-sm"
          >
            <Icon name="Share" size={20} />
          </Pressable>
          <Pressable
            onPress={() => toggleFavorite(item.id)}
            accessibilityRole="button"
            accessibilityLabel={saved ? t('card.removeSaved') : t('card.save')}
            accessibilityState={{ selected: saved }}
            className={`rounded-full p-2 shadow-sm ${
              saved ? 'bg-brand-primary' : 'bg-brand-surface/80'
            }`}
          >
            <Icon
              name="Heart"
              size={20}
              color={saved ? colors.onPrimary : colors.espresso}
              filled={saved}
            />
          </Pressable>
        </View>
      </View>

      <View
        className="flex-row items-center gap-3 border-t border-brand-border bg-brand-surface px-4 pt-4"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        {isMine ? (
          <Button
            size="lg"
            variant={forSale ? 'primary' : 'secondary'}
            icon={forSale ? 'Settings' : 'Truck'}
            testID={forSale ? 'product-edit' : 'product-my-sales'}
            className="flex-1"
            label={t(forSale ? 'editListing.open' : 'sales.open')}
            onPress={() =>
              forSale
                ? navigation.navigate('EditListing', { itemId: item.id })
                : navigation.navigate('MySales')
            }
          />
        ) : !forSale ? (
          <Text className="flex-1 py-4 text-center font-sans-bold text-sm text-brand-warmgray">
            {t('listing.unavailable')}
          </Text>
        ) : (
          <>
            <Pressable
              onPress={makeOffer}
              accessibilityRole="button"
              className="flex-1 items-center rounded-xl border-2 border-brand-primary bg-brand-surface py-4 active:scale-[0.98]"
            >
              <Text className="font-sans-bold text-base text-brand-primary-text">
                {t('product.makeOffer')}
              </Text>
            </Pressable>
            <Button
              className="flex-1"
              label={t('product.payNow')}
              onPress={payNow}
            />
          </>
        )}
      </View>
    </View>
  );
}

/** The shop's test report on a phone or electronics listing; tap to see it. */
/** The seller's settings screenshot matched the listing. Weaker than a shop's test, and it says so. */
function DetailsChecked({ proof }: { proof: DeviceProof }) {
  const { t } = useTranslation();
  return (
    <Card className="flex-row items-center gap-3 p-3">
      <Icon name="ClipboardCheck" size={20} color={colors.primaryText} />
      <View className="flex-1">
        <Text className="font-sans-bold text-sm">
          {t('certificate.detailsChecked')}
        </Text>
        <Text className="mt-0.5 font-sans-medium text-xs">
          {[proof.device, ...proof.specs].filter(Boolean).join(' · ')}
        </Text>
        <Text className="mt-0.5 font-sans-medium text-xs text-brand-warmgray">
          {t('certificate.detailsCheckedHint')}
        </Text>
      </View>
    </Card>
  );
}

function ShopTested({ certificate }: { certificate: TestCertificate }) {
  const { t } = useTranslation();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint={t('certificate.view')}
        className="flex-row items-center gap-3 rounded-2xl border border-brand-success bg-brand-success-soft p-3 active:opacity-80"
      >
        <Image
          source={certificate.image}
          className="h-14 w-11 rounded-md bg-brand-surface"
        />
        <View className="flex-1">
          <View className="flex-row items-center gap-1">
            <Icon name="ClipboardCheck" size={16} color={colors.primaryText} />
            <Text className="flex-1 font-sans-bold text-sm text-brand-primary-text">
              {t('certificate.testedBy', { shop: certificate.shopName })}
            </Text>
          </View>
          <Text className="mt-0.5 font-sans-medium text-xs">
            {[
              formatDate(certificate.testedAt, lang),
              ...certificate.specs,
            ].join(' · ')}
          </Text>
          <Text className="mt-0.5 font-sans-bold text-xs text-brand-primary-text">
            {t('certificate.view')}
          </Text>
        </View>
      </Pressable>

      <Modal
        visible={open}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View className="flex-1 bg-black">
          <Image
            source={certificate.image}
            className="flex-1"
            resizeMode="contain"
            accessibilityLabel={t('certificate.testedBy', {
              shop: certificate.shopName,
            })}
          />
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            className="absolute end-5 rounded-full bg-brand-surface/80 p-2"
            style={{ top: insets.top + 12 }}
          >
            <Icon name="X" size={20} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

/** What the brand promises on a certified refurbished listing. */
function RefurbishedGuarantee({
  brand,
  warrantyMonths,
}: {
  brand?: string;
  warrantyMonths: number;
}) {
  const { t } = useTranslation();
  const points: [IconName, string][] = [
    [
      'Shield',
      warrantyMonths
        ? t('refurbished.warranty', { months: warrantyMonths })
        : t('card.brandInspected'),
    ],
    ['Check', t('refurbished.fullyTested')],
    ['Box', t('refurbished.returns')],
  ];
  return (
    <View className="rounded-2xl bg-brand-espresso p-4">
      <View className="flex-row items-center gap-2">
        <Icon name="BadgeCheck" size={20} color={colors.onPrimary} />
        <Heading className="flex-1 text-base text-brand-on-primary">
          {t('refurbished.certifiedBy', { brand: brand ?? '' })}
        </Heading>
      </View>
      <View className="mt-3 flex-row gap-2">
        {points.map(([icon, label]) => (
          <View
            key={icon}
            className="flex-1 gap-1.5 rounded-xl bg-brand-surface/10 p-2.5"
          >
            {/* White, like the words: the dark green can't be seen on this dark box. */}
            <Icon name={icon} size={16} color={colors.onPrimary} />
            <Text className="font-sans-bold text-xs leading-tight text-brand-on-primary">
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
