// Сервер игр бота @JacksonGamesbot: Cloudflare Worker (бесплатный тариф) + база Cloudflare D1.
//   GET  /invoice?stars=100        — счёт в Telegram Stars для доната;
//   GET  /invoice?item=pass&season=N&initData=… — счёт на премиум-пропуск сезона (покупка записывается в purchases);
//   POST /webhook                  — обновления бота: подтверждение оплаты, /start;
//   POST /score                    — игрок присылает свой опыт и результат «Игрока дня»;
//   POST /top                      — таблица лидеров: неделя, всё время, «Игрок дня» сегодня;
//   POST /hello                    — игрок открыл приложение (для статистики), ответ: админ он или нет;
//   POST /event                    — пачка событий: какую игру открыли, доиграли, сколько длилась;
//   POST /report                   — «Нашёл ошибку»: сообщение уходит админу в бота;
//   POST /admin/stats              — статистика для админа (экран в приложении);
//   scheduled (Cron)               — по понедельникам в 10:00 по Европе бот пишет игрокам про новую игру недели.
// Кто прислал данные, сервер узнаёт по подписи Telegram (initData), подделать чужой результат нельзя.
// Секреты: BOT_TOKEN (токен бота), WEBHOOK_SECRET (любая строка). База: D1, привязка с именем DB.
// Админ: напиши боту «/admin <WEBHOOK_SECRET>» — после этого бот присылает тебе ошибки, команды /stats и /broadcast.

const ALLOWED = [50, 100, 250, 500, 1000];
const PASS_STARS = 100; // цена премиум-пропуска (как в js/rewards.js)
const ORIGIN = 'https://komutatorcisco-dot.github.io';
// тестовая версия (.github/workflows/preview.yml): сама ходит только на проверочный сервер; вход по-прежнему по подписи Telegram
const PREVIEW_ORIGIN = 'https://jackson-games-preview.pages.dev';
const CHANNEL = '@oldjacksons'; // канал «Старики Джексоны»: играть могут только подписчики
const TOP = 50;

// Social preferences. The public showcase never trusts the showcase request itself: cards are checked
// against the server-stored save (and server grant records for special cards) whenever either changes.
const socialReady = new WeakMap();
async function socialSchema(db) {
  if (!socialReady.has(db)) socialReady.set(db, db.prepare(`CREATE TABLE IF NOT EXISTS social_profiles (
    uid INTEGER PRIMARY KEY, handle TEXT NOT NULL UNIQUE, revision INTEGER NOT NULL DEFAULT 0,
    data TEXT NOT NULL DEFAULT '{"favorites":{},"showcase":[null,null,null],"public":false}')`).run()
    .then(() => db.prepare('CREATE INDEX IF NOT EXISTS daily_won_id ON daily (id) WHERE won = 1').run())
    // витрина, которую видят другие: только карточки, найденные сервером в сохранении игрока
    .then(() => db.prepare('CREATE TABLE IF NOT EXISTS social_shown (uid INTEGER PRIMARY KEY, keys TEXT NOT NULL, ts INTEGER NOT NULL)').run())
    .catch(e => { socialReady.delete(db); throw e; }));
  return socialReady.get(db);
}
const socialOn = env => env.SOCIAL_ENABLED !== '0';
const socialHandleCache = new WeakMap();
const socialKey = k => typeof k === 'string' && k.length > 0 && k.length <= 120 && !['__proto__', 'constructor', 'prototype'].includes(k) && !/[\x00-\x1f]/.test(k);
function socialEdit(data, op) {
  const d = JSON.parse(JSON.stringify(data));
  if (!op || typeof op !== 'object') throw Error('bad operation');
  if (op.type === 'favorite' && socialKey(op.key) && typeof op.value === 'boolean') {
    if (op.value) d.favorites[op.key] = true; else delete d.favorites[op.key];
    if (Object.keys(d.favorites).length > 5000) throw Error('too many favorites');
  } else if (op.type === 'showcase' && Array.isArray(op.keys) && op.keys.length === 3 && op.keys.every(k => k === null || socialKey(k)) && new Set(op.keys.filter(Boolean)).size === op.keys.filter(Boolean).length) {
    // Private preferences only, NOT proof that these cards are owned.
    d.showcase = op.keys.slice();
  } else if (op.type === 'privacy' && typeof op.value === 'boolean') { d.public = op.value; d.pset = true; }
  else throw Error('bad operation');
  return d;
}
// Свободные копии в сохранении на сервере: own − used (как Cards.spare на клиенте).
function saveSpare(save, key) {
  const c = save && save.cards;
  if (!c || typeof c.own !== 'object' || !c.own || !Object.prototype.hasOwnProperty.call(c.own, key)) return 0;
  const used = c.used && typeof c.used === 'object' && Object.prototype.hasOwnProperty.call(c.used, key) ? Number(c.used[key]) || 0 : 0;
  return Math.max(0, Math.floor(Number(c.own[key]) || 0) - Math.floor(used));
}
// Особые карточки выдаёт только сервер — без его записи о выдаче карточку не показываем, что бы ни было в сохранении.
const SERVER_GRANTED = /^(FL|UL):/;
async function verifyShowcase(db, uid, showcase, save) {
  const keys = [0, 1, 2].map((i) => { const k = Array.isArray(showcase) ? showcase[i] : null; return socialKey(k) && saveSpare(save, k) >= 1 ? k : null; });
  for (let i = 0; i < 3; i++) {
    if (!keys[i] || !SERVER_GRANTED.test(keys[i])) continue;
    const g = await db.prepare('SELECT 1 AS ok FROM legend_claims WHERE uid = ? AND card = ?').bind(uid, keys[i]).first();
    if (!g) keys[i] = null;
  }
  const json = JSON.stringify(keys);
  // пишем только если витрина изменилась
  await db.prepare('INSERT INTO social_shown (uid, keys, ts) VALUES (?1, ?2, ?3) ON CONFLICT(uid) DO UPDATE SET keys = ?2, ts = ?3 WHERE keys != ?2').bind(uid, json, Date.now()).run();
  return keys;
}
async function shownFor(db, uid) {
  const r = await db.prepare('SELECT keys FROM social_shown WHERE uid = ?').bind(uid).first();
  try { const k = r ? JSON.parse(r.keys) : null; return Array.isArray(k) ? k.slice(0, 3) : [null, null, null]; } catch (e) { return [null, null, null]; }
}
// новое сохранение: если у игрока есть витрина — перепроверяем её (сданная в ИПК карточка исчезает)
async function reverifyOnSave(env, uid, save) {
  if (!socialOn(env)) return;
  try {
    await socialSchema(env.DB);
    const p = await env.DB.prepare('SELECT data FROM social_profiles WHERE uid = ?').bind(uid).first();
    if (!p) return;
    const sc = JSON.parse(p.data).showcase;
    if (Array.isArray(sc) && sc.some(Boolean)) await verifyShowcase(env.DB, uid, sc, save);
    else await env.DB.prepare('DELETE FROM social_shown WHERE uid = ?').bind(uid).run();
  } catch (e) { /* витрина никогда не мешает сохранению */ }
}
async function socialHandles(env, ids) {
  if (!socialOn(env) || !ids.length) return {};
  await socialSchema(env.DB);
  const keys = [...new Set(ids)].filter(Number.isSafeInteger);
  if (!keys.length) return {};
  let cache = socialHandleCache.get(env.DB);
  if (!cache) { cache = new Map(); socialHandleCache.set(env.DB, cache); }
  const now = Date.now(), missing = keys.filter(k => !cache.has(k) || cache.get(k).until <= now);
  // Immutable handles only. Never cache profile privacy or card ownership.
  for (let i = 0; i < missing.length; i += 90) {
    const batch = missing.slice(i, i + 90);
    const rows = (await env.DB.prepare(`SELECT uid, handle FROM social_profiles WHERE uid IN (${batch.map(() => '?').join(',')})`).bind(...batch).all()).results;
    const found = new Map(rows.map(r => [r.uid, r.handle]));
    // у игрока ещё нет кода профиля (не открывал витрину) — создаём один раз, чтобы ник в рейтинге и клубе открывал профиль
    const fresh = batch.filter((k) => !found.has(k)).map((k) => [k, crypto.randomUUID().replace(/-/g, '')]);
    if (fresh.length) {
      await env.DB.batch(fresh.map(([k, h]) => env.DB.prepare('INSERT OR IGNORE INTO social_profiles (uid, handle) VALUES (?, ?)').bind(k, h)));
      // перечитываем: параллельный запрос мог успеть создать свой код
      const again = (await env.DB.prepare(`SELECT uid, handle FROM social_profiles WHERE uid IN (${fresh.map(() => '?').join(',')})`).bind(...fresh.map(([k]) => k)).all()).results;
      again.forEach((r) => found.set(r.uid, r.handle));
    }
    for (const k of batch) cache.set(k, { handle: found.get(k) || null, until: now + 60000 });
  }
  const result = Object.fromEntries(keys.filter(k => cache.get(k)?.handle).map(k => [k, cache.get(k).handle]));
  while (cache.size > 512) cache.delete(cache.keys().next().value);
  return result;
}
// профиль открыт, как в Brawl Stars, пока игрок сам не закрыл его в настройке (pset — настройку трогали)
const isPublic = (d) => (d && d.pset ? d.public === true : true);
async function social(env, user, body) {
  if (!socialOn(env)) return { ok: false, disabled: true };
  const db = env.DB; await schema(db); await socialSchema(db);
  if (body.act === 'profile') {
    if (!/^[a-f0-9]{32}$/.test(body.handle || '')) return { ok: false, error: 'unavailable' };
    const row = await db.prepare('SELECT uid, data FROM social_profiles WHERE handle = ?').bind(body.handle).first();
    if (!row) return { ok: false, error: 'unavailable' };
    if (!isPublic(JSON.parse(row.data))) return { ok: true, private: true };
    const u = await db.prepare('SELECT nick, emoji, xp FROM users WHERE id = ?').bind(row.uid).first();
    const t = await db.prepare('SELECT trophies FROM ustats WHERE id = ?').bind(row.uid).first();
    // «Игрок дня»: частичный индекс только по победам — без перебора всей таблицы daily на каждый просмотр профиля
    const d = await db.prepare('SELECT 1 AS n FROM daily WHERE id = ? AND won = 1 LIMIT 1').bind(row.uid).first();
    // для профиля: клуб, победы в играх, дни в игре, турниры драфта — всё по первичным ключам и индексам, без перебора таблиц
    const cl = await db.prepare('SELECT c.name, c.emoji FROM cmembers m JOIN clubs c ON c.id = m.club WHERE m.id = ?').bind(row.uid).first();
    const gw = await db.prepare('SELECT COALESCE(SUM(wins), 0) AS n FROM gwins WHERE id = ? AND game NOT LIKE \'wch:%\'').bind(row.uid).first();
    const sn = await db.prepare('SELECT days FROM seen WHERE id = ?').bind(row.uid).first();
    const dt = await db.prepare('SELECT COUNT(*) AS n FROM draft_tours WHERE uid = ?').bind(row.uid).first();
    const showcase = await shownFor(db, row.uid);
    const xp = Math.max(0, Number(u && u.xp) || 0);
    const thresholds = [0, 60, 180, 400, 800, 1400, 2400, 4000];
    // Existing profile statistics are server-stored but retain legacy client-result trust limitations.
    // Витрина — только проверенная сервером (social_shown), а не то, что игрок выбрал.
    return { ok: true, private: false, nick: String(u && u.nick || 'Игрок').slice(0, 32), emoji: String(u && u.emoji || '⚽').slice(0, 16),
      level: thresholds.filter(n => xp >= n).length, trophies: Math.max(0, Math.min(15000, Number(t && t.trophies) || 0)),
      achievements: d && d.n > 0 ? ['Игрок дня'] : [], showcase, showcaseEnabled: true,
      // подтверждено сервером: особые карточки прошли проверку записи о выдаче (legend_claims); обычные — только по сохранению игрока
      verified: showcase.map((k) => !!k && SERVER_GRANTED.test(k)),
      club: cl ? { name: String(cl.name || '').slice(0, 32), emoji: String(cl.emoji || '⚽').slice(0, 16) } : null,
      wins: Math.max(0, Number(gw && gw.n) || 0), days: Math.max(0, Number(sn && sn.days) || 0), drafts: Math.max(0, Number(dt && dt.n) || 0) };
  }
  if (!['self', 'edit'].includes(body.act)) return { ok: false, error: 'bad operation' };
  let row = await db.prepare('SELECT handle, revision, data FROM social_profiles WHERE uid = ?').bind(user.id).first();
  if (!row) {
    const handle = crypto.randomUUID().replace(/-/g, '');
    await db.prepare('INSERT OR IGNORE INTO social_profiles(uid, handle) VALUES (?, ?)').bind(user.id, handle).run();
    row = await db.prepare('SELECT handle, revision, data FROM social_profiles WHERE uid = ?').bind(user.id).first();
  }
  let conflict = false;
  if (body.act === 'edit') {
    if (!Number.isSafeInteger(body.revision) || body.revision < 0) return { ok: false, error: 'bad revision' };
    let data; try {
      const ops = body.ops === undefined ? [body.op] : body.ops;
      if (!Array.isArray(ops) || !ops.length || ops.length > 100) throw Error('bad batch');
      data = ops.reduce(socialEdit, JSON.parse(row.data));
    } catch (_) { return { ok: false, error: 'bad operation' }; }
    conflict = row.revision !== body.revision;
    if (!conflict && JSON.stringify(data) !== row.data) {
      const result = await db.prepare('UPDATE social_profiles SET data = ?, revision = revision + 1 WHERE uid = ? AND revision = ?').bind(JSON.stringify(data), user.id, body.revision).run();
      conflict = result.meta.changes !== 1;
      row = await db.prepare('SELECT handle, revision, data FROM social_profiles WHERE uid = ?').bind(user.id).first();
      if (!conflict && (body.ops === undefined ? [body.op] : body.ops).some((o) => o && o.type === 'showcase')) {
        const sv = await db.prepare('SELECT data FROM saves WHERE id = ?').bind(user.id).first();
        let save = null; try { save = sv ? JSON.parse(sv.data) : null; } catch (e) { save = null; }
        await verifyShowcase(db, user.id, JSON.parse(row.data).showcase, save);
      }
    }
  }
  const pd = JSON.parse(row.data);
  return { ok: !conflict, conflict, handle: row.handle, revision: row.revision, ...pd, public: isPublic(pd), shown: await shownFor(db, user.id), showcaseEnabled: true };
}

// ключ бота без случайных пробелов и переносов строки (при вставке в панель Cloudflare с телефона они прилипают)
const botToken = (env) => String(env.BOT_TOKEN || '').trim();
let healthBot = null;
const tg = (env, method, body) => fetch(`https://api.telegram.org/bot${botToken(env)}/${method}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
}).then((r) => r.json());

// Ответы разрешены сайту игр; ALLOW_ORIGIN — ещё один адрес (например, для проверки на своём компьютере)
function cors(res, request, env) {
  const from = request.headers.get('origin');
  res.headers.set('access-control-allow-origin', from && (from === env.ALLOW_ORIGIN || from === PREVIEW_ORIGIN) ? from : ORIGIN);
  res.headers.set('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.headers.set('access-control-allow-headers', 'content-type');
  res.headers.set('vary', 'origin');
  return res;
}
const json = (data, status = 200) => Response.json(data, { status });

// ---------- время ----------
// «Игрок дня» меняется в полночь по Москве. Рейтинг недели обнуляется в понедельник в 10:00 по центральноевропейскому
// времени (Берлин, Париж, Мадрид; летнее время учитывается).
const msk = (t = Date.now()) => new Date(t + 3 * 3600e3);
const dayKey = (t) => msk(t).toISOString().slice(0, 10);
const WEEK_TZ = 'Europe/Berlin', WEEK_HOUR = 10;
// на сколько часы в Европе впереди UTC в момент t
function tzOffset(t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: WEEK_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(t / 1000) * 1000;
}
// неделя = дата её понедельника; новая неделя начинается в понедельник в 10:00 по Европе
function weekKey(t = Date.now()) {
  const d = new Date(t + tzOffset(t) - WEEK_HOUR * 3600e3), wd = (d.getUTCDay() + 6) % 7; // 0 = понедельник
  return new Date(d.getTime() - wd * 864e5).toISOString().slice(0, 10);
}
// когда закончится текущая неделя (момент в UTC)
function weekEnd(t = Date.now()) {
  const local = Date.parse(weekKey(t)) + 7 * 864e5 + WEEK_HOUR * 3600e3; // понедельник 10:00 по часам Европы
  let end = local - tzOffset(local);
  end = local - tzOffset(end); // поправка, если между ними был переход на летнее/зимнее время
  return end;
}

// ---------- проверка подписи Telegram (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) ----------
const enc = new TextEncoder();
const hmac = async (key, data) => {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
};
export { weekKey, weekEnd };
export async function verifyInit(initData, token, maxAgeSec = 7 * 86400) {
  if (!initData || !token) return null;
  const p = new URLSearchParams(initData), hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await hmac('WebAppData', token);
  const sig = [...new Uint8Array(await hmac(secret, check))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (sig !== hash) return null;
  const authDate = Number(p.get('auth_date'));
  const age = Date.now() / 1000 - authDate;
  if (!Number.isFinite(authDate) || authDate <= 0 || age < -120 || age > maxAgeSec) return null;
  try { const u = JSON.parse(p.get('user')); if (u && u.id) u.start_param = p.get('start_param') || ''; return u && u.id ? u : null; } catch (e) { return null; }
}

// ---------- база ----------
let ready = false;
async function schema(db) {
  if (ready) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, nick TEXT, emoji TEXT, xp INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0, day TEXT, gained INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS weekly (week TEXT NOT NULL, id INTEGER NOT NULL, start INTEGER NOT NULL, xp INTEGER NOT NULL, PRIMARY KEY (week, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS daily (day TEXT NOT NULL, id INTEGER NOT NULL, tries INTEGER NOT NULL, won INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (day, id))'),
    db.prepare('CREATE INDEX IF NOT EXISTS users_xp ON users (xp DESC)'),
    // статистика: кто заходил, по дням; события игр; ошибки; настройки (кто админ, когда была рассылка); кто запускал бота
    db.prepare('CREATE TABLE IF NOT EXISTS seen (id INTEGER PRIMARY KEY, nick TEXT, first INTEGER NOT NULL, last INTEGER NOT NULL, days INTEGER NOT NULL DEFAULT 1, opens INTEGER NOT NULL DEFAULT 1, writable INTEGER NOT NULL DEFAULT 0, platform TEXT, lastday TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, id INTEGER NOT NULL, PRIMARY KEY (day, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS events (day TEXT NOT NULL, id INTEGER NOT NULL, game TEXT NOT NULL, kind TEXT NOT NULL, ms INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS events_day ON events (day, game)'),
    // события игр теперь копятся счётчиками (одна строка на день+игру+тип), а не строкой на каждое нажатие
    db.prepare('CREATE TABLE IF NOT EXISTS evd (day TEXT NOT NULL, game TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, game, kind))'),
    db.prepare('CREATE TABLE IF NOT EXISTS evu (day TEXT NOT NULL, game TEXT NOT NULL, id INTEGER NOT NULL, PRIMARY KEY (day, game, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS reports (ts INTEGER NOT NULL, id INTEGER NOT NULL, nick TEXT, text TEXT, info TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS bot (chat INTEGER PRIMARY KEY, started INTEGER NOT NULL, blocked INTEGER NOT NULL DEFAULT 0)'),
    // Track manual broadcast update IDs: Telegram may retry a slow webhook request.
    db.prepare('CREATE TABLE IF NOT EXISTS tg_broadcast_updates (id INTEGER PRIMARY KEY, received INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS event_batches (uid INTEGER NOT NULL, id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (uid, id))'),
    db.prepare('CREATE INDEX IF NOT EXISTS event_batches_ts ON event_batches (ts)'), // почасовая уборка без перебора таблицы
    db.prepare('CREATE TABLE IF NOT EXISTS names (game TEXT PRIMARY KEY, title TEXT)'),
    db.prepare('CREATE INDEX IF NOT EXISTS weekly_xp ON weekly (week, xp)'),
    // друзья: кто пришёл по чьей ссылке ?startapp=ref_<id> — связь в обе стороны
    // покупки за звёзды: сезонный пропуск
    db.prepare('CREATE TABLE IF NOT EXISTS purchases (id INTEGER NOT NULL, item TEXT NOT NULL, season INTEGER NOT NULL DEFAULT 0, stars INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, PRIMARY KEY (id, item, season))'),
    db.prepare('CREATE TABLE IF NOT EXISTS payment_receipts (charge TEXT PRIMARY KEY, id INTEGER NOT NULL, item TEXT NOT NULL, purchase INTEGER NOT NULL, stars INTEGER NOT NULL, ts INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS friends (a INTEGER NOT NULL, b INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (a, b))'),
    // трофеи и победы по играм (для таблиц), кубок драфта недели
    db.prepare('CREATE TABLE IF NOT EXISTS ustats (id INTEGER PRIMARY KEY, trophies INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS dstats (id INTEGER PRIMARY KEY, pts INTEGER NOT NULL DEFAULT 0, w INTEGER NOT NULL DEFAULT 0, dr INTEGER NOT NULL DEFAULT 0, l INTEGER NOT NULL DEFAULT 0, wk TEXT NOT NULL DEFAULT \'\', ww INTEGER NOT NULL DEFAULT 0, wn INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0)'), // дивизионы и викенд-лига (30.12)
    db.prepare('CREATE TABLE IF NOT EXISTS div_sq (uid INTEGER PRIMARY KEY, nick TEXT, emo TEXT, di INTEGER NOT NULL, sq TEXT NOT NULL, ovr INTEGER NOT NULL, ts INTEGER NOT NULL)'), // составы дивизионов (14.11)
    db.prepare('CREATE INDEX IF NOT EXISTS div_sq_di ON div_sq (di, ts DESC)'),
    // лига канала (22.11): трофеи за неделю (tro − start на начало недели) и награды за места прошлых недель
    db.prepare('CREATE TABLE IF NOT EXISTS wtro (week TEXT NOT NULL, id INTEGER NOT NULL, start INTEGER NOT NULL, tro INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (week, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS lprize (week TEXT NOT NULL, id INTEGER NOT NULL, place INTEGER NOT NULL, score INTEGER NOT NULL, got INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (week, id))'),
    db.prepare('CREATE INDEX IF NOT EXISTS lprize_id ON lprize (id, got)'),
    db.prepare('CREATE INDEX IF NOT EXISTS ustats_tro ON ustats (trophies DESC)'),
    db.prepare('CREATE INDEX IF NOT EXISTS ustats_top ON ustats (trophies DESC, updated ASC)'), // топ-50 без сортировки всей таблицы
    db.prepare('CREATE TABLE IF NOT EXISTS gwins (id INTEGER NOT NULL, game TEXT NOT NULL, wins INTEGER NOT NULL, PRIMARY KEY (id, game))'),
    db.prepare('CREATE INDEX IF NOT EXISTS gwins_game ON gwins (game, wins DESC)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cup (week TEXT NOT NULL, id INTEGER NOT NULL, wins INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (week, id))'),
    // клубы
    db.prepare('CREATE TABLE IF NOT EXISTS clubs (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, emoji TEXT, owner INTEGER NOT NULL, created INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cmembers (id INTEGER PRIMARY KEY, club INTEGER NOT NULL, joined INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cmembers_club ON cmembers (club)'),
    // клуб как в Clash Royale: роли, описание и порог трофеев, чат, запросы карточек и подарки от соклубников
    db.prepare('CREATE TABLE IF NOT EXISTS crole (id INTEGER PRIMARY KEY, role INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cinfo (club INTEGER PRIMARY KEY, descr TEXT, mintro INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cchat (id INTEGER PRIMARY KEY AUTOINCREMENT, club INTEGER NOT NULL, uid INTEGER NOT NULL, ts INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT, meta TEXT)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cchat_club ON cchat (club, id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cchat_uid ON cchat (uid, kind, id)'), // «не так быстро» в чате клуба
    db.prepare('CREATE TABLE IF NOT EXISTS croom (uid INTEGER PRIMARY KEY, club INTEGER NOT NULL, game TEXT NOT NULL, code TEXT NOT NULL, ts INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS croom_club ON croom (club, ts)'), // вызовы клуба при каждом открытии экрана клуба
    db.prepare('CREATE INDEX IF NOT EXISTS purchases_id ON purchases (id)'),
    // победы за неделю на игрока — счётчик, чтобы клуб и лига не пересчитывали всю таблицу событий
    db.prepare('CREATE TABLE IF NOT EXISTS cwins (id INTEGER NOT NULL, week TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (week, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS creq (id INTEGER PRIMARY KEY AUTOINCREMENT, club INTEGER NOT NULL, uid INTEGER NOT NULL, card TEXT NOT NULL, rar TEXT NOT NULL, need INTEGER NOT NULL, got INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cgift (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, card TEXT NOT NULL, frm TEXT, ts INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cdon (id INTEGER NOT NULL, week TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (id, week))'),
    db.prepare('CREATE INDEX IF NOT EXISTS creq_club ON creq (club, ts)'),
    db.prepare('CREATE INDEX IF NOT EXISTS creq_uid ON creq (uid, ts)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cgift_uid ON cgift (uid, done)'),
    // напоминания: можно ли писать и когда писали последний раз
    db.prepare('CREATE TABLE IF NOT EXISTS prefs (id INTEGER PRIMARY KEY, remind INTEGER NOT NULL DEFAULT 1, reminded TEXT)'),
    // подбор соперника для онлайн-дуэли
    db.prepare('CREATE TABLE IF NOT EXISTS mm (id INTEGER PRIMARY KEY, code TEXT NOT NULL, nick TEXT, emo TEXT, ts INTEGER NOT NULL, paired INTEGER)'),
    // очередь онлайна по режимам: дуэль, драфт, козыри… (сводим только игроков одного режима)
    // резервная копия сохранения игрока: храним самую «продвинутую» (больше трофеев; при равенстве — новее)
    db.prepare('CREATE TABLE IF NOT EXISTS saves (id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, tro INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL)'),
    db.prepare("CREATE TABLE IF NOT EXISTS mmg (id INTEGER PRIMARY KEY, game TEXT NOT NULL DEFAULT 'duel', code TEXT NOT NULL, nick TEXT, emo TEXT, ts INTEGER NOT NULL, paired INTEGER)"),
    // очередь поиска: без индексов каждый запрос «найти соперника» перебирал всю очередь (квадратичный рост)
    db.prepare('CREATE INDEX IF NOT EXISTS mmg_wait ON mmg (game, paired, ts)'),
    db.prepare('DROP INDEX IF EXISTS mmg_ts'), // лишний индекс удваивал записи при каждом обновлении очереди
    db.prepare('CREATE TABLE IF NOT EXISTS rooms (room TEXT PRIMARY KEY, host INTEGER NOT NULL, guest INTEGER, created INTEGER NOT NULL, seen0 INTEGER NOT NULL, seen1 INTEGER, closed INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS rmsg (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, side INTEGER NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL)'),
    // сообщения соперника: (room, side, id) — опрос читает только новые чужие строки, уборка — по префиксу room
    db.prepare('CREATE INDEX IF NOT EXISTS rmsg_rsi ON rmsg (room, side, id)'),
    db.prepare('DROP INDEX IF EXISTS rmsg_room'),
    db.prepare('DROP INDEX IF EXISTS rmsg_ts'),
    db.prepare('CREATE INDEX IF NOT EXISTS rooms_created ON rooms (created)'),
    db.prepare("CREATE TABLE IF NOT EXISTS presence (id INTEGER PRIMARY KEY, game TEXT NOT NULL DEFAULT 'hub', ts INTEGER NOT NULL)"),
    db.prepare('CREATE INDEX IF NOT EXISTS presence_ts ON presence (ts)'),
    db.prepare("CREATE TABLE IF NOT EXISTS draft_tours (attempt INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, roster TEXT NOT NULL, state TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', claimed INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL, UNIQUE(uid, roster))"),
    db.prepare('CREATE INDEX IF NOT EXISTS draft_tours_uid ON draft_tours (uid, updated DESC)'),
    // испытания серий («Забытые легенды»): отметки заданий и однократная выдача карточки
    db.prepare('CREATE TABLE IF NOT EXISTS legend_marks (uid INTEGER NOT NULL, mark TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (uid, mark))'),
    db.prepare('CREATE TABLE IF NOT EXISTS legend_claims (uid INTEGER NOT NULL, card TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (uid, card))'),
    // приглашения: у новичка один пригласивший; награду за друга выдаёт сервер один раз (claimed), ступени — один раз (ref_miles)
    db.prepare('CREATE TABLE IF NOT EXISTS refs (invitee INTEGER PRIMARY KEY, inviter INTEGER NOT NULL, ts INTEGER NOT NULL, claimed INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS refs_inviter ON refs (inviter, ts)'),
    db.prepare('CREATE TABLE IF NOT EXISTS ref_miles (id INTEGER NOT NULL, mile INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (id, mile))'),
  ]);
  if (!(await db.prepare("SELECT v FROM settings WHERE k = 'migration:trophy-cap-11000'").bind().first())) {
    await db.batch([
      db.prepare('UPDATE ustats SET trophies = 11000 WHERE trophies > 11000'),
      db.prepare('UPDATE saves SET tro = 11000 WHERE tro > 11000'),
      db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('migration:trophy-cap-11000', '1')"),
    ]);
  }
  ready = true;
}
const clean = (s, n) => String(s || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n);

// Опыт растёт только вверх и не больше PER_DAY за сутки по Москве (защита от правки очков в браузере).
// За одну победу дают 6–25 опыта, так что 2500 в день — это сотня побед.
const FIRST_MAX = 5000, PER_DAY = 2500;

// дата пятницы викенд-лиги по Москве (идёт или последняя прошедшая); на проверочном сервере в будни — пробный заход дня. То же правило — js/xdraft/week.js
function wlKey(now) {
  const m = new Date(now + 3 * 3600e3), d = m.getUTCDay(); if (STAGING && d > 0 && d < 5) return 'test' + m.toISOString().slice(0, 10);
  return new Date(m.getTime() - ((d + 2) % 7) * 864e5).toISOString().slice(0, 10);
}
async function saveScore(env, user, body) {
  const db = env.DB, now = Date.now();
  await schema(db);
  const id = user.id;
  const nick = clean(body.nick, 16) || null, emoji = clean(body.emoji, 4) || null; // нет в запросе — оставляем прежние
  const fallback = clean(user.username || user.first_name, 16) || 'Игрок';
  let xp = Math.max(0, Math.floor(Number(body.xp) || 0));
  const today = dayKey(now);
  const old = await db.prepare('SELECT xp, day, gained FROM users WHERE id = ?').bind(id).first();
  let gained = 0;
  if (old) {
    const before = old.day === today ? old.gained : 0;
    xp = Math.max(old.xp, Math.min(xp, old.xp + Math.max(0, PER_DAY - before)));
    gained = before + (xp - old.xp);
  } else xp = Math.min(xp, FIRST_MAX);
  const wk = weekKey(now);
  // неделя: очки считаются от опыта на начало недели (у новичка — с нуля, у давнего игрока его прошлый опыт не в счёт)
  const start = old ? old.xp : (xp <= 300 ? 0 : xp);
  const ops = [
    db.prepare(`INSERT INTO users (id, nick, emoji, xp, updated, day, gained) VALUES (?1, COALESCE(?2, ?8), COALESCE(?3, '⚽'), ?4, ?5, ?6, ?7)
      ON CONFLICT(id) DO UPDATE SET nick = COALESCE(?2, nick), emoji = COALESCE(?3, emoji), xp = ?4, updated = ?5, day = ?6, gained = ?7
      WHERE xp != ?4 OR nick IS NOT COALESCE(?2, nick) OR emoji IS NOT COALESCE(?3, emoji)`).bind(id, nick, emoji, xp, now, today, gained, fallback),
    // ничего не поменялось — строки не трогаем (каждая запись тратит дневной лимит базы)
    db.prepare('INSERT INTO weekly (week, id, start, xp) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(week, id) DO UPDATE SET xp = ?4 WHERE xp != ?4').bind(wk, id, start, xp),
  ];
  const d = body.dly;
  // «Игрок дня»: засчитывается только сегодняшний и только первый присланный результат
  if (d && d.day === dayKey(now)) {
    const tries = Math.max(1, Math.min(12, Math.floor(Number(d.tries) || 12)));
    ops.push(db.prepare('INSERT OR IGNORE INTO daily (day, id, tries, won, ts) VALUES (?, ?, ?, ?, ?)').bind(d.day, id, tries, d.won ? 1 : 0, now));
  }
  // Трофеи растут только вверх, максимум +3000 за запрос и никогда выше 11 000.
  const tro = Math.max(0, Math.floor(Number(body.tro) || 0));
  if (tro) {
    const ot = await db.prepare('SELECT trophies FROM ustats WHERE id = ?').bind(id).first();
    const t = Math.min(15000, ot ? Math.max(ot.trophies, Math.min(tro, ot.trophies + 3000)) : Math.min(tro, 5000));
    if (!ot || ot.trophies !== t) {
      ops.push(db.prepare('INSERT INTO ustats (id, trophies, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET trophies = ?2, updated = ?3 WHERE trophies != ?2').bind(id, t, now));
      // лига недели: строка появляется при первом изменении трофеев за неделю, start — сколько было до него
      ops.push(db.prepare('INSERT INTO wtro (week, id, start, tro, ts) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(week, id) DO UPDATE SET tro = ?4, ts = ?5 WHERE tro != ?4').bind(wk, id, ot ? ot.trophies : 0, t, now));
    }
  }
  // дивизионы: очки растут не быстрее, чем +30 за победу; викенд-лига — только эти выходные и не больше 10 матчей
  const int = (v, m) => Math.max(0, Math.min(m, Math.floor(Number(v) || 0)));
  if (body.div && typeof body.div === 'object') {
    const w = int(body.div.w, 1e5), dr = int(body.div.dr, 1e5), l = int(body.div.l, 1e5), pts = Math.min(int(body.div.pts, 1e5), w * 30 + dr * 10), z = body.wl && body.wl.key === wlKey(now) ? body.wl : null, wn = z ? int(z.n, 10) : 0, ww = z ? int(z.w, wn) : 0;
    if (w + dr + l || wn) ops.push(db.prepare(`INSERT INTO dstats (id, pts, w, dr, l, wk, ww, wn, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT(id) DO UPDATE SET pts = ?2, w = ?3, dr = ?4, l = ?5,
      ww = CASE WHEN ?6 = '' THEN ww WHEN wk = ?6 THEN MAX(ww, ?7) ELSE ?7 END, wn = CASE WHEN ?6 = '' THEN wn WHEN wk = ?6 THEN MAX(wn, ?8) ELSE ?8 END, wk = CASE WHEN ?6 = '' THEN wk ELSE ?6 END, updated = ?9`).bind(id, pts, w, dr, l, wn ? z.key : '', ww, wn, now));
  }
  // победы по играм: { 'ng:wordle': 12, … }
  if (body.gw && typeof body.gw === 'object') {
    Object.entries(body.gw).slice(0, 60).forEach(([g, w]) => {
      if (!/^[a-z0-9:-]{2,40}$/.test(g)) return;
      const n = Math.max(0, Math.min(100000, Math.floor(Number(w) || 0))); if (!n) return;
      // «Испытание недели» (js/xdraft/weekrules.js): только эта неделя, очки × 100 + разница мячей, не больше 15 очков
      if (g.startsWith('wch:') && (g !== 'wch:' + weekKey(now) || n > 1599 || n % 100 < 1)) return;
      ops.push(db.prepare('INSERT INTO gwins (id, game, wins) VALUES (?1, ?2, ?3) ON CONFLICT(id, game) DO UPDATE SET wins = ?3 WHERE ?3 > wins').bind(id, g, n));
    });
  }
  // кубок драфта недели: сколько турниров выиграл за эту неделю
  if (body.cup && body.cup.week === wk) {
    const n = Math.max(0, Math.min(200, Math.floor(Number(body.cup.wins) || 0)));
    if (n) ops.push(db.prepare('INSERT INTO cup (week, id, wins, ts) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(week, id) DO UPDATE SET wins = ?3, ts = ?4 WHERE ?3 > wins').bind(wk, id, n, now));
  }
  if (ops.length) await db.batch(ops);
  return { xp };
}

// кеш таблиц: в памяти воркера и в settings (между копиями воркера), живёт 90 секунд
const BOARD_TTL = 300e3, boardMem = {}; // рейтинги пересчитываются раз в 5 минут (своё место — по готовому списку очков)
async function boardCache(db, key, build, ttl = BOARD_TTL) {
  const now = Date.now(), m = boardMem[key];
  if (m && now - m.ts < ttl) return m;
  try { const c = JSON.parse((await getSetting(db, 'top:' + key)) || 'null'); if (c && now - c.ts < ttl) { boardMem[key] = c; return c; } } catch (e) { /* пересчитаем */ }
  const c = { ts: now, ...(await build()) };
  boardMem[key] = c;
  await setSetting(db, 'top:' + key, JSON.stringify(c));
  return c;
}

async function top(env, user, scope, game = '') {
  const db = env.DB, now = Date.now(), id = user.id;
  await schema(db);
  let rows, me = null, total = 0;
  // общие таблицы считаются раз в 90 секунд на всех (кеш), а своё место — по готовому списку очков
  const board = async (key, topSql, scoresSql, mineSql, args, mineArgs) => {
    const c = await boardCache(db, key, async () => ({
      rows: (await db.prepare(topSql).bind(...args).all()).results,
      scores: (await db.prepare(scoresSql).bind(...args).all()).results.map((r) => r.s),
    }));
    rows = c.rows.map((r) => ({ ...r })); total = c.scores.length;
    const mine = await db.prepare(mineSql).bind(...mineArgs).first();
    if (mine && mine.s > 0) {
      let lo = 0, hi = c.scores.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (c.scores[mid] > mine.s) lo = mid + 1; else hi = mid; } // очки по убыванию
      me = { place: lo + 1, score: mine.s };
      rows.forEach((r) => { if (r.id === id) r.score = mine.s; });
      rows.sort((x, y) => y.score - x.score);
    }
  };
  if (scope === 'week') {
    const wk = weekKey(now);
    // неделя: список очков всё равно читается целиком — берём из него и топ (id), а ники — по ключу для 50 игроков.
    // Отдельный запрос топа с JOIN сортировал всю таблицу ещё раз (вдвое больше прочитанных строк).
    const c = await boardCache(db, 'week:' + wk, async () => {
      const all = (await db.prepare('SELECT id, xp - start AS s FROM weekly WHERE week = ? AND xp > start ORDER BY s DESC LIMIT 20000').bind(wk).all()).results;
      const ids = all.slice(0, TOP + 20).map((r) => r.id); // запас на равные очки у границы
      const users = ids.length ? (await db.prepare(`SELECT id, nick, emoji, updated FROM users WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results : [];
      const by = new Map(users.map((u) => [u.id, u]));
      const top = all.slice(0, TOP + 20).filter((r) => by.has(r.id)).map((r) => ({ id: r.id, nick: by.get(r.id).nick, emoji: by.get(r.id).emoji, score: r.s, up: by.get(r.id).updated }))
        .sort((x, y) => y.score - x.score || x.up - y.up).slice(0, TOP).map(({ up, ...r }) => r);
      return { rows: top, scores: all.map((r) => r.s) };
    });
    rows = c.rows.map((r) => ({ ...r })); total = c.scores.length;
    const mine = await db.prepare('SELECT xp - start AS s FROM weekly WHERE week = ? AND id = ?').bind(wk, id).first();
    if (mine && mine.s > 0) {
      let lo = 0, hi = c.scores.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (c.scores[mid] > mine.s) lo = mid + 1; else hi = mid; }
      me = { place: lo + 1, score: mine.s };
      rows.forEach((r) => { if (r.id === id) r.score = mine.s; });
      rows.sort((x, y) => y.score - x.score);
    }
  } else if (scope === 'day') {
    const day = dayKey(now);
    // как остальные таблицы: общий кеш на всех; место — по готовому списку (попытки, время) без подсчёта на каждый просмотр
    const k = (tries, ts) => tries * 1e13 + ts;
    const c = await boardCache(db, 'day:' + day, async () => ({
      rows: (await db.prepare(`SELECT u.id, u.nick, u.emoji, d.tries AS score FROM daily d JOIN users u ON u.id = d.id
        WHERE d.day = ? AND d.won = 1 ORDER BY d.tries ASC, d.ts ASC LIMIT ${TOP}`).bind(day).all()).results,
      scores: (await db.prepare('SELECT tries, ts FROM daily WHERE day = ? AND won = 1 ORDER BY tries ASC, ts ASC LIMIT 20000').bind(day).all()).results.map((r) => k(r.tries, r.ts)),
    }));
    rows = c.rows.map((r) => ({ ...r })); total = c.scores.length;
    const mine = await db.prepare('SELECT tries, won, ts FROM daily WHERE day = ? AND id = ?').bind(day, id).first();
    if (mine && mine.won) {
      const v = k(mine.tries, mine.ts); let lo = 0, hi = c.scores.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (c.scores[mid] < v) lo = mid + 1; else hi = mid; }
      if (lo >= c.scores.length || c.scores[lo] !== v) total = Math.max(total, lo + 1); // сыграл после пересчёта кеша
      me = { place: lo + 1, score: mine.tries };
    }
  } else if (scope === 'friends') {
    // ты и твои друзья: очки за эту неделю (у кого ещё нет очков — 0)
    const wk = weekKey(now);
    rows = (await db.prepare(`SELECT u.id, u.nick, u.emoji, COALESCE(MAX(w.xp - w.start, 0), 0) AS score FROM users u
      LEFT JOIN weekly w ON w.id = u.id AND w.week = ?1
      WHERE u.id = ?2 OR u.id IN (SELECT b FROM friends WHERE a = ?2) ORDER BY score DESC, u.updated ASC LIMIT ${TOP}`).bind(wk, id).all()).results;
    total = rows.length;
    const i = rows.findIndex((r) => r.id === id);
    if (i >= 0) me = { place: i + 1, score: rows[i].score };
  } else if (scope === 'div') {
    await board('div', `SELECT u.id, u.nick, u.emoji, s.pts AS score FROM dstats s JOIN users u ON u.id = s.id WHERE s.pts > 0 ORDER BY s.pts DESC, s.updated ASC LIMIT ${TOP}`,
      'SELECT pts AS s FROM dstats WHERE pts > 0 ORDER BY pts DESC LIMIT 20000', 'SELECT pts AS s FROM dstats WHERE id = ?', [], [id]);
  } else if (scope === 'wl') {
    const wk = wlKey(now);
    await board('wl:' + wk, `SELECT u.id, u.nick, u.emoji, s.ww AS score FROM dstats s JOIN users u ON u.id = s.id WHERE s.wk = ? AND s.ww > 0 ORDER BY s.ww DESC, s.wn ASC, s.updated ASC LIMIT ${TOP}`,
      'SELECT ww AS s FROM dstats WHERE wk = ? AND ww > 0 ORDER BY ww DESC LIMIT 20000', 'SELECT ww AS s FROM dstats WHERE wk = ? AND id = ?', [wk], [wk, id]);
  } else if (scope === 'tro') {
    await board('tro', `SELECT u.id, u.nick, u.emoji, s.trophies AS score FROM ustats s JOIN users u ON u.id = s.id WHERE s.trophies > 0 ORDER BY s.trophies DESC, s.updated ASC LIMIT ${TOP}`,
      'SELECT trophies AS s FROM ustats WHERE trophies > 0 ORDER BY trophies DESC LIMIT 20000', 'SELECT trophies AS s FROM ustats WHERE id = ?', [], [id]);
  } else if (scope === 'game') {
    const g = /^[a-z0-9:-]{2,40}$/.test(game) ? game : 'ng:wordle';
    await board('game:' + g, `SELECT u.id, u.nick, u.emoji, g.wins AS score FROM gwins g JOIN users u ON u.id = g.id WHERE g.game = ? ORDER BY g.wins DESC LIMIT ${TOP}`,
      'SELECT wins AS s FROM gwins WHERE game = ? ORDER BY wins DESC LIMIT 20000', 'SELECT wins AS s FROM gwins WHERE id = ? AND game = ?', [g], [id, g]);
  } else if (scope === 'cup') {
    const wk = weekKey(now);
    await board('cup:' + wk, `SELECT u.id, u.nick, u.emoji, c.wins AS score FROM cup c JOIN users u ON u.id = c.id WHERE c.week = ? ORDER BY c.wins DESC, c.ts ASC LIMIT ${TOP}`,
      'SELECT wins AS s FROM cup WHERE week = ? ORDER BY wins DESC LIMIT 20000', 'SELECT wins AS s FROM cup WHERE week = ? AND id = ?', [wk], [wk, id]);
  } else if (scope === 'clubs') {
    const wk = weekKey(now);
    rows = (await boardCache(db, 'clubs:' + wk, async () => { await fillWins(db, wk); return { rows: (await db.prepare(`SELECT c.id, c.name AS nick, c.emoji, COALESCE(SUM(w.n), 0) AS score FROM clubs c JOIN cmembers m ON m.club = c.id
      LEFT JOIN cwins w ON w.week = ? AND w.id = m.id GROUP BY c.id ORDER BY score DESC LIMIT ${TOP}`).bind(wk).all()).results, scores: [] }; })).rows;
    total = rows.length;
    const my = await db.prepare('SELECT club FROM cmembers WHERE id = ?').bind(id).first();
    rows = rows.map((r) => ({ ...r, id: my && r.id === my.club ? id : -1 }));
    const i = rows.findIndex((r) => r.id === id); if (i >= 0) me = { place: i + 1, score: rows[i].score };
  } else {
    await board('all', `SELECT id, nick, emoji, xp AS score FROM users WHERE xp > 0 ORDER BY xp DESC, updated ASC LIMIT ${TOP}`,
      'SELECT xp AS s FROM users WHERE xp > 0 ORDER BY xp DESC LIMIT 20000', 'SELECT xp AS s FROM users WHERE id = ?', [], [id]);
  }
  const profiles = scope === 'clubs' ? {} : await socialHandles(env, rows.map(r => r.id));
  return { rows: rows.map((r) => ({ nick: r.nick, emoji: r.emoji, score: r.score, me: r.id === id, ...(profiles[r.id] ? { profile: profiles[r.id] } : {}) })), me, total, weekEnd: weekEnd(now) };
}

// ---------- статистика, ошибки, админ ----------
// сезон пропуска по времени — те же числа, что SEASON_START и SEASON_DAYS в js/rewards.js
const passSeason = (t) => Math.max(1, Math.floor((t - Date.parse('2026-10-05T08:00:00Z')) / (28 * 864e5)) + 1);
const getSetting = async (db, k) => { const r = await db.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first(); return r ? r.v : null; };
const setSetting = (db, k, v) => db.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, String(v)).run();

// =====================================================================================================
// Экономика, трансферный рынок и история операций (29.10). Проверочный сервер — STAGING, рабочий (с 29.12) — ECO_LIVE.
// STAGING = false в репозитории; preview.yml при выкладке на staging заменяет строку на true (sed). На рабочем сервере рынка,
// ботов, сброса аккаунта и заливки каталога нет, список карточек берётся с сайта игры.
// Монеты и карточки здесь хранит сервер: eco_wallet, eco_cards; каждая операция пишется в eco_led (история).
// Каждый изменяющий запрос несёт op — номер операции от клиента; eco_ops (uid, op) не даёт выполнить его дважды.
// Деньги и карточки меняются одной пачкой db.batch (транзакция): условия «хватает монет», «лот ещё открыт» —
// в самих UPDATE, следующие строки пачки срабатывают, только если первая сработала (метка op в строке).
// =====================================================================================================
const STAGING = false;
const betaOn = (env, url) => (STAGING && /^jackson-games-staging\./.test(url.hostname)); // закрытый бета-тест — только проверочный сервер
// 29.12: новый сезон в основной игре — монеты и карточки хранит рабочий сервер (по слову пользователя). ECO_LIVE = false — выключить.
const ECO_LIVE = true;
const ecoOn = (env, url) => betaOn(env, url) || (ECO_LIVE && !STAGING && /^jackson-games\./.test(url.hostname));
const LIVE = ECO_LIVE && !STAGING;
// ECON:BEGIN
const ECON = {
  v: 1,
  // новый аккаунт: стартовые монеты (стартовый пак 4/6/8 выдаётся отдельно, один раз — в обучении)
  start: { coins: 5000 },
  // ---- цена карточки (наша модель; форма кривой как в FC: золото дорожает по экспоненте от OVR) ----
  // быстрая продажа: бронза и серебро a + (OVR − начало) × b, золото a × b^(OVR − 75)
  qs: { bronze: [10, 1, 45], silver: [40, 8, 65], gold: [150, 1.15, 75] },
  // ориентир рынка (без продаж): так же, но выше; дальше цену двигают сделки
  base: { bronze: [200, 8, 45], silver: [400, 40, 65], gold: [800, 1.28, 75] },
  // особые версии одного игрока — своя цена (ключ версии отдельный): множитель к цене и быстрой продаже
  ver: { bronze: 1, silver: 1, gold: 1, legend: 3, jack: 5, jg: 4, future: 4, forgotten: 6 },
  // полезность позиции (спрос): вратарей на рынке берут реже
  pos: { 'ВРТ': 0.8 },
  market: {
    on: false,                 // 22.12: торговля между игроками выключена (решение пользователя); true — вернуть рынок целиком
    tax: 0.05,                 // налог с продажи, как на ПК и консолях (в FC Mobile — 10%)
    minPrice: 200, maxPrice: 15000000,
    durH: [1, 3, 6, 12, 24, 72], // срок лота: 1 ч … 3 дня
    maxLots: 30,               // одновременно выставлено у одного игрока
    floorQs: 1.5,              // низ рамки ≥ быстрая продажа × 1.5 — купить и сразу сдать в быструю продажу всегда в минус
    floorBase: 0.35,           // и ≥ 35% ориентира — 95 OVR не уйдёт за символическую сумму
    capBase: 10,               // верх рамки ≤ ориентир × 10
    refLo: 0.5, refHi: 3,      // текущая цена (по сделкам) держится в пределах 0.5…3 ориентира
    rangeLo: 0.5, rangeHi: 5,  // рамка от текущей цены: 0.5…5
    ema: 0.2, emaMin: 3,       // сделка сдвигает текущую цену на 20%; рамка начинает «ходить» после 3 сделок
    // шаг ставки (наша настройка в духе FC; точные шаги FC не подтверждены источниками): до 1000 — 50, до 10 000 — 100 …
    steps: [[1000, 50], [10000, 100], [50000, 250], [100000, 500], [1e15, 1000]],
  },
  // ---- паки: состав и шансы (как раньше), новые цены — расчёт в docs/economy.md ----
  // 22.11 (по слову пользователя): top — гарантированная карта для состава не ниже этого рейтинга; бронзы меньше, золота больше
  packs: [
    { id: 'basic', lv: 0, name: 'Обычный пак', price: 2500, n: 3, top: 0, sure: [], w: [['bronze', 35], ['silver', 45], ['gold', 19], ['legend', 1]] },
    { id: 'rare', lv: 1, name: 'Сверхредкий пак', price: 6000, n: 5, top: 80, sure: ['gold'], w: [['bronze', 20], ['silver', 45], ['gold', 33], ['legend', 2]] },
    { id: 'epic', lv: 2, name: 'Эпический пак', price: 11000, n: 8, top: 82, sure: ['gold', 'gold'], w: [['bronze', 10], ['silver', 40], ['gold', 46], ['legend', 4]] },
    { id: 'legend', lv: 3, name: 'Легендарный пак', price: 22000, n: 15, top: 84, sure: ['legend', 'gold', 'gold', 'gold'], w: [['silver', 35], ['gold', 59], ['legend', 6]] },
    { id: 'jack', lv: 4, name: 'Пак «ДЖЕКСОН!!»', price: 48000, n: 30, top: 86, sure: ['jack', 'legend', 'legend', 'gold', 'gold', 'gold', 'gold', 'gold'], w: [['silver', 30], ['gold', 60], ['legend', 10]] },
  ],
  // 23.11 (по просьбе пользователя): дешёвый пак коллекции из галереи — в основном бронза и серебро, первые fresh карт — тех, что ещё нет
  coll: { id: 'coll', lv: 0, name: 'Пак коллекции', price: 1200, n: 6, fresh: 4, top: 0, sure: [], w: [['bronze', 40], ['silver', 45], ['gold', 14], ['legend', 1]] },
  // вероятность «чем выше OVR, тем реже» внутри редкости (как было в js/cards.js)
  decay: { bronze: 1, silver: 0.8, gold: 0.86, legend: 0.82, jack: 1 },
  // ---- заработок: награды игр умножаются на k; в день полностью платятся первые full, следующие half — вполовину, дальше 10% ----
  earn: {
    k: 10,                     // все прежние награды ×10 (прежняя шкала 20–100 монет за игру → 200–1000)
    full: 4000, half: 8000,    // повторяемые игры: 4000 в день полностью, до 8000 — вполовину
    // потолки по источникам (в день, после ×k): защита от накрутки одной игрой и от подделанных клиентом наград
    cap: { game: 12000, match: 200000, daily: 6000, login: 1000, quest: 6000, pass: 15000, event: 10000, dup: 8000, club: 2000, other: 4000 },
    // матч дивизиона (25.12, по слову пользователя): монеты сразу после матча. 01.01 по слову пользователя лимита матчей в день нет;
    // cap.match = 200 побед за день: столько не сыграть, это только защита от накрутки запросами
    match: { win: 1000, draw: 400, loss: 200 },
  },
  // ---- покупки за звёзды: что выдаёт сервер (act buy) по записи об оплате: [пак, сколько], монеты; once — один раз на аккаунт ----
  shop: { legend: { pack: 'legend', n: 1 }, epic3: { pack: 'epic', n: 3 }, jack: { pack: 'jack', n: 1 }, coins: { coins: 20000 }, start: { pack: 'legend', n: 1, coins: 3000, once: true } },
  // ---- пригласил друга (25.12, по слову пользователя): лучший пак, монеты и лаймовые очки — и пригласившему, и новичку ----
  ref: { pack: 'jack', coins: 10000, lime: 1000 },
  // награды, которые выдаёт игра (пропуск, события, испытания): паков-наград в день по уровню 0…4 и карточек в день
  // 29.12 (по слову пользователя): лимита для игроков нет — это только защита от накрутки, честной игрой столько не набрать
  rewardPacks: [100, 80, 60, 40, 20],
  rewardCards: { low: 200, gold: 40 },
  // Jackson Points — отдельная валюта: только косметика и особые предметы, не паки и не рынок
  jp: { start: 0 },
  // ---- лаймовые очки прокачки (5.11): прокачка карточки +1 к рейтингу, каждый уровень дороже на 28%, до 99, без другого потолка ----
  // цена шага r → r+1: очки = 10 · 1,28^(r−60) (не меньше 10), монеты = очки × 5. 71→80 ≈ 4 400 очков, 80→89 ≈ 41 000.
  lime: { cap: 400, capSrc: { drop: 400, angry: 1500, road: 2500, pass: 1500, league: 1000, pack: 4000 }, base: 10, k: 1.28, from: 60, coinK: 5, max: 99,
    drop: [[10, 25], [20, 45], [35, 70], [60, 110], [100, 180]], // мяч-дроп по редкости: [от, до] очков
    angry: [[60, 100], [100, 160], [160, 260], [260, 400], [400, 650]], // злой мяч (своя лестница): редкий … легендарный
    pack: [[20, 40], [60, 100], [120, 180], [250, 350], [600, 800]] }, // 22.11: каждый пак (по уровню 0…4) — ещё и лаймовые очки
  // ---- лига канала (22.11): неделя — трофеи, заработанные за неделю в дивизионах; за места — награда (по слову пользователя).
  // cap — больше этого за неделю не засчитывается (защита от правки трофеев); places: [с места, по место, награда]
  league: { cap: 4000, top: 25, places: [
    [1, 1, { packs: [4], lime: 600, coins: 15000 }], [2, 2, { packs: [3], lime: 400, coins: 10000 }], [3, 3, { packs: [2, 1], lime: 300, coins: 7000 }],
    [4, 10, { packs: [1], lime: 150, coins: 3000 }], [11, 25, { lime: 80, coins: 1500 }]] },
  // ---- Новый год (02.01, состав по слову пользователя): 15 карт из паков (p), 3 за ИПК (s1…s3), 2 за задания (t1, t2).
  // Все из разных клубов, связаны лигой или сборной. chance — в каком проценте паков (уровень 0…4) одна карта заменяется новогодней.
  // Пока только проверочный сервер (!LIVE и CONFIG.stage): шансы ещё не согласованы.
  ny: { end: '2027-01-20', chance: [0, 0, 1, 4, 10], cards: [
    ['Хвича Кварацхелия', 91, 'p'], ['Вирджил ван Дейк', 91, 'p'], ['Букайо Сака', 90, 'p'],
    ['Йошко Гвардиол', 88, 'p'], ['Кевин Де Брюйне', 88, 'p'], ['Лука Модрич', 87, 'p'], ['Нико Уильямс', 87, 'p'], ['Серу Гирасси', 87, 'p'], ['Педро Порро', 86, 'p'], ['Альфонсо Дэвис', 86, 'p'],
    ['Каору Митома', 84, 'p'], ['Такэфуса Кубо', 84, 'p'], ['Анатолий Трубин', 83, 'p'], ['Амин Гуири', 83, 'p'], ['Егор Ярмолюк', 82, 'p'],
    ['Эдмон Тапсоба', 84, 's1'], ['Брайан Мбемо', 85, 's2'], ['Кенан Йылдыз', 86, 's3'], ['Эдуардо Камавинга', 86, 't1'], ['Хулиан Альварес', 87, 't2']] },
  // ---- боты рынка (только проверочный сервер, выключаются в настройках) ----
  bots: { on: true, n: 12, budgetDay: 600000, maxShare: 0.08, buyBelow: 0.9, bidUpTo: 0.85, listMax: 140, tickSec: 60, actions: 6, durH: [1, 3, 6, 12] },
};
// цена одного шага прокачки с рейтинга r (текущего, с учётом прокачки)
const LimeCost = (r) => { const L = ECON.lime, pts = Math.max(L.base, Math.round((L.base * Math.pow(L.k, r - L.from)) / 5) * 5); return { pts, coins: pts * L.coinK }; };
// Цены карточек: одни и те же функции на сервере и в игре
const Price = {
  _f(t, c) { // особые версии (легенды, «Джексон»…) — по кривой золота и со своим множителем
    const k = t[c.rar] ? c.rar : 'gold', [a, b, from] = t[k], d = Math.max(0, c.r - from);
    return (k === 'gold' ? a * Math.pow(b, d) : a + d * b) * (ECON.ver[c.rar] || 1) * (ECON.pos[c.pos] || 1);
  },
  base: (c) => Price.round(Price._f(ECON.base, c)),
  qs: (c) => Math.max(1, Math.round(Price._f(ECON.qs, c))),
  step(p) { for (const [to, s] of ECON.market.steps) if (p < to) return s; return 1000; },
  round(p) { p = Math.max(ECON.market.minPrice, Math.min(ECON.market.maxPrice, Math.round(p))); const s = Price.step(p); return Math.round(p / s) * s; },
  // текущая цена: по сделкам (ema) в пределах refLo…refHi ориентира
  ref(c, ema, sales) { const b = Price.base(c), M = ECON.market; return Price.round(sales >= M.emaMin && ema ? Math.min(b * M.refHi, Math.max(b * M.refLo, ema)) : b); },
  // рамка цены для выставления: [мин, макс]
  range(c, ema, sales) {
    const M = ECON.market, b = Price.base(c), r = Price.ref(c, ema, sales);
    const lo = Math.max(M.minPrice, Price.qs(c) * M.floorQs, b * M.floorBase, r * M.rangeLo);
    const hi = Math.max(lo, Math.min(b * M.capBase, r * M.rangeHi));
    return [Price.up(lo), Price.round(hi)];
  },
  up(p) { const s = Price.step(p); return Math.max(ECON.market.minPrice, Math.ceil(p / s) * s); },
  nextBid(bid, start) { return bid ? bid + Price.step(bid) : start; },
  net: (p) => Math.floor(p * (1 - ECON.market.tax)),
};
// ECON:END
let ecoReady = false;
const PASS_CAT = [["PS:f10","Мало Гюсто",82,"ps","ПЗ","Челси","Франция"],["PS:f20","Мейсон Маунт",83,"ps","ЦАП","Манчестер Юнайтед","Англия"],["PS:f30","Габриэл Мартинелли",84,"ps","ЛВ","Аль-Хиляль","Бразилия"],["PS:p10","Леви Колуилл",83,"psp","ЦЗ","Челси","Англия"],["PS:p20","Нони Мадуэке",84,"psp","ПВ","Арсенал","Англия"],["PS:p30","Габриэл Жезус",85,"psp","ФРВ","Барселона","Бразилия"],["RD:2500","Диогу Далот",80,"ps","ПЗ","Манчестер Юнайтед","Португалия"],["RD:4000","Ромео Лавия",81,"ps","ЦОП","Челси","Бельгия"],["RD:6000","Уэсли Фофана",82,"ps","ЦЗ","Челси","Франция"],["RD:8000","Йосип Станишич",83,"ps","ПЗ","Бавария","Хорватия"],["RD:10000","Кертис Джонс",84,"ps","ЦП","Интер","Англия"],["RD:12500","Нико Гонсалес Иглесиас",85,"ps","ЦОП","Манчестер Сити","Испания"],["RD:15000","Эдуардо Камавинга",86,"psp","ЦП","Реал Мадрид","Франция"]];
async function ecoSchema(db) {
  if (ecoReady) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS eco_wallet (uid INTEGER PRIMARY KEY, coins INTEGER NOT NULL DEFAULT 0, jp INTEGER NOT NULL DEFAULT 0, op TEXT, ts INTEGER NOT NULL DEFAULT 0, bot INTEGER NOT NULL DEFAULT 0, CHECK (coins >= 0), CHECK (jp >= 0))'),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_cards (uid INTEGER NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, lk INTEGER NOT NULL DEFAULT 0, op TEXT, PRIMARY KEY (uid, key), CHECK (n >= 0), CHECK (lk >= 0 AND lk <= n)) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_ops (uid INTEGER NOT NULL, op TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (uid, op)) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_led (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, ts INTEGER NOT NULL, kind TEXT NOT NULL, src TEXT, coins INTEGER NOT NULL DEFAULT 0, card TEXT, ref TEXT, bot INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS eco_led_uid ON eco_led (uid, id)'),
    // лаймовые очки и прокачка карточек (5.11)
    db.prepare('CREATE TABLE IF NOT EXISTS eco_lime (uid INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, op TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_up (uid INTEGER NOT NULL, key TEXT NOT NULL, up INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, key)) WITHOUT ROWID'),
    // истории операций больше нет (5.11): строка сразу удаляется, остаётся только отметка о стартовых монетах (по ней их не дают дважды)
    db.prepare("CREATE TRIGGER IF NOT EXISTS eco_led_off AFTER INSERT ON eco_led WHEN NOT (NEW.kind = 'earn' AND NEW.src = 'start') BEGIN DELETE FROM eco_led WHERE id = NEW.id; END"),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_daily (uid INTEGER NOT NULL, day TEXT NOT NULL, src TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, day, src)) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_once (uid INTEGER NOT NULL, k TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (uid, k)) WITHOUT ROWID'),
    db.prepare('CREATE TABLE IF NOT EXISTS eco_cat (key TEXT PRIMARY KEY, name TEXT NOT NULL, r INTEGER NOT NULL, rar TEXT NOT NULL, pos TEXT, club TEXT, nat TEXT, dr INTEGER NOT NULL DEFAULT 1)'),
    db.prepare('CREATE TABLE IF NOT EXISTS mk_lots (id INTEGER PRIMARY KEY AUTOINCREMENT, seller INTEGER NOT NULL, key TEXT NOT NULL, name TEXT NOT NULL, r INTEGER NOT NULL, rar TEXT NOT NULL, pos TEXT, club TEXT, nat TEXT, start INTEGER NOT NULL, bin INTEGER NOT NULL, bid INTEGER NOT NULL DEFAULT 0, bidder INTEGER, pbid INTEGER NOT NULL DEFAULT 0, pbidder INTEGER, ends INTEGER NOT NULL, status TEXT NOT NULL DEFAULT \'open\', price INTEGER NOT NULL DEFAULT 0, buyer INTEGER, op TEXT, ts INTEGER NOT NULL, bot INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_open ON mk_lots (status, ends)'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_find ON mk_lots (status, rar, r)'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_seller ON mk_lots (seller, status)'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_bidder ON mk_lots (bidder, status)'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_key ON mk_lots (key, status)'),
    db.prepare('CREATE TABLE IF NOT EXISTS mk_bids (lot INTEGER NOT NULL, uid INTEGER NOT NULL, amount INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (lot, uid))'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_bids_uid ON mk_bids (uid, ts)'),
    db.prepare('CREATE TABLE IF NOT EXISTS mk_fav (uid INTEGER NOT NULL, lot INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (uid, lot))'),
    db.prepare('CREATE TABLE IF NOT EXISTS mk_price (key TEXT PRIMARY KEY, ema INTEGER NOT NULL DEFAULT 0, sales INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS mk_sales (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, price INTEGER NOT NULL, ts INTEGER NOT NULL, bot INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS mk_sales_key ON mk_sales (key, id)'),
    db.prepare('CREATE TABLE IF NOT EXISTS wipe_backup (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, ts INTEGER NOT NULL, tbl TEXT NOT NULL, data TEXT NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS wipe_backup_uid ON wipe_backup (uid, ts)'),
  ]);
  // карточки пропуска и пути трофеев (5.11, как PASS_CARDS и ROAD_CARDS в js/cards.js): в каталоге всегда, из паков не выпадают (dr = 0)
  if (!LIVE) await db.batch(PASS_CAT.map((c) => db.prepare('INSERT INTO eco_cat (key, name, r, rar, pos, club, nat, dr) VALUES (?, ?, ?, ?, ?, ?, ?, 0) ON CONFLICT(key) DO UPDATE SET name = excluded.name, r = excluded.r, rar = excluded.rar, pos = excluded.pos, club = excluded.club, nat = excluded.nat, dr = 0').bind(...c)));
  // один раз: стереть накопленную историю (оставить отметки о стартовых монетах)
  if (!(await db.prepare("SELECT v FROM settings WHERE k = 'migration:eco-led-off'").first())) await db.batch([
    db.prepare("DELETE FROM eco_led WHERE NOT (kind = 'earn' AND src = 'start')"),
    db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('migration:eco-led-off', '1')"),
  ]);
  ecoReady = true;
}
// историю операций не храним (триггер eco_led_off сразу стирал строку) — не пишем её вовсе: у бесплатной базы дневной предел записей
const noLed = { led: true, bind() { return this; }, run: async () => ({ meta: { changes: 0 } }) };
const leanDb = (db) => ({
  prepare: (q) => (/^\s*INSERT INTO eco_led\b/.test(q) && !q.includes("'start'") ? noLed : db.prepare(q)),
  async batch(L) { const real = L.filter((x) => !x.led), got = real.length ? await db.batch(real) : []; let i = 0; return L.map((x) => (x.led ? { meta: { changes: 0 } } : got[i++])); },
});
// момент запуска нового сезона: первый вход на новый сервер, пишется один раз
let launchMem = 0;
async function launchTs(db, now = Date.now()) {
  if (launchMem) return launchMem;
  const v = Number(await getSetting(db, 'launch:ts')); if (v) return (launchMem = v);
  await db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('launch:ts', ?)").bind(String(now)).run();
  return (launchMem = Number(await getSetting(db, 'launch:ts')) || now);
}
// подарок тем, кто играл до нового сезона: монеты и памятная карточка, один раз на аккаунт. У кого был Джексон 99 — карточка сильнее
const OLD_GIFT = { coins: 20000, card: 'OG:jackson-82', best: 'OG:jackson-86' };
async function seasonGift(db, uid) {
  if (!LIVE || (await db.prepare("SELECT 1 FROM eco_once WHERE uid = ? AND k = 'season1'").bind(uid).first())) return null;
  const now = Date.now(), launch = await launchTs(db, now), was = await db.prepare(`SELECT s.first, COALESCE(u.trophies, 0) AS tro, (SELECT 1 FROM saves WHERE id = ?1) AS sv,
    (SELECT 1 FROM legend_claims WHERE uid = ?1 AND card = 'UL:nicolas-jackson') AS ul FROM seen s LEFT JOIN ustats u ON u.id = s.id WHERE s.id = ?1`).bind(uid).first();
  const old = !!was && was.first < launch && (was.tro > 0 || !!was.sv), key = was && was.ul ? OLD_GIFT.best : OLD_GIFT.card;
  await ecoWallet(db, uid);
  try {
    await db.batch([
      db.prepare("INSERT INTO eco_once (uid, k, ts) VALUES (?, 'season1', ?)").bind(uid, now),
      ...(old ? [db.prepare('UPDATE eco_wallet SET coins = coins + ? WHERE uid = ?').bind(OLD_GIFT.coins, uid),
        db.prepare('INSERT INTO eco_cards (uid, key, n, lk) VALUES (?, ?, 1, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1, lk = lk + 1').bind(uid, key)] : []),
    ]);
  } catch (e) { return null; } // второй запрос в ту же секунду
  return old ? { coins: OLD_GIFT.coins, key } : null;
}
const ecoDay = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10); // день по Москве, как в игре
const ecoOp = (op) => (typeof op === 'string' && /^[A-Za-z0-9_.:-]{6,64}$/.test(op) ? op : null);
const BOT_UID = (i) => -1000 - i; // боты — отрицательные номера; в истории bot = 1

// каталог карточек (ключ → рейтинг, редкость…) в памяти: читаем раз в 10 минут
let ecoCatMem = null;
// Рабочий сервер берёт каталог файлом с сайта игры (js/data/catalog.json, собирает tools/catalog.js): база не тратит чтения, и подменить его некому
async function liveCat() {
  try {
    const r = await fetch(`${ORIGIN}/Games/js/data/catalog.json`, { cf: { cacheTtl: 600, cacheEverything: true } }); if (!r.ok) return [];
    const C = await r.json(), K = String(C.k || '').split('\n'), at = (s, i) => s.charCodeAt(i) - 48; let names = null;
    if (!(C.c > 0) || K.length !== C.c || ['r', 'rar', 'pos', 'nat', 'd'].some((x) => C[x].length !== C.c)) return [];
    class Card { constructor(i) { this.i = i; this.key = K[i]; this.r = at(C.r, i); this.rar = C.R[at(C.rar, i)]; this.pos = C.P[at(C.pos, i)]; this.nat = C.N[at(C.nat, i)]; this.dr = at(C.d, i); this.club = ''; } get name() { return (names = names || C.n.split('\n'))[this.i]; } }
    return K.map((_, i) => new Card(i));
  } catch (e) { return []; }
}
async function ecoCat(db) {
  if (ecoCatMem && Date.now() - ecoCatMem.at < 600000) return ecoCatMem;
  const rows = LIVE ? await liveCat() : (await db.prepare('SELECT key, name, r, rar, pos, club, nat, dr FROM eco_cat').all()).results;
  if (!rows.length && ecoCatMem) { ecoCatMem.at = Date.now() - 540000; return ecoCatMem; } // сайт не ответил — работаем по прежнему списку
  if (!rows.length && LIVE) return { at: 0, by: new Map(), drop: {}, min: {}, n: 0 }; // пустой список не запоминаем: следующий запрос попробует снова
  const by = new Map(), drop = {};
  const n = rows.length;
  if (!LIVE) for (const [name, r, src] of ECON.ny.cards) { const b = rows.find((c) => c.name === name && c.rar === 'gold') || {}; rows.push({ key: 'NY:' + name, name, r, rar: 'ny', pos: b.pos || '', club: b.club || '', nat: b.nat || '', dr: 0, src }); }
  for (const c of rows) { by.set(c.key, c); if (c.dr) (drop[c.rar] = drop[c.rar] || []).push(c); }
  const min = {}; for (const k in drop) min[k] = Math.min(...drop[k].map((c) => c.r));
  ecoCatMem = { at: Date.now(), by, drop, min, n };
  return ecoCatMem;
}
// одна карточка редкости rar (как в игре: высокий OVR реже; легенды и «Джексон» в сезоне 1 не выпадают → золото)
function ecoDraw(cat, rar, rnd = Math.random, minR = 0) {
  if (minR) { const L = (cat.drop.gold || []).filter((c) => c.r >= minR); if (L.length) cat = { ...cat, drop: { ...cat.drop, gold: L } }; } // гарантированная карта для состава
  let r = rar;
  if (!cat.drop[r] && (r === 'legend' || r === 'jack')) r = 'gold';
  for (const up of ['silver', 'gold']) if (!cat.drop[r] && ['bronze', 'silver'].includes(r)) r = up;
  const L = cat.drop[r]; if (!L || !L.length) return null;
  const k = ECON.decay[r] || 1;
  if (k === 1) return L[Math.floor(rnd() * L.length)];
  let tot = 0; const w = L.map((c) => { const v = Math.pow(k, c.r - cat.min[r]); tot += v; return v; });
  let x = rnd() * tot; for (let i = 0; i < L.length; i++) { x -= w[i]; if (x <= 0) return L[i]; }
  return L[L.length - 1];
}
// номер карты: чем выше рейтинг, тем реже
function pickNy(R) { const w = R.map((r) => Math.pow(0.8, r - 80)); let x = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (x -= w[i]) > 0) i++; return i; }
function ecoRoll(cat, P) {
  const roll = () => { const tw = P.w.reduce((s, [, v]) => s + v, 0); let x = Math.random() * tw; for (const [k, v] of P.w) { x -= v; if (x <= 0) return k; } return P.w[0][0]; };
  const out = (P.top ? [ecoDraw(cat, 'gold', Math.random, P.top)] : []).concat(P.sure.map((r) => ecoDraw(cat, r)));
  while (out.length < P.n) out.push(ecoDraw(cat, roll()));
  if (!LIVE && P.id !== 'coll' && Date.now() < Date.parse(ECON.ny.end) && Math.random() * 100 < (ECON.ny.chance[P.lv] || 0)) { // новогодняя вместо последней карты
    const L = [...cat.by.values()].filter((c) => c.rar === 'ny' && c.src === 'p'), k = pickNy(L.map((c) => c.r)); if (L[k]) out[out.length - 1] = L[k];
  }
  return out.filter(Boolean);
}
async function ecoWallet(db, uid) {
  let w = await db.prepare('SELECT coins, jp FROM eco_wallet WHERE uid = ?').bind(uid).first();
  if (!w) {
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO eco_wallet (uid, coins, jp, ts, bot) VALUES (?1, ?2, ?3, ?4, ?5)').bind(uid, uid < 0 ? 0 : ECON.start.coins, ECON.jp.start, Date.now(), uid < 0 ? 1 : 0),
      db.prepare("INSERT INTO eco_led (uid, ts, kind, src, coins, bot) SELECT ?1, ?2, 'earn', 'start', ?3, ?4 WHERE ?1 > 0 AND NOT EXISTS (SELECT 1 FROM eco_led WHERE uid = ?1 AND kind = 'earn' AND src = 'start')").bind(uid, Date.now(), ECON.start.coins, 0),
    ]);
    w = await db.prepare('SELECT coins, jp FROM eco_wallet WHERE uid = ?').bind(uid).first();
  }
  return w;
}
async function ecoPrice(db, c) {
  const p = await db.prepare('SELECT ema, sales FROM mk_price WHERE key = ?').bind(c.key).first();
  const ema = p ? p.ema : 0, sales = p ? p.sales : 0;
  return { qs: Price.qs(c), base: Price.base(c), ref: Price.ref(c, ema, sales), range: Price.range(c, ema, sales), sales };
}
// сделка двигает текущую цену (ema) — в пределах refLo…refHi ориентира, см. Price.ref
const ecoSale = (db, key, price, ts, bot, opGuard) => [
  db.prepare(`INSERT INTO mk_price (key, ema, sales, ts) SELECT ?1, ?2, 1, ?3 WHERE ${opGuard}
    ON CONFLICT(key) DO UPDATE SET ema = CAST(ema * (1 - ?4) + ?2 * ?4 AS INTEGER), sales = sales + 1, ts = ?3`).bind(key, price, ts, ECON.market.ema),
  db.prepare(`INSERT INTO mk_sales (key, price, ts, bot) SELECT ?1, ?2, ?3, ?4 WHERE ${opGuard}`).bind(key, price, ts, bot ? 1 : 0),
];
// ---- начисления от игры: награды считает клиент (матчи и мини-игры идут на телефоне), сервер ограничивает по дням ----
// награда уже записана этим номером операции? Нет — был сбой базы, телефон отправит её ещё раз
const ecoDone = async (db, uid, op) => !!(await db.prepare('SELECT 1 FROM eco_ops WHERE uid = ? AND op = ?').bind(uid, op).first());
const ecoFail = async (db, uid, op) => ((await ecoDone(db, uid, op)) ? { ok: false, dup: true, ...(await ecoState(db, uid, true)) } : { ok: false, error: 'busy' });
// Балотелли 95 убран у всех (29.12, слово пользователя): забрать у тех, у кого он есть, — один раз; больше не выдаётся.
// Отметки legend_claims остаются: по ним видно, кто его получал.
const GONE = 'FL:mario-balotelli'; let goneOk = false;
async function dropGone(db) {
  if (await getSetting(db, 'gone:fl95')) return;
  await db.batch([db.prepare('DELETE FROM eco_cards WHERE key = ?').bind(GONE), db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('gone:fl95', ?)").bind(String(Date.now()))]);
}
async function ecoEarn(db, uid, body) {
  const op = ecoOp(body.op), src = String(body.src || 'other').split(':')[0], cap = src === 'wl' && !LIVE ? 300000 : ECON.earn.cap[src] !== undefined ? ECON.earn.cap[src] : ECON.earn.cap.other;
  const want = Math.floor(Number(body.n) || 0);
  if (!op || want <= 0 || want > (LIVE ? 200000 : 300000)) return { ok: false, error: 'bad earn' }; // 300000 — награда Викенд-лиги, пока только проверочный сервер
  const day = ecoDay(), now = Date.now(), tag = String(body.src || 'other').slice(0, 40);
  await ecoWallet(db, uid);
  const got = await db.prepare('SELECT n FROM eco_daily WHERE uid = ? AND day = ? AND src = ?').bind(uid, day, src).first();
  const n = Math.max(0, Math.min(want, cap - (got ? got.n : 0)));
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('INSERT INTO eco_daily (uid, day, src, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(uid, day, src) DO UPDATE SET n = n + ?4').bind(uid, day, src, n),
      db.prepare('UPDATE eco_wallet SET coins = coins + ?, ts = ? WHERE uid = ?').bind(n, now, uid),
      db.prepare("INSERT INTO eco_led (uid, ts, kind, src, coins, ref) VALUES (?, ?, 'earn', ?, ?, ?)").bind(uid, now, tag, n, want !== n ? `запрошено ${want}, потолок дня` : null),
    ]);
  } catch (e) { return ecoFail(db, uid, op); }
  return { ok: true, got: n, capped: n < want, ...(await ecoState(db, uid, true)) };
}
// траты на мелочи вне рынка и паков (подсказки, жизни, косметика за монеты): только если хватает
async function ecoSpend(db, uid, body) {
  const op = ecoOp(body.op), n = Math.floor(Number(body.n) || 0), now = Date.now();
  if (!op || n <= 0 || n > 10000000) return { ok: false, error: 'bad spend' };
  await ecoWallet(db, uid);
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('UPDATE eco_wallet SET coins = coins - ?1, op = ?2, ts = ?3 WHERE uid = ?4 AND coins >= ?1').bind(n, op, now, uid),
      db.prepare("INSERT INTO eco_led (uid, ts, kind, src, coins) SELECT ?1, ?2, 'spend', ?3, ?4 WHERE EXISTS (SELECT 1 FROM eco_wallet WHERE uid = ?1 AND op = ?5)").bind(uid, now, String(body.src || 'other').slice(0, 40), -n, op),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'not enough coins', ...(await ecoState(db, uid, true)) };
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, ...(await ecoState(db, uid, true)) };
}
// карточки как награда (события, задания, обмены): только существующие и не больше лимита в день
async function ecoGrant(db, uid, body) {
  const op = ecoOp(body.op), keys = Array.isArray(body.keys) ? body.keys.slice(0, 40).map(String) : [], src = String(body.src || 'reward').slice(0, 40), now = Date.now();
  if (!op || !keys.length) return { ok: false, error: 'bad grant' };
  const cat = await ecoCat(db); if (!cat.n) return { ok: false, error: 'no catalog' };
  if (await ecoDone(db, uid, op)) return { ok: false, dup: true, ...(await ecoState(db, uid, true)) };
  let ok = keys.filter((k) => cat.by.has(k) && k !== GONE);
  if (!ok.length) return { ok: false, error: 'unknown cards' };
  // потолок в день по редкости; особая карточка (событие, испытание) — каждая один раз на аккаунт
  const day = ecoDay(), grp = (k) => { const r = cat.by.get(k).rar; return r === 'bronze' || r === 'silver' ? 'low' : r === 'gold' ? 'gold' : 'special'; };
  // лишнее не отменяет остальное: сверх потолка — вернуть списком over (телефон пришлёт завтра), полученную раньше особую — пропустить
  const all = ok, over = [], cnt = { low: 0, gold: 0, special: 0 }, left = {}, seen = new Set(); ok = [];
  for (const g of ['low', 'gold']) if (all.some((k) => grp(k) === g)) {
    const got = await db.prepare('SELECT n FROM eco_daily WHERE uid = ? AND day = ? AND src = ?').bind(uid, day, 'cards:' + g).first();
    left[g] = Math.max(0, ECON.rewardCards[g] - (got ? got.n : 0));
  }
  for (const k of all) {
    const g = grp(k);
    if (g === 'special') { if (seen.has(k) || (await db.prepare('SELECT 1 FROM eco_once WHERE uid = ? AND k = ?').bind(uid, 'card:' + k).first())) continue; seen.add(k); }
    else if (left[g]-- <= 0) { over.push(k); continue; }
    ok.push(k); cnt[g]++;
  }
  const skip = all.length - ok.length - over.length;
  if (!ok.length) return over.length ? { ok: true, keys: [], over, skip } : { ok: false, error: 'already' };
  await ecoWallet(db, uid);
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      ...['low', 'gold'].filter((g) => cnt[g]).map((g) => db.prepare('INSERT INTO eco_daily (uid, day, src, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(uid, day, src) DO UPDATE SET n = n + ?4').bind(uid, day, 'cards:' + g, cnt[g])),
      ...ok.filter((k) => grp(k) === 'special').map((k) => db.prepare('INSERT INTO eco_once (uid, k, ts) VALUES (?, ?, ?)').bind(uid, 'card:' + k, now)),
      ...ok.flatMap((k) => [
        db.prepare('INSERT INTO eco_cards (uid, key, n, lk) VALUES (?, ?, 1, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1, lk = lk + 1').bind(uid, k), // награда — непередаваемая
        db.prepare("INSERT INTO eco_led (uid, ts, kind, src, card) VALUES (?, ?, 'card', ?, ?)").bind(uid, now, src, k),
      ]),
    ]);
  } catch (e) { return ecoFail(db, uid, op); }
  return { ok: true, keys: ok, over, skip, ...(await ecoState(db, uid, true)) };
}
// карточки уходят из коллекции по правилам игры (обмен в «Испытаниях», подарок клубу): владелец проверяется,
// все карточки списываются вместе или ни одна (метка op в кошельке ставится, только если хватает каждой)
async function ecoConsume(db, uid, body) {
  const op = ecoOp(body.op), keys = Array.isArray(body.keys) ? body.keys.slice(0, 40).map(String) : [], now = Date.now();
  if (!op || !keys.length) return { ok: false, error: 'bad consume' };
  const need = {}; keys.forEach((k) => (need[k] = (need[k] || 0) + 1));
  const E = Object.entries(need), g = `EXISTS (SELECT 1 FROM eco_wallet WHERE uid = ${Number(uid)} AND op = '${op}')`;
  await ecoWallet(db, uid);
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare(`UPDATE eco_wallet SET op = ? WHERE uid = ? AND ${E.map(() => '(SELECT n FROM eco_cards WHERE uid = ? AND key = ?) >= ?').join(' AND ')}`).bind(op, uid, ...E.flatMap(([k, n]) => [uid, k, n])),
      ...E.map(([k, n]) => db.prepare(`UPDATE eco_cards SET n = n - ?1, lk = MAX(0, lk - ?1) WHERE uid = ?2 AND key = ?3 AND ${g}`).bind(n, uid, k)),
      ...keys.map((k) => db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, card) SELECT ?, ?, 'card-', ?, ? WHERE ${g}`).bind(uid, now, String(body.src || 'use').slice(0, 40), k)),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'not owned', ...(await ecoState(db, uid, true)) };
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, ...(await ecoState(db, uid, true)) };
}
// стартовый пак (обучение): собирает сервер, один раз — 1 серебряный вратарь, 4 золота, 6 серебра, 8 бронзы, половина из выбранной сборной
async function ecoStarter(db, uid, body) {
  const op = ecoOp(body.op), nat = String(body.nat || '').slice(0, 40), cat = await ecoCat(db), now = Date.now();
  if (!op || !cat.n) return { ok: false, error: 'no catalog' };
  if (await db.prepare("SELECT 1 FROM eco_once WHERE uid = ? AND k = 'starter'").bind(uid).first()) return { ok: false, error: 'already', ...(await ecoState(db, uid)) };
  const out = [], used = new Set(), shuf = (L) => L.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const gk = shuf((cat.drop.silver || []).filter((c) => c.pos === 'ВРТ')).sort((a, b) => (b.nat === nat) - (a.nat === nat))[0];
  if (gk) { out.push(gk); used.add(gk.name); }
  const take = (rar, n) => { const L = (cat.drop[rar] || []).filter((c) => !used.has(c.name)), mine = shuf(L.filter((c) => c.nat === nat)).slice(0, Math.ceil(n / 2));
    let k = out.filter((c) => c.rar === rar).length;
    for (const c of [...mine, ...shuf(L)]) { if (k >= n) break; if (!used.has(c.name)) { used.add(c.name); out.push(c); k++; } } };
  take('gold', 4); take('silver', 6); take('bronze', 8);
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('INSERT INTO eco_once (uid, k, ts) VALUES (?, ?, ?)').bind(uid, 'starter', now),
      ...out.flatMap((c) => [
        db.prepare('INSERT INTO eco_cards (uid, key, n, lk) VALUES (?, ?, 1, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1, lk = lk + 1').bind(uid, c.key), // награда — непередаваемая
        db.prepare("INSERT INTO eco_led (uid, ts, kind, src, card, ref) VALUES (?, ?, 'card', 'starter', ?, 'стартовый пак')").bind(uid, now, c.key),
      ]),
    ]);
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid)) }; }
  return { ok: true, keys: out.map((c) => c.key), ...(await ecoState(db, uid)) };
}
// пак-награда (пропуск, дорога трофеев, события): карточки выбирает сервер; паков в день — не больше потолка по уровню
async function ecoRewardPack(db, uid, body) {
  const op = ecoOp(body.op), lv = Math.floor(Number(body.lv)), P = ECON.packs.find((x) => x.lv === lv), now = Date.now(), day = ecoDay();
  if (!op || !P) return { ok: false, error: 'bad pack' };
  if (await ecoDone(db, uid, op)) return { ok: false, dup: true, ...(await ecoState(db, uid, true)) };
  const cap = ECON.rewardPacks[lv], got = await db.prepare('SELECT n FROM eco_daily WHERE uid = ? AND day = ? AND src = ?').bind(uid, day, 'rpack' + lv).first();
  if ((got ? got.n : 0) >= cap) return { ok: false, error: 'daily pack limit' };
  const cat = await ecoCat(db); if (!cat.n) return { ok: false, error: 'no catalog' };
  const cards = ecoRoll(cat, P), src = String(body.src || 'reward').slice(0, 40);
  await ecoWallet(db, uid);
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('INSERT INTO eco_daily (uid, day, src, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(uid, day, src) DO UPDATE SET n = n + 1').bind(uid, day, 'rpack' + lv),
      ...cards.flatMap((c) => [
        db.prepare('INSERT INTO eco_cards (uid, key, n, lk) VALUES (?, ?, 1, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1, lk = lk + 1').bind(uid, c.key), // награда — непередаваемая
        db.prepare("INSERT INTO eco_led (uid, ts, kind, src, card, ref) VALUES (?, ?, 'card', ?, ?, ?)").bind(uid, now, src, c.key, P.name + ' (награда)'),
      ]),
    ]);
  } catch (e) { return ecoFail(db, uid, op); }
  return { ok: true, keys: cards.map((c) => c.key), ...(await ecoState(db, uid, true)) };
}
async function ecoState(db, uid, light) {
  const w = await ecoWallet(db, uid);
  const out = { coins: w.coins, jp: w.jp };
  const lm = await db.prepare('SELECT n FROM eco_lime WHERE uid = ?').bind(uid).first(); out.lime = lm ? lm.n : 0;
  out.up = (await db.prepare('SELECT key, up FROM eco_up WHERE uid = ? AND up > 0').bind(uid).all()).results.map((x) => [x.key, x.up]);
  if (!light) {
    out.cards = (await db.prepare('SELECT key, n, lk FROM eco_cards WHERE uid = ? AND n > 0').bind(uid).all()).results.map((x) => [x.key, x.n, x.lk]);
    out.started = !!(await db.prepare("SELECT 1 FROM eco_once WHERE uid = ? AND k = 'starter'").bind(uid).first());
  }
  return out;
}
// ---- паки за монеты: карточки выбирает сервер ----
async function ecoPack(db, uid, body) {
  const op = ecoOp(body.op), P = ECON.packs.find((x) => x.id === body.pack) || (ECON.coll && ECON.coll.id === body.pack ? ECON.coll : null), now = Date.now();
  if (!op || !P) return { ok: false, error: 'bad pack' };
  const cat = await ecoCat(db);
  if (!cat.n) return { ok: false, error: 'no catalog' };
  await ecoWallet(db, uid);
  const cards = ecoRoll(cat, P);
  const g = `EXISTS (SELECT 1 FROM eco_wallet WHERE uid = ${Number(uid)} AND op = '${op}')`; // op проверен регуляркой — без кавычек
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('UPDATE eco_wallet SET coins = coins - ?1, op = ?2, ts = ?3 WHERE uid = ?4 AND coins >= ?1').bind(P.price, op, now, uid),
      db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, ref) SELECT ?, ?, 'pack', ?, ?, ? WHERE ${g}`).bind(uid, now, P.id, -P.price, P.name),
      ...cards.flatMap((c) => [
        db.prepare(`INSERT INTO eco_cards (uid, key, n) SELECT ?1, ?2, 1 WHERE ${g} ON CONFLICT(uid, key) DO UPDATE SET n = n + 1`).bind(uid, c.key),
        db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, card, ref) SELECT ?, ?, 'card', 'pack:' || ?, ?, ? WHERE ${g}`).bind(uid, now, P.id, c.key, P.name),
      ]),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'not enough coins', ...(await ecoState(db, uid, true)) };
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, keys: cards.map((c) => c.key), ...(await ecoState(db, uid, true)) };
}
// ---- покупка за звёзды: выдаётся только по записи об оплате (purchases), один раз на покупку и без дневных потолков.
// Админ проверочного сервера берёт бесплатно (без записи) — /eco на рабочем сервере выключен
async function ecoBuy(db, uid, body, admin) {
  const item = String(body.item || ''), n = String(body.n || ''), X = Object.prototype.hasOwnProperty.call(ECON.shop, item) ? ECON.shop[item] : null, now = Date.now();
  if (!X || !/^(adm)?\d{1,17}$/.test(n)) return { ok: false, error: 'bad purchase' };
  let paid = null;
  if (n.startsWith('adm') ? !admin : !(paid = await db.prepare('SELECT ts FROM purchases WHERE id = ? AND item = ? AND season = ?').bind(uid, item, Number(n)).first())) return { ok: false, error: 'not paid' };
  if (LIVE && paid && paid.ts < (await launchTs(db))) return { ok: false, dup: true, error: 'old season' }; // куплено и открыто в прошлом сезоне
  const P = X.pack ? ECON.packs.find((x) => x.id === X.pack) : null, cat = P ? await ecoCat(db) : null; if (P && !cat.n) return { ok: false, error: 'no catalog' };
  const cards = P ? Array.from({ length: X.n }, () => ecoRoll(cat, P)).flat() : [];
  await ecoWallet(db, uid);
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_once (uid, k, ts) VALUES (?, ?, ?)').bind(uid, X.once ? 'buy:' + item : `buy:${item}:${n}`, now),
      ...(X.coins ? [db.prepare('UPDATE eco_wallet SET coins = coins + ?, ts = ? WHERE uid = ?').bind(X.coins, now, uid), db.prepare("INSERT INTO eco_led (uid, ts, kind, src, coins, ref) VALUES (?, ?, 'buy', ?, ?, ?)").bind(uid, now, 'stars:' + item, X.coins, n)] : []),
      ...cards.flatMap((c) => [
        db.prepare('INSERT INTO eco_cards (uid, key, n) VALUES (?, ?, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1').bind(uid, c.key),
        db.prepare("INSERT INTO eco_led (uid, ts, kind, src, card, ref) VALUES (?, ?, 'card', ?, ?, ?)").bind(uid, now, 'stars:' + item, c.key, P.name),
      ]),
    ]);
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, keys: cards.map((c) => c.key), got: X.coins || 0, ...(await ecoState(db, uid, true)) };
}
// ---- награда за друга: { id } — пригласившему, когда друг набрал REF_TRO трофеев; { gift: 1 } — новичку, который пришёл по ссылке.
// Один раз, без дневных потолков; карточки непередаваемые (lk), чтобы с лишних аккаунтов их нельзя было продать на рынке ----
async function refGiftReady(db, uid) {
  return !!(await db.prepare("SELECT 1 FROM refs WHERE invitee = ?1 AND NOT EXISTS (SELECT 1 FROM eco_once WHERE uid = ?1 AND k = 'refgift')").bind(uid).first());
}
async function ecoRef(db, uid, body) {
  const friend = Number(body.id) || 0, gift = !!body.gift, now = Date.now(), R = ECON.ref, P = ECON.packs.find((x) => x.id === R.pack);
  if (gift) { if (!(await refGiftReady(db, uid))) return { ok: false, error: 'claimed' }; }
  else {
    const f = await db.prepare('SELECT r.claimed, COALESCE(u.trophies, 0) AS tro FROM refs r LEFT JOIN ustats u ON u.id = r.invitee WHERE r.invitee = ? AND r.inviter = ?').bind(friend, uid).first();
    if (!f || f.tro < REF_TRO) return { ok: false, error: 'not ready' };
    if (f.claimed) return { ok: false, error: 'claimed' };
  }
  const cat = await ecoCat(db); if (!cat.n) return { ok: false, error: 'no catalog' };
  const cards = ecoRoll(cat, P);
  await ecoWallet(db, uid);
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_once (uid, k, ts) VALUES (?, ?, ?)').bind(uid, gift ? 'refgift' : 'ref:' + friend, now),
      ...(gift ? [] : [db.prepare('UPDATE refs SET claimed = ? WHERE invitee = ? AND inviter = ?').bind(now, friend, uid)]),
      db.prepare('UPDATE eco_wallet SET coins = coins + ?, ts = ? WHERE uid = ?').bind(R.coins, now, uid),
      db.prepare("INSERT INTO eco_led (uid, ts, kind, src, coins, ref) VALUES (?, ?, 'earn', 'ref', ?, ?)").bind(uid, now, R.coins, gift ? 'подарок от друга' : 'друг ' + friend),
      db.prepare('INSERT INTO eco_lime (uid, n) VALUES (?1, ?2) ON CONFLICT(uid) DO UPDATE SET n = n + ?2').bind(uid, R.lime),
      ...cards.flatMap((c) => [
        db.prepare('INSERT INTO eco_cards (uid, key, n, lk) VALUES (?, ?, 1, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1, lk = lk + 1').bind(uid, c.key),
        db.prepare("INSERT INTO eco_led (uid, ts, kind, src, card, ref) VALUES (?, ?, 'card', 'ref', ?, ?)").bind(uid, now, c.key, P.name + ' (награда)'),
      ]),
    ]);
  } catch (e) { return { ok: false, dup: true, error: 'claimed', ...(await ecoState(db, uid, true)) }; }
  return { ok: true, keys: cards.map((c) => c.key), ...(await ecoState(db, uid, true)) };
}
// ---- быстрая продажа: фиксированная цена Price.qs, всегда ниже низа рамки рынка ----
async function ecoQuick(db, uid, body) {
  const op = ecoOp(body.op), key = String(body.key || ''), n = Math.max(1, Math.min(50, Math.floor(Number(body.n) || 1))), now = Date.now();
  const cat = await ecoCat(db), c = cat.by.get(key);
  if (!op || !c) return { ok: false, error: 'bad card' };
  const v = Price.qs(c) * n;
  const g = `EXISTS (SELECT 1 FROM eco_cards WHERE uid = ${Number(uid)} AND op = '${op}')`;
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('UPDATE eco_cards SET n = n - ?1, lk = MAX(0, lk - ?1), op = ?2 WHERE uid = ?3 AND key = ?4 AND n >= ?1 AND NOT EXISTS (SELECT 1 FROM eco_up WHERE uid = ?3 AND key = ?4 AND up > 0)').bind(n, op, uid, key), // сначала уходят непередаваемые; прокачанную не продать
      db.prepare(`UPDATE eco_wallet SET coins = coins + ?1, ts = ?2 WHERE uid = ?3 AND ${g}`).bind(v, now, uid),
      db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref) SELECT ?1, ?2, 'quick', 'quick', ?3, ?4, ?5 WHERE ${g}`).bind(uid, now, v, key, `×${n}`),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'not owned', ...(await ecoState(db, uid, true)) };
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, got: v, ...(await ecoState(db, uid, true)) };
}
// ---- лаймовые очки (5.11): начисление с потолком в день; прокачка карточки за очки и монеты (цена — LimeCost по рейтингу) ----
async function ecoLime(db, uid, body) {
  const op = ecoOp(body.op), want = Math.max(1, Math.min(3000, Math.floor(Number(body.n) || 0))), now = Date.now(), day = ecoDay();
  if (!op) return { ok: false, error: 'bad op' };
  const src = Object.prototype.hasOwnProperty.call(ECON.lime.capSrc, body.src) ? body.src : 'drop', tag = 'lime:' + src; // у каждого источника свой потолок в день
  const got = await db.prepare('SELECT n FROM eco_daily WHERE uid = ? AND day = ? AND src = ?').bind(uid, day, tag).first();
  const n = Math.min(want, ECON.lime.capSrc[src] - (got ? got.n : 0));
  if (n <= 0) return { ok: true, got: 0, capped: true, ...(await ecoState(db, uid, true)) };
  try {
    await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare('INSERT INTO eco_lime (uid, n) VALUES (?1, ?2) ON CONFLICT(uid) DO UPDATE SET n = n + ?2').bind(uid, n),
      db.prepare('INSERT INTO eco_daily (uid, day, src, n) VALUES (?1, ?2, ?4, ?3) ON CONFLICT(uid, day, src) DO UPDATE SET n = n + ?3').bind(uid, day, n, tag),
    ]);
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, got: n, ...(await ecoState(db, uid, true)) };
}
async function ecoUpgrade(db, uid, body) {
  const op = ecoOp(body.op), key = String(body.key || ''), now = Date.now();
  const cat = await ecoCat(db), c = cat.by.get(key);
  if (!op || !c) return { ok: false, error: 'bad card' };
  const own = await db.prepare('SELECT n FROM eco_cards WHERE uid = ? AND key = ?').bind(uid, key).first();
  if (!own || own.n < 1) return { ok: false, error: 'not owned' };
  const cu = await db.prepare('SELECT up FROM eco_up WHERE uid = ? AND key = ?').bind(uid, key).first(), up = cu ? cu.up : 0, r = c.r + up;
  if (r >= ECON.lime.max) return { ok: false, error: 'max' };
  const cost = LimeCost(r);
  await ecoWallet(db, uid);
  await db.prepare('INSERT OR IGNORE INTO eco_lime (uid, n) VALUES (?, 0)').bind(uid).run();
  const g = `EXISTS (SELECT 1 FROM eco_lime WHERE uid = ${Number(uid)} AND op = '${op}')`;
  try {
    const res = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      // всё или ничего: очков и монет хватает, карточка своя, уровень не изменился с момента расчёта цены
      db.prepare(`UPDATE eco_lime SET n = n - ?1, op = ?2 WHERE uid = ?3 AND n >= ?1
        AND EXISTS (SELECT 1 FROM eco_wallet WHERE uid = ?3 AND coins >= ?4) AND EXISTS (SELECT 1 FROM eco_cards WHERE uid = ?3 AND key = ?5 AND n > 0)
        AND COALESCE((SELECT up FROM eco_up WHERE uid = ?3 AND key = ?5), 0) = ?6`).bind(cost.pts, op, uid, cost.coins, key, up),
      db.prepare(`UPDATE eco_wallet SET coins = coins - ?1, ts = ?2 WHERE uid = ?3 AND ${g}`).bind(cost.coins, now, uid),
      db.prepare(`INSERT INTO eco_up (uid, key, up) SELECT ?1, ?2, 1 WHERE ${g} ON CONFLICT(uid, key) DO UPDATE SET up = up + 1`).bind(uid, key),
    ]);
    if (!res[1].meta.changes) return { ok: false, error: 'not enough', cost, ...(await ecoState(db, uid, true)) };
  } catch (e) { return { ok: false, dup: true, ...(await ecoState(db, uid, true)) }; }
  return { ok: true, key, r: r + 1, cost, ...(await ecoState(db, uid, true)) };
}
// ---- история аккаунта ----
async function ecoHistory(db, uid, body) {
  return { ok: true, rows: [] }; // истории нет (5.11)
  const before = Math.floor(Number(body.before) || 0), kind = ['earn', 'spend', 'pack', 'card', 'quick', 'sell', 'buy', 'bid', 'refund', 'list', 'unlist'].includes(body.kind) ? body.kind : null;
  const rows = (await db.prepare(`SELECT id, ts, kind, src, coins, card, ref FROM eco_led WHERE uid = ?1 ${before ? 'AND id < ?2' : 'AND ?2 = ?2'} ${kind ? 'AND kind = ?3' : 'AND ?3 = ?3'} ORDER BY id DESC LIMIT 50`).bind(uid, before || 0, kind || '').all()).results;
  return { ok: true, rows };
}

// =========================== трансферный рынок ===========================
// Карточка при выставлении уходит из коллекции (eco_cards.n − 1) в лот; ставка сразу списывает монеты (резерв),
// перебитому ставка возвращается в той же пачке. По окончании: есть ставка — карточка покупателю, продавцу ставка − 5%;
// нет — карточка возвращается продавцу. «Купить сразу» закрывает лот мгновенно.
const MK_COLS = 'id, seller, key, name, r, rar, pos, club, nat, start, bin, bid, bidder, ends, status, price, buyer, bot';
const mkView = (x, uid) => ({ ...x, mine: x.seller === uid, top: x.bidder === uid, seller: undefined, bidder: undefined, buyer: undefined, won: x.buyer === uid });
async function mkList(db, uid, body, isBot = false) {
  const op = ecoOp(body.op), key = String(body.key || ''), now = Date.now(), M = ECON.market;
  const dur = M.durH.includes(Number(body.dur)) ? Number(body.dur) : 1;
  const cat = await ecoCat(db), c = cat.by.get(key);
  if (!op || !c) return { ok: false, error: 'bad card' };
  const pr = await ecoPrice(db, c), [lo, hi] = pr.range;
  const start = Math.floor(Number(body.start) || 0), bin = Math.floor(Number(body.bin) || 0);
  if (start < lo || bin > hi || start > bin || start % Price.step(start) || bin % Price.step(bin)) return { ok: false, error: 'price out of range', range: pr.range };
  const g = `EXISTS (SELECT 1 FROM eco_cards WHERE uid = ${Number(uid)} AND op = '${op}')`;
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      // не больше maxLots открытых лотов и только своя карточка
      db.prepare(`UPDATE eco_cards SET n = n - 1, op = ?1 WHERE uid = ?2 AND key = ?3 AND n - lk >= 1 AND NOT EXISTS (SELECT 1 FROM eco_up WHERE uid = ?2 AND key = ?3 AND up > 0)
        AND (SELECT COUNT(*) FROM mk_lots WHERE seller = ?2 AND status = 'open') < ?4`).bind(op, uid, key, isBot ? 100000 : M.maxLots),
      db.prepare(`INSERT INTO mk_lots (seller, key, name, r, rar, pos, club, nat, start, bin, ends, ts, bot, op)
        SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14 WHERE ${g}`).bind(uid, key, c.name, c.r, c.rar, c.pos || '', c.club || '', c.nat || '', start, bin, now + dur * 3600e3, now, isBot ? 1 : 0, op),
      db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, card, ref, bot) SELECT ?1, ?3, 'list', 'market', ?2, ?4, ?5 WHERE ${g}`).bind(uid, key, now, `${start}–${bin}, ${dur} ч`, isBot ? 1 : 0),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'not owned or too many lots' }; // или все копии непередаваемые
    return { ok: true, lot: r[2].meta.last_row_id, range: pr.range };
  } catch (e) { return { ok: false, dup: true }; }
}
// ставка: ≥ следующего шага, < «купить сразу», хватает монет; прежний лидер получает свою ставку обратно
async function mkBid(db, uid, body, isBot = false) {
  const op = ecoOp(body.op), id = Math.floor(Number(body.lot) || 0), amount = Math.floor(Number(body.amount) || 0), now = Date.now();
  if (!op || !id || amount <= 0) return { ok: false, error: 'bad bid' };
  if (amount % Price.step(amount)) return { ok: false, error: 'bad step' };
  await ecoWallet(db, uid);
  const step = `CASE ${ECON.market.steps.map(([to, s]) => `WHEN bid < ${to} THEN ${s}`).join(' ')} ELSE 1000 END`;
  const g = `EXISTS (SELECT 1 FROM mk_lots WHERE id = ${id} AND op = '${op}')`;
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare(`UPDATE mk_lots SET pbid = bid, pbidder = bidder, bid = ?1, bidder = ?2, op = ?3
        WHERE id = ?4 AND status = 'open' AND ends > ?5 AND seller != ?2 AND (bidder IS NULL OR bidder != ?2)
          AND ?1 >= (CASE WHEN bid = 0 THEN start ELSE bid + ${step} END) AND ?1 < bin
          AND (SELECT coins FROM eco_wallet WHERE uid = ?2) >= ?1`).bind(amount, uid, op, id, now),
      db.prepare(`UPDATE eco_wallet SET coins = coins - ?1, ts = ?2 WHERE uid = ?3 AND ${g}`).bind(amount, now, uid),
      db.prepare(`UPDATE eco_wallet SET coins = coins + (SELECT pbid FROM mk_lots WHERE id = ?1) WHERE uid = (SELECT pbidder FROM mk_lots WHERE id = ?1) AND ${g}`).bind(id),
      db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref, bot) SELECT pbidder, ?2, 'refund', 'market', pbid, key, 'ставку перебили · лот ' || id, CASE WHEN pbidder < 0 THEN 1 ELSE 0 END FROM mk_lots WHERE id = ?1 AND pbidder IS NOT NULL AND ${g}`).bind(id, now),
      db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref, bot) SELECT ?1, ?2, 'bid', 'market', -?3, key, 'лот ' || id, ?4 FROM mk_lots WHERE id = ?5 AND ${g}`).bind(uid, now, amount, isBot ? 1 : 0, id),
      db.prepare(`INSERT INTO mk_bids (lot, uid, amount, ts) SELECT ?1, ?2, ?3, ?4 WHERE ${g} ON CONFLICT(lot, uid) DO UPDATE SET amount = ?3, ts = ?4`).bind(id, uid, amount, now),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'bid rejected' };
  } catch (e) { return { ok: false, dup: true }; }
  return { ok: true };
}
// «купить сразу»: лот закрывается, лидеру ставки — возврат, продавцу — цена − налог, карточка — покупателю
async function mkBuy(db, uid, body, isBot = false) {
  const op = ecoOp(body.op), id = Math.floor(Number(body.lot) || 0), now = Date.now();
  if (!op || !id) return { ok: false, error: 'bad buy' };
  await ecoWallet(db, uid);
  const g = `EXISTS (SELECT 1 FROM mk_lots WHERE id = ${id} AND op = '${op}' AND status = 'sold')`;
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare(`UPDATE mk_lots SET status = 'sold', price = bin, buyer = ?1, op = ?2, pbid = bid, pbidder = bidder
        WHERE id = ?3 AND status = 'open' AND ends > ?4 AND seller != ?1 AND (SELECT coins FROM eco_wallet WHERE uid = ?1) >= bin`).bind(uid, op, id, now),
      ...mkCloseStmts(db, id, now, g, 'buy'),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'lot closed or not enough coins' };
  } catch (e) { return { ok: false, dup: true }; }
  return { ok: true };
}
// общее закрытие проданного лота (buyer и price уже записаны, pbidder/pbid — ставка, которую надо вернуть)
function mkCloseStmts(db, id, now, g, how) {
  const L = (f) => `(SELECT ${f} FROM mk_lots WHERE id = ${id})`;
  return [
    db.prepare(`UPDATE eco_wallet SET coins = coins - ${L('price')}, ts = ?1 WHERE uid = ${L('buyer')} AND ?2 = 'buy' AND ${g}`).bind(now, how),
    db.prepare(`UPDATE eco_wallet SET coins = coins + ${L('pbid')} WHERE uid = ${L('pbidder')} AND ?1 = 'buy' AND ${L('pbidder')} IS NOT NULL AND ${g}`).bind(how),
    db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref, bot) SELECT pbidder, ?1, 'refund', 'market', pbid, key, 'лот выкупили · ' || id, CASE WHEN pbidder < 0 THEN 1 ELSE 0 END FROM mk_lots WHERE id = ${id} AND ?2 = 'buy' AND pbidder IS NOT NULL AND ${g}`).bind(now, how),
    db.prepare(`UPDATE eco_wallet SET coins = coins + CAST(${L('price')} * (1 - ?1) AS INTEGER), ts = ?2 WHERE uid = ${L('seller')} AND ${g}`).bind(ECON.market.tax, now),
    db.prepare(`INSERT INTO eco_cards (uid, key, n) SELECT buyer, key, 1 FROM mk_lots WHERE id = ${id} AND ${g} ON CONFLICT(uid, key) DO UPDATE SET n = n + 1`),
    db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref, bot) SELECT buyer, ?1, 'buy', 'market', CASE WHEN ?2 = 'buy' THEN -price ELSE 0 END, key, (CASE WHEN ?2 = 'buy' THEN 'купить сразу' ELSE 'выигранный аукцион' END) || ' · лот ' || id, CASE WHEN buyer < 0 THEN 1 ELSE 0 END FROM mk_lots WHERE id = ${id} AND ${g}`).bind(now, how),
    db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref, bot) SELECT seller, ?1, 'sell', 'market', CAST(price * (1 - ?2) AS INTEGER), key, 'продано за ' || price || ', налог ' || (price - CAST(price * (1 - ?2) AS INTEGER)) || ' · лот ' || id, bot FROM mk_lots WHERE id = ${id} AND ${g}`).bind(now, ECON.market.tax),
    db.prepare(`INSERT INTO mk_price (key, ema, sales, ts) SELECT key, price, 1, ?1 FROM mk_lots WHERE id = ${id} AND ${g}
      ON CONFLICT(key) DO UPDATE SET ema = CAST(ema * (1 - ?2) + excluded.ema * ?2 AS INTEGER), sales = sales + 1, ts = ?1`).bind(now, ECON.market.ema),
    db.prepare(`INSERT INTO mk_sales (key, price, ts, bot) SELECT key, price, ?1, CASE WHEN buyer < 0 OR seller < 0 THEN 1 ELSE 0 END FROM mk_lots WHERE id = ${id} AND ${g}`).bind(now),
  ];
}
// снять с продажи можно только без ставок (как в FC)
async function mkCancel(db, uid, body) {
  const id = Math.floor(Number(body.lot) || 0), now = Date.now(), op = ecoOp(body.op);
  if (!op || !id) return { ok: false, error: 'bad lot' };
  const g = `EXISTS (SELECT 1 FROM mk_lots WHERE id = ${id} AND op = '${op}' AND status = 'cancel')`;
  try {
    const r = await db.batch([
      db.prepare('INSERT INTO eco_ops (uid, op, ts) VALUES (?, ?, ?)').bind(uid, op, now),
      db.prepare("UPDATE mk_lots SET status = 'cancel', op = ?1 WHERE id = ?2 AND seller = ?3 AND status = 'open' AND bidder IS NULL").bind(op, id, uid),
      db.prepare(`INSERT INTO eco_cards (uid, key, n) SELECT seller, key, 1 FROM mk_lots WHERE id = ${id} AND ${g} ON CONFLICT(uid, key) DO UPDATE SET n = n + 1`),
      db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, card, ref) SELECT seller, ?1, 'unlist', 'market', key, 'снято · лот ' || id FROM mk_lots WHERE id = ${id} AND ${g}`).bind(now),
    ]);
    if (!r[1].meta.changes) return { ok: false, error: 'cannot cancel' };
  } catch (e) { return { ok: false, dup: true }; }
  return { ok: true };
}
// завершить истёкшие лоты (понемногу при каждом обращении к рынку — отдельный таймер не нужен)
async function mkSettle(db, now = Date.now(), limit = 25) {
  const due = (await db.prepare("SELECT id, bidder FROM mk_lots WHERE status = 'open' AND ends <= ? ORDER BY ends LIMIT ?").bind(now, limit).all()).results;
  for (const x of due) {
    const op = 'settle' + x.id;
    if (x.bidder !== null) {
      const g = `EXISTS (SELECT 1 FROM mk_lots WHERE id = ${x.id} AND op = '${op}' AND status = 'sold')`;
      await db.batch([
        db.prepare("UPDATE mk_lots SET status = 'sold', price = bid, buyer = bidder, op = ?1, pbidder = NULL, pbid = 0 WHERE id = ?2 AND status = 'open' AND ends <= ?3 AND bidder IS NOT NULL").bind(op, x.id, now),
        ...mkCloseStmts(db, x.id, now, g, 'auction'), // монеты покупателя уже списаны ставкой
      ]);
    } else {
      const g = `EXISTS (SELECT 1 FROM mk_lots WHERE id = ${x.id} AND op = '${op}' AND status = 'expired')`;
      await db.batch([
        db.prepare("UPDATE mk_lots SET status = 'expired', op = ?1 WHERE id = ?2 AND status = 'open' AND ends <= ?3 AND bidder IS NULL").bind(op, x.id, now),
        db.prepare(`INSERT INTO eco_cards (uid, key, n) SELECT seller, key, 1 FROM mk_lots WHERE id = ${x.id} AND ${g} ON CONFLICT(uid, key) DO UPDATE SET n = n + 1`),
        db.prepare(`INSERT INTO eco_led (uid, ts, kind, src, card, ref, bot) SELECT seller, ?1, 'unlist', 'market', key, 'не продано, вернулось · лот ' || id, bot FROM mk_lots WHERE id = ${x.id} AND ${g}`).bind(now),
      ]);
    }
  }
  return due.length;
}
// поиск: имя, OVR, позиция, клуб, нация, редкость, цена «купить сразу»; сортировка — скоро закончатся / дешевле
async function mkSearch(db, uid, body) {
  const w = ["status = 'open'", 'ends > ?1'], a = [Date.now()];
  const add = (sql, v) => { a.push(v); w.push(sql.replace('?', '?' + a.length)); };
  if (body.rar && /^[a-z]{2,10}$/.test(body.rar)) add('rar = ?', body.rar);
  if (Number(body.rmin)) add('r >= ?', Number(body.rmin));
  if (Number(body.rmax)) add('r <= ?', Number(body.rmax));
  if (body.pos) add('pos = ?', String(body.pos).slice(0, 6));
  if (body.club) add('club = ?', String(body.club).slice(0, 40));
  if (body.nat) add('nat = ?', String(body.nat).slice(0, 40));
  if (body.q) add('name LIKE ?', '%' + String(body.q).slice(0, 30).replace(/[%_]/g, '') + '%');
  if (Number(body.pmin)) add('bin >= ?', Number(body.pmin));
  if (Number(body.pmax)) add('bin <= ?', Number(body.pmax));
  if (body.key) add('key = ?', String(body.key).slice(0, 120));
  const order = body.sort === 'cheap' ? 'bin ASC' : body.sort === 'ovr' ? 'r DESC' : 'ends ASC';
  const rows = (await db.prepare(`SELECT ${MK_COLS} FROM mk_lots WHERE ${w.join(' AND ')} ORDER BY ${order} LIMIT 40`).bind(...a).all()).results;
  return { ok: true, lots: rows.map((x) => mkView(x, uid)) };
}
async function mkMine(db, uid, body) {
  const since = Date.now() - 3 * 864e5;
  const lots = (await db.prepare(`SELECT ${MK_COLS} FROM mk_lots WHERE seller = ?1 AND (status = 'open' OR ts > ?2) ORDER BY id DESC LIMIT 60`).bind(uid, since).all()).results;
  const bids = (await db.prepare(`SELECT ${MK_COLS.split(', ').map((c) => 'l.' + c).join(', ')}, b.amount AS my FROM mk_bids b JOIN mk_lots l ON l.id = b.lot WHERE b.uid = ?1 AND b.ts > ?2 ORDER BY b.ts DESC LIMIT 60`).bind(uid, since).all()).results;
  const favs = (await db.prepare(`SELECT ${MK_COLS.split(', ').map((c) => 'l.' + c).join(', ')} FROM mk_fav f JOIN mk_lots l ON l.id = f.lot WHERE f.uid = ?1 ORDER BY f.ts DESC LIMIT 60`).bind(uid).all()).results;
  return { ok: true, lots: lots.map((x) => mkView(x, uid)), bids: bids.map((x) => ({ ...mkView(x, uid), my: x.my })), favs: favs.map((x) => mkView(x, uid)) };
}
async function mkFav(db, uid, body) {
  const id = Math.floor(Number(body.lot) || 0); if (!id) return { ok: false };
  if (body.on) await db.prepare('INSERT OR IGNORE INTO mk_fav (uid, lot, ts) VALUES (?, ?, ?)').bind(uid, id, Date.now()).run();
  else await db.prepare('DELETE FROM mk_fav WHERE uid = ? AND lot = ?').bind(uid, id).run();
  return { ok: true };
}
async function mkPriceInfo(db, body) {
  const cat = await ecoCat(db), c = cat.by.get(String(body.key || ''));
  if (!c) return { ok: false, error: 'bad card' };
  const pr = await ecoPrice(db, c);
  const last = (await db.prepare('SELECT price, ts, bot FROM mk_sales WHERE key = ? ORDER BY id DESC LIMIT 10').bind(c.key).all()).results;
  return { ok: true, ...pr, last, step: ECON.market.steps, tax: ECON.market.tax, durH: ECON.market.durH };
}

// ---- боты: выставляют карточки, ставят и выкупают по разумным ценам; бюджет и доля в день ограничены ----
async function ecoSetting(db, k, def) { const v = await getSetting(db, 'eco:' + k); return v === null || v === undefined ? def : v; }
async function mkBots(db, force = false) {
  const B = ECON.bots, now = Date.now();
  if ((await ecoSetting(db, 'bots', B.on ? '1' : '0')) !== '1') return 0;
  const last = Number(await ecoSetting(db, 'botTick', 0));
  if (!force && now - last < B.tickSec * 1000) return 0;
  await setSetting(db, 'eco:botTick', String(now));
  const cat = await ecoCat(db); if (!cat.n) return 0;
  const day = ecoDay(), spentRow = await db.prepare("SELECT n FROM eco_daily WHERE uid = 0 AND day = ? AND src = 'bots'").bind(day).first();
  let left = B.budgetDay - (spentRow ? spentRow.n : 0);
  let acts = 0;
  const rnd = (n) => Math.floor(Math.random() * n), bot = () => BOT_UID(rnd(B.n));
  // 1) выставить: открытых лотов ботов не больше listMax; карточки ботов берутся из каталога (как паки игроков)
  const open = (await db.prepare("SELECT COUNT(*) AS n FROM mk_lots WHERE status = 'open' AND bot = 1").first()).n;
  for (let i = 0; i < B.actions && open + i < B.listMax; i++) {
    const rar = Math.random() < 0.55 ? 'gold' : Math.random() < 0.6 ? 'silver' : 'bronze', c = ecoDraw(cat, rar); if (!c) continue;
    const pr = await ecoPrice(db, c), [lo, hi] = pr.range, u = bot();
    // разные стратегии: дешёвый аукцион, честная цена, дорогой «купить сразу» — всегда внутри рамки
    const s = rnd(3), start = Price.up(Math.max(lo, pr.ref * [0.6, 0.8, 0.9][s])), bin = Price.round(Math.min(hi, Math.max(start + Price.step(start), pr.ref * [1.0, 1.15, 1.4][s])));
    await ecoWallet(db, u);
    await db.prepare('INSERT INTO eco_cards (uid, key, n) VALUES (?, ?, 1) ON CONFLICT(uid, key) DO UPDATE SET n = n + 1').bind(u, c.key).run();
    const r = await mkList(db, u, { op: 'b' + now.toString(36) + i + rnd(1e6), key: c.key, start, bin, dur: B.durH[rnd(B.durH.length)] }, true);
    if (r.ok) acts++;
  }
  // 2) купить или поставить на лоты игроков, если цена ниже текущей (buyBelow / bidUpTo) и хватает дневного бюджета
  const cand = (await db.prepare("SELECT id, key, bin, bid, start, ends FROM mk_lots WHERE status = 'open' AND bot = 0 AND ends > ? ORDER BY ends LIMIT 30").bind(now).all()).results;
  for (const x of cand) {
    if (left <= 0) break;
    const c = cat.by.get(x.key); if (!c) continue;
    // оценка бота — не выше ориентира: раздутая «своими» сделками цена ботов не обманет
    const pr = await ecoPrice(db, c), val = Math.min(pr.ref, pr.base), u = bot(), cap = B.budgetDay * B.maxShare; // одна сделка — не больше maxShare бюджета
    if (x.bin <= val * B.buyBelow && x.bin <= cap && x.bin <= left) {
      await ecoWallet(db, u);
      await db.prepare('UPDATE eco_wallet SET coins = coins + ? WHERE uid = ?').bind(x.bin, u).run();
      const r = await mkBuy(db, u, { op: 'bb' + x.id + rnd(1e6), lot: x.id }, true);
      if (r.ok) { left -= x.bin; acts++; } else await db.prepare('UPDATE eco_wallet SET coins = MAX(0, coins - ?) WHERE uid = ?').bind(x.bin, u).run();
      continue;
    }
    const nb = Price.nextBid(x.bid, x.start);
    if (nb <= val * B.bidUpTo && nb < x.bin && nb <= cap && nb <= left && Math.random() < 0.5) {
      await ecoWallet(db, u);
      await db.prepare('UPDATE eco_wallet SET coins = coins + ? WHERE uid = ?').bind(nb, u).run();
      const r = await mkBid(db, u, { op: 'bd' + x.id + rnd(1e6), lot: x.id, amount: nb }, true);
      if (r.ok) { left -= nb; acts++; } else await db.prepare('UPDATE eco_wallet SET coins = MAX(0, coins - ?) WHERE uid = ?').bind(nb, u).run();
    }
  }
  const used = B.budgetDay - left - (spentRow ? spentRow.n : 0);
  if (used > 0) await db.prepare("INSERT INTO eco_daily (uid, day, src, n) VALUES (0, ?1, 'bots', ?2) ON CONFLICT(uid, day, src) DO UPDATE SET n = n + ?2").bind(day, used).run();
  // карточки, купленные ботами, уходят из игры (не копятся у ботов); выручка ботов от продаж — тоже (сток монет)
  await db.prepare('DELETE FROM eco_cards WHERE uid < 0').run();
  await db.prepare('UPDATE eco_wallet SET coins = 0 WHERE uid < 0 AND uid NOT IN (SELECT bidder FROM mk_lots WHERE status = \'open\' AND bidder < 0)').run();
  return acts;
}

// ---- вайп (только проверочный сервер): резервная копия строк игрока в wipe_backup, затем удаление ----
// Таблицы с данными игрока: [таблица, столбец]. Аналитика (visits, events, evd, evu) и платёжные чеки не трогаются.
const WIPE_TABLES = [
  ['saves', 'id'], ['users', 'id'], ['weekly', 'id'], ['daily', 'id'], ['ustats', 'id'], ['gwins', 'id'], ['cup', 'id'], ['cwins', 'id'], ['cdon', 'id'],
  ['purchases', 'id'], ['cmembers', 'id'], ['crole', 'id'], ['creq', 'uid'], ['cgift', 'uid'], ['croom', 'uid'], ['friends', 'a'], ['friends', 'b'],
  ['refs', 'invitee'], ['ref_miles', 'id'], ['mm', 'id'], ['mmg', 'id'], ['presence', 'id'], ['draft_tours', 'uid'], ['legend_marks', 'uid'], ['legend_claims', 'uid'],
  ['social_profiles', 'uid'], ['social_shown', 'uid'], ['seen', 'id'],
  ['eco_wallet', 'uid'], ['eco_cards', 'uid'], ['eco_ops', 'uid'], ['eco_daily', 'uid'], ['eco_once', 'uid'], ['mk_fav', 'uid'], ['mk_bids', 'uid'], ['eco_lime', 'uid'], ['eco_up', 'uid'], ['wtro', 'id'], ['lprize', 'id'], ['div_sq', 'uid'],
];
async function ecoWipe(db, uid) {
  await socialSchema(db).catch(() => {});
  const now = Date.now(); let rows = 0;
  // лоты игрока: открытые снимаются (ставки возвращаются), его ставки на чужих лотах снимаются без возврата (кошелёк стирается)
  const open = (await db.prepare("SELECT id, bidder, bid, key FROM mk_lots WHERE seller = ? AND status = 'open'").bind(uid).all()).results;
  for (const l of open) {
    await db.batch([
      db.prepare("UPDATE mk_lots SET status = 'cancel' WHERE id = ? AND status = 'open'").bind(l.id),
      ...(l.bidder !== null ? [db.prepare('UPDATE eco_wallet SET coins = coins + ? WHERE uid = ?').bind(l.bid, l.bidder),
        db.prepare("INSERT INTO eco_led (uid, ts, kind, src, coins, card, ref) VALUES (?, ?, 'refund', 'market', ?, ?, 'продавец сброшен')").bind(l.bidder, now, l.bid, l.key)] : []),
    ]);
  }
  await db.prepare("UPDATE mk_lots SET bidder = NULL, bid = 0 WHERE bidder = ? AND status = 'open'").bind(uid).run();
  for (const [t, col] of WIPE_TABLES) {
    let data; try { data = (await db.prepare(`SELECT * FROM ${t} WHERE ${col} = ?`).bind(uid).all()).results; } catch (e) { continue; } // таблицы ещё нет
    if (!data.length) continue;
    await db.batch([
      db.prepare('INSERT INTO wipe_backup (uid, ts, tbl, data) VALUES (?, ?, ?, ?)').bind(uid, now, t + '.' + col, JSON.stringify(data)),
      db.prepare(`DELETE FROM ${t} WHERE ${col} = ?`).bind(uid),
    ]);
    rows += data.length;
  }
  // клуб, где игрок был владельцем и больше никого нет, — удаляется
  await db.prepare('DELETE FROM clubs WHERE owner = ? AND id NOT IN (SELECT club FROM cmembers)').bind(uid).run().catch(() => {});
  await db.prepare("INSERT INTO eco_led (uid, ts, kind, src, ref) VALUES (?, ?, 'wipe', 'wipe', ?)").bind(uid, now, `стёрто строк: ${rows}`).run();
  return { ok: true, rows, ts: now };
}
// что осталось у игрока после вайпа (для проверки и админки)
async function ecoWipeCheck(db, uid) {
  const left = {};
  for (const [t, col] of WIPE_TABLES) { try { const r = await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${col} = ?`).bind(uid).first(); if (r && r.n) left[t] = r.n; } catch (e) { /* нет таблицы */ } }
  return { ok: true, left, clean: !Object.keys(left).length };
}

// ---------- музыка игры (26.12): песни добавляет и убирает только админ, остальные слушают. Работает там же, где /eco, — на проверочном сервере ----------
// песня лежит кусками base64 (music_parts), чтобы влезать в строку D1; отдаём кусок как есть, собирает его игра
const MUS = { part: 393216, max: 12 * 1048576, all: 200 * 1048576, n: 60 };
async function musSchema(db) { await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS music (id INTEGER PRIMARY KEY AUTOINCREMENT, n TEXT, a TEXT, size INTEGER, parts INTEGER, mime TEXT, live INTEGER DEFAULT 0, ts INTEGER)'), db.prepare('CREATE TABLE IF NOT EXISTS music_parts (id INTEGER, i INTEGER, d TEXT, PRIMARY KEY (id, i))')]); }
async function musGet(env, url) {
  const db = env.DB; await musSchema(db);
  if (url.pathname === '/music/list') return new Response(JSON.stringify({ ok: true, list: (await db.prepare('SELECT id, n, a, parts, mime FROM music WHERE live = 1 ORDER BY id DESC').all()).results }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  const r = await db.prepare('SELECT p.d AS d FROM music_parts p JOIN music m ON m.id = p.id WHERE p.id = ? AND p.i = ? AND m.live = 1').bind(Number(url.searchParams.get('id')) | 0, Number(url.searchParams.get('i')) | 0).first();
  return r ? new Response(r.d, { headers: { 'content-type': 'text/plain', 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response('not found', { status: 404 });
}
async function musAdmin(db, act, body) {
  await musSchema(db); const id = Math.floor(Number(body.id) || 0), txt = (v, d) => String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 60) || d;
  if (act === 'mus_new') {
    const size = Math.floor(Number(body.size) || 0), mime = String(body.mime || ''); if (!(size > 1000 && size <= MUS.max)) return { ok: false, error: 'size' }; if (!['audio/mpeg', 'audio/mp4'].includes(mime)) return { ok: false, error: 'type' };
    const bad = (await db.prepare('SELECT id FROM music WHERE live = 0 AND ts < ?').bind(Date.now() - 3600000).all()).results; for (const x of bad) await db.batch([db.prepare('DELETE FROM music_parts WHERE id = ?').bind(x.id), db.prepare('DELETE FROM music WHERE id = ?').bind(x.id)]); // брошенные загрузки
    const s = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS s FROM music').first(); if (s.n >= MUS.n || s.s + size > MUS.all) return { ok: false, error: 'full' };
    const r = await db.prepare('INSERT INTO music (n, a, size, parts, mime, live, ts) VALUES (?, ?, ?, ?, ?, 0, ?)').bind(txt(body.n, 'Без названия'), txt(body.a, ''), size, Math.ceil(size / MUS.part), mime, Date.now()).run(); return { ok: true, id: r.meta.last_row_id, part: MUS.part };
  }
  const m = await db.prepare('SELECT * FROM music WHERE id = ?').bind(id).first(); if (!m) return { ok: false, error: 'no track' };
  if (act === 'mus_put') { const i = Math.floor(Number(body.i)), d = String(body.d || ''), need = Math.ceil(Math.min(MUS.part, m.size - i * MUS.part) / 3) * 4; if (m.live || !(i >= 0 && i < m.parts) || d.length !== need || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return { ok: false, error: 'part' }; if (!i && !/^(SUQz|\/[\/+][A-Za-z0-9+/])/.test(d) && atob(d.slice(0, 16)).slice(4, 8) !== 'ftyp') return { ok: false, error: 'type' }; await db.prepare('INSERT OR REPLACE INTO music_parts (id, i, d) VALUES (?, ?, ?)').bind(id, i, d).run(); return { ok: true }; }
  if (act === 'mus_done') { const c = await db.prepare('SELECT COUNT(*) AS n FROM music_parts WHERE id = ?').bind(id).first(); if (c.n !== m.parts) return { ok: false, error: 'part' }; await db.prepare('UPDATE music SET live = 1 WHERE id = ?').bind(id).run(); return { ok: true }; }
  if (act === 'mus_del') { await db.batch([db.prepare('DELETE FROM music_parts WHERE id = ?').bind(id), db.prepare('DELETE FROM music WHERE id = ?').bind(id)]); return { ok: true }; }
  return { ok: false, error: 'act' };
}

const STAGE_ACTS = ['a_claim', 'wipe', 'wipe_check', 'a_catalog', 'a_wipe']; // только проверочный сервер
async function eco(env, user, body) {
  const db = leanDb(env.DB), uid = user.id, act = String(body.act || '');
  if (LIVE && STAGE_ACTS.includes(act)) return { ok: false, error: 'forbidden' };
  await schema(env.DB); await ecoSchema(env.DB);
  if (!goneOk) { await dropGone(env.DB); goneOk = true; }
  const admin = async () => isAdminId(env, uid);
  if (act.startsWith('mus_')) return (await admin()) ? musAdmin(db, act, body) : { ok: false, error: 'forbidden' };
  // рынок выключен: новых лотов, ставок и покупок нет, боты стоят; выставленное раньше доходит до конца само (карточка возвращается
  // продавцу или уходит победителю торгов), свой лот без ставок можно снять
  if (!ECON.market.on) {
    if (/^m_(list|bid|buy|search|fav)$/.test(act)) return { ok: false, error: 'market off' };
    if (!LIVE && (act === 'state' || act === 'm_mine')) await mkSettle(db); // на рабочем сервере рынка не было — закрывать нечего
  } else if (/^m_/.test(act)) { await mkSettle(db); await mkBots(db).catch(() => 0); }
  switch (act) {
    case 'state': { const ids = await adminIds(env), gift = await seasonGift(db, uid); return { ok: true, cfg: { v: ECON.v }, live: LIVE, gift, catalog: LIVE ? 1 : Math.max(0, (await ecoCat(db)).n - PASS_CAT.length), catv: LIVE ? '' : await ecoSetting(db, 'catv', ''), admin: ids.includes(Number(uid)), noAdmin: !ids.length, refgift: await refGiftReady(db, uid), ...(await ecoState(db, uid)) }; }
    // ---- админка проверочного сервера (5.11): /eco работает только на staging ----
    case 'a_claim': { // первый, кто нажмёт, пока админов нет, становится админом (рабочий сервер сюда не ходит — там /eco выключен)
      const ids = await adminIds(env); if (ids.length) return { ok: false, error: 'admin exists', admin: ids.includes(Number(uid)) };
      await setSetting(db, 'admins', JSON.stringify([Number(uid)])); return { ok: true, admin: true }; }
    case 'a_give': { if (!(await admin())) return { ok: false, error: 'forbidden' }; // себе: монеты и лаймовые очки (только тест)
      const c = Math.max(0, Math.min(1e6, Math.floor(Number(body.coins) || 0))), l = Math.max(0, Math.min(1e5, Math.floor(Number(body.lime) || 0)));
      await ecoWallet(db, uid);
      await db.batch([db.prepare('UPDATE eco_wallet SET coins = coins + ? WHERE uid = ?').bind(c, uid), db.prepare('INSERT INTO eco_lime (uid, n) VALUES (?1, ?2) ON CONFLICT(uid) DO UPDATE SET n = n + ?2').bind(uid, l)]);
      return { ok: true, ...(await ecoState(db, uid, true)) }; }
    case 'a_tro': { if (!(await admin())) return { ok: false, error: 'forbidden' }; // свои трофеи 0…15 000
      const tro = Math.max(0, Math.min(15000, Math.floor(Number(body.tro) || 0)));
      await db.prepare('INSERT INTO ustats (id, trophies, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET trophies = ?2, updated = ?3').bind(uid, tro, Date.now()).run();
      return { ok: true, tro }; }
    case 'earn': return ecoEarn(db, uid, body);
    case 'spend': return ecoSpend(db, uid, body);
    case 'grant': return ecoGrant(db, uid, body);
    case 'starter': return ecoStarter(db, uid, body);
    case 'rpack': return ecoRewardPack(db, uid, body);
    case 'consume': return ecoConsume(db, uid, body);
    case 'pack': return ecoPack(db, uid, body);
    case 'ref': return ecoRef(db, uid, body);
    case 'buy': return ecoBuy(db, uid, body, await admin());
    case 'quick': return ecoQuick(db, uid, body);
    case 'lime': return ecoLime(db, uid, body);
    case 'upgrade': return ecoUpgrade(db, uid, body);
    case 'history': return ecoHistory(db, uid, body);
    case 'm_search': return mkSearch(db, uid, body);
    case 'm_list': return mkList(db, uid, body);
    case 'm_bid': return mkBid(db, uid, body);
    case 'm_buy': return mkBuy(db, uid, body);
    case 'm_cancel': return mkCancel(db, uid, body);
    case 'm_mine': return mkMine(db, uid, body);
    case 'm_fav': return mkFav(db, uid, body);
    case 'm_price': return mkPriceInfo(db, body);
    case 'wipe': return ecoWipe(db, uid); // свой аккаунт — только здесь (проверочный сервер)
    case 'wipe_check': return ecoWipeCheck(db, uid);
    // ---- админка ----
    case 'a_catalog': { // каталог карточек из игры: [key, name, r, rar, pos, club, nat, dr]
      // первая заливка в пустой каталог — с любого аккаунта (на проверочном сервере может не быть админа), дальше — только админ
      const boot = !(await db.prepare("SELECT 1 FROM eco_cat WHERE key NOT LIKE 'PS:%' AND key NOT LIKE 'RD:%' LIMIT 1").first()) || (await ecoSetting(db, 'catboot', '')) === String(uid);
      if (!boot && !(await admin())) return { ok: false, error: 'forbidden' };
      if (boot && !(await ecoSetting(db, 'catboot', ''))) await setSetting(db, 'eco:catboot', String(uid));
      if (body.done && boot) await setSetting(db, 'eco:catboot', 'done');
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 600) : [];
      const st = [];
      for (let i = 0; i < rows.length; i += 11) {
        const part = rows.slice(i, i + 11).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(Number(x[2])));
        if (!part.length) continue;
        st.push(db.prepare(`INSERT INTO eco_cat (key, name, r, rar, pos, club, nat, dr) VALUES ${part.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}
          ON CONFLICT(key) DO UPDATE SET name = excluded.name, r = excluded.r, rar = excluded.rar, pos = excluded.pos, club = excluded.club, nat = excluded.nat, dr = excluded.dr`)
          .bind(...part.flatMap((x) => [x[0].slice(0, 120), String(x[1]).slice(0, 60), Math.floor(Number(x[2])), String(x[3]).slice(0, 12), String(x[4] || '').slice(0, 6), String(x[5] || '').slice(0, 40), String(x[6] || '').slice(0, 40), x[7] ? 1 : 0])));
      }
      if (st.length) await db.batch(st);
      if (body.done) { await setSetting(db, 'eco:catv', String(body.ver || '')); ecoCatMem = null; }
      return { ok: true, n: rows.length };
    }
    case 'a_wipe': { if (!(await admin())) return { ok: false, error: 'forbidden' }; const id = Math.floor(Number(body.uid) || 0); return id ? ecoWipe(db, id) : { ok: false }; }
    case 'a_check': { if (!(await admin())) return { ok: false, error: 'forbidden' }; return ecoWipeCheck(db, Math.floor(Number(body.uid) || 0)); }
    case 'a_bots': { if (!(await admin())) return { ok: false, error: 'forbidden' }; if (body.on !== undefined) await setSetting(db, 'eco:bots', body.on ? '1' : '0'); return { ok: true, on: (await ecoSetting(db, 'bots', ECON.bots.on ? '1' : '0')) === '1', acts: body.tick ? await mkBots(db, true) : 0 }; }
    case 'a_led': { if (!(await admin())) return { ok: false, error: 'forbidden' }; const id = Math.floor(Number(body.uid) || 0); return { ok: true, rows: (await db.prepare('SELECT * FROM eco_led WHERE uid = ? ORDER BY id DESC LIMIT 200').bind(id).all()).results }; }
    case 'a_stats': {
      if (!(await admin())) return { ok: false, error: 'forbidden' };
      const q = async (s) => (await db.prepare(s).first()) || {};
      return { ok: true, coins: await q('SELECT SUM(coins) AS players, COUNT(*) AS n FROM eco_wallet WHERE uid > 0'), lots: await q("SELECT COUNT(*) AS open, SUM(bot) AS bots FROM mk_lots WHERE status = 'open'"),
        sales: await q('SELECT COUNT(*) AS n, SUM(price) AS volume, SUM(bot) AS bots FROM mk_sales WHERE ts > ' + (Date.now() - 864e5)), botsSpent: await q("SELECT n FROM eco_daily WHERE uid = 0 AND src = 'bots' AND day = '" + ecoDay() + "'") };
    }
    default: return { ok: false, error: 'bad act' };
  }
}
const adminId = async (env) => Number(await getSetting(env.DB, 'admin')) || 0;
// админов может быть несколько (ведущие канала): список в настройке 'admins', старый одиночный 'admin' тоже считается
async function adminIds(env) {
  let list = []; try { list = JSON.parse((await getSetting(env.DB, 'admins')) || '[]'); } catch (e) { list = []; }
  const one = await adminId(env); if (one) list.push(one);
  return [...new Set(list.map(Number).filter(Boolean))];
}
// ---------- закрытый бета-тест: личные приглашения, оценки и баги (только проверочный сервер) ----------
// Приглашение привязывается к первому Telegram-аккаунту, который его открыл (или только к указанному @нику); второму оно не сработает.
// Пропуск на сайт подписан ключом BETA_KEY: его подставляет preview.yml и в сервер, и в калитку сайта (server/beta-gate.js).
const BETA_KEY = '';
const betaSchema = (db) => db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS beta_inv (code TEXT PRIMARY KEY, name TEXT NOT NULL, nick TEXT NOT NULL DEFAULT \'\', uid INTEGER UNIQUE, who TEXT, ts INTEGER NOT NULL, used INTEGER, seen INTEGER, off INTEGER NOT NULL DEFAULT 0, rate TEXT, rated INTEGER)'),
  db.prepare('CREATE TABLE IF NOT EXISTS beta_bug (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, ts INTEGER NOT NULL, text TEXT NOT NULL, info TEXT, img TEXT, done INTEGER NOT NULL DEFAULT 0)'),
]);
const betaRnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789AB'[b % 32]).join('');
const betaPass = async (uid, ms) => { const p = `${uid}.${Date.now() + ms}`; return BETA_KEY ? `${p}.${[...new Uint8Array(await hmac(BETA_KEY, p))].map((b) => b.toString(16).padStart(2, '0')).join('')}` : ''; };
async function betaOne(env, body) {
  const db = env.DB; await schema(db); let x = null; try { x = JSON.parse((await getSetting(db, 'beta:one')) || 'null'); } catch (e) { x = null; }
  if (!x || !body.code || x.c !== String(body.code) || Date.now() > x.t) return { ok: false, why: 'old' };
  // код одноразовый: пропуск получает только тот, кто его погасил
  const r = await db.prepare("DELETE FROM settings WHERE k = 'beta:one' AND v = ?").bind(JSON.stringify(x)).run();
  return r.meta.changes ? { ok: true, pass: await betaPass(x.u, 30 * 864e5) } : { ok: false, why: 'old' };
}
async function beta(env, user, body) {
  const db = env.DB, uid = Number(user.id), act = String(body.act || 'me'), now = Date.now(); await schema(db); await betaSchema(db);
  const adm = await isAdminId(env, uid), mine = () => db.prepare('SELECT * FROM beta_inv WHERE uid = ?').bind(uid).first();
  let me = await mine();
  if (act === 'enter') {
    const code = /^bt_([A-Za-z0-9]{8,20})$/.exec(user.start_param || ''), who = user.username ? `@${user.username}` : clean(user.first_name, 30);
    if (!me && code && !adm) {
      const x = await db.prepare('SELECT * FROM beta_inv WHERE code = ?').bind(code[1]).first();
      if (!x) return { ok: false, why: 'none' }; if (x.off) return { ok: false, why: 'off' }; if (x.uid) return { ok: false, why: 'taken' };
      if (x.nick && x.nick !== String(user.username || '').toLowerCase()) return { ok: false, why: 'other' };
      await db.prepare('UPDATE beta_inv SET uid = ?1, who = ?2, used = ?3 WHERE code = ?4 AND uid IS NULL AND off = 0').bind(uid, who, now, code[1]).run(); me = await mine();
      if (!me) return { ok: false, why: 'taken' }; await tellAdmins(env, `🎮 Бета-тест: ${me.name} (${who}) открыл приглашение`);
    }
    if (!adm && (!me || me.off)) return { ok: false, why: me ? 'off' : 'none' };
    if (me) await db.prepare('UPDATE beta_inv SET seen = ? WHERE code = ?').bind(now, me.code).run();
    return { ok: true, pass: await betaPass(uid, 864e5) };
  }
  if (act === 'me') { let rate = null; try { rate = me && JSON.parse(me.rate || 'null'); } catch (e) { rate = null; } return { ok: true, admin: adm, tester: !!me && !me.off, name: me ? me.name : '', rate }; }
  if (act === 'bug' || act === 'rate') {
    if (!adm && (!me || me.off)) return { ok: false, error: 'forbidden' }; const nm = me ? me.name : 'Админ';
    if (act === 'rate') {
      const r = {}; ['match', 'career', 'market', 'look', 'easy'].forEach((k) => { const v = Math.floor(Number((body.r || {})[k])); if (v >= 1 && v <= 5) r[k] = v; });
      const v = { r, good: clean(body.good, 800), bad: clean(body.bad, 800) }; if (!me || !Object.keys(r).length) return { ok: false };
      await db.prepare('UPDATE beta_inv SET rate = ?, rated = ? WHERE code = ?').bind(JSON.stringify(v), now, me.code).run();
      const N = { match: 'Матчи', career: 'Карьера', market: 'Трансферы', look: 'Внешний вид', easy: 'Понятность' };
      await tellAdmins(env, `⭐ Оценка от ${nm}\n\n${Object.entries(r).map(([k, x]) => `${N[k]}: ${x} из 5`).join('\n')}${v.good ? `\n\nПонравилось: ${v.good}` : ''}${v.bad ? `\n\nИсправить: ${v.bad}` : ''}`); return { ok: true };
    }
    const text = clean(body.text, 1500), info = clean(body.info, 900), img = String(body.img || ''); if (text.length < 5) return { ok: false };
    if (img && (img.length > 600000 || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(img))) return { ok: false, error: 'image' };
    const n = await db.prepare('SELECT COUNT(*) AS n FROM beta_bug WHERE uid = ? AND ts > ?').bind(uid, now - 864e5).first(); if (n.n >= 40) return { ok: false, error: 'many' };
    await db.prepare('INSERT INTO beta_bug (uid, ts, text, info, img) VALUES (?, ?, ?, ?, ?)').bind(uid, now, text, info, img || null).run();
    await tellAdmins(env, `🐞 Баг от ${nm}\n\n${text}${img ? '\n\n📷 Скриншот в игре: Меню → Бета-тест' : ''}\n\n— ${info}`); return { ok: true };
  }
  if (!adm) return { ok: false, error: 'forbidden' };
  if (act === 'new') {
    const name = clean(body.name, 30), nick = String(body.nick || '').trim().replace(/^@/, '').toLowerCase().slice(0, 32); if (!name) return { ok: false }; if (nick && !/^[a-z0-9_]{4,32}$/.test(nick)) return { ok: false, error: 'nick' };
    const code = betaRnd(14); await db.prepare('INSERT INTO beta_inv (code, name, nick, ts) VALUES (?, ?, ?, ?)').bind(code, name, nick, now).run();
  } else if (act === 'off') await db.prepare('UPDATE beta_inv SET off = ? WHERE code = ?').bind(body.on ? 0 : 1, String(body.code || '')).run();
  else if (act === 'done') await db.prepare('UPDATE beta_bug SET done = 1 - done WHERE id = ?').bind(Math.floor(Number(body.id) || 0)).run();
  else if (act === 'img') { const x = await db.prepare('SELECT img FROM beta_bug WHERE id = ?').bind(Math.floor(Number(body.id) || 0)).first(); return { ok: !!(x && x.img), img: (x && x.img) || '' }; }
  else if (act === 'pc') { const c = betaRnd(20); await setSetting(db, 'beta:one', JSON.stringify({ c, u: uid, t: now + 600000 })); return { ok: true, code: c }; }
  else if (act !== 'list') return { ok: false, error: 'act' };
  const inv = (await db.prepare('SELECT code, name, nick, who, uid, ts, used, seen, off, rate, rated FROM beta_inv ORDER BY ts DESC LIMIT 50').bind().all()).results, bugs = (await db.prepare('SELECT b.id, b.ts, b.text, b.info, b.done, b.img IS NOT NULL AS pic, i.name FROM beta_bug b LEFT JOIN beta_inv i ON i.uid = b.uid ORDER BY b.done, b.id DESC LIMIT 100').bind().all()).results;
  return { ok: true, inv, bugs };
}
const isAdminId = async (env, id) => (await adminIds(env)).includes(Number(id));
async function tellAdmins(env, text) { for (const id of await adminIds(env)) await tg(env, 'sendMessage', { chat_id: id, text }); }

// ---------- игра без интернета (js/appmode.js, app/index.html) ----------
// Игра с иконки телефона живёт отдельно от Telegram. Вход — одноразовый код из Telegram, взамен длинный ключ (в базе только его отпечаток).
// С этим ключом можно лишь прочитать свою карьеру, прислать свою и отправить статистику: монеты, карточки, рейтинг и покупки ему недоступны.
// Карьера из приложения не пишется в сохранение: лежит в app_car, пока её не заберёт сама игра в Telegram (там и спросят, если играли в двух местах).
const APP_CAR = ['cc', 'ccs', 'ccn', 'cchow', 'cct'], APP_CODE = 20 * 60000;
let appMade = false;
async function appSchema(db) {
  if (appMade) return; await schema(db);
  await db.batch([
    'CREATE TABLE IF NOT EXISTS app_code (h TEXT PRIMARY KEY, uid INTEGER NOT NULL UNIQUE, nick TEXT, ts INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS app_tok (h TEXT PRIMARY KEY, uid INTEGER NOT NULL, nick TEXT, ts INTEGER NOT NULL, seen INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS app_tok_uid ON app_tok (uid)',
    'CREATE TABLE IF NOT EXISTS app_car (uid INTEGER PRIMARY KEY, base INTEGER NOT NULL, cct INTEGER NOT NULL, data TEXT, done INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS app_try (k TEXT PRIMARY KEY, n INTEGER NOT NULL, ts INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS app_dev (dev TEXT PRIMARY KEY, uid INTEGER, first INTEGER NOT NULL, last INTEGER NOT NULL, seq INTEGER NOT NULL DEFAULT 0, os TEXT)',
    'CREATE TABLE IF NOT EXISTS app_day (day TEXT NOT NULL, dev TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, dev))',
    'CREATE TABLE IF NOT EXISTS app_ev (day TEXT NOT NULL, game TEXT NOT NULL, opens INTEGER NOT NULL, ends INTEGER NOT NULL, PRIMARY KEY (day, game))',
  ].map((q) => db.prepare(q)));
  appMade = true;
}
const appHash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('jgapp|' + t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
// сколько раз уже пробовали за окно времени: true — ещё можно
async function appTry(db, k, max, ms) {
  const now = Date.now();
  const r = await db.prepare('INSERT INTO app_try (k, n, ts) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ts < ?3 THEN 1 ELSE n + 1 END, ts = CASE WHEN ts < ?3 THEN ?2 ELSE ts END RETURNING n').bind(k, now, now - ms).first();
  return r.n <= max;
}
const appPass = async (env, uid) => { // тестовый сайт закрыт калиткой: приложению тестера нужен свой пропуск
  if (!STAGING) return ''; await betaSchema(env.DB); const me = await env.DB.prepare('SELECT off FROM beta_inv WHERE uid = ?').bind(uid).first();
  return (me && !me.off) || (await isAdminId(env, uid)) ? betaPass(uid, 30 * 864e5) : null;
};
const appPick = (d) => { const o = {}; APP_CAR.forEach((k) => { if (d && d[k] !== undefined && d[k] !== null) o[k] = d[k]; }); return o; };
// игра в Telegram: получить код, забрать карьеру из приложения, ответить, что с ней сделали
async function appTg(env, user, body) {
  const db = env.DB, uid = Number(user.id), now = Date.now(), act = String(body.act || ''); await appSchema(db);
  if (act === 'code') {
    if (!(await appTry(db, 'c:' + uid, 20, 3600e3))) return { ok: false, error: 'many' };
    for (let i = 0; i < 4; i++) {
      const code = [...crypto.getRandomValues(new Uint32Array(8))].map((x) => x % 10).join(''); // 8 цифр: набирают руками
      await db.prepare('DELETE FROM app_code WHERE uid = ? OR ts < ?').bind(uid, now - APP_CODE).run();
      const r = await db.prepare('INSERT OR IGNORE INTO app_code (h, uid, nick, ts) VALUES (?, ?, ?, ?)').bind(await appHash(code), uid, clean(body.nick, 16) || clean(user.username || user.first_name, 16) || 'Игрок', now).run();
      if (r.meta?.changes === 1) return { ok: true, code, till: now + APP_CODE };
    }
    return { ok: false, error: 'again' };
  }
  if (act === 'peek') {
    const p = await db.prepare('SELECT base, cct, data FROM app_car WHERE uid = ? AND done < cct').bind(uid).first(), on = await db.prepare('SELECT COUNT(*) AS n FROM app_tok WHERE uid = ?').bind(uid).first();
    let car = null; try { car = p && p.data ? JSON.parse(p.data) : null; } catch (e) { car = null; }
    return { ok: true, linked: on.n, p: car ? { base: p.base, cct: p.cct, car } : null };
  }
  if (act === 'done') { await db.prepare('UPDATE app_car SET done = ?1, data = CASE WHEN cct <= ?1 THEN NULL ELSE data END WHERE uid = ?2 AND done < ?1').bind(Math.floor(Number(body.cct) || 0), uid).run(); return { ok: true }; }
  if (act === 'off') { await db.prepare('DELETE FROM app_tok WHERE uid = ?').bind(uid).run(); return { ok: true }; }
  return { ok: false, error: 'act' };
}
async function appStat(db, body, uid) {
  const dev = String(body.dev || ''), now = Date.now(), seq = Math.floor(Number(body.seq) || 0), os = ['ios', 'android', 'pc'].includes(body.os) ? body.os : ''; if (!/^[a-z0-9]{16,32}$/.test(dev) || seq < 1 || !body.days || typeof body.days !== 'object') return { ok: false, error: 'bad' };
  const was = await db.prepare('SELECT seq FROM app_dev WHERE dev = ?').bind(dev).first(); if (was && was.seq >= seq) return { ok: true, dup: true }; // ответ потерялся, а пачка уже посчитана
  const from = dayKey(now - 60 * 864e5), to = dayKey(now + 864e5), D = Object.entries(body.days).filter(([d]) => /^\d{4}-\d\d-\d\d$/.test(d) && d >= from && d <= to).slice(0, 62), q = [], num = (v, m) => Math.max(0, Math.min(m, Math.floor(Number(v) || 0)));
  q.push(db.prepare('INSERT INTO app_dev (dev, uid, first, last, seq, os) VALUES (?1, ?2, ?3, ?3, ?4, ?5) ON CONFLICT(dev) DO UPDATE SET uid = COALESCE(?2, uid), last = ?3, seq = ?4').bind(dev, uid, now, seq, os));
  D.forEach(([d, x]) => {
    q.push(db.prepare('INSERT INTO app_day (day, dev, n) VALUES (?1, ?2, ?3) ON CONFLICT(day, dev) DO UPDATE SET n = MIN(n + ?3, 999)').bind(d, dev, num(x && x.n, 200)));
    Object.entries((x && x.g) || {}).filter(([g]) => /^[a-z0-9:-]{2,40}$/.test(g)).slice(0, 60).forEach(([g, v]) => { if (Array.isArray(v)) q.push(db.prepare('INSERT INTO app_ev (day, game, opens, ends) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(day, game) DO UPDATE SET opens = opens + ?3, ends = ends + ?4').bind(d, g, num(v[0], 300), num(v[1], 300))); });
  });
  for (let i = 0; i < q.length; i += 80) await db.batch(q.slice(i, i + 80));
  return { ok: true };
}
// само приложение: Telegram там нет, поэтому код и ключ
async function appOut(env, body, ip) {
  const db = env.DB, now = Date.now(), act = String(body.act || ''); await appSchema(db);
  if (act === 'login') {
    const code = String(body.code || '').replace(/\D/g, ''), k = (await appHash('ip' + ip)).slice(0, 20);
    if (!(await appTry(db, 'i:' + k, 12, 10 * 60000)) || !(await appTry(db, 'all', 150, 60000))) return { ok: false, error: 'many' }; // подбор кода
    const h = code.length === 8 ? await appHash(code) : '', x = h ? await db.prepare('SELECT uid, nick, ts FROM app_code WHERE h = ?').bind(h).first() : null;
    if (!x || now - x.ts > APP_CODE) return { ok: false, error: 'code' };
    const pass = await appPass(env, x.uid); if (pass === null) return { ok: false, error: 'beta' };
    if (!(await db.prepare('DELETE FROM app_code WHERE h = ?').bind(h).run()).meta?.changes) return { ok: false, error: 'code' };
    const tok = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await db.prepare('INSERT INTO app_tok (h, uid, nick, ts, seen) VALUES (?1, ?2, ?3, ?4, ?4)').bind(await appHash(tok), x.uid, x.nick, now).run();
    await db.prepare('DELETE FROM app_tok WHERE uid = ?1 AND h NOT IN (SELECT h FROM app_tok WHERE uid = ?1 ORDER BY seen DESC LIMIT 5)').bind(x.uid).run();
    return { ok: true, tok, nick: x.nick, pass };
  }
  const h = /^[0-9a-f]{64}$/.test(body.tok || '') ? await appHash(body.tok) : '', me = h ? await db.prepare('SELECT uid, nick, seen FROM app_tok WHERE h = ?').bind(h).first() : null;
  if (act === 'stat') { // без входа тоже можно: считаем только само приложение, без имени
    if (!me && !(await appTry(db, 's:' + (await appHash('ip' + ip)).slice(0, 20), 60, 3600e3))) return { ok: false, error: 'many' };
    return appStat(db, body, me ? me.uid : null);
  }
  if (!me) return { ok: false, error: 'unauthorized' };
  if (now - me.seen > 3600e3) await db.prepare('UPDATE app_tok SET seen = ? WHERE h = ?').bind(now, h).run();
  if (act === 'pass') { const pass = await appPass(env, me.uid); return pass === null ? { ok: false, error: 'beta' } : { ok: true, pass }; }
  if (act === 'pull') { // карьера из Telegram и ответ, что стало с присланной
    const s = await db.prepare('SELECT data FROM saves WHERE id = ?').bind(me.uid).first(), p = await db.prepare('SELECT cct, done FROM app_car WHERE uid = ?').bind(me.uid).first();
    let d = null; try { d = s && JSON.parse(s.data); } catch (e) { d = null; } const car = appPick(d), cct = Number(car.cct) || 0;
    return { ok: true, nick: me.nick, cct, done: p ? p.done : 0, sent: p ? p.cct : 0, car: cct > 0 && cct === (Number(body.has) || 0) ? null : car };
  }
  if (act === 'push') {
    const car = appPick(body.car), cct = Math.floor(Number(car.cct) || 0), base = Math.max(0, Math.floor(Number(body.base) || 0)), data = JSON.stringify(car);
    if (!cct || data.length > 600000 || (car.cc && typeof car.cc !== 'object') || (car.ccs && !Array.isArray(car.ccs))) return { ok: false, error: 'bad' };
    if (cct > now + 864e5) return { ok: false, error: 'clock' };
    await db.prepare('INSERT INTO app_car (uid, base, cct, data, done, ts) VALUES (?1, ?2, ?3, ?4, 0, ?5) ON CONFLICT(uid) DO UPDATE SET base = ?2, cct = ?3, data = ?4, ts = ?5').bind(me.uid, base, cct, data, now).run();
    return { ok: true };
  }
  if (act === 'out') { await db.prepare('DELETE FROM app_tok WHERE h = ?').bind(h).run(); return { ok: true }; }
  return { ok: false, error: 'act' };
}
async function appLive(db) {
  await appSchema(db); const now = Date.now(), one = async (q, ...a) => Number(((await db.prepare(q).bind(...a).first()) || {}).n) || 0, d = (n) => dayKey(now - n * 864e5);
  const [all, tg, today, yest, week, games] = await Promise.all([one('SELECT COUNT(*) AS n FROM app_dev'), one('SELECT COUNT(DISTINCT uid) AS n FROM app_tok'), one('SELECT COUNT(*) AS n FROM app_day WHERE day = ?', d(0)), one('SELECT COUNT(*) AS n FROM app_day WHERE day = ?', d(1)), one('SELECT COUNT(DISTINCT dev) AS n FROM app_day WHERE day >= ?', d(6)),
    db.prepare('SELECT game, SUM(opens) AS n, SUM(ends) AS e, (SELECT title FROM names WHERE names.game = app_ev.game) AS title FROM app_ev WHERE day >= ? GROUP BY game ORDER BY n DESC LIMIT 12').bind(d(6)).all()]);
  return { all, tg, today, yest, week, games: (games.results || []).map((g) => ({ title: MODES[g.game] || g.title || g.game, n: g.n, e: g.e })) };
}

async function hello(env, user, body) {
  const db = env.DB, now = Date.now(), today = dayKey(now);
  await schema(db);
  const nick = clean(body.nick, 16) || clean(user.username || user.first_name, 16) || 'Игрок';
  // писать в личку можно, если игрок разрешил это при входе или нажал «Да» на вопросе в приложении
  const writable = user.allows_write_to_pm || body.writeOk === true ? 1 : 0;
  const ref = /^ref_(\d{3,15})$/.exec(user.start_param || '');
  // новичок ли: приглашение засчитывается, только если человек открыл игры впервые (читаем только при ссылке друга)
  const isNew = ref ? !(await db.prepare('SELECT 1 FROM seen WHERE id = ?').bind(user.id).first()) : false;
  const platform = clean(body.platform, 20);
  await db.batch([
    db.prepare(`INSERT INTO seen (id, nick, first, last, days, opens, writable, platform, lastday) VALUES (?1, ?2, ?3, ?3, 1, 1, ?4, ?5, ?6)
      ON CONFLICT(id) DO UPDATE SET nick = ?2, last = ?3, opens = opens + 1, writable = MAX(writable, ?4), platform = ?5,
      days = days + (CASE WHEN lastday = ?6 THEN 0 ELSE 1 END), lastday = ?6`).bind(user.id, nick, now, writable, platform, today),
    db.prepare('INSERT OR IGNORE INTO visits (day, id) VALUES (?, ?)').bind(today, user.id),
  ]);
  // пришёл по ссылке друга — записываем дружбу в обе стороны; новичку — подарок, другу — приглашённый в списке
  let refGift = false;
  if (ref && isNew && Number(ref[1]) !== user.id && (await db.prepare('SELECT 1 FROM seen WHERE id = ?').bind(Number(ref[1])).first())) {
    refGift = ((await db.prepare('INSERT OR IGNORE INTO refs (invitee, inviter, ts) VALUES (?, ?, ?)').bind(user.id, Number(ref[1]), now).run()).meta?.changes || 0) === 1;
  }
  if (ref && Number(ref[1]) !== user.id) await db.batch([
    db.prepare('INSERT OR IGNORE INTO friends (a, b, ts) VALUES (?, ?, ?)').bind(user.id, Number(ref[1]), now),
    db.prepare('INSERT OR IGNORE INTO friends (a, b, ts) VALUES (?, ?, ?)').bind(Number(ref[1]), user.id, now),
  ]);
  const pass = (await db.prepare("SELECT season FROM purchases WHERE id = ? AND item = 'pass'").bind(user.id).all()).results.map((r) => r.season);
  // Пропуск из старой игры (5.11): кто купил премиум до запуска новой версии, получает премиум сезона запуска.
  // Момент запуска — первый /hello нового сервера (settings 'launch:ts', пишется один раз). Сезоны — как в js/rewards.js.
  const launch = await launchTs(db, now);
  if (await db.prepare("SELECT 1 AS ok FROM purchases WHERE id = ? AND item = 'pass' AND ts < ?").bind(user.id, launch).first()) { const sn = passSeason(launch); if (!pass.includes(sn)) pass.push(sn); }
  // покупки в магазине: клиент сам выдаёт те, что ещё не выдал (номер покупки n)
  const shop = (await db.prepare("SELECT item, season AS n FROM purchases WHERE id = ?1 AND item != 'pass' AND (item LIKE 'skin:%' OR ts >= ?2) ORDER BY ts DESC LIMIT 60").bind(user.id, LIVE ? launch : 0).all()).results; // паки и монеты прошлого сезона уже открыты
  if (typeof body.remind === 'boolean') await db.prepare('INSERT INTO prefs (id, remind) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET remind = ?2').bind(user.id, body.remind ? 1 : 0).run();
  // приз за кубок драфта прошлой недели
  const prev = weekKey(now - 7 * 864e5), cupWin = Number(await getSetting(db, 'cupwin:' + prev)) === user.id ? prev : null;
  const sv = await db.prepare('SELECT ts, tro FROM saves WHERE id = ?').bind(user.id).first();
  const ut = await db.prepare('SELECT trophies FROM ustats WHERE id = ?').bind(user.id).first();
  return { admin: await isAdminId(env, user.id), refGift, pass, shop, cupWin, save: sv ? { ts: sv.ts, tro: Math.min(15000, sv.tro) } : null, tro: ut ? Math.min(15000, ut.trophies) : 0 };
}

// ---------- пригласи друга ----------
// Друг засчитывается, когда наберёт REF_TRO трофеев (по таблице трофеев сервера). Награды задаёт сервер, выдаёт один раз:
// за каждого друга (refs.claimed) и за ступени 3 и 10 друзей (ref_miles). Клиент только показывает и открывает награду.
const REF_TRO = 100, REF_MAX = 30;
const REF_REWARD = { coins: ECON.ref.coins / ECON.earn.k, lime: ECON.ref.lime, pack: 4 }, // монеты — в прежней шкале, игра умножает на earn.k
  REF_MILES = { 3: { pack: 2 }, 10: { pack: 3 } };
async function referrals(env, user, body) {
  const db = env.DB, uid = user.id, now = Date.now();
  await schema(db);
  if (body.act === 'claim') {
    const friend = Number(body.id) || 0;
    const r = await db.prepare(`UPDATE refs SET claimed = ? WHERE invitee = ? AND inviter = ? AND claimed = 0
      AND invitee IN (SELECT id FROM ustats WHERE trophies >= ?)`).bind(now, friend, uid, REF_TRO).run();
    return (r.meta?.changes || 0) === 1 ? { ok: true, reward: REF_REWARD } : { ok: false, error: 'not ready' };
  }
  if (body.act === 'mile') {
    const n = Number(body.n);
    if (!REF_MILES[n]) return { ok: false, error: 'bad mile' };
    const got = (await db.prepare('SELECT COUNT(*) AS n FROM refs WHERE inviter = ? AND claimed > 0').bind(uid).first()).n;
    if (got < n) return { ok: false, error: 'not ready' };
    const r = await db.prepare('INSERT OR IGNORE INTO ref_miles (id, mile, ts) VALUES (?, ?, ?)').bind(uid, n, now).run();
    return (r.meta?.changes || 0) === 1 ? { ok: true, reward: REF_MILES[n] } : { ok: false, error: 'claimed' };
  }
  const rows = (await db.prepare(`SELECT r.invitee AS id, r.claimed, s.nick, COALESCE(u.trophies, 0) AS tro FROM refs r
    LEFT JOIN seen s ON s.id = r.invitee LEFT JOIN ustats u ON u.id = r.invitee WHERE r.inviter = ? ORDER BY r.ts DESC LIMIT ?`).bind(uid, REF_MAX).all()).results || [];
  const miles = ((await db.prepare('SELECT mile FROM ref_miles WHERE id = ?').bind(uid).all()).results || []).map((r) => r.mile);
  return { ok: true, need: REF_TRO, reward: REF_REWARD, miles: Object.entries(REF_MILES).map(([n, rw]) => ({ n: Number(n), reward: rw, claimed: miles.includes(Number(n)) })),
    friends: rows.map((r) => ({ id: r.id, nick: r.nick || 'Игрок', tro: Math.min(15000, r.tro), ready: r.tro >= REF_TRO, claimed: !!r.claimed })) };
}

// ---------- резервное сохранение ----------
// Облако Telegram на разных устройствах бывает недоступно или успевает записать только часть,
// поэтому копия лежит ещё и здесь. Хуже по трофеям не перезаписываем — прогресс не откатывается.
async function saveData(env, user, body) {
  const db = env.DB;
  await schema(db);
  const str = typeof body.data === 'string' ? body.data : '';
  if (!str || str.length > 900000) return { ok: false, error: 'size' };
  let d; try { d = JSON.parse(str); } catch (e) { return { ok: false, error: 'bad data' }; }
  const tro = Math.max(0, Math.min(15000, Math.floor(Number(d && d.rw && d.rw.trophies) || 0))), ts = Math.floor(Number(d && d.ts) || Date.now());
  if (d.rw) d.rw.trophies = tro;
  const safeData = JSON.stringify(d);
  const old = await db.prepare("SELECT ts, tro, instr(data, '\"szn\":1') > 0 AS szn FROM saves WHERE id = ?").bind(user.id).first();
  if (old && (tro < old.tro || (tro === old.tro && ts < old.ts))) return { ok: true, kept: true, ts: old.ts, tro: old.tro };
  // первое сохранение нового сезона: прежнее целиком откладываем в saves_old (один раз), чтобы прогресс прошлого сезона можно было вернуть
  if (old && !old.szn && d.szn === 1) { await db.prepare('CREATE TABLE IF NOT EXISTS saves_old (id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, tro INTEGER NOT NULL, data TEXT NOT NULL)').run(); await db.prepare('INSERT OR IGNORE INTO saves_old (id, ts, tro, data) SELECT id, ts, tro, data FROM saves WHERE id = ?').bind(user.id).run(); }
  await db.prepare('INSERT INTO saves (id, ts, tro, data) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET ts = ?2, tro = ?3, data = ?4').bind(user.id, ts, tro, safeData).run();
  await reverifyOnSave(env, user.id, d);
  return { ok: true, ts, tro };
}
async function loadData(env, user) {
  await schema(env.DB);
  const r = await env.DB.prepare('SELECT ts, tro, data FROM saves WHERE id = ?').bind(user.id).first();
  if (!r) return { ok: true, data: null };
  let data = r.data, tro = Math.min(15000, Math.max(0, Number(r.tro) || 0));
  try { const d = JSON.parse(data); if (d.rw) d.rw.trophies = Math.min(15000, Math.max(0, Number(d.rw.trophies) || 0)); data = JSON.stringify(d); } catch (e) { /* проверка будет на клиенте */ }
  return { ok: true, ts: r.ts, tro, data };
}

const knownNames = new Set(), evuMem = new Set();
async function events(env, user, body) {
  const db = env.DB, now = Date.now(), today = dayKey(now);
  await schema(db);
  const list = (Array.isArray(body.events) ? body.events : []).slice(0, 40)
    .filter((e) => e && /^[a-z0-9:-]{2,40}$/.test(e.game) && ['open', 'end', 'win'].includes(e.kind));
  // Ignore retries of the same analytics batch (prevents duplicate club wins on failed responses).
  // Old app versions without batchId continue to work during migration.
  const batchId = typeof body.batchId === 'string' && /^[a-zA-Z0-9:_-]{10,96}$/.test(body.batchId) ? body.batchId : null;
  if (batchId) {
    const claimed = await db.prepare('INSERT OR IGNORE INTO event_batches (uid, id, ts) VALUES (?, ?, ?)').bind(user.id, batchId, now).run();
    if (claimed.meta?.changes !== 1) return { saved: 0, duplicate: true };
  }
  try {
  // склеиваем пачку: по одной записи на игру+тип, игрок за день в игре отмечается один раз (повтор не пишется)
  const agg = {}, seenG = new Set();
  list.forEach((e) => { const k = e.game + '|' + e.kind; const a = agg[k] || (agg[k] = { game: e.game, kind: e.kind, n: 0, ms: 0 }); a.n++; a.ms += Math.max(0, Math.min(3600e3, Math.floor(Number(e.ms) || 0))); seenG.add(e.game); });
  const newSeen = [...seenG].filter((g) => !evuMem.has(today + g + user.id));
  newSeen.forEach((g) => evuMem.add(today + g + user.id));
  if (evuMem.size > 50000) evuMem.clear();
  const w = list.filter((e) => e.kind === 'win').length;
  if (w) await fillWins(db, weekKey(now));
  if (list.length) await db.batch([
    ...Object.values(agg).map((a) => db.prepare('INSERT INTO evd (day, game, kind, n, ms) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(day, game, kind) DO UPDATE SET n = n + ?4, ms = ms + ?5').bind(today, a.game, a.kind, a.n, a.ms)),
    ...newSeen.map((g) => db.prepare('INSERT OR IGNORE INTO evu (day, game, id) VALUES (?, ?, ?)').bind(today, g, user.id)),
    // русские названия игр для статистики — пишем только новые (запомненные в памяти воркера не трогаем)
    ...list.filter((e) => e.title && !knownNames.has(e.game)).map((e) => { knownNames.add(e.game); return db.prepare('INSERT INTO names (game, title) VALUES (?1, ?2) ON CONFLICT(game) DO UPDATE SET title = ?2').bind(e.game, clean(e.title, 40)); }),
    ...(w ? [db.prepare('INSERT INTO cwins (id, week, n) VALUES (?1, ?2, ?3) ON CONFLICT(week, id) DO UPDATE SET n = n + ?3').bind(user.id, weekKey(now), w)] : []),
  ]);
  return { saved: list.length };
  } catch (e) {
    if (batchId) await db.prepare('DELETE FROM event_batches WHERE uid = ? AND id = ?').bind(user.id, batchId).run().catch(() => {});
    throw e;
  }
}

async function report(env, user, body) {
  const db = env.DB;
  await schema(db);
  const text = clean(body.text, 1500), info = clean(body.info, 1500), nick = clean(body.nick, 16) || clean(user.username || user.first_name, 16);
  if (!text) return { ok: false };
  await db.prepare('INSERT INTO reports (ts, id, nick, text, info) VALUES (?, ?, ?, ?, ?)').bind(Date.now(), user.id, nick, text, info).run();
  const who = user.username ? `@${user.username}` : `id ${user.id}`;
  await tellAdmins(env, `🐞 Ошибка от ${nick} (${who})\n\n${text}\n\n— ${info}`);
  return { ok: true };
}

// Статистика для админа: игроки, активность по дням, игры за 7 дней, ошибки
let statsMem = null; // статистика админки: не чаще раза в 5 минут на всех (кеш в памяти и в settings для других копий воркера)
async function stats(env) {
  const now = Date.now();
  if (statsMem && now - statsMem.ts < 5 * 6e4) return statsMem.v;
  await schema(env.DB);
  try { const c = JSON.parse((await getSetting(env.DB, 'stats:cache2')) || 'null'); if (c && now - c.ts < 5 * 6e4) { statsMem = c; return c.v; } } catch (e) { /* пересчитаем */ }
  const v = await statsRaw(env); statsMem = { ts: now, v };
  await setSetting(env.DB, 'stats:cache2', JSON.stringify(statsMem));
  return v;
}
// кто играет прямо сейчас: экран «Сейчас» обновляется сам, поэтому читаем только тех, кто в сети, и не чаще раза в 15 секунд
let liveMem = null;
const MODES = { hub: 'В меню', div: 'Дивизионы, онлайн', 'div:match': 'Дивизионы', duel: 'Футбольная дуэль, онлайн', trumps: 'Козыри, онлайн', xdraft: 'Драфт, онлайн', 'career:coach': 'Карьера тренера' };
async function liveStats(env) {
  const db = env.DB, now = Date.now();
  if (liveMem && now - liveMem.at < 15000) return liveMem;
  await schema(db);
  const all = async (q, ...a) => (await db.prepare(q).bind(...a).all()).results || [], num = async (q, ...a) => Number(((await db.prepare(q).bind(...a).first()) || {}).n) || 0;
  const today = dayKey(now), yest = dayKey(now - 864e5), d7 = dayKey(now - 6 * 864e5), title = (g, t) => MODES[g] || t || g;
  const [modes, who, seek, matches, visits, vis0, peaks, mg] = await Promise.all([
    all('SELECT p.game, COUNT(*) AS n, (SELECT title FROM names WHERE game = p.game) AS title FROM presence p WHERE p.ts >= ? GROUP BY p.game ORDER BY n DESC', now - 300000),
    all('SELECT s.nick, p.game, p.ts, (SELECT title FROM names WHERE game = p.game) AS title FROM presence p LEFT JOIN seen s ON s.id = p.id WHERE p.ts >= ? ORDER BY p.ts DESC LIMIT 60', now - 300000),
    all('SELECT game, COUNT(*) AS n FROM mmg WHERE paired IS NULL AND ts > ? GROUP BY game', now - 30000),
    num('SELECT COUNT(*) AS n FROM rooms WHERE created > ?1 AND guest IS NOT NULL AND closed IS NULL AND MAX(seen0, COALESCE(seen1, 0)) > ?2', now - ROOM_TTL, now - 60000),
    num('SELECT COUNT(*) AS n FROM visits WHERE day = ?', today), num('SELECT COUNT(*) AS n FROM visits WHERE day = ?', yest),
    all('SELECT k, v FROM settings WHERE k >= ?1 AND k < ?2', 'pk:' + yest, 'pk:' + today + 'U'),
    all('SELECT k, v FROM settings WHERE k >= ?1 AND k < ?2', 'mg:' + d7, 'mg:' + today + ';'),
  ]);
  const app = await appLive(db).catch(() => null);
  const hour = (d) => [...Array(24).keys()].map((h) => Number((peaks.find((r) => r.k === `pk:${d}T${String(h).padStart(2, '0')}`) || {}).v) || 0);
  const played = {}; mg.forEach((r) => { const [, d, g] = r.k.split(':'), x = played[g] = played[g] || { game: g, title: title(g), today: 0, week: 0 }; x.week += Number(r.v) || 0; if (d === today) x.today += Number(r.v) || 0; });
  liveMem = { at: now, app, total: modes.reduce((a, m) => a + m.n, 0), modes: modes.map((m) => ({ game: m.game, n: m.n, title: title(m.game, m.title) })), who: who.map((w) => ({ nick: w.nick || 'Игрок', title: title(w.game, w.title), ts: w.ts })),
    seek: seek.map((s) => ({ title: title(s.game), n: s.n })), matches, visits, visitsWas: vis0, hours: hour(today), hoursWas: hour(yest), hourNow: Number(msk(now).toISOString().slice(11, 13)), played: Object.values(played).sort((a, b) => b.week - a.week) };
  return liveMem;
}
async function statsRaw(env) {
  const db = env.DB, now = Date.now();
  await schema(db);
  const days = [...Array(7).keys()].map((i) => dayKey(now - i * 864e5)).reverse();
  const one = async (q, ...a) => (await db.prepare(q).bind(...a).first()) || {};
  const all = async (q, ...a) => (await db.prepare(q).bind(...a).all()).results;
  const total = (await one('SELECT COUNT(*) AS n FROM seen')).n || 0;
  const newToday = (await one('SELECT COUNT(*) AS n FROM seen WHERE first >= ?', Date.parse(days[6]) - 3 * 3600e3)).n || 0;
  const new7 = (await one('SELECT COUNT(*) AS n FROM seen WHERE first >= ?', now - 7 * 864e5)).n || 0;
  const returned = (await one('SELECT COUNT(*) AS n FROM seen WHERE days >= 2')).n || 0;
  const oldEnough = (await one('SELECT COUNT(*) AS n FROM seen WHERE first < ?', now - 864e5)).n || 0;
  const reach = (await recipients(db)).length; // кому бот может написать (без повторов)
  const dauRows = await all(`SELECT day, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY day`, days[0]);
  const dau = days.map((d) => ({ day: d, n: (dauRows.find((r) => r.day === d) || {}).n || 0 }));
  const wau = (await one('SELECT COUNT(DISTINCT id) AS n FROM visits WHERE day >= ?', days[0])).n || 0;
  const games = await all(`SELECT game, (SELECT title FROM names n WHERE n.game = e.game) AS title,
      SUM(CASE WHEN kind = 'open' THEN n END) AS opens, SUM(CASE WHEN kind = 'end' THEN n END) AS ends, SUM(CASE WHEN kind = 'win' THEN n END) AS wins,
      CAST(SUM(CASE WHEN kind = 'end' THEN ms END) / MAX(1, SUM(CASE WHEN kind = 'end' THEN n END)) AS INTEGER) AS avgms
    FROM evd e WHERE day >= ?1 GROUP BY game ORDER BY opens DESC LIMIT 40`, days[0]);
  // игроки по играм — одним проходом по визитам за 7 дней (подзапрос на каждую игру перечитывал их ~40 раз: ~345 тыс. строк)
  const pl = new Map((await all('SELECT game, COUNT(DISTINCT id) AS n FROM evu WHERE day >= ? GROUP BY game', days[0])).map((r) => [r.game, r.n]));
  games.forEach((g) => { g.players = pl.get(g.game) || 0; });
  const topXp = await all('SELECT nick, emoji, xp FROM users ORDER BY xp DESC LIMIT 5');
  const reports = await all('SELECT ts, nick, text, info FROM reports ORDER BY ts DESC LIMIT 15');
  const platforms = await all('SELECT platform, COUNT(*) AS n FROM seen GROUP BY platform ORDER BY n DESC LIMIT 6');
  // расширенное: трофеи, деньги, клубы, онлайн, напоминания, удержание на 7-й день
  const topTro = await all('SELECT u.nick, u.emoji, s.trophies FROM ustats s JOIN users u ON u.id = s.id ORDER BY s.trophies DESC LIMIT 10');
  const DVS = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2750]; // очки начала дивизиона 10 … 1, как в js/division.js
  const divs = await all(`SELECT CASE ${DVS.slice(1).reverse().map((p, i) => `WHEN pts >= ${p} THEN ${9 - i}`).join(' ')} ELSE 0 END AS i, COUNT(*) AS n FROM dstats GROUP BY i ORDER BY i DESC`);
  const divSum = await one('SELECT COUNT(*) AS n, COALESCE(SUM(w), 0) AS w, COALESCE(SUM(dr), 0) AS dr, COALESCE(SUM(l), 0) AS l FROM dstats');
  const topDiv = await all('SELECT u.nick, u.emoji, s.pts, s.w, s.dr, s.l FROM dstats s JOIN users u ON u.id = s.id ORDER BY s.pts DESC LIMIT 10');
  const wl = await one('SELECT COUNT(*) AS n, COALESCE(SUM(wn), 0) AS m, COALESCE(MAX(ww), 0) AS best FROM dstats WHERE wk = ? AND wn > 0', wlKey(now));
  const troBuckets = await all(`SELECT CASE WHEN trophies < 60 THEN '0–59' WHEN trophies < 230 THEN '60–229' WHEN trophies < 500 THEN '230–499' WHEN trophies < 1000 THEN '500–999' ELSE '1000+' END AS b, COUNT(*) AS n FROM ustats GROUP BY b`);
  const money = await all("SELECT item, COUNT(*) AS n, SUM(stars) AS stars FROM purchases GROUP BY item ORDER BY stars DESC");
  const money7 = (await one('SELECT COUNT(*) AS n, COALESCE(SUM(stars), 0) AS stars FROM purchases WHERE ts >= ?', now - 7 * 864e5));
  const clubs = (await one('SELECT COUNT(*) AS n FROM clubs')).n || 0, inClubs = (await one('SELECT COUNT(*) AS n FROM cmembers')).n || 0;
  const topClubs = await all('SELECT c.name, c.emoji, COUNT(m.id) AS n FROM clubs c JOIN cmembers m ON m.club = c.id GROUP BY c.id ORDER BY n DESC LIMIT 5');
  let online = 0; for (const d of days) online += Number(await getSetting(db, 'mm:' + d)) || 0;
  const reminded = Number(await getSetting(db, 'remind:' + days[6])) || 0;
  const remindOff = (await one('SELECT COUNT(*) AS n FROM prefs WHERE remind = 0')).n || 0;
  const old7 = (await one('SELECT COUNT(*) AS n FROM seen WHERE first < ?', now - 7 * 864e5)).n || 0;
  const back7 = (await one('SELECT COUNT(*) AS n FROM seen WHERE first < ?1 AND last >= first + ?2', now - 7 * 864e5, 7 * 864e5)).n || 0;
  const avgDays = (await one('SELECT ROUND(AVG(days), 1) AS a FROM seen')).a || 0;
  const avgOpens = (await one('SELECT ROUND(AVG(opens), 1) AS a FROM seen')).a || 0;
  const days14 = [...Array(14).keys()].map((i) => dayKey(now - i * 864e5)).reverse();
  const dau14Rows = await all('SELECT day, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY day', days14[0]);
  // новые игроки по дням (по московскому дню первого входа) — чтобы отличать от всех, кто заходил
  const new14 = await all("SELECT date((first + 10800000) / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM seen WHERE first >= ? GROUP BY day", Date.parse(days14[0]) - 3 * 3600e3);
  const dau14 = days14.map((d) => ({ day: d, n: (dau14Rows.find((r) => r.day === d) || {}).n || 0, fresh: (new14.find((r) => r.day === d) || {}).n || 0 }));
  // 29.12: месяц по дням, прошлая неделя для сравнения, возвращаемость, кто сейчас в игре, бот, друзья, покупатели
  const days30 = [...Array(30).keys()].map((i) => dayKey(now - i * 864e5)).reverse(), byDay = (L, d) => (L.find((r) => r.day === d) || {}).n || 0;
  const v30 = await all('SELECT day, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY day', days30[0]), f30 = await all("SELECT date((first + 10800000) / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM seen WHERE first >= ? GROUP BY day", Date.parse(days30[0]) - 3 * 3600e3);
  const dau30 = days30.map((d) => ({ day: d, n: byDay(v30, d), fresh: byDay(f30, d) }));
  const mau = (await one('SELECT COUNT(DISTINCT id) AS n FROM visits WHERE day >= ?', days30[0])).n || 0, wau0 = (await one('SELECT COUNT(DISTINCT id) AS n FROM visits WHERE day >= ? AND day < ?', dayKey(now - 13 * 864e5), days[0])).n || 0;
  // пришли за последние 14 дней (без сегодня и вчера) и зашли ровно на следующий день
  const c1 = await one("SELECT COUNT(*) AS n, COALESCE(SUM(EXISTS (SELECT 1 FROM visits v WHERE v.id = s.id AND v.day = date((s.first + 97200000) / 1000, 'unixepoch'))), 0) AS b FROM seen s WHERE s.first >= ? AND s.first < ?", Date.parse(days14[0]) - 3 * 3600e3, Date.parse(days[5]) - 3 * 3600e3);
  const c30 = await one('SELECT COUNT(*) AS n, COALESCE(SUM(last >= first + ?1), 0) AS b FROM seen WHERE first < ?2', 30 * 864e5, now - 30 * 864e5), pct = (x) => (x.n ? Math.round(x.b / x.n * 100) : 0);
  const live = (await one('SELECT COUNT(*) AS n FROM presence WHERE ts >= ?', now - 300000)).n || 0, bot = await one('SELECT COUNT(*) AS "all", COALESCE(SUM(blocked), 0) AS off FROM bot');
  const refs = await one('SELECT COUNT(*) AS "all", COALESCE(SUM(ts >= ?), 0) AS w FROM refs', now - 7 * 864e5);
  const money30 = await one('SELECT COUNT(*) AS n, COALESCE(SUM(stars), 0) AS stars FROM purchases WHERE ts >= ?', now - 30 * 864e5), payers = (await one('SELECT COUNT(DISTINCT id) AS n FROM purchases WHERE stars > 0')).n || 0;
  money.forEach((m) => { m.title = m.item === 'pass' ? 'Премиум-пропуск' : (SHOP[m.item] || {}).title || m.item; });
  return { at: now, dau30, mau, wau0, ret1: pct(c1), ret30: pct(c30), live, bot, refs, money30, payers, total, newToday, new7, returnRate: oldEnough ? Math.round((returned / oldEnough) * 100) : 0, reach, dau, wau, games, topXp, reports, platforms,
    divs, divSum, topDiv, wl, topTro, troBuckets, money, money7, clubs, inClubs, topClubs, online, reminded, remindOff, ret7: old7 ? Math.round((back7 / old7) * 100) : 0, avgDays, avgOpens, dau14 };
}

function statsText(st) {
  const sec = (ms) => (ms ? `${Math.round(ms / 1000)} с` : '—');
  return [
    '📊 Статистика игр',
    `Игроков всего: ${st.total} · новых сегодня: ${st.newToday} · за 7 дней: ${st.new7}`,
    `Сегодня: ${st.dau[6].n} · вчера: ${st.dau[5].n} · сейчас в игре: ${st.live}`, `За неделю: ${st.wau} · за 30 дней: ${st.mau}`,
    `Возвращаются на следующий день: ${st.ret1}% · через неделю: ${st.ret7}%`, `Звёзды за 7 дней: ${st.money7.stars} · за 30 дней: ${st.money30.stars}`,
    `Бот может написать: ${st.reach}`,
    '', 'По дням: ' + st.dau.map((d) => `${d.day.slice(8)}.${d.day.slice(5, 7)} — ${d.n}`).join(', '),
    '', 'Игры за 7 дней (открыли / доиграли / игроков / средняя партия):',
    ...st.games.slice(0, 15).map((g) => `• ${g.title || g.game}: ${g.opens} / ${g.ends} (${g.opens ? Math.round((g.ends / g.opens) * 100) : 0}%) / ${g.players} / ${sec(g.avgms)}`),
    '', `Ошибок прислали: ${st.reports.length ? st.reports.length + ' (последние в игре: меню → «Статистика»)' : 'нет'}`,
  ].join('\n');
}

// ---------- рассылка ----------
// Копия расписания из js/release.js: дата понедельника → новая игра недели
const RELEASES = [
  ['2026-10-12', 'Угадай карьеру'], ['2026-10-19', 'Угадай счёт'],
  ['2026-10-26', 'Топ-10'], ['2026-11-02', 'Связи'], ['2026-11-09', 'Кто легендарнее?'], ['2026-11-16', 'Куда перешёл?'],
  ['2026-11-23', 'Машина времени'], ['2026-11-30', 'Тепло-холодно'], ['2026-12-07', 'Кто выше в FC 27?'], ['2026-12-14', 'Состав дня'],
  ['2026-12-21', 'Пас в ворота'], ['2026-12-28', 'Сортировка мячей'], ['2027-01-04', 'Требл дня'], ['2027-01-11', 'Угадай клуб'],
  ['2027-01-18', 'Кто я?'], ['2027-01-25', 'Драфт'], ['2027-02-01', 'Дороже или дешевле'], ['2027-02-08', 'Номер в истории'],
  ['2027-02-15', 'Розыгрыш'], ['2027-02-22', 'Связка'], ['2027-03-01', 'Кто дороже?'], ['2027-03-08', 'Ложная девятка'],
  ['2027-03-15', 'Дартс 170'], ['2027-03-22', 'VS 100'], ['2027-03-29', 'Бинго'], ['2027-04-05', 'Box2Box на время'],
  ['2027-04-12', 'Рейтинг'], ['2027-04-19', '2048: Карьера'], ['2027-04-26', 'Филворд'], ['2027-05-03', 'Найди пару'],
  ['2027-05-10', 'Перекрась поле'], ['2027-05-17', 'Пятнашки'], ['2027-05-24', 'Поп-ит'], ['2027-05-31', 'Повтор гола'],
];

async function recipients(db) {
  const a = (await db.prepare('SELECT chat AS id FROM bot WHERE blocked = 0').all()).results.map((r) => r.id);
  const b = (await db.prepare('SELECT id FROM seen WHERE writable = 1').all()).results.map((r) => r.id);
  return [...new Set([...a, ...b])];
}
// разослать всем, кто разрешил боту писать; кто заблокировал бота — помечаем
async function broadcast(env, text, button = 'Играть') {
  const db = env.DB;
  await schema(db);
  // Emergency fail-safe: bulk messages are disabled until an admin explicitly enables them.
  if ((await getSetting(db, 'broadcast:enabled')) !== '1') return 0;
  let sent = 0, processed = 0;
  for (const id of await recipients(db)) {
    // /stop also interrupts a running mailing within 10 recipients.
    if (processed++ % 10 === 0 && (await getSetting(db, 'broadcast:enabled')) !== '1') break;
    const r = await tg(env, 'sendMessage', { chat_id: id, text, reply_markup: { inline_keyboard: [[{ text: button, web_app: { url: `${ORIGIN}/Games/` } }]] } }).catch(() => null);
    if (r && r.ok) sent++;
    else if (r && r.error_code === 403) await db.batch([
      db.prepare('INSERT INTO bot (chat, started, blocked) VALUES (?1, ?2, 1) ON CONFLICT(chat) DO UPDATE SET blocked = 1').bind(id, Date.now()),
      db.prepare('UPDATE seen SET writable = 0 WHERE id = ?').bind(id),
    ]);
    await new Promise((ok) => setTimeout(ok, 40)); // не больше ~25 сообщений в секунду
  }
  return sent;
}

// Понедельник, 10:00 по Европе: новая игра недели + тройка лидеров прошлой недели
async function weekly(env) {
  const db = env.DB, now = Date.now(), wk = weekKey(now);
  await schema(db);
  const local = new Date(now + tzOffset(now));
  if (local.getUTCDay() !== 1 || local.getUTCHours() !== WEEK_HOUR) return 'не время';
  if ((await getSetting(db, 'weekly')) === wk) return 'уже отправлено';
  await setSetting(db, 'weekly', wk);
  const prev = weekKey(now - 7 * 864e5);
  const top3 = (await db.prepare(`SELECT u.nick, w.xp - w.start AS score FROM weekly w JOIN users u ON u.id = w.id WHERE w.week = ? AND w.xp > w.start ORDER BY score DESC LIMIT 3`).bind(prev).all()).results;
  // кубок драфта недели: победитель получает приз при следующем входе
  const cup = await db.prepare('SELECT c.id, u.nick, c.wins FROM cup c JOIN users u ON u.id = c.id WHERE c.week = ? ORDER BY c.wins DESC, c.ts ASC LIMIT 1').bind(prev).first();
  if (cup) await setSetting(db, 'cupwin:' + prev, cup.id);
  const text = [
    '⚽ Новая неделя в играх «Стариков Джексонов»! Новые игры открываются на дороге трофеев — каждые 200 🏆',
    top3.length ? `\n🏆 Лучшие прошлой недели:\n${top3.map((r, i) => `${['🥇', '🥈', '🥉'][i]} ${r.nick} — ${r.score} оч.`).join('\n')}` : '',
    cup ? `\n🏆 Кубок драфта недели: ${cup.nick} (${cup.wins} ${cup.wins === 1 ? 'турнир' : 'турниров'}) — забирает легендарный пак!` : '',
    '\nРейтинг недели обнулился — самое время забрать первое место ⚽',
  ].filter(Boolean).join('\n');
  return `отправлено: ${await broadcast(env, text)}`;
}

// Лица игроков FC 27/26: CDN sofifa отдаёт картинки только с Referer sofifa.com, браузер так не умеет.
// Воркер забирает лицо сам и кладёт в кэш Cloudflare на 30 дней. /face/239085?s=240 (размеры 120 и 240).
async function face(request, ctx) {
  const u = new URL(request.url), m = u.pathname.match(/^\/face\/(\d{1,7})$/);
  if (!m) return new Response('bad id', { status: 400 });
  const size = u.searchParams.get('s') === '240' ? 240 : 120;
  const cache = caches.default, key = new Request(`https://faces.local/${m[1]}_${size}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const n = +m[1], path = `${String(Math.floor(n / 1000)).padStart(3, '0')}/${String(n % 1000).padStart(3, '0')}`;
  const headers = { Referer: 'https://sofifa.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', Accept: 'image/webp,image/png,image/*' };
  // сначала свежая версия, потом прошлогодняя; маленький размер есть у всех
  const tries = [`27_${size}`, `26_${size}`, '27_120', '26_120'];
  for (const v of [...new Set(tries)]) {
    for (let a = 0; a < 2; a++) {
      try {
        const r = await fetch(`https://cdn.sofifa.net/players/${path}/${v}.png`, { headers, cf: { cacheTtl: 2592000, cacheEverything: true } });
        if (r.ok) {
          const out = new Response(r.body, { headers: { 'Content-Type': r.headers.get('content-type') || 'image/png', 'Cache-Control': 'public, max-age=2592000', 'Access-Control-Allow-Origin': '*' } });
          ctx.waitUntil(cache.put(key, out.clone()));
          return out;
        }
        if (r.status === 404 && a === 0) await new Promise((ok) => setTimeout(ok, 200));
        else break;
      } catch (e) { /* пробуем дальше */ }
    }
  }
  return new Response('not found', { status: 404, headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' } });
}

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith('/face/')) return face(request, ctx);
    const res = await route(request, env);
    return cors(new Response(res.body, res), request, env);
  },
  // Cron-триггер раз в час («0 * * * *», ставит .github/workflows/worker.yml): рассылка по понедельникам в 10:00 по Европе,
  // напоминания — в 18:00 по Москве. Каждая функция сама проверяет время и не шлёт дважды.
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      await schema(env.DB);
      // Independence: failures are collected after all tasks have had a chance to run.
      const jobs = [
        weekly(env),
        reminders(env),
        env.DB.prepare('DELETE FROM presence WHERE ts < ?').bind(Date.now() - 86400000).run()
          .then(() => env.DB.prepare('DELETE FROM event_batches WHERE ts < ?').bind(Date.now() - 7 * 86400000).run()),
        // онлайн-комнаты: раз в час удаляем старые (по индексам, без перебора всей таблицы)
        env.DB.prepare("DELETE FROM settings WHERE k >= 'pk:' AND k < ?").bind('pk:' + dayKey(Date.now() - 30 * 864e5)).run(), // пики онлайна храним 30 дней
        env.DB.prepare('DELETE FROM mmg WHERE ts < ?').bind(Date.now() - 600000).run(), // очередь поиска: брошенные строки
        cleanRelay(env.DB),
        appSchema(env.DB).then(() => env.DB.batch([env.DB.prepare('DELETE FROM app_try WHERE ts < ?').bind(Date.now() - 864e5), env.DB.prepare('DELETE FROM app_day WHERE day < ?').bind(dayKey(Date.now() - 90 * 864e5))])),
      ];
      const results = await Promise.allSettled(jobs);
      const failed = [];
      for (let i = 0; i < results.length; i++) if (results[i].status === 'rejected') {
        const name = ['weekly', 'reminders', 'cleanup'][i];
        console.error(name + ' cron failed', results[i].reason);
        failed.push(name);
      }
      await env.DB.batch([
        env.DB.prepare("INSERT INTO settings (k, v) VALUES ('cron:last', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(String(Date.now())),
        env.DB.prepare("INSERT INTO settings (k, v) VALUES ('cron:errors', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(failed.join(', ')),
      ]);
      if (failed.length) throw new Error('Scheduled tasks failed: ' + failed.join(', '));
    })());
  },
};
export { weekly, stats };

// Условия и поддержка по оплатам: Telegram требует их у ботов, которые продают цифровые товары за звёзды
const TERMS = [
  'Условия «Джексоны» (мини-игры канала «Старики Джексоны»)',
  '',
  '1. Игры бесплатные. За звёзды Telegram можно купить премиум-пропуск сезона и поддержать канал донатом. Это цифровые товары внутри игры, они не обмениваются на деньги.',
  '2. Премиум-пропуск действует до конца текущего сезона (28 дней) и открывает дополнительные награды. После покупки он появляется сразу.',
  '3. Возврат звёзд возможен, если покупка не пришла или списалась дважды. Напиши /paysupport и опиши проблему.',
  '4. Мы храним ник, прогресс в играх и Telegram ID для таблицы лидеров. Данные никому не передаём, удалить их можно по запросу через /paysupport.',
  '5. Игры могут меняться: баланс, награды и состав игр обновляются.',
].join('\n');
async function infoCommand(env, m) {
  const chat = m.chat.id, text = m.text || '';
  const say = (t) => tg(env, 'sendMessage', { chat_id: chat, text: t });
  if (/^\/terms\b/.test(text)) return say(TERMS);
  const msg = text.replace(/^\/\w+(@\w+)?\s*/, '').trim();
  if (!msg) return say('Проблема с оплатой или покупкой? Напиши одним сообщением: /paysupport и что случилось. Например: /paysupport купил пропуск, а он не открылся.');
  const who = [m.from && m.from.first_name, m.from && m.from.username ? '@' + m.from.username : '', `id ${m.from ? m.from.id : chat}`].filter(Boolean).join(' · ');
  if (env.DB) await tellAdmins(env, `Поддержка по оплате\n${who}\n\n${msg.slice(0, 1500)}`);
  return say('Передали администратору. Ответим здесь или в личные сообщения.');
}

// Команды админа в боте: /admin <секрет> — стать админом; /stats — статистика; /broadcast <текст> — написать всем
async function adminCommand(env, m) {
  const db = env.DB, chat = m.chat.id, text = m.text || '';
  if (!db) return;
  await schema(db);
  const say = (t) => tg(env, 'sendMessage', { chat_id: chat, text: t });
  if (text.startsWith('/admin')) {
    const code = (text.split(/\s+/)[1] || '').replace(/[<>«»"']/g, '');
    // войти админом: отдельный код ADMIN_CODE (переменная воркера) или, как раньше, WEBHOOK_SECRET
    const okCode = code && ((env.ADMIN_CODE && code === String(env.ADMIN_CODE).trim()) || (env.WEBHOOK_SECRET && code === env.WEBHOOK_SECRET));
    if (okCode && m.chat.type === 'private') {
      const list = await adminIds(env); if (!list.includes(chat)) list.push(chat);
      await setSetting(db, 'admins', JSON.stringify(list));
      await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Играть' }, { command: 'terms', description: 'Условия' }, { command: 'paysupport', description: 'Помощь с оплатой' }] });
      return say('✅ Ты админ. Сюда будут приходить ошибки от игроков.\n/stats — статистика\n/broadcast текст — сообщение всем игрокам\nВ приложении: Профиль → Админка.');
    }
    return say('Неверный код.');
  }
  if (!(await isAdminId(env, chat))) return say('Команда только для админа.');
  if (text.startsWith('/stats')) return say(statsText(await stats(env)));
  if (/^\/status(?:\s|$)/.test(text)) {
    const last = Number(await getSetting(db, 'cron:last')) || 0;
    const errors = (await getSetting(db, 'cron:errors')) || '';
    const enabled = (await getSetting(db, 'broadcast:enabled')) === '1';
    return say(['🛠 Джексоны · состояние сервера',
      'Массовые сообщения: ' + (enabled ? 'включены' : 'выключены'),
      'Последний Cron: ' + (last ? new Date(last).toISOString() : 'нет данных'),
      'Ошибки Cron: ' + (errors || 'нет'),
      'Для остановки рассылок: /stop',
    ].join('\n'));
  }
  if (/^\/(stop|broadcast_off)(?:\s|$)/.test(text)) {
    await setSetting(db, 'broadcast:enabled', '0');
    return say('🛑 Все массовые рассылки выключены. Для включения: /broadcast_on');
  }
  if (/^\/broadcast_on(?:\s|$)/.test(text)) {
    await setSetting(db, 'broadcast:enabled', '1');
    return say('✅ Массовые рассылки включены. Используй /broadcast только один раз на кампанию.');
  }
  if (/^\/broadcast(?:\s|$)/.test(text)) {
    if ((await getSetting(db, 'broadcast:enabled')) !== '1') return say('🛑 Рассылки выключены. Для включения: /broadcast_on');
    const msg = text.replace(/^\/broadcast\s*/, '').trim();
    if (!msg) return say('Напиши так: /broadcast текст сообщения');
    const n = await broadcast(env, msg);
    return say(`Отправлено: ${n}`);
  }
}

// ---------- клубы: игроки объединяются, общая цель недели — победы всех участников ----------
const weekStartDay = (t) => weekKey(t); // понедельник недели (события хранятся по дням)
const CLUB_MAX = 30;
const clubGoal = (n) => Math.max(40, n * 25); // побед за неделю на весь клуб: 10 уровней клубного сундука
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// роли: 3 — президент (создатель), 2 — вице-президент, 1 — капитан, 0 — игрок
const REQ_NEED = { bronze: 8, silver: 4, gold: 1 }, REQ_EVERY = 7 * 3600e3;
// счётчик побед недели заполняется из таблицы событий один раз (для недель до появления счётчика)
async function fillWins(db, wk) {
  if (fillWins.done && fillWins.done[wk]) return;
  if (await getSetting(db, 'cwins:' + wk)) { (fillWins.done = fillWins.done || {})[wk] = 1; return; }
  await setSetting(db, 'cwins:' + wk, 1);
  const next = weekKey(new Date(wk + 'T12:00:00Z').getTime() + 8 * 864e5);
  await db.prepare(`INSERT INTO cwins (id, week, n) SELECT id, ?1, COUNT(*) FROM events WHERE day >= ?1 AND day < ?2 AND kind = 'win' GROUP BY id
    ON CONFLICT(week, id) DO UPDATE SET n = excluded.n`).bind(wk, next).run();
  (fillWins.done = fillWins.done || {})[wk] = 1;
}
// места клубов в клубной лиге недели — считаем не чаще раза в 10 минут (прошлую неделю — один раз)
async function clubPlaces(db, wk, final) {
  const key = 'league:' + wk, now = Date.now();
  try { const c = JSON.parse((await getSetting(db, key)) || 'null'); if (c && (c.final || now - c.ts < 10 * 6e4)) return c.list; } catch (e) { /* пересчитаем */ }
  await fillWins(db, wk);
  const list = (await db.prepare(`SELECT m.club AS id, SUM(w.n) AS w FROM cwins w JOIN cmembers m ON m.id = w.id WHERE w.week = ? GROUP BY m.club ORDER BY w DESC, m.club ASC LIMIT 500`).bind(wk).all()).results.map((r) => [r.id, r.w]);
  await setSetting(db, key, JSON.stringify({ ts: now, final: !!final, list }));
  return list;
}
async function clubInfo(db, uid, ackGifts = false, socialEnv = {}) {
  const m = await db.prepare('SELECT club FROM cmembers WHERE id = ?').bind(uid).first();
  if (!m) return { club: null };
  const c = await db.prepare('SELECT id, code, name, emoji, owner FROM clubs WHERE id = ?').bind(m.club).first();
  if (!c) { await db.prepare('DELETE FROM cmembers WHERE id = ?').bind(uid).run(); return { club: null }; }
  const now = Date.now(), wk = weekKey(now);
  await fillWins(db, wk);
  const members = (await db.prepare(`SELECT m.id, u.nick, u.emoji, COALESCE(s.trophies, 0) AS trophies, COALESCE(r.role, 0) AS role, COALESCE(d.n, 0) AS don, se.last AS seen, COALESCE(w.n, 0) AS wins
    FROM cmembers m LEFT JOIN users u ON u.id = m.id LEFT JOIN ustats s ON s.id = m.id LEFT JOIN crole r ON r.id = m.id
    LEFT JOIN cdon d ON d.id = m.id AND d.week = ?2 LEFT JOIN seen se ON se.id = m.id LEFT JOIN cwins w ON w.week = ?2 AND w.id = m.id
    WHERE m.club = ?1 ORDER BY trophies DESC`).bind(c.id, wk).all()).results;
  const wins = members.reduce((a, x) => a + x.wins, 0);
  const info = (await db.prepare('SELECT descr, mintro FROM cinfo WHERE club = ?').bind(c.id).first()) || {};
  const chat = (await db.prepare(`SELECT h.id, h.uid, h.ts, h.kind, h.text, h.meta, u.nick, u.emoji FROM cchat h LEFT JOIN users u ON u.id = h.uid WHERE h.club = ? ORDER BY h.id DESC LIMIT 40`).bind(c.id).all()).results.reverse();
  const reqs = (await db.prepare('SELECT id, uid, card, rar, need, got, ts FROM creq WHERE club = ? AND ts > ? AND got < need').bind(c.id, now - 24 * 3600e3).all()).results;
  const myReq = await db.prepare('SELECT ts FROM creq WHERE uid = ? ORDER BY ts DESC LIMIT 1').bind(uid).first();
  // подарки от соклубников: отдаём один раз
  const gifts = (await db.prepare('SELECT id, card, frm FROM cgift WHERE uid = ? AND done = 0 LIMIT 40').bind(uid).all()).results;
  if (!ackGifts && gifts.length) await db.prepare(`UPDATE cgift SET done = 1 WHERE id IN (${gifts.map(() => '?').join(',')})`).bind(...gifts.map(g => g.id)).run();
  // Mark delivered only after the client has persisted these IDs and cards.
  const battles = (await db.prepare('SELECT game, code, uid FROM croom WHERE club = ? AND ts > ?').bind(c.id, now - 45000).all()).results;
  // клубная лига: место на этой неделе и итог прошлой
  const cur = await clubPlaces(db, wk), prev = await clubPlaces(db, weekKey(now - 7 * 864e5), true);
  const place = cur.findIndex((x) => x[0] === c.id) + 1, pi = prev.findIndex((x) => x[0] === c.id);
  const role = (x) => (x.id === c.owner ? 3 : Math.min(2, x.role));
  const me = members.find((x) => x.id === uid);
  const profiles = await socialHandles(socialEnv, members.map(x => x.id).concat(chat.map(h => h.uid)));
  return { club: { code: c.code, name: c.name, emoji: c.emoji || '⚽', descr: info.descr || '', mintro: info.mintro || 0, week: wk, prevWeek: weekKey(now - 7 * 864e5), wins, goal: clubGoal(members.length), max: CLUB_MAX,
    myRole: me ? role(me) : 0, me: uid, trophies: members.reduce((a, x) => a + x.trophies, 0),
    league: { place, clubs: Math.max(cur.length, place), prevPlace: pi >= 0 && prev[pi][1] > 0 ? pi + 1 : 0 },
    nextReq: myReq ? Math.max(0, myReq.ts + REQ_EVERY - now) : 0,
    members: members.map((x) => ({ profile: profiles[x.id], uid: x.id, nick: x.nick || 'Игрок', emoji: x.emoji || '⚽', trophies: x.trophies, wins: x.wins, role: role(x), don: x.don, seen: x.seen || 0, me: x.id === uid })),
    chat: chat.map((h) => ({ id: h.id, uid: h.uid, ts: h.ts, kind: h.kind, text: h.text || '', meta: h.meta ? JSON.parse(h.meta) : null, profile: profiles[h.uid], nick: h.nick || 'Игрок', emoji: h.emoji || '⚽', me: h.uid === uid })),
    reqs: reqs.map((r) => ({ id: r.id, uid: r.uid, card: r.card, rar: r.rar, need: r.need, got: r.got, ts: r.ts, me: r.uid === uid })),
    battles, gifts: gifts.map((g) => ({ id: g.id, card: g.card, from: g.frm || 'Соклубник' })) } };
}
async function club(env, user, body) {
  const db = env.DB, uid = user.id, now = Date.now();
  const err = (e) => ({ ok: false, error: e });
  await schema(db);
  if (body.act === 'giftAck') {
    const ids = (Array.isArray(body.ids) ? body.ids : []).filter(Number.isSafeInteger).slice(0, 40);
    if (ids.length) await db.prepare(`UPDATE cgift SET done = 1 WHERE uid = ? AND id IN (${ids.map(() => '?').join(',')})`).bind(uid, ...ids).run();
    return { ok: true };
  }
  const say = (clubId, kind, text, meta) => db.prepare('INSERT INTO cchat (club, uid, ts, kind, text, meta) VALUES (?, ?, ?, ?, ?, ?)').bind(clubId, uid, now, kind, text ? String(text).slice(0, 300) : null, meta ? JSON.stringify(meta) : null).run();
  const nickOf = async (id) => ((await db.prepare('SELECT nick FROM users WHERE id = ?').bind(id).first()) || {}).nick || 'Игрок';
  const mine = async () => {
    const m = await db.prepare('SELECT m.club, c.owner, COALESCE(r.role, 0) AS role FROM cmembers m JOIN clubs c ON c.id = m.club LEFT JOIN crole r ON r.id = m.id WHERE m.id = ?').bind(uid).first();
    return m ? { club: m.club, role: m.owner === uid ? 3 : Math.min(2, m.role) } : null;
  };
  if (['battlePulse', 'battleClose', 'battleCheck'].includes(body.act)) {
    const m = await mine(); if (!m) return err('Ты не в клубе');
    const game = String(body.game || ''), code = String(body.code || '');
    if (body.act === 'battleClose') await db.prepare('DELETE FROM croom WHERE uid = ? AND game = ? AND code = ?').bind(uid, game, code).run();
    if (body.act === 'battlePulse') await db.prepare('UPDATE croom SET ts = ? WHERE uid = ? AND club = ? AND game = ? AND code = ?').bind(now, uid, m.club, game, code).run();
    if (body.act === 'battleCheck') {
      const room = await db.prepare('SELECT uid FROM croom WHERE club = ? AND game = ? AND code = ? AND ts > ?').bind(m.club, game, code, now - 45000).first();
      return room && room.uid !== uid ? { ok: true } : err('Вызов закрыт: хозяин уже вышел или начал матч. Попроси новый вызов.');
    }
    return { ok: true };
  }
  const leave = async (quiet) => {
    const m = await db.prepare('SELECT club FROM cmembers WHERE id = ?').bind(uid).first(); if (!m) return;
    await db.batch([db.prepare('DELETE FROM cmembers WHERE id = ?').bind(uid), db.prepare('DELETE FROM crole WHERE id = ?').bind(uid)]);
    if (!quiet) await say(m.club, 'sys', `${await nickOf(uid)} покинул клуб`);
    // президент ушёл — клуб получает вице-президент со стажем, иначе самый давний участник
    const c = await db.prepare('SELECT owner FROM clubs WHERE id = ?').bind(m.club).first();
    if (c && c.owner === uid) {
      const next = await db.prepare('SELECT m.id FROM cmembers m LEFT JOIN crole r ON r.id = m.id WHERE m.club = ? ORDER BY COALESCE(r.role, 0) DESC, m.joined ASC LIMIT 1').bind(m.club).first();
      if (!next) await db.batch([db.prepare('DELETE FROM clubs WHERE id = ?').bind(m.club), db.prepare('DELETE FROM cinfo WHERE club = ?').bind(m.club), db.prepare('DELETE FROM cchat WHERE club = ?').bind(m.club)]);
      else { await db.batch([db.prepare('UPDATE clubs SET owner = ? WHERE id = ?').bind(next.id, m.club), db.prepare('DELETE FROM crole WHERE id = ?').bind(next.id)]); await say(m.club, 'sys', `${await nickOf(next.id)} — новый президент клуба`); }
    }
  };
  if (body.act === 'create') {
    const name = clean(body.name, 20); if (name.length < 2) return err('Название — от 2 букв');
    await leave();
    let code = '';
    for (let k = 0; k < 6; k++) { code = Array.from({ length: 6 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join(''); if (!(await db.prepare('SELECT 1 FROM clubs WHERE code = ?').bind(code).first())) break; }
    const r = await db.prepare('INSERT INTO clubs (code, name, emoji, owner, created) VALUES (?, ?, ?, ?, ?)').bind(code, name, clean(body.emoji, 4) || '⚽', uid, now).run();
    const id = r.meta.last_row_id;
    await db.prepare('INSERT INTO cmembers (id, club, joined) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET club = ?2, joined = ?3').bind(uid, id, now).run();
    await say(id, 'sys', `Клуб «${name}» основан`);
  } else if (body.act === 'join') {
    const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const c = await db.prepare('SELECT id FROM clubs WHERE code = ?').bind(code).first();
    if (!c) return err('Клуб с таким кодом не найден');
    const n = (await db.prepare('SELECT COUNT(*) AS n FROM cmembers WHERE club = ?').bind(c.id).first()).n;
    const cur = await db.prepare('SELECT club FROM cmembers WHERE id = ?').bind(uid).first();
    if (!(cur && cur.club === c.id)) {
      if (n >= CLUB_MAX) return err(`В клубе уже ${CLUB_MAX} игроков`);
      const info = await db.prepare('SELECT mintro FROM cinfo WHERE club = ?').bind(c.id).first();
      const t = ((await db.prepare('SELECT trophies FROM ustats WHERE id = ?').bind(uid).first()) || {}).trophies || 0;
      if (info && info.mintro > t) return err(`Нужно ${info.mintro} 🏆 — у тебя ${t}`);
      await leave();
      await db.prepare('INSERT INTO cmembers (id, club, joined) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET club = ?2, joined = ?3').bind(uid, c.id, now).run();
      await say(c.id, 'sys', `${await nickOf(uid)} вступил в клуб`);
    }
  } else if (body.act === 'leave') await leave();
  else if (body.act === 'poll') {
    // лёгкое обновление чата: только новые сообщения и открытые запросы
    const m = await mine(); if (!m) return { ok: true, club: null };
    const chat = (await db.prepare(`SELECT h.id, h.uid, h.ts, h.kind, h.text, h.meta, u.nick, u.emoji FROM cchat h LEFT JOIN users u ON u.id = h.uid WHERE h.club = ? AND h.id > ? ORDER BY h.id LIMIT 40`).bind(m.club, Number(body.after) || 0).all()).results;
    const reqs = (await db.prepare('SELECT id, uid, card, rar, need, got, ts FROM creq WHERE club = ? AND ts > ? AND got < need').bind(m.club, now - 24 * 3600e3).all()).results;
    const battles = (await db.prepare('SELECT game, code, uid FROM croom WHERE club = ? AND ts > ?').bind(m.club, now - 45000).all()).results;
    const gifts = (await db.prepare('SELECT id, card, frm FROM cgift WHERE uid = ? AND done = 0 LIMIT 40').bind(uid).all()).results;
    const profiles = await socialHandles(env, chat.map(h => h.uid));
    return { ok: true, poll: true, battles, gifts: gifts.map(g => ({ id:g.id, card:g.card, from:g.frm })), chat: chat.map((h) => ({ id: h.id, uid: h.uid, ts: h.ts, kind: h.kind, text: h.text || '', meta: h.meta ? JSON.parse(h.meta) : null, profile: profiles[h.uid], nick: h.nick || 'Игрок', emoji: h.emoji || '⚽', me: h.uid === uid })),
      reqs: reqs.map((r) => ({ id: r.id, uid: r.uid, card: r.card, rar: r.rar, need: r.need, got: r.got, ts: r.ts, me: r.uid === uid })) };
  } else if (body.act !== 'get') {
    const m = await mine(); if (!m) return err('Ты не в клубе');
    if (body.act === 'say') {
      const text = String(body.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200); if (!text) return err('Пустое сообщение');
      const last = await db.prepare('SELECT ts FROM cchat WHERE uid = ? AND kind = ? ORDER BY id DESC LIMIT 1').bind(uid, 'msg').first();
      if (last && now - last.ts < 1500) return err('Не так быстро');
      await say(m.club, 'msg', text);
    } else if (body.act === 'battle') {
      // вызов на товарищеский матч: в чате появляется кнопка «Принять» с кодом комнаты
      const game = ['duel', 'xdraft', 'squad', 'trumps'].includes(body.game) ? body.game : 'duel';
      const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); if (code.length !== 5) return err('bad code');
      await db.prepare('INSERT INTO croom (uid, club, game, code, ts) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(uid) DO UPDATE SET club = ?2, game = ?3, code = ?4, ts = ?5').bind(uid, m.club, game, code, now).run();
      await say(m.club, 'battle', null, { game, code });
    } else if (body.act === 'req') {
      const rar = Object.keys(REQ_NEED).includes(body.rar) ? body.rar : null, card = String(body.card || '').slice(0, 80);
      if (!rar || !card) return err('Эту карточку запросить нельзя');
      const last = await db.prepare('SELECT ts FROM creq WHERE uid = ? ORDER BY ts DESC LIMIT 1').bind(uid).first();
      if (last && now - last.ts < REQ_EVERY) return err('Новый запрос — через ' + Math.ceil((last.ts + REQ_EVERY - now) / 3600e3) + ' ч');
      const made = await db.prepare('INSERT INTO creq (club, uid, card, rar, need, got, ts) VALUES (?, ?, ?, ?, ?, 0, ?)').bind(m.club, uid, card, rar, REQ_NEED[rar], now).run();
      await say(m.club, 'req', null, { card, rar, requestId: made.meta.last_row_id });
    } else if (body.act === 'don') {
      const r = await db.prepare('SELECT id, club, uid, card, rar, need, got, ts FROM creq WHERE id = ?').bind(Number(body.id) || 0).first();
      if (!r || r.club !== m.club) return err('Запрос не найден');
      if (r.uid === uid) return err('Себе дарить нельзя');
      if (r.got >= r.need) return err('Уже собрали');
      if (r.ts <= now - 24 * 3600e3) return err('Запрос истёк');
      const wk = weekKey(now);
      const sent = await db.batch([
        db.prepare('INSERT INTO cgift (uid, card, frm, ts) SELECT ?, ?, ?, ? FROM creq WHERE id = ? AND got < need AND ts > ?').bind(r.uid, r.card, await nickOf(uid), now, r.id, now - 24 * 3600e3),
        db.prepare('UPDATE creq SET got = got + 1 WHERE id = ? AND changes() > 0').bind(r.id),
        db.prepare('INSERT INTO cdon (id, week, n) SELECT ?1, ?2, 1 WHERE changes() > 0 ON CONFLICT(id, week) DO UPDATE SET n = n + 1').bind(uid, wk),
      ]);
      if (!sent[0].meta.changes) return err('Запрос уже закрыт');
      return { ok: true, donated: { card: r.card, rar: r.rar } };
    } else if (['promote', 'demote', 'kick'].includes(body.act)) {
      const t = await db.prepare('SELECT m.id, c.owner, COALESCE(r.role, 0) AS role FROM cmembers m JOIN clubs c ON c.id = m.club LEFT JOIN crole r ON r.id = m.id WHERE m.id = ? AND m.club = ?').bind(Number(body.uid) || 0, m.club).first();
      if (!t || t.id === uid) return err('Игрок не найден');
      const tr = t.owner === t.id ? 3 : Math.min(2, t.role), tn = await nickOf(t.id);
      const NAMES = ['игрок', 'капитан', 'вице-президент', 'президент'];
      if (m.role <= tr || m.role < 1) return err('Недостаточно прав');
      if (body.act === 'kick') {
        await db.batch([db.prepare('DELETE FROM cmembers WHERE id = ?').bind(t.id), db.prepare('DELETE FROM crole WHERE id = ?').bind(t.id)]);
        await say(m.club, 'sys', `${tn} исключён из клуба`);
      } else if (body.act === 'promote') {
        if (m.role < 2) return err('Повышать могут президент и вице-президенты');
        if (tr + 1 >= m.role && m.role < 3) return err('Недостаточно прав');
        if (tr === 2) { // президент передаёт клуб
          await db.batch([db.prepare('UPDATE clubs SET owner = ? WHERE id = ?').bind(t.id, m.club), db.prepare('DELETE FROM crole WHERE id = ?').bind(t.id),
            db.prepare('INSERT INTO crole (id, role) VALUES (?1, 2) ON CONFLICT(id) DO UPDATE SET role = 2').bind(uid)]);
          await say(m.club, 'sys', `${tn} — новый президент клуба`);
        } else {
          await db.prepare('INSERT INTO crole (id, role) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET role = ?2').bind(t.id, tr + 1).run();
          await say(m.club, 'sys', `${tn} повышен: теперь ${NAMES[tr + 1]}`);
        }
      } else {
        if (tr === 0) return err('Ниже некуда');
        if (m.role < 2) return err('Понижать могут президент и вице-президенты');
        await db.prepare('INSERT INTO crole (id, role) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET role = ?2').bind(t.id, tr - 1).run();
        await say(m.club, 'sys', `${tn} понижен: теперь ${NAMES[tr - 1]}`);
      }
    } else if (body.act === 'settings') {
      if (m.role < 2) return err('Настройки меняют президент и вице-президенты');
      const descr = clean(body.descr, 120), mintro = Math.max(0, Math.min(5000, Math.floor(Number(body.mintro) || 0)));
      await db.prepare('INSERT INTO cinfo (club, descr, mintro) VALUES (?1, ?2, ?3) ON CONFLICT(club) DO UPDATE SET descr = ?2, mintro = ?3').bind(m.club, descr, mintro).run();
      if (body.emoji) await db.prepare('UPDATE clubs SET emoji = ? WHERE id = ?').bind(clean(body.emoji, 4) || '⚽', m.club).run();
      await say(m.club, 'sys', 'Настройки клуба обновлены');
    } else return err('unknown');
  }
  return { ok: true, ...(await clubInfo(db, uid, body.giftProtocol === 1, env)) };
}

// ---------- активность онлайн и число игроков по режимам ----------
let presenceMem = null, peakMem = { k: '', n: 0 };
const resetPresenceCache = () => { presenceMem = null; }; // для тестов
async function onlinePresence(env, user, body) {
  const db = env.DB, now = Date.now();
  await schema(db);
  // пересчёт «в сети» читает всех онлайн: делаем его раз в минуту, а вход/выход/смену режима учитываем в кэше на ±1
  const adjust = (old, game) => {
    if (!presenceMem) return;
    const v = presenceMem.v, live = old && now - old.ts < 300000;
    if (live) { if (old.game in v.modes) v.modes[old.game] = Math.max(0, v.modes[old.game] - 1); if (!game) v.total = Math.max(0, v.total - 1); } else if (game) v.total++;
    if (game && game in v.modes) v.modes[game]++;
  };
  if (body.act === 'leave') {
    const old = await db.prepare('SELECT game, ts FROM presence WHERE id = ?').bind(user.id).first();
    if (old) { adjust(old, null); await db.prepare('DELETE FROM presence WHERE id = ?').bind(user.id).run(); }
  }
  else if (body.act === 'heartbeat') {
    const game = /^[a-z0-9:-]{2,40}$/.test(body.game || '') ? body.game : 'hub';
    const old = await db.prepare('SELECT game, ts FROM presence WHERE id = ?').bind(user.id).first();
    // Enforce the write budget on the server too: old clients still send every 20s.
    if (!old || now - old.ts >= 110000 || (old.game !== game && now - old.ts >= 20000)) {
      if (!old || now - old.ts >= 300000 || old.game !== game) adjust(old, game);
      await db.prepare("INSERT INTO presence (id, game, ts) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET game = ?2, ts = ?3 WHERE presence.ts <= ?3 - 110000 OR (presence.game != ?2 AND presence.ts <= ?3 - 20000)").bind(user.id, game, now).run();
    }
  }
  // счётчик «в сети» общий для всех: пересчитываем не чаще раза в минуту на копию воркера (иначе каждый пинг читает всех онлайн)
  if (presenceMem && now - presenceMem.ts < 60000) return presenceMem.v;
  const rows = (await db.prepare('SELECT game, COUNT(*) AS n FROM presence WHERE ts >= ? GROUP BY game').bind(now - 300000).all()).results || [];
  const modes = { duel: 0, xdraft: 0, trumps: 0 };
  let total = 0;
  rows.forEach((r) => { const n = Number(r.n) || 0; total += n; if (Object.prototype.hasOwnProperty.call(modes, r.game)) modes[r.game] = n; });
  presenceMem = { ts: now, v: { ok: true, total, modes, ttl: 300 } };
  // самый людный момент каждого часа — для «Статистики»; пишем, только когда рекорд часа вырос
  const k = 'pk:' + msk(now).toISOString().slice(0, 13);
  if (total && (peakMem.k !== k || total > peakMem.n)) { peakMem = { k, n: total }; await db.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2 WHERE CAST(v AS INTEGER) < CAST(?2 AS INTEGER)').bind(k, String(total)).run(); }
  return presenceMem.v;
}

// ---------- один турнир на состав драфта: попытка и награда хранятся по Telegram ID ----------
async function draftTour(env, user, body) {
  const db = env.DB, uid = user.id, now = Date.now();
  await schema(db);
  const act = String(body.act || '');
  if (act === 'start') {
    const players = Array.isArray(body.players) ? body.players.map((n) => clean(n, 60)).filter(Boolean) : [];
    if (players.length !== 11 || new Set(players).size !== 11) return { ok: false, error: 'Нужен полный состав из 11 игроков' };
    const roster = [...players].sort().join('\n');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(roster)));
    const fingerprint = [...digest].map((x) => x.toString(16).padStart(2, '0')).join('');
    const state = typeof body.state === 'string' && body.state.length <= 12000 ? body.state : '{}';
    await db.prepare("INSERT OR IGNORE INTO draft_tours (uid, roster, state, status, created, updated) VALUES (?1, ?2, ?3, 'active', ?4, ?4)").bind(uid, fingerprint, state, now).run();
    const row = await db.prepare('SELECT attempt, state, status, claimed FROM draft_tours WHERE uid = ? AND roster = ?').bind(uid, fingerprint).first();
    let saved = {}; try { saved = JSON.parse(row.state); } catch (e) { /* пустое сохранение */ }
    return { ok: true, attempt: row.attempt, state: saved, locked: row.status === 'done', claimed: !!row.claimed, resumed: true };
  }
  const attempt = Math.max(0, Math.floor(Number(body.attempt) || 0));
  if (!attempt) return { ok: false, error: 'Попытка не найдена' };
  const row = await db.prepare('SELECT attempt, state, status, claimed FROM draft_tours WHERE attempt = ? AND uid = ?').bind(attempt, uid).first();
  if (!row) return { ok: false, error: 'Попытка не найдена' };
  if (act === 'claim') {
    if (row.status !== 'done') return { ok: false, error: 'Сначала заверши турнир' };
    const result = await db.prepare('UPDATE draft_tours SET claimed = 1, updated = ? WHERE attempt = ? AND uid = ? AND status = \'done\' AND claimed = 0').bind(now, attempt, uid).run();
    return result.meta.changes ? { ok: true, granted: true } : { ok: true, granted: false, already: true };
  }
  if (act === 'sync') {
    const state = typeof body.state === 'string' && body.state.length <= 12000 ? body.state : null;
    if (!state) return { ok: false, error: 'Сохранение турнира слишком большое' };
    let parsed = {}; try { parsed = JSON.parse(state); } catch (e) { return { ok: false, error: 'bad state' }; }
    // результаты матчей только дописываются: старые не меняются, максимум 4 матча, завершённый турнир не меняется.
    // По этим записям сервер считает задания испытаний, поэтому переписать прошлое нельзя.
    // (Несколько новых за раз допускаем: если прошлое сохранение не дошло, турнир не должен застрять.)
    let prev = {}; try { prev = JSON.parse(row.state); } catch (e) { /* пустое сохранение */ }
    const was = Array.isArray(prev.res) ? prev.res : [], now_ = Array.isArray(parsed.res) ? parsed.res : [];
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (now_.length > 4 || now_.length < was.length || was.some((r, i) => !same(r, now_[i])) || (row.status === 'done' && now_.length !== was.length)) {
      return { ok: false, error: 'Сохранение турнира не совпадает с сервером', state: prev, done: row.status === 'done', claimed: !!row.claimed };
    }
    const done = parsed && parsed.over ? 'done' : 'active';
    await db.prepare("UPDATE draft_tours SET state = ?1, status = CASE WHEN status = 'done' THEN 'done' ELSE ?2 END, updated = ?3 WHERE attempt = ?4 AND uid = ?5").bind(state, done, now, attempt, uid).run();
    const updated = await db.prepare('SELECT state, status, claimed FROM draft_tours WHERE attempt = ? AND uid = ?').bind(attempt, uid).first();
    let saved = {}; try { saved = JSON.parse(updated.state); } catch (e) { /* пустое сохранение */ }
    return { ok: true, state: saved, done: updated.status === 'done', claimed: !!updated.claimed };
  }
  return { ok: false, error: 'unknown action' };
}

// ---------- «Забытые легенды»: испытание за карточку (выдача только сервером, один раз) ----------
// Открыто всем; FL_ENABLED=0 выключает, «admins» — только админам; FL_TESTERS — отдельные Telegram ID. Прогресс считается по серверным записям:
// матчи и победы — из попыток турниров драфта (draft_tours, результаты только дописываются),
// «7 итальянцев» — по составу, присланному при завершении драфта, и серверному списку итальянцев пула драфта.
// Ограничение: сами матчи и подбор игроков драфта идут на устройстве — сервер их не переигрывает.
const FL = { card: 'FL:mario-balotelli', matches: 10, wins: 5, italians: 7, start: Date.parse('2026-10-13T00:00:00Z') };
// Все итальянцы базы (PLAYERS, nat «Италия») и кумиры-итальянцы: пул драфта на телефоне шире, чем без фото. Сверяется тестом tests/forgotten-legends.test.js.
const FL_ITALY = new Set(["Алберто Бриньоли", "Алберто Доссена", "Алберто Палеари", "Алекс Мерет", "Алессандро Бастони", "Алессандро Бианко", "Алессандро Буонджорно", "Алессандро Вольиакко", "Алессандро Деиола", "Алессандро ди Пардо", "Алессандро Маркандалли", "Алессандро Неста", "Паоло Мальдини", "Франко Барези", "Фабио Каннаваро", "Алессандро Цаноли", "Алессио Романьоли", "Алессио Цербин", "Андреа Адоранте", "Андреа Гион", "Андреа Камбьязо", "Андреа Карбони", "Андреа Кольпани", "Андреа Петаньа", "Андреа Пинамонти", "Андреа Пирло", "Андреа Францони", "Андреа Фулиньати", "Анс Николусси Кавильиа", "Антонино Галло", "Антонио Каракчоло", "Антонио Палумбо", "Антонио Раимондо", "Армандо Иццо", "Брайан Кристанте", "Вилфриэд Ньонто", "Винченцо Грифо", "Владимиро Фальконе", "Габриэле Бракальиа", "Габриэле Цаппа", "Гаэтано Ористанио", "Гульельмо Викарио", "Давиде Адорни", "Давиде Бартесаги", "Давиде Дзаппакоста", "Давиде Калабрия", "Давиде Фраттези", "Данило Катальди", "Даниэле Гиларди", "Даниэле Касираги", "Даниэле Ругани", "Даниэль Малдини", "Дестини Удоджи", "Джакомо Кало", "Джакомо Квальиата", "Джакомо Распадори", "Джанджакомо Маньани", "Джанлуиджи Буффон", "Джанлуиджи Доннарумма", "Джанлука Гаэтано", "Джанлука Капрари", "Джанлука Манчини", "Джанлука Скамакка", "Дженнаро Гаттузо", "Дженнаро Тутино", "Джованни Ди Лоренцо", "Джованни Леони", "Джованни Фаббиан", "Джорджо Кьеллини", "Джорджо Скальвини", "Джусеппе Касо", "Джусеппе Леоне", "Джусеппе Пеццелла", "Димитри Бисоли", "Диэго Коппола", "Доменико Берарди", "Иван Проведел", "Иларио Монтериси", "Йакопо Петрикчоне", "Йакопо Сегре", "Йакопо Фаццини", "Йури Чисотти", "Кевин Ласаньа", "Кер Ндоур", "Кристиано Бираги", "Леонардо Бонуччи", "Леонардо Спинаццола", "Лоренцо Аматукчи", "Лоренцо Бернаскони", "Лоренцо Инсинье", "Лоренцо Коломбо", "Лоренцо Лукка", "Лоренцо Монтипо", "Лоренцо Пеллегрини", "Лоренцо Пирола", "Луис Фелипе", "Лука Колеосо", "Лука Маццителли", "Лука Пеллегрини", "Лука Раванелли", "Лука Раниэри", "Лука Цанимаккиа", "Майкл Фолорунсо", "Мануэл Лаццари", "Мануэль Локателли", "Марко Беллик", "Марко Брешианини", "Марко Варниэр", "Марко Д’Алессандро", "Марко Карнезекки", "Марко Палестра", "Марко Ругджеро", "Марко Спортьелло", "Матео Ретеги", "Маттео Бианкетти", "Маттео Брунори", "Маттео Габбия", "Маттео Канчеллиэри", "Маттео Ловато", "Маттео Пессина", "Маттео Политано", "Маттео Прати", "Маттео Руджери", "Маттео Трамони", "Маттиа Бани", "Маттиа Вити", "Маттиа Дзаккальи", "Маттиа Перин", "Маттиа Феличи", "Маттиа Цанотти", "Микаэль Кайоде", "Микеле Ди Грегорио", "Микеле Коллоколо", "Мирко Пильиачелли", "Мойзе Кин", "Мохамед Али Цома", "Надир Цортеа", "Никколо Писилли", "Никколо Пиэроцци", "Никола Леали", "Николас Пиэрини", "Николо Барелла", "Николо Бертола", "Николо Дзаньоло", "Николо Камбьяги", "Николо Касале", "Николо Ровелла", "Николо Савона", "Николо Фаджоли", "Онест Аанор", "Пасквале Маццокки", "Патрик Кутроне", "Патрик Чурриа", "Пиэрлуиджи Голлини", "Пиэтро Иэммелло", "Пиэтро Комуццо", "Пиэтро Чеккарони", "Пьетро Терраччано", "Раул Белланова", "Ренато Марин", "Риккардо Калафьори", "Риккардо Орсолини", "Риккардо Соттил", "Риккардо Чиэрво", "Рияд Идрисси", "Роберто Пикколи", "Роландо Мандрагора", "Салваторе Молина", "Салваторе Элиа", "Салваторе Эспосито", "Самуэле Ангори", "Самуэле Биринделли", "Самуэле Иначо", "Самуэле Мулаттиэри", "Самуэле Риччи", "Сандро Тонали", "Себастиано Деспланкес", "Себастиано Луперто", "Себастьяно Эспозито", "Симоне Д’Уффици", "Симоне Канестрелли", "Симоне Коломби", "Симоне Пафунди", "Симоне Понтиссо", "Симоне Санторо", "Симоне Скуффет", "Симоне Цанон", "Стефано ди Марио", "Стефано Морео", "Стефано Сабелли", "Стефано Турати", "Томмасо Ауджелло", "Томмасо Балданци", "Томмасо Барбиэри", "Томмасо Биаши", "Томмасо Мартинелли", "Томмасо Побега", "Фабиано Париси", "Фабио Киародиа", "Фабио Миретти", "Фабрицио Бриньани", "Федерико Баскиротто", "Федерико Бернардески", "Федерико Бонаццоли", "Федерико Бонини", "Федерико Гатти", "Федерико ди Франческо", "Федерико Димарко", "Федерико Кьеза", "Федерико Равальиа", "Филиппо Делли Карри", "Филиппо Индзаги", "Филиппо Питтарелло", "Филиппо Раноккиа", "Филиппо Терракчано", "Франческо Барди", "Франческо ди Мариано", "Франческо Пио Эспозито", "Франческо Цампано", "Чесаре Касадеи", "Эдоардо Бове", "Эдоардо Голданига", "Элиа Каприле", "Эмануэл Виньато", "Эмануэле Валери", "Эмерсон Палмьери", "Энрико Делпрато", "Янник Бригт"]);
async function flStatus(db, uid, start) {
  const rows = (await db.prepare('SELECT state FROM draft_tours WHERE uid = ? AND created >= ?').bind(uid, start).all()).results || [];
  let matches = 0, wins = 0;
  rows.forEach((r) => {
    let st = {}; try { st = JSON.parse(r.state); } catch (e) { return; }
    const res = Array.isArray(st.res) ? st.res.slice(0, 4) : [];
    matches += res.length; wins += res.filter((x) => x && x.win === true).length;
  });
  const ita = await db.prepare("SELECT created FROM legend_marks WHERE uid = ? AND mark = 'fl:italians'").bind(uid).first();
  const got = await db.prepare('SELECT created FROM legend_claims WHERE uid = ? AND card = ?').bind(uid, FL.card).first();
  const tasks = { matches: Math.min(matches, FL.matches), wins: Math.min(wins, FL.wins), italians: ita ? 1 : 0 };
  const done = tasks.matches >= FL.matches && tasks.wins >= FL.wins && tasks.italians === 1;
  return { card: FL.card, need: { matches: FL.matches, wins: FL.wins, italians: FL.italians }, tasks, done, claimed: !!got };
}
// ---------- дивизионы (14.11): соперник — состав живого игрока своего или соседнего дивизиона ----------
// Каждый, кто играет матч дивизиона, оставляет свой состав (3 игрока: «имя|рейтинг|6 характеристик|позиция»).
// Соперник находится сразу: его командой в матче управляет компьютер (как в FC Mobile). Никого нет — игра даст бота.
const divClean = (sq) => (Array.isArray(sq) ? sq.slice(0, 11).map((x) => String(x || '').replace(/[<>\u0000-\u001f]/g, '').slice(0, 90)).filter((x) => /^[^|]{1,30}\|\d{2}(\|\d{1,2}){6}/.test(x)) : []);
// ---- лига канала (22.11): неделя по трофеям из дивизионов; итоги прошлой недели подводятся сами при первом запросе,
// 1–25 места получают награду (ECON.league) — игрок забирает её в игре (act: 'claim'), один раз
const prevWeek = (t) => weekKey(Date.parse(weekKey(t) + 'T12:00:00Z') - 3 * 864e5);
const lgScore = () => `MIN(tro - start, ${Math.floor(ECON.league.cap)})`;
async function leagueClose(db, wk) {
  if (await getSetting(db, 'league:done:' + wk)) return;
  const rows = (await db.prepare(`SELECT id, ${lgScore()} AS s FROM wtro WHERE week = ? AND tro > start ORDER BY s DESC, ts ASC LIMIT ${Math.floor(ECON.league.top)}`).bind(wk).all()).results;
  const ops = rows.map((r, i) => db.prepare('INSERT OR IGNORE INTO lprize (week, id, place, score) VALUES (?, ?, ?, ?)').bind(wk, r.id, i + 1, r.s));
  ops.push(db.prepare("INSERT INTO settings (k, v) VALUES (?1, '1') ON CONFLICT(k) DO NOTHING").bind('league:done:' + wk));
  await db.batch(ops);
}
async function league(env, user, body) {
  const db = env.DB, now = Date.now(), id = user.id, wk = weekKey(now), pw = prevWeek(now);
  await schema(db);
  await leagueClose(db, pw);
  if (body.act === 'claim') { // награда за место прошлой недели (или раньше), один раз
    const p = await db.prepare('SELECT week, place, score FROM lprize WHERE id = ? AND got = 0 ORDER BY week DESC LIMIT 1').bind(id).first();
    if (!p) return { ok: false, error: 'Награды нет' };
    const u = await db.prepare('UPDATE lprize SET got = 1 WHERE week = ? AND id = ? AND got = 0').bind(p.week, id).run();
    if (!u.meta || !u.meta.changes) return { ok: false, error: 'Уже получено' };
    return { ok: true, prize: p };
  }
  const c = await boardCache(db, 'league:' + wk, async () => {
    const all = (await db.prepare(`SELECT id, ${lgScore()} AS s, ts FROM wtro WHERE week = ? AND tro > start ORDER BY s DESC, ts ASC LIMIT 20000`).bind(wk).all()).results;
    const ids = all.slice(0, TOP).map((r) => r.id);
    const users = ids.length ? (await db.prepare(`SELECT id, nick, emoji FROM users WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results : [];
    const by = new Map(users.map((u) => [u.id, u]));
    return { rows: all.slice(0, TOP).map((r) => ({ id: r.id, nick: (by.get(r.id) || {}).nick || 'Игрок', emoji: (by.get(r.id) || {}).emoji || '⚽', score: r.s })), scores: all.map((r) => r.s), ids: all.map((r) => r.id) };
  }, LIVE ? 600000 : BOARD_TTL); // вся неделя читается раз в 10 минут на всех: у бесплатной базы дневной предел чтений
  const mine = await db.prepare(`SELECT ${lgScore()} AS s FROM wtro WHERE week = ? AND id = ? AND tro > start`).bind(wk, id).first();
  let me = null, above = null, below = null;
  if (mine && mine.s > 0) {
    let lo = 0, hi = c.scores.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (c.scores[mid] > mine.s) lo = mid + 1; else hi = mid; }
    me = { place: lo + 1, score: mine.s };
    // соседи — из того же готового списка, без перебора таблицы
    const at = (k, d) => { while (k >= 0 && k < c.scores.length && (c.ids || [])[k] === id) k += d; return c.ids && k >= 0 && k < c.scores.length ? { id: c.ids[k], score: c.scores[k] } : null; }, a = at(lo - 1, -1), z = at(lo, 1), L = [a, z].filter(Boolean);
    const who = L.length ? (await db.prepare(`SELECT id, nick, emoji FROM users WHERE id IN (${L.map(() => '?').join(',')})`).bind(...L.map((x) => x.id)).all()).results : [];
    const nb = (x) => { const u = x && who.find((y) => y.id === x.id); return u ? { nick: u.nick, emoji: u.emoji, score: x.score } : null; };
    above = nb(a); below = nb(z);
  }
  const prize = await db.prepare('SELECT week, place, score FROM lprize WHERE id = ? AND got = 0 ORDER BY week DESC LIMIT 1').bind(id).first();
  const last = (await db.prepare('SELECT l.place, l.score, u.nick, u.emoji FROM lprize l JOIN users u ON u.id = l.id WHERE l.week = ? ORDER BY l.place LIMIT 10').bind(pw).all()).results;
  return { ok: true, week: wk, weekEnd: weekEnd(now), total: c.scores.length, me, above, below, prize: prize || null, last: { week: pw, rows: last },
    rows: c.rows.map((r) => ({ nick: r.nick, emoji: r.emoji, score: r.score, me: r.id === id })) };
}

async function divOnline(env, user, body) {
  const db = env.DB, uid = user.id, now = Date.now();
  await schema(db);
  if (body.act !== 'find') return { ok: false, error: 'unknown action' };
  const di = Math.max(0, Math.min(9, Math.floor(Number(body.di) || 0))), sq = divClean(body.sq), ovr = Math.max(40, Math.min(99, Math.floor(Number(body.ovr) || 60)));
  const nick = clean(body.nick, 16) || 'Игрок', emo = clean(body.emo, 4) || '⚽';
  const keys = Array.isArray(body.keys) ? body.keys.slice(0, 11).map((k) => String(k || '').slice(0, 80)) : [];
  const form = /^\d(-\d){2,4}$/.test(String(body.form || '')) ? String(body.form) : ''; // схема есть — матч 11 на 11, соперник нужен такой же
  if (sq.length >= 3) await db.prepare('INSERT INTO div_sq (uid, nick, emo, di, sq, ovr, ts) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT(uid) DO UPDATE SET nick = ?2, emo = ?3, di = ?4, sq = ?5, ovr = ?6, ts = ?7')
    .bind(uid, nick, emo, di, JSON.stringify({ s: sq, k: keys, f: form }), ovr, now).run();
  // свежие составы (две недели) своего дивизиона, потом соседних; среди последних 30 — случайный, не тот же, что в прошлый раз
  const since = now - 14 * 864e5, avoid = Math.floor(Number(body.avoid) || 0);
  let rows = [];
  for (const d of [di, di - 1, di + 1]) {
    if (d < 0 || d > 9) continue;
    rows = rows.concat((await db.prepare('SELECT uid, nick, emo, di, sq, ovr FROM div_sq WHERE di = ? AND ts > ? AND uid != ? ORDER BY ts DESC LIMIT 30').bind(d, since, uid).all()).results || []);
    if (form) rows = rows.filter((r) => { try { const j = JSON.parse(r.sq); return !!j.f && j.s.length === 11; } catch (e) { return false; } });
    if (rows.filter((r) => r.uid !== avoid).length >= 3) break;
  }
  const pool = rows.filter((r) => r.uid !== avoid).length ? rows.filter((r) => r.uid !== avoid) : rows;
  if (!pool.length) return { ok: true, opp: null };
  const o = pool[Math.floor(Math.random() * pool.length)];
  let osq = [], okeys = [], oform = ''; try { const j = JSON.parse(o.sq); if (Array.isArray(j)) osq = j; else { osq = j.s || []; okeys = j.k || []; oform = j.f || ''; } } catch (e) { osq = []; }
  return { ok: true, opp: { uid: o.uid, nick: o.nick, emo: o.emo, di: o.di, ovr: o.ovr, sq: osq, keys: okeys, form: oform } };
}

async function legends(env, user, body) {
  if (body && body.act === 'ult') return ultimate(env, user, body);
  // Испытание открыто всем (запуск 13.10.2026). FL_ENABLED: не задана или «1» — всем; «0»/«off» — выключено (кроме FL_TESTERS);
  // «admins» — только админам игры. FL_TESTERS — список Telegram ID через запятую, им открыто всегда.
  const mode = String(env.FL_ENABLED ?? '').trim(), testers = String(env.FL_TESTERS || '').split(/[\s,]+/).filter(Boolean).map(Number);
  const on = mode === '' || mode === '1' || testers.includes(Number(user.id)) || (mode === 'admins' && (await isAdminId(env, user.id)));
  if (!on) return { ok: false, disabled: true, error: 'Испытание ещё не включено' };
  const db = env.DB, uid = user.id, now = Date.now();
  await schema(db);
  const start = Number(env.FL_START) || FL.start;
  const act = String(body.act || 'status');
  if (act === 'draft') {
    // завершённый драфт: считаем только стартовые 11, запасные не присылаются
    const players = Array.isArray(body.players) ? body.players.map((n) => clean(n, 60)).filter(Boolean) : [];
    if (players.length !== 11 || new Set(players).size !== 11) return { ok: false, error: 'Нужен полный стартовый состав' };
    const n = players.filter((x) => FL_ITALY.has(x)).length;
    if (n >= FL.italians) await db.prepare("INSERT OR IGNORE INTO legend_marks (uid, mark, created) VALUES (?, 'fl:italians', ?)").bind(uid, now).run();
    return { ok: true, italians: n, ...(await flStatus(db, uid, start)) };
  }
  if (act === 'claim') {
    const st = await flStatus(db, uid, start);
    if (st.claimed) return { ok: true, granted: false, already: true, ...st };
    if (!st.done) return { ok: false, error: 'Задания ещё не выполнены', ...st };
    const r = await db.prepare('INSERT OR IGNORE INTO legend_claims (uid, card, created) VALUES (?, ?, ?)').bind(uid, FL.card, now).run();
    return { ok: true, granted: !!r.meta.changes, already: !r.meta.changes, ...st, claimed: true };
  }
  return { ok: true, ...(await flStatus(db, uid, start)) };
}

// ---------- «Ультимейт» (5.11): Николас Джексон 99 за ИПК и задание ----------
// Составы сдаются и победы считаются на устройстве; сервер проверяет трофеи по своей таблице ustats и один раз отмечает выдачу
// в legend_claims (по этой отметке в новой версии игры игрок получит Джексона 86 «OLD»).
const UL = { card: 'UL:nicolas-jackson', tro: 8000, wins: 25 };
async function ultimate(env, user, body) {
  const db = env.DB, uid = user.id;
  await schema(db);
  const got = await db.prepare('SELECT 1 AS ok FROM legend_claims WHERE uid = ? AND card = ?').bind(uid, UL.card).first();
  if (!body.claim) return { ok: true, card: UL.card, claimed: !!got };
  if (got) return { ok: true, card: UL.card, claimed: true, already: true };
  if ((Number(body.wins) || 0) < UL.wins) return { ok: false, error: `Нужно ${UL.wins} побед` };
  const t = await db.prepare('SELECT trophies FROM ustats WHERE id = ?').bind(uid).first(), tro = t ? t.trophies : 0;
  if (tro < UL.tro) return { ok: false, error: `На сервере у тебя ${tro} трофеев из ${UL.tro}. Сыграй ещё игру — счёт обновится` };
  await db.prepare('INSERT OR IGNORE INTO legend_claims (uid, card, created) VALUES (?, ?, ?)').bind(uid, UL.card, Date.now()).run();
  return { ok: true, card: UL.card, claimed: true, granted: true };
}

// ---------- онлайн: подбор случайного соперника для дуэли ----------
// Первый ждёт (держит комнату PeerJS со своим кодом), второй получает его код и подключается сам.
async function matchmake(env, user, body) {
  const db = env.DB, uid = user.id, now = Date.now();
  await schema(db);
  const game = ['duel', 'xdraft', 'trumps', 'div', 'wl'].includes(body.game) ? body.game : 'duel';
  // устаревшие ожидающие этого режима — по индексу mmg_wait (читаются только они); остальное убирает почасовой cron
  await db.prepare('DELETE FROM mmg WHERE game = ? AND paired IS NULL AND ts < ?').bind(game, now - 30000).run();
  if (body.act === 'cancel') { await db.prepare('DELETE FROM mmg WHERE id = ?').bind(uid).run(); return { ok: true }; }
  // кто сейчас ищет соперника (для плашки «Игрок ищет соперника» у тех, кто в меню): только свежие, без себя
  if (body.act === 'peek') {
    const rows = (await db.prepare('SELECT game, COUNT(*) AS n FROM mmg WHERE paired IS NULL AND ts > ? AND id != ? GROUP BY game').bind(now - 25000, uid).all()).results || [];
    return { ok: true, waiting: Object.fromEntries(rows.map((r) => [r.game, r.n])) };
  }
  const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (code.length !== 5) return { ok: false, error: 'bad code' };
  // меня уже нашли — второй игрок подключается по моему коду, просто ждём
  const me = await db.prepare('SELECT paired, ts FROM mmg WHERE id = ?').bind(uid).first();
  // свежая отметка «соперник найден» — ждём его; старая (>30 с, соперник не пришёл) — ищем заново, строку перезапишет INSERT ниже
  if (me && me.paired && now - me.ts < 30000) return { ok: true, role: 'host', paired: true };
  // кто-то ещё ждёт в этом режиме: подключаемся к тому, кто ждёт дольше
  const other = await db.prepare('SELECT id, code, nick, emo FROM mmg WHERE game = ? AND paired IS NULL AND id != ? ORDER BY ts ASC LIMIT 1').bind(game, uid).first();
  if (other) {
    // Atomically claim the host: concurrent guests must not both join the same waiting player.
    const claimed = await db.prepare('UPDATE mmg SET paired = ? WHERE id = ? AND game = ? AND paired IS NULL AND ts > ?').bind(uid, other.id, game, now - 30000).run();
    if (claimed.meta?.changes === 1) {
      await db.prepare('DELETE FROM mmg WHERE id = ?').bind(uid).run();
      await db.prepare("INSERT INTO settings (k, v) VALUES (?1, '1') ON CONFLICT(k) DO UPDATE SET v = CAST(v AS INTEGER) + 1").bind('mm:' + dayKey(now)).run();
      await db.prepare("INSERT INTO settings (k, v) VALUES (?1, '1') ON CONFLICT(k) DO UPDATE SET v = CAST(v AS INTEGER) + 1").bind(`mg:${dayKey(now)}:${game}`).run();
      return { ok: true, role: 'join', code: other.code, nick: other.nick, emo: other.emo };
    }
  }
  await db.prepare('INSERT INTO mmg (id, game, code, nick, emo, ts, paired) VALUES (?1, ?6, ?2, ?3, ?4, ?5, NULL) ON CONFLICT(id) DO UPDATE SET game = ?6, code = ?2, nick = ?3, emo = ?4, ts = ?5, paired = NULL WHERE ts < ?5 - 20000 OR code != ?2 OR game != ?6')
    .bind(uid, code, clean(body.nick, 16), clean(body.emo, 4), now, game).run();
  const waiting = (await db.prepare('SELECT COUNT(*) AS n FROM (SELECT 1 FROM mmg WHERE game = ? AND paired IS NULL LIMIT 20)').bind(game).first()).n; // для подписи «ищут: N» хватит до 20
  return { ok: true, role: 'host', paired: false, waiting };
}

// ---------- онлайн: пересылка ходов через сервер (вместо прямого соединения телефонов) ----------
// Комната на двоих: хозяин создаёт (open), гость входит (join). Сообщения пачками (send), получение — «долгий» опрос (poll):
// запрос ждёт до ~8 с, пока не придут новые сообщения или не изменится состав комнаты. Соперник пропал — нет опросов 25 с.
const ROOM_TTL = 2 * 3600e3, ROOM_GONE = 25000; // опрос держит запрос до 8 с, проверяя новые сообщения раз в 0,9 с
const roomId = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
// Уборка онлайна раз в час без перебора таблиц. Сообщения — по «водяному знаку»: запоминаем MAX(id) каждый час;
// всё, что не новее знака двухчасовой давности, старше любой живой комнаты (комната живёт ROOM_TTL) — удаляем диапазоном
// по первичному ключу. Так уходят и «осиротевшие» сообщения без строки в rooms. Комнаты — по индексу rooms_created.
async function cleanRelay(db, now = Date.now()) {
  let marks = []; try { marks = JSON.parse((await getSetting(db, 'rmsg:marks')) || '[]'); } catch (e) { marks = []; }
  const top = await db.prepare('SELECT MAX(id) AS id FROM rmsg').first();
  const old = marks.filter((m) => m.t <= now - ROOM_TTL).pop();
  if (old) await db.prepare('DELETE FROM rmsg WHERE id <= ?').bind(old.id).run();
  marks = marks.filter((m) => m.t > now - ROOM_TTL).concat(top && top.id ? [{ t: now, id: top.id }] : []).slice(-6);
  await setSetting(db, 'rmsg:marks', JSON.stringify(marks));
  await db.prepare('DELETE FROM rooms WHERE created < ?').bind(now - ROOM_TTL).run();
}
async function relay(env, user, body) {
  const db = env.DB, uid = Number(user.id), now = Date.now();
  await schema(db);
  const room = roomId(body.room), act = String(body.act || '');
  if (room.length < 5) return { ok: false, error: 'bad room' };
  let r = await db.prepare('SELECT * FROM rooms WHERE room = ?').bind(room).first();
  if (act === 'open') {
    // код занят живой комнатой другого игрока — пусть клиент возьмёт другой
    if (r && !r.closed && r.host !== uid && now - Math.max(r.seen0, r.seen1 || 0) < ROOM_GONE) return { ok: false, error: 'taken' };
    await db.batch([
      db.prepare('DELETE FROM rmsg WHERE room = ?').bind(room),
      db.prepare('INSERT INTO rooms (room, host, guest, created, seen0, seen1, closed) VALUES (?1, ?2, NULL, ?3, ?3, NULL, NULL) ON CONFLICT(room) DO UPDATE SET host = ?2, guest = NULL, created = ?3, seen0 = ?3, seen1 = NULL, closed = NULL').bind(room, uid, now),
    ]);
    return { ok: true, side: 0 };
  }
  if (!r || r.closed || now - r.created > ROOM_TTL) return { ok: false, error: 'not found' };
  if (act === 'join') {
    if (r.host === uid) return { ok: false, error: 'own room' };
    if (now - r.seen0 > ROOM_GONE) return { ok: false, error: 'not found' };
    if (r.guest && r.guest !== uid && now - (r.seen1 || 0) < ROOM_GONE) return { ok: false, error: 'full' };
    const j = await db.prepare('UPDATE rooms SET guest = ?, seen1 = ? WHERE room = ? AND (guest IS NULL OR guest = ? OR seen1 < ?)').bind(uid, now, room, uid, now - ROOM_GONE).run();
    if (!j.meta || j.meta.changes !== 1) return { ok: false, error: 'full' };
    return { ok: true, side: 1 };
  }
  const side = r.host === uid ? 0 : r.guest === uid ? 1 : -1;
  if (side < 0) return { ok: false, error: 'not in room' };
  if (act === 'profile') { const profiles = await socialHandles(env, [side ? r.host : r.guest]); return { ok: true, profile: profiles[side ? r.host : r.guest] || null }; }
  const seenCol = side ? 'seen1' : 'seen0';
  if (act === 'leave') {
    await db.prepare('UPDATE rooms SET closed = ? WHERE room = ?').bind(now, room).run();
    return { ok: true };
  }
  if (act === 'send') {
    const msgs = Array.isArray(body.msgs) ? body.msgs.slice(0, 40) : [];
    const text = JSON.stringify(msgs);
    if (!msgs.length) return { ok: true };
    if (text.length > 60000) return { ok: false, error: 'too big' };
    await db.prepare('INSERT INTO rmsg (room, side, body, ts) VALUES (?, ?, ?, ?)').bind(room, side, text, now).run();
    return { ok: true };
  }
  if (act === 'poll') {
    const after = Math.max(0, Number(body.after) || 0), until = now + Math.min(8000, Math.max(0, Number(body.wait) || 0));
    await db.prepare(`UPDATE rooms SET ${seenCol} = ? WHERE room = ? AND (${seenCol} IS NULL OR ${seenCol} < ?)`).bind(now, room, now - 10000).run();
    const hadGuest = !!r.guest; let spin = 0;
    for (;;) {
      const rows = side === 0 && !r.guest ? [] : (await db.prepare('SELECT id, body FROM rmsg WHERE room = ? AND side = ? AND id > ? ORDER BY id LIMIT 30').bind(room, 1 - side, after).all()).results || [];
      const t = Date.now();
      const otherSeen = side ? r.seen0 : r.seen1;
      const gone = !!r.closed || (side === 1 || r.guest ? t - (otherSeen || 0) > ROOM_GONE : false);
      if (rows.length || gone || (side === 0 && !hadGuest && r.guest) || t >= until) {
        const msgs = []; let last = after;
        rows.forEach((x) => { last = x.id; try { msgs.push(...JSON.parse(x.body)); } catch (e) { /* битая запись */ } });
        return { ok: true, after: last, msgs, guest: !!r.guest, gone };
      }
      await new Promise((res) => setTimeout(res, 900));
      if (++spin % 3 === 0 || (side === 0 && !hadGuest)) { // состав комнаты меняется редко — перечитываем раз в ~3 с (хозяин без гостя — каждый раз)
        r = await db.prepare('SELECT * FROM rooms WHERE room = ?').bind(room).first();
        if (!r) return { ok: true, after, msgs: [], gone: true };
      }
    }
  }
  return { ok: false, error: 'bad act' };
}

// ---------- магазин за звёзды ----------
// Цены и что выдаётся — одинаковые здесь и в js/shopstars.js
async function recordPurchase(db, uid, item, n, payment) {
  const ts = Date.now();
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO payment_receipts (charge, id, item, purchase, stars, ts) VALUES (?, ?, ?, ?, ?, ?)').bind(payment.telegram_payment_charge_id, uid, item, n, payment.total_amount, ts),
    db.prepare('INSERT OR IGNORE INTO purchases (id, item, season, stars, ts) VALUES (?, ?, ?, ?, ?)').bind(uid, item, n, payment.total_amount, ts),
  ]);
}
function validPayment(payment, uid) {
  let p; try { p = JSON.parse(payment.invoice_payload); } catch (_) { return false; }
  if (!p || payment.currency !== 'XTR') return false;
  if (p.item === 'pass') return p.uid === uid && Number.isInteger(p.season) && p.season >= 1 && p.season <= 999 && payment.total_amount === PASS_STARS;
  if (Object.prototype.hasOwnProperty.call(SHOP, p.item)) return p.uid === uid && Number.isSafeInteger(p.n) && p.n > 0 && payment.total_amount === SHOP[p.item].stars;
  return !p.item && ALLOWED.includes(p.stars) && payment.total_amount === p.stars;
}
const SHOP = {
  legend: { stars: 39, title: 'Легендарный пак', desc: 'Пак с гарантированной легендарной редкостью' },
  epic3: { stars: 49, title: '3 эпических пака', desc: 'Три пака эпической редкости' },
  coins: { stars: 49, title: 'Набор монет', desc: 'Монеты на счёт сразу' },
  start: { stars: 29, title: 'Набор новичка', desc: 'Легендарный пак и 3000 монет, один раз', once: true },
  jack: { stars: 99, title: 'Пак «ДЖЕКСОН!!»', desc: 'Самый редкий пак игры' },
  'skin:brawl': { stars: 29, title: 'Скин «Сочный»', desc: 'Оформление навсегда' },
  'skin:ut': { stars: 29, title: 'Скин «Ultimate»', desc: 'Оформление навсегда' },
  'skin:fcm': { stars: 29, title: 'Скин «FC Mobile»', desc: 'Оформление навсегда' },
  'skin:ef': { stars: 29, title: 'Скин «eFootball»', desc: 'Оформление навсегда' },
  'skin:kit': { stars: 29, title: 'Скин «Футболка»', desc: 'Оформление навсегда' },
  'skin:cyber': { stars: 29, title: 'Скин «Киберспорт»', desc: 'Оформление навсегда' },
};

// ---------- напоминания от бота ----------
// Раз в день в 18:00 по Москве — тем, кто разрешил писать, заходил за последние 2 недели, но сегодня ещё не открывал игры.
const UNLOCK_AT = [[40, 'Тики-така'], [60, 'Пропуск и задания'], [80, 'Паки и Галерея'], [120, 'Козыри'], [170, 'Угадай игрока и Дуэль'], [230, 'Драфт'], [300, 'ИПК'],
  ...['Угадай карьеру', 'Угадай счёт', 'Топ-10', 'Связи', 'Кто легендарнее?', 'Куда перешёл?', 'Машина времени', 'Тепло-холодно', 'Кто выше в FC 27?', 'Состав дня', 'Пас в ворота', 'Сортировка мячей', 'Требл дня', 'Угадай клуб', 'Кто я?', 'Дороже или дешевле', 'Номер в истории', 'Розыгрыш', 'Связка', 'Кто дороже?', 'Ложная девятка', 'Дартс 170', 'VS 100', 'Бинго', 'Box2Box на время', 'Рейтинг', '2048: Карьера', 'Филворд', 'Найди пару', 'Перекрась поле', 'Пятнашки', 'Поп-ит', 'Повтор гола']
    .map((t, i) => [500 + i * 200, t])]; // копия js/release.js
async function reminders(env) {
  const db = env.DB, now = Date.now(), today = dayKey(now), h = msk(now).getUTCHours(), wd = msk(now).getUTCDay();
  await schema(db);
  if ((await getSetting(db, 'broadcast:enabled')) !== '1') return 'рассылки отключены';
  if (h !== 18) return 'не время';
  if ((await getSetting(db, 'remind')) === today) return 'уже';
  await setSetting(db, 'remind', today);
  const list = (await db.prepare(`SELECT s.id, COALESCE(t.trophies, 0) AS tro FROM seen s LEFT JOIN prefs p ON p.id = s.id LEFT JOIN ustats t ON t.id = s.id
    WHERE s.writable = 1 AND s.last > ?1 AND s.lastday != ?2 AND COALESCE(p.remind, 1) = 1 AND COALESCE(p.reminded, '') != ?2 LIMIT 3000`).bind(now - 14 * 864e5, today).all()).results;
  let sent = 0, processed = 0;
  for (const r of list) {
    if (processed++ % 10 === 0 && (await getSetting(db, 'broadcast:enabled')) !== '1') break;
    const next = UNLOCK_AT.find(([t]) => t > r.tro);
    const lines = ['🎁 Пак дня уже ждёт тебя — заходи забрать!'];
    if (next && next[0] - r.tro <= 40) lines.push(`🔓 До новой игры «${next[1]}» осталось всего ${next[0] - r.tro} 🏆`);
    if (wd === 0) lines.push('⏳ Задания недели закончатся завтра утром — успей забрать очки пропуска');
    if (wd === 6 || wd === 0) lines.push('🔥 Выходные: за победы ×2 трофея');
    const res = await tg(env, 'sendMessage', { chat_id: r.id, text: lines.join('\n'), reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: `${ORIGIN}/Games/` } }]] } }).catch(() => null);
    if (res && res.ok) { sent++; await db.prepare('INSERT INTO prefs (id, remind, reminded) VALUES (?1, 1, ?2) ON CONFLICT(id) DO UPDATE SET reminded = ?2').bind(r.id, today).run(); }
    else if (res && res.error_code === 403) await db.prepare('UPDATE seen SET writable = 0 WHERE id = ?').bind(r.id).run();
    await new Promise((ok) => setTimeout(ok, 40));
  }
  await setSetting(db, 'remind:' + today, sent);
  return `напоминаний: ${sent}`;
}

async function route(request, env) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

  // ---------- подписка на канал: играть можно только подписчикам ----------
  // Боту нужны права администратора в канале, иначе Telegram не отвечает на getChatMember.
  if (url.pathname === '/member' && request.method === 'POST') {
    let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    const user = await verifyInit(body.initData, botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    const r = await tg(env, 'getChatMember', { chat_id: CHANNEL, user_id: user.id });
    if (!r || !r.ok) return json({ ok: false, error: (r && r.description) || 'telegram' });
    const st = r.result.status;
    return json({ ok: true, member: ['creator', 'administrator', 'member'].includes(st) || (st === 'restricted' && r.result.is_member) });
  }

  // ---------- рейтинг ----------
  // проверка сервера без секретов: есть ли база и узнаёт ли Telegram ключ бота (отдаёт только публичное имя бота, раз в 10 минут)
  if (url.pathname === '/health' && request.method === 'GET') {
    if (!healthBot || Date.now() - healthBot.at > 600000) {
      const r = botToken(env) ? await tg(env, 'getMe', {}).catch(() => null) : null;
      healthBot = { at: Date.now(), bot: r && r.ok ? r.result.username : null };
    }
    return json({ ok: true, db: !!env.DB, bot: healthBot.bot });
  }
  if (url.pathname === '/presence' && request.method === 'GET') {
    if (!env.DB) return json({ ok: false, error: 'no database' }, 500);
    return json(await onlinePresence(env, null, { act: 'counts' }));
  }
  // экономика, рынок и история — только проверочный сервер (см. STAGING)
  if (/^\/music\/(list|part)$/.test(url.pathname) && request.method === 'GET') return ecoOn(env, url) ? musGet(env, url) : json({ ok: false, error: 'off' }, 404);
  if (url.pathname === '/beta' && request.method === 'POST') { // закрытый бета-тест — только проверочный сервер
    if (!betaOn(env, url) || !env.DB) return json({ ok: false, error: 'off' });
    let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    if (body.act === 'one') return json(await betaOne(env, body)); // ссылка для браузера: Telegram там нет
    const user = await verifyInit(body.initData, botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    return json(await beta(env, user, body));
  }
  if (url.pathname === '/app' && request.method === 'POST') { // игра без интернета: вход по коду, перенос карьеры, статистика
    if (!env.DB) return json({ ok: false, error: 'no database' }, 500);
    let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad json' }, 400);
    if (body.initData === undefined) return json(await appOut(env, body, request.headers.get('cf-connecting-ip') || ''));
    const user = await verifyInit(body.initData, botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    return json(await appTg(env, user, body));
  }
  if (url.pathname === '/eco' && request.method === 'POST') {
    if (!ecoOn(env, url)) return json({ ok: false, error: 'off' });
    if (!env.DB) return json({ ok: false, error: 'no database' }, 500);
    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    const user = await verifyInit(body.initData, botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    return json(await eco(env, user, body));
  }
  if (['/score', '/top', '/hello', '/event', '/report', '/admin/stats', '/club', '/mm', '/presence', '/tour', '/save', '/load', '/legend', '/room', '/social', '/ref', '/div', '/league', '/admin/tro'].includes(url.pathname) && request.method === 'POST') {
    if (!env.DB) return json({ ok: false, error: 'no database' }, 500);
    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    const user = await verifyInit(body.initData, botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    if (url.pathname === '/score') return json({ ok: true, ...(await saveScore(env, user, body)) });
    if (url.pathname === '/hello') return json({ ok: true, ...(await hello(env, user, body)) });
    if (url.pathname === '/event') return json({ ok: true, ...(await events(env, user, body)) });
    if (url.pathname === '/report') return json(await report(env, user, body));
    if (url.pathname === '/club') return json(await club(env, user, body));
    if (url.pathname === '/mm') return json(await matchmake(env, user, body));
    if (url.pathname === '/ref') return json(await referrals(env, user, body));
    if (url.pathname === '/presence') return json(await onlinePresence(env, user, body));
    if (url.pathname === '/tour') return json(await draftTour(env, user, body));
    if (url.pathname === '/legend') return json(await legends(env, user, body));
    if (url.pathname === '/div') return json(await divOnline(env, user, body));
    if (url.pathname === '/league') return json(await league(env, user, body));
    if (url.pathname === '/room') return json(await relay(env, user, body));
    if (url.pathname === '/social') return json(await social(env, user, body));
    if (url.pathname === '/save') return json(await saveData(env, user, body));
    if (url.pathname === '/load') return json(await loadData(env, user));
    // админ ставит себе трофеи из «Админки» (только себе, 0…15 000); телефон берёт значение из ответа
    if (url.pathname === '/admin/tro') {
      if (!(await isAdminId(env, user.id))) return json({ ok: false, error: 'forbidden' }, 403);
      const tro = Math.max(0, Math.min(15000, Math.floor(Number(body.tro) || 0)));
      await schema(env.DB);
      await env.DB.prepare('INSERT INTO ustats (id, trophies, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET trophies = ?2, updated = ?3').bind(user.id, tro, Date.now()).run();
      return json({ ok: true, tro });
    }
    if (url.pathname === '/admin/stats') {
      if (!(await isAdminId(env, user.id))) return json({ ok: false, error: 'forbidden' }, 403);
      return json({ ok: true, ...(body.live ? await liveStats(env) : await stats(env)) });
    }
    const scope = ['week', 'all', 'day', 'friends', 'div', 'wl', 'tro', 'game', 'cup', 'clubs'].includes(body.scope) ? body.scope : 'week';
    return json({ ok: true, ...(await top(env, user, scope, String(body.game || ''))) });
  }

  // Read-only confirmation: the client invoice callback is not proof of payment.
  if (url.pathname === '/shop/purchase' && request.method === 'POST') {
    const body = await request.json();
    const user = await verifyInit(body.initData, botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    if (!env.DB || !SHOP[body.item] || !Number.isSafeInteger(body.n)) return json({ ok: false, error: 'bad purchase' }, 400);
    await schema(env.DB);
    const row = await env.DB.prepare('SELECT season FROM purchases WHERE id = ? AND item = ? AND season = ?').bind(user.id, body.item, body.n).first();
    return json({ ok: true, paid: !!row });
  }

  // ---------- донат ----------
  if (url.pathname === '/invoice' && url.searchParams.get('item') === 'pass') {
    // премиум-пропуск сезона: кто покупает, узнаём по подписи Telegram
    const user = await verifyInit(url.searchParams.get('initData'), botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    const season = Math.max(1, Math.min(999, Number(url.searchParams.get('season')) || 1));
    const r = await tg(env, 'createInvoiceLink', {
      title: `Премиум-пропуск · сезон ${season}`,
      description: 'Вторая линия наград в пропуске: паки высокой редкости, жизни и монеты. Действует до конца сезона.',
      payload: JSON.stringify({ item: 'pass', season, uid: user.id }),
      currency: 'XTR', prices: [{ label: 'Премиум-пропуск', amount: PASS_STARS }],
    });
    return json(r.ok ? { ok: true, link: r.result } : { ok: false, error: r.description });
  }
  if (url.pathname === '/invoice' && SHOP[url.searchParams.get('item')]) {
    const user = await verifyInit(url.searchParams.get('initData'), botToken(env));
    if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
    const item = url.searchParams.get('item'), it = SHOP[item], n = Date.now() * 1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 1000;
    if (it.once && env.DB) { await schema(env.DB); if (await env.DB.prepare('SELECT 1 FROM purchases WHERE id = ? AND item = ?').bind(user.id, item).first()) return json({ ok: false, error: 'already' }); }
    const r = await tg(env, 'createInvoiceLink', {
      title: it.title, description: it.desc, payload: JSON.stringify({ item, n, uid: user.id }),
      currency: 'XTR', prices: [{ label: it.title, amount: it.stars }],
    });
    return json(r.ok ? { ok: true, link: r.result, n } : { ok: false, error: r.description });
  }
  if (url.pathname === '/invoice') {
    const stars = Number(url.searchParams.get('stars'));
    if (!ALLOWED.includes(stars)) return json({ ok: false, error: 'bad amount' }, 400);
    const nick = (url.searchParams.get('nick') || '').slice(0, 32);
    const r = await tg(env, 'createInvoiceLink', {
      title: 'Поддержка «Старики Джексоны»',
      description: `Спасибо за поддержку игр канала!${nick ? ' От: ' + nick : ''}`,
      payload: JSON.stringify({ stars, nick, t: Date.now() }),
      currency: 'XTR', // Telegram Stars: provider_token не нужен
      prices: [{ label: `${stars} ⭐`, amount: stars }],
    });
    return json(r.ok ? { ok: true, link: r.result } : { ok: false, error: r.description });
  }

  // ---------- бот ----------
  if (url.pathname === '/webhook' && request.method === 'POST') {
    // защита: Telegram присылает секрет, заданный в setWebhook
    if (!env.WEBHOOK_SECRET || request.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
    const u = await request.json();
    // Telegram retries timed-out /broadcast updates: claim once before sending any messages.
    if (u.message && /^\/broadcast(?:\s|$)/.test(u.message.text || '')) {
      if (!env.DB || !Number.isSafeInteger(u.update_id)) return new Response('bad broadcast update', { status: 400 });
      await schema(env.DB);
      const claim = await env.DB.prepare('INSERT OR IGNORE INTO tg_broadcast_updates (id, received) VALUES (?1, ?2)').bind(u.update_id, Date.now()).run();
      if (!claim.success) return new Response('broadcast unavailable', { status: 503 });
      if (claim.meta?.changes !== 1) return new Response('ok');
    }
    if (u.pre_checkout_query) {
      const q = u.pre_checkout_query;
      let ok = validPayment(q, q.from.id);
      if (ok) {
        const order = JSON.parse(q.invoice_payload);
        if (order.item) {
          if (!env.DB) ok = false;
          else {
            await schema(env.DB);
            const once = SHOP[order.item] && SHOP[order.item].once; // «один раз»: второй счёт того же набора не оплатить
            const already = once ? await env.DB.prepare('SELECT id FROM purchases WHERE id = ? AND item = ?').bind(q.from.id, order.item).first()
              : await env.DB.prepare('SELECT id FROM purchases WHERE id = ? AND item = ? AND season = ?').bind(q.from.id, order.item, order.item === 'pass' ? order.season : order.n).first();
            if (already) ok = false;
          }
        }
      }
      await tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok, ...(ok ? {} : { error_message: 'Счёт недействителен. Открой магазин и создай новый.' }) });
    } else if (u.message && u.message.successful_payment) {
      const p = u.message.successful_payment;
      if (!validPayment(p, u.message.from.id)) return json({ ok: false, error: 'invalid payment' });
      let pl = {}; try { pl = JSON.parse(p.invoice_payload || '{}'); } catch (e) { /* старый формат */ }
      if (pl.item === 'pass' && env.DB) {
        await schema(env.DB);
        await recordPurchase(env.DB, u.message.from.id, 'pass', pl.season, p);
        await tg(env, 'sendMessage', { chat_id: u.message.chat.id, text: `Премиум-пропуск сезона ${pl.season} открыт ⭐ Забирай награды во вкладке «Награды»!` });
      } else if (SHOP[pl.item] && env.DB) {
        await schema(env.DB);
        await recordPurchase(env.DB, u.message.from.id, pl.item, pl.n, p);
        await tg(env, 'sendMessage', { chat_id: u.message.chat.id, text: `Покупка «${SHOP[pl.item].title}» прошла ⭐ Открой игру — награда уже ждёт!` });
      } else {
        await tg(env, 'sendMessage', { chat_id: u.message.chat.id, text: `Спасибо за ${p.total_amount} ⭐! Это очень помогает каналу 🙌` });
      }
    } else if (u.message && /^\/(terms|paysupport|support)\b/.test(u.message.text || '')) {
      await infoCommand(env, u.message);
    } else if (u.message && /^\/(admin|stats|status|stop|broadcast(?:_on|_off)?)\b/.test(u.message.text || '')) {
      await adminCommand(env, u.message);
    } else if (u.message && /^\/start\b/.test(u.message.text || '')) {
      if (env.DB) { await schema(env.DB); await env.DB.prepare('INSERT INTO bot (chat, started, blocked) VALUES (?1, ?2, 0) ON CONFLICT(chat) DO UPDATE SET blocked = 0').bind(u.message.chat.id, Date.now()).run(); }
      await tg(env, 'sendMessage', {
        chat_id: u.message.chat.id, text: 'Футбольные мини-игры канала «Старики Джексоны» ⚽',
        reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: `${ORIGIN}/Games/` } }]] },
      });
    }
    return new Response('ok');
  }
  return new Response('Jackson games worker', { status: 200 });
}
