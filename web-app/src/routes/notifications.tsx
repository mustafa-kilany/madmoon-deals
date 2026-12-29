import { NotificationsPage } from '~/features/notifications/NotificationsPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/notifications';

// Notifications (PLAN.md W7.1): /ar|en/notifications. Signed in only, so no loader (routes/account-only.tsx
// sends a guest to sign-in) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('notifications.title')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Notifications() {
  return <NotificationsPage />;
}
