// Picking a proof photo: the seller crops it, backing out sends nothing, and a phone that
// can't open the crop tool sends the whole photo.

import { openCropper } from 'react-native-image-crop-picker';
import { launchImageLibrary } from 'react-native-image-picker';
import { pickCertificatePhoto } from '@/features/auth/photoCapture';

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

test('sends the cropped photo, small enough for a slow phone and still readable', async () => {
  crop.mockResolvedValue({ path: '/cache/cut.jpg', mime: 'image/jpeg' } as never);
  expect(await pickCertificatePhoto(labels)).toEqual({
    uri: 'file:///cache/cut.jpg',
    mimeType: 'image/jpeg',
    fileName: 'whole.png',
  });
  expect(crop.mock.calls[0][0]).toMatchObject({
    path: 'file:///whole.png',
    freeStyleCropEnabled: true,
    compressImageMaxWidth: 1600,
  });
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
