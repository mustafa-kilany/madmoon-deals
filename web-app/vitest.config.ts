import { defineConfig } from 'vitest/config';

// Unit tests (npm test). Separate from vite.config.ts so the React Router plugin doesn't start.
export default defineConfig({
  // As vite.config.ts.
  resolve: {
    tsconfigPaths: true,
    dedupe: ['react', 'react-dom', '@tanstack/react-query', 'zustand'],
  },
  tsconfig: './tsconfig.json', // as in vite.config.ts: never the app's tsconfig
  define: { __DEV__: 'true' }, // the app's debug flag, as on the development server (vite.config.ts)
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'node' },
});
