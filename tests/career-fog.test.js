'use strict';
// скауты и вилка рейтинга, просьбы о контракте, честные заявки, расходы клуба
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const H = require('../js/careerhunt.js');
const s = E.create('ЛНЗ'); s.nf = 1; const P = [...E.W.P.values()].filter((p) => E.clubOf(s, p.k) && E.clubOf(s, p.k) !== 'ЛНЗ' && p.r < 75 && E.ageOf(s, p) < 23).slice(0, 60);
{ // вилка: без просмотра широкая, с каждым просмотром уже, настоящий рейтинг всегда внутри
  for (const p of P) { const a = E.seeR(s, p), r = E.nowR(s, p); assert.ok(a[0] <= r && r <= a[1], `${p.t} ${a} ${r}`); assert.strictEqual(E.seeP(s, p), null, 'потолок до просмотра не виден'); }
  s.kn = {}; s.kl = {}; const p = P[0], w0 = (([a, b]) => b - a)(E.seeR(s, p)); s.kn[p.k] = s.season; s.kl[p.k] = 1; const w1 = (([a, b]) => b - a)(E.seeR(s, p)); s.kl[p.k] = 3; const w3 = (([a, b]) => b - a)(E.seeR(s, p)); assert.ok(w0 > w1 && w1 >= w3, [w0, w1, w3].join()); assert.ok(E.seeP(s, p)); }
{ // клуб без денег всё равно не предлагает копейки, старые заявки чинятся
  const p = s.sq.find((q) => !q.ln && E.ageOf(s, q) < 24); p.r = 75; p.pt = 84; p.c = s.season + 3; s.sp = {}; E.W.A.forEach((c) => { s.sp[c] = 1e6; }); H.start(s, p, 'Тоттенхэм'); for (let k = 0; k < 20 && s.oh.st !== 'ask'; k++) { s.cnt.gm = (s.cnt.gm || 0) + 1; H.day(s, () => 0.3); }
  const b = H.mine(s), v = E.valM(s, p); assert.ok(b && b.$ > v * 0.8, 'честная цена'); b.$ = s.oh.$ = 400; E.setBids(s, [b, { i: p.i, c: 'Пиза', $: 420, n: s.step, up: 1 }]); E.heal9(s); assert.ok(E.bids(s).every((q) => q.$ > v * 0.5)); assert.strictEqual(s.oh.$, H.mine(s).$); H.end(s); s.bid = null; s.bq = []; s.sp = {}; }
{ // вырос и играет — просит контракт; молчим два раза — хочет уйти; продлили — доволен
  const q = s.sq.filter((x) => !x.ln && !x.lo), p = q[0]; s.sq.forEach((x) => { x.gm = 0; }); p.r = 74; p.pt = 80; p.wg = 0.5; p.c = s.season + 3; p.gm = 12; p.rs = 12 * 7.4; p.tl = 0; s.step = 10; E.demand(s, () => 0.01); assert.deepStrictEqual(p.dm, [s.season * 100 + 10, 0]);
  const h = p.h; s.step = 16; E.demand(s, () => 1); assert.ok(p.dm[1] === 1 && p.h < h); s.step = 22; E.demand(s, () => 1); assert.ok(p.tl === 1, 'просится уйти'); s.bud = 1e5; s.wa = 1000; const w = E.wageOf(s, p); p.h = 60; assert.ok(E.renew(s, p.i) > 0); assert.ok(!p.dm && !p.tl && E.wageOf(s, p) > w && p.c <= s.season + 4); }
{ const a = E.create('ЛНЗ'), c = E.upCost(a, 'ba'); assert.ok(c > a.bud * 0.25, 'прокачка заметна для бюджета'); } // стройка
console.log('career: скауты, контракты, заявки, расходы ok');
{ // настоящие академии: первые сезоны новички — реальные люди, без повторов; старая карьера не переименовывает тех, кто уже пришёл
  const N = new Set(require('../js/data/careeryouth.js').p.split('|').map((x) => x.split(';')[0])), g = E.create('ЛНЗ'); g.season = 3; E.clubOf(g, 'x'); const K = [...E.W.P.values()].filter((p) => p.k.startsWith('Y:')), T = K.filter((p) => N.has(p.t));
  assert.ok(T.length > K.length * 0.85, `настоящих ${T.length} из ${K.length}`); const two = T.map((p) => p.t); assert.ok(new Set(two).size === two.length, 'без повторов'); assert.ok(K.every((p) => { const a = 2025 + p.sn - p.y; return a > 15 && a < 21; }), 'приходят в 16–20 лет');
  const o = E.create('ЛНЗ'); o.a9 = 4; o.season = 3; E.clubOf(o, 'x'); assert.ok([...E.W.P.values()].filter((p) => p.k.startsWith('Y:') && N.has(p.t)).length < 100, 'до нового лета имена прежние (бывают случайные тёзки)'); }
{ // продали дорого — новый клуб не сольёт его через две недели за полцены
  const g = E.create('ЛНЗ'), p = g.sq.find((q) => q.k && !q.ln && E.ageOf(g, q) < 28), v = E.valM(g, p); E.log9(g, p, 'ЛНЗ', 'Кристал Пэлас', v * 2, 'b'); E.gone(g, p, 'Кристал Пэлас'); assert.ok(E.looks(g, p.k) === E.LOOK && E.seen9(g, p), 'бывшего своего знаем'); const w = E.W.P.get(p.k); assert.ok(E.valW(g, w) >= v * 1.8, 'цена держится'); assert.ok(E.ask(g, p.k) >= v * 1.8, 'обратно дешевле не купить');
  for (let i = 0; i < 40; i++) E.moves(g, 20); assert.strictEqual(E.clubOf(g, p.k), 'Кристал Пэлас', 'в этом сезоне не перепродают'); g.season++; assert.ok(E.valW(g, w) >= v * 1.5); }
console.log('career: академии и перепродажа ok');
{ // задание скаутам: едет несколько дней, занимает скаута, хороший находит лучше; без просмотра ни цифр, ни цены
  const run = (up, w) => { let v = 0, n = 0; for (let z = 0; z < 12; z++) { const s = E.create('ЛНЗ'); s.nf = 1; E.camp(s); s.bud = 2e4; if (up) { s.ct = [['А', 3, 1]]; s.up.sc = 9; } const e0 = E.eyes(s), t = E.task(s, { c: 'ЦЗ', w, m: 'all', g: 'all' }); assert.ok(t && E.eyes(s) === e0 - 1, 'скаут занят'); const K = E.taskPick(s, t); assert.ok(K.length && K.length <= 3); K.forEach((k) => { const p = E.W.P.get(k), a = E.ageOf(s, p); assert.ok(E.ask(s, k) <= s.bud && (w === 'tal' ? a <= 21 : a >= 19 && a <= 30)); v += w === 'tal' ? E.potS(s, p) : Math.min(E.nowR(s, p), E.power(s).all + 3); n++; }); let g = 0; while (s.tk9.length && g++ < 12) E.dayOn(s); assert.ok(g >= 5 && !s.tk9.length && E.finds(s).length === K.length && E.finds(s).every(([k]) => E.known(s, k)), 'вернулся с отчётом'); } return v / n; };
  const a = run(0, 'tal'), b = run(1, 'tal'), c = run(0, 'now'), d = run(1, 'now'); console.log('таланты', a.toFixed(1), b.toFixed(1), 'в основу', c.toFixed(1), d.toFixed(1)); assert.ok(b > a + 1 && d > c, 'опытный скаут находит лучше');
  const s = E.create('ЛНЗ'), L = E.search(s, { s: 'v', all: 1 }, 1e5).map((x) => x.p).filter((p) => E.clubOf(s, p.k)), H = L.filter((p) => !E.seen9(s, p)); assert.ok(H.length > L.length * 0.5, 'большинство не видно'); H.slice(0, 300).forEach((p) => { const [x, y] = E.seeAsk(s, p.k); assert.ok(x < y && E.lvl9(s, p) >= 0); });
}
console.log('career: задания скаутам ok');
