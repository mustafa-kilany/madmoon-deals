// @vitest-environment jsdom
// TextField's autoDirection (W6.1): what people type reads the way it's written, so an English title
// on an Arabic page keeps its full stop at its end (DESIGN.md §5). The rest of TextField: kit.test.tsx.
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderIn } from '~/test/render';
import { TextField } from './TextField';

describe('TextField autoDirection', () => {
  it('lets typed text pick its own direction, in a field and in a textarea', () => {
    renderIn('ar', <><TextField label="العنوان" autoDirection /><TextField label="الوصف" multiline autoDirection /></>);
    expect(screen.getByLabelText('العنوان').getAttribute('dir')).toBe('auto');
    expect(screen.getByLabelText('الوصف').getAttribute('dir')).toBe('auto');
  });

  it('is off unless asked, and numbers stay left to right', () => {
    renderIn('ar', <><TextField label="الاسم" /><TextField label="السعر" ltr autoDirection /></>);
    expect(screen.getByLabelText('الاسم').getAttribute('dir')).toBeNull();
    expect(screen.getByLabelText('السعر').getAttribute('dir')).toBe('ltr');
  });
});
