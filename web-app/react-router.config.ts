import type { Config } from '@react-router/dev/config';

// Pages are rendered on the server (PLAN.md W-D1): Google and WhatsApp link previews read the HTML.
// The code lives in src/, like frontend/ and admin/.
export default {
  appDirectory: 'src',
  ssr: true,
  // The browser tests build their own copy (pointed at their own API) into build-e2e/ (e2e/run.cjs),
  // so they never replace the normal build/.
  buildDirectory: process.env.WEB_BUILD_DIR ?? 'build',
} satisfies Config;
