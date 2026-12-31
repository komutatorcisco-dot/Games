// Судьбы бывших и рост тех, кто годами играет сильно.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
global.CareerEng = E; const X = require('../js/careerex.js');
// ---------- бывшие ----------
{ const s = E.create('Шахтёр'); s.nf = 1; E.camp(s); assert.deepStrictEqual(X.list(s), []); assert.strictEqual(X.write(s), null, 'писать некому');
  const A = s.sq.filter((p) => p.k && !p.ln && E.W.P.has(p.k)).slice(0, 3), to = E.clubs(s).map((c) => c.id || c).filter((c) => c !== s.club)[0]; assert.ok(A.length === 3 && to);
  A.forEach((p) => { p.tm = 40; p.tg = 7; E.log9(s, p, s.club, to, 500, 'b'); s.sq = s.sq.filter((q) => q !== p); s.mv[p.k] = to; }); s.cap = s.sq[0].i; E.auto(s);
  const L = X.list(s); assert.strictEqual(L.length, 3); const x = L.find((q) => q.k === A[0].k); assert.strictEqual(x.c, to); assert.strictEqual(x.r0, A[0].r); assert.strictEqual(x.gm, 40); assert.strictEqual(E.looks(s, x.k), E.LOOK, 'своего бывшего знаем');
  for (let i = 0; i < 14; i++) { s.ev = s.pv = null; assert.ok(E.fast(s), "матч " + i); } s.xr[A[0].k][0] = 50; const T = new Set(); for (let i = 0; i < 60; i++) { s.xw = []; const w = X.write(s); assert.ok(w); T.add(w.m); const m = s.msg[0]; assert.ok(m.t === 'ex' && !/\{|undefined|null|NaN/.test(m.x), m.x); } assert.ok(T.size > 1, [...T].join()); assert.ok(!E.isW(s.msg[0]));
  const U = X.by(s, A[1].k).us; s.last = { op: [[A[1].k, A[1].t, 'FW', 8, 2, 80]], res: 'l', sc: [0, 2], id: to }; X.match(s); assert.deepStrictEqual(s.last.ex, [[A[1].k, 2]]); assert.strictEqual(X.by(s, A[1].k).us, U + 2); assert.ok(/2 гола/.test(s.msg[0].x));
  // вернулся — из списка ушёл
  s.mv[A[0].k] = s.club; s.sq.push(A[0]); E.log9(s, A[0], to, s.club, 500, 'b'); assert.ok(!X.by(s, A[0].k)); s.sq.pop();
  while (E.next(s)) { if (!E.fast(s)) break; s.ev = s.pv = null; } E.summary(s); E.nextSeason(s); assert.ok(s.msg.length <= 25 && JSON.stringify(s).length < 135000); X.list(s).forEach((q) => assert.ok(Number.isFinite(q.r)));
}
// ---------- рост выше потолка ----------
function life(v, g, past, r0) { const s = E.create('ЛНЗ'); s.nf = 1; s.season = 7; const p = s.sq.find((q) => q.p === 'FW' && !q.ln); p.y = 2026 + 6 - 25; p.r = p.pt = p.p0 = p.r0 = r0; p.lu = 3; p.bk = 3; p.br = 600; p.sh = past.map((x, i) => [i + 2, 'ЛНЗ', 46, g, 8, x]);
  for (let y = 0; y < 3; y++) { for (let i = 0; i < 36; i++) { p.lr = v + (i % 2 ? 0.4 : -0.4); p.gm++; p.rs += p.lr; s.step = Math.min(i, 29); E.week9(s, new Set([p.i])); assert.ok((p.br || 0) <= E.BRK(p) * 3 + 0.01); } p.g = g; const q = E.seasonR(s).find((x) => x[0] === p); if (q) { p.r = q[2]; if (q[3] === 2) p.lj = s.season; p.pt = Math.max(p.pt, p.r); } p.sh.push([s.season, 'ЛНЗ', p.gm, g, 8, p.rs / p.gm]); p.gm = p.rs = p.g = 0; p.r0 = p.r; s.season++; } return p.r - r0; }
const top = Array.from({ length: 12 }, () => life(7.62, 30, [7.6, 7.6, 7.7, 7.6, 7.6], 78)), mid = Array.from({ length: 6 }, () => life(6.9, 6, [6.9, 6.8, 7, 6.9, 6.8], 78));
assert.ok(top.every((x) => x >= 3 && x <= 11), `пять сильных сезонов не проходят даром: ${top}`); assert.ok(new Set(top).size > 1, 'у каждого по-своему'); assert.ok(mid.every((x) => x <= 1), `середняк в потолке остаётся: ${mid}`);
console.log('бывшие и рост: OK', top.join(' '), '|', mid.join(' '));
