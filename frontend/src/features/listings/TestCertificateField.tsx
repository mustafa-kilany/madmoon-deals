// Sell form section for phones and laptops: a screenshot of the device's own
// settings, or the photo of a shop's test report (stamped). Either names the device
// and its specs. The server reads it (OCR) and says whether it passes; the listing
// can't be published until it does, for the brand and model now chosen.

import { ActivityIndicator, Image, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/icons';
import { Badge, Text } from '@/components/ui';
import { useLang } from '@/i18n';
import { formatDate } from '@/lib/dates';
import type { ProofKind } from '@/lib/deviceProof';
import type { CertificateCheck, LocalPhoto } from '@/lib/types';
import { errorMessageKey } from '@/services/api/errors';
import { colors } from '@/theme/colors';

const KINDS: ProofKind[] = ['device_screenshot', 'shop_certificate'];

/** Where a device shows its own details. */
const guideFor = (type: string) =>
  type === 'phones' || type === 'tablets'
    ? 'phone'
    : type === 'laptops' || type === 'computers'
    ? 'computer'
    : 'other';

type TestCertificateFieldProps = {
  kind: ProofKind;
  onKind: (kind: ProofKind) => void;
  /** Item type id: the guide says where that device shows its details. */
  type: string;
  /** A screenshot isn't enough: an auction, or 300 JOD and more. */
  needsShop: boolean;
  /** A brand is chosen: the report is matched against it. */
  ready: boolean;
  photo?: LocalPhoto;
  check?: CertificateCheck;
  checking: boolean;
  /** The check request itself failed (network…). */
  error: unknown;
  /** Brand, model or type changed since the check. */
  stale: boolean;
  onPick: () => void;
  onRecheck: () => void;
};

export function TestCertificateField({
  kind,
  onKind,
  type,
  needsShop,
  ready,
  photo,
  check,
  checking,
  error,
  stale,
  onPick,
  onRecheck,
}: TestCertificateFieldProps) {
  const { t } = useTranslation();
  const lang = useLang();
  const screenshot = kind === 'device_screenshot';
  const unread = !!check?.pending && !check.device;
  /** The same message, worded for this kind of proof. */
  const say = (key: 'add' | 'checking' | 'passed' | 'failed' | 'stale') =>
    t(screenshot ? `certificate.screenshot.${key}` : `certificate.${key}`);

  const status = checking
    ? 'checking'
    : error
    ? 'error'
    : !check
    ? 'none'
    : stale
    ? 'stale'
    : check.status;
  const box = {
    passed: 'border-brand-success bg-brand-success-soft',
    failed: 'border-brand-danger bg-brand-danger-soft',
    error: 'border-brand-danger bg-brand-danger-soft',
    stale: 'border-brand-warning-text bg-brand-warning-soft',
    checking: 'border-brand-border bg-brand-surface',
    none: 'border-brand-border bg-brand-surface',
  }[status];

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <Text className="font-sans-bold text-sm">
          {t('certificate.proofTitle')}
        </Text>
        <Badge label={t('certificate.required')} tone="warning" className="self-center" />
      </View>
      <Text className="font-sans-medium text-xs leading-relaxed text-brand-warmgray">
        {t('certificate.proofExplain')}
      </Text>

      <View className="flex-row gap-3" accessibilityRole="radiogroup">
        {KINDS.map(k => (
          <Pressable
            key={k}
            onPress={() => onKind(k)}
            accessibilityRole="radio"
            accessibilityState={{ checked: k === kind }}
            testID={`proof-${k}`}
            className={`flex-1 gap-1 rounded-xl border p-3 ${
              k === kind
                ? 'border-brand-primary bg-brand-success-soft'
                : 'border-brand-border bg-brand-surface'
            }`}
          >
            <Text className="font-sans-bold text-xs">
              {t(`certificate.kind.${k}`)}
            </Text>
            <Text className="font-sans-medium text-[11px] leading-snug text-brand-warmgray">
              {t(`certificate.kindHint.${k}`)}
            </Text>
          </Pressable>
        ))}
      </View>

      {needsShop ? (
        <Text
          className="font-sans-bold text-xs text-brand-danger-text"
          accessibilityLiveRegion="polite"
        >
          {t('certificate.needsShop')}
        </Text>
      ) : (
        <Text className="font-sans-medium text-xs leading-relaxed text-brand-warmgray">
          {screenshot
            ? t(`certificate.guide.${guideFor(type)}`)
            : t('certificate.explain')}
        </Text>
      )}

      {!photo ? (
        <>
          <Pressable
            onPress={onPick}
            disabled={!ready}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready }}
            className={`min-h-20 flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-border bg-brand-surface p-4 ${
              ready ? '' : 'opacity-50'
            }`}
          >
            <Icon name="ClipboardCheck" size={22} color={colors.primaryText} />
            <Text className="font-sans-bold text-sm text-brand-primary-text">
              {say('add')}
            </Text>
          </Pressable>
          {!ready && (
            <Text className="font-sans-medium text-xs text-brand-warmgray">
              {t('certificate.brandFirst')}
            </Text>
          )}
        </>
      ) : (
        <View className={`flex-row gap-3 rounded-xl border-2 p-3 ${box}`}>
          <Image
            source={{ uri: photo.uri }}
            className="h-24 w-[72px] rounded-lg bg-brand-lightgray"
            accessibilityLabel={t(`certificate.kind.${kind}`)}
          />
          <View className="flex-1 gap-1" accessibilityLiveRegion="polite">
            {status === 'checking' && (
              <View className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color={colors.primary} />
                <Text className="flex-1 font-sans-bold text-sm">
                  {say('checking')}
                </Text>
              </View>
            )}
            {status === 'error' && (
              <Text className="font-sans-bold text-sm text-brand-danger-text">
                {t(errorMessageKey(error))}
              </Text>
            )}
            {status === 'stale' && (
              <Text className="font-sans-bold text-sm text-brand-warning-text">
                {say('stale')}
              </Text>
            )}
            {status === 'passed' && check && (
              <>
                <View className="flex-row items-center gap-1">
                  <Icon name="Check" size={16} color={colors.primaryText} />
                  <Text className="flex-1 font-sans-bold text-sm text-brand-primary-text">
                    {unread ? t('certificate.received') : say('passed')}
                  </Text>
                </View>
                <Text className="font-sans-medium text-xs">
                  {[
                    check.shopName,
                    check.testedAt && formatDate(check.testedAt, lang),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Text className="font-sans-medium text-xs text-brand-warmgray">
                  {unread
                    ? t('certificate.checkedLater')
                    : [check.device, ...check.specs]
                        .filter(Boolean)
                        .join(' · ')}
                </Text>
              </>
            )}
            {status === 'failed' && check && (
              <>
                <Text className="font-sans-bold text-sm text-brand-danger-text">
                  {say('failed')}
                </Text>
                {check.problems.map(problem => (
                  <Text key={problem} className="font-sans-medium text-xs">
                    {`• ${t(`certificate.problem.${problem}`)}`}
                  </Text>
                ))}
              </>
            )}
            {!checking && (
              <View className="mt-1 flex-row flex-wrap gap-x-4">
                {(status === 'stale' || status === 'error') && (
                  <Pressable
                    onPress={onRecheck}
                    accessibilityRole="button"
                    className="min-h-11 justify-center"
                  >
                    <Text className="font-sans-bold text-xs text-brand-primary-text">
                      {t('certificate.checkAgain')}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={onPick}
                  accessibilityRole="button"
                  className="min-h-11 justify-center"
                >
                  <Text className="font-sans-bold text-xs text-brand-primary-text">
                    {t('certificate.replace')}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}
