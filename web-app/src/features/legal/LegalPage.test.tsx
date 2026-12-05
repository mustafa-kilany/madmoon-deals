// @vitest-environment jsdom
// Terms and privacy (PLAN.md W3.7): the page shows the app's own text (@app/legal), every section of it
// in the app's order, each heading with its own text under it, and the version people accept
// (LEGAL_VERSION). A section that goes missing from the page, or a heading without its text, fails here.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LEGAL_VERSION, legalDocs, type LegalDocId } from '@app/legal';
import { ltr } from '~/components/ui/Ltr';
import { languages } from '~/i18n';
import { renderIn, wordsIn } from '~/test/render';
import { LegalPage } from './LegalPage';

afterEach(cleanup);

const docs: LegalDocId[] = ['terms', 'privacy'];

describe.each(languages)('in %s', lang => {
  const t = wordsIn(lang);

  it.each(docs)('%s: the document’s title is the page’s one h1, with the version line', id => {
    renderIn(lang, <LegalPage doc={id} />, { path: `/${lang}/legal/${id}` });
    expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual([legalDocs[id].title[lang]]);
    // The version is a date: kept left to right in Arabic too (DESIGN.md §5).
    expect(screen.getByText(t('legal.version', { version: ltr(LEGAL_VERSION) }))).toBeTruthy();
  });

  it.each(docs)('%s: every section, in the app’s order, each heading with its own text', id => {
    const { sections } = legalDocs[id];
    renderIn(lang, <LegalPage doc={id} />, { path: `/${lang}/legal/${id}` });
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings.map(h => h.textContent)).toEqual(sections.map(section => section.title[lang]));
    sections.forEach((section, i) => {
      expect(headings[i]!.closest('section')?.textContent, section.title.en).toBe(section.title[lang] + section.body[lang]);
    });
  });
});
