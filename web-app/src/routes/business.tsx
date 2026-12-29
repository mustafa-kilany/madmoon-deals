import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ApiError } from '~/api/client';
import { StatusView } from '~/components/StatusView';
import { BusinessBar } from '~/features/business/components/BusinessBar';
import { useBusinessMe } from '~/features/business/hooks';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

// The layout of the business side (PLAN.md W10), inside routes/computer-only.tsx and account-only.tsx: the
// business bar, and the company. Until this account has verified a company, every page but verify goes there.
export const meta = () => [{ name: 'robots', content: 'noindex' }];

export default function BusinessLayout() {
  const { t } = useTranslation();
  const lang = useLang();
  const { pathname } = useLocation();
  const me = useBusinessMe();
  const onVerify = pathname.replace(/\/$/, '') === urls.businessVerify(lang);

  if (me.isPending) return <StatusView status="loading" />;
  if (me.isError) {
    // A courier's account (W-D6): the business side isn't for it.
    const forbidden = me.error instanceof ApiError && me.error.code === 'FORBIDDEN';
    return forbidden ? <Navigate to={urls.home(lang)} replace /> : <StatusView status="error" onRetry={() => void me.refetch()} message={t('web.business.couldNotLoad')} />;
  }
  if (!me.data.company && !onVerify) return <Navigate to={urls.businessVerify(lang)} replace />;
  return (
    <div className="flex flex-1 flex-col">
      <BusinessBar company={me.data.company} />
      <div className="business-ui mx-auto flex w-full max-w-7xl flex-1 flex-col px-8 py-6">
        <Outlet />
      </div>
    </div>
  );
}
