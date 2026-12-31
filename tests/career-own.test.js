// Карьера: свой клуб — вторые лиги шести стран, повышение, соседние сохранения и настоящий мир не трогаем
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const W = E.W, snap = () => JSON.stringify([W.O, W.OH, W.A, [...W.P.keys()].filter((k) => !k.startsWith('Y:')).length, W.C.size, [...W.C.values()].map((c) => [c.id, c.lg, c.dv, Math.round(c.s0 * 100), c.ks0.length])]), S0 = snap();
const play = (s) => { for (let g = 0; g < 160 && E.next(s); g++) { E.fast(s); s.ev = null; s.pv = null; } };

assert.ok(E.myBad('') && E.myBad('7') && E.myBad('constructor') && E.myBad('барселона') && E.myBad('Украина')); assert.strictEqual(E.myBad('Старики Джексоны'), '');
for (const lg of ['ukr', 'epl', 'lal', 'ser', 'bun', 'li1']) {
  const n0 = W.B[lg].length, S = [0, 1, 2].map((l) => { const s = E.create('Старики ФК', { n: 'Старики ФК', lg, l }); assert.strictEqual(W.B[lg].length, n0, 'в лиге столько же команд'); assert.ok(E.own('Старики ФК', s).includes('Старики ФК')); assert.ok(s.my.o && !E.own('Старики ФК', s).includes(s.my.o)); assert.strictEqual(E.dvOf(s, s.club), 2); assert.ok(s.sq.length >= 18 && s.xi.length === 11 && s.nf); const Z = s.sq.filter((p) => String(p.k).startsWith("Z:")); assert.strictEqual(new Set(Z.map((p) => p.t)).size, Z.length); return [E.power(s).all, s.bud, E.rank(s.club, s), s.goal, E.purse ? 1 : 0]; });
  console.log(lg, n0, JSON.stringify(S)); assert.ok(S[0][0] <= S[1][0] && S[2][1] > S[1][1]); assert.strictEqual(S[0][2], n0, 'с нуля — последний по силе');
}
E.own9(null); assert.strictEqual(snap(), S0, 'мир вернулся как был');

// три сезона подряд, рядом живёт обычная карьера: клубы не путаются
const my = E.create('Старики ФК', { n: 'Старики ФК', lg: 'ukr', l: 2 }), other = E.create('Черноморец'); assert.ok(!W.C.has('Старики ФК'));
for (let y = 0; y < 3; y++) {
  E.own9(my.my); play(my); const T = Object.keys(my.tbl); assert.ok(T.includes('Старики ФК')); assert.ok(!T.includes(my.my.o)); assert.ok(JSON.stringify(my).length < 135000, 'сохранение ' + JSON.stringify(my).length);
  if (y < 1) { E.own9(other.my); play(other); assert.ok(!JSON.stringify(other).includes('Старики ФК')); E.own9(my.my); }
  console.log('сезон', my.season, 'лига', E.dvOf(my, my.club), 'место', E.table(my).findIndex(([c]) => c === my.club) + 1, 'из', T.length); E.nextSeason(my);
}
const cp = JSON.parse(JSON.stringify(my)); E.own9(null); E.own9(cp.my); assert.strictEqual(E.power(cp).all, E.power(my).all);
E.own9(null); E.create('Динамо Киев'); assert.strictEqual(W.A.join(), JSON.parse(S0)[2].join()); console.log('свой клуб: ок');
