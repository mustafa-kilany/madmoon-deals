import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['build/', 'build-e2e/', 'e2e/results/', '.react-router/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      // Pages use start/end spacing so they turn round for Arabic (PLAN.md W0.3): no left/right classes.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/(^|\\s)(ml|mr|pl|pr|left|right|text-left|text-right|rounded-l|rounded-r|border-l|border-r)-/]',
          message: 'Use start/end (ms-, me-, ps-, pe-, start-, end-, text-start, rounded-s, border-s…) so the page works right to left.',
        },
      ],
    },
  },
  // Browser tests: Playwright's fixtures call `use(...)` and take `{}` when they need nothing, which
  // the React rules would read as hooks; the runner is a plain Node script.
  {
    files: ['e2e/**'],
    rules: { 'react-hooks/rules-of-hooks': 'off', 'no-empty-pattern': 'off' },
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' }, rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
