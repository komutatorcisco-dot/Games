// Архив карьеры: победители всех турниров, «Золотой мяч», рекорды лиг, закончившие; старые карьеры не теряют своих чемпионов.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'), LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB)); const H = require('../js/careerhist.js'), LG = Object.keys(D.LEAGUES);
const season = (s) => { let n = 0; while (!E.done(s) && n++ < 90) { E.fast(s); s.ev = null; s.pv = null; } assert.ok(E.done(s)); };
const s = E.create('Динамо Киев'); s.seed = 5; s.nf = 1; E.camp(s); s.wh = [[0, { ukr: 'Шахтёр' }, ['ПСЖ', '', '']]];
for (let y = 1; y <= 4; y++) {
  season(s); const W = H.winners(s), B = JSON.stringify(H.ballon(s)), mine = s.cups.filter((x) => x[1] === y).map((x) => x[0]), champ = E.place(s) === 1 && E.dv(s) === 1; /* клуб мог вылететь и выиграть вторую лигу */ assert.strictEqual(JSON.stringify(H.ballon(s)), B);
  LG.forEach((l) => { assert.ok(W.ch[l] && W.cu[l], l); assert.strictEqual(E.W.C.get(W.ch[l]).lg, l); }); assert.ok(W.eu.every(Boolean));
  assert.strictEqual(W.ch.ukr === s.club, champ); assert.strictEqual(W.cu.ukr === s.club, mine.includes('cu')); if (y > 1) assert.strictEqual(W.su[1] === s.club, mine.includes('sc'));
  E.nextSeason(s); s.ev = null; const a = s.ar.w[s.ar.w.length - 1]; assert.strictEqual(a[0], y); assert.deepStrictEqual(a[1], W.ch); assert.deepStrictEqual(a[2], W.eu); assert.ok(s.ar.b[y - 1][1].length === JSON.parse(B).length);
  const O = new Set(((s.ar.o[s.ar.o.length - 1] || [0, []])[1]).filter((x) => x[0]).map((x) => x[0])); ['Реал Мадрид', 'Шахтёр', 'Бенфика'].forEach((c) => E.keysOf(s, c).forEach((k) => assert.ok(!O.has(k), 'закончивший не остаётся в составе'))); E.camp(s);
}
assert.strictEqual(s.ar.w.length, 5, 'прежние чемпионы перешли в архив'); assert.deepStrictEqual(H.hist(s, 'ch:ukr').map((x) => x[0]), [4, 3, 2, 1, 0]); assert.strictEqual(H.titles(s, 'lch').reduce((a, x) => a + x[1], 0), 5);
LG.forEach((l) => { const R = s.ar.rc[l]; assert.ok(R.p[0] > 40 && R.f[0] > 25 && R.g[0] > 7, l); });
assert.strictEqual(H.REAL.length, 70); H.REAL.forEach((x, i) => assert.ok(!i || H.REAL[i - 1][0] === x[0] + (x[0] === 2019 ? 2 : 1))); assert.strictEqual(H.balls({}, '', 'Лионель Месси'), 8); assert.strictEqual(H.balls({}, '', 'Криштиану Роналду'), 5);
assert.ok(JSON.stringify(s.ar).length < 12000); console.log('career hist ok');
