import { type RouteConfig, index, route } from '@react-router/dev/routes';

// Every page lives under its language: /ar/... and /en/... (PLAN.md W-D5). Page addresses: PLAN.md §4.
export default [
  index('routes/start.tsx'),
  route(':lang', 'routes/lang.tsx', [index('routes/home.tsx')]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
