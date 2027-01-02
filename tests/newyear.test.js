// Новый год: состав серии (слово пользователя), связки, шансы в паках сервера и запрет на рабочем сервере
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert'), R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const { ECON } = require('../js/economy.js'), W = R('server/worker.js'), C = ECON.ny.cards, by = (s) => C.filter((c) => c[2][0] === s).map((c) => c[1]).sort();
const p = by('p'); assert.equal(p.length, 15); assert.equal(p.filter((r) => r <= 84).length, 5); assert.equal(p.filter((r) => r >= 85 && r <= 88).length, 7); assert.equal(p.filter((r) => r > 88 && r <= 91).length, 3);
assert.deepEqual(by('s'), [84, 85, 86]); assert.deepEqual(by('t'), [86, 87]); assert.equal(new Set(C.map((c) => c[0])).size, 20);
const cut = (a, b) => { const i = W.indexOf(a), j = W.indexOf(b, i); assert(i > 0 && j > i, a); return W.slice(i, j); };
const src = cut('function ecoDraw(', 'async function ecoWallet('), run = (LIVE, now) => { const x = { ECON, LIVE, Math, Date: { now: () => now, parse: Date.parse } }; vm.createContext(x); vm.runInContext(src + ';this.ecoRoll = ecoRoll;', x); return x.ecoRoll; };
const gold = Array.from({ length: 40 }, (_, i) => ({ key: 'g' + i, r: 75 + i % 16, rar: 'gold', dr: 1 })), sil = [{ key: 's', r: 70, rar: 'silver', dr: 1 }], ny = C.map(([name, r, s]) => ({ key: 'NY:' + name, r, rar: 'ny', src: s }));
const cat = { by: new Map([...gold, ...sil, ...ny].map((c) => [c.key, c])), drop: { gold, silver: sil }, min: { gold: 75, silver: 70 }, n: 41 }, t = Date.parse('2027-01-05');
const rate = (f, lv, n = 20000) => { const P = ECON.packs[lv]; let k = 0; for (let i = 0; i < n; i++) { const o = f(cat, P); assert.equal(o.length, P.n); const s = o.filter((c) => c.rar === 'ny'); assert(s.length < 2 && s.every((c) => c.src === 'p')); k += s.length; } return k / n * 100; };
const f = run(false, t); [0, 1, 2, 3, 4].forEach((lv) => { const v = rate(f, lv), w = ECON.ny.chance[lv]; assert(Math.abs(v - w) < Math.max(.4, w * .1), `${lv}: ${v}`); });
assert.equal(rate(run(true, t), 4, 3000), 0); assert.equal(rate(run(false, Date.parse('2027-01-21')), 4, 3000), 0); console.log('новогодняя серия: ок');
