'use strict';
// к заклятым соперникам почти не переходят; «Атлетик» берёт только своих, но продаёт всем
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js'), W = E.W;
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
D.DERBY.forEach(([a, b]) => assert.ok(a !== b && (W.C.has(a) || W.C.has(b) || a), a + b));
const A = 'Атлетик Бильбао', s = E.create('Хетафе'); s.nf = 1; const K0 = E.keysOf(s, A).length; let n = 0, riv = 0, sold = 0;
for (let y = 0; y < 4; y++) {
  E.camp(s); let g = 0; while (E.next(s) && g++ < 90) { E.fast(s); s.ev = s.pv = null; }
  E.world9(s, 0).forEach((x) => { if (x[6] !== 'b' || !x[2]) return; n++; const p = W.P.get(x[0]); if (E.derby(x[2], x[3])) riv++; if (x[3] === A && p) assert.ok(E.basq(p), `${x[1]}: ${x[2]} → ${A}`); if (x[2] === A) sold++; });
  const K = E.keysOf(s, A).map((k) => W.P.get(k)).filter((p) => p && E.ageOf(s, p) < 39); assert.ok(K.length >= Math.min(16, K0 - 3), `сезон ${y + 1}: в «Атлетике» ${K.length}`); assert.ok(K.every((p) => E.basq(p))); E.nextSeason(s);
}
assert.ok(n > 1000 && riv <= n * 0.004, `к врагам ${riv} из ${n}`);
{ const z = E.create('Реал Мадрид'), P = E.keysOf(z, 'Барселона').map((k) => W.P.get(k)), B = P.filter((p) => E.barred(z, p)); assert.ok(B.length > P.length * 0.8 && /соперник/.test(E.barred(z, B[0]))); assert.strictEqual(E.buy(z, B[0].k), null); }
{ const z = E.create(A); z.bud = 1e6; const F = E.search(z, { all: 1 }, 1e5); assert.ok(F.length > 5 && F.every((x) => E.basq(x.p)), 'сами тоже берём только своих'); const o = [...W.P.values()].find((p) => p.c === 'Севилья'); assert.ok(/только свои/.test(E.barred(z, o))); E.camp(z); for (let i = 0; i < 6; i++) { E.fast(z); z.ev = z.pv = null; } const q = z.sq[3]; assert.ok(['Реал Мадрид', 'Ливерпуль'].every((c) => !E.noGo(z, q, A, c)), 'продать можно'); }
{ const z = E.create('Арсенал'); z.sq.forEach((p) => { const [a, b] = E.seeP(z, p), t = Math.max(p.r, p.pt), g = E.ageOf(z, p); assert.ok(a <= t && t <= b && b - a <= 4 && a >= p.r, `${p.t} ${a} ${t} ${b}`); if (g > 23) assert.ok(a === b, 'взрослых своих знаем точно'); const q = { ...p, gm: 80 }, [c, d] = E.seeP(z, q); assert.ok(c === d && c === t && c >= a && d <= b, 'сыграл много: видно точно'); }); }
console.log('career-rivals ok', n, riv, sold);
