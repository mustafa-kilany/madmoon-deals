// An iPhone's keyboard covers the page (Android makes room by itself): every page with a field moves up, with
// KeyboardAvoidingView or the ScrollView's automaticallyAdjustKeyboardInsets. Found on checkout, where it hid Pay.

import fs from 'fs';
import path from 'path';

const src = path.join(__dirname, '../src');
const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter(f => /(Screen|Sheet)\.tsx$/.test(f));
// Its field is at the top of the page, above any keyboard.
const FIELD_AT_THE_TOP = ['SearchScreen.tsx'];

test('no page with a field is hidden behind the keyboard', () => {
  const withFields = files.filter(f => /<TextField\b/.test(fs.readFileSync(path.join(src, f), 'utf8')));
  expect(withFields.length).toBeGreaterThan(10);
  const hidden = withFields.filter(
    f =>
      !FIELD_AT_THE_TOP.includes(path.basename(f)) &&
      !/<KeyboardAvoidingView|automaticallyAdjustKeyboardInsets/.test(fs.readFileSync(path.join(src, f), 'utf8')),
  );
  expect(hidden).toEqual([]);
});
