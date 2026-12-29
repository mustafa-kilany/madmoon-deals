// Add listing screen (Phase 4): multi-field form for listing photos, title,
// description (required, 10+ words; shown to buyers on the item page),
// category & item type, condition, brand & model (searchable lists for the
// chosen type), a shop's test certificate for phones and electronics, city
// location, and sale format (fixed price vs. live auction).

import { useState } from 'react';
import { storage } from '@/lib/storage';
import { ADDRESS_MAX, ADDRESS_MIN, NOTES_MAX, normalizeJordanMobile } from '@/lib/delivery';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { CityPicker } from '@/components/CityPicker';
import { Icon } from '@/components/icons';
import { SearchablePicker } from '@/components/SearchablePicker';
import { StatusView } from '@/components/StatusView';
import {
  Button,
  Chip,
  Heading,
  Screen,
  Select,
  Text,
  TextField,
  type SelectOption,
} from '@/components/ui';
import {
  pickCertificatePhoto,
  pickListingPhotos,
} from '@/features/auth/photoCapture';
import { useUser } from '@/features/auth/sessionStore';
import {
  useCategories,
  useCategoryFilters,
  useCheckTestCertificate,
  useCities,
  useCreateListing,
} from '@/features/catalog/hooks/useCatalog';
import { useLocalized } from '@/i18n';
import {
  countWords,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN_WORDS,
  descriptionValid,
  needsTestCertificate,
  TITLE_MAX,
  titleValid,
} from '@/lib/listing';
import type {
  CategoryId,
  CertificateCheck,
  Condition,
  LocalPhoto,
  SaleType,
} from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import { toast } from '@/store/toastStore';
import { colors } from '@/theme/colors';
import { StillNeeded, type ListingNeed } from '../StillNeeded';
import { screenshotEnough, type ProofKind } from '@/lib/deviceProof';
import { TestCertificateField } from '../TestCertificateField';

const conditions: Condition[] = ['new', 'excellent', 'good', 'loved'];
/** POST /listings: a price is 1 fils to 1 000 000 JOD; a bid step 100 fils or more. */
const MAX_PRICE_FILS = 1_000_000_000;
const MIN_INCREMENT_FILS = 100;
const toFils = (jodText: string) => Math.round(parseFloat(jodText) * 1000);

/** Fields whose message shows once the seller has been there. */
type Field =
  | 'photos'
  | 'title'
  | 'description'
  | 'pickupAddress'
  | 'pickupPhone'
  | 'price'
  | 'increment';

/** The pickup of the seller's last listing, so the next one starts filled in. */
const LAST_PICKUP = 'sell.lastPickup';
function lastPickup(): { phone?: string; address?: string; notes?: string } {
  try {
    return JSON.parse(storage.getString(LAST_PICKUP) ?? '{}');
  } catch {
    return {};
  }
}

/** A proof photo (shop's report or settings screenshot) and the device it was checked against. */
type Certificate = {
  kind: ProofKind;
  photo: LocalPhoto;
  /** Device key (deviceKey) at check time; the result counts only for it. */
  device: string;
  check?: CertificateCheck;
};

const deviceKey = (d: { type: string; brand?: string; model?: string }) =>
  JSON.stringify([d.type, d.brand ?? '', d.model ?? '']);

export function AddListingScreen({
  navigation,
}: RootScreenProps<'AddListing'>) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const user = useUser();

  const { data: categories, isLoading: isCatLoading } = useCategories();
  const { data: categoryFilters, isLoading: isFiltersLoading } =
    useCategoryFilters();
  const { data: cities, isLoading: isCitiesLoading } = useCities();
  const createListing = useCreateListing();

  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('');
  const [itemType, setItemType] = useState<string>('');
  const [condition, setCondition] = useState<Condition>('excellent');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [cityId, setCityId] = useState<string>('');
  const [saleType, setSaleType] = useState<SaleType>('fixed');
  const [priceJod, setPriceJod] = useState('');
  const [startingBidJod, setStartingBidJod] = useState('');
  const [incrementJod, setIncrementJod] = useState('1');
  const [durationDays, setDurationDays] = useState<'1' | '3' | '7'>('3');
  const [certificate, setCertificate] = useState<Certificate>();
  const [proofKind, setProofKind] = useState<ProofKind>('device_screenshot');
  const [savedPickup] = useState(lastPickup);
  const [pickupPhone, setPickupPhone] = useState(savedPickup.phone ?? '');
  const [pickupAddress, setPickupAddress] = useState(savedPickup.address ?? '');
  const [pickupNotes, setPickupNotes] = useState(savedPickup.notes ?? '');
  const checkCertificate = useCheckTestCertificate();
  // A field's message shows once the seller has left it, not while typing.
  const [touched, setTouched] = useState<ReadonlySet<Field>>(new Set());
  const touch = (field: Field) =>
    setTouched(prev => (prev.has(field) ? prev : new Set(prev).add(field)));
  const shows = (field: Field) => touched.has(field);

  const isLoading = isCatLoading || isFiltersLoading || isCitiesLoading;

  if (isLoading || !categories || !cities) {
    return <StatusView status="loading" />;
  }

  // Pre-select category & city if empty
  const activeCategory = category || categories[0]?.id || 'mobiles';
  // Defaults to the seller's own area (Profile); the GPS button can change it.
  const activeCity = cityId || user?.cityId || cities[0]?.id || 'amman';

  const categoryOptions: SelectOption<string>[] = categories.map(c => ({
    value: c.id,
    label: localized(c.name),
  }));

  const availableTypes =
    categoryFilters?.[activeCategory as keyof typeof categoryFilters]?.types ??
    [];

  const typeOptions: SelectOption<string>[] = availableTypes.map(tItem => ({
    value: tItem.id,
    label: localized(tItem.name),
  }));

  const activeType =
    itemType && availableTypes.some(tItem => tItem.id === itemType)
      ? itemType
      : availableTypes[0]?.id || 'general';
  const typeInfo = availableTypes.find(tItem => tItem.id === activeType);
  const brandOptions = typeInfo?.brands ?? [];
  const modelOptions = (brand && typeInfo?.models?.[brand]) || [];

  // What the listing and the certificate check both send.
  const device = {
    category: activeCategory as CategoryId,
    type: activeType,
    brand: brand.trim() || undefined,
    model: (brand.trim() && model.trim()) || undefined,
  };
  const needsCertificate = needsTestCertificate(typeInfo);
  const certificateStale =
    !!certificate && certificate.device !== deviceKey(device);
  const certificateOk =
    !needsCertificate ||
    (certificate?.check?.status === 'passed' &&
      certificate.kind === proofKind &&
      !certificateStale);
  const words = countWords(description);
  const descriptionOk = descriptionValid(description);
  const pickupPhoneOk = !!normalizeJordanMobile(pickupPhone);
  const pickupAddressLength = pickupAddress.trim().length;
  const pickupAddressOk =
    pickupAddressLength >= ADDRESS_MIN && pickupAddressLength <= ADDRESS_MAX;
  const titleOk = titleValid(title);
  const priceFils = toFils(saleType === 'fixed' ? priceJod : startingBidJod);
  const priceOk = priceFils >= 1 && priceFils <= MAX_PRICE_FILS;
  const incrementFils = toFils(incrementJod);
  const incrementOk =
    incrementFils >= MIN_INCREMENT_FILS && incrementFils <= MAX_PRICE_FILS;

  // A screenshot isn't enough for this sale. Before there is a price, nobody is told off.
  const needsShop =
    needsCertificate &&
    proofKind === 'device_screenshot' &&
    (saleType === 'auction' || priceOk) &&
    !screenshotEnough({ saleType, priceFils });

  // Publish waits until nothing is missing; the line by it says what is.
  const needs: ListingNeed[] = [];
  if (!photos.length) needs.push('photos');
  if (!titleOk) needs.push('title');
  if (!descriptionOk) needs.push('description');
  if (!typeInfo) needs.push('type');
  if (needsCertificate && !device.brand) needs.push('brand');
  if (needsShop) needs.push('shopCertificate');
  else if (!certificateOk) needs.push('certificate');
  if (!pickupAddressOk) needs.push('pickupAddress');
  if (!pickupPhoneOk) needs.push('pickupPhone');
  if (!priceOk) needs.push(saleType === 'fixed' ? 'price' : 'startingBid');
  if (saleType === 'auction' && !incrementOk) needs.push('increment');

  const runCheck = (photo: LocalPhoto) => {
    if (!device.brand) return;
    const checked = { kind: proofKind, photo, device: deviceKey(device) };
    setCertificate(checked);
    checkCertificate.mutate(
      { photo, kind: proofKind, ...device, brand: device.brand },
      {
        onSuccess: check =>
          // Only if no newer photo or check replaced this one meanwhile.
          setCertificate(c => (c === checked ? { ...checked, check } : c)),
      },
    );
  };

  const handleAddCertificate = async () => {
    try {
      const photo = await pickCertificatePhoto({
        title: t('certificate.crop'),
        done: t('certificate.cropDone'),
        cancel: t('common.cancel'),
      });
      if (photo) runCheck(photo);
    } catch {
      toast.error(t('addListing.error'));
    }
  };

  // The other kind of proof needs another photo.
  const changeProofKind = (kind: ProofKind) => {
    if (kind === proofKind) return;
    setProofKind(kind);
    setCertificate(undefined);
    checkCertificate.reset();
  };

  // Brands and models belong to the type, so a new type starts them over.
  const changeType = (update: () => void) => {
    update();
    setBrand('');
    setModel('');
  };

  // Picking a model fills an empty title ("Toyota Camry").
  const chooseModel = (value: string) => {
    setModel(value);
    if (value && !title.trim()) {
      setTitle(value.startsWith(brand) ? value : `${brand} ${value}`);
    }
  };

  const handleAddPhoto = async () => {
    if (photos.length >= 5) return;
    try {
      const picked = await pickListingPhotos(5 - photos.length);
      setPhotos(prev => [...prev, ...picked].slice(0, 5));
    } catch {
      toast.error(t('addListing.error'));
    }
  };

  const handleRemovePhoto = (index: number) => {
    touch('photos');
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (needs.length) return;
    const durationMs = parseInt(durationDays, 10) * 24 * 60 * 60 * 1000;

    createListing.mutate(
      {
        ...device,
        titleAr: title.trim(),
        titleEn: title.trim(),
        priceFils,
        photos,
        condition,
        description: description.trim(),
        testCertificateId: needsCertificate
          ? certificate?.check?.id
          : undefined,
        locationId: activeCity,
        saleType,
        auctionEndsAt:
          saleType === 'auction' ? Date.now() + durationMs : undefined,
        incrementFils: saleType === 'auction' ? incrementFils : undefined,
        pickup: {
          phone: pickupPhone.trim(),
          address: pickupAddress.trim(),
          notes: pickupNotes.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          storage.set(
            LAST_PICKUP,
            JSON.stringify({
              phone: pickupPhone.trim(),
              address: pickupAddress.trim(),
              notes: pickupNotes.trim(),
            }),
          );
          toast.success(t('addListing.success'));
          navigation.goBack();
        },
        onError: () => {
          toast.error(t('addListing.error'));
        },
      },
    );
  };

  return (
    <Screen
      header={
        <>
          <BackButton />
          <Heading className="text-xl">{t('screens.addListing')}</Heading>
        </>
      }
    >
      <ScrollView
        contentContainerClassName="gap-6 p-5 pb-10"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {/* Photos section */}
        <View className="gap-2">
          <Text className="font-sans-bold text-sm">
            {t('addListing.photos')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // Room for the X buttons, which stick out: the row cuts off what is outside it.
            contentContainerClassName="pe-2 pt-2"
          >
            <View className="flex-row items-center gap-3">
              {photos.map((photo, i) => (
                <View key={photo.uri + i} className="relative h-20 w-20">
                  <Image
                    source={{ uri: photo.uri }}
                    className="h-full w-full rounded-xl"
                  />
                  <Pressable
                    onPress={() => handleRemovePhoto(i)}
                    accessibilityRole="button"
                    accessibilityLabel={t('addListing.removePhoto', {
                      n: i + 1,
                    })}
                    hitSlop={10}
                    className="absolute -end-1.5 -top-1.5 h-6 w-6 items-center justify-center rounded-full bg-brand-danger shadow-sm"
                  >
                    <Icon name="X" size={12} color={colors.onPrimary} />
                  </Pressable>
                </View>
              ))}
              {photos.length < 5 && (
                <Pressable
                  onPress={handleAddPhoto}
                  accessibilityRole="button"
                  accessibilityLabel={t('addListing.addPhoto')}
                  className="h-20 w-20 items-center justify-center gap-1 rounded-xl border-2 border-dashed border-brand-border bg-brand-surface"
                >
                  <Icon name="Camera" size={20} color={colors.warmgray} />
                  <Text className="font-sans-bold text-[10px] text-brand-warmgray">
                    {t('addListing.addPhoto')}
                  </Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
          {shows('photos') && !photos.length && (
            <Text className="font-sans-bold text-xs text-brand-danger-text">
              {t('addListing.photoRequired')}
            </Text>
          )}
        </View>

        {/* Title */}
        <TextField
          label={t('addListing.title')}
          value={title}
          onChangeText={setTitle}
          onBlur={() => touch('title')}
          testID="listing-title"
          maxLength={TITLE_MAX}
          placeholder={t('addListing.titlePlaceholder')}
          error={
            shows('title') && !titleOk
              ? t('validation.titleRequired')
              : undefined
          }
        />

        {/* Grows as the seller types, then scrolls inside */}
        <TextField
          label={t('addListing.description')}
          value={description}
          onChangeText={setDescription}
          onBlur={() => touch('description')}
          testID="listing-description"
          placeholder={t('addListing.descriptionPlaceholder')}
          hint={
            words < DESCRIPTION_MIN_WORDS
              ? t('addListing.descriptionWords', {
                  n: words,
                  min: DESCRIPTION_MIN_WORDS,
                })
              : t('addListing.descriptionHint')
          }
          error={
            shows('description') && !descriptionOk
              ? t('addListing.descriptionTooShort', {
                  min: DESCRIPTION_MIN_WORDS,
                })
              : undefined
          }
          multiline
          maxLength={DESCRIPTION_MAX}
          showCount
          style={styles.multiline}
        />

        {/* Category & Item Type */}
        <View className="gap-2">
          <Text className="font-sans-bold text-sm">
            {t('addListing.category')}
          </Text>
          <Select
            label={t('addListing.category')}
            value={activeCategory}
            options={categoryOptions}
            onChange={value => changeType(() => setCategory(value))}
            size="md"
          />
        </View>

        {typeOptions.length > 0 && (
          <View className="gap-2">
            <Text className="font-sans-bold text-sm">
              {t('addListing.itemType')}
            </Text>
            <Select
              label={t('addListing.itemType')}
              value={activeType}
              options={typeOptions}
              onChange={value => changeType(() => setItemType(value))}
              size="md"
            />
          </View>
        )}

        {/* Condition */}
        <View className="gap-2">
          <Text className="font-sans-bold text-sm">
            {t('addListing.condition')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {conditions.map(c => (
              <Chip
                key={c}
                label={t(`condition.${c}`)}
                selected={condition === c}
                onPress={() => setCondition(c)}
              />
            ))}
          </View>
        </View>

        {/* Brand & model */}
        <View className="gap-2">
          <Text className="font-sans-bold text-sm">
            {t('addListing.brand')}
          </Text>
          <SearchablePicker
            label={t('addListing.brand')}
            value={brand}
            options={brandOptions}
            onChange={value => {
              setBrand(value);
              setModel('');
            }}
            placeholder={t('addListing.brandPlaceholder')}
          />
        </View>

        {brand !== '' && (
          <View className="gap-2">
            <Text className="font-sans-bold text-sm">
              {t('addListing.model')}
            </Text>
            <SearchablePicker
              label={t('addListing.model')}
              value={model}
              options={modelOptions}
              onChange={chooseModel}
              placeholder={t(
                modelOptions.length
                  ? 'addListing.modelPlaceholder'
                  : 'addListing.modelTypeIt',
              )}
            />
          </View>
        )}

        {needsCertificate && (
          <TestCertificateField
            kind={proofKind}
            onKind={changeProofKind}
            type={activeType}
            needsShop={needsShop}
            ready={!!device.brand}
            photo={certificate?.photo}
            check={certificate?.check}
            checking={checkCertificate.isPending}
            error={checkCertificate.error}
            stale={certificateStale}
            onPick={handleAddCertificate}
            onRecheck={() => certificate && runCheck(certificate.photo)}
          />
        )}

        {/* City Location */}
        <View className="gap-2">
          <Text className="font-sans-bold text-sm">
            {t('addListing.location')}
          </Text>
          <CityPicker
            label={t('addListing.location')}
            value={activeCity}
            onChange={setCityId}
          />
        </View>

        {/* Pickup: where the courier collects it after a sale. Never shown to buyers. */}
        <View className="gap-3">
          <View className="gap-1">
            <Text className="font-sans-bold text-sm">
              {t('addListing.pickupTitle')}
            </Text>
            <Text className="text-xs text-brand-warmgray">
              {t('addListing.pickupExplain')}
            </Text>
          </View>
          <TextField
            label={t('addListing.pickupAddress')}
            value={pickupAddress}
            onChangeText={setPickupAddress}
            onBlur={() => touch('pickupAddress')}
            testID="listing-pickup-address"
            placeholder={t('addListing.pickupAddressPlaceholder')}
            maxLength={ADDRESS_MAX}
            error={
              shows('pickupAddress') && !pickupAddressOk
                ? t('addListing.pickupAddressError')
                : undefined
            }
          />
          <TextField
            label={t('addListing.pickupPhone')}
            value={pickupPhone}
            onChangeText={setPickupPhone}
            onBlur={() => touch('pickupPhone')}
            testID="listing-pickup-phone"
            placeholder="079 123 4567"
            keyboardType="phone-pad"
            ltr
            error={
              shows('pickupPhone') && !pickupPhoneOk
                ? t('addListing.pickupPhoneError')
                : undefined
            }
          />
          <TextField
            label={t('addListing.pickupNotes')}
            value={pickupNotes}
            onChangeText={setPickupNotes}
            placeholder={t('addListing.pickupNotesPlaceholder')}
            maxLength={NOTES_MAX}
          />
        </View>

        {/* Sale Format */}
        <View className="gap-2">
          <Text className="font-sans-bold text-sm">
            {t('addListing.saleType')}
          </Text>
          <View className="flex-row gap-3">
            <Pressable
              onPress={() => setSaleType('fixed')}
              accessibilityRole="radio"
              accessibilityState={{ checked: saleType === 'fixed' }}
              className={`flex-1 items-center rounded-xl border p-3 ${
                saleType === 'fixed'
                  ? 'border-brand-primary bg-brand-success-soft'
                  : 'border-brand-border bg-brand-surface'
              }`}
            >
              <Text className="font-sans-bold text-xs">
                {t('addListing.fixedPrice')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSaleType('auction')}
              accessibilityRole="radio"
              accessibilityState={{ checked: saleType === 'auction' }}
              className={`flex-1 items-center rounded-xl border p-3 ${
                saleType === 'auction'
                  ? 'border-brand-primary bg-brand-success-soft'
                  : 'border-brand-border bg-brand-surface'
              }`}
            >
              <Text className="font-sans-bold text-xs">
                {t('addListing.auction')}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Pricing & Auction specifics */}
        {saleType === 'fixed' ? (
          <TextField
            label={t('addListing.priceJod')}
            value={priceJod}
            onChangeText={setPriceJod}
            onBlur={() => touch('price')}
            testID="listing-price"
            keyboardType="decimal-pad"
            placeholder="0.00"
            ltr
            error={
              shows('price') && !priceOk
                ? t('addListing.priceError')
                : undefined
            }
          />
        ) : (
          <View className="gap-4">
            <TextField
              label={t('addListing.startingBidJod')}
              value={startingBidJod}
              onChangeText={setStartingBidJod}
              onBlur={() => touch('price')}
              testID="listing-starting-bid"
              keyboardType="decimal-pad"
              placeholder="0.00"
              ltr
              error={
                shows('price') && !priceOk
                  ? t('addListing.priceError')
                  : undefined
              }
            />
            <TextField
              label={t('addListing.minIncrementJod')}
              value={incrementJod}
              onChangeText={setIncrementJod}
              onBlur={() => touch('increment')}
              testID="listing-increment"
              keyboardType="decimal-pad"
              placeholder="1.00"
              ltr
              error={
                shows('increment') && !incrementOk
                  ? t('addListing.incrementError')
                  : undefined
              }
            />
            <View className="gap-2">
              <Text className="font-sans-bold text-sm">
                {t('addListing.auctionDuration')}
              </Text>
              <View className="flex-row gap-2">
                <Chip
                  label={t('addListing.duration1d')}
                  selected={durationDays === '1'}
                  onPress={() => setDurationDays('1')}
                />
                <Chip
                  label={t('addListing.duration3d')}
                  selected={durationDays === '3'}
                  onPress={() => setDurationDays('3')}
                />
                <Chip
                  label={t('addListing.duration7d')}
                  selected={durationDays === '7'}
                  onPress={() => setDurationDays('7')}
                />
              </View>
            </View>
          </View>
        )}

        {/* Submit: waits for a complete form, and says what is missing */}
        <View className="mt-4 gap-2">
          <Button
            label={t('addListing.submit')}
            onPress={handleSubmit}
            disabled={needs.length > 0}
            loading={createListing.isPending}
            testID="listing-publish"
            size="lg"
          />
          <StillNeeded needs={needs} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  multiline: { minHeight: 140, maxHeight: 320, textAlignVertical: 'top' },
});
