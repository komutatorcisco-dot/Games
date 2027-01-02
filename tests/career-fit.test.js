// Тактика под состав, пенальти по ходу игры, живая концовка, рост за еврокубки
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js'); global.CareerEng = E;
const M = global.CareerMoments = require('../js/careermoments.js'), F = global.CareerField = require('../js/careerfield.js'); require('../js/careerlife.js'); require('../js/careerhist.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
// игрок: быстрый нападающий идеален для контратаки, медленный нет, и рейтинг тут ни при чём
M.use((p) => (p.t9 ? p.t9 : M.base(p))); const fw = (r, run) => ({ p: 'FW', r, k: 'т' + r + run, t: 'Тест', t9: [r + run, r + 4, r - 5, r + 3, r - 28, r + 1] }); M.use((p) => p.t9 || M.base(p));
for (const r of [65, 75, 88]) { const hi = M.fitP(fw(r, 20), 'cnt'), lo = M.fitP(fw(r, -12), 'cnt'); assert(hi > 1 && lo < -1, `${r}: ${hi} ${lo}`); }
assert.strictEqual(M.fitP({ p: 'GK', r: 70, k: 'в', t: 'В' }, 'cnt'), null); M.use((p) => M.base(p));
Object.keys(E.TK).forEach((k) => assert(M.NEED[k] && M.WANT[k], k));
const s = E.create('Мальорка'), best = Object.keys(E.TK).filter((k) => !['wall', 'storm'].includes(k)).map((k) => E.fitOf(s, k)); assert(E.fitOf(s) >= Math.max(...best) - 0.8, 'начинаем с подходящей тактики'); assert(E.search(s, { tk: 1, any: 1, rich: 1 }, 1e5).every((x) => E.fitMe(s, x.p) > 0.6));
// матчи: пенальти бывают с обеих сторон, но не в каждом; поздних голов хватает; счёт сходится
E.camp(s); s.nf = 1; let n = 0, g = 0, late = 0, mine = 0, their = 0; const T0 = Date.now();
while (n < 110 && Date.now() - T0 < 90000) { const m = E.next(s); if (!m) break; s.ev = null; s.pv = null; const o = E.opp(s, m), L = E.live(s, m); while (L.min < 90) E.tick(s, L, o); n++; const G = L.ev.filter((e) => e.k === 'goal'); assert.deepStrictEqual([G.filter((e) => !e.side).length, G.filter((e) => e.side).length], L.sc, 'голы и счёт'); g += G.length; late += G.filter((e) => e.min > 75).length; L.ev.forEach((e) => { if (e.mt === 'pen') mine++; if (e.mt === 'opn') their++; }); if (n % 3 === 0) E.finish(s, m, o, L.sc, G.filter((e) => !e.side).map((e) => e.who), 'sim', Math.random, L); }
console.log(`матчей ${n}, голов ${(g / n).toFixed(2)}, после 75-й ${Math.round(late / g * 100)}%, пенальти ${mine} и ${their}`);
if (n >= 60) { assert(g / n > 2.2 && g / n < 3.9); assert(late / g > 0.12 && late / g < 0.4); assert(mine + their > n * 0.1 && mine + their < n * 0.6); assert(mine && their); }
// смотрим матч сами: пенальти ждёт решения тренера, потом игра идёт дальше
{ const s = E.create('Мальорка'); E.camp(s); s.nf = 1; const m = E.next(s), o = E.opp(s, m), fresh = () => Object.assign(E.live(s, m), { hand: 1, mo: [] }); let L = fresh(); let seen = 0; for (let q = 0; q < 6000 && !seen; q++) { if (L.min >= 88) L = fresh(); if (L.field11) L.field11.ask = false; (L.hq || []).length = 0; E.tick(s, L, o); if (L.field11.pen) { seen = 1; assert(M.due(L), 'момент ждёт'); const q9 = M.make(s, L, o); assert(['pen', 'opn'].includes(q9.t)); const e = M.act(s, L, o, 0, 3); assert(e.xg > 0.5 && ['goal', 'save', 'miss'].includes(e.k)); assert(!M.due(L)); E.tick(s, L, o); assert(!L.field11.pen || L.field11.pen.n >= 0); } } assert(seen, 'пенальти дождались'); }
// еврокубки: Лига чемпионов ценнее Лиги Европы, та ценнее Лиги конференций; звёздам за 90 почти ничего
for (const [ln, x] of [['FW', { gm: 10, g: 8, a: 5, v: 7.5 }], ['MF', { gm: 10, g: 3, a: 6, v: 7.4 }], ['DF', { gm: 10, g: 0, a: 0, v: 7.3 }], ['GK', { gm: 10, g: 0, a: 0, v: 7.2 }]]) { const [a, b, c] = ['lch', 'le', 'lk'].map((q) => E.euUp(q, ln, x, 23, 78)); assert(a > 3 && a > b && b > c && c > 0.5, ln); assert(E.euUp('lch', ln, x, 23, 92) < 1); } assert.strictEqual(E.euUp('lch', 'FW', { gm: 8, g: 1, a: 0, v: 6.5 }, 23, 78), 0);
// роли: у каждой позиции есть выбор, роль закрепляется за местом, хорошая роль усиливает, чужая ослабляет
{ const s = E.create('Мальорка'); E.camp(s); s.nf = 1; Object.values(E.FM9).forEach((f) => f.split(' ').forEach((c) => { assert.ok(M.RO[c].length >= 2); M.RO[c].forEach((k) => assert.ok(M.RD[k] && M.RD[k][4].length === 4)); }));
  s.xi.forEach((id, i) => { const p = E.by(s, id), q = E.roFor(s, p, i); assert.ok(q[0], 'роль есть у каждого'); const A = M.roAll(p, E.codes(s)[i]); assert.strictEqual(q[0], A[0][0]); const P0 = E.power(s), bad = A[A.length - 1]; assert.ok(E.setRole(s, i, bad[0])); assert.strictEqual(E.roFor(s, p, i)[0], bad[0]); const P1 = E.power(s); assert.ok(P1.att + P1.def <= P0.att + P0.def + 1e-9); E.setRole(s, i, ''); });
  assert.ok(!E.setRole(s, 0, 'wg'), 'вратарь не вингер'); const B = [...E.W.P.values()].map((p) => (M.roAll(p, E.det(p)[0])[0] || [0, 0])[1]).map(M.roB); assert.ok(Math.max(...B) === 0 && Math.min(...B) >= -6 && B.filter((x) => x > -0.5).length > B.length * 0.6);
  ['4-3-3', '4-4-2', '3-5-2'].forEach((f) => { s.fm = f; E.auto(s); const cd = E.codes(s), n = s.xi.filter((id, i) => E.off(E.by(s, id), cd[i]) > 2).length; assert.ok(n <= 2, `не на своих местах ${n} в ${f}`); });
  const r = E.search(s, { c: 'ПФА', p: 'FW', ro: 'is', any: 1, fg: 1, rich: 1, s: 'v' }, 50); assert.ok(r.length && r.every((x) => M.roZ(E.W.P.get(x.p.k), 'is') > 0.8), 'поиск по роли'); }
console.log('career-fit ok');
