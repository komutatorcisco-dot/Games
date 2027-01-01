'use strict';
// подсказка на рынке: до восьми человек на место, за любые деньги и отдельно по карману, рейтинг виден вилкой
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
let all = 0, sure = 0, worse = 0, n = 0, rich = 0;
['Дженоа', 'Фулхэм', 'Черноморец', 'Реал Мадрид'].forEach((c) => {
  const s = E.create(c); E.camp(s); E.spotsV(s).forEach((x) => { const L = E.picks9(s, x.c, x.v); n++; assert.ok(L.length <= 8); assert.strictEqual(new Set(L.map((y) => y.p.k)).size, L.length, 'без повторов');
    L.forEach((y) => { all++; if (y.t === 'low') assert.ok(y.$ <= s.bud, 'по карману'); else if (y.$ > s.bud) rich++; assert.ok(E.off(y.p, x.c) === 0 || E.off(y.p, x.c) < 4, 'его место'); assert.notStrictEqual(E.clubOf(s, y.p.k), c); const r = E.seeR(s, y.p); if (r[0] === r[1]) sure++; if (y.t === 'now' && E.nowR(s, y.p) < x.v) worse++; }); }); });
console.log(`мест ${n}, подсказок ${all}, с точным рейтингом ${sure}, слабее нашего ${worse}`);
assert.ok(all > n * 2, 'подсказок хватает'); assert.ok(sure < all * 0.5, 'рейтинг не раскрыт заранее');
assert.ok(rich > 10, 'дорогих тоже видно'); { const s = E.create('Дженоа'), A = E.search(s, { c: 'ЦЗ', rich: 1 }, 1e5), B = E.search(s, { c: 'ЦЗ' }, 1e5); assert.ok(A.length > B.length, 'без бюджета видно больше'); const Z = E.search(s, { rich: 1, any: 1 }, 1e5), Y = E.search(s, { rich: 1 }, 1e5), top = (L) => Math.max(...L.map((x) => E.nowR(s, x.p))); assert.ok(Z.length > Y.length && top(Z) > top(Y) + 3, 'звёзды видны маленькому клубу'); const all = (q) => E.search(s, { rich: 1, any: 1, ...q }, 1e5), ck = (q, ok) => { const L = all(q); assert.ok(L.length && L.length < Z.length && L.every((x) => ok(x.p, x.$)), 'фильтр ' + JSON.stringify(q)); }; ck({ r0: 70, r1: 74 }, (p) => { const r = E.seeR(s, p); return r[1] >= 70 && r[0] <= 74; }); ck({ ps: 4 }, (p) => E.ageOf(s, p) <= 28 && E.starP(s, E.seeP(s, p)[0]) >= 4); ck({ m1: 5000 }, (p, $) => $ <= 5000); ck({ ct: 1 }, (p) => E.clubOf(s, p.k)); ck({ lg: 'fa' }, (p) => !E.clubOf(s, p.k)); ck({ a0: 22, a1: 26 }, (p) => E.ageOf(s, p) > 21 && E.ageOf(s, p) < 27); { const L = all({ s: '$u' }); assert.ok(L[0].$ <= L[L.length - 1].$); } assert.ok(B.every((x) => x.$ <= s.bud)); }
console.log('career-picks ok');
