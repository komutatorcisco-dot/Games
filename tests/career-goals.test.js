'use strict';
// у лиги есть бомбардиры как в жизни: лучший за сезон забивает двадцать с лишним, пятый заметно меньше
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const T = [], O = [], N = 6;
for (let k = 0; k < N; k++) {
  const s = E.create('Фулхэм'); s.nf = 1; let c = 0; while (c++ < 90 && s.step < 37) { if (s.pv) E.answerP(s, 0); if (s.ev !== null && E.answer(s, 0) === false) E.answer(s, 1); if (s.bid) E.reply(s, 0); E.auto(s); if (!E.fast(s)) break; }
  const g = (q) => E.stat(s, q).map((x) => x.g).sort((a, b) => b - a), a = g('lg:epl:1'), b = g(E.statKeys(s, 'Бавария')[0]); T.push([a[0], a[4]]); O.push([b[0], b[4]]);
}
const av = (L, i) => L.reduce((q, x) => q + x[i], 0) / N;
console.log('бомбардиры: Англия', av(T, 0).toFixed(1), av(T, 1).toFixed(1), 'Германия', av(O, 0).toFixed(1), av(O, 1).toFixed(1));
[T, O].forEach((L) => { assert.ok(av(L, 0) > 19 && av(L, 0) < 37, 'лучший бомбардир'); assert.ok(av(L, 1) < av(L, 0) - 3, 'остальные отстают'); });
console.log('career-goals ok');
