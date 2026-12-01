// Component tests (PATTERNS.md §12): render a piece the way a page has it, inside its language's words,
// its direction and a router. Files using this start with `// @vitest-environment jsdom`.
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes } from 'react-router';
import { makeQueryClient } from '~/api/queryClient';
import { dirOf, i18nFor, type Lang } from '~/i18n';

export function renderIn(
  lang: Lang,
  ui: ReactNode,
  { path = `/${lang}`, client = makeQueryClient() }: { path?: string; client?: QueryClient } = {},
): RenderResult {
  return render(
    <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18nFor(lang)}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/:lang/*"
            element={
              <div dir={dirOf(lang)} lang={lang}>
                {ui}
              </div>
            }
          />
        </Routes>
      </MemoryRouter>
    </I18nextProvider>
    </QueryClientProvider>,
  );
}

/** The words, as the page shows them. */
export const wordsIn = (lang: Lang) => i18nFor(lang).t;
