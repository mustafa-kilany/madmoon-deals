import { useParams } from 'react-router';
import { ChatsPage } from '~/features/offers/ChatsPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/chats';

// Chats (PLAN.md W5.2): /ar|en/chats and /ar|en/chats/<id>, both on this module (routes.ts gives each its
// own id). Signed in only (routes/account-only.tsx), so no loader (W-D16) and not for Google.
export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: `${t('screens.chats')} | ${t('common.appName')}` }, { name: 'robots', content: 'noindex' }];
};

export default function Chats() {
  const { chatId } = useParams();
  return <ChatsPage chatId={chatId} />;
}
