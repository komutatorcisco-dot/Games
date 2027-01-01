// Экономика и рынок на сервере (server/worker.js, /eco): кошелёк, паки, быстрая продажа, лоты, ставки, «купить сразу»,
// завершение торгов, налог, возвраты, повторы запросов, гонки, боты и вайп. Реальный SQL сервера на SQLite.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const sql = new DatabaseSync(':memory:');
// как D1: пачка (batch) — одна транзакция, выполняется целиком без перемежения с другими запросами
const prep = (text, args) => {
  let i = 0; const values = [];
  const query = text.replace(/\?(\d+)?/g, (_, n) => { values.push(args[n ? Number(n) - 1 : i++]); return '?'; });
  const stmt = sql.prepare(query);
  return { values, stmt, runSync: () => { const r = stmt.run(...values); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } };
};
const db = {
  prepare(text) {
    const mk = (args) => { const p = prep(text, args); return { first: async () => p.stmt.get(...p.values) || null, all: async () => ({ results: p.stmt.all(...p.values) }), run: async () => p.runSync(), runSync: p.runSync }; };
    return { bind: (...a) => mk(a), run: async () => mk([]).run(), first: async () => mk([]).first(), all: async () => mk([]).all(), runSync: () => mk([]).runSync() };
  },
  async batch(items) { sql.exec('BEGIN'); try { const r = items.map((x) => x.runSync()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } },
};
const ctx = { console, Date, Math, JSON, setTimeout, crypto: require('node:crypto').webcrypto, TextEncoder, URL, Response, Request, fetch: () => { throw Error('net'); } };
vm.createContext(ctx);
require('node:child_process').execFileSync('node', ['tools/sync-econ.js', '--check'], { stdio: 'inherit' }); // одна настройка экономики у сервера и игры
const src0 = fs.readFileSync('server/worker.js', 'utf8'), src = src0.replace('const STAGING = false;', 'const STAGING = true;'); // проверяем режим проверочного сервера; основной — tests/season-move.test.js
assert.match(src0, /^const STAGING = false;$/m, 'в репозитории STAGING = false');
vm.runInContext(src.replace(/^export \{[^}]+\};/gm, '').replace('export default {', 'const worker = {').replace(/^export /gm, '')
  + '\nglobalThis.T = { schema, ecoSchema, eco, ECON, Price, mkSettle, mkBots, ecoOn, setSetting };', ctx);
const { T } = ctx;
let opn = 0; const op = () => 'op' + (++opn).toString().padStart(6, '0');
const env = { DB: db, ADMIN_IDS: '1' };
const call = (uid, body) => T.eco(env, { id: uid }, body);
const coins = (uid) => (sql.prepare('SELECT coins FROM eco_wallet WHERE uid = ?').get(uid) || {}).coins;
const cards = (uid, key) => (sql.prepare('SELECT n FROM eco_cards WHERE uid = ? AND key = ?').get(uid, key) || {}).n || 0;
const total = () => sql.prepare('SELECT SUM(coins) AS s FROM eco_wallet').get().s + sql.prepare("SELECT COALESCE(SUM(bid), 0) AS s FROM mk_lots WHERE status = 'open'").get().s;

(async () => {
  assert.equal(T.ecoOn({}, new URL('https://jackson-games.komutatorcisco.workers.dev/eco')), false, 'код проверочного сервера на рабочем адресе не включается');
  await T.schema(db); await T.ecoSchema(db);
  // выключатель торговли: выставить, поставить и купить нельзя, остальное работает
  assert.equal(T.ECON.market.on, false, 'торговля между игроками сейчас выключена');
  for (const act of ['m_list', 'm_bid', 'm_buy', 'm_search', 'm_fav']) assert.equal((await call(5, { act, lot: 1, amount: 200, op: op() })).error, 'market off', act);
  T.ECON.market.on = true; // дальше проверяем сам рынок — он должен вернуться целым
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM eco_cat WHERE (key LIKE 'PS:%' OR key LIKE 'RD:%') AND dr = 0").get().n, 13, 'карточки пропуска сразу в каталоге сервера и не выпадают из паков');
  // каталог: 30 бронзы, 30 серебра, 30 золота 75–90, особая карточка
  const ins = sql.prepare('INSERT INTO eco_cat (key, name, r, rar, pos, club, nat, dr) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  assert.ok((await call(77, { act: 'a_catalog', rows: [['B0', 'Бронза 0', 50, 'bronze', 'ВРТ', 'Клуб', 'Бразилия', 1]] })).ok, 'пустой каталог заливает любой');
  assert.ok((await call(77, { act: 'a_catalog', rows: [['B1', 'Бронза 1', 51, 'bronze', 'ЦП', 'Клуб', 'Франция', 1]], done: true, ver: 'x' })).ok, 'тот же игрок досылает до конца');
  assert.equal((await call(78, { act: 'a_catalog', rows: [['B1', 'Подмена', 99, 'gold', 'ЦП', 'Клуб', 'Франция', 1]] })).ok, false, 'после заливки чужой не меняет каталог');
  assert.equal((await call(77, { act: 'a_catalog', rows: [['B1', 'Подмена', 99, 'gold', 'ЦП', 'Клуб', 'Франция', 1]] })).ok, false, 'и сам заливавший — тоже');
  sql.exec('DELETE FROM eco_cat');
  for (let i = 0; i < 30; i++) { ins.run('B' + i, 'Бронза ' + i, 50 + (i % 14), 'bronze', i % 10 ? 'ЦП' : 'ВРТ', 'Клуб', i % 2 ? 'Франция' : 'Бразилия', 1); ins.run('S' + i, 'Серебро ' + i, 65 + (i % 10), 'silver', i % 10 ? 'ЦЗ' : 'ВРТ', 'Клуб', i % 2 ? 'Франция' : 'Бразилия', 1); ins.run('G' + i, 'Золото ' + i, 75 + (i % 16), 'gold', 'ФРВ', 'Клуб', i % 2 ? 'Франция' : 'Бразилия', 1); }
  ins.run('JG:x', 'Особый', 84, 'jg', 'ФРВ', 'Клуб', 'Сенегал', 0);

  // ---- кошелёк и паки ----
  const st = await call(10, { act: 'state' });
  assert.equal(st.coins, T.ECON.start.coins, 'стартовые монеты');
  assert.equal((await call(10, { act: 'state' })).coins, T.ECON.start.coins, 'стартовые монеты — один раз');
  const basic = T.ECON.packs[0];
  const p1 = await call(10, { act: 'pack', pack: 'basic', op: op() });
  assert.ok(p1.ok && p1.keys.length === basic.n, 'пак за монеты: карточки выбирает сервер');
  assert.equal(coins(10), T.ECON.start.coins - basic.price);
  const dupOp = op(); await call(10, { act: 'pack', pack: 'basic', op: dupOp });
  const again = await call(10, { act: 'pack', pack: 'basic', op: dupOp });
  assert.ok(again.dup && coins(10) === T.ECON.start.coins - 2 * basic.price, 'повтор того же запроса не покупает второй раз');
  const poor = await call(10, { act: 'pack', pack: 'basic', op: op() });
  assert.equal(poor.ok, false, 'не хватает монет — пак не выдаётся'); assert.ok(coins(10) >= 0);

  // ---- быстрая продажа ----
  const k0 = p1.keys[0], had = cards(10, k0), c0 = sql.prepare('SELECT * FROM eco_cat WHERE key = ?').get(k0);
  const before = coins(10), q = await call(10, { act: 'quick', key: k0, op: op() });
  assert.ok(q.ok && coins(10) === before + T.Price.qs(c0) && cards(10, k0) === had - 1, 'быстрая продажа: цена Price.qs, карточка списана');
  if (had === 1) assert.equal((await call(10, { act: 'quick', key: k0, op: op() })).ok, false, 'нельзя продать то, чего нет');

  // ---- цены: рамка, нельзя за бесценок ----
  const g90 = { key: 'G15', r: 90, rar: 'gold', pos: 'ФРВ' }, g75 = { key: 'G0', r: 75, rar: 'gold', pos: 'ФРВ' };
  assert.ok(T.Price.range(g90, 0, 0)[0] > T.Price.range(g75, 0, 0)[0] * 10, '90 OVR дороже 75 OVR по низу рамки');
  for (const c of [g75, g90, { r: 50, rar: 'bronze' }, { r: 70, rar: 'silver' }, { r: 84, rar: 'jg' }]) {
    const [lo] = T.Price.range(c, 0, 0); assert.ok(T.Price.net(lo) > T.Price.qs(c), 'купить по низу рамки и сдать в быструю продажу — всегда в минус');
  }
  assert.ok(T.Price.base({ r: 84, rar: 'jg' }) > T.Price.base({ r: 84, rar: 'gold' }) * 3, 'особая версия дороже обычной');

  // ---- рынок: выставить, ставки, перебить, выкуп ----
  sql.exec("INSERT INTO eco_cards (uid, key, n) VALUES (20, 'G15', 1), (20, 'G0', 2)");
  await call(20, { act: 'state' }); await call(30, { act: 'state' }); await call(40, { act: 'state' });
  sql.exec('UPDATE eco_wallet SET coins = 200000 WHERE uid IN (30, 40)');
  const [lo, hi] = T.Price.range(g90, 0, 0);
  assert.equal((await call(20, { act: 'm_list', key: 'G15', start: 200, bin: 400, dur: 1, op: op() })).ok, false, 'Мбаппе за 200 не выставить');
  assert.equal((await call(20, { act: 'm_list', key: 'G15', start: lo, bin: hi * 2, dur: 1, op: op() })).ok, false, 'выше рамки нельзя');
  const L = await call(20, { act: 'm_list', key: 'G15', start: lo, bin: T.Price.round(lo * 3), dur: 1, op: op() });
  assert.ok(L.ok && cards(20, 'G15') === 0, 'лот создан, карточка ушла из коллекции');
  assert.equal((await call(20, { act: 'm_list', key: 'G15', start: lo, bin: T.Price.round(lo * 3), dur: 1, op: op() })).ok, false, 'одну карточку дважды не продать');
  const lot = L.lot, t0 = total();
  assert.equal((await call(20, { act: 'm_bid', lot, amount: lo, op: op() })).ok, false, 'продавец не ставит на свой лот');
  assert.equal((await call(30, { act: 'm_bid', lot, amount: lo - T.Price.step(lo), op: op() })).ok, false, 'ниже стартовой нельзя');
  assert.ok((await call(30, { act: 'm_bid', lot, amount: lo, op: op() })).ok, 'ставка');
  assert.equal(coins(30), 200000 - lo, 'ставка списана (резерв)');
  assert.equal((await call(40, { act: 'm_bid', lot, amount: lo, op: op() })).ok, false, 'перебить можно только на шаг выше');
  const nb = T.Price.nextBid(lo, lo);
  assert.ok((await call(40, { act: 'm_bid', lot, amount: nb, op: op() })).ok);
  assert.equal(coins(30), 200000, 'перебитому ставка вернулась'); assert.equal(coins(40), 200000 - nb);
  assert.equal(total(), t0, 'монеты не появились и не пропали');
  // гонка: двое жмут «купить сразу» одновременно
  const bin = T.Price.round(lo * 3), s20 = coins(20);
  const [b1, b2] = await Promise.all([call(30, { act: 'm_buy', lot, op: op() }), call(50, { act: 'm_buy', lot, op: op() })]);
  assert.ok(b1.ok !== b2.ok || (!b1.ok && !b2.ok), 'купить сразу может только один');
  assert.ok(b1.ok, 'у второго (50) нет монет — покупает 30');
  assert.equal(cards(30, 'G15'), 1, 'карточка у покупателя');
  assert.equal(coins(20), s20 + Math.floor(bin * 0.95), 'продавцу цена минус 5%');
  assert.equal(coins(40), 200000, 'лидеру аукциона ставка вернулась при выкупе');
  assert.equal((await call(40, { act: 'm_buy', lot, op: op() })).ok, false, 'проданный лот не купить');
  const hist = await call(20, { act: 'history' });
  assert.equal(hist.rows.length, 0, 'истории операций нет (5.11)');
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM eco_led WHERE NOT (kind = 'earn' AND src = 'start')").get().n, 0, 'в базе остаются только отметки о стартовых монетах');

  // ---- аукцион до конца и лот без ставок ----
  const [lo2, hi2] = T.Price.range(g75, 0, 0);
  const A = await call(20, { act: 'm_list', key: 'G0', start: lo2, bin: hi2, dur: 1, op: op() });
  const B = await call(20, { act: 'm_list', key: 'G0', start: lo2, bin: hi2, dur: 3, op: op() });
  assert.ok(A.ok && B.ok && cards(20, 'G0') === 0);
  await call(40, { act: 'm_bid', lot: A.lot, amount: lo2, op: op() });
  assert.equal((await call(20, { act: 'm_cancel', lot: A.lot, op: op() })).ok, false, 'со ставками снять нельзя');
  assert.ok((await call(20, { act: 'm_cancel', lot: B.lot, op: op() })).ok, 'без ставок снять можно'); assert.equal(cards(20, 'G0'), 1);
  const s20b = coins(20);
  sql.exec(`UPDATE mk_lots SET ends = 1 WHERE id = ${A.lot}`);
  await T.mkSettle(db);
  assert.equal(cards(40, 'G0'), 1, 'победитель аукциона получил карточку');
  assert.equal(coins(20), s20b + Math.floor(lo2 * 0.95), 'продавцу — ставка минус налог');
  await T.mkSettle(db); assert.equal(cards(40, 'G0'), 1, 'повторное завершение ничего не меняет');
  const C = await call(20, { act: 'm_list', key: 'G0', start: lo2, bin: hi2, dur: 1, op: op() });
  sql.exec(`UPDATE mk_lots SET ends = 1 WHERE id = ${C.lot}`); await T.mkSettle(db);
  assert.equal(cards(20, 'G0'), 1, 'не продано — карточка вернулась');

  // ---- заработок с потолком дня, стартовый пак один раз ----
  const e1 = await call(60, { act: 'earn', src: 'login', n: 900, op: op() }), e2 = await call(60, { act: 'earn', src: 'login', n: 900, op: op() });
  assert.ok(e1.got === 900 && e2.got === T.ECON.earn.cap.login - 900 && e2.capped, 'потолок дня по источнику');
  for (let i = 0; i < 25; i++) { const m = await call(61, { act: 'earn', src: 'match', n: T.ECON.earn.match.win, op: op() }); assert.ok(m.got === T.ECON.earn.match.win && !m.capped, `победа в дивизионе ${i + 1} за день оплачена`); }
  const sp = await call(60, { act: 'starter', nat: 'Франция', op: op() });
  assert.ok(sp.ok && sp.keys.length >= 15, 'стартовый пак собран сервером');
  const rar = sp.keys.map((k) => sql.prepare('SELECT rar FROM eco_cat WHERE key = ?').get(k).rar);
  assert.equal(rar.filter((r) => r === 'gold').length, 4);
  assert.equal((await call(60, { act: 'starter', nat: 'Франция', op: op() })).ok, false, 'стартовый пак — один раз');
  const sk = sp.keys.find((k) => /^G/.test(k)), skc = sql.prepare('SELECT * FROM eco_cat WHERE key = ?').get(sk), [slo, shi] = T.Price.range(skc, 0, 0);
  assert.equal((await call(60, { act: 'm_list', key: sk, start: slo, bin: shi, dur: 1, op: op() })).ok, false, 'карточку из стартового пака на рынок не выставить');
  const qsk = await call(60, { act: 'quick', key: sk, op: op() }); assert.ok(qsk.ok, 'а быстро продать можно');
  // награды карточками: особая — один раз, золото — не больше потолка в день
  assert.ok((await call(60, { act: 'grant', keys: ['JG:x'], src: 'event', op: op() })).ok);
  assert.equal((await call(60, { act: 'grant', keys: ['JG:x'], src: 'event', op: op() })).ok, false, 'особую карточку не выдать дважды');

  const g0 = cards(60, 'G3'), gb = cards(60, 'B2'); assert.ok((await call(60, { act: 'grant', keys: Array(T.ECON.rewardCards.gold).fill('G3'), src: 'event', op: op() })).ok);
  const over = await call(60, { act: 'grant', keys: ['G3', 'JG:x', 'B2'], src: 'event', op: op() });
  assert.equal(cards(60, 'G3') - g0, T.ECON.rewardCards.gold, 'защита от накрутки: больше потолка золотых в день нельзя'); assert.equal(cards(60, 'B2') - gb, 1, 'остальные карточки награды не пропадают');
  assert.equal(JSON.stringify([over.ok, over.over, over.skip]), JSON.stringify([true, ['G3'], 1]), 'лишнее возвращается телефону на завтра');
  // обмен (SBC): всё или ничего
  sql.exec("INSERT INTO eco_cards (uid, key, n) VALUES (60, 'S1', 1) ON CONFLICT(uid, key) DO UPDATE SET n = 1");
  const cs = await call(60, { act: 'consume', keys: ['S1', 'S2', 'S2'], op: op() });
  assert.ok(!cs.ok && cards(60, 'S1') === 1, 'не хватает одной карточки — не списано ни одной');

  // ---- боты: выставляют в рамке, бюджет ----
  sql.exec('UPDATE eco_wallet SET coins = 0 WHERE uid = 70');
  const acts = await T.mkBots(db, true);
  const botLots = sql.prepare("SELECT key, r, rar, pos, start, bin FROM mk_lots WHERE bot = 1 AND status = 'open'").all();
  assert.ok(acts > 0 && botLots.length > 0, 'боты выставили карточки');
  for (const x of botLots) { const [l, h] = T.Price.range(x, 0, 0); assert.ok(x.start >= l && x.bin <= h && x.start <= x.bin, 'цены ботов внутри рамки'); }
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM eco_led WHERE bot = 1").get().n, 0, 'операции ботов в историю не пишутся');
  await T.setSetting(db, 'eco:bots', '0'); assert.equal(await T.mkBots(db, true), 0, 'боты выключаются настройкой');

  // ---- вайп: копия и полная очистка ----
  sql.exec("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, nick TEXT)"); sql.exec("INSERT OR IGNORE INTO users (id, nick) VALUES (20, 'Продавец')");
  sql.exec("INSERT INTO saves (id, ts, tro, data) VALUES (20, 1, 500, '{}')"); sql.exec("INSERT INTO ustats (id, trophies) VALUES (20, 500)");
  const W = await call(20, { act: 'wipe' });
  assert.ok(W.ok && W.rows > 0);
  assert.ok((await call(20, { act: 'wipe_check' })).clean, 'после вайпа у игрока ничего не осталось');
  assert.ok(sql.prepare("SELECT COUNT(*) AS n FROM wipe_backup WHERE uid = 20 AND tbl LIKE 'ustats%'").get().n === 1, 'перед удалением — резервная копия');
  assert.equal((await call(20, { act: 'state' })).coins, T.ECON.start.coins, 'после вайпа — как новый игрок');
  await T.setSetting(db, 'admins', '[1]');
  assert.equal((await call(1, { act: 'a_wipe', uid: 30 })).ok, true, 'админ может сбросить игрока');
  assert.equal((await call(2, { act: 'a_wipe', uid: 30 })).ok, false, 'не админ — нельзя');
  // ---- лаймовые очки и прокачка (5.11) ----
  assert.ok((await call(90, { act: 'grant', keys: ['B0'], src: 'event', op: op() })).ok);
  const l1 = await call(90, { act: 'lime', n: 500, src: 'drop', op: op() });
  assert.equal((await call(91, { act: 'lime', n: 2000, src: 'road', op: op() })).got, 2000, 'путь трофеев — свой потолок');
  assert.equal(l1.got, T.ECON.lime.capSrc.drop, 'очков в день — не больше потолка'); assert.equal(l1.lime, T.ECON.lime.capSrc.drop);
  assert.equal((await call(90, { act: 'lime', n: 50, src: 'drop', op: op() })).got, 0, 'после потолка — ноль');
  sql.exec('UPDATE eco_wallet SET coins = 100000 WHERE uid = 90');
  const r0 = sql.prepare("SELECT r FROM eco_cat WHERE key = 'B0'").get().r;
  const LC = (r) => { const L = T.ECON.lime, pts = Math.max(L.base, Math.round((L.base * Math.pow(L.k, r - L.from)) / 5) * 5); return { pts, coins: pts * L.coinK }; };
  let lime = T.ECON.lime.capSrc.drop, cn = 100000, ups = 0;
  while (LC(r0 + ups).pts <= lime) { const o = op(), u = await call(90, { act: 'upgrade', key: 'B0', op: o }); assert.ok(u.ok, 'прокачка ' + (ups + 1)); lime -= LC(r0 + ups).pts; cn -= LC(r0 + ups).coins; ups++;
    assert.equal(u.lime, lime); assert.equal(u.coins, cn); assert.equal(u.r, r0 + ups);
    if (ups === 1) assert.equal((await call(90, { act: 'upgrade', key: 'B0', op: o })).ok, false, 'тот же op второй раз не проходит'); }
  assert.ok(ups >= 5, 'бронзу прокачивают дёшево');
  assert.equal((await call(90, { act: 'upgrade', key: 'B0', op: op() })).error, 'not enough', 'без очков — нельзя');
  assert.equal(sql.prepare("SELECT up FROM eco_up WHERE uid = 90 AND key = 'B0'").get().up, ups);
  assert.equal((await call(90, { act: 'upgrade', key: 'B1', op: op() })).ok, false, 'чужую (не свою) карточку не прокачать');
  assert.deepEqual([...(await call(90, { act: 'state' })).up.map((x) => [...x])], [['B0', ups]], 'прокачка в состоянии игрока');
  sql.exec("UPDATE eco_cards SET n = 2, lk = 0 WHERE uid = 90 AND key = 'B0'");
  const [blo, bhi] = T.Price.range(sql.prepare("SELECT * FROM eco_cat WHERE key = 'B0'").get());
  assert.equal((await call(90, { act: 'm_list', key: 'B0', start: blo, bin: bhi, dur: 1, op: op() })).ok, false, 'прокачанную карточку на рынок нельзя');
  assert.equal((await call(90, { act: 'quick', key: 'B0', n: 1, op: op() })).ok, false, 'прокачанную карточку не продать и быстрой продажей');
  sql.exec("DELETE FROM eco_up WHERE uid = 90");
  assert.equal((await call(90, { act: 'm_list', key: 'B0', start: blo, bin: bhi, dur: 1, op: op() })).ok, true, 'та же карточка без прокачки — продаётся (цена верная)');
  // ---- админка превью (5.11) ----
  sql.exec("DELETE FROM settings WHERE k = 'admins'");
  const st0 = await call(95, { act: 'state' }); assert.equal(st0.noAdmin, true, 'админов нет — можно стать');
  assert.equal((await call(96, { act: 'a_give', coins: 10000 })).ok, false, 'не админ — нельзя выдать');
  assert.ok((await call(95, { act: 'a_claim' })).ok, 'первый становится админом');
  assert.equal((await call(96, { act: 'a_claim' })).ok, false, 'второй — уже нет');
  const c95 = coins(95) || 0, g = await call(95, { act: 'a_give', coins: 10000, lime: 1000 });
  assert.ok(g.ok); assert.equal(g.coins, c95 + 10000); assert.equal(g.lime, 1000);
  assert.equal((await call(95, { act: 'a_tro', tro: 99999 })).tro, 15000, 'трофеи — до 15 000');
  assert.equal((await call(96, { act: 'a_tro', tro: 500 })).ok, false);
  assert.equal((await call(95, { act: 'state' })).admin, true);
  // ---- покупки за звёзды: только оплаченные, один раз, без дневных потолков ----
  const buy = (u, item, n) => call(u, { act: 'buy', item, n: String(n) }), rec = (u, item, n) => sql.prepare('INSERT INTO purchases (id, item, season, stars, ts) VALUES (?, ?, ?, 1, 1)').run(u, item, n);
  await call(97, { act: 'state' }); const c97 = coins(97);
  assert.equal((await buy(97, 'coins', 5001)).error, 'not paid', 'без оплаты — ничего'); assert.equal((await buy(97, 'coins', 'adm5')).error, 'not paid', 'не админ бесплатно не берёт');
  rec(97, 'coins', 5001); rec(97, 'coins', 5002); assert.equal((await buy(98, 'coins', 5001)).error, 'not paid', 'чужая оплата не подходит');
  await buy(97, 'coins', 5001); assert.equal((await buy(97, 'coins', 5001)).dup, true); await buy(97, 'coins', 5002);
  assert.equal(coins(97), c97 + 2 * T.ECON.shop.coins.coins, 'две покупки целиком, повтор не начисляется');
  rec(97, 'start', 5003); rec(97, 'start', 5004); const kit = await buy(97, 'start', 5003); assert.ok(kit.ok); assert.equal(kit.keys.length, 15); assert.equal(kit.got, 3000);
  assert.equal((await buy(97, 'start', 5004)).dup, true, 'набор новичка — один раз'); assert.equal((await buy(97, 'toString', 1)).error, 'bad purchase');
  rec(97, 'epic3', 5005); assert.equal((await buy(97, 'epic3', 5005)).keys.length, 24); assert.ok((await buy(95, 'jack', 'adm7')).ok, 'админ теста — бесплатно');
  {
  // ---- приглашение: новичку сразу, пригласившему — после 100 трофеев друга; по одному разу, даже при двойном нажатии ----
  const tot = (u) => sql.prepare('SELECT SUM(n) AS n, SUM(lk) AS lk FROM eco_cards WHERE uid = ?').get(u), lim = (u) => (sql.prepare('SELECT n FROM eco_lime WHERE uid = ?').get(u) || { n: 0 }).n;
  for (const u of [301, 302, 303]) await call(u, { act: 'state' }); const b1 = coins(301), b2 = coins(302), k1 = tot(301).n || 0;
  sql.prepare('INSERT INTO refs (invitee, inviter, ts) VALUES (302, 301, 1)').run();
  assert.equal((await call(303, { act: 'ref', gift: 1 })).error, 'claimed', 'пришёл сам — подарка нет'); assert.equal((await call(302, { act: 'state' })).refgift, true);
  const g2 = await Promise.all([call(302, { act: 'ref', gift: 1 }), call(302, { act: 'ref', gift: 1 })]); assert.equal(g2.filter((x) => x.ok).length, 1, 'подарок новичку один');
  assert.equal(coins(302), b2 + T.ECON.ref.coins); assert.equal(lim(302), T.ECON.ref.lime); assert.ok(tot(302).lk >= 30, 'карточки непередаваемые'); assert.equal((await call(302, { act: 'state' })).refgift, false);
  assert.equal((await call(301, { act: 'ref', id: 302 })).error, 'not ready'); sql.prepare('INSERT INTO ustats (id, trophies, updated) VALUES (302, 100, 0) ON CONFLICT(id) DO UPDATE SET trophies = 100').run();
  assert.equal((await call(303, { act: 'ref', id: 302 })).error, 'not ready', 'чужой друг'); const i1 = await call(301, { act: 'ref', id: 302 }); assert.ok(i1.ok); assert.equal(i1.keys.length, 30);
  assert.equal((await call(301, { act: 'ref', id: 302 })).error, 'claimed'); assert.equal(coins(301), b1 + T.ECON.ref.coins); assert.equal(lim(301), T.ECON.ref.lime); assert.equal(tot(301).n, k1 + 30);
  }
  console.log('Экономика и рынок: паки, быстрая продажа, рамки цен, ставки, выкуп, гонка, налог, возвраты, аукцион, боты, вайп — ок');
})().catch((e) => { console.error(e); process.exitCode = 1; });
