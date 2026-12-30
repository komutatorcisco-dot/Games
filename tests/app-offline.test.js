// Игра без интернета: вход по коду, права ключа, статистика и перенос карьеры в обе стороны (настоящий worker.js и настоящий js/appmode.js).
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const sql = new DatabaseSync(':memory:');
const db = {
  prepare(text) {
    return { bind(...args) {
      let i = 0; const values = [], query = text.replace(/\?(\d+)?/g, (_, n) => { values.push(args[n ? Number(n) - 1 : i++]); return '?'; }), stmt = sql.prepare(query);
      return { first: async () => stmt.get(...values) || null, all: async () => ({ results: stmt.all(...values) }), run: async () => ({ meta: { changes: Number(stmt.run(...values).changes) } }) };
    }, async run() { return this.bind().run(); }, async first() { return this.bind().first(); }, async all() { return this.bind().all(); } };
  },
  async batch(items) { sql.exec('BEGIN'); try { const r = []; for (const x of items) r.push(await x.run()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } },
};
let skew = 0; class D2 extends Date { constructor(...a) { if (a.length) super(...a); else super(Date.now() + skew); } static now() { return Date.now() + skew; } }
const ctx = { URLSearchParams, console, Date: D2, crypto: require('node:crypto').webcrypto, TextEncoder, URL, Response, Request, fetch: () => { throw Error('Unexpected network'); } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync('server/worker.js', 'utf8').replace(/^export \{[^}]+\};/gm, '').replace('export default {', 'const worker = {').replace(/^export /gm, '') + '\nglobalThis.T = { schema, setSetting, route, hmac, dayKey };', ctx);
const S = ctx.T, TOKEN = '1:test', env = { DB: db, BOT_TOKEN: TOKEN };
async function initData(id) {
  const p = new URLSearchParams({ auth_date: String(Math.floor(D2.now() / 1000)), user: JSON.stringify({ id, first_name: 'T' + id }) }), check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  p.set('hash', [...new Uint8Array(await S.hmac(await S.hmac('WebAppData', TOKEN), check))].map((b) => b.toString(16).padStart(2, '0')).join('')); return p.toString();
}
const raw = async (path, body, ip = '1.1.1.1') => (await S.route(new Request('https://x' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify(body) }), env)).json();
const tgp = async (id, path, body) => raw(path, { ...body, initData: await initData(id) });

// клиент: один и тот же js/appmode.js — в Telegram (id) или в приложении
function client(id) {
  const mem = new Map(), W = { said: [], asked: [], pick: null, net: true, id }, app = !id; const node = () => ({ innerHTML: '', dataset: {}, className: '', addEventListener(t, f) { this.tap = f; }, remove() { W.sheet = null; }, querySelector: () => null });
  const Store = { d: {}, save() { this.d.ts = D2.now(); } };
  const c = { console, URL, Math, JSON, Map, Set, Date: D2, crypto: require('node:crypto').webcrypto, setTimeout: (f, ms) => (ms > 4000 ? 0 : setTimeout(f, 0)), clearTimeout() {}, Store, OFFAPP: app, TG: id ? { initData: 'x' } : null, CONFIG: { api: 'https://x' }, navigator: { get onLine() { return W.net; }, userAgent: 'iPhone' },
    localStorage: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) }, location: { href: 'https://x/Games/' }, Sound: { play() {} }, toast: (t) => W.said.push(t), esc: String, addEventListener() {}, window: {},
    Cloud: { career() { W.up = 1; } }, document: { hidden: false, body: { classList: { add() {} }, appendChild(n) { if (n.className) { W.sheet = n; W.asked.push(n); if (W.pick !== null) setTimeout(() => n.tap({ target: { closest: () => ({ dataset: { o: W.pick ? 'v:1' : 'v:0' } }) } }), 0); } } }, head: { appendChild(s) { c.JGLoad = L; s.onload(); } }, createElement: node, addEventListener() {}, querySelector: () => null } };
  const L = { acc: () => JSON.parse(mem.get('acc') || 'null'), setAcc: (a) => (a ? mem.set('acc', JSON.stringify(a)) : mem.delete('acc')), on() {}, state: {}, register: async () => {}, run() {}, ask: async (b) => { if (!W.net) throw Error('net'); return raw('/app', JSON.parse(JSON.stringify(b))); } };
  c.fetch = async (u, o) => { if (!W.net) throw Error('net'); const b = JSON.parse(o.body); return { json: async () => tgp(id, u.replace('https://x', ''), b) }; };
  vm.createContext(c); vm.runInContext(fs.readFileSync('js/appmode.js', 'utf8') + '\nglobalThis.A = JGApp;', c); W.A = c.A; W.S = Store; W.mem = mem;
  // ход в карьере: отметка времени растёт, как в js/careermode.js
  W.play = (f) => { skew += 60000; f(Store.d); Store.d.cct = Math.max(D2.now(), (Store.d.cct || 0) + 1); };
  W.save = async () => { Store.save(); const r = await tgp(id, '/save', { data: JSON.stringify(Store.d) }); assert.ok(r.ok && !r.kept, 'сохранение Telegram принято'); };
  W.peek = async () => { W.up = 0; await W.A.peek(true); if (W.up) await W.save(); };
  return W;
}
const car = (seed, club, season, step) => ({ v: 2, seed, club, season, step, money: 100 });
(async () => {
  const errs = []; process.on('unhandledRejection', (e) => errs.push(e)); await S.schema(db); await S.setSetting(db, 'admins', JSON.stringify([5]));
  const tg = client(7), app = client(0); app.A.start(); tg.S.d = { rw: { trophies: 900 }, coins: 5000 };
  tg.play((d) => { d.cc = car(1, 'Динамо', 2, 5); d.ccs = [null, null, null]; d.ccn = 0; }); await tg.save();
  // код: одноразовый, чужому и устаревшему отказ, подбор ограничен
  const c1 = await tgp(7, '/app', { act: 'code' }), c2 = await tgp(7, '/app', { act: 'code' }); assert.match(c2.code, /^\d{8}$/);
  assert.equal((await raw('/app', { act: 'login', code: c1.code })).error, 'code', 'прежний код гаснет, когда взяли новый');
  const lg = await raw('/app', { act: 'login', code: c2.code.replace(/(....)/, '$1 ') }); assert.ok(lg.ok); assert.match(lg.tok, /^[0-9a-f]{64}$/); assert.equal((await raw('/app', { act: 'login', code: c2.code })).error, 'code', 'второй раз код не работает');
  const old = await tgp(7, '/app', { act: 'code' }); skew += 21 * 60000; assert.equal((await raw('/app', { act: 'login', code: old.code })).error, 'code', 'через 20 минут код не работает');
  let last; for (let i = 0; i < 14; i++) last = await raw('/app', { act: 'login', code: String(10000000 + i) }, '9.9.9.9'); assert.equal(last.error, 'many');
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM app_tok WHERE h = ?').get(lg.tok).n, 0, 'сам ключ в базе не лежит');
  // ключ приложения никуда больше не пускает
  for (const p of ['/save', '/load', '/eco', '/score', '/admin/stats', '/club']) { const r = await S.route(new Request('https://x' + p, { method: 'POST', body: JSON.stringify({ tok: lg.tok, initData: lg.tok, act: 'state' }) }), env), b = await r.json(); assert.ok(!b.ok, p); }
  assert.equal((await raw('/app', { act: 'pull', tok: '0'.repeat(64) })).error, 'unauthorized'); assert.equal((await tgp(7, '/app', { act: 'push', car: {} })).ok, false);
  app.mem.set('acc', JSON.stringify({ tok: lg.tok, nick: lg.nick })); await app.A.sync();
  const same = (m) => assert.equal(JSON.stringify([app.S.d.cc, app.S.d.ccs]), JSON.stringify([tg.S.d.cc, tg.S.d.ccs]), m), club = (w) => `${w.S.d.cc.club} ${w.S.d.cc.season}/${w.S.d.cc.step}`;
  same('карьера приехала из Telegram'); assert.equal(app.S.d.coins, undefined, 'монеты и трофеи не переносятся');
  // самолёт: играем без сети, потом карьера возвращается без вопросов
  app.net = false; app.play((d) => { d.cc.step = 9; }); await app.A.sync(); app.net = true; await app.A.sync(); await tg.peek(); same('вернулась в Telegram'); assert.equal(club(tg), 'Динамо 2/9'); assert.equal(tg.S.d.coins, 5000); assert.equal(tg.asked.length + app.asked.length, 0, 'спрашивать нечего');
  await app.A.sync(); assert.equal((await tgp(7, '/app', { act: 'peek' })).p, null, 'второй раз не присылаем'); await tg.peek(); assert.equal(club(tg), 'Динамо 2/9');
  // Telegram взял копию, но сохранение ещё в пути, а в приложении уже сыграли дальше
  app.play((d) => { d.cc.step = 10; }); await app.A.sync(); await tg.A.peek(true); app.play((d) => { d.cc.step = 11; }); await app.A.sync(); await tg.save(); await tg.peek(); await app.A.sync(); same('обгон без вопроса'); assert.equal(club(tg), 'Динамо 2/11'); assert.equal(tg.asked.length + app.asked.length, 0);
  // сыграли в Telegram — приложение берёт само
  await app.A.sync(); tg.play((d) => { d.cc.step = 12; }); await tg.save(); await app.A.sync(); same(); assert.equal(club(app), 'Динамо 2/12'); assert.equal(app.asked.length, 0);
  // играли в двух местах: спрашивает приложение, остаётся выбранная, вторая сторона подхватывает
  for (const [pick, want] of [[true, 'Динамо 3/1'], [false, 'Динамо 2/20']]) {
    const base = JSON.stringify(tg.S.d.cc); app.net = false; app.play((d) => { d.cc.season = 3; d.cc.step = 1; }); tg.play((d) => { d.cc.season = 2; d.cc.step = 20; }); await tg.save(); app.net = true; app.pick = pick; const q = app.asked.length;
    await app.A.sync(); assert.equal(app.asked.length, q + 1, 'приложение спросило'); assert.match(app.asked[q].innerHTML, /Динамо[\s\S]*Сезон 3/); await tg.peek(); await app.A.sync(); await tg.peek(); same(); assert.equal(club(tg), want); assert.equal(tg.asked.length, 0, 'второй раз не спрашивают'); void base;
  }
  // то же, но первым открыли Telegram: спрашивает он
  for (const [pick, want] of [[true, 'Динамо 5/2'], [false, 'Динамо 4/4']]) {
    app.play((d) => { d.cc.season = 4; d.cc.step = 4; }); await app.A.sync(); tg.play((d) => { d.cc.season = 5; d.cc.step = 2; }); await tg.save(); tg.pick = pick; const q = tg.asked.length, q2 = app.asked.length;
    await tg.peek(); assert.equal(tg.asked.length, q + 1); await app.A.sync(); await app.A.sync(); await tg.peek(); same(); assert.equal(club(app), want); assert.equal(app.asked.length, q2);
  }
  // закрыли вопрос крестиком: обе карьеры на месте
  tg.pick = null; app.play((d) => { d.cc.step = 30; }); await app.A.sync(); tg.play((d) => { d.cc.step = 31; }); await tg.save(); const w0 = tg.A.peek(true); await new Promise((r) => setTimeout(r, 60)); tg.sheet.tap({ target: { closest: () => ({ dataset: { o: 'close' } }) } }); await w0; assert.equal(tg.S.d.cc.step, 31); assert.ok((await tgp(7, '/app', { act: 'peek' })).p, 'копия приложения ждёт ответа');
  // разные карьеры складываются вместе без вопроса; больше трёх — решает игрок
  const J = tg.A, mk = (...l) => ({ ccn: 0, cc: l[0] || null, ccs: [null, l[1] || null, l[2] || null] }), n = (x) => [x.cc, ...x.ccs].filter(Boolean).map((q) => q.club).sort().join();
  assert.equal(n(J.join(mk(car(1, 'А', 1, 1)), mk(car(2, 'Б', 1, 1)))), 'А,Б'); assert.equal(J.join(mk(car(1, 'А', 1, 1)), mk(car(1, 'А', 1, 2))), null); assert.equal(J.join(mk(car(1, 'А', 1, 1), car(2, 'Б', 1, 1)), mk(car(3, 'В', 1, 1), car(4, 'Г', 1, 1))), null);
  assert.equal(n(J.win(mk(car(1, 'А', 1, 1)), mk(car(1, 'А', 9, 9), car(2, 'Б', 1, 1)))), 'А,Б'); assert.equal(J.win(mk(car(1, 'А', 1, 1)), mk(car(1, 'А', 9, 9))).cc.season, 1);
  // начал без входа, подключил потом
  const g = client(0), t2 = client(8); g.A.start(); g.play((d) => { d.cc = car(50, 'Шахтёр', 1, 3); }); t2.play((d) => { d.cc = car(51, 'Черноморец', 1, 7); }); await t2.save(); const l8 = await raw('/app', { act: 'login', code: (await tgp(8, '/app', { act: 'code' })).code }); g.mem.set('acc', JSON.stringify({ tok: l8.tok, nick: 'x' }));
  await g.A.sync(); await t2.peek(); await g.A.sync(); assert.equal(n(t2.S.d), 'Черноморец,Шахтёр'); assert.equal(n(g.S.d), 'Черноморец,Шахтёр'); assert.equal(g.asked.length + t2.asked.length, 0);
  // мусор и часы из будущего
  assert.equal((await raw('/app', { act: 'push', tok: l8.tok, base: 0, car: { cct: D2.now() + 9e8 } })).error, 'clock'); assert.equal((await raw('/app', { act: 'push', tok: l8.tok, car: { cct: 5, cc: 'x' } })).ok, false);
  // статистика: офлайн-дни доходят, повтор пачки не считается, чужие цифры обрезаются
  const st = { act: 'stat', dev: 'a'.repeat(24), os: 'android', seq: 1, days: { [S.dayKey(D2.now())]: { n: 2, g: { 'career:coach': [3, 0], 'pz:sort': [1, 1], '<b>': [1, 1] } }, [S.dayKey(D2.now() - 864e5)]: { n: 1, g: {} }, '2020-01-01': { n: 5 } } };
  assert.ok((await raw('/app', st)).ok); assert.ok((await raw('/app', st)).dup); assert.equal((await raw('/app', { ...st, dev: '<x>' })).ok, false); assert.equal(sql.prepare("SELECT opens FROM app_ev WHERE game = 'career:coach' AND day = ?").get(S.dayKey(D2.now())).opens, 3); assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM app_day WHERE day = '2020-01-01'").get().n, 0);
  app.net = false; app.A.ev({ game: 'ng:wordle', kind: 'open' }); app.A.ev({ game: 'ng:wordle', kind: 'end' }); await app.A.sync(); app.net = true; app.pick = true; await app.A.sync(); assert.deepEqual({ ...sql.prepare("SELECT SUM(opens) AS o, SUM(ends) AS e FROM app_ev WHERE game = 'ng:wordle'").get() }, { o: 1, e: 1 });
  const live = await tgp(5, '/admin/stats', { live: 1 }); assert.ok(live.app.all >= 2 && live.app.tg === 2 && live.app.games.some((x) => x.title === 'Карьера тренера')); assert.equal((await tgp(7, '/admin/stats', { live: 1 })).app, undefined);
  // отключить можно с обеих сторон, карьера остаётся
  await tgp(8, '/app', { act: 'off' }); await g.A.sync(); assert.equal(g.mem.get('acc'), undefined); assert.ok(g.S.d.cc);
  assert.equal(errs.length, 0, errs[0] && errs[0].stack); console.log('Offline app: login, token rights, career both ways, conflicts, statistics passed');
})().catch((e) => { console.error(e); process.exit(1); });
