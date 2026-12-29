// The app's frontend/src/components/TimeLeft.tsx and features/auctions/hooks/useTimeLeftLabel.ts:
// "44m 54s left", or "Auction ended". The only part of a card that redraws every second (useNow).
// The server's text stays until the page starts in the browser (it was a moment ago, so it may
// differ by a second), then it ticks.
import { useTranslation } from 'react-i18next';
import { timeLeft } from '@app/lib/browsing';
import { useNow } from '~/hooks/useNow';
import { Text } from './ui/Text';

type TimeLeftProps = {
  endsAt: number;
  className?: string;
  /** "44m 54s left" (default) or just "44m 54s". */
  suffix?: boolean;
};

export function TimeLeft({ endsAt, className = '', suffix = true }: TimeLeftProps) {
  const { t } = useTranslation();
  const now = useNow();
  const left = timeLeft(endsAt, now);
  const label =
    left.unit === 'ended'
      ? t('time.ended')
      : left.unit === 'days'
        ? t('time.days', { days: left.days, hours: left.hours })
        : left.unit === 'hours'
          ? t('time.hours', { hours: left.hours, minutes: left.minutes })
          : t('time.minutes', { minutes: left.minutes, seconds: left.seconds });
  return (
    <Text as="span" className={`truncate ${className}`} suppressHydrationWarning>
      {left.unit === 'ended' || !suffix ? label : t('time.left', { time: label })}
    </Text>
  );
}
