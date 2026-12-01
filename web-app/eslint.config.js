import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Selectors for no-restricted-syntax, in plain strings and in template strings (where class lists live).
const inStrings = (pattern, message) => [
  { selector: `Literal[value=${pattern}]`, message },
  { selector: `TemplateElement[value.raw=${pattern}]`, message },
];

// Pages use start/end spacing so they turn round for Arabic (PLAN.md W0.3): no left/right classes.
const startAndEnd = inStrings(
  '/(^|\\s)(ml|mr|pl|pr|left|right|text-left|text-right|rounded-l|rounded-r|border-l|border-r)-/',
  'Use start/end (ms-, me-, ps-, pe-, start-, end-, text-start, rounded-s, border-s…) so the page works right to left.',
);

// The app's colours only (DESIGN.md §1.1, W2.6): no colour codes in class names.
const tokensOnly = inStrings(
  '/-\\[(#|rgba?\\(|hsla?\\(|oklch\\(|color:)/i',
  "Use the app's colours (bg-brand-primary, text-brand-espresso, …), never a colour code: DESIGN.md §1.1.",
);

// Words people see come from the i18n files, in both languages (PATTERNS.md §8, W2.6): no text typed
// into a page or into the attributes people read.
const letters = '/[A-Za-z\\u0600-\\u06FF]/';
const wordsFromI18n = [
  { selector: `JSXText[value=${letters}]`, message: "Words on a page come from t('…') (both i18n files), never typed into it." },
  {
    selector: `JSXElement > JSXExpressionContainer > Literal[value=${letters}]`,
    message: "Words on a page come from t('…') (both i18n files), never typed into it.",
  },
  {
    selector: `JSXAttribute[name.name=/^(alt|title|placeholder|aria-label|label)$/] > Literal[value=${letters}]`,
    message: "Words people read (alt, title, placeholder, aria-label, label) come from t('…'), never typed in.",
  },
];

export default tseslint.config(
  { ignores: ['build/', 'build-e2e/', 'e2e/results/', '.react-router/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': ['error', ...startAndEnd, ...tokensOnly],
    },
  },
  // The website's pages and pieces (tests may type example words).
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/**/*.test.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...startAndEnd, ...tokensOnly, ...wordsFromI18n] },
  },
  // Browser tests: Playwright's fixtures call `use(...)` and take `{}` when they need nothing, which
  // the React rules would read as hooks; the runner is a plain Node script.
  {
    files: ['e2e/**'],
    rules: { 'react-hooks/rules-of-hooks': 'off', 'no-empty-pattern': 'off' },
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' }, rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
