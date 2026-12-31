// Переходы всех клубов, потолки украинской лиги, рост всех линий и прошлые сезоны любого игрока
require('./seed.js'); const assert = require('assert'), fs = require('fs'), path = require('path');
const D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'); require('../js/careerlife.js'); require('../js/careerhist.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB)); const W = E.W, avg = (L) => L.reduce((a, b) => a + b, 0) / L.length;
const s = E.create('ЛНЗ'), ukr = [...W.P.values()].filter((p) => (W.C.get(p.c) || {}).lg === 'ukr' && p.c !== s.club), kid = ukr.filter((p) => E.ageOf(s, p) <= 21);
assert.ok(avg(kid.map((p) => E.potW(p))) > 70 && kid.every((p) => E.potW(p) <= 90)); // молодые УПЛ с хорошим потолком
const season = () => { while (E.next(s)) { s.ev = null; s.pv = null; E.fast(s); } }, grew = new Set(); season();
{ // у каждого клуба лиги есть приходы и уходы, суммы записаны
  const C = E.clubs(s).filter((c) => c !== s.club), M = C.map((c) => E.clubMoves(s, c).filter((x) => x[5] === 1)); assert.ok(M.every((x) => x.length >= 3)); assert.ok(avg(M.map((x, i) => x.filter((q) => q[3] === C[i]).length)) >= 3); assert.ok(avg(M.map((x, i) => x.filter((q) => q[2] === C[i]).length)) >= 3);
  const O = W.A.filter((c) => c !== s.club && !C.includes(c)); assert.ok(O.filter((c) => !E.clubMoves(s, c).length).length < O.length * 0.15); C.forEach((c) => assert.ok(E.keysOf(s, c).length >= 17, c));
  const T = {}; C.concat(O).forEach((c) => E.clubMoves(s, c).forEach((x) => { if (x[3] === c) T[x[0] + x[5]] = (T[x[0] + x[5]] || 0) + 1; })); assert.ok(Object.values(T).every((n) => n === 1), 'за сезон один переход'); assert.ok(E.clubMoves(s, C[0]).every((x) => x[1] && x[4] >= 0));
}
Object.entries(s.bo).forEach(([k, x]) => { if (x[1] > 0) grew.add(W.P.get(k).p); }); assert.strictEqual(grew.size, 4, 'растут все линии: ' + [...grew]);
const st = E.stat(s, `lg:ukr:1`).filter((x) => !x.me).sort((a, b) => b.g - a.g)[0], me = s.sq.find((p) => p.k && p.gm > 5), mk = me.k; E.summary(s); E.nextSeason(s);
{ const p = W.P.get(st.k), P = E.past(s, p); assert.strictEqual(P.length, 1); assert.ok(P[0][3] >= st.g && P[0][1] === st.c, 'бомбардир помнит свои голы'); }
season(); E.summary(s); E.nextSeason(s);
{ const q = ukr.filter((p) => E.clubOf(s, p.k) && E.ageOf(s, p) < 33).slice(0, 60), L = q.map((p) => E.past(s, p)); assert.ok(L.filter((x) => x.length === 2).length > 35); assert.strictEqual(JSON.stringify(q.map((p) => E.past(JSON.parse(JSON.stringify(s)), p))), JSON.stringify(L), 'прошлое не меняется');
  L.flat().forEach((x) => { assert.ok(x[2] > 0 && x[2] < 70 && x[3] < 60 && x[5] > 5 && x[5] < 9.6 && W.C.has(x[1]), x.join()); }); const m = s.sq.find((p) => p.k === mk); if (m) assert.ok(E.past(s, m).length >= 1 && new Set(E.past(s, m).map((x) => x[0] + x[1])).size === E.past(s, m).length); }
{ // старое сохранение: рейтинги прошлых сезонов не переписаны, потолки подняты один раз, переходы появились после ближайшего матча
  const o = E.create('Карпаты'); for (let i = 0; i < 3; i++) { o.ev = null; o.pv = null; E.fast(o); } delete o.u9; delete o.wt; delete o.mk9; const a = o.sq.reduce((x, p) => x + p.pt, 0); E.fix(o); const b = o.sq.reduce((x, p) => x + p.pt, 0); assert.ok(b > a && o.u9 === 2); E.fix(o); assert.strictEqual(o.sq.reduce((x, p) => x + p.pt, 0), b); while (o.mk9 !== 1 && E.next(o)) { o.ev = null; o.pv = null; E.fast(o); } assert.ok(o.step < 6 && E.clubMoves(o, E.clubs(o).find((c) => c !== o.club)).length > 0); }
assert.ok(JSON.stringify(s).length < 135000); console.log('career-transfers ok');
