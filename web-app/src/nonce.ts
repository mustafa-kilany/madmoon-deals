import { createContext, useContext } from 'react';

// The page's nonce (security.ts), from the server entry to <Links>, <Scripts> and
// <ScrollRestoration> in root.tsx. In the browser, the same nonce is read back from the page's own
// scripts: the tags must come out the same on both sides, or React reports a hydration mismatch
// (the development server's critical CSS <style> carries it, W2.3).
export const NonceContext = createContext<string | undefined>(undefined);

let fromPage: string | undefined;
function pageNonce(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  // `.nonce`, not the attribute: browsers hide the attribute's value from scripts.
  fromPage ??= document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce || undefined;
  return fromPage;
}

export const useNonce = () => useContext(NonceContext) ?? pageNonce();
