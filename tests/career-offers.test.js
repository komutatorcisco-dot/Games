// Карьера: необычные предложения (срочное, обмен, аренда), потенциал и форма, тексты
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
const cards = process.env.REAL ? JSON.parse(fs.readFileSync(process.env.REAL)).cards.map(([key, name, r, pos, club, lg, nat, born]) => ({ key, name, r, pos, club, lg, nat, born })) : LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
E.setWorld(...D.world(cards, DB));
const seen = { now: 0, swap: 0, rent: 0 }, done = { now: 0, swap: 0, rent: 0 }; const ratio = [];
let z = 7; const r = () => { z = (Math.imul(z, 1103515245) + 12345) >>> 0; return (z >>> 8) / 16777216; };
for (let g = 0; g < 30; g++) {
  const s = E.create(['Шахтёр', 'Динамо Киев', 'Черноморец'][g % 3]); s.seed = 1000 + g; s.nf = 1; s.bud += 30000;
  for (let q = 0; q < 60; q++) {
    s.bid = null; s.bq = []; E.spec(s, r); const b = s.bid; if (b) {
      seen[b.sp]++; const p = E.by(s, b.i), m = E.valM(s, p), bud = s.bud, n = s.sq.length; assert.ok(p && b.$ > 0);
      if (b.sp === 'now') ratio.push(b.$ / m); if (b.sp === 'swap') { const x = E.W.P.get(b.x), t = (b.$ + E.valW(s, x)) / m; assert.ok(t < 1.1 + 20 / m && t > 0.6, `обмен по честной цене ${t}: доплата ${b.$}, наш ${m}, их ${E.valW(s, x)}`); }
      const v = E.take(s, b); if (v) { done[b.sp]++; if (b.sp === 'rent') { assert.strictEqual(p.lo, b.c); assert.strictEqual(s.bud, bud + b.$); } else { assert.ok(s.tg.some((x) => x.o && x.i === p.i)); if (b.sp === 'swap') assert.ok(s.tg.some((x) => x.p && x.p.k === b.x)); assert.strictEqual(s.sq.length, n); assert.ok(s.bud <= bud, 'деньги придут с отъездом'); } }
    }
    if (q % 12 === 11) { E.arrive(s, r, 1); }
  }
}
assert.ok(seen.now > 20 && seen.swap > 20 && seen.rent > 20, JSON.stringify(seen)); assert.ok(done.now && done.swap && done.rent, JSON.stringify(done));
assert.ok(Math.max(...ratio) < 1.7, 'срочно не значит вдвое дороже'); assert.ok(ratio.sort((a, b) => a - b)[ratio.length >> 1] < 1.2);
// настроение двигает силу, потенциал движется в любом возрасте
{ const s = E.create('Шахтёр'), p = s.sq[3]; const e = (h) => { p.h = h; return E.eff(p); }; assert.ok(e(95) > e(60) && e(60) > e(20)); let up = 0, dn = 0, old = 0; /* три карьеры: в одной подъёмов может не случиться */ for (let z = 0; z < 3; z++) { const s = E.create('Шахтёр'); s.nf = 1; while (E.next(s)) { const b = new Map(s.sq.map((q) => [q.i, q.pt])); E.fast(s); s.ev = null; s.pv = null; s.sq.forEach((q) => { const d = q.pt - (b.get(q.i) === undefined ? q.pt : b.get(q.i)); if (d > 0) { up++; if (E.ageOf(s, q) > 29) old++; } if (d < 0) dn++; }); } } assert.ok(up > 3 && dn > 0 && up < 120, [up, dn, old].join()); }
// тексты: много, без повторов, фамилия подставлена один раз
assert.ok(D.EVENTS.length > 55 && D.PEV.length > 50 && D.FUN.length > 30); assert.strictEqual(new Set(D.EVENTS.map((e) => e[0])).size, D.EVENTS.length); assert.strictEqual(new Set(D.PEV.map((e) => e[1])).size, D.PEV.length);
Object.values(D.CHAT).forEach((a) => { assert.ok(a.length >= 6); assert.strictEqual(new Set(a).size, a.length); }); D.PEV.forEach((e) => JSON.stringify(e).match(/"[^"]*"/g).forEach((x) => assert.ok((x.match(/\{n\}/g) || []).length < 2, x)));
// портреты: номер в базе (число или строка) всегда ведёт к настоящему файлу, у украинской лиги они почти у всех
{ const src = fs.readFileSync(__dirname + '/../js/careermode.js', 'utf8'), at = src.indexOf('const photo = '), code = src.slice(at, src.indexOf('\n', at)); const photo = new Function('E', 'Cards', 'FACE9', 'FreshFaces', 'faceSrc', code + ';return photo')(E, { get: () => null }, new Set(), { on: () => false }, () => ''); let all = 0, ok = 0; E.W.P.forEach((p, k) => { if (!String(k).startsWith('U:')) return; all++; const u = photo(k); if (u) { ok++; assert.ok(fs.existsSync(__dirname + '/../' + u.split('?')[0]), u); } }); assert.ok(all > 300 && ok / all > 0.9, `портреты украинской лиги: ${ok} из ${all}`); console.log('портреты украинской лиги', ok, 'из', all); }
// чужие клубы торгуют живо: много сделок за сезон, один игрок не чаще раза за сезон, можно снова в другом сезоне, составы не пустеют
{ const s = E.create('Шахтёр'); s.seed = 7; const W = E.W, ever = {}, n0 = new Map(W.A.map((c) => [c, E.keysOf(s, c).length])); let twice = 0; for (let y = 0; y < 4; y++) { const mine = new Set(s.sq.map((p) => p.k)); for (let g = 0; g < 160 && E.next(s); g++) { E.fast(s); s.ev = null; s.pv = null; } const M = s.mm.match(/.{3}/g) || []; assert.ok(M.length > 250 && M.length < 1300, 'сделок за сезон ' + M.length); assert.strictEqual(new Set(M).size, M.length, 'дважды за сезон'); M.forEach((k) => { if (ever[k]) twice++; ever[k] = 1; }); W.A.forEach((c) => { if (c !== s.club) assert.ok(E.keysOf(s, c).length >= Math.min(16, n0.get(c) - 3), 'опустел ' + c); }); assert.ok(Object.keys(s.mv).length < 3300); (E.nextSeason || E.finish)(s); } assert.ok(twice > 0, 'повторных переходов ' + twice); }
console.log('career-offers ok', JSON.stringify([seen, done]));
