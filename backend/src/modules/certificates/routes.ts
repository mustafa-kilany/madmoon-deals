import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { ApiError, refuseNulBytes } from '../../lib/errors';
import { currentUser, requireCustomer } from '../auth/requireUser';
import { checkImage } from '../uploads/images';
import { checkCertificate, toCertificateCheck, type SellerReading } from './service';
import { LIMITS } from '../../lib/rateLimit';
import { queueRiskCheck } from '../risk/triggers';

export const certificateRoutes = Router();

const photo = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } }).single('photo');
const optionalText = z.string().trim().max(60).optional().transform(value => value || undefined);

/** Longer than any settings page or shop paper we have seen; a made-up text as long as it likes would keep the rules (and everybody) busy. */
const MAX_TEXT = 3000;
const pages = z
  .array(z.object({ text: z.string().max(MAX_TEXT), confidence: z.number().min(0).max(1) }))
  .max(2);
/** `reading`: what the seller's computer read, as JSON. Anything odd counts as not sent: the server reads the photo. */
function sellerReading(sent: unknown): SellerReading {
  if (typeof sent !== 'string') return [];
  try {
    // Single spaces and line ends, as a reader writes them: long runs would keep the rules searching.
    return pages.parse(JSON.parse(sent)).map(({ text, confidence }) => ({
      text: text.replaceAll('\u0000', '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim(),
      confidence,
    }));
  } catch {
    return [];
  }
}

const device = z.object({
  // Older apps don't send it: they only know the shop's report.
  kind: z.enum(['shop_certificate', 'device_screenshot']).default('shop_certificate'),
  category: z.string(),
  type: z.string(),
  brand: z.string().trim().min(1).max(60),
  model: optionalText,
});

/** A shop's test report, or a screenshot of the device's settings: read, checked, saved. A failed check is still 201 (status "failed"). */
certificateRoutes.post('/test-certificates', ...requireCustomer, ...LIMITS.certificate, photo, refuseNulBytes, async (req, res) => {
  if (!req.file) throw new ApiError(422, 'VALIDATION', 'Missing file field "photo"');
  await checkImage(req.file.buffer, 'photo');
  const check = await checkCertificate(currentUser(res.locals).id, req.file.buffer, device.parse(req.body), sellerReading(req.body?.reading));
  queueRiskCheck(check.userId); // another account's device, or refused again and again
  res.status(201).json(toCertificateCheck(check));
});
