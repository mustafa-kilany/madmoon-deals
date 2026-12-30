// A photo from the internet that fades in once it is here. By itself an iPhone puts it on the screen all
// at once, and a list card that is used again for another item keeps the last item's photo until then.
// A photo already shown since the app opened comes back without the fade.

import { useState } from 'react';
import { Image, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const FADE_MS = 220;
const fill = { position: 'absolute', width: '100%', height: '100%' } as const;

/** Photos shown since the app opened: the phone still has them. */
const shown = new Set<string>();

/** Fetch photos ahead of the page that shows them. One that fails is simply fetched again there. */
export const preloadPhotos = (uris: string[]) =>
  uris.forEach(uri => {
    if (uri && !shown.has(uri))
      Promise.resolve(Image.prefetch(uri)).catch(() => {});
  });

type Props = {
  uri: string;
  /** Size and corners, e.g. "h-16 w-16 rounded-xl"; fills its container otherwise. */
  className?: string;
  /** A photo already on the phone, shown underneath until this one has faded in. */
  behind?: string;
  onError?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

export function Photo({
  uri,
  className = 'h-full w-full',
  behind,
  ...image
}: Props) {
  return (
    <View className={`overflow-hidden ${className}`}>
      {!!behind && behind !== uri && (
        <Image
          testID="photo-behind"
          source={{ uri: behind }}
          style={fill}
          resizeMode="cover"
          fadeDuration={0}
          accessible={false}
          accessibilityIgnoresInvertColors
        />
      )}
      {/* A new photo is a new image, so the last one never stays in its place. */}
      <FadingImage key={uri} uri={uri} {...image} />
    </View>
  );
}

function FadingImage({
  uri,
  onError,
  accessibilityLabel,
  testID = 'photo',
}: Pick<Props, 'uri' | 'onError' | 'accessibilityLabel' | 'testID'>) {
  const [known] = useState(() => shown.has(uri));
  const opacity = useSharedValue(known ? 1 : 0);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.Image
      testID={testID}
      source={{ uri }}
      style={[fill, fade]}
      resizeMode="cover"
      fadeDuration={0} // Android's own fade, on top of this one
      onLoad={() => {
        shown.add(uri);
        opacity.value = withTiming(1, { duration: FADE_MS });
      }}
      onError={onError}
      accessibilityLabel={accessibilityLabel}
      accessibilityIgnoresInvertColors
    />
  );
}
