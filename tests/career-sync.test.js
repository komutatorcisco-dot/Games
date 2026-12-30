// Карьера одна на всех устройствах: два телефона с общим облаком Telegram и общим сервером, настоящий js/core.js
require('./seed.js');
const assert = require('assert'), fs = require('fs'), vm = require('vm'), SRC = fs.readFileSync(__dirname + '/../js/core.js', 'utf8');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
function world({ cloud = true } = {}) {
  const tg = {}, W = { srv: null, tg, keptN: 0 };
  W.save = (str) => { const d = JSON.parse(str), t = (d.rw && d.rw.trophies) || 0, o = W.srv && JSON.parse(W.srv), ot = o ? (o.rw && o.rw.trophies) || 0 : -1; if (o && (t < ot || (t === ot && d.ts < o.ts))) { W.keptN++; return { ok: true, kept: true }; } W.srv = str; return { ok: true }; }; // то же правило, что в server/worker.js
  W.device = (local) => {
    const ls = { 'oldjacksons.hub.v1': local ? JSON.stringify(local) : null }, L = {}, el = { addEventListener() {}, classList: { add() {}, remove() {} }, style: { setProperty() {} }, appendChild() {} };
    const TG = { onEvent() {}, ready() {}, expand() {}, initData: 'x', isVersionAtLeast: () => cloud, CloudStorage: { setItem: (k, v, cb) => { tg[k] = v; cb(null, true); }, getItems: (ks, cb) => cb(null, Object.fromEntries(ks.map((k) => [k, tg[k] || '']))) } };
    const c = { console, setTimeout: (f, ms) => { const t = setTimeout(f, Math.min(ms, ms / 200)); return t; }, clearTimeout, setInterval() {}, JSON, Date, Math, Promise, navigator: {}, innerWidth: 390, innerHeight: 800, localStorage: { getItem: (k) => ls[k] || null, setItem: (k, v) => { ls[k] = v; }, removeItem: (k) => { delete ls[k]; } }, sessionStorage: { clear() {} }, CONFIG: { api: 'https://t', stage: 0 }, Board: { ready: () => true, post: async () => ({ data: W.srv }) }, fetch: async (u, o) => { const r = W.save(JSON.parse(o.body).data); return { json: async () => r }; }, document: { hidden: false, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, querySelector: () => el, querySelectorAll: () => [], createElement: () => el, body: el, documentElement: el }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, Telegram: { WebApp: TG } };
    c.window = c; c.self = c; c.globalThis = c; vm.createContext(c); vm.runInContext(SRC + '\n;try { TG = window.Telegram.WebApp; } catch (e) {}\nthis.Store = Store; this.Cloud = Cloud;', c); c.TGset = TG; if (!vm.runInContext('typeof TG !== "undefined" && !!TG', c)) throw new Error('TG'); c.Store.load(); return c;
  };
  return W;
}
const car = (club, seed, season, step) => ({ v: 2, club, seed, season, step }), play = (c, f) => { f(c.Store.d); c.Store.d.cct = Date.now(); c.Store.save(); c.Cloud.career(); };
(async () => {
  for (const cloud of [true, false]) {
    // 1. у телефона больше трофеев, но свежее карьера на компьютере
    const W = world({ cloud }), A = W.device({ ts: 1000, rw: { trophies: 500 }, cc: car('Динамо Киев', 1, 1, 3), coins: 10 }); await A.Cloud.pull(); await wait(60);
    const B = W.device({ ts: 2000, rw: { trophies: 20 }, coins: 77 }); await B.Cloud.pull(); assert.strictEqual(B.Store.d.cc.club, 'Динамо Киев', 'второе устройство видит карьеру'); assert.strictEqual(B.Store.d.rw.trophies, 500);
    play(B, (d) => { d.cc.step = 9; d.rw.trophies = 20; }); await wait(140);
    if (!cloud) assert.ok(W.keptN > 0, 'сервер отказал копии с меньшими трофеями'); await wait(120); assert.strictEqual(JSON.parse(cloud ? W.srv : W.srv).cc.step, 9, 'после отказа копии сведены и карьера дошла');
    // 2. открытое устройство узнаёт о ходе на другом
    assert.strictEqual(A.Store.d.cc.step, 3); assert.strictEqual(await A.Cloud.check(true), true); assert.strictEqual(A.Store.d.cc.step, 9); assert.strictEqual(A.Store.d.rw.trophies, 500, 'трофеи не тронуты'); assert.strictEqual(await A.Cloud.check(true), false, 'второй раз брать нечего');
    // 3. старое устройство сохранило что-то при запуске раньше сверки: свежая карьера не затирается
    const C = W.device({ ts: 1500, rw: { trophies: 500 }, cc: car('Динамо Киев', 1, 1, 2), cct: 5 }); C.Store.save(); await C.Cloud.pull(); await wait(60); assert.strictEqual(C.Store.d.cc.step, 9); assert.strictEqual(JSON.parse(W.srv).cc.step, 9);
    // 4. удалили карьеру на одном — исчезла и на другом
    await A.Cloud.pull(); play(A, (d) => { d.cc = null; }); await wait(160); await C.Cloud.check(true); assert.ok(!C.Store.d.cc);
  }
  // 5. до обновления на устройствах были разные карьеры: ни одна не пропадает
  const W = world(), A = W.device({ ts: 1000, rw: { trophies: 5 }, cc: car('Шахтёр', 7, 2, 4) }); await A.Cloud.pull(); await wait(60);
  const B = W.device({ ts: 900, rw: { trophies: 5 }, cc: car('Черноморец', 8, 1, 6) }); await B.Cloud.pull(); assert.strictEqual(B.Store.d.cc.club, 'Шахтёр'); assert.ok(B.Store.d.ccs.some((x) => x && x.club === 'Черноморец'));
  // 6. выбор копии: наша отметка на момент запуска, а не время последней записи
  const P = A.Cloud.choose({ ts: 9e12, rw: { trophies: 1 } }, [{ ts: 5000, rw: { trophies: 1 } }], 1000); assert.ok(P.best && P.best.ts === 5000);
  console.log('career-sync ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
