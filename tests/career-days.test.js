// Дни между матчами и переходы в пути: дата идёт вперёд по дню, всё приходит вовремя, деньги и игроки не теряются.
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
let cards;
if (process.env.REAL) cards = JSON.parse(fs.readFileSync(process.env.REAL)).cards.map(([key, name, r, pos, club, lg, nat, born]) => ({ key, name, r, pos, club, lg, nat, born }));
else { const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')(); cards = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
  const cl = {}; cards.forEach((c) => { cl[c.club] = c.lg; }); Object.entries(cl).filter(([, l]) => Object.values(D.LEAGUES).some((x) => x.base === l)).forEach(([club, lg]) => { ['ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦП', 'ЦАП', 'ЛВ', 'ПВ', 'ФРВ', 'ФРВ'].forEach((pos, i) => cards.push({ key: `Т${club}${i}`, name: `Игрок ${club} ${i}`, r: 71 + (E.hash(club) % 13) + (i % 3), pos, club, lg, nat: '', born: 1994 + (i % 11) })); }); }
E.setWorld(...D.world(cards, DB));
const { W } = E;
const DAY = 864e5, st = { days: 0, gaps: 0, in: 0, out: 0, med: 0, bid: 0, ev: 0, up: 0, stops: 0, max: 0, news: 0 };
const uniq = (s) => { const I = s.sq.map((p) => p.i); assert.strictEqual(new Set(I).size, I.length, 'двойник в составе'); assert.strictEqual(new Set(s.xi).size, 11); assert.ok(s.xi.every((i) => E.by(s, i)), 'в основе все свои'); };
['Черноморец', 'Барселона', 'Клуб Брюгге', 'Байер'].filter((c) => W.C.get(c)).forEach((club) => {
  let s = E.create(club); s.nf = 1; E.camp(s); assert.strictEqual(E.daysLeft(s), 10, 'сборы перед сезоном'); assert.ok(E.open(s));
  for (let y = 0; y < 2; y++) {
    let last = 0; while (E.next(s)) {
      if (s.d) st.gaps++; let g = 0; while (s.d) {
        const d0 = E.day(s), m0 = E.now(s); assert.ok(++g < 60); assert.ok(['pre', 'rec', 'off', 'tr', 'hol'].includes(E.dayKind(s, d0)) || !s.step || d0 === s.d0, E.dayKind(s, d0)); const w = E.dayWorld(s, d0); if (w) assert.ok(w.m && w.m.length === 4 && W.C.get(w.m[0]) !== undefined);
        const b0 = s.bud, tg = (s.tg || []).slice(), L = E.dayOn(s); st.days++; assert.strictEqual(E.now(s), m0, 'матч не сдвинулся'); assert.strictEqual(E.day(s) - d0, DAY, 'ровно один день'); if (L.length) st.stops++;
        const med = (s.tg || []).find((x) => x.md === 2); L.forEach((x) => { if (x === 'bid') st.bid++; else if (x === 'ev') st.ev++; else if (x === 'med') st.med++; else if (Array.isArray(x)) st[x[0]]++; });
        const got = L.filter((x) => x[0] === 'out').reduce((a, x) => a + x[3], 0); assert.strictEqual(s.bud - b0, got, 'деньги приходят только с отъездом'); L.filter((x) => x[0] === 'in').forEach((x) => assert.ok(E.by(s, x[1]) && tg.some((q) => q.p && q.p.i === x[1])));
        if (med) { const b1 = s.bud, k = med.p.k, yes = Math.random() < 0.5, x = E.medic(s, med.p.i, yes); assert.ok(x); if (yes) assert.strictEqual(s.bud - b1, med.cut); else { assert.strictEqual(s.bud - b1, med.$); assert.notStrictEqual(E.clubOf(s, k), s.club); } }
        if (s.ev !== null) E.answer(s, 0) === false && E.answer(s, 1); if (s.pv && E.answerP(s, 1) === false) E.answerP(s, 0);
        if (E.open(s) && Math.random() < 0.2) { const x = E.scout(s)[0]; if (x) { const n = s.sq.length, b1 = s.bud, r = E.sign9(s, x.p.k, () => E.buy(s, x.p.k)); if (r) { assert.strictEqual(s.sq.length, n, 'до приезда его нет в команде'); assert.strictEqual(E.clubOf(s, x.p.k), s.club); assert.strictEqual(b1 - s.bud, r.way.$); } } }
        const B = E.bids(s)[0]; if (B && E.open(s) && Math.random() < 0.4) { const n = s.sq.length, x = E.sold9(s, B.i, B.c, B.$); if (x) { assert.strictEqual(s.sq.length, n); assert.ok(E.leaving(s, B.i) && !E.canSell(s, E.by(s, B.i)) && !E.bids(s).some((q) => q.i === B.i)); assert.strictEqual(E.sold9(s, B.i, B.c, 1), null, 'второй раз не продать'); } }
        uniq(s);
      }
      assert.ok(!(s.dq || []).length); E.arrive(s); const m = E.next(s), t = E.now(s); assert.ok(t >= last, 'время не идёт назад'); if (last) st.max = Math.max(st.max, (t - last) / DAY); last = t; const k = E.mark9(s), n0 = (s.msg || []).length; if (Math.random() < 0.3) { const x = E.search(s, { s: 'p' }, 40).find((q) => q.$ < s.bud); if (x && E.open(s)) E.sign9(s, x.p.k, () => E.buy(s, x.p.k)); }
      E.fast(s); E.spread(s, k); st.news += (s.dq || []).length; uniq(s); if (s.d) assert.strictEqual(E.day(s), t, 'после матча тот же день'); assert.ok(JSON.stringify(s).length < 50000); s = JSON.parse(JSON.stringify(s)); s.msg = s.msg || [];
    }
    E.nextSeason(s); assert.ok(!(s.tg || []).length && !s.d, 'лето закрывает все переходы'); E.camp(s); assert.strictEqual(E.daysLeft(s), 10); uniq(s);
  }
});
assert.ok(st.in > 5 && st.out > 3 && st.bid > 3 && st.ev > 10, JSON.stringify(st));
{ const s = E.create('Черноморец'); let t; while (s.step < E.mid(s)) { E.arrive(s); const k = E.mark9(s); E.fast(s); E.spread(s, k); } const jan = E.windows(s)[1][0]; if (s.d && s.d < jan) { assert.ok(!E.open(s), 'в декабре рынок закрыт'); while (s.d && s.d < jan) E.dayOn(s); assert.ok(E.open(s), 'в январе открыт'); } }
{ const s = E.create('Барселона'); E.camp(s); const k = E.shortlist(s, 'DF').find((q) => !E.known(s, q.p.k) && E.clubOf(s, q.p.k)); if (k) { assert.ok(E.spy(s, k.p.k)); E.dayOn(s); assert.ok(!E.known(s, k.p.k)); E.dayOn(s); assert.ok(E.known(s, k.p.k), 'скауты вернулись за два дня'); } }
console.log('дни и переходы: OK', JSON.stringify(st));
