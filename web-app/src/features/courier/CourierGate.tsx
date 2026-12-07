// The courier notice's place in the frame (W7.4 builds it): a courier account sees "Drivers use the
// Madmoon Deals app" instead of the page, except on terms, privacy and support. Wraps the page inside
// <main> in routes/lang.tsx. Until W7.4, it shows the page as it is.
import type { ReactNode } from 'react';

export function CourierGate({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
