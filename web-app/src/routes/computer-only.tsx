import { useTranslation } from 'react-i18next';
import { Navigate, Outlet } from 'react-router';
import { Spinner } from '~/components/ui/Spinner';
import { useIsComputer } from '~/hooks/useIsComputer';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

// The layout around the pages that exist on a computer only: Business RFPs (PLAN.md W10, the owner,
// 2026-12-18: "only on the computer's view, not for phones"). On a phone or a tablet (under 1024 px) they
// don't exist: their address goes straight Home, with no message, and no link to them shows there
// (the top bar is a computer's; the side menu's row is `lg:` only). A window made narrow leaves too.
export const meta = () => [{ name: 'robots', content: 'noindex' }];

export default function ComputerOnly() {
  const computer = useIsComputer();
  const lang = useLang();
  const { t } = useTranslation();
  if (computer === false) return <Navigate to={urls.home(lang)} replace />;
  // The server and the first render in the browser can't know the screen yet.
  if (computer === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
        <Spinner size="large" label={t('web.loading')} />
      </div>
    );
  }
  return <Outlet />;
}
