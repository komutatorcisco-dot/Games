// Статистика для админа: доступ только админу, числа сходятся с базой, старые поля на месте.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const sql = new DatabaseSync(':memory:');
const db = {
  prepare(text) {
    return { bind(...args) {
      let i = 0; const values = [];
      const query = text.replace(/\?(\d+)?/g, (_, n) => { values.push(args[n ? Number(n) - 1 : i++]); return '?'; });
      const stmt = sql.prepare(query);
      return { first: async () => stmt.get(...values) || null, all: async () => ({ results: stmt.all(...values) }), run: async () => { const r = stmt.run(...values); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } };
    }, async run() { return this.bind().run(); }, async first() { return this.bind().first(); }, async all() { return this.bind().all(); } };
  },
  async batch(items) { sql.exec('BEGIN'); try { const r = []; for (const x of items) r.push(await x.run()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } },
};
const sctx = { URLSearchParams, console, Date, crypto: require('node:crypto').webcrypto, TextEncoder, URL, Response, Request, fetch: () => { throw Error('Unexpected network'); } };
vm.createContext(sctx);
vm.runInContext(fs.readFileSync('server/worker.js', 'utf8').replace(/^export \{[^}]+\};/gm, '').replace('export default {', 'const worker = {').replace(/^export /gm, '') + '\nglobalThis.testAPI = { schema, setSetting, route, hmac, statsText, dayKey, wlKey };', sctx);
const S = sctx.testAPI;
const TOKEN = '1:test';
async function initData(id) {
  const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'T' }) });
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const sig = [...new Uint8Array(await S.hmac(await S.hmac('WebAppData', TOKEN), check))].map((b) => b.toString(16).padStart(2, '0')).join('');
  p.set('hash', sig); return p.toString();
}
(async () => {
  const env = { DB: db, BOT_TOKEN: TOKEN }, now = Date.now(), DAY = 864e5, key = (n) => S.dayKey(now - n * DAY);
  await S.schema(db); await S.setSetting(db, 'admins', JSON.stringify([5]));
  const seen = (id, ago, last, V) => { sql.prepare('INSERT INTO seen (id, nick, first, last, days, opens, writable, platform) VALUES (?, ?, ?, ?, ?, ?, 1, ?)').run(id, 'P' + id, now - ago * DAY, now - last * DAY, V.length, V.length, 'ios'); V.forEach((d) => sql.prepare('INSERT INTO visits (day, id) VALUES (?, ?)').run(key(d), id)); };
  seen(1, 5, 4, [5, 4]); seen(2, 5, 5, [5]); seen(3, 40, 2, [10, 2]); seen(4, 40, 40, []); seen(6, 0, 0, [0]);
  [[1, 0], [2, 1]].forEach(([c, b]) => sql.prepare('INSERT INTO bot (chat, started, blocked) VALUES (?, ?, ?)').run(c, now, b));
  sql.prepare('INSERT INTO refs (invitee, inviter, ts) VALUES (2, 1, ?)').run(now - DAY); sql.prepare("INSERT INTO presence (id, game, ts) VALUES (6, 'hub', ?)").run(now); sql.prepare("INSERT INTO presence (id, game, ts) VALUES (1, 'hub', ?)").run(now - DAY);
  [[1, 'pass', 100, 3], [1, 'legend', 39, 20], [2, 'legend', 0, 1]].forEach(([id, it, st, d], i) => sql.prepare('INSERT INTO purchases (id, item, season, stars, ts) VALUES (?, ?, ?, ?, ?)').run(id, it, i, st, now - d * DAY));
  const call = async (id) => { const r = await S.route(new Request('https://x/admin/stats', { method: 'POST', body: JSON.stringify({ initData: await initData(id) }) }), env); return { status: r.status, b: await r.json() }; };
  const no = await call(6); assert.equal(no.status, 403); assert.equal(no.b.total, undefined);
  // дивизионы и викенд-лига: очки не больше, чем дают победы; чужие выходные не засчитываются
  const post = async (id, path, body) => (await S.route(new Request('https://x' + path, { method: 'POST', body: JSON.stringify({ initData: await initData(id), ...body }) }), env)).json(), wk = S.wlKey(now);
  await post(1, '/score', { xp: 1, div: { pts: 260, w: 10, dr: 1, l: 2 }, wl: { key: wk, w: 7, n: 9 } }); await post(2, '/score', { xp: 1, div: { pts: 99999, w: 2, dr: 0, l: 0 }, wl: { key: '2020-01-03', w: 10, n: 10 } }); await post(3, '/score', { xp: 1, div: { pts: 0, w: 0, dr: 0, l: 1 }, wl: { key: wk, w: 50, n: 50 } });
  const td = await post(2, '/top', { scope: 'div' }), tw = await post(1, '/top', { scope: 'wl' }); assert.equal(td.rows.map((r) => r.score).join(), '260,60'); assert.equal(td.me.place, 2); assert.equal(tw.rows.map((r) => r.score).join(), '10,7'); assert.equal(tw.me.place, 2);
  await post(1, '/score', { xp: 1, div: { pts: 290, w: 11, dr: 1, l: 2 } }); assert.equal((await post(1, '/top', { scope: 'wl' })).me.score, 7, 'без викенд-лиги в запросе прошлый результат остаётся');
  assert.equal(S.wlKey(Date.parse('2027-01-03T20:59:00Z')), '2027-01-01'); assert.equal(S.wlKey(Date.parse('2027-01-05T10:00:00Z')), '2027-01-01'); assert.equal(S.wlKey(Date.parse('2026-12-31T21:30:00Z')), '2027-01-01');
  const { b } = await call(5); assert.ok(b.ok); assert.equal(b.divSum.n, 3); assert.equal(b.divs.map((d) => d.i + ':' + d.n).join(), '2:1,0:2'); assert.equal(b.wl.n, 2); assert.equal(b.total, 5); assert.equal(b.live, 1); assert.equal(b.dau30.length, 30); assert.equal(b.dau30[29].day, key(0)); assert.equal(b.dau30[29].n, 1); assert.equal(b.dau30[29].fresh, 1); assert.equal(b.dau30[24].n, 2);
  assert.equal(b.wau, 4); assert.equal(b.wau0, 1); assert.equal(b.mau, 4); assert.equal(b.ret1, 50, 'один из двух новых вернулся на следующий день'); assert.equal(b.ret30, 50);
  assert.equal(b.bot.all, 2); assert.equal(b.bot.off, 1); assert.equal(b.refs.all, 1); assert.equal(b.refs.w, 1); assert.equal(b.money30.stars, 139); assert.equal(b.payers, 1); assert.equal(b.money.find((m) => m.item === 'legend').title, 'Легендарный пак'); assert.equal(b.money.find((m) => m.item === 'pass').title, 'Премиум-пропуск');
  // «Сейчас»: где игроки, пик часа, онлайн-матчи по режимам; чужим закрыто
  await post(6, '/presence', { act: 'heartbeat', game: 'career:coach' }); await post(2, '/presence', { act: 'heartbeat', game: 'div' }); await post(3, '/presence', { act: 'heartbeat', game: '<b>' });
  sql.prepare("UPDATE presence SET game = 'career:coach' WHERE id = 6").run();
  assert.equal((await post(2, '/mm', { act: 'find', game: 'div', code: 'AAAAA', nick: 'А' })).role, 'host'); const j = await post(3, '/mm', { act: 'find', game: 'div', code: 'BBBBB', nick: 'Б' }); assert.equal(j.role, 'join'); assert.equal(j.code, 'AAAAA');
  await post(1, '/mm', { act: 'find', game: 'duel', code: 'CCCCC', nick: 'В' });
  assert.equal((await post(6, '/admin/stats', { live: 1 })).total, undefined); const L = await post(5, '/admin/stats', { live: 1 });
  assert.equal(L.total, 3); assert.equal(L.modes.map((m) => m.title).sort().join(), 'В меню,Дивизионы, онлайн,Карьера тренера'); assert.equal(L.who.length, 3); assert.equal(L.visits, 1); assert.equal(L.seek.length, 1); assert.equal(L.seek[0].n, 1);
  assert.equal(L.played.length, 1); assert.equal(L.played[0].today, 1); assert.equal(L.played[0].week, 1); assert.equal(L.hours.length, 24); assert.ok(Math.max(...L.hours) >= 1);
  const t = S.statsText(b); assert.ok(!/undefined|NaN|null/.test(t), t); assert.match(t, /сейчас в игре: 1/); console.log('Admin stats: access, counts, bot text passed');
})().catch((e) => { console.error(e); process.exit(1); });
