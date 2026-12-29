// The countdown over an auction's photo, as the app's AuctionBiddingScreen: the clock icon and TimeLeft
// on an espresso band; brick red in the last minute (DESIGN.md §6.7). Only this band redraws each
// second (useNow), never the page around it. data-ends-at: the end it counts to (a late bid moves it, W5.3).
import { Icon } from '~/components/icons/Icon';
import { TimeLeft } from '~/components/TimeLeft';
import { useNow } from '~/hooks/useNow';

const LAST_MINUTE_MS = 60_000;

export function AuctionClock({ endsAt, className = '' }: { endsAt: number; className?: string }) {
  const left = endsAt - useNow();
  const urgent = left > 0 && left <= LAST_MINUTE_MS;
  return (
    <div
      data-testid="auction-clock"
      data-ends-at={endsAt}
      className={`flex items-center gap-2 rounded-xl px-4 py-3 text-brand-on-primary ${urgent ? 'bg-brand-secondary' : 'bg-brand-espresso/90'} ${className}`}
      suppressHydrationWarning
    >
      <Icon name="Clock" size={18} />
      <TimeLeft endsAt={endsAt} className="font-sans-bold text-sm text-brand-on-primary" />
    </div>
  );
}
