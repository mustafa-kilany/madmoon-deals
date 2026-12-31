// An iPhone's keyboard covers the page (Android makes room by itself): every page with a field moves up, with
// KeyboardAvoidingView or the ScrollView's automaticallyAdjustKeyboardInsets. Found on checkout, where it hid Pay.

export {}; // its own names, apart from appSecurity.test.ts

const { readFileSync, readdirSync } = jest.requireActual('fs') as {
  readFileSync: (file: string, encoding: 'utf8') => string;
  readdirSync: (dir: string, options: { withFileTypes: true }) => { name: string; isDirectory(): boolean }[];
};

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? walk(`${dir}/${entry.name}`) : /(Screen|Sheet)\.tsx$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
  );
// Its field is at the top of the page, above any keyboard.
const FIELD_AT_THE_TOP = /\/SearchScreen\.tsx$/;

test('no page with a field is hidden behind the keyboard', () => {
  const pages = walk('src')
    .map(file => ({ file, text: readFileSync(file, 'utf8') }))
    .filter(({ text }) => /<TextField\b/.test(text));
  expect(pages.length).toBeGreaterThan(10);
  const hidden = pages.filter(
    ({ file, text }) => !FIELD_AT_THE_TOP.test(file) && !/<KeyboardAvoidingView|automaticallyAdjustKeyboardInsets/.test(text),
  );
  expect(hidden.map(({ file }) => file)).toEqual([]);
});
