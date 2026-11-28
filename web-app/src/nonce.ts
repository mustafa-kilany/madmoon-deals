import { createContext, useContext } from 'react';

// The page's nonce (security.ts), from the server entry to the <Scripts> in root.tsx. In the
// browser it's empty: the inline scripts have already run by then.
export const NonceContext = createContext<string | undefined>(undefined);
export const useNonce = () => useContext(NonceContext);
