require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const W = E.W, mk = () => { const s = E.create('ЛНЗ'); s.nf = 1; E.camp(s); s.bud = 1e5; return s; };
{ // продаём: за названную клубом цену берут сразу, за пять рынков уходят, обещания дешевле денег
  let ok = 0; for (let z = 0; z < 20; z++) { const s = mk(), p = s.sq.filter((q) => q.k && !q.ln && E.canSell(s, q))[z % 8], m = E.valM(s, p), b = { i: p.i, c: 'Пиза', $: Math.max(1, Math.round(m * 0.9)), n: 0 }; s.bid = b; s.bq = [];
    assert.strictEqual(E.sellTalk(s, { n: Math.round(m * 0.3), l: m, b: 0, so: 0 }), 'cash', 'сразу хотя бы 40%');
    const x = E.sellTalk(s, { n: Math.round(m * 1.15), l: 0, b: 0, so: 0 }); assert.ok(['ok', 'more', 'last'].includes(x), x); if (x !== 'ok') { assert.ok(s.bid.$ >= m * 0.85 && s.bid.$ <= m * 1.16); assert.strictEqual(E.sellTalk(s, { n: s.bid.$, l: 0, b: 0, so: 0 }), 'ok', 'их цена'); } else ok++; assert.ok(s.bid.ok && s.bid.pk.n === s.bid.$); }
  const s = mk(), p = s.sq.filter((q) => q.k && !q.ln && E.canSell(s, q))[0], m = E.valM(s, p); s.bid = { i: p.i, c: 'Пиза', $: Math.round(m * 0.9), n: 0 }; s.bq = []; let x, n = 0; while (x !== 'gone' && n++ < 5) x = E.sellTalk(s, { n: m * 5, l: 0, b: 0, so: 0 }); assert.strictEqual(x, 'gone');
}
{ // обещанное приходит: доплата в следующее окно, процент с перепродажи
  const s = mk(), p = s.sq.find((q) => q.k && !q.ln); E.log9(s, p, 'ЛНЗ', 'Пиза', 500, 'b'); E.gone(s, p, 'Пиза'); E.pkSold(s, p, 'Пиза', { n: 500, l: 200, b: 100, so: 20 }); assert.strictEqual(s.pk9.length, 3);
  E.pkDay(s); assert.strictEqual(s.pk9.length, 3, 'рано'); let b = s.bud; E.log9(s, W.P.get(p.k), 'Пиза', 'Парма', 1000, 'b'); s.mv[p.k] = 'Парма'; assert.strictEqual(s.bud - b, 200, '20% от миллиона'); b = s.bud; s.season++; E.pkDay(s); assert.strictEqual(s.bud - b, 200, 'доплата'); assert.strictEqual(s.pk9.length, 0);
}
{ // покупаем: их цену берут, доплата снижает сумму сразу, игрок соглашается на свою цифру
  let done = 0; for (let z = 0; z < 25; z++) { const s = mk(), q = E.search(s, { p: ['DF', 'MF', 'FW'][z % 3] }, 300).filter((y) => E.clubOf(s, y.p.k) && y.$ > 300)[z * 3], k = q.p.k; (s.kn = {})[k] = s.season; const w0 = E.pkWant(s, k, { n: 1 }), P = { n: 1, l: Math.round(w0 * 0.3), b: 0, so: 10 }; P.n = E.pkWant(s, k, P); assert.ok(P.n < w0 * 0.75, 'сразу меньше');
    assert.strictEqual(E.buyTalk(s, k, { n: Math.round(w0 * 0.2), l: w0, b: 0, so: 0 }), 'cash'); const b = s.bud; assert.strictEqual(E.buyTalk(s, k, P), 'ok'); const wd = ['xi', 'up', 'eu'][z % 3], o = { w: 0, sb: 0, y: 3 }; o.w = E.wAsk(s, k, wd, o) * 0.8; const x = E.wageTalk(s, k, wd, o); if (x === 'cap') continue; if (!(x && x.p)) { assert.ok(['more', 'rude'].includes(x), x); o.w = E.wAsk(s, k, wd, o); const y = E.wageTalk(s, k, wd, o); if (y === 'cap') continue; assert.ok(y && y.p, 'на свою цифру согласен'); assert.strictEqual(y.p.wg, o.w); } done++; assert.strictEqual(b - s.bud, P.n, 'сразу платим только первую часть'); assert.ok(s.owe.some((y) => y[0] === k && y[2] === P.l)); assert.strictEqual(s.sq.find((y) => y.k === k).so, 10); }
  assert.ok(done > 8, `${done}`);
}
{ // продление: жадность кончается отказом, его цифра — подписью; бонус побольше снижает зарплату
  for (let z = 0; z < 20; z++) { const s = mk(), p = s.sq.filter((q) => q.k && !q.ln)[z]; p.c = s.season; p.h = 70; const f = E.renewSum(s, p), y = E.renewYears(s, p), o = { sb: f, y }; assert.ok(E.renewNeed(s, p, { sb: f * 2, y }) <= E.renewNeed(s, p, { sb: 0, y })); o.w = E.rAsk(s, p, o); const c = JSON.parse(JSON.stringify(s)), x = E.renewTalk(s, p.i, o); if (x === 'cap') continue; assert.strictEqual(x, 'ok'); assert.ok(p.wg === o.w && p.c > s.season); let n = 0, r; while (r !== 'no' && n++ < 6) r = E.renewTalk(c, p.i, { ...o, w: o.w * 0.3 }); assert.strictEqual(r, 'no'); }
}
console.log('career: торг пунктами ok');
