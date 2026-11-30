// The phone app's debug flag, which its shared settings use (frontend/src/config.ts, services/payments).
// Defined by vite.config.ts (true on the development server, false in a production build) and
// vitest.config.ts (true). React Native declares it for the app; the website does it here.
declare const __DEV__: boolean;
