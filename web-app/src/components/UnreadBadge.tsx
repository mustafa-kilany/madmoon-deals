// The app's frontend/src/components/UnreadBadge.tsx: how many messages are waiting; "99+" above 99, and
// nothing at all at zero. Screen readers hear the sentence ("3 unread messages"), not the number alone.
import { useTranslation } from 'react-i18next';

export function UnreadBadge({ count }: { count: number }) {
  const { t } = useTranslation();
  if (count <= 0) return null;
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary-text px-1 font-sans-bold text-[10px] text-brand-on-primary">
      <span aria-hidden>{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{t('chats.unread', { count })}</span>
    </span>
  );
}
