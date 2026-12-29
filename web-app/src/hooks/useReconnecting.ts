// A copy of the app's frontend/src/hooks/useReconnecting.ts, the one app file the website copies
// instead of importing: the app's file imports React, which from frontend/ resolves to the app's own
// React (a second copy in the page) or, where frontend/ isn't installed (CI), to nothing.
// useReconnecting.test.ts fails if the two ever differ.

// Whether a live connection has been down long enough to tell the person. Mobile networks blink:
// shorter gaps aren't worth a banner flickering on and off.

import { useEffect, useState } from 'react';

export const RECONNECTING_AFTER_MS = 3_000;

export function useReconnecting(connected: boolean, trying: boolean) {
  const [downForAWhile, setDownForAWhile] = useState(false);
  useEffect(() => {
    if (connected || !trying) return;
    const timer = setTimeout(
      () => setDownForAWhile(true),
      RECONNECTING_AFTER_MS,
    );
    return () => {
      clearTimeout(timer);
      setDownForAWhile(false);
    };
  }, [connected, trying]);
  return downForAWhile;
}
