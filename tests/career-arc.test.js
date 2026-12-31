// Длинные истории: каждый сюжет проходится до конца любым путём, слова без дыр, задачи считаются, сохранение не пухнет.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
global.CareerEng = E; global.CareerLife = require('../js/careerlife.js'); const X = require('../js/careerarc.js');
const bad = (t) => /[{}]|undefined|null|NaN|\[object/.test(t);
// карта глав: все переходы существуют, в каждую главу можно попасть
Object.entries(X.T).forEach(([k, S]) => { const seen = new Set(), go = (n) => { if (typeof n === 'function') return Object.keys(S.N).filter((q) => String(n).includes(`'${q}'`)).forEach(go); assert.ok(S.N[n], `${k}: нет главы ${n}`); if (seen.has(n)) return; seen.add(n); const N = S.N[n]; if (N.ch) { assert.ok(N.ch.length && N.ch.length < 4); N.ch.forEach((c) => { assert.strictEqual(c.length, 5, k + n); go(c[3]); }); } if (N.go) { go(N.y); go(N.no); } }; go(S.st); assert.deepStrictEqual(Object.keys(S.N).filter((n) => !seen.has(n)), [], `${k}: недостижимые главы`); });
let begun = 0, ended = {}, kinds = new Set(), max = 0, seasons = 0;
for (let z = 0; z < 6; z++) { const s = E.create(z % 2 ? 'Черноморец' : 'ЛНЗ'); s.nf = 1; E.camp(s);
  for (let y = 0; y < 2; y++) { while (E.next(s)) { s.ev = s.pv = null; if (!E.fast(s)) break; assert.ok(X.list(s).length <= 2); X.list(s).slice().forEach((A) => { kinds.add(A.k); const N = X.node(A); assert.ok(N, A.k + A.n); if (A.q) { const t = X.fill(s, A, N.x[A.v]); assert.ok(!bad(t), t); N.ch.forEach((c) => [c[0], c[1], c[4]].forEach((q) => assert.ok(!bad(X.fill(s, A, q)), String(q)))); if (Math.random() < 0.8) { const r = X.pick(s, A, Math.floor(Math.random() * N.ch.length)); assert.ok(r && !bad(r.t) && !bad(r.end)); r.f.forEach((q) => assert.ok(q[0] && !bad(q[0]) && Number.isFinite(q[1]))); } } else { const g = X.goal(s, A); assert.ok(g && !bad(g.t)); if (g.n) assert.ok(g.n[2] >= 0); } X.past(s, A).forEach((q) => q.slice(1).forEach((t) => assert.ok(!bad(t)))); }); s.sq.forEach((p) => assert.ok(p.h >= 0 && p.h <= 100)); }
    const e = X.ended(s, s.season); e.forEach((q) => { ended[q[0]] = (ended[q[0]] || 0) + 1; assert.ok(!bad(q[2]), q[2]); }); begun += e.length; seasons++; E.summary(s); E.nextSeason(s); assert.deepStrictEqual(X.list(s), []); assert.ok(E.next(s)); max = Math.max(max, JSON.stringify(s.az).length); } }
assert.ok(begun / seasons >= 1.5 && begun / seasons <= 7, `историй за сезон: ${begun / seasons}`); assert.ok(kinds.size >= 5, [...kinds].join()); assert.ok(max < 6000, `размер ${max}`);
// прощание: ветеран уходит летом
{ const s = E.create('ЛНЗ'); s.nf = 1; E.camp(s); const p = s.sq.find((q) => !q.ln && q.k && q.p !== 'GK'); p.bye = s.season; s.az = { on: [], done: [], u: {}, l: 0 }; X.year(s); assert.ok(!E.by(s, p.i)); }
console.log('истории: OK, за сезон', (begun / seasons).toFixed(1), JSON.stringify(ended), max);
