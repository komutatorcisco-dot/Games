'use strict';
// лента всех переходов мира: последние, самые дорогие, фильтр лиги, прошлый сезон помнит дорогие сделки
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const s = E.create('Хетафе'); s.nf = 1; E.camp(s); for (let i = 0; i < 60 && s.qm; i++) { s.ev = null; s.pv = null; if (s.d) E.dayOn(s); else { const k = E.mark9(s); E.fast(s); E.spread(s, k); } } const A = E.world9(s, 0), B = E.world9(s, 1), lg = E.lgOf(s);
assert.ok(A.length > 200 && A.length === B.length); A.slice(1).forEach((x, i) => assert.ok(x[8] <= A[i][8])); B.slice(1).forEach((x, i) => assert.ok(x[4] <= B[i][4]));
assert.ok(new Set(A.map((x) => x[8])).size > 15, 'сделки идут всё лето, а не в один день'); assert.ok(A.every((x) => x[8] <= E.day(s) && x[8] >= E.windows(s)[0][0] - 864e5));
E.world9(s, 0, lg).forEach((x) => assert.ok([x[2], x[3]].some((c) => (E.W.C.get(c) || {}).lg === lg)));
const p = s.sq.find((q) => q.k && !q.ln); E.log9(s, p, 'Реал Мадрид', s.club, 900, 'b'); const me = E.world9(s, 0).find((x) => x[0] === p.k && x[7]); assert.ok(me && me[8] === Math.floor(E.day(s) / 864e5) * 864e5, 'наша сделка тоже в ленте');
const t0 = B[0]; E.nextSeason(s); assert.ok(E.worldY(s).includes(1)); const C = E.world9(s, 1, '', 1); assert.ok(C.some((x) => x[0] === t0[0]), 'самая дорогая сделка прошлого сезона на месте'); assert.ok(C.length >= A.length, 'прошлый сезон помним целиком'); JSON.parse(JSON.stringify(s));
console.log('career-world ok', A.length, C.length);
