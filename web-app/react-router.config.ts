import type { Config } from '@react-router/dev/config';

// Pages are rendered on the server (PLAN.md W-D1): Google and WhatsApp link previews read the HTML.
// The code lives in src/, like frontend/ and admin/.
export default {
  appDirectory: 'src',
  ssr: true,
} satisfies Config;
