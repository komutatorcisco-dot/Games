require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
global.CareerEng = E; global.CareerMoments = require('../js/careermoments.js'); global.CareerField = require('../js/careerfield.js');
const H = require('../js/careerchron.js'), s = E.create('ЛНЗ'); s.nf = 1; let big = 0;
for (let y = 0; y < 3; y++) {
  let n = 0; while (E.next(s)) { assert.ok(E.fast(s)); s.ev = s.pv = null; n++; const L = H.list(s, s.season), m = L[L.length - 1], l = s.last; assert.strictEqual(L.length, n);
    assert.ok(m.id === l.id && m.res === l.res && m.sc.join() === l.sc.join() && m.k === l.k && m.home === (l.home ? 1 : 0)); assert.deepStrictEqual(m.rt.map((x) => [x.i, x.v, x.g, x.a]), l.rt); assert.strictEqual(m.goals.length, l.sc[0] + l.sc[1]); assert.strictEqual(m.goals.filter((g) => !g.side).length, l.sc[0]); assert.ok(m.goals.every((g) => g.t || g.side), 'автор назван');
    assert.ok(l.st.xg, 'поле работает'); { [0, 1].forEach((i) => { assert.strictEqual(m.shots.filter((x) => x.side === i && x.k === 'goal').length, l.sc[i], 'голы на карте'); assert.strictEqual(m.shots.filter((x) => x.side === i).length, l.st.sh[i], 'ударов столько же, сколько в цифрах'); const q = m.shots.filter((x) => x.side === i).reduce((a, x) => a + x.xg, 0); assert.ok(Math.abs(q - l.st.xg[i]) < 0.35, `xG ${q} ${l.st.xg[i]}`); }); assert.ok(m.shots.every((x) => x.d >= 0 && x.d < 60 && x.x >= 0 && x.x <= 68)); assert.deepStrictEqual(m.st.xg, l.st.xg); } }
  const w = s.tbl[s.club].slice(), g = E.thOf(s).filter((x) => x[5] === s.season && x[7]).length, was = s.season, q0 = H.now(s); assert.ok(q0.m, 'главный матч'); assert.ok(H.read(q0.m[0], q0.m[1]).rt.every((x) => x.t !== 'Игрок')); big = Math.max(big, JSON.stringify(s.ma).length); E.nextSeason(s);
  const q = H.get(s, was); assert.ok(q && q.d[0] === w[1] && q.d[3] === w[4], 'таблица сезона'); assert.strictEqual(q.T[q.p - 1][0], q.c); assert.ok(q.M.length >= Math.min(24, g)); assert.ok(q.Q.length > 10 && q.Q.every((x) => x[0])); assert.strictEqual(H.list(s, was).length, n, 'прошлый сезон с разборами'); if (y) assert.strictEqual(H.list(s, was - 1).length, 0, 'позапрошлый без них'); assert.strictEqual(H.list(s, s.season).length, 0);
}
assert.deepStrictEqual(H.seasons(s), [1, 2, 3]); const c = JSON.stringify(s.ch9).length / 3; assert.ok(big < 17000, `матчи сезона ${big}`); assert.ok(c < 5000, `страница сезона ${c}`); if (process.env.V) console.log(big, c, JSON.stringify(s).length);
console.log('career: летопись и архив ok');
