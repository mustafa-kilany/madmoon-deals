import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Port 5175: 5173 is the figma-prototype, 5174 the dashboard, 4000 the API.
export default defineConfig(({ mode }) => ({
  // The app's debug flag (frontend/src/config.ts, services/payments): true on the development server,
  // false in a production build, as in the app's debug and release builds (PLAN.md W2.1).
  define: { __DEV__: JSON.stringify(mode !== 'production') },
  plugins: [tailwindcss(), reactRouter()],
  // The browser tests' development server (e2e/run.cjs --dev) keeps its prepared libraries apart
  // from the owner's `npm run dev`, so the two never trip over each other.
  cacheDir: process.env.WEB_E2E ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  // The aliases in tsconfig.json (~/, @app/, @app-assets/) work here too.
  // The app's shared files (`@app/`) import React and TanStack Query too: always this website's copy,
  // never the one in frontend/node_modules (two Reacts in one page break hooks).
  resolve: {
    tsconfigPaths: true,
    dedupe: ['react', 'react-dom', '@tanstack/react-query', 'zustand'],
  },
  // Our tsconfig for every file, the app's shared ones too: otherwise Vite reads
  // frontend/tsconfig.json for them, which extends a React Native package the website doesn't install.
  tsconfig: './tsconfig.json',
  server: {
    port: 5175,
    strictPort: true,
    // The website uses the phone app's own theme, words, fonts and logo (PLAN.md W-D12).
    // …and the app's screenshots for the kit page (/dev/kit, W2.8), beside the repository on this PC.
    fs: { allow: ['.', '../frontend/src', '../frontend/assets', '../../figma-prototype/screenshots'] },
  },
}));
