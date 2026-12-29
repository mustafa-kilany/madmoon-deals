// Every API call the website makes must be in docs/API.md, the contract the backend is built and
// tested against (like the app's __tests__/httpContract.test.ts). It reads the website's code for
// api.get(...), api.post(...), … and checks each method + path is documented.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
const doc = readFileSync(resolve(__dirname, '../../../docs/API.md'), 'utf8');

/** /listings/:id?x=1 and /listings/${id} both become /listings/:p */
const normalize = (path: string) =>
  path
    .replace(/^\/v1(?=\/)/, '')
    .replace(/[?#].*$/, '')
    .replace(/\$\{[^}]+\}/g, ':p')
    .replace(/:[A-Za-z]+/g, ':p')
    .replace(/\/$/, '');

const documented = new Set(
  [...doc.matchAll(/`(GET|POST|PATCH|PUT|DELETE) (\/[^`\s]*)`/g)].map(([, m, p]) => `${m} ${normalize(p!)}`),
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '+types' ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Every api.<method>( call in the website: its method and path, or the place if the path isn't written out. */
export function apiCalls(files: { name: string; text: string }[]) {
  const calls: { where: string; endpoint?: string }[] = [];
  for (const { name, text } of files) {
    for (const match of text.matchAll(/\bapi\.(get|post|patch|put|delete|upload)\s*(?:<[^>]*>)?\(\s*([`'"])?((?:(?!\2).)*)/g)) {
      const [, method, quote, path] = match;
      const line = text.slice(0, match.index).split('\n').length;
      const where = `${name}:${line}`;
      calls.push(quote && path?.startsWith('/') ? { where, endpoint: `${method === 'upload' ? 'POST' : method!.toUpperCase()} ${normalize(path)}` } : { where });
    }
  }
  return calls;
}

describe('the API contract', () => {
  const files = sourceFiles(root)
    .filter(f => !f.endsWith(join('api', 'client.ts')))
    .map(f => ({ name: relative(root, f), text: readFileSync(f, 'utf8') }));
  const calls = apiCalls(files);

  it('writes every path out, so it can be checked', () => {
    expect(calls.filter(c => !c.endpoint).map(c => c.where)).toEqual([]);
  });

  it('calls only endpoints documented in docs/API.md', () => {
    const missing = calls.filter(c => c.endpoint && !documented.has(c.endpoint)).map(c => `${c.where} ${c.endpoint}`);
    expect(missing).toEqual([]);
  });

  it('reads the calls and the document correctly', () => {
    expect(documented.has('GET /listings/:p')).toBe(true);
    expect(documented.has('POST /auth/login')).toBe(true);
    const probe = apiCalls([
      { name: 'probe.ts', text: 'api.get<Item>(`/listings/${id}`);\napi.post("/nope/here", {});\napi.get(path);\napi.upload<User>("/me/avatar", form);' },
    ]);
    expect(probe).toEqual([
      { where: 'probe.ts:1', endpoint: 'GET /listings/:p' },
      { where: 'probe.ts:2', endpoint: 'POST /nope/here' },
      { where: 'probe.ts:3' },
      { where: 'probe.ts:4', endpoint: 'POST /me/avatar' },
    ]);
    expect(documented.has(probe[1]!.endpoint!)).toBe(false);
  });
});
