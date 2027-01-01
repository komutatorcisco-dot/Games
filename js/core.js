// Общие штуки для всех игр: сохранение, монеты, экраны, звук, модалки.
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];

// Ошибки запуска: каждый шаг идёт через safe(), чтобы одна поломка не гасила весь экран.
// Ошибку показываем внизу экрана и один раз отправляем админу через /report.
const Oops = (() => {
  const list = window.__errs || (window.__errs = []);
  let sent = false, timer = null;
  function show() {
    let el = document.getElementById('oops');
    if (!el) { el = document.createElement('div'); el.id = 'oops'; el.addEventListener('click', () => el.remove()); document.body.appendChild(el); }
    el.textContent = 'Ошибка: ' + list.slice(0, 3).join(' · ') + '  (нажми, чтобы скрыть)';
  }
  function send() {
    if (sent || !list.length) return;
    try {
      const W = window.Telegram && window.Telegram.WebApp;
      if (!W || !W.initData || typeof CONFIG === 'undefined' || !CONFIG.api) return;
      sent = true;
      const ver = ((document.querySelector('script[src*="js/app.js"]') || {}).src || '').split('v=')[1] || '';
      fetch(CONFIG.api + '/report', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ initData: W.initData, nick: 'авто', text: list.slice(0, 5).join('\n'), info: `${ver} · ${navigator.userAgent}` }) }).catch(() => {});
    } catch (e) { /* без отправки */ }
  }
  function add(where, e) {
    const msg = `${where}: ${(e && (e.message || e)) || '?'}`;
    if (list.includes(msg)) return;
    list.push(msg);
    try { console.error(msg, e && e.stack); } catch (x) { /* нет консоли */ }
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
    clearTimeout(timer); timer = setTimeout(send, 1500);
  }
  // прошлый запуск оборвался (js в index.html, JGStart): игроку ничего не показываем, админу — на каком шаге
  if (window.JGStart && JGStart.was && [2, 5].includes(JGStart.was.n)) setTimeout(() => { try {
    const W = window.Telegram && window.Telegram.WebApp, w = JGStart.was; if (!W || !W.initData || typeof CONFIG === 'undefined' || !CONFIG.api) return;
    fetch(CONFIG.api + '/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: W.initData, nick: 'авто', text: `Вылет при запуске, шаг: ${w.st}, всего: ${w.n}`, info: navigator.userAgent }) }).catch(() => {});
  } catch (e) { /* без отправки */ } }, 4000);
  if (list.length) setTimeout(() => { show(); send(); }, 0);
  window.addEventListener('error', (ev) => {
    // «Script error.» без файла — ошибка в чужом скрипте (Telegram, CDN): браузер прячет подробности, игре она не мешает
    if (!ev.filename && !ev.lineno && /^Script error\.?$/i.test(String(ev.message || ''))) return;
    // ошибка загрузки картинки или скрипта приходит без message — её обрабатывают сами модули
    if (!ev.message && !ev.error) return;
    add((ev.filename || '').split('/').pop().split('?')[0] + ':' + ev.lineno, ev.error || ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => add('promise', ev.reason));
  return { add };
})();
window.Oops = Oops;
function safe(where, fn) { try { return fn(); } catch (e) { Oops.add(where, e); return undefined; } }

// Telegram Mini App: если игра открыта внутри Telegram, разворачиваем на весь экран.
// В обычном браузере скрипт Telegram тоже создаёт WebApp, но с пустым initData — тогда считаем, что мы не в Telegram.
const TG = (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) ? window.Telegram.WebApp : null;
// игра без интернета с иконки телефона (js/appmode.js): своё сохранение, только карьера и мини-игры
const OFFAPP = !TG && typeof location !== 'undefined' && /[?&]app=1(&|$)/.test(location.search || '');
try { if (TG) { TG.ready(); TG.expand(); } } catch (e) { /* открыто не в Telegram */ }
// Свайп вниз в Telegram сворачивал мини-приложение, когда листаешь страницу вверх. Отключаем (Telegram 7.7+).
try { if (TG && TG.disableVerticalSwipes) TG.disableVerticalSwipes(); } catch (e) { /* старый Telegram */ }
// Сверху в полноэкранном Telegram висят кнопки «Закрыть» и «⌄ ⋯» — считаем, сколько места им оставить (--safe-top).
function syncSafeTop() {
  let t = 0;
  try {
    const sa = (TG && TG.safeAreaInset) || {}, ca = (TG && TG.contentSafeAreaInset) || {};
    t = (sa.top || 0) + (ca.top || 0);
    if (TG && TG.isFullscreen && !ca.top) t = Math.max(sa.top || 0, 44) + 48; // старый клиент не сообщает высоту кнопок
  } catch (e) { /* не в Telegram */ }
  document.documentElement.style.setProperty('--safe-top', t + 'px');
}
syncSafeTop();
// 23.12: игра только стоя. На телефоне в Telegram — во весь экран, поворот закреплён (Telegram 8.0+); просьба повернуть — js/upright.js.
const TG_MOBILE = !!(TG && ['ios', 'android'].includes(TG.platform));
if (TG_MOBILE) {
  document.documentElement.classList.add('tgmob'); document.addEventListener('DOMContentLoaded', () => document.body.classList.add('tgmob'));
  try { if (TG.requestFullscreen && !TG.isFullscreen && (!TG.isVersionAtLeast || TG.isVersionAtLeast('8.0'))) TG.requestFullscreen(); } catch (e) { /* старый Telegram */ }
  const relock = () => { try { if (innerHeight > innerWidth && TG.lockOrientation) TG.lockOrientation(); } catch (e) { /* старый Telegram */ } }; // 19.12: игра стоя — закрепляем вертикальный экран
  addEventListener('resize', relock); relock();
}
try { if (TG && TG.onEvent) ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'viewportChanged'].forEach((ev) => TG.onEvent(ev, syncSafeTop)); } catch (e) { /* старый Telegram */ }

// Гасит следующий клик по странице: нужен, когда выбор делается по отпусканию пальца,
// а исчезающий список иначе «пропускает» нажатие на кнопку под ним.
function swallowNextClick(ms = 600) {
  const stop = (e) => { e.stopPropagation(); e.preventDefault(); off(); };
  const off = () => { document.removeEventListener('click', stop, true); clearTimeout(t); };
  const t = setTimeout(off, ms);
  document.addEventListener('click', stop, true);
}
// Ссылка на игры в боте: открывает Mini App прямо в Telegram. start — экран, который откроется сразу (как #daily).
const APP_LINK = 'https://t.me/JacksonGamesbot/games';
const appLink = (start) => APP_LINK + (start ? `?startapp=${start}` : '');

function haptic(kind) {
  try {
    const h = TG && TG.HapticFeedback;
    if (h && TG.platform && TG.platform !== 'unknown') {
      if (kind === 'ok') h.notificationOccurred('success');
      else if (kind === 'bad') h.notificationOccurred('error');
      else h.impactOccurred(kind === 'pop' ? 'rigid' : 'light');
    } else if (navigator.vibrate) {
      navigator.vibrate(kind === 'ok' ? [20, 40, 20] : kind === 'bad' ? 40 : kind === 'pop' ? 14 : 8);
    }
  } catch (e) { /* без вибрации */ }
}

// Новый сезон (29.12, только основная игра): карточки, монеты, состав и всё, что из них сделано, — с нуля; ник, трофеи, опыт,
// рекорды, пропуск, купленные скины, карьера и настройки остаются. Старое сохранение целиком: в телефоне (OLD) и на сервере (saves_old).
const Season = {
  N: 1, OLD: 'oldjacksons.hub.old1',
  on: () => typeof CONFIG !== 'undefined' && !!CONFIG.eco && !CONFIG.stage,
  DROP: ['coins', 'cards', 'squad', 'div', 'legends', 'ult', 'lime', 'sbc', 'econ'],
  move(d, keep) {
    if (!this.on() || !d || typeof d !== 'object' || d.szn === this.N) return d;
    const played = !!((d.rw && d.rw.trophies > 0) || (d.cards && d.cards.own && Object.keys(d.cards.own).length)); // открывал игру, но не играл — обычный новичок
    if (keep && played) try { if (!localStorage.getItem(this.OLD)) localStorage.setItem(this.OLD, JSON.stringify(d)); } catch (e) { /* нет места — копия есть на сервере */ }
    const o = JSON.parse(JSON.stringify(d)); this.DROP.forEach((k) => delete o[k]);
    if (o.rw) o.rw.pending = 0;
    o.szn = this.N; if (played) o.ob = { step: 0, res: {}, re: true };
    return o;
  },
  // подарок старому игроку: показать, когда обучение пройдено и на главной ничего не открыто
  gift(g) {
    const T = setInterval(() => {
      if ((typeof Onboard !== 'undefined' && Onboard.active) || Modal.isOpen || document.body.dataset.scr !== 'hub' || $('.po') || document.getElementById('boot')) return;
      clearInterval(T); const c = Cards.get(g.key);
      Modal.open(`<div class="rf" style="justify-items:center;text-align:center"><h3 class="sk-h">Спасибо, что ты с нами</h3>${c ? Cards.html(c, { w: 170 }) : ''}<p class="sk-p">Памятная карточка прошлого сезона и <b>${Eco.fmt(g.coins)} монет</b>. Они уже у тебя.</p></div>`, [{ label: 'Отлично', cls: 'gold' }]);
      Sound.play('coin');
    }, 1200);
  },
};

// Сохранение прогресса в браузере игрока.
const Store = {
  KEY: typeof OFFAPP !== 'undefined' && OFFAPP ? 'jg.app.v1' : 'oldjacksons.hub.v1',
  d: null,
  defaults() {
    return {
      coins: 100,
      sound: true,
      lastDaily: '',
      lastWheel: '',
      pass: { unlocked: 1, stars: {}, best: {} },
      guess: { level: 1, results: {} },
      career: { idx: 0, solved: {}, streak: 0, best: 0 },
      club: { streak: 0, best: 0 },
      transfer: { best: 0, hlBest: 0 },
      ttt: { wins: 0 },
      compare: { fcBest: 0, valBest: 0 },
      auction: { wins: 0 },
      nation: { best: 0 },
      pick: { games: 0 },
      howto: {},
      dailyStreak: 0,
      stats: { xp: 0, wins: {} },
      music: true,
      duel: { a: 'Данил', b: 'Саша' },
      dly: { day: '', ev: [], level: 1, done: false, won: false, retry: false, tries: 6, guessed: [], streak: 0, best: 0, lastWin: '', played: 0, wins: 0 },
      limits: { day: '', auction: 0, pick: 0 },
      econ: { day: '', earned: 0 },
      user: { nick: '', emoji: '⚽', since: '' },
      recent: [],
      ng: {},
      shop: { lives: 0, owned: {}, frame: 'none', cards: 'classic', balls: 'classic', packs: {} },
    };
  },
  load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { raw = null; }
    this.wasNew = !!(raw && raw.szn === Season.N); if (raw && !this.wasNew) raw = Season.move(raw, true);
    this.d = this.merge(raw);
    this.loadedTs = (raw && raw.ts) || 0; // время сохранения на момент запуска: с ним сравниваем облако
  },
  // Сохранение поверх значений по умолчанию; новые разделы (дуэли, настройки) тоже сохраняются
  merge(raw) {
    const d = this.defaults();
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        if (raw[k] === undefined) continue;
        d[k] = (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) ? Object.assign(d[k], raw[k]) : raw[k];
      }
    }
    if (Season.on()) d.szn = Season.N;
    return d;
  },
  save(local) {
    this.d.ts = Date.now();
    const j = JSON.stringify(this.d); try { localStorage.setItem(this.KEY, j); } catch (e) { // места нет: выбрасываем кеш картинок и пробуем ещё раз
      try { Object.keys(localStorage).filter((k) => /^shot\./.test(k)).forEach((k) => localStorage.removeItem(k)); localStorage.setItem(this.KEY, j); } catch (x) { if (!this.full) { this.full = 1; if (typeof toast === 'function') toast('В телефоне нет места для сохранения. Не закрывай игру сразу, копия уходит в облако'); } }
    }
    if (!local) Cloud.schedule();
  },
};

// Сохранение на трёх местах: в телефоне (localStorage), в облаке Telegram (CloudStorage) и резервная копия на нашем сервере.
// При запуске берём самую «продвинутую» копию — больше трофеев, при равенстве новее. Так прогресс не откатывается,
// даже если на другом устройстве была старая версия или облако Telegram записалось не до конца.
// Значение одного ключа CloudStorage — до 4096 символов, поэтому сохранение режется на куски s0, s1, … ; в sn — число кусков, в st — время.
const Cloud = (() => {
  const CHUNK = 4000;
  let timer = null, srvTimer = null, busy = false, again = false, ready = false;
  const cs = () => {
    try { return TG && TG.CloudStorage && TG.isVersionAtLeast && TG.isVersionAtLeast('6.9') ? TG.CloudStorage : null; } catch (e) { return null; }
  };
  // превью (?stage=1) пишет в облако Telegram под своими ключами: настоящее сохранение только читается для старта, не перезаписывается
  const pfx = () => (typeof CONFIG !== 'undefined' && CONFIG.stage ? 'pv_' : '');
  const call = (fn, ...args) => new Promise((ok) => { try { cs()[fn](...args, (err, res) => ok(err ? null : res)); } catch (e) { ok(null); } });
  const srvOn = () => typeof Board !== 'undefined' && Board.ready && Board.ready();
  const tro = (d) => Math.min(15000, Math.max(0, Math.floor(Number(d && d.rw && d.rw.trophies) || 0)));
  // Карьера одна на аккаунт: у неё своя отметка времени cct, и свежая карьера берётся из любой копии, сколько бы трофеев там ни было
  const CAR = ['cc', 'ccs', 'ccn', 'cchow', 'cct'], far = (c) => (c ? (c.season || 0) * 1000 + (c.step || 0) : -1);
  const fresher = (a, b) => ((a.cct || 0) !== (b.cct || 0) ? (a.cct || 0) > (b.cct || 0) : !a.cct && far(a.cc) > far(b.cc));
  // to — куда, from — откуда. Карьера, которой в новой копии нет вовсе, не пропадает: встаёт в свободное место
  function takeCareer(to, from) {
    const all = (d) => [d.cc, ...(Array.isArray(d.ccs) ? d.ccs : [])].filter(Boolean), old = to.cct ? [] : all(to), src = JSON.parse(JSON.stringify(CAR.map((k) => (from[k] === undefined ? null : from[k]))));
    CAR.forEach((k, i) => { if (src[i] === null) delete to[k]; else to[k] = src[i]; }); if (!old.length) return to;
    const has = new Set(all(to).map((c) => c.seed)); if (!Array.isArray(to.ccs)) to.ccs = [null, null, null]; to.ccn = to.ccn || 0;
    old.filter((c) => !has.has(c.seed)).forEach((c) => { const i = [0, 1, 2].find((n) => n !== to.ccn && !to.ccs[n]); if (i !== undefined) to.ccs[i] = c; }); return to;
  }
  // из нескольких копий: прогресс — от лучшей, карьера — от самой свежей. ts0 — время нашей копии на момент запуска
  function choose(mine, others, ts0, sz0 = mine.szn) {
    const L = others.filter((x) => x && typeof x === 'object'), me = { ...mine, ts: ts0, szn: sz0 }; let best = null, car = mine; L.forEach((x) => { if (better(x, best || me)) best = x; if (fresher(x, car)) car = x; });
    return { best, car: car === mine ? null : car };
  }
  const better = (a, b) => tro(a) > tro(b) || (tro(a) === tro(b) && ((a.szn || 0) !== (b.szn || 0) ? (a.szn || 0) > (b.szn || 0) : (a.ts || 0) > (b.ts || 0)));

  async function push() {
    if (!cs()) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const str = JSON.stringify(Store.d, (k, v) => k === 'social' ? undefined : v), n = Math.ceil(str.length / CHUNK);
      await Promise.all(Array.from({ length: n }, (_, i) => call('setItem', pfx() + 's' + i, str.slice(i * CHUNK, (i + 1) * CHUNK))));
      await call('setItem', pfx() + 'sn', String(n));
      await call('setItem', pfx() + 'st', String(Store.d.ts || 0));
      if (Store.d.cct) await call('setItem', pfx() + 'ct', String(Store.d.cct));
    } finally { busy = false; }
    if (again) { again = false; push(); }
  }
  // копия на сервер: сервер сам не даст перезаписать её копией с меньшим числом трофеев
  let srvLast = '';
  let wiping = false; // идёт сброс: старое сохранение на сервер больше не отправляем
  function pushSrv(beacon) {
    if (!srvOn() || wiping) return;
    const data = JSON.stringify(Store.d, (k, v) => (k === 'ts' || k === 'ui' || k === 'social' ? undefined : v)); // social uses a separate versioned endpoint
    if (data === srvLast) return; // не изменилось — не пишем в базу
    srvLast = data;
    const body = JSON.stringify({ initData: TG.initData, data: JSON.stringify(Store.d, (k, v) => k === 'social' ? undefined : v) });
    try {
      if (beacon && navigator.sendBeacon && navigator.sendBeacon((CONFIG.api || CONFIG.donateApi) + '/save', body)) return;
      fetch((CONFIG.api || CONFIG.donateApi) + '/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: body.length < 60000 }).then((r) => r.json()).then((r) => { if (r && r.kept) again9(); }).catch(() => { srvLast = ''; });
    } catch (e) { /* нет сети */ }
  }
  // сервер оставил у себя копию с бо́льшим числом трофеев: сводим их вместе и отправляем ещё раз, но не чаще раза в минуту
  let ag9 = 0; function again9() { if (Date.now() - ag9 < 60000) return; ag9 = Date.now(); srvLast = ''; pull(); }
  // после хода в карьере копия уходит на сервер через 12 секунд, а не через две минуты
  let carT = null; function career(now) { if (typeof OFFAPP !== 'undefined' && OFFAPP) { if (typeof JGApp !== 'undefined') JGApp.touch(); return; } if (!ready) return; if (now) { push(); pushSrv(); return; } clearTimeout(timer); timer = setTimeout(() => { timer = null; push(); }, 4000); /* сохранение в сотню кусков: не после каждого нажатия */ if (srvOn() && !carT) carT = setTimeout(() => { carT = null; pushSrv(); }, 12000); }
  // на другом устройстве сыграли дальше? Сначала читаем одну короткую отметку, всё сохранение — только если она новее
  let ck9 = 0; async function check(force) {
    if (!ready || busy || (!force && Date.now() - ck9 < 8000)) return false; ck9 = Date.now(); let d = null;
    if (cs()) { const m = await call('getItems', [pfx() + 'ct']); if (!m || (+m[pfx() + 'ct'] || 0) <= (Store.d.cct || 0)) return false; for (let n = 0; n < 3 && !(d && (d.cct || 0) > (Store.d.cct || 0)); n++) { if (n) await new Promise((ok) => setTimeout(ok, 2500)); d = await readTg(); } }
    else if (force) d = await readSrv();
    if (!d || (d.cct || 0) <= (Store.d.cct || 0) || (d.ts || 0) < wipedAt()) return false; takeCareer(Store.d, d); try { localStorage.setItem(Store.KEY, JSON.stringify(Store.d)); } catch (e) { /* без локальной копии */ } return true;
  }
  // облако Telegram — не чаще раза в 3 секунды, сервер — раз в 2 минуты (и при сворачивании)
  function schedule() {
    if (!ready) return; // пока не сверились с копиями, ничего не перезаписываем
    if (cs()) { clearTimeout(timer); timer = setTimeout(() => { timer = null; push(); }, 3000); }
    if (srvOn() && !srvTimer) srvTimer = setTimeout(() => { srvTimer = null; pushSrv(); }, 120000);
  }
  // «Начать заново» (только превью): метка времени сброса — копии старше неё при запуске не берём.
  // Хранится в телефоне и в облаке Telegram (pv_wipe), чтобы старая копия с сервера не вернула прогресс.
  const WIPE = 'jg.wipe';
  const wipedAt = () => { try { return +localStorage.getItem(WIPE) || 0; } catch (e) { return 0; } };
  async function wipe() {
    if (typeof CONFIG === 'undefined' || !CONFIG.stage) return false;
    // 1) сервер: всё про игрока на проверочном сервере (сохранение, трофеи, покупки, клуб, витрина, кошелёк, рынок) — с копией
    let srv = null; wiping = true; clearTimeout(srvTimer); srvTimer = null;
    if (typeof Board !== 'undefined' && Board.ready()) { try { srv = await Board.post('/eco', { act: 'wipe' }); } catch (e) { srv = null; } }
    if (typeof Board !== 'undefined' && Board.ready() && !(srv && srv.ok)) { toast('Сервер не ответил — сброс не сделан, попробуй ещё раз'); wiping = false; return false; }
    const now = Date.now();
    try { localStorage.setItem(WIPE, String(now)); } catch (e) { /* без метки в телефоне */ }
    // 2) телефон: прогресс тренировок и подсказки футбола, отметки показа (звук и графику оставляем)
    try { Object.keys(localStorage).filter((k) => /^shot\.|^oldjacksons\.(?!hub)/.test(k)).forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); } catch (e) { /* ок */ }
    Store.d = Store.defaults(); Store.d.ts = now;
    try { localStorage.setItem(Store.KEY, JSON.stringify(Store.d)); } catch (e) { /* приватный режим */ }
    if (cs()) { await call('setItem', pfx() + 'wipe', String(now)); await push(); }
    return true;
  }
  async function readTg(p = pfx()) {
    if (!cs()) return null;
    if (p) { const m = await call('getItems', [p + 'sn']); if (!m) return null; /* облако не ответило: это не «первый запуск», чужую копию не берём */ if (!m[p + 'sn']) return Store.loadedTs ? null : readTg(''); } // первый запуск превью — копия настоящего сохранения
    const meta = await call('getItems', [p + 'sn', p + 'st']);
    if (!meta || !+meta[p + 'sn']) return null;
    const keys = Array.from({ length: +meta[p + 'sn'] }, (_, i) => p + 's' + i);
    const parts = await call('getItems', keys);
    if (!parts) return null;
    try { const raw = JSON.parse(keys.map((k) => parts[k] || '').join('')); raw.ts = raw.ts || +meta[p + 'st'] || 0; return raw; } catch (e) { return null; } // записалось не до конца — пропускаем
  }
  async function readSrv() {
    if (!srvOn()) return null;
    try {
      const r = await Promise.race([Board.post('/load', {}), new Promise((ok) => setTimeout(() => ok(null), 6000))]);
      return r && r.data ? JSON.parse(r.data) : null;
    } catch (e) { return null; }
  }
  // При запуске: сравниваем копии и берём лучшую; потом отправляем её во все места
  let again0 = 0; async function pull() {
    let got = false;
    try {
      const [a, b, w] = await Promise.all([readTg(), readSrv(), cs() && pfx() ? call('getItems', [pfx() + 'wipe']) : null]);
      const since = Math.max(wipedAt(), +((w || {})[pfx() + 'wipe']) || 0);
      if (since && (Store.d.ts || 0) < since) { Store.d = Store.defaults(); Store.d.ts = since; } // сброс сделан на другом устройстве
      const pick = choose(Store.d, [a, b].filter((x) => x && (x.ts || 0) >= since), again0 ? Store.d.ts : Store.loadedTs, again0 || Store.wasNew || !Season.on() ? Store.d.szn : 0), { car } = pick; again0 = 1;
      // копия прошлого сезона: переводим; если этот телефон уже в новом сезоне — состав и обучение остаются его
      const best = Season.on() && pick.best && pick.best.szn !== Season.N ? { ...Season.move(pick.best, true), ...(Store.wasNew ? Object.fromEntries(['ob', ...Season.DROP].filter((k) => Store.d[k] !== undefined).map((k) => [k, Store.d[k]])) : {}) } : pick.best;
      if (best) {
        const ts = best.ts;
        const social = Store.d.social, mine = CAR.reduce((o, k) => { o[k] = Store.d[k]; return o; }, {});
        Store.d = Store.merge(best); Store.d.ts = ts; Store.d.social = social; if (!car || car !== best) CAR.forEach((k) => { if (mine[k] === undefined) delete Store.d[k]; else Store.d[k] = mine[k]; });
        else takeCareer(Store.d = { ...Store.d, ...Object.fromEntries(CAR.map((k) => [k, mine[k]])) }, car);
        try { localStorage.setItem(Store.KEY, JSON.stringify(Store.d)); } catch (e) { /* без локальной копии */ }
        got = true;
      }
      if (car && car !== best) { takeCareer(Store.d, car); got = true; try { localStorage.setItem(Store.KEY, JSON.stringify(Store.d)); } catch (e) { /* без локальной копии */ } }
    } catch (e) { /* остаёмся на локальной копии */ }
    ready = true;
    push(); pushSrv();
    return got;
  }
  // при сворачивании Mini App сохраняем сразу
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !ready) return;
    if (timer) { clearTimeout(timer); timer = null; push(); }
    if (srvTimer || carT) { clearTimeout(srvTimer); clearTimeout(carT); srvTimer = carT = null; pushSrv(true); }
  });
  return { career, check, choose, takeCareer, schedule, pull, push, pushSrv, wipe, on: () => !!cs() };
})();

const Coins = {
  render(bump) {
    $$('.coin-count').forEach((el) => {
      const from = parseInt(el.textContent, 10);
      if (bump && !Number.isNaN(from) && from !== Store.d.coins) countUp(el, Store.d.coins, { from, dur: 500 });
      else el.textContent = Store.d.coins;
    });
    if (bump) $$('.coins').forEach((el) => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
  },
  add(n) {
    Store.d.coins += n;
    Store.save();
    const flew = this.fly(n);
    setTimeout(() => { this.render(true); Sound.play('coin'); }, flew ? 650 : 0);
  },
  // Монетки летят от места последнего нажатия к кошельку на текущем экране.
  last: { x: innerWidth / 2, y: innerHeight / 2 },
  fly(n) {
    const wallet = $$('.coins').find((el) => el.offsetParent);
    if (!wallet || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return false;
    const r = wallet.getBoundingClientRect();
    const tx = r.left + 18, ty = r.top + r.height / 2;
    const count = Math.min(8, 2 + Math.ceil(n / 15));
    for (let i = 0; i < count; i++) {
      const c = document.createElement('span');
      c.className = 'coin fly-coin';
      const x = this.last.x + (Math.random() - 0.5) * 50, y = this.last.y + (Math.random() - 0.5) * 30;
      c.style.left = x + 'px'; c.style.top = y + 'px';
      document.body.appendChild(c);
      const a = c.animate([
        { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
        { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 40}px), calc(-50% - 40px)) scale(1.1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(.6)`, opacity: 1 },
      ], { duration: 520 + i * 50, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
      a.onfinish = () => c.remove();
    }
    return true;
  },
  spend(n) {
    if (Store.d.coins < n) {
      toast(`Не хватает монет: нужно ${n}. Проходи уровни, чтобы заработать.`);
      haptic('bad');
      return false;
    }
    Store.d.coins -= n;
    Store.save();
    this.render(true);
    return true;
  },
};

// Простые звуки без файлов: синтез через WebAudio.
// Музыка и видео из других приложений не глушатся: звуки игры идут поверх (айфон, «ambient»). Свой плеер на время песни берёт «playback».
const audioMode = (t) => { try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) { /* старый телефон */ } };
audioMode('ambient');
const Sound = {
  ctx: null,
  play(kind) {
    if (!Store.d || !Store.d.sound) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const c = this.ctx;
      const t = c.currentTime;
      const notes = {
        kick: [[160, 0, .09, 'triangle']],
        bad: [[110, 0, .14, 'sawtooth']],
        tap: [[520, 0, .05, 'sine']],
        token: [[330, 0, .05, 'triangle'], [660, .03, .06, 'sine']],
        whistle: [[2800, 0, .14, 'sine'], [2650, .18, .12, 'sine'], [2900, .34, .42, 'sine']],
        coin: [[988, 0, .07, 'square'], [1319, .07, .12, 'square']],
        goal: [[523, 0, .12, 'square'], [659, .12, .12, 'square'], [784, .24, .12, 'square'], [1047, .36, .3, 'square']],
        lose: [[392, 0, .18, 'triangle'], [330, .18, .18, 'triangle'], [262, .36, .35, 'triangle']],
      }[kind] || [[440, 0, .05, 'sine']];
      for (const [f, at, dur, type] of notes) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, t + at);
        g.gain.setValueAtTime(.06, t + at);
        g.gain.exponentialRampToValueAtTime(.0001, t + at + dur);
        o.connect(g).connect(c.destination);
        o.start(t + at);
        o.stop(t + at + dur + .02);
      }
    } catch (e) { /* звук недоступен */ }
  },  // Звук пузырька поп-ита: сухой щелчок (короткий шум) и глухой «чпок» с падающей высотой.
  pop(v = 1) {
    if (!Store.d || !Store.d.sound) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const c = this.ctx, t = c.currentTime;
      if (!this.noise) {
        const len = Math.floor(c.sampleRate * 0.03);
        this.noise = c.createBuffer(1, len, c.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
      }
      const n = c.createBufferSource(), bp = c.createBiquadFilter(), g1 = c.createGain();
      n.buffer = this.noise;
      bp.type = 'bandpass'; bp.frequency.value = 2200 * v; bp.Q.value = 1.4;
      g1.gain.value = 0.18;
      n.connect(bp).connect(g1).connect(c.destination);
      n.start(t);
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(380 * v, t);
      o.frequency.exponentialRampToValueAtTime(120 * v, t + 0.08);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + 0.12);
    } catch (e) { /* звук недоступен */ }
  },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const Screens = {
  current: 'hub',
  gen: 0, // растёт при каждой смене экрана: отложенные действия прошлой игры по нему понимают, что устарели
  show(id) {
    if (typeof Coach !== 'undefined') Coach.close();
    if (typeof Online !== 'undefined' && Online.leaveScreen) Online.leaveScreen(id);
    this.gen++;
    $$('.screen').forEach((s) => { s.hidden = s.id !== id; });
    // плавное появление экрана и каскад карточек
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
      $$('.tile-card, .game-card, .auction-hero, .runner-hero, .wheel-card, .daily, .rank-card, .stat, .ach, .tour, .pick-club', el)
        .forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14)));
    }
    this.current = id;
    window.scrollTo(0, 0);
  },
};

// Полноэкранный слой (открытие пака, выход игрока) закрывает всё: экраны под ним прячем,
// чтобы телефон не перерисовывал фон главной (стену карточек) под анимацией.
const Cover = (() => {
  let n = 0, t = 0;
  const set = () => { clearTimeout(t); if (n > 0) t = setTimeout(() => document.body.classList.add('covered'), 320); else document.body.classList.remove('covered'); };
  return { on() { n++; set(); }, off() { n = Math.max(0, n - 1); set(); } };
})();

// Встряхнуть элемент (потеря жизни и т.п.)
function bump(el, cls = 'hit') {
  if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

// Отложенное действие внутри игры. Если игрок ушёл с экрана или начал заново, оно не сработает.
function later(fn, ms) {
  const g = Screens.gen;
  return setTimeout(() => { if (Screens.gen === g) fn(); }, ms);
}

let toastTimer = null;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

// Модалка: html-содержимое + список кнопок [{label, cls, onClick}].
const Modal = {
  open(html, buttons = []) {
    if (typeof Coach !== 'undefined') Coach.close();
    const card = $('#modal-card');
    card.innerHTML = html + '<div class="btns"></div>';
    const box = $('.btns', card);
    buttons.forEach((b) => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.addEventListener('click', () => {
        if (b.keepOpen !== true) this.close();
        b.onClick && b.onClick();
      });
      box.appendChild(el);
    });
    clearTimeout(this.closing);
    $('#modal').classList.remove('closing');
    $('#modal').hidden = false;
    if (typeof Photos !== 'undefined') Photos.hydrate(card);
    const first = $('button', box); // не фокусируем поле ввода: на iPhone клавиатура ломает окно
    if (first) setTimeout(() => { first.focus({ preventScroll: true }); card.scrollTop = 0; }, 50);
  },
  // Закрытие с короткой анимацией. Если сразу открыть новое окно, оно отменит скрытие.
  close() {
    const m = $('#modal');
    if (m.hidden || m.classList.contains('closing')) return;
    m.classList.add('closing');
    clearTimeout(this.closing);
    this.closing = setTimeout(() => { m.hidden = true; m.classList.remove('closing'); }, 170);
  },
  get isOpen() { const m = $('#modal'); return !m.hidden && !m.classList.contains('closing'); },
};

function confetti() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#ffffff', '#ffcf3a', '#ffe58a', '#c9c9d1', '#ffb020'];
  for (let i = 0; i < 60; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = pick(colors);
    p.style.animationDuration = 1.4 + Math.random() * 1.6 + 's';
    p.style.animationDelay = Math.random() * .4 + 's';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3600);
}

// Реплики ведущих канала после побед и поражений.
const QUOTES = {
  win: [
    ['danil', 'Данил', 'Ну это уровень. Я бы так же сделал, честно.'],
    ['sasha', 'Саша', 'Даже я бы дольше думал. Респект.'],
    ['danil', 'Данил', 'Записываем в состав мечты.'],
    ['sasha', 'Саша', 'Чисто, без шансов для защиты.'],
    ['danil', 'Данил', 'Вот это я понимаю футбольный IQ.'],
    ['sasha', 'Саша', 'Скинь это в комменты, пусть все видят.'],
  ],
  lose: [
    ['danil', 'Данил', 'Бывает. Даже у Месси бывают пустые матчи.'],
    ['sasha', 'Саша', 'Я бы угадал. Наверное. Попробуй ещё.'],
    ['danil', 'Данил', 'Тренер недоволен, но шанс ещё будет.'],
    ['sasha', 'Саша', 'Ничего, на следующем отыграешься.'],
  ],
};
function quoteHtml(kind) {
  const [cls, name, text] = pick(QUOTES[kind]);
  return `<div class="quote ${cls}"><b>${name}:</b>${esc(text)}</div>`;
}

// Единый экран итога для всех игр: иконка, большая цифра, заголовок, плашки, награда.
// act — действие плитки на главной (оттуда берутся цвета иконки), ico — ключ иконки в Icons.
// local: игра вдвоём на одном телефоне — кто бы ни выиграл, трофеи, паки и задания не начисляются (иначе их фармят, играя за обоих)
function resultHtml({ act = '', ico = '', c1 = '', c2 = '', win = false, big = '', title = '', text = '', stats = [], extra = '', reward = 0, record = false, score = null, labels = null, local = false }) {
  if (typeof Board !== 'undefined') Board.submit(); // и отправляет опыт в рейтинг канала
  // награды: трофеи, паки за победы, задания (подпись покажем на табло)
  const rw = local ? '<div class="rw-earn"><span>Игра на одном телефоне — без трофеев</span></div>'
    : safe('rewards', () => Rewards.onEnd(win, typeof Track !== 'undefined' ? Track.game() : '')) || '';
  if (typeof Track !== 'undefined') Track.end(win); // статистика: партию доиграли
  if (record && typeof Notify !== 'undefined') setTimeout(() => Notify.record(score ? `${score[0]} : ${score[1]}` : big !== '' ? big : title), 900);
  if (win && typeof FX !== 'undefined' && document.body.classList.contains('fcm-on')) setTimeout(() => { const el = document.querySelector('#modal-card .sb-led'); if (el) { const r = el.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 22, true); } }, 450);
  // итог любой игры — табло стадиона: счёт «верно : ошибки», число (серия, очки) или просто исход
  const led = score ? `<b>${score[0]}</b><i>:</i><b class="${labels ? '' : 'bad'}">${score[1]}</b>`
    : big !== '' ? `<b class="ng-res-big">${big}</b>` : `<b class="word">${win ? 'ПОБЕДА' : 'НЕ ВЫШЛО'}</b>`;
  return `<div class="ng-res ${win ? 'win' : 'lose'}">
    <div class="sb"><div class="sb-k">Финальный свисток${ico ? `<span class="sb-ico">${Icons.get(ico)}</span>` : ''}</div>
      <div class="sb-led ${String(score ? score.join('') : big).length > 5 ? 'long' : ''}">${led}</div>${score ? `<div class="sb-lb"><span>${labels ? labels[0] : 'верно'}</span><span>${labels ? labels[1] : 'ошибки'}</span></div>` : ''}
      ${record ? '<span class="res-record">Новый рекорд</span>' : ''}
      ${stats.length ? `<div class="ng-res-stats">${stats.map(([k, v]) => `<span><b>${v}</b><small>${k}</small></span>`).join('')}</div>` : ''}
      ${reward ? `<span class="reward"><span class="coin"></span>+${reward}</span>` : ''}${rw}</div>
    <h2>${title}</h2>${text ? `<p class="res-text">${text}</p>` : ''}${extra}
    <i class="rs-rays"></i><div class="rs-r"><small>Награды</small><div class="rs-rw">${reward ? `<span class="rs-i c"><i class="coin"></i><b>+${reward}</b><em>монет</em></span>` : ''}${rw}${local ? '' : `<span class="rs-i x"><i class="rs-star">★</i><b>+${win ? 20 : 5}</b><em>очков пропуска</em></span>`}</div></div></div>`;
}

// Профиль игрока: опыт, звания, победы по играм.
const RANKS = [
  [0, 'Новичок'], [60, 'Дворовый игрок'], [180, 'Любитель'], [400, 'Полупрофи'],
  [800, 'Профи'], [1400, 'Звезда'], [2400, 'Легенда'], [4000, 'Старик Джексон'],
];
const Profile = {
  bump(game, xp = 10) {
    const S = Store.d.stats;
    S.wins[game] = (S.wins[game] || 0) + 1;
    const before = this.rank().name;
    S.xp += xp;
    Store.save();
    const after = this.rank().name;
    if (after !== before) setTimeout(() => (typeof Notify !== 'undefined' ? Notify.rank(after) : toast(`Новое звание: ${after}!`)), 900);
  },
  wins: (game) => Store.d.stats.wins[game] || 0,
  rank() {
    const xp = Store.d.stats.xp;
    let i = 0;
    while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
    const next = RANKS[i + 1];
    return { name: RANKS[i][1], xp, from: RANKS[i][0], to: next ? next[0] : null, nextName: next ? next[1] : null };
  },
};

// Дневные лимиты: в аукцион и «Возьмёшь этого или другого?» 5 бесплатных игр в день, дальше — за монеты.
// День меняется в полночь по Москве.
const Limits = {
  FREE: 5, COST: 20,
  NAMES: { auction: 'Аукцион', pick: '«Возьмёшь этого или другого?»' },
  day: () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10),
  sync() {
    const L = Store.d.limits;
    if (L.day !== this.day()) { L.day = this.day(); L.auction = 0; L.pick = 0; Store.save(); }
    return L;
  },
  OFF: true, // пока лимиты выключены: играй сколько хочешь
  left(k) { return this.OFF ? this.FREE : Math.max(0, this.FREE - this.sync()[k]); },
  label(k) { if (this.OFF) return 'Без ограничений'; const n = this.left(k); return n ? `Бесплатно сегодня: ${n} из ${this.FREE}` : `Сегодня за ${this.COST} монет`; },
  take(k, go) {
    if (this.OFF) { go(); return; }
    const L = this.sync();
    if (L[k] < this.FREE) { L[k]++; Store.save(); go(); return; }
    Modal.open(
      `<h2>Бесплатные игры закончились</h2><p>${this.NAMES[k]}: ${this.FREE} бесплатных игр в день. Новые появятся в полночь по Москве.</p>`,
      [
        { label: `Сыграть за ${this.COST} монет`, onClick: () => { if (Coins.spend(this.COST)) { Modal.close(); go(); } } },
        { label: 'В меню', cls: 'ghost', onClick: () => App.home() },
      ],
    );
  },
};

// Экономика монет. Ежедневное (вход, колесо, сундук, игры дня, первые звёзды уровней) платится полностью.
// Повторяемые игры платят полностью первые 200 монет за день, следующие 200 — наполовину, дальше — 10%.
// Так монеты нельзя бесконечно фармить одной быстрой игрой, а косметика остаётся целью на недели.
const Econ = {
  TIERS: [[200, 1], [400, 0.5], [Infinity, 0.1]],
  sync() {
    const e = Store.d.econ;
    if (e.day !== Limits.day()) { e.day = Limits.day(); e.earned = 0; }
    return e;
  },
  // Сколько реально начислить за повторяемую игру с наградой n (без начисления)
  quote(n) {
    let left = n, at = this.sync().earned, out = 0;
    for (const [to, k] of this.TIERS) {
      const take = Math.min(left, Math.max(0, to - at));
      out += take * k; left -= take; at += take;
    }
    return Math.max(n > 0 ? 1 : 0, Math.round(out));
  },
  // Начисляет награду за повторяемую игру и возвращает фактическую сумму
  play(n) {
    if (!n) return 0;
    const e = this.sync(), was = this.mult(), got = this.quote(n);
    e.earned += n; Store.save();
    Coins.add(got);
    const now = this.mult();
    if (now < was) later(() => toast(now === 0.5 ? 'За игры сегодня уже 200 монет: дальше награда вполовину. Игры дня платят полностью' : 'Дневной запас монет за игры исчерпан: дальше 10% награды. Новый день начнётся в полночь по МСК'), 1200);
    return got;
  },
  mult() { const at = this.sync().earned; return this.TIERS.find(([to]) => at < to)[1]; },
  left() { return Math.max(0, this.TIERS[0][0] - this.sync().earned); },
};

// Поиск с опечатками: если по запросу пусто, пробуем его без последних букв («Холанд» → «Холан» → Холанн).
function lenient(find, q) {
  let r = find(q);
  for (let k = q.length - 1; !r.length && k >= 4; k--) r = find(q.slice(0, k));
  return r;
}
// Подсказки над полем, если поле внизу экрана: на телефоне снизу их закрывает клавиатура.
function placeSuggest(box, input) {
  try {
    const vv = window.visualViewport, r = input.getBoundingClientRect();
    const top = r.top - (vv ? vv.offsetTop : 0), h = vv ? vv.height : innerHeight;
    box.classList.toggle('up', top > h * 0.45);
  } catch (e) { /* по умолчанию — вниз */ }
}

// Поле ввода с подсказками: имена футболистов или клубов.
// items(q) возвращает [{key, label, sub}], onPick(key) вызывается при выборе.
function Picker(inputSel, boxSel, items, onPick) {
  const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9 ]/g, '');
  const input = $(inputSel), box = $(boxSel);
  let list = [], sel = 0;
  const hide = () => { box.hidden = true; list = []; };
  function render() {
    const q = norm(input.value.trim());
    if (q.length < 2) { hide(); return; }
    list = lenient((x) => items(x, norm), q).slice(0, 6);
    placeSuggest(box, input);
    if (!list.length) { box.innerHTML = '<button type="button" disabled>Не нашли — попробуй по-другому</button>'; box.hidden = false; return; }
    sel = 0;
    box.innerHTML = list.map((it, i) => `<button type="button" data-i="${i}" class="${i ? '' : 'sel'}"><span>${esc(it.label)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('');
    box.hidden = false;
  }
  function choose(it) {
    if (!it) return;
    hide();
    input.value = '';
    onPick(it.key);
  }
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (box.hidden || !list.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      $$('button', box).forEach((b, i) => b.classList.toggle('sel', i === sel));
    } else if (e.key === 'Enter') { e.preventDefault(); choose(list[sel]); }
    else if (e.key === 'Escape') hide();
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) choose(list[+b.dataset.i]);
  });
  document.addEventListener('click', (e) => { if (e.target !== input && !box.contains(e.target)) hide(); });
  return { hide, clear() { input.value = ''; hide(); } };
}

// Плавная «накрутка» числа: 0 → значение, с замедлением в конце, потом короткий «щелчок».
function countUp(el, to, { from = 0, dur = 750, fmt = (v) => v, onDone } = {}) {
  if (!el) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gen = Screens.gen;
  const finish = () => {
    el.textContent = fmt(to);
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    // игрок уже ушёл с экрана — продолжение прошлой игры не запускаем
    if (onDone && Screens.gen === gen && el.isConnected) onDone();
  };
  if (reduce || to === from) { finish(); return; }
  const t0 = performance.now();
  const ease = (k) => 1 - Math.pow(1 - k, 3);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = fmt(Math.round(from + (to - from) * ease(k)));
    if (k < 1) requestAnimationFrame(step); else finish();
  };
  requestAnimationFrame(step);
}

// Смена пары карточек: верхняя уезжает, нижняя поднимается на её место, новая выезжает снизу.
function shiftStage(stage, render) {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { render(); return; }
  stage.classList.add('shifting');
  setTimeout(() => { stage.classList.remove('shifting'); render(); }, 380);
}

// Движение в играх: новые варианты ответа выезжают по очереди, карточки игроков влетают с поворотом,
// новый вопрос въезжает сбоку. Если игра перерисовала то же самое (тот же текст) — не анимируем, чтобы не мигало.
const Motion = (() => {
  const KINDS = [
    ['mo-opt', '.nat-opt, .du-opt, .ng-opt, .btn.ghost.opt, .pick-btns .btn, .tc-st'],
    ['mo-card', '.player-card, .alot, .tc-card, .pick-card, .du-card, .tb-slot:not(.empty), .aslot.filled, .dly-face'],
    ['mo-q', '.du-q, .pick-ask, .dly-clue, .ng-q, .du-media, .tc-res, .du-res, .dly-verdict'],
    ['mo-row', '.dly-g, .row-tiles, .guess-row, .ng-row'],
  ];
  const ALL = KINDS.map(([, s]) => s).join(', ');
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sig = (el) => el.className.split(' ')[0] + '|' + (el.textContent || '').trim().slice(0, 80) + '|' + ((el.querySelector('img') || {}).src || '').slice(-24);
  const inGame = (el) => !el.closest('#hub, .cr-wrap, .drop, #rewards');
  function mark(el, i) {
    const k = KINDS.find(([, s]) => el.matches(s)); if (!k) return;
    el.style.setProperty('--mo-i', i);
    el.classList.add('mo', k[0]);
    el.addEventListener('animationend', function done(e) { if (e.target === el) { el.classList.remove('mo', k[0]); el.removeEventListener('animationend', done); } });
  }
  if (!reduce && 'MutationObserver' in window) {
    new MutationObserver((muts) => {
      const gone = new Set();
      muts.forEach((m) => m.removedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.matches(ALL)) gone.add(sig(n)); n.querySelectorAll(ALL).forEach((x) => gone.add(sig(x))); }));
      const fresh = [];
      muts.forEach((m) => m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1 || !inGame(n)) return;
        if (n.matches(ALL)) fresh.push(n);
        n.querySelectorAll(ALL).forEach((x) => fresh.push(x));
      }));
      const per = new Map();
      fresh.forEach((el) => {
        if (gone.has(sig(el))) return; // то же самое перерисовали — без анимации
        const p = el.parentElement, i = per.get(p) || 0; per.set(p, i + 1);
        mark(el, Math.min(i, 8));
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
  return { mark };
})();
