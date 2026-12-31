// Жизнь клуба: штаб, план, сборы, наставники, перехваты, обещания, пресса, соперник, отношения со спонсорами.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'), F = require('../js/careerlife.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const seen = {}, one = (k) => { seen[k] = (seen[k] || 0) + 1; }, clubs = ['Динамо Киев', 'Реал Мадрид', 'Черноморец'];
const same = (s) => { assert.ok(Number.isFinite(s.bud) && Number.isInteger(s.bud), `касса ${s.bud}`); assert.strictEqual(new Set(s.sq.map((p) => p.i)).size, s.sq.length); assert.ok(s.mor >= 10 && s.mor <= 100); s.sq.forEach((p) => assert.ok(p.h >= 0 && p.h <= 100 && Number.isFinite(p.r) && Number.isFinite(p.x), p.t)); Object.keys(s.spo || {}).forEach((k) => { const v = F.rel(s, k); assert.ok(v > 0 && v <= 100); }); };
const plan = [[0, 0], [0, 0]];
const run = (c, ci) => {
  let s = E.create(c); s.seed = 40 + ci; s.nf = 1; E.camp(s); s.bud += 3000;
  // штаб: три кандидата, найм стоит денег, зарплата платится, скамейка кандидатов не даёт того же человека
  Object.keys(F.ROLE).forEach((k) => { const L = F.stCand(s, k); assert.strictEqual(L.length, 3); L.forEach((x) => assert.ok(x.n >= 1 && x.n <= 5 && x.$ > 0 && x.t.includes(' '))); const b = s.bud; assert.ok(F.stHire(s, k, 1)); assert.strictEqual(s.bud, b - L[1].fee); }); assert.ok(F.stBill(s) < E.inc(s) * 0.12, 'штаб не разоряет');
  E.spFree(s).forEach((k) => E.spSign(s, k, E.spOffers(s, k)[0].b)); const am = s.sq.find((p) => !p.ln && !p.lo && s.xi.includes(p.i)).i; assert.ok(F.amb(s, 'kit', am)); assert.ok(!F.amb(s, 'boot', am)); assert.ok(F.cmOn(s) && F.camp(s, 'ball') && !F.cmOn(s));
  const o9 = F.mnOld(s)[0], y9 = F.mnYng(s)[0]; if (o9 && y9) { assert.ok(F.mentor(s, o9.i, y9.i)); assert.ok(!F.mentor(s, o9.i, y9.i)); one('mn'); }
  for (let y = 0; y < 3; y++) {
    while (E.next(s)) {
      let g = 0; while (s.d && g++ < 90) {
        s.bud = Math.max(s.bud, 8000); /* покупаем часто, иначе перехват не встретить */ if (E.open(s) && Math.random() < 0.12 && E.spots(s) > 0) { const x = E.scout(s)[0]; if (x) E.sign9(s, x.p.k, () => E.buy(s, x.p.k)); }
        E.dayOn(s); const q = F.pend(s); if (q && !q.r && Math.random() < 0.8) { one(q.k); const n = s.sq.length, b = s.bud, w = E.wbud(s), tg = (s.tg || []).find((x) => x.p && x.p.i === q.i), pay = tg && tg.$, i = Math.floor(Math.random() * (q.k === 'press' || q.k === 'hj' ? 3 : 2)), r = F.reply(s, i); if (r) { assert.ok(r.t); assert.strictEqual(F.reply(s, 0), null, 'дважды не отвечаем'); if (q.k === 'hj') { if (r.ok) assert.strictEqual(s.bud, i ? b : b - q.$); else { one('lost'); assert.strictEqual(s.bud, b + pay); assert.ok(E.wbud(s) >= w, 'место в зарплатном бюджете вернулось'); assert.ok(!(s.tg || []).includes(tg)); assert.strictEqual(E.clubOf(s, tg.p.k), q.c); } } assert.strictEqual(s.sq.length, n); } }
        s.ev = null; s.pv = null; same(s);
      }
      const m = E.next(s); if (!m) break; const o = E.opp(s, m); if (y === 1) { const V = F.planV(s, o); assert.strictEqual(V.length, 3); assert.deepStrictEqual(V.map((x) => x.rank).sort(), [0, 1, 2]); assert.ok(V.filter((x) => x.see).length >= 1); const W = { side: 'wing', mid: 'mid' }, on = V.filter((x) => W[x.k]).sort((p, q) => p.rank - q.rank), q9 = (k) => { E.setTk(s, W[k]); const v = E.rates(s, { ...o, dy: -9, read11: '' }, m.home, s.tac)[0]; low = low || v <= 0.2; return v / E.TK[W[k]][4]; }; let low = false; /* против гиганта оба плана упираются в нижний предел 0,2, сравнивать нечего */ const q0 = q9(on[0].k), q1 = q9(on[1].k); assert.ok(low || q1 <= q0); E.setTk(s, W[on[0].k]); }
      const M = E.mark9(s); E.fast(s); E.spread(s, M); if (y === 1 && s.last.lf.pl) one('pl'); if (s.last.lf.pm) one('pm'); if (s.last.lf.rv) one('rv'); if (s.last.lf.mn) one('mnok'); same(s); s = JSON.parse(JSON.stringify(s)); assert.ok(JSON.stringify(s).length < 135000, 'сохранение не распухает');
    }
    E.nextSeason(s); s.ev = null; E.camp(s); if (F.styFree(s)) assert.ok(F.style(s, F.has(s, 'wall') ? 'fire' : 'wall')); (s.lf.rn || []).slice().forEach((x) => { one('rn'); const b = E.kassa(s); assert.ok(F.renew(s, x.k)); assert.strictEqual(E.kassa(s), Math.round(b + x.now)); }); E.spFree(s).forEach((k) => E.spSign(s, k, E.spOffers(s, k)[0].b)); same(s);
  }
};
clubs.forEach(run);
// перехват — редкий случай: доигрываем, пока он не встретится
for (let n = 3; n < 9 && !seen.hj; n++) run(clubs[n % 3], n);
['chat', 'press', 'prom', 'hj', 'rv', 'mn', 'rn'].forEach((k) => assert.ok(seen[k] > 0, `ни разу: ${k} ${JSON.stringify(seen)}`));
{ const n = { early: 0, late: 0, long: 0, norm: 0 }; E.W.P.forEach((p) => { n[F.typeOf(p)]++; }); assert.ok(n.early && n.late && n.long && n.norm > n.long); }
// старое сохранение без новой части и сборная живут как раньше
{ const s = E.create('Барселона'); delete s.lf; E.camp(s); while (s.d) E.dayOn(s); E.fast(s); assert.ok(s.lf); }
console.log('career: жизнь клуба ok', JSON.stringify(seen));
