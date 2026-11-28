import { defineConfig } from 'vitest/config';

// Unit tests (npm test). Separate from vite.config.ts so the React Router plugin doesn't start.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  tsconfig: './tsconfig.json', // as in vite.config.ts: never the app's tsconfig
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'node' },
});
