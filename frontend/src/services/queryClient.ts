// The app's TanStack Query client. The query keys live in queryKeys.ts (no React Native there, so
// the customer website shares them) and are exported from here too.

import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

export { queryKeys } from './queryKeys';

// React Native has no window focus: tell Query when the app is in front, so
// live polling (auction, chats 5 s, orders 15 s) stops in the background
// and stale screens refresh as soon as the app comes back.
focusManager.setEventListener(onFocus => {
  const sub = AppState.addEventListener('change', state =>
    onFocus(state === 'active'),
  );
  return () => sub.remove();
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1 },
  },
});
