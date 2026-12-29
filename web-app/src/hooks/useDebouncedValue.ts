// A copy of the app's frontend/src/hooks/useDebouncedValue.ts (the app's pause before a search is
// sent), copied instead of imported for the same reason as useReconnecting.ts: the app's file imports
// React, which from frontend/ is the app's own React. useDebouncedValue.test.ts fails if the two differ.

// The value, updated only after it stops changing for `delayMs`, so typing in
// a search box sends one request instead of one per keystroke.

import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
