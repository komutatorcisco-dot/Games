// Окно идёт по дням, а история переходов не стирается никогда.
require('./seed.js'); const assert = require('assert'), fs = require('fs'), path = require('path');
const D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB)); const W = E.W, DAY = 864e5;
const s = E.create('Манчестер Юнайтед'); s.nf = 1; E.camp(s); const sum = () => E.world9(s, 0, '').reduce((a, x) => a + x[4], 0), cnt = () => E.world9(s, 0, '').length;
assert.strictEqual(cnt(), 0, 'в первый день рынок ещё не разгулялся'); const H = [], jump = []; let end = E.windows(s)[0][1];
const step = () => { s.ev = null; s.pv = null; const a = cnt(); if (s.d) E.dayOn(s); else { const k = E.mark9(s); E.fast(s); s.ev = null; s.pv = null; E.spread(s, k); } H.push([E.day(s), cnt(), sum()]); jump.push(cnt() - a); };
let g = 0; while (E.day(s) < end + DAY && g++ < 120) step();
if (process.env.DBG) console.log(new Date(end).toISOString().slice(0,10), H.map((x) => new Date(x[0]).toISOString().slice(5, 10) + ':' + x[1] + '/' + Math.round(x[2] / 1e3)).join(' '));
const N = cnt(), T = sum(); assert.ok(N > 600 && T > 2e5, `за окно ${N} сделок`); assert.ok(H[0][2] < T * 0.1, 'в первый день меньше десятой части'); const half = H[Math.floor(H.length / 2)]; assert.ok(half[1] > N * 0.25 && half[1] < N * 0.8, 'к середине окна около половины'); assert.ok(Math.max(...jump) < N * 0.35, 'без рывков: ' + Math.max(...jump)); assert.ok(!s.qm, 'к закрытию окна всё случилось');
const ds = E.world9(s, 0, '').map((x) => x[8]); assert.ok(ds.every((d, i) => !i || d <= ds[i - 1]) && new Set(ds).size > 20, 'даты разные и по порядку'); assert.ok(ds.every((d) => d <= E.day(s)), 'без сделок из будущего');
// человек играет без дней: окно всё равно закрывается полностью
{ const o = E.create('Карпаты'); for (let i = 0; i < 6; i++) { o.ev = null; o.pv = null; E.fast(o); } assert.ok(!o.qm && E.world9(o, 0, '').length > 600); }
// прошлые сезоны: ни одна сделка не теряется и не меняется
const key = (x) => x.slice(0, 7).join('|'); const keep = {}; for (let y = 0; y < 4; y++) { let n = 0; while (E.next(s) && n++ < 90) { s.ev = null; s.pv = null; s.bud = Math.max(s.bud, 5000); E.fast(s); } keep[s.season] = E.world9(s, 0, '').map(key); E.nextSeason(s); }
const c = JSON.parse(JSON.stringify(s)); E.fix(c); for (const n of [1, 2, 3, 4]) { const now = new Set(E.world9(c, 1, '', n).map(key)); const lost = keep[n].filter((x) => !now.has(x)); assert.strictEqual(lost.length, 0, `сезон ${n}: пропало ${lost.length} из ${keep[n].length}, ${lost[0]}`); }
assert.deepStrictEqual(E.worldY(c).filter((n) => n < 5), [4, 3, 2, 1]);
{ const q = keep[1].map((x) => x.split('|')).find((x) => x[3] && x[6] === 'b'), p = W.P.get(q[0]); assert.ok(E.moveOf(c, p).some((x) => x[5] === 1 && x[3] === q[3]), 'переход первого сезона в профиле игрока'); assert.ok(E.clubMoves(c, q[3]).some((x) => x[5] === 1 && x[0] === q[0]), 'и у клуба'); }
// где игрок сейчас, там история и заканчивается
{ let bad = 0, all = 0; W.P.forEach((p) => { const m = E.moveOf(c, p), x = m[0]; if (!x || E.ageOf(c, p) > 36 || x[6] === 'l' || x[7]) return; all++; if ((E.clubOf(c, p.k) || '') !== x[3]) bad++; }); assert.ok(bad < all * 0.03, `история расходится с клубом: ${bad} из ${all}`); }
console.log('career-market-days ok', N, T, H.filter((x, i) => i % 6 === 0).map((x) => x[1]).join(' '));
{ // деньги под намеченные сделки отложены: покупатель не тратит их дважды
  const s = E.create('ЛНЗ'), Q = s.qm, all = [...E.W.C.keys()], was = all.map((c) => E.purse(s, c)); delete s.qm; const now = all.map((c) => E.purse(s, c)); s.qm = Q; assert.ok(all.every((c, i) => was[i] <= now[i] + 1e-6)); assert.ok(all.filter((c, i) => was[i] < now[i] - 1).length > 5, 'у покупателей отложены деньги'); }
