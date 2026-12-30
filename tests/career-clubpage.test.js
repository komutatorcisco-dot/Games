// Сведения о клубах, переучивание по дням, последствия решений у бровки, живой розыгрыш без влияния на исход.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
global.CareerMoments = require('../js/careermoments.js'); global.CareerField = require('../js/careerfield.js'); const SD = require('../js/careerside.js'), F = require('../js/data/clubfacts.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const all = E.W.A; assert.ok(all.length > 200); assert.deepStrictEqual(all.filter((c) => !F[c] || !F[c].t), [], 'у клуба нет города');
Object.entries(F).forEach(([c, f]) => { assert.ok(!f.y || (f.y > 1840 && f.y < 2026), c); assert.ok(!f.n || (f.n > 900 && f.n < 100000), c); assert.ok(!f.n || f.st, c); });
const s = E.create('Динамо Киев'); s.nf = 1; E.camp(s);
// чем дальше место, тем дольше; старое сохранение доучивается за оставшиеся матчи
{ const p = s.sq.find((q) => q.p === 'MF' && E.ageOf(s, q) > 22 && E.ageOf(s, q) < 29 && E.off(q, 'ФРВ') > 2), C = ['ЛЗ', 'ЦЗ', 'ЛП', 'ЦП', 'ЦОП', 'ЦАП', 'ЛФА', 'ФРВ'].filter((l) => E.off(p, l)).sort((a, b) => E.off(p, a) - E.off(p, b)); for (let i = 1; i < C.length; i++) assert.ok(E.retDays(s, p, C[i]) >= E.retDays(s, p, C[i - 1]));
  const l = C[0], n = E.retDays(s, p, l); assert.ok(E.train2(s, p.i, l)); assert.strictEqual(E.retLeft(s, p), n); let g = 0; while (p.lt && g++ < 60) { while (s.d) { E.dayOn(s); if (s.ev !== null) s.ev = null; s.pv = null; } if (!p.lt) break; if (!E.next(s)) break; E.fast(s); s.ev = null; s.pv = null; E.spread && E.spread(s, E.mark9(s)); } assert.strictEqual(p.p2, l, 'доучился'); assert.strictEqual(E.off(p, l), 0);
  const q = s.sq.find((x) => x.p === 'DF' && !x.ln); q.lt = ['ФРВ', 7]; assert.strictEqual(E.retLeft(s, q), 35); }
// решение: показанное заранее совпадает с тем, что случится
{ const m = E.next(s), o = E.opp(s, m); let seen = 0; Object.keys(SD.EP).forEach((id) => { const L = E.live(s, m); L.min = 60; const e = SD.EP[id], A = s.xi.map((i) => E.by(s, i)).filter((p) => p && p.p !== 'GK'), p = e.p ? A[3] : null; L.cd = [[20, 0, A[3].i, 'y', 0]];
  if (id === 'star' || id === 'limp') return; L.q9 = { id, i: p ? p.i : 0, min: 60, t: '', o: e.o.map((x) => x[0]) }; const b = JSON.stringify([s.sq, s.mor, s.tru, L]), P = SD.peek(s, L, o); assert.strictEqual(JSON.stringify([s.sq, s.mor, s.tru, L]), b, id + ': подсказка ничего не меняет');
  assert.strictEqual(P.length, e.o.length); P.forEach((x) => { const z = x.reduce((a, y) => a + y[0], 0); assert.ok(z > 98 && z < 102, id); });
  const s2 = JSON.parse(JSON.stringify(s)), r = SD.act(s2, L, o, 0, () => 0.02); assert.ok(r); assert.deepStrictEqual(r.fx, P[0][0][2], id); seen++; }); assert.ok(seen > 40); }
// розыгрыш: одно касание есть, игроки и мяч на поле, конец минуты тот же, что посчитан
{ let q = 0, n = 0; const m = E.next(s), o = E.opp(s, m), s2 = JSON.parse(JSON.stringify(s)), L = E.live(s2, m); L.hand = 1; for (let i = 0; i < 90; i++) { if (L.field11 && L.field11.ask) L.field11.ask = false; E.tick(s2, L, o); const T = CareerField.tape(L); n++; if (T.some((f) => f.q)) q++; T.forEach((f, k) => { assert.ok(f.p[f.ball], 'мяч у того, кто на поле'); f.p.forEach((u) => { if (u) assert.ok(Number.isFinite(u[0] + u[1]) && u[0] > -1 && u[0] < 69 && u[1] > -1 && u[1] < 106); }); if (k && f.kind === 'pass' && T[k - 1].ball === f.ball) assert.fail('пас самому себе'); }); } assert.ok(q > 15 && q < 80, `минут с игрой в касание ${q} из ${n}`); }
console.log('career-clubpage ok');
