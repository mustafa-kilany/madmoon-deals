// The courier notice in the frame (PLAN.md W-D6, W7.4): a courier account sees "Drivers use the
// Madmoon Deals app" instead of the page, on every page except terms, privacy and support
// (courierMayOpen). Wraps the page inside <main> in routes/lang.tsx. A guest and a customer see the
// page as it is.
//
// Logging out (from the notice or the side menu) signs out here first, then goes Home
// (hooks/useLogOut.ts). In between, the notice stays: otherwise the page under it would show for a
// moment, and a signed-in page (routes/account-only.tsx), mounted only then, would send the new guest to
// sign-in instead of Home. Once Home has come, the log-out's `leaving` ends here, as a signed-in page's
// going would have ended it. Logging out on Home itself there is no move to wait for: Home, as a guest,
// at once.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { frameFor } from '~/lib/frame';
import { useSessionStore } from '~/stores/session';
import { courierMayOpen, useIsCourier } from './courier';
import { CourierNotice } from './CourierNotice';

export function CourierGate({ children }: { children: ReactNode }) {
  const courier = useIsCourier();
  const leaving = useSessionStore(s => s.leaving);
  const { pathname } = useLocation();
  const onHome = frameFor(pathname).homeHeader;
  // The page a courier was last on: the notice stays there while they log out.
  const [heldOn, setHeldOn] = useState<string | null>(null);
  if (courier && heldOn !== pathname) setHeldOn(pathname);
  else if (!courier && !leaving && heldOn !== null) setHeldOn(null);

  // Home has come (another page than the one held, or Home was the page): the log-out is over.
  const arrived = !courier && leaving && heldOn !== null && (pathname !== heldOn || onHome);
  useEffect(() => {
    if (arrived) useSessionStore.getState().doneLeaving();
  }, [arrived]);

  const loggingOut = !courier && leaving && heldOn === pathname && !onHome;
  if ((!courier && !loggingOut) || courierMayOpen(pathname)) return <>{children}</>;
  return <CourierNotice />;
}
