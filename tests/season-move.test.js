// Новый сезон в основной игре (29.12): сервер с монетами на рабочем адресе, подарок старым игрокам, покупки прошлого сезона,
// закрытые админские команды, копия старого сохранения, перевод сохранения на телефоне. Настоящий SQL сервера на SQLite.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), { performance } = require('node:perf_hooks');
const { DatabaseSync } = require('node:sqlite');
require('node:child_process').execFileSync('node', ['tools/catalog.js', '--check'], { stdio: 'inherit' });
const sql = new DatabaseSync(':memory:'); let writes = 0;
const prep = (text, args) => { let i = 0; const values = []; const q = text.replace(/\?(\d+)?/g, (_, n) => { values.push(args[n ? Number(n) - 1 : i++]); return '?'; }); const s = sql.prepare(q);
  return { values, s, runSync: () => { const r = s.run(...values); writes += Number(r.changes); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }; };
const db = { prepare(text) { const mk = (a) => { const p = prep(text, a); return { first: async () => p.s.get(...p.values) || null, all: async () => ({ results: p.s.all(...p.values) }), run: async () => p.runSync(), runSync: p.runSync }; };
  return { bind: (...a) => mk(a), run: async () => mk([]).run(), first: async () => mk([]).first(), all: async () => mk([]).all(), runSync: () => mk([]).runSync() }; },
async batch(items) { sql.exec('BEGIN'); try { const r = items.map((x) => x.runSync()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const catText = fs.readFileSync('js/data/catalog.json', 'utf8'); let net = 0;
const ctx = { console, Date, Math, JSON, setTimeout, crypto: require('node:crypto').webcrypto, TextEncoder, URL, URLSearchParams, Response, Request,
  fetch: async (u) => { net++; assert.equal(u, 'https://komutatorcisco-dot.github.io/Games/js/data/catalog.json'); return new Response(catText); } };
vm.createContext(ctx);
const src = fs.readFileSync('server/worker.js', 'utf8');
vm.runInContext(src.replace(/^export \{[^}]+\};/gm, '').replace('export default {', 'const worker = {').replace(/^export /gm, '')
  + '\nglobalThis.T = { schema, ecoSchema, eco, ECON, ecoOn, betaOn, hello, saveData, setSetting, liveCat, recordPurchase, socialSchema, dropGone };', ctx);
const { T } = ctx, env = { DB: db }; let n = 0; const op = () => 'op' + (++n).toString().padStart(6, '0');
const call = (uid, body) => T.eco(env, { id: uid }, body), one = (q, ...a) => sql.prepare(q).get(...a);
(async () => {
  const P = new URL('https://jackson-games.komutatorcisco.workers.dev/eco'), S = new URL('https://jackson-games-staging.komutatorcisco.workers.dev/eco');
  assert.equal(T.ecoOn({}, P), true, 'основной сервер: монеты включены'); assert.equal(T.betaOn({}, P), false, 'бета-тест только на проверочном');
  assert.equal(T.ecoOn({}, S), false, 'код основного на чужом адресе не работает'); assert.equal(T.ecoOn({}, new URL('https://x.example/eco')), false);
  await T.schema(db); await T.socialSchema(db);
  const t0 = performance.now(), cat = await T.liveCat(); const ms = performance.now() - t0;
  assert.ok(cat.length > 11000); assert.equal(cat.find((c) => c.key === 'OG:jackson-82').name, 'Николас Джексон'); console.log(`каталог: ${cat.length}, разбор ${ms.toFixed(1)} мс`);
  // игроки прошлого сезона: 1 — обычный, 2 — с Джексоном 99, 3 — заходил, но не играл
  const old = Date.now() - 30 * 864e5;
  for (const id of [1, 2, 3]) sql.prepare('INSERT INTO seen (id, nick, first, last) VALUES (?, ?, ?, ?)').run(id, 'n' + id, old, old);
  for (const id of [1, 2]) sql.prepare('INSERT INTO ustats (id, trophies, updated) VALUES (?, 900, ?)').run(id, old);
  sql.prepare("INSERT INTO legend_claims (uid, card, created) VALUES (2, 'UL:nicolas-jackson', ?)").run(old);
  const oldSave = JSON.stringify({ ts: old, coins: 9999, rw: { trophies: 900 }, cards: { own: { 'P:x': 3 } } });
  sql.prepare('INSERT INTO saves (id, ts, tro, data) VALUES (1, ?, 900, ?)').run(old, oldSave);
  await T.recordPurchase(db, 1, 'legend', 111, { telegram_payment_charge_id: 'a', total_amount: 39 }); await T.recordPurchase(db, 1, 'pass', 2, { telegram_payment_charge_id: 'b', total_amount: 100 }); await T.recordPurchase(db, 1, 'skin:ut', 112, { telegram_payment_charge_id: 'c', total_amount: 29 });
  sql.prepare('UPDATE purchases SET ts = ?').run(old);
  // вход: пропуск прошлого сезона действует и сейчас, паки прошлого сезона не присылаются, скин остаётся
  const h = await T.hello(env, { id: 1, first_name: 'A' }, {}); assert.ok(h.pass.length >= 2 || h.pass.includes(Math.floor((Date.now() - Date.parse('2026-10-05T08:00:00Z')) / (28 * 864e5)) + 1), 'премиум сезона запуска'); assert.equal(h.tro, 900, 'трофеи на месте');
  assert.equal(JSON.stringify(h.shop), JSON.stringify([{ item: 'skin:ut', n: 112 }]), 'только скин');
  const start = T.ECON.start.coins, a = await call(1, { act: 'state' });
  assert.equal(JSON.stringify(a.gift), JSON.stringify({ coins: 20000, key: 'OG:jackson-82' })); assert.equal(a.coins, start + 20000); assert.equal(JSON.stringify(a.cards), JSON.stringify([['OG:jackson-82', 1, 1]]));
  const a2 = await call(1, { act: 'state' }); assert.equal(a2.gift, null, 'подарок один раз'); assert.equal(a2.coins, start + 20000);
  assert.equal((await call(2, { act: 'state' })).gift.key, 'OG:jackson-86', 'у кого был Джексон 99 — карточка сильнее');
  assert.equal((await call(3, { act: 'state' })).gift, null); await T.hello(env, { id: 9, first_name: 'N' }, {}); const nw = await call(9, { act: 'state' }); assert.equal(nw.gift, null, 'новичку подарка старого игрока нет'); assert.equal(nw.coins, start);
  // покупки
  assert.equal((await call(1, { act: 'buy', item: 'legend', n: '111' })).error, 'old season', 'пак прошлого сезона второй раз не выдаётся');
  assert.equal((await call(1, { act: 'buy', item: 'jack', n: '555' })).error, 'not paid'); assert.equal((await call(1, { act: 'buy', item: 'jack', n: 'adm1' })).error, 'not paid', 'бесплатно — только админу');
  await T.recordPurchase(db, 1, 'legend', 222, { telegram_payment_charge_id: 'd', total_amount: 39 }); sql.prepare('UPDATE purchases SET ts = ? WHERE season = 222').run(Date.now() + 5);
  const b = await call(1, { act: 'buy', item: 'legend', n: '222' }); assert.ok(b.ok && b.keys.length === 15, 'новая покупка выдана'); assert.equal((await call(1, { act: 'buy', item: 'legend', n: '222' })).dup, true, 'один раз');
  // Балотелли 95 убран у всех: забран один раз и больше не выдаётся; остальные карточки игрока на месте
  sql.prepare("INSERT INTO eco_cards (uid, key, n, lk) VALUES (1, 'FL:mario-balotelli', 1, 1)").run(); sql.exec("DELETE FROM settings WHERE k = 'gone:fl95'"); const had = one('SELECT SUM(n) AS n FROM eco_cards WHERE uid = 1').n;
  await T.dropGone(db); assert.equal(one("SELECT COUNT(*) AS n FROM eco_cards WHERE key = 'FL:mario-balotelli'").n, 0); assert.equal(one('SELECT SUM(n) AS n FROM eco_cards WHERE uid = 1').n, had - 1);
  assert.equal((await call(1, { act: 'grant', keys: ['FL:mario-balotelli'], op: op() })).ok, false, 'старая версия игры его не вернёт');
  // сбой базы — не «уже выдано»: телефон пришлёт ту же награду ещё раз, и она придёт ровно один раз
  const batch0 = db.batch, o1 = op(); db.batch = async () => { throw new Error('D1'); };
  assert.equal((await call(1, { act: 'rpack', lv: 3, op: o1 })).error, 'busy'); assert.equal((await call(1, { act: 'grant', keys: ['OG:jackson-82'], op: op() })).error, 'busy'); assert.equal((await call(1, { act: 'earn', n: 10, op: op() })).error, 'busy'); db.batch = batch0;
  const c0 = one('SELECT SUM(n) AS n FROM eco_cards WHERE uid = 1').n, rp = await call(1, { act: 'rpack', lv: 3, op: o1 }); assert.equal(rp.keys.length, 15); assert.equal(one('SELECT SUM(n) AS n FROM eco_cards WHERE uid = 1').n, c0 + 15, 'все 15 карточек записаны');
  assert.equal((await call(1, { act: 'rpack', lv: 3, op: o1 })).dup, true); assert.equal(one('SELECT SUM(n) AS n FROM eco_cards WHERE uid = 1').n, c0 + 15);
  // опасные команды закрыты для всех
  await T.setSetting(db, 'admins', '[1]'); for (const act of ['a_claim', 'wipe', 'a_wipe', 'a_catalog']) assert.equal((await call(1, { act, uid: 2, rows: [['x', 'x', 99, 'gold']] })).error, 'forbidden', act);
  assert.equal((await call(9, { act: 'a_give', coins: 1000 })).error, 'forbidden', 'монеты себе — только админ');
  // записи в базу: стартовый пак и пак за монеты
  writes = 0; const st = await call(9, { act: 'starter', nat: 'Украина', op: op() }); assert.equal(st.keys.length, 18); const w1 = writes; writes = 0;
  const pk = await call(9, { act: 'pack', pack: 'basic', op: op() }); assert.ok(pk.ok && pk.keys.length === 3); console.log(`записей: стартовый пак ${w1}, обычный пак ${writes}`); assert.ok(w1 <= 22 && writes <= 6, 'мало записей в базу');
  assert.equal(net, 1 + 1, 'каталог скачивается один раз (плюс проверка выше)');
  // копия старого сохранения на сервере — один раз и до перезаписи
  await T.saveData(env, { id: 1 }, { data: JSON.stringify({ ts: Date.now(), szn: 1, coins: 1, rw: { trophies: 900 } }) }); assert.equal(one('SELECT data FROM saves_old WHERE id = 1').data, oldSave);
  await T.saveData(env, { id: 1 }, { data: JSON.stringify({ ts: Date.now() + 9, szn: 1, coins: 2, rw: { trophies: 901 } }) }); assert.equal(one('SELECT COUNT(*) AS n FROM saves_old').n, 1); assert.equal(JSON.parse(one('SELECT data FROM saves WHERE id = 1').data).coins, 2);

  // ---------- телефон ----------
  const core = fs.readFileSync('js/core.js', 'utf8'), mk = (conf, ls = {}) => { const c = { console, CONFIG: conf, localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } } }; vm.createContext(c);
    const seg = (a, b) => core.slice(core.indexOf(a), core.indexOf(b, core.indexOf(a))); vm.runInContext(seg('const Season = {', '// Сохранение на трёх местах') + ';const Cloud = { schedule() {} }; globalThis.X = { Season, Store };', c); return { ...c.X, ls }; };
  const L = { eco: true, stage: false }, KEY = 'oldjacksons.hub.v1', was = { ts: 5, coins: 777, user: { nick: 'Вася' }, rw: { trophies: 900, pending: 4, road: [1, 2] }, stats: { xp: 50 }, cards: { own: { a: 1 } }, squad: { xi: ['a'] }, sbc: { done: { z: 1 } }, skin: { on: 'ut', own: ['ut'] }, paid: ['legend:111'], gw: { q: 3 }, ob: { done: true } };
  let x = mk(L, { [KEY]: JSON.stringify(was) }); x.Store.load(); const d = x.Store.d;
  assert.equal(d.szn, 1); assert.equal(d.coins, 100); assert.ok(!d.cards && !d.squad && !d.sbc); assert.equal(d.rw.trophies, 900); assert.equal(d.rw.pending, 0); assert.equal(JSON.stringify(d.rw.road), '[1,2]'); assert.equal(d.user.nick, 'Вася'); assert.equal(d.stats.xp, 50); assert.equal(d.skin.on, 'ut'); assert.equal(d.gw.q, 3); assert.equal(d.paid[0], 'legend:111'); assert.ok(d.ob.re && !d.ob.done, 'обучение заново');
  assert.equal(x.ls['oldjacksons.hub.old1'], JSON.stringify(was), 'копия старого в телефоне');
  d.coins = 5000; d.cards = { own: { b: 1 } }; d.ob.done = true; x.Store.save(true); x = mk(L, x.ls); x.Store.load(); assert.equal(x.Store.d.coins, 5000, 'второй раз не сбрасывается'); assert.ok(x.Store.d.ob.done); assert.equal(x.Store.wasNew, true);
  x = mk(L); x.Store.load(); x.Store.d.coins = 42; x.Store.d.rw = { trophies: 10 }; x.Store.save(true); x = mk(L, x.ls); x.Store.load(); assert.equal(x.Store.d.coins, 42, 'новичок не сбрасывается'); assert.ok(!x.Store.d.ob);
  x = mk({ eco: true, stage: true }, { [KEY]: JSON.stringify(was) }); x.Store.load(); assert.equal(x.Store.d.coins, 777, 'тестовая версия без сброса');
  console.log('Новый сезон: сервер, подарок, покупки, копия и перевод сохранения — проверено');
})().catch((e) => { console.error(e); process.exit(1); });
