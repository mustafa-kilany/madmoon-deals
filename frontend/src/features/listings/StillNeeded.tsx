// The short line by Publish / Save that says what the form still needs, so a
// disabled button never leaves the seller guessing.

import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui';
import { DESCRIPTION_MIN_WORDS } from '@/lib/listing';

/** What a listing form can still be missing, in the order the form asks. */
export type ListingNeed =
  | 'photos'
  | 'title'
  | 'description'
  | 'type'
  | 'brand'
  | 'certificate'
  | 'shopCertificate'
  | 'pickupAddress'
  | 'pickupPhone'
  | 'price'
  | 'startingBid'
  | 'increment';

export function StillNeeded({ needs }: { needs: ListingNeed[] }) {
  const { t } = useTranslation();
  if (!needs.length) return null;
  const list = needs
    .map(need => t(`addListing.need.${need}`, { min: DESCRIPTION_MIN_WORDS }))
    .join(t('addListing.listSeparator'));
  return (
    <Text
      testID="still-needed"
      accessibilityLiveRegion="polite"
      className="text-center text-xs font-sans-bold text-brand-warmgray"
    >
      {t('addListing.stillNeeded', { list })}
    </Text>
  );
}
