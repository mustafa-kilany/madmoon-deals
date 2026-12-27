// The proof of a device (a settings screenshot or a shop's test report) for phones and electronics (PLAN.md W6.2), as the app's AddListingScreen and
// TestCertificateField do it: the seller photographs the stamped report after choosing the brand (and
// model); the server reads it (POST /test-certificates) and says whether it passes for that device. The
// result counts only for the device it was checked against: change the type, brand or model and it has
// to be checked again. Publish waits for a pass. On a computer the page has read the photo itself
// (readHere.ts) and sends what it read: a pass then counts at once, and the server reads the photo afterwards.
import { useCallback, useEffect, useRef, useState } from 'react';
import { toCertificateCheck, type CertificateCheckDto } from '@app/services/catalog/dto';
import type { CertificateCheck, CategoryId } from '@app/lib/types';
import type { ProofKind } from '@app/lib/deviceProof';
import type { ReadText } from '@app/lib/shopReport';
import { ApiError, api } from '~/api/client';

/** What the check is made against (docs/API.md → POST /test-certificates). */
export type CertificateDevice = { category: CategoryId; type: string; brand?: string; model?: string };

/** The app's deviceKey: a result counts only for the device it was checked against. */
export const deviceKey = (device: CertificateDevice) =>
  JSON.stringify([device.category, device.type, device.brand ?? '', device.model ?? '']);

/** POST /test-certificates: the photo and the device; a failed check is a normal answer (status "failed"). */
export async function checkTestCertificate(
  file: File,
  device: CertificateDevice & { brand: string },
  kind: ProofKind,
  reading: ReadText[] = [],
  signal?: AbortSignal,
): Promise<CertificateCheck> {
  const form = new FormData();
  form.append('kind', kind);
  form.append('category', device.category);
  form.append('type', device.type);
  form.append('brand', device.brand);
  // No field when there is no model (docs/API.md).
  if (device.model) form.append('model', device.model);
  if (reading.length) form.append('reading', JSON.stringify(reading));
  form.append('photo', file);
  return toCertificateCheck(await api.upload<CertificateCheckDto>('/test-certificates', form, undefined, signal));
}

/** One report photo and what came of it. */
export type Certificate = {
  file: File;
  kind: ProofKind;
  /** What this computer read off it; none on phones. */
  reading?: ReadText[];
  /** A blob: address of the photo, shown beside the result. */
  preview: string;
  /** deviceKey at the time of the check. */
  device: string;
  checking: boolean;
  check?: CertificateCheck;
  /** The request itself failed (network, too many checks today…). */
  error?: ApiError;
};

export type CertificateStatus = 'none' | 'checking' | 'error' | 'stale' | 'passed' | 'failed';

/** The app's order: checking, then a failed request, then no result, then changed device, then the result. */
export function certificateStatus(certificate: Certificate | undefined, device: string): CertificateStatus {
  if (!certificate) return 'none';
  if (certificate.checking) return 'checking';
  if (certificate.error) return 'error';
  if (!certificate.check) return 'none';
  if (certificate.device !== device) return 'stale';
  return certificate.check.status;
}

/** The report's photo and its check, for the device the form shows now. */
export function useTestCertificate() {
  const [certificate, setCertificate] = useState<Certificate>();
  // Only the newest check may change the result: an older answer arriving late is dropped.
  const running = useRef<AbortController | null>(null);
  const previews = useRef(new Set<string>());

  const run = useCallback((file: File, kind: ProofKind, preview: string, device: CertificateDevice & { brand: string }, reading?: ReadText[]) => {
    running.current?.abort();
    const stop = new AbortController();
    running.current = stop;
    setCertificate({ file, kind, reading, preview, device: deviceKey(device), checking: true });
    checkTestCertificate(file, device, kind, reading, stop.signal).then(
      check => {
        if (running.current !== stop) return;
        running.current = null;
        setCertificate(current => current && { ...current, checking: false, check });
      },
      (error: unknown) => {
        if (running.current !== stop) return;
        running.current = null;
        setCertificate(current => current && { ...current, checking: false, error: error instanceof ApiError ? error : new ApiError('UNKNOWN') });
      },
    );
  }, []);

  /** A new photo: shown at once and checked against this device. */
  const pick = useCallback(
    (file: File, kind: ProofKind, device: CertificateDevice & { brand: string }, reading?: ReadText[]) => {
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      run(file, kind, preview, device, reading);
    },
    [run],
  );

  /** The same photo again, against the device chosen now. */
  const recheck = useCallback(
    (device: CertificateDevice & { brand: string }) => {
      if (certificate) run(certificate.file, certificate.kind, certificate.preview, device, certificate.reading);
    },
    [certificate, run],
  );

  /** The other kind of proof was chosen: this photo doesn't count for it. */
  const clear = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setCertificate(undefined);
  }, []);

  // Leaving the page: stop the check and free the previews.
  useEffect(() => {
    const shown = previews.current;
    return () => {
      running.current?.abort();
      running.current = null;
      shown.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  return { certificate, pick, recheck, clear };
}
