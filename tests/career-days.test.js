// Дни между матчами и переходы в пути: дата идёт вперёд по дню, всё приходит вовремя, деньги и игроки не теряются.
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
let cards;
if (process.env.REAL) cards = JSON.parse(fs.readFileSync(process.env.REAL)).cards.map(([key, name, r, pos, club, lg, nat, born]) => ({ key, name, r, pos, club, lg, nat, born }));
else { const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')(); cards = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
  const cl = {}; cards.forEach((c) => { cl[c.club] = c.lg; }); Object.entries(cl).filter(([, l]) => Object.values(D.LEAGUES).some((x) => x.base === l)).forEach(([club, lg]) => { ['ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦП', 'ЦАП', 'ЛВ', 'ПВ', 'ФРВ', 'ФРВ'].forEach((pos, i) => cards.push({ key: `Т${club}${i}`, name: `Игрок ${club} ${i}`, r: 71 + (E.hash(club) % 13) + (i % 3), pos, club, lg, nat: '', born: 1994 + (i % 11) })); }); }
E.setWorld(...D.world(cards, DB));
const { W } = E;
const DAY = 864e5, st = { days: 0, gaps: 0, in: 0, out: 0, med: 0, bid: 0, ev: 0, up: 0, stops: 0, max: 0, news: 0, pre: 0, preo: 0, sum: 0 };
const uniq = (s) => { const I = s.sq.map((p) => p.i); assert.strictEqual(new Set(I).size, I.length, 'двойник в составе'); assert.strictEqual(new Set(s.xi).size, 11); assert.ok(s.xi.every((i) => E.by(s, i)), 'в основе все свои'); };
['Черноморец', 'Барселона', 'Клуб Брюгге', 'Байер'].filter((c) => W.C.get(c)).forEach((club) => {
  let s = E.create(club); s.nf = 1; E.camp(s); assert.strictEqual(E.daysLeft(s), 10, 'сборы перед сезоном'); assert.ok(E.open(s));
  for (let y = 0; y < 2; y++) {
    let last = 0; while (E.next(s)) {
      if (s.d) st.gaps++; let g = 0; while (s.d) {
        const d0 = E.day(s), m0 = E.now(s); assert.ok(++g < 60); assert.ok(['pre', 'rec', 'off', 'tr', 'hol'].includes(E.dayKind(s, d0)) || !s.step || d0 === s.d0, E.dayKind(s, d0)); const w = E.dayWorld(s, d0); if (w) assert.ok(w.m && w.m.length === 4 && W.C.get(w.m[0]) !== undefined);
        const b0 = s.bud, tg = (s.tg || []).slice(), L = E.dayOn(s); st.days++; assert.strictEqual(E.now(s), m0, 'матч не сдвинулся'); assert.strictEqual(E.day(s) - d0, DAY, 'ровно один день'); if (L.length) st.stops++;
        const med = (s.tg || []).find((x) => x.md === 2); L.forEach((x) => { if (x === 'bid') st.bid++; else if (x === 'ev') st.ev++; else if (x === 'med') st.med++; else if (Array.isArray(x)) { st[x[0]]++; assert.ok(E.open(s) || (tg.find((q) => (q.p ? q.p.i : 0) === x[1]) || {}).hold === undefined, 'переезд только в открытое окно'); } });
        const got = L.filter((x) => x[0] === 'out').reduce((a, x) => a + x[3], 0); assert.strictEqual(s.bud - b0, got, 'деньги приходят только с отъездом'); L.filter((x) => x[0] === 'in').forEach((x) => assert.ok(E.by(s, x[1]) && tg.some((q) => q.p && q.p.i === x[1])));
        if (med) { const b1 = s.bud, k = med.p.k, yes = Math.random() < 0.5, x = E.medic(s, med.p.i, yes); assert.ok(x); if (yes) assert.strictEqual(s.bud - b1, med.cut); else { assert.strictEqual(s.bud - b1, med.$); assert.notStrictEqual(E.clubOf(s, k), s.club); } }
        if (s.ev !== null) E.answer(s, 0) === false && E.answer(s, 1); if (s.pv && E.answerP(s, 1) === false) E.answerP(s, 0);
        if (Math.random() < (E.open(s) ? 0.2 : 0.02)) { const x = E.scout(s)[0]; if (x) { const n = s.sq.length, b1 = s.bud, r = E.sign9(s, x.p.k, () => E.buy(s, x.p.k)); if (r) { assert.strictEqual(s.sq.length, n, 'до приезда его нет в команде'); if (E.shut(s) && !r.way.hold) assert.ok(E.clubOf(s, x.p.k) === s.club, 'свободный агент сразу наш'); if (r.way.hold) { st.pre++; assert.notStrictEqual(E.clubOf(s, x.p.k), s.club, 'до окна он в своём клубе'); assert.ok(E.held(s, x.p.k) && r.way.d > E.day(s) + DAY); assert.strictEqual(E.sign9(s, x.p.k, () => E.buy(s, x.p.k)), null, 'дважды не купить'); } else assert.strictEqual(E.clubOf(s, x.p.k), s.club); assert.strictEqual(b1 - s.bud, r.way.$); } } }
        const B = E.bids(s)[0]; if (B && Math.random() < 0.4) { const n = s.sq.length, x = E.sold9(s, B.i, B.c, B.$); if (x) { if (x.hold) st.preo++; assert.strictEqual(s.sq.length, n); assert.ok(E.leaving(s, B.i) && !E.canSell(s, E.by(s, B.i)) && !E.bids(s).some((q) => q.i === B.i)); assert.strictEqual(E.sold9(s, B.i, B.c, 1), null, 'второй раз не продать'); } }
        if (s.sc) { st.sc = (st.sc || 0) + 1; st.scs = st.scs || {}; st.scs[s.sc.k] = (st.scs[s.sc.k] || 0) + 1; assert.ok(s.sc.L.every((i) => E.by(s, i)), 'в сцене только свои'); if (Math.random() < 0.8) { const b8 = s.bud, x8 = E.scene(s, Math.floor(Math.random() * 2)); assert.ok(x8 && s.sc.r); assert.strictEqual(E.scene(s, 0), null, 'второй раз не ответить'); assert.strictEqual(s.bud, b8); } }
        uniq(s);
      }
      assert.ok(!(s.dq || []).length); E.arrive(s); const m = E.next(s), t = E.now(s); assert.ok(t >= last, 'время не идёт назад'); if (last) st.max = Math.max(st.max, (t - last) / DAY); last = t; const k = E.mark9(s), n0 = (s.msg || []).length; if (Math.random() < 0.3) { const x = E.search(s, { s: 'p' }, 40).find((q) => q.$ < s.bud); if (x && E.open(s)) E.sign9(s, x.p.k, () => E.buy(s, x.p.k)); }
      E.fast(s); E.spread(s, k); st.news += (s.dq || []).length; uniq(s); if (s.d) assert.strictEqual(E.day(s), t, 'после матча тот же день'); assert.ok(JSON.stringify(s).length < 50000); s = JSON.parse(JSON.stringify(s)); s.msg = s.msg || [];
    }
    const w8 = (s.tg || []).filter((x) => x.p && x.hold === 2).map((x) => x.p.i), o8 = (s.tg || []).filter((x) => x.o).map((x) => x.i); E.nextSeason(s); st.sum += w8.length; assert.deepStrictEqual((s.tg || []).map((x) => x.p && x.p.i), w8, 'летние сделки дождались лета'); assert.ok(!s.d && !o8.some((i) => E.by(s, i)), 'проданные уехали'); E.camp(s); if (w8.length) { const c = JSON.parse(JSON.stringify(s)); while (c.d) { E.dayOn(c); const m9 = (c.tg || []).find((x) => x.md === 2); if (m9) E.medic(c, m9.p.i, true); } E.arrive(c); assert.ok(w8.every((i) => E.by(c, i) && E.clubOf(c, E.by(c, i).k) === c.club), 'приехали на сборы'); } assert.strictEqual(E.daysLeft(s), 10); uniq(s);
  }
});
assert.ok(st.in > 5 && st.out > 3 && st.bid > 3 && st.ev > 10 && st.pre > 0 && Object.keys(st.scs).length === 6 && st.sc / st.gaps > 0.5 && st.preo > 0, JSON.stringify(st));
{ const s = E.create('Черноморец'); let t; while (s.step < E.mid(s)) { E.arrive(s); const k = E.mark9(s); E.fast(s); E.spread(s, k); } const jan = E.windows(s)[1][0]; if (s.d && s.d < jan) { assert.ok(!E.open(s), 'в декабре рынок закрыт'); while (s.d && s.d < jan) E.dayOn(s); assert.ok(E.open(s), 'в январе открыт'); } }
{ const s = E.create('Барселона'); E.camp(s); const k = E.shortlist(s, 'DF').find((q) => !E.known(s, q.p.k) && E.clubOf(s, q.p.k)); if (k) { assert.ok(E.spy(s, k.p.k)); E.dayOn(s); assert.ok(!E.known(s, k.p.k)); E.dayOn(s); assert.ok(E.known(s, k.p.k), 'скауты вернулись за два дня'); } }
console.log('дни и переходы: OK', JSON.stringify(st));
