// frames.cjs NAME WIDTH HEIGHT: when the page changes, and how many frames have nothing on them (one colour).
const fs = require('fs'); const [, , name, W, H] = process.argv; const w = +W, h = +H, size = w * h;
const film = fs.readFileSync(`${name}.gray`); const n = Math.floor(film.length / size);
// Without the clock at the top and the line at the bottom.
const top = Math.round(h * 0.075) * w, end = Math.round(h * 0.96) * w;
const frame = i => film.subarray(i * size + top, i * size + end);
const same = f => { const count = new Uint32Array(256); for (const p of f) count[p]++; let best = 0; for (let c = 0; c < 256; c++) { let s = 0; for (let d = -4; d <= 4; d++) s += count[c + d] || 0; best = Math.max(best, s); } return best / f.length; };
const shade = f => Math.round(f.reduce((a, p) => a + p, 0) / f.length);
const differs = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]) > 12; return d / a.length; };
if (n < 60) { console.log(`FAIL  ${name}: only ${n} frames`); process.exit(1); }
const first = frame(0); let change = -1, last = -1; const empty = [];
for (let i = 1; i < n; i++) { if (change < 0 && differs(frame(i), first) > 0.02) change = i; if (differs(frame(i), frame(i - 1)) > 0.002) last = i; if (same(frame(i)) > 0.995) empty.push(i); }
const s = i => (i / 30).toFixed(2);
console.log(`${empty.length ? 'EMPTY' : 'OK   '} ${name}: ${n} frames, page changes at ${s(change)} s, still at ${s(last)} s, empty frames ${empty.length}${empty.length ? ` (${s(empty[0])}-${s(empty.at(-1))} s, shade ${shade(frame(empty[0]))} of 255)` : ''}, most uniform frame ${(Math.max(...Array.from({ length: n }, (_, i) => same(frame(i)))) * 100).toFixed(1)}%`);
fs.writeFileSync(`${name}.found`, `EMPTY=${empty.length}\nFROM=${Math.max(0, (change < 0 ? 0 : change) / 30 - 0.4).toFixed(2)}\n`);
if (change < 0) { console.log(`FAIL  ${name}: the page never changed`); process.exit(1); }
