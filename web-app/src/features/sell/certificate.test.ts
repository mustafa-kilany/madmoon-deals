import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CertificateCheck } from '@app/lib/types';
import type * as client from '~/api/client';
import { api } from '~/api/client';
import { certificateStatus, checkTestCertificate, deviceKey, type Certificate } from './certificate';

vi.mock('~/api/client', async original => {
  const real = await original<typeof client>();
  return { ...real, api: { ...real.api, upload: vi.fn() } };
});

const IPHONE = { category: 'mobiles', type: 'phones', brand: 'Apple', model: 'iPhone 15' } as const;
const passed: CertificateCheck = { id: 'c1', status: 'passed', problems: [], specs: ['128GB'] };
const file = new File(['x'], 'report.png', { type: 'image/png' });
const at = (change: Partial<Certificate>): Certificate => ({ file, kind: 'shop_certificate', preview: 'blob:x', device: deviceKey(IPHONE), checking: false, ...change });

describe('the shop’s test report', () => {
  beforeEach(() => vi.mocked(api.upload).mockReset());

  it('counts only for the device it was checked against', () => {
    expect(deviceKey(IPHONE)).not.toBe(deviceKey({ ...IPHONE, model: 'iPhone 15 Pro' }));
    expect(deviceKey(IPHONE)).not.toBe(deviceKey({ ...IPHONE, type: 'tablets' }));
    expect(deviceKey({ ...IPHONE, model: undefined })).toBe(deviceKey({ ...IPHONE, model: '' }));
  });

  it('shows the app’s states in the app’s order', () => {
    const now = deviceKey(IPHONE);
    expect(certificateStatus(undefined, now)).toBe('none');
    expect(certificateStatus(at({ checking: true, check: passed }), now)).toBe('checking');
    expect(certificateStatus(at({ error: new Error('x') as never }), now)).toBe('error');
    expect(certificateStatus(at({}), now)).toBe('none');
    expect(certificateStatus(at({ check: passed }), now)).toBe('passed');
    expect(certificateStatus(at({ check: { ...passed, status: 'failed', problems: ['device_mismatch'] } }), now)).toBe('failed');
    // Brand, model or type changed since: check again (a pass no longer counts).
    expect(certificateStatus(at({ check: passed }), deviceKey({ ...IPHONE, model: 'iPhone 14' }))).toBe('stale');
  });

  it('sends the photo and the device as docs/API.md asks, and reads the answer with the app’s converter', async () => {
    vi.mocked(api.upload).mockResolvedValueOnce({ ...passed, testedAt: '2026-12-01T00:00:00.000Z' });
    const check = await checkTestCertificate(file, IPHONE, 'device_screenshot');
    const [path, form] = vi.mocked(api.upload).mock.calls[0]!;
    expect(path).toBe('/test-certificates');
    expect(Object.fromEntries([...form.entries()].filter(([key]) => key !== 'photo'))).toEqual({ ...IPHONE, kind: 'device_screenshot' });
    expect(form.get('photo')).toBeInstanceOf(File);
    expect(check).toMatchObject({ id: 'c1', status: 'passed', testedAt: Date.parse('2026-12-01T00:00:00.000Z') });
  });

  it('sends no model field when there is no model', async () => {
    vi.mocked(api.upload).mockResolvedValueOnce(passed);
    await checkTestCertificate(file, { ...IPHONE, model: undefined }, 'shop_certificate');
    expect(vi.mocked(api.upload).mock.calls[0]![1].has('model')).toBe(false);
  });
});
