// Photos from the phone: profile picture, listing photos, test certificates.
// Uses the phone's own photo picker, so the app needs no
// camera permission. Returns null if the user cancels.

import { Dimensions, Platform } from 'react-native';
import {
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import { openCropper } from 'react-native-image-crop-picker';
import { colors } from '@/theme/colors';
import type { LocalPhoto } from '@/lib/types';

/** The picker failed (no camera, no storage access…), not a cancel. */
export class PhotoCaptureError extends Error {}

function toPhotos(
  result: ImagePickerResponse,
  fallbackName: string,
): LocalPhoto[] {
  if (result.didCancel) return [];
  if (result.errorCode)
    throw new PhotoCaptureError(result.errorMessage ?? result.errorCode);
  return (result.assets ?? []).flatMap(asset =>
    asset.uri
      ? [
          {
            uri: asset.uri,
            mimeType: asset.type ?? 'image/jpeg',
            fileName: asset.fileName ?? fallbackName,
          },
        ]
      : [],
  );
}

const toPhoto = (result: ImagePickerResponse, fallbackName: string) =>
  toPhotos(result, fallbackName)[0] ?? null;

export const pickAvatarPhoto = async (): Promise<LocalPhoto | null> =>
  toPhoto(
    await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.8,
      maxWidth: 600,
      maxHeight: 600,
    }),
    'avatar.jpg',
  );

/**
 * The seller cuts the photo down to the part that matters. All the phone does is crop and
 * shrink; the server reads the text, so an older phone isn't slowed down. Null if the seller
 * backs out. If this phone can't open the crop tool, the photo goes as it is.
 */
async function cropped(
  photo: LocalPhoto,
  labels: { title: string; done: string; cancel: string },
  size: { width?: number; height?: number } = {},
): Promise<LocalPhoto | null> {
  const longest = longestSide();
  try {
    const cut = await openCropper({
      path: photo.uri,
      mediaType: 'photo',
      freeStyleCropEnabled: true,
      enableRotationGesture: true,
      // All of it: the server looks closer at a paper that was sent without cropping.
      compressImageMaxWidth: longest,
      compressImageMaxHeight: longest,
      compressImageQuality: 0.85,
      // An iPhone squeezes the cut photo into this size, 200 x 200 unless told, and starts with its shape.
      ...(Platform.OS === 'ios' && {
        width: size.width ?? longest,
        height: size.height ?? longest,
      }),
      cropperToolbarTitle: labels.title,
      cropperChooseText: labels.done,
      cropperCancelText: labels.cancel,
      cropperActiveWidgetColor: colors.primaryText,
    });
    const uri = cut.path.startsWith('/') ? `file://${cut.path}` : cut.path;
    return { uri, mimeType: cut.mime, fileName: photo.fileName };
  } catch (error) {
    const code = (error as { code?: string }).code;
    return code === 'E_PICKER_CANCELLED' ? null : photo;
  }
}

/**
 * The longest side the crop tool can use, in pixels: what is shrunk before the crop is lost to the
 * reading. Android's tool halves a photo until it fits the screen's diagonal (uCrop's maxBitmapSize), so
 * 2000 became 1000 on a 720p phone. 4096 is a whole 12-megapixel photo.
 */
function longestSide() {
  if (Platform.OS !== 'android') return 4096;
  const { width, height, scale } = Dimensions.get('window');
  return Math.min(4096, Math.floor(Math.hypot(width, height) * scale));
}

// A shop's test report or a screenshot of the settings: sharp enough to read (OCR).
export const pickCertificatePhoto = async (labels: {
  title: string;
  done: string;
  cancel: string;
}): Promise<LocalPhoto | null> => {
  const longest = longestSide();
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    quality: 0.9,
    maxWidth: longest,
    maxHeight: longest,
  });
  const photo = toPhoto(result, 'test-certificate.jpg');
  return photo && cropped(photo, labels, result.assets?.[0]);
};

/** Up to `limit` photos in one go; none if the seller backs out. */
export const pickListingPhotos = async (
  limit: number,
): Promise<LocalPhoto[]> => {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: limit,
    quality: 0.8,
    maxWidth: 1200,
    maxHeight: 1200,
  });
  // Some older Android pickers don't know the limit.
  return toPhotos(result, 'listing.jpg').slice(0, limit);
};
