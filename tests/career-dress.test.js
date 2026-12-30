// Раздевалка перед матчем: три фразы, одна попытка, слабое действие, деньги не трогаем
'use strict';
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'), F = require('../js/careerdress.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
for (const [k, x] of Object.entries(F.SAY)) assert(x[0].length < 46, k);
const seen = new Set();
for (const c of ['Динамо Киев', 'Черноморец', 'Барселона']) {
  const s = E.create(c); E.camp(s);
  for (let n = 0; n < 12; n++) {
    const m = E.next(s), o = E.opp(s, m), A = F.lines(s, m, o); assert.equal(A.length, 3); assert.equal(new Set(A.map((x) => x[0])).size, 3); assert.deepEqual(A, F.lines(s, m, o), 'фразы не скачут'); A.forEach((x) => seen.add(x[0]));
    const G = A.map(([k]) => F.SAY[k][1](F.ctx(s, m, o))); assert(new Set(G).size > 1, 'выбор не пустой');
    const L0 = { min: 0 }; assert.equal(F.apply(s, m, L0), false, 'молча — без эффекта'); assert(!L0.bk);
    const b = [s.bud, s.tru].join(), k = A[n % 3][0], r = F.say(s, m, o, k); assert(r && r.t); assert.equal(F.say(s, m, o, A[(n + 1) % 3][0]), null, 'второй раз нельзя');
    const p = E.by(s, s.xi[3]); p.h = 40; assert.equal(F.word(s, m, p.i, 'up').g, 1); assert.equal(p.h, 45); assert.equal(F.word(s, m, s.xi[4], 'up'), null); assert.equal([s.bud, s.tru].join(), b, 'деньги и доверие те же');
    const L = E.live(s, m); assert.equal(F.apply(s, m, L), true); assert(Math.abs(L.bk) <= 0.06 && L.bo === 20); assert.equal(F.apply(s, m, { min: 5 }), false);
    s.ev = null; s.pv = null; E.fast(s); assert.equal(F.cur(s, E.next(s)), null, 'к новому матчу всё заново');
  }
}
{ const s = E.create('Динамо Киев'), m = E.next(s), o = E.opp(s, m), has = (x) => F.SAY.gold[2](F.ctx(s, { ...m, ...x }, o)); assert(!has({ k: 'nt', final: 1, e: 0 }), 'четвертьфинал сборных не финал'); assert(has({ k: 'nt', final: 1, e: 2 })); assert(has({ k: 'cu', final: 1 })); assert(!has({})); }
assert(seen.size > 8, 'фразы разные: ' + seen.size); console.log('career-dress ok', seen.size);
