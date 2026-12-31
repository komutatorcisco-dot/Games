'use strict';
// голы и передачи расходятся по команде: один игрок не тянет всё, полузащита и крайние защитники тоже участвуют
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
global.CareerEng = E; global.CareerMoments = require('../js/careermoments.js'); global.CareerField = require('../js/careerfield.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const T = { g: 0, m: 0, top: 0, as: 0, mf: 0, df: 0, dfa: 0, n: 0 };
['Хетафе', 'Сассуоло', 'Черноморец', 'Эвертон'].forEach((c) => {
  const s = E.create(c), S0 = Math.round(E.W.C.get(c).s0); s.nf = 1; /* в тестовом мире нет звёзд: основа не слабее настоящей силы клуба */ s.sq.forEach((p) => { if (s.xi.includes(p.i) && p.r < S0) { p.r = S0; p.pt = Math.max(p.pt, S0); } }); let q = 0; while (E.next(s) && q++ < 90) { E.fast(s); s.ev = s.pv = null; }
  const L = s.sq.filter((p) => p.gm), sum = (f, A = L) => A.reduce((a, p) => a + f(p), 0), G = sum((p) => p.g), line = (l) => L.filter((p) => p.p === l); assert.ok(G > 10, c);
  T.n++; T.g += s.tbl[c][4]; T.m += s.tbl[c][0]; T.top += Math.max(...L.map((p) => p.g + p.a)) / G; T.as += Math.max(...L.map((p) => p.a)) / G; T.mf += sum((p) => p.g + p.a, line('MF')) / G; T.dfa += sum((p) => p.a, line('DF')); T.df += sum((p) => p.g, line('DF'));
});
const top = T.top / T.n, as = T.as / T.n, mf = T.mf / T.n; console.log('гол+пас лучшего', top.toFixed(2), 'передачи лучшего', as.toFixed(2), 'полузащита', mf.toFixed(2), 'защита', T.df, T.dfa, 'голов за матч', (T.g / T.m).toFixed(2));
assert.ok(top < 0.5, 'один игрок не участвует в половине голов: ' + top); assert.ok(as < 0.28, 'передачи не у одного: ' + as); assert.ok(mf > 0.25, 'полузащита участвует: ' + mf); assert.ok(T.df > 3 && T.dfa > 2, 'защитники тоже'); assert.ok(T.g / T.m > 0.6 && T.g / T.m < 2.6);
console.log('career-spread ok');
