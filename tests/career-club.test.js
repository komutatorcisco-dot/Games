// Карьера: спонсоры, отступные и премии, Суперкубок, статистика по турнирам, зал славы
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const season = (s) => { for (let g = 0; g < 120 && E.next(s); g++) { E.fast(s); s.ev = null; s.pv = null; } };

// спонсоры: у каждого места не меньше трёх разных, условие известно, деньги приходят по договору
{
  const SP = Object.keys(D.SPOTS); assert.strictEqual(SP.length, 8); assert.strictEqual(new Set(D.SPONS.map((x) => x[0])).size, D.SPONS.length); assert.strictEqual(new Set(D.SPONS.map((x) => x[1])).size, D.SPONS.length, 'бренды не повторяются');
  for (const c of ['Черноморец', 'Динамо Киев', 'Реал Мадрид']) {
    const s = E.create(c); E.camp(s);
    for (const k of SP) {
      const O = E.spOffers(s, k); assert.strictEqual(O.length, 3); assert.strictEqual(new Set(O.map((o) => o.b)).size, 3); assert.deepStrictEqual(O.map((o) => o.b), E.spOffers(s, k).map((o) => o.b), 'предложения не скачут');
      O.forEach((o) => { assert.ok(o.$ > 0 && o.n >= 1 && o.n <= 3 && o.B[2] === k, k); assert.strictEqual(!!o.now, o.c === 'up'); });
      const b = s.bud, c9 = E.kassa(s), x = E.spSign(s, k, O[0].b); assert.ok(x); assert.strictEqual(s.bud, b, 'спонсор платит клубу, а не в трансферный бюджет'); assert.ok(Math.abs(E.kassa(s) - c9 - x.now) < 1); assert.strictEqual(E.spSign(s, k, O[1].b), null, 'место занято');
    }
    assert.strictEqual(E.spFree(s).length, 0); assert.ok(E.arena(s)); season(s); assert.ok(Object.values(s.spo).every((x) => x.m >= 0));
    for (let i = 0; i < 3; i++) { E.nextSeason(s); s.ev = null; } assert.ok(E.spFree(s).length, 'договоры кончаются');
  }
}
// уровень клуба: к слабому приходят местные, к сильному мировые; закрытые видны с условием
{
  const a = E.create('Черноморец'), b = E.create('Реал Мадрид'); b.rp = { [b.club]: 300 }; a.rp = { [a.club]: -300 }; const mx = (s) => Math.max(...Object.keys(D.SPOTS).flatMap((k) => E.spOffers(s, k).map((o) => o.B[9]))); assert.ok(E.spLv(a) < E.spLv(b)); assert.ok(mx(a) <= E.spLv(a) && mx(b) >= 4); assert.ok(E.spLock(a, 'boot').some((x) => x[0] === 'nke') && !E.spLock(b, 'boot').length);
  for (const k of Object.keys(D.SPOTS)) assert.ok(D.SPONS.filter((x) => x[2] === k && x[9] === 1 && x[3] !== 'eu').length >= 3, k);
}
console.log('career: спонсоры ok');

// отступные и премия: зарплата ниже, чужой клуб может забрать, игрока можно уговорить остаться
{
  const s = E.create('Динамо Киев'), p = s.sq.find((q) => q.p === 'FW' && !q.lo && E.canSell(s, q)); p.c = s.season; s.bud += 50000;
  const w0 = E.renewO(s, p, { rc: 0, bn: 0 }), w1 = E.renewO(s, p, { rc: E.rcAt(s, p, 8), bn: 0 }), w2 = E.renewO(s, p, { rc: E.rcAt(s, p, 0), bn: 1 }); assert.ok(w2 < w1 && w1 <= w0, `${w0} ${w1} ${w2}`); assert.ok(E.rcAt(s, p, E.RCN) > E.rcAt(s, p, 0) * 4 && E.rcRisk(s, p, E.rcAt(s, p, 0)) > E.rcRisk(s, p, E.rcAt(s, p, E.RCN))); assert.ok(E.rcW(s, p, E.rcAt(s, p, E.RCN)) > 1, 'огромная сумма игроку не нравится');
  { const c = E.rcAt(s, p, 5); E.renew(s, p.i, { rc: c, bn: 1 }); assert.strictEqual(p.rc, c, 'ровно та сумма, что поставили'); } assert.ok(p.rc > 0 && p.bn > 0);
  let stay = 0, go = 0; const J = JSON.stringify(s); for (let i = 0; i < 60; i++) { const c = JSON.parse(J), q = E.by(c, p.i), b = { i: p.i, c: 'Реал Мадрид', $: q.rc, n: c.step, sp: 'rc' }, bud = c.bud; c.bid = b; c.bq = []; const x = E.rcKeep(c, b, Math.random); if (x) { stay++; assert.ok(E.by(c, p.i) && !E.by(c, p.i).rc); } else { go++; assert.ok(!E.by(c, p.i) || E.leaving(c, p.i)); assert.ok(c.bud > bud || E.leaving(c, p.i)); } } assert.ok(stay && go, `${stay} ${go}`);
  // чужого берём за отступные: не дешевле честной цены, дальше только разговор с игроком
  s.kn = {}; s.bud = 1e7; let n = 0; for (const [k, q] of E.W.P) { const $ = E.rcOf(s, k); if (!$) continue; assert.ok($ > E.ask(s, k), q.t); if (n) continue; s.kn[k] = s.season; if (!E.wants(s, q) || E.rcNo(s, k)) continue; assert.strictEqual(E.rcPay(s, k), $); assert.strictEqual(E.deal(s, k).$, $); assert.strictEqual(E.rcPay(s, k), null); n++; } assert.ok(n);
}
console.log('career: отступные ok');

// Суперкубок и статистика: голы команды сходятся с голами игроков, турниры не смешиваются
{
  let sup = 0, won = 0;
  for (let g = 0; g < 6 || (sup < 2 && g < 18); g++) { // суперкубок зависит от удачи клубов: мало — играем ещё карьеры
    const s = E.create(['Реал Мадрид', 'Динамо Киев', 'Шахтёр'][g % 3]); s.seed = 40 + g; E.camp(s);
    for (let y = 0; y < 2; y++) {
      s.sq.forEach((p) => { p.r = Math.max(p.r, 84); p.pt = Math.max(p.pt, p.r); }); // Суперкубок играют победители: состав усиливаем, звёзд в мире проверки нет
      season(s); const L = E.lgOf(s), sum = {}; E.stat(s, `lg:${L}:${E.dv(s)}`).forEach((x) => { assert.ok(x.gm > 0 && x.g >= 0 && x.v >= 4 && x.v <= 10, JSON.stringify(x)); sum[x.c] = (sum[x.c] || 0) + x.g; });
      assert.ok(Object.keys(sum).length >= 10); ['cu:epl', 'lc', 'lch', 'le', 'lk', `cu:${L}`].forEach((k) => E.stat(s, k).forEach((x) => assert.ok(x.t && x.gm > 0 && Number.isFinite(x.v), k)));
      const V = E.cupView(s, L); if (V && V.w) assert.strictEqual(V.r[V.r.length - 1].length, 1);
      for (const p of s.sq) { const t = E.stP(p), gm = Object.values(t).reduce((a, x) => a + x[0], 0), gl = Object.values(t).reduce((a, x) => a + x[1], 0); assert.strictEqual(gm, p.gm || 0, p.t); assert.strictEqual(gl, p.g || 0, p.t); }
      E.nextSeason(s); s.ev = null; E.camp(s); const m = E.next(s); if (s.su && !s.su.done) { assert.strictEqual(m.k, 'sc'); sup++; const r = m.r; E.fast(s); s.ev = null; s.pv = null; assert.ok(s.su.done); assert.strictEqual(E.next(s).k === 'sc', false, 'только один матч ' + r); if (s.su.won) { won++; assert.ok(s.cups.some((c) => c[0] === 'sc')); } }
      assert.ok(s.sq.every((p) => !p.sh || p.sh.length <= 5));
    }
    const H = E.hallTop(s, 'tg', 10); assert.ok(H.length && H.every((x, i) => !i || H[i - 1].tg >= x.tg)); assert.ok(JSON.stringify(s).length < 185000);
  }
  assert.ok(sup >= 2, 'Суперкубков ' + sup); console.log('career: Суперкубок', sup, 'выиграно', won, 'ok');
}

// экипировка: уровни усиливают свою линию, именная вещь одного игрока; задания спонсоров выполняются и не копят лишнего
{
  const s = E.create('Динамо Киев'); E.camp(s); s.bud += 1e6; const f = s.sq.find((p) => p.p === 'FW'), d = s.sq.find((p) => p.p === 'DF'), e0 = E.eff(f), g0 = E.eff(d), c0 = E.gCost(s, 'boot'); for (let i = 0; i < 5; i++) assert.ok(E.gUp(s, 'boot')); assert.ok(!E.gUp(s, 'boot')); assert.ok(Math.abs(E.eff(f) - e0 - 1.5) < 0.01); assert.strictEqual(E.eff(d), g0);
  E.spSign(s, 'slv', E.spOffers(s, 'slv')[0].b); const v0 = E.gCost(s, 'shin'); assert.ok(E.gCost(s, 'vest') < v0 && v0 === c0, 'скидка от спонсора'); assert.strictEqual(s.tz.length, 1); assert.strictEqual(s.tz[0].s, 1);
  s.gx.it.push({ id: 900, k: 'boot', b: 'nke', v: 2, w: 0, y: s.season }); assert.ok(!E.gGive(s, 900, s.sq.find((p) => p.p === 'GK').i)); assert.ok(E.gGive(s, 900, d.i)); assert.ok(Math.abs(E.eff(d) - g0 - 2) < 0.01); assert.ok(E.gGive(s, 900, f.i)); assert.strictEqual(E.eff(d), g0); s.season++; E.gearFit(s); assert.ok(!s.gx.it.length && Math.abs(f.gb - 1.5) < 0.01, 'износилась'); s.season--;
  let ok = 0, no = 0; for (const c of ['Динамо Киев', 'Реал Мадрид', 'Черноморец']) for (let g = 0; g < 4; g++) { const z = E.create(c); z.seed = 70 + g; E.camp(z); E.spFree(z).forEach((k) => E.spSign(z, k, E.spOffers(z, k)[0].b)); assert.strictEqual(z.tz.length, 8); while (E.next(z)) { E.fast(z); z.ev = null; z.pv = null; assert.ok(z.tz.length <= 8 && z.tz.every((x) => x.s >= 1 && x.s <= 3 && x.x < x.n)); z.last.tz.forEach(() => ok++); } no += 24; assert.ok(!z.gx || z.gx.it.length <= 14); }
  assert.ok(ok / no > 0.35 && ok / no < 0.93, `${ok} из ${no}`); console.log('career: экипировка и ступени ok', ok, 'из', no);
}
// деньги рынка: звезду есть кому купить, а подписчики приносят доход
{
  const s = E.create('Эвертон'), p = s.sq.find((q) => q.p === 'FW'), was = E.fanK(s); assert.ok(was > 0.8 && was < 1.2, `на старте доход обычный: ${was}`);
  Object.assign(p, { r: 94, pt: 95, y: 2001, c: s.season + 3, gm: 30, g: 25, a: 10, rs: 237, h: 80 }); const v = E.valM(s, p);
  assert.ok(v < 260000, `цена не выше рекордов рынка: ${v}`); /* в тестовом мире нет грандов, поэтому покупателей проверяем на лучшем игроке их уровня */ Object.assign(p, { r: 70, pt: 71, gm: 0, g: 0, a: 0, rs: 0 }); delete p.vf; assert.ok(E.payers(s, p).length >= 1, 'сильного игрока кто-то потянет'); E.payers(s, p).forEach((c) => assert.ok(E.purse(s, c) >= E.valM(s, p) * 0.6));
  s.cups.push(['lch', s.season, s.club], ['ch', s.season, s.club]); assert.ok(E.fanK(s) > was, 'титулы приводят подписчиков'); const L = E.shirts(s); assert.ok(L[0][1] >= L[1][1] && L[0][1] > 0);
  const z = E.create('Реал Мадрид'); assert.ok(E.next(z)); E.fast(z); assert.ok(z.last.L.some((x) => x[0] === 'Футболки' && x[1] > 0)); const big = [z, E.create('Реал Мадрид'), E.create('Интер')].map((q) => { if (q !== z) { E.next(q); E.fast(q); } return Math.max(...q.tf.map((x) => x[3])); }); assert.ok(Math.max(...big) > Math.max(...E.W.A.map((c) => E.W.C.get(c).w)) * 0.05, 'богатые клубы тратят');
}
