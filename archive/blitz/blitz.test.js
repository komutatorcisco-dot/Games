// «Блиц»: оба телефона считают одинаково, ходы проверяются, рейтинг состава не даёт перевеса, а умение даёт.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const B = require('../js/blitzeng.js');
let sd = 11; const R = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
const F = ['ЛЗ', 'ЦЗ', 'ЦЗ', 'ПЗ', 'ЦП', 'ЦОП', 'ЦАП', 'ЛВ', 'ФРВ', 'ПВ'], T = (r) => ({ gk: {}, xi: F.map((p, i) => ({ n: p + i, r: Math.round(r + (R() - 0.5) * 6), pos: p, cl: 'c' + Math.floor(R() * 8), na: 'n' + Math.floor(R() * 8) })) });
const rnd = (s, i) => ({ c: R() < 0.7 ? s.P[i].hand[Math.floor(R() * 4)] : -1, l: Math.floor(R() * 3), b: Math.floor(R() * 3), s: 0, t: 0 });
// 1. Одинаковый результат на двух телефонах и мусор вместо хода игру не ломает
for (let g = 0; g < 30; g++) {
  const a = T(85), b = T(80), seed = (R() * 4e9) >>> 0, x = B.create([a, b], seed), y = B.create(JSON.parse(JSON.stringify([a, b])), seed); let n = 0;
  while (!x.over) { const m = [rnd(x, 0), n % 5 === 4 ? { c: 99, l: -7, b: 'x', s: {}, t: 50 } : rnd(x, 1)]; B.step(x, ...m); B.step(y, ...JSON.parse(JSON.stringify(m))); assert.deepStrictEqual(JSON.stringify(x), JSON.stringify(y)); assert(x.P.every((p) => p.e >= 0 && p.e <= B.MAXE && p.hand.length === B.HAND && p.f.every((l) => l.length <= 2))); assert(++n <= B.N + B.XTRA); }
}
// 1а. Прожектор падает от прорывов по краю, и бить становится легче
{ const s = B.create([T(80), T(80)], 5); s.own = 0; s.ln = 0; s.x = B.LEN - 2; s.w[1][0] = 3; const c0 = B.chance(s, 0, 9, 5, false); s.P[0].f[0] = [{ i: 8, b: 3 }]; s.P[1].f[0] = []; const ev = B.step(s, { c: -1, b: 0 }, { c: -1 }); assert(ev.some((e) => e.k === 'tower' && e.s === 1 && e.left === 0)); assert.strictEqual(s.w[1][0], 0); assert(B.chance(s, 0, 9, 5, false) > c0); assert.strictEqual(B.up(s, 1), 1); }
// 2. Цена: звезда атаки дорогая, опорник с тем же рейтингом дешёвый
const c = (r, pos) => B.card({ n: 'a', r, pos, cl: 'c', na: 'n' }).c; assert.strictEqual(c(91, 'ФРВ'), 8); assert.strictEqual(c(90, 'ЦОП'), 3);
// 3. Шансы: 90 против 72 близко к половине, умный против случайного почти всегда
const W = (a, b, f, g, n) => { let w = 0; for (let i = 0; i < n; i++) { const s = B.create([T(a), T(b)], (R() * 4e9) >>> 0); while (!s.over) B.step(s, f(s, 0), g(s, 1)); const k = B.winner(s); w += k === 0 ? 1 : k < 0 ? 0.5 : 0; } return w / n; };
const bot = (s, i) => B.bot(s, i, 1, R), eq = W(91, 72, bot, bot, 160), sk = W(72, 91, bot, rnd, 40); console.log(`90 против 72: ${Math.round(eq * 100)}%, умный 72 против случайного 90: ${Math.round(sk * 100)}%`); assert(eq > 0.35 && eq < 0.65, eq); assert(sk > 0.8, sk);
// 4. Подключение: сервер не смешивает «Блиц» с другими играми, на странице всё есть
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8'); assert(/'div', 'blitz'\]\.includes\(body\.game\)/.test(rd('server/worker.js'))); for (const f of ['js/emotes.js', 'js/blitzeng.js', 'js/blitz.js', 'js/blitz3d.js', 'css/blitz.css', 'css/emotes.css']) assert(rd('index.html').includes(f), f);
const E = new Function(rd('js/emotes.js') + ';return Emotes')(); assert.strictEqual(E.LIST.length, 8); const ids = E.LIST.map((_, i) => E.html(i)).join('').match(/clipPath id="\w+"/g); assert.strictEqual(new Set(ids).size, ids.length); assert(!E.LIST.some((_, i) => /NaN|undefined/.test(E.html(i))));
console.log('blitz OK');
