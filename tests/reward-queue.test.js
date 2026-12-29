// Очередь наград (js/eco.js): обрыв связи, сбой сервера и дневной потолок не теряют карточки и монеты, дважды ничего не приходит.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const ls = {}, box = { own: {}, used: {} };
const mk = () => { let clock = 0; const timers = []; const c = { console, JSON, Math, Promise, CONFIG: { eco: true, stage: false }, Date, toast: (t) => c.log.push(t), log: [], timers,
  setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, localStorage: { getItem: (k) => ls[k] ?? null, setItem: (k, v) => { ls[k] = v; } },
  Store: { d: { coins: 0, cards: { own: {}, fresh: [] } }, save() {} }, Board: { ready: () => true, post: async () => { throw new Error('net'); } }, Telegram: { WebApp: { initDataUnsafe: { user: { id: 7 } } } } };
  vm.createContext(c); vm.runInContext(fs.readFileSync('js/eco.js', 'utf8') + ';globalThis.Eco = Eco;', c); return c; };
const idle = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); };
// сервер: помнит номера операций
const srv = { ops: new Set(), cards: {}, coins: 0, down: false, lost: false, cap: 99 };
const answer = async (b) => { if (srv.down) return { ok: false, error: 'busy' }; const st = () => ({ coins: srv.coins });
  if (b.act === 'state') return { ok: true, live: true, catalog: 1, ...st(), cards: Object.entries(srv.cards).map(([k, n]) => [k, n, n]) };
  if (srv.ops.has(b.op)) return { ok: false, dup: true, ...st() };
  if (b.act === 'rpack') { if (srv.cap-- <= 0) { srv.cap = 0; return { ok: false, error: 'daily pack limit' }; } srv.ops.add(b.op); ['A', 'B'].forEach((k) => (srv.cards[k] = (srv.cards[k] || 0) + 1)); if (srv.lost) throw new Error('ответ потерян'); return { ok: true, keys: ['A', 'B'], ...st() }; }
  srv.ops.add(b.op); if (b.act === 'grant') { b.keys.forEach((k) => (srv.cards[k] = (srv.cards[k] || 0) + 1)); return { ok: true, keys: b.keys, ...st() }; }
  srv.coins += b.n; return { ok: true, got: b.n, ...st() }; };
(async () => {
  let c = mk(); const left = () => JSON.parse(ls['oldjacksons.eq'] || '[]').length;
  // связи нет: награды ждут в телефоне, игра закрыта и открыта снова
  c.Eco.grant(['X'], 'event'); c.Eco.earn(500, 'event'); await idle(); assert.equal(left(), 2, 'обе награды сохранены');
  c = mk(); c.Eco.transport = answer; srv.down = true; assert.equal(await c.Eco.sync(), false); assert.equal(left(), 2);
  srv.down = false; await c.Eco.sync(); assert.equal(c.Store.d.cards.own.X, 1, 'карточка видна, пока отправляется'); assert.equal(c.Store.d.coins, 500);
  await idle(); assert.equal(left(), 0); assert.equal(srv.cards.X, 1); assert.equal(srv.coins, 500); assert.equal(c.Store.d.coins, 500, 'монеты не задвоились');
  // пак-награда: обычный случай
  assert.equal(JSON.stringify(await c.Eco.rpack(3, 'ДРАФТ')), '["A","B"]'); assert.equal(left(), 0);
  // ответ сервера потерялся: пак уже записан, второй раз не выдаётся
  srv.lost = true; assert.equal(await c.Eco.rpack(3, 'ДРАФТ'), null); srv.lost = false; assert.equal(left(), 1); await c.Eco.sync(); await idle(); assert.equal(left(), 0); assert.equal(srv.cards.A, 2);
  await idle(); assert.equal(c.Store.d.cards.own.A, 2, 'карточки в коллекции');
  // потолок дня: пак ждёт завтра, остальное идёт дальше
  srv.cap = 0; assert.equal(await c.Eco.rpack(3, 'ПРОПУСК'), null); assert.ok(c.log.some((t) => /придёт завтра/.test(t))); c.Eco.grant(['Y']); await idle(); assert.equal(srv.cards.Y, 1); assert.equal(left(), 1);
  const q = JSON.parse(ls['oldjacksons.eq']); q[0].day = '2020-01-01'; ls['oldjacksons.eq'] = JSON.stringify(q); srv.cap = 5; c = mk(); c.Eco.transport = answer; await c.Eco.sync(); await idle(); await idle(); assert.equal(left(), 0); assert.equal(srv.cards.A, 3, 'назавтра пришёл'); assert.equal(c.Store.d.cards.own.A, 3);
  // чужой аккаунт на том же телефоне не забирает награды
  c.Eco.transport = async () => null; c.Eco.grant(['Z']); await idle(); c = mk(); c.Telegram.WebApp.initDataUnsafe.user.id = 8; c.Eco.transport = answer; await c.Eco.sync(); await idle(); assert.ok(!srv.cards.Z); assert.equal(left(), 1);
  console.log('Очередь наград: обрыв, сбой, потолок дня, повтор и второй аккаунт — проверено');
})().catch((e) => { console.error(e); process.exit(1); });
