// Picking a proof photo: the seller crops it, backing out sends nothing, and a phone that
// can't open the crop tool sends the whole photo.

import { Dimensions, Platform } from 'react-native';
import { openCropper } from 'react-native-image-crop-picker';
import { launchImageLibrary } from 'react-native-image-picker';
import { pickCertificatePhoto, pickListingPhotos } from '@/features/auth/photoCapture';

jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-image-crop-picker', () => ({ openCropper: jest.fn() }));

const labels = { title: 'Crop', done: 'Use this', cancel: 'Cancel' };
const crop = jest.mocked(openCropper);

beforeEach(() => {
  crop.mockReset();
  jest.mocked(launchImageLibrary).mockResolvedValue({
    assets: [{ uri: 'file:///whole.png', type: 'image/png', fileName: 'whole.png' }],
  });
});

test('sends the cropped photo', async () => {
  crop.mockResolvedValue({ path: '/cache/cut.jpg', mime: 'image/jpeg' } as never);
  expect(await pickCertificatePhoto(labels)).toEqual({
    uri: 'file:///cache/cut.jpg',
    mimeType: 'image/jpeg',
    fileName: 'whole.png',
  });
  expect(crop.mock.calls[0][0]).toMatchObject({
    path: 'file:///whole.png',
    freeStyleCropEnabled: true,
  });
});

// The owner, 2026-12-29: one photo at a time was slow work for a listing with five.
test('the sale’s photos are picked together, never more than there is room for', async () => {
  const assets = ['a', 'b', 'c', 'd'].map(n => ({ uri: `file:///${n}.jpg`, type: 'image/jpeg', fileName: `${n}.jpg` }));
  jest.mocked(launchImageLibrary).mockResolvedValue({ assets });
  expect((await pickListingPhotos(4)).map(p => p.uri)).toEqual(assets.map(a => a.uri));
  expect(jest.mocked(launchImageLibrary).mock.lastCall?.[0]).toMatchObject({ mediaType: 'photo', selectionLimit: 4 });
  // An older Android's picker lets people choose more than asked.
  expect(await pickListingPhotos(2)).toHaveLength(2);
  jest.mocked(launchImageLibrary).mockResolvedValue({ didCancel: true });
  expect(await pickListingPhotos(5)).toEqual([]);
});

// Shrinking first and cropping after left a paper across half the photo too blurred to read.
test.each([
  ['ios', 390, 844, 3, 4096],
  // Android's crop tool halves whatever is longer than the screen's diagonal: never more than that.
  ['android', 360, 800, 2, 1754],
  ['android', 412, 915, 2.625, 2634],
  ['android', 1000, 2000, 3, 4096],
] as const)('the crop tool gets as much of the photo as it can use: %s, %i x %i', async (os, width, height, scale, longest) => {
  jest.replaceProperty(Platform, 'OS', os);
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale, fontScale: 1 });
  crop.mockResolvedValue({ path: '/cache/cut.jpg', mime: 'image/jpeg' } as never);
  await pickCertificatePhoto(labels);
  expect(jest.mocked(launchImageLibrary).mock.lastCall?.[0]).toMatchObject({ maxWidth: longest, maxHeight: longest });
  // Nor made smaller after it: a paper sent without cropping is looked at closer by the server.
  expect(crop.mock.lastCall?.[0]).toMatchObject({ compressImageMaxWidth: longest, compressImageMaxHeight: longest });
  jest.restoreAllMocks();
});

// Found on the first iPhone test: every shop paper reached the server as a 200 x 200 square, too small to read.
test('an iPhone keeps the size and shape of the photo; Android has no such setting', async () => {
  jest.mocked(launchImageLibrary).mockResolvedValue({
    assets: [{ uri: 'file:///whole.jpg', type: 'image/jpeg', width: 3024, height: 4032 }],
  });
  crop.mockResolvedValue({ path: '/cache/cut.jpg', mime: 'image/jpeg' } as never);
  jest.replaceProperty(Platform, 'OS', 'ios');
  await pickCertificatePhoto(labels);
  expect(crop.mock.lastCall?.[0]).toMatchObject({ width: 3024, height: 4032 });
  // Android would lock the crop to that shape's size.
  jest.replaceProperty(Platform, 'OS', 'android');
  await pickCertificatePhoto(labels);
  expect(crop.mock.lastCall?.[0]).not.toHaveProperty('width');
  jest.restoreAllMocks();
});

test('backing out of the crop sends nothing', async () => {
  crop.mockRejectedValue({ code: 'E_PICKER_CANCELLED' });
  expect(await pickCertificatePhoto(labels)).toBeNull();
});

test('without the crop tool (Android 10 and older), the whole photo goes', async () => {
  crop.mockRejectedValue({ code: 'E_NO_LIBRARY_PERMISSION' });
  expect(await pickCertificatePhoto(labels)).toMatchObject({ uri: 'file:///whole.png' });
});

test('no photo picked: the crop tool never opens', async () => {
  jest.mocked(launchImageLibrary).mockResolvedValue({ didCancel: true });
  expect(await pickCertificatePhoto(labels)).toBeNull();
  expect(crop).not.toHaveBeenCalled();
});
