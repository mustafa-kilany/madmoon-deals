// The app's frontend/src/features/notifications/NotificationBell.tsx: the bell opens the inbox, with a
// dot while something is unread. Signed-in customers only (a guest never asks for the inbox).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { iconSize } from '@app/theme/spacing';
import { useUnreadNotifications } from '~/features/notifications/hooks';
import { useIsCustomer } from '~/features/offers/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Icon } from '../icons/Icon';

export function NotificationBell() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const signedIn = useIsCustomer();
  const unread = useUnreadNotifications();
  if (!signedIn) return null;
  return (
    <Link
      to={urls.notifications(lang)}
      data-testid="notification-bell"
      aria-label={unread ? t('notifications.openUnread', { count: unread }) : t('notifications.open')}
      className="relative flex size-11 items-center justify-center rounded-xl text-brand-espresso hover:bg-brand-lightgray active:bg-brand-lightgray"
    >
      <Icon name="Bell" size={iconSize.nav} />
      {unread > 0 && <span data-testid="notification-dot" className="absolute end-2 top-2 size-2.5 rounded-full bg-brand-primary" />}
    </Link>
  );
}
