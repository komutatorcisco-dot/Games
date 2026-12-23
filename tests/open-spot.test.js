// 3 на 3: партнёр открывается под пас (openSpot в prototypes/shot/shot.js) — линия свободна, не вплотную, не сквозь своего
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '../prototypes/shot/shot.js'), 'utf8');
const cut = (n) => { const i = code.indexOf('function ' + n + '('); assert.ok(i >= 0, n); return code.slice(i, code.indexOf('\n', i)); };
const body = (n) => { const i = code.indexOf('function ' + n + '('); assert.ok(i >= 0, n); return code.slice(i, code.indexOf('\n}', i) + 2); };
const seg = (px, pz, qx, qz, x, z) => { const dx = qx - px, dz = qz - pz, u = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px + dx * u - x, pz + dz * u - z); };
const c = { MATCH: { HW: 13, L: 42 }, segDist: seg, Math }; vm.createContext(c); vm.runInContext(body('openSpot'), c);
const foe = (x, z) => ({ P: { p: { x, z }, v: { x: 0, z: 0 } } }), man = (x, z) => ({ p: { x, z } }), still = { x: 0, z: 0 };
test('уходит из-за спины соперника', () => {
  const foes = [foe(3, 20), foe(0, 10)], own = { x: 0, z: 24 }, s = c.openSpot(man(6, 16), own, still, foes, -1, null, null);
  foes.forEach((f) => assert.ok(seg(own.x, own.z, s.x, s.z, f.P.p.x, f.P.p.z) > 1.4)); assert.ok(Math.hypot(s.x - own.x, s.z - own.z) >= 4.5);
});
test('не стоит вплотную к своему с мячом', () => { const own = { x: 0, z: 24 }, s = c.openSpot(man(1, 23), own, still, [foe(0, 18), foe(-6, 14)], -1, null, null); assert.ok(Math.hypot(s.x - own.x, s.z - own.z) >= 4.5); });
test('остаётся на поле', () => { for (const [x, z] of [[12, 3], [-12, 40], [12, 40]]) { const s = c.openSpot(man(x, z), { x, z: 21 }, still, [foe(0, 20), foe(3, 8)], -1, null, null); assert.ok(Math.abs(s.x) <= 11.6 && s.z >= 2.2 && s.z <= 39.8); } });
