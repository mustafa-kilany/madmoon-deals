// The app's frontend/src/components/ui/Ltr.tsx: numbers, prices, PINs and card numbers read left to
// right, even in Arabic. On the web a <span dir="ltr"> does what the app's LRI … PDI marks do.
// `ltr()` is for text that can't hold a tag (a page title, an attribute).
import type { HTMLAttributes } from 'react';

const LRI = '⁦';
const PDI = '⁩';
export const ltr = (value: string | number): string => `${LRI}${value}${PDI}`;

export function Ltr(props: HTMLAttributes<HTMLSpanElement>) {
  return <span dir="ltr" {...props} />;
}
