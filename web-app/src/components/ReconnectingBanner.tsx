// The app's frontend/src/components/ReconnectingBanner.tsx: a live page's connection has been down for a
// while (useLiveAuction / useLiveAccountStatus `reconnecting`). Put it above the scrolling part, so it
// stays in sight; announced politely.
import { Icon } from './icons/Icon';

export function ReconnectingBanner({ message }: { message: string }) {
  return (
    <div role="status" className="flex items-center gap-2 bg-brand-warning-soft px-5 py-3 text-brand-warning-text">
      <Icon name="AlertCircle" size={16} />
      <p className="flex-1 font-sans-bold text-xs">{message}</p>
    </div>
  );
}
