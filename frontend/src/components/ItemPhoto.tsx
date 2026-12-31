// The item's small photo on an order, a sale, a chat or a delivery. A sold item's photos are
// deleted once it is delivered, so a box icon takes their place, never an empty square.

import { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { Photo } from '@/components/Photo';
import { colors } from '@/theme/colors';

type Props = {
  uri: string;
  /** Size and corners, e.g. "h-16 w-16 rounded-xl". */
  className: string;
  iconSize?: number;
};

export function ItemPhoto({ uri, className, iconSize = 24 }: Props) {
  // The photo that failed: a card given another item tries its photo afresh.
  const [failedUri, setFailedUri] = useState<string>();
  if (!uri || failedUri === uri)
    return (
      <View
        testID="no-photo"
        className={`items-center justify-center bg-brand-lightgray ${className}`}
      >
        <Icon name="Box" size={iconSize} color={colors.warmgray} />
      </View>
    );
  return (
    <Photo
      testID="item-photo"
      uri={uri}
      onError={() => setFailedUri(uri)}
      className={`bg-brand-lightgray ${className}`}
    />
  );
}
