// Карьера тренера: календарь, таблица, деньги, рынок, еврокубки и баланс (сезоны ботом)
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
const line = (p) => (p === 'ВРТ' ? 'GK' : /З/.test(p) ? 'DF' : /ФРВ|ПВ|ЛВ|НАП/.test(p) ? 'FW' : 'MF');
E.setPool(LOW.map((r) => [r[0], D.fixName(r[1]), r[2], line(r[3]), r[4], r[6], r[8]]).concat(Array.from({ length: 600 }, (_, i) => ['H' + i, 'Игрок ' + i, 70 + (i % 13), ['GK', 'DF', 'MF', 'FW'][i % 4], 'Клуб', 'Страна', 1996 + (i % 9)])));
const EU = []; for (let r = 64; r < 90; r++) for (let k = 0; k < 4; k++) EU.push({ t: `К${r}-${k}`, r });
{ // каждый с каждым по разу
  const s = E.create('chm'), seen = new Set(); for (let r = 0; r < 15; r++) { const t = new Set(); E.pairs(s, r).forEach(([a, b]) => { t.add(a); t.add(b); seen.add([a, b].sort().join()); }); assert.strictEqual(t.size, 16); } assert.strictEqual(seen.size, 120);
  assert.strictEqual(new Set(s.xi).size, 11); assert.strictEqual(D.SQUADS.chm.length, 29);
  assert.ok(s.mk.list.length >= 8); assert.ok(!E.buy({ ...s, bud: 0 }, 0)); const b0 = s.bud, i = s.mk.list.findIndex((q) => q.$ <= s.bud); assert.ok(i >= 0, 'есть кто по карману'); const c = s.mk.list[i].$; assert.ok(E.buy(s, i)); assert.strictEqual(s.bud, b0 - c);
  assert.ok(!E.canSell(s, s.sq.find((p) => p.ln)), 'арендованного не продать');
}
function season(s, smart) {
  let n = 0; while (!E.done(s)) { if (++n > 25) throw new Error('сезон не кончается');
    if (s.ev !== null && E.answer(s, 0) === false) E.answer(s, 1); if (smart) { E.auto(s); if (E.open(s)) { const w = s.mk.list.map((q, i) => [q, i]).filter(([q]) => q.$ <= s.bud && q.r > E.power(s).all + 1).sort((a, b) => b[0].r - a[0].r)[0]; if (w) { E.buy(s, w[1]); E.auto(s); } } }
    const m = E.next(s), o = E.opp(s, m); if (smart) s.tac = Object.keys(E.BEATS).find((k) => E.BEATS[k] === o.usual);
    const L = E.live(s, m, o); while (L.min < 90) { if (smart && L.min === 45) L.tac = Object.keys(E.BEATS).find((k) => E.BEATS[k] === o.real); E.tick(s, L, o); }
    E.finish(s, m, o, L.sc, L.ev.filter((e) => e.k === 'goal' && !e.side).map((e) => e.who)); assert.ok(s.bud >= 0 && s.xi.length === 11); }
  assert.strictEqual(E.table(s).reduce((a, [, t]) => a + t[0], 0), 240); return E.place(s);
}
const N = +process.env.N || 150, stat = {};
[0, 1].forEach((smart) => { const pl = [[], [], [], [], []], eu = [0, 0, 0]; for (let i = 0; i < N; i++) { const s = E.create('chm'); for (let y = 0; y < 5; y++) { pl[y].push(season(s, smart)); if (s.euro) { eu[0]++; eu[1] += s.euro.stage; eu[2] += s.euro.won; } if (smart) ['st', 'ba', 'ac'].forEach((k) => { if (s.bud > E.upCost(s, k) + 400) E.upgrade(s, k); }); E.nextSeason(s, EU); } JSON.stringify(s); }
  stat[smart] = pl.map((a) => +(a.reduce((x, y) => x + y, 0) / N).toFixed(1)); if (process.env.V) console.log(smart ? 'думает' : 'жмёт подряд', 'среднее место по сезонам', stat[smart].join(' '), 'чемпион', pl.map((a) => Math.round(100 * a.filter((x) => x === 1).length / N) + '%').join(' '), 'вылет', pl.map((a) => Math.round(100 * a.filter((x) => x > 14).length / N) + '%').join(' '), 'евро', eu.join('/')); });
assert.ok(stat[1][0] < stat[0][0] - 1.5, 'решения тренера должны помогать'); assert.ok(stat[0][0] > 9 && stat[1][0] > 4, 'первый сезон не должен быть лёгким');
console.log('career-mode ok');
