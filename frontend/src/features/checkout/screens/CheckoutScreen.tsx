// Secure checkout (prototype Checkout): item, price breakdown, delivery
// details, card, Pay. The price is the listing's, an accepted offer's (from
// chat) or the winning bid's (auction). Paying puts the money in escrow; if
// the bank wants its card check (3-D Secure), its page opens in the browser.
// The buyer then tracks the order and gets the delivery PIN (features/orders).
// The delivery details are remembered on the phone for next time; the first
// time, a prompt offers to fill the area and street from the buyer's location
// (they stay editable).

import { useSecureScreen } from '@/lib/secureScreen';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { CityPicker } from '@/components/CityPicker';
import { Icon } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { Price } from '@/components/Price';
import { StatusView } from '@/components/StatusView';
import {
  Button,
  Card,
  Heading,
  Ltr,
  Screen,
  Text,
  TextField,
} from '@/components/ui';
import { useUser } from '@/features/auth/sessionStore';
import { useItem } from '@/features/catalog/hooks/useCatalog';
import { useLang, useLocalized } from '@/i18n';
import {
  deliveryProblems,
  lastOrderDelivery,
  spotFor,
  type DeliveryProblem,
  type SharedSpot,
} from '@/lib/delivery';
import { calculateCheckoutBreakdown, formatJOD } from '@/lib/money';
import type { DeliveryDetails } from '@/lib/types';
import type { RootScreenProps } from '@/navigation/types';
import { errorMessageKey } from '@/services/api/errors';
import { paymentProvider } from '@/services/payments';
import { toast } from '@/store/toastStore';
import { colors } from '@/theme/colors';
import { locateErrorKey } from '@/features/location/useLocate';
import { useOffer } from '@/features/offers/hooks/useNegotiation';
import { useDeliveryLocation } from '../hooks/useDeliveryLocation';
import { useCreateOrder, useMyOrders, usePayOrder } from '../hooks/useOrders';
import { LocationPrompt } from '../LocationPrompt';
import { loadDelivery, saveDelivery } from '../savedDelivery';

/** Token that tells the server to charge the account's saved card. */
const SAVED_CARD = 'saved';

/** The details from last time: on this phone, or else from the last order. */
export function CheckoutScreen(props: RootScreenProps<'Checkout'>) {
  useSecureScreen();
  const userId = useUser()?.id ?? '';
  const [onPhone] = useState(() => loadDelivery(userId));
  const orders = useMyOrders(!onPhone.address);
  if (onPhone.address) return <CheckoutForm {...props} saved={onPhone} />;
  // One try: without an answer the buyer types it, as the first time.
  if (orders.isLoading && orders.failureCount === 0)
    return <StatusView status="loading" />;
  return <CheckoutForm {...props} saved={lastOrderDelivery(orders.data)} />;
}

function CheckoutForm({
  route,
  navigation,
  saved,
}: RootScreenProps<'Checkout'> & { saved: Partial<DeliveryDetails> }) {
  const { t } = useTranslation();
  const lang = useLang();
  const localized = useLocalized();
  const user = useUser();
  const { itemId, offerId } = route.params;

  const { data: item, isLoading, isError, refetch } = useItem(itemId);
  const offer = useOffer(offerId);
  const createOrder = useCreateOrder();
  const payOrder = usePayOrder();
  const [cardNumber, setCardNumber] = useState('');
  const [tokenizing, setTokenizing] = useState(false);
  const [delivery, setDelivery] = useState<DeliveryDetails>(() => ({
    name: user?.name ?? '',
    phone: '',
    cityId: user?.cityId ?? 'amman',
    address: '',
    ...saved,
  }));
  // Field errors show after the first Pay attempt, not while typing.
  const [showErrors, setShowErrors] = useState(false);
  const setField = (field: DeliveryProblem) => (value: string) =>
    setDelivery(d => ({ ...d, [field]: value }));

  // No address from last time: offer to fill it from the buyer's location.
  const [promptOpen, setPromptOpen] = useState(!saved.address);
  const locateAddress = useDeliveryLocation();
  /** The exact place, for the driver: shared now, or with the last order. */
  const [shared, setShared] = useState<SharedSpot | undefined>(() =>
    saved.spot && {
      spot: saved.spot,
      cityId: delivery.cityId,
      address: delivery.address,
    },
  );
  const spot = spotFor(shared, delivery);
  /** What the location filled in, for the "check it" note. */
  const [located, setLocated] = useState<'street' | 'area'>();
  const fillFromLocation = () =>
    locateAddress.mutate(undefined, {
      onSuccess: ({ cityId, address, spot: found }) => {
        if (!cityId) {
          toast.info(t('checkout.locationOutside'));
          return;
        }
        setDelivery(d => ({ ...d, cityId, address: address || d.address }));
        setShared(found && { spot: found, cityId, address });
        setLocated(address ? 'street' : 'area');
      },
      onError: error => toast.error(t(locateErrorKey(error))),
      onSettled: () => setPromptOpen(false),
    });
  const skipLocation = () => {
    locateAddress.reset(); // a fix arriving later won't overwrite typing
    setPromptOpen(false);
  };

  if (isLoading || offer.isLoading) return <StatusView status="loading" />;
  const offerUsable =
    !offerId ||
    (offer.data?.status === 'accepted' && offer.data.itemId === itemId);
  if (!offerUsable)
    return (
      <StatusView
        status="error"
        message={t('checkout.offerNotReady')}
        onRetry={() => navigation.goBack()}
      />
    );
  if (isError || !item) {
    return (
      <StatusView
        status="error"
        message={t('product.notFound')}
        onRetry={refetch}
      />
    );
  }

  // Display only: the server prices the order when it is created.
  const priceFils = offer.data?.amountFils ?? item.priceFils;
  const breakdown = calculateCheckoutBreakdown(priceFils);
  const savedCard = user?.card;
  const cardDigits = cardNumber.replace(/\D/g, '');
  const cardReady = !!savedCard || cardDigits.length >= 12;
  const busy = tokenizing || createOrder.isPending || payOrder.isPending;
  const problems = deliveryProblems(delivery);
  const fieldError = (field: DeliveryProblem, message: string) =>
    showErrors && problems.includes(field) ? message : undefined;

  const pay = async () => {
    if (problems.length) {
      setShowErrors(true);
      return;
    }
    try {
      setTokenizing(true);
      const cardToken = savedCard
        ? SAVED_CARD
        : await paymentProvider.tokenizeCard(cardNumber);
      setTokenizing(false);
      const details = { ...delivery, spot };
      const order = await createOrder.mutateAsync({
        listingId: item.id,
        offerId,
        delivery: details,
      });
      if (user) saveDelivery(user.id, details);
      const paid = await payOrder.mutateAsync({ orderId: order.id, cardToken });
      if (paid.status === 'awaiting_payment' && paid.paymentUrl) {
        // The bank's card check; the order screen shows when it's done.
        toast.info(t('checkout.bankCheck'));
        Linking.openURL(paid.paymentUrl);
      } else {
        toast.success(t('checkout.paid'));
      }
      navigation.replace('OrderTracking');
    } catch (error) {
      setTokenizing(false);
      toast.error(t(errorMessageKey(error)));
    }
  };

  const row = (label: string, fils: number) => (
    <View className="flex-row justify-between">
      <Text className="text-sm text-brand-warmgray">{label}</Text>
      <Text className="font-sans-bold text-sm">{formatJOD(fils, lang)}</Text>
    </View>
  );

  return (
    <Screen
      header={
        <>
          <BackButton />
          <Heading className="text-xl">{t('checkout.title')}</Heading>
        </>
      }
    >
      <ScrollView
        contentContainerClassName="gap-6 p-5 pb-10"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Card className="flex-row items-center gap-4 p-3">
          <Photo
            uri={item.imageUrl}
            className="h-20 w-20 rounded-xl bg-brand-lightgray"
          />
          <View className="flex-1">
            <Heading className="text-base" numberOfLines={2}>
              {localized(item.title)}
            </Heading>
            <Text className="mt-1 text-xs text-brand-warmgray">
              {localized(item.seller)}
            </Text>
          </View>
        </Card>

        <Card className="gap-3 p-4">
          <Heading className="text-sm">{t('offers.feeBreakdown')}</Heading>
          {row(
            offerId ? t('checkout.agreedPrice') : t('offers.itemOffer'),
            breakdown.itemPriceFils,
          )}
          {row(t('offers.buyerProtection'), breakdown.buyerProtectionFils)}
          {row(t('offers.deliveryFee'), breakdown.deliveryFils)}
          <View className="mt-1 h-[1px] bg-brand-border" />
          <View className="flex-row justify-between pt-1">
            <Text className="font-sans-bold text-base">
              {t('offers.totalToPay')}
            </Text>
            <Price
              fils={breakdown.totalFils}
              className="text-xl text-brand-primary-text"
            />
          </View>
        </Card>

        <View className="gap-3">
          <View className="flex-row items-center justify-between gap-3">
            <Heading className="text-sm">
              {t('checkout.deliveryDetails')}
            </Heading>
            <Pressable
              onPress={fillFromLocation}
              disabled={locateAddress.isPending}
              accessibilityRole="button"
              hitSlop={8}
              className="min-h-11 flex-row items-center gap-1.5 active:opacity-70"
            >
              {locateAddress.isPending ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Icon name="MapPin" size={16} color={colors.primaryText} />
              )}
              <Text className="font-sans-bold text-xs text-brand-primary-text">
                {t('location.useCurrent')}
              </Text>
            </Pressable>
          </View>
          {located && (
            <View className="flex-row items-start gap-2 rounded-xl bg-brand-success-soft p-3">
              <Icon name="MapPin" size={16} color={colors.primaryText} />
              <Text className="flex-1 font-sans-medium text-xs leading-relaxed">
                {t(
                  located === 'street'
                    ? 'checkout.locatedStreet'
                    : 'checkout.locatedArea',
                )}
              </Text>
            </View>
          )}
          {spot && (
            <View
              testID="delivery-spot"
              className="flex-row items-center gap-2 rounded-xl border border-brand-border p-3"
            >
              <Icon name="Check" size={16} color={colors.primaryText} />
              <Text className="flex-1 font-sans-medium text-xs leading-relaxed">
                {t('checkout.spotSaved')}
              </Text>
              <Pressable
                onPress={() => setShared(undefined)}
                accessibilityRole="button"
                accessibilityLabel={t('checkout.spotRemoveLabel')}
                hitSlop={8}
                className="min-h-11 justify-center active:opacity-70"
              >
                <Text className="font-sans-bold text-xs text-brand-primary-text">
                  {t('checkout.spotRemove')}
                </Text>
              </Pressable>
            </View>
          )}
          <TextField
            label={t('checkout.name')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={delivery.name}
            onChangeText={setField('name')}
            autoComplete="name"
            textContentType="name"
            error={fieldError('name', t('validation.nameRequired'))}
          />
          <TextField
            label={t('checkout.phone')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={delivery.phone}
            onChangeText={setField('phone')}
            testID="delivery-phone"
            placeholder="07X XXX XXXX"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            ltr
            error={fieldError('phone', t('validation.phoneInvalid'))}
          />
          <View className="gap-2">
            <Text className="font-sans-bold text-xs text-brand-warmgray">
              {t('checkout.area')}
            </Text>
            <CityPicker
              label={t('checkout.area')}
              value={delivery.cityId}
              onChange={setField('cityId')}
            />
          </View>
          <TextField
            label={t('checkout.address')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={delivery.address}
            onChangeText={setField('address')}
            testID="delivery-address"
            placeholder={t('checkout.addressPlaceholder')}
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            maxLength={200}
            error={fieldError('address', t('validation.addressRequired'))}
          />
          <TextField
            label={t('checkout.notes')}
            labelClassName="font-sans-bold text-xs text-brand-warmgray"
            value={delivery.notes ?? ''}
            onChangeText={setField('notes')}
            maxLength={200}
          />
        </View>

        <View className="gap-3">
          <Heading className="text-sm">{t('checkout.payWith')}</Heading>
          {savedCard ? (
            <View className="flex-row items-center justify-between rounded-2xl bg-brand-espresso p-4">
              <Ltr className="font-sans-bold text-base tracking-widest text-brand-on-primary">
                {`•••• •••• •••• ${savedCard.last4}`}
              </Ltr>
              <Text className="font-sans-bold text-xs text-brand-secondary">
                {t('checkout.savedCard')}
              </Text>
            </View>
          ) : (
            <TextField
              value={cardNumber}
              onChangeText={setCardNumber}
              placeholder={t('checkout.newCard')}
              accessibilityLabel={t('checkout.newCard')}
              keyboardType="number-pad"
              autoComplete="cc-number"
              ltr
              error={
                cardNumber && cardDigits.length < 12
                  ? t('validation.cardInvalid')
                  : undefined
              }
            />
          )}
        </View>

        <View className="flex-row items-start gap-2 rounded-xl border border-brand-secondary bg-brand-secondary/15 p-3">
          <Icon name="Lock" size={18} color={colors.primaryText} />
          <Text className="flex-1 font-sans-medium text-xs leading-relaxed">
            {t('checkout.escrowNote')}
          </Text>
        </View>

        <Button
          size="lg"
          label={t('checkout.pay', {
            amount: formatJOD(breakdown.totalFils, lang),
          })}
          disabled={!cardReady}
          loading={busy}
          onPress={pay}
        />
      </ScrollView>
      <LocationPrompt
        visible={promptOpen}
        locating={locateAddress.isPending}
        onUseLocation={fillFromLocation}
        onSkip={skipLocation}
      />
    </Screen>
  );
}
