import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CertificateCheck } from '@app/lib/types';
import type * as client from '~/api/client';
import { api } from '~/api/client';
import { certificateStatus, checkTestCertificate, deviceKey, type Certificate } from './certificate';
import { readProofHere } from './readHere';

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

  it('sends what this computer read, and nothing when it read nothing (phones)', async () => {
    vi.mocked(api.upload).mockResolvedValue({ ...passed, pending: true });
    const page = { text: 'Model Name iPhone 15', confidence: 0.9 };
    expect((await checkTestCertificate(file, IPHONE, 'device_screenshot', [page])).pending).toBe(true);
    await checkTestCertificate(file, IPHONE, 'device_screenshot');
    const [read, none] = vi.mocked(api.upload).mock.calls.map(call => call[1].get('reading'));
    expect(JSON.parse(read as string)).toEqual([page]);
    expect(none).toBeNull();
  });
});

describe('reading on the seller’s computer', () => {
  const chosen = { brand: 'Apple', model: 'iPhone 15', knownModels: ['iPhone 15'] };
  const page = (date: string) => ({ text: `Al Noor Mobile Center\nTel 0795551234\nApple iPhone 15\n256GB\n${date}`, confidence: 0.9 });
  const today = new Date().toLocaleDateString('en-GB', { timeZone: 'UTC' });

  it('looks at a shop’s report again without its ink only when the first look doesn’t pass', async () => {
    const again = vi.fn(() => Promise.resolve(page(today)));
    expect(await readProofHere(page(today), file, 'shop_certificate', chosen, again)).toEqual([page(today)]);
    expect(again).not.toHaveBeenCalled();
    expect(await readProofHere(page('stamp here'), file, 'shop_certificate', chosen, again)).toEqual([page('stamp here'), page(today)]);
    expect(again).toHaveBeenCalledWith(file, true);
  });

  it('a screenshot has no stamp: one look', async () => {
    const again = vi.fn();
    await readProofHere({ text: 'nothing', confidence: 0.9 }, file, 'device_screenshot', chosen, again);
    expect(again).not.toHaveBeenCalled();
  });
});
