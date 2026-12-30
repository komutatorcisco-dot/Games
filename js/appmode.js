// Игра без интернета (30.12). Две стороны одного файла:
// — приложение с иконки телефона (адрес ?app=1, константа OFFAPP в js/core.js): своя главная с карьерой и мини-играми, своё сохранение,
//   перенос карьеры из Telegram и обратно, статистика копится и уходит, когда появится сеть;
// — игра в Telegram: окно с кодом для входа и приём карьеры из приложения.
// Монеты, трофеи и карточки основной игры приложение не трогает и не начисляет. Сервер — /app в server/worker.js, скачивание — app/load.js, sw.js.
'use strict';
const JGApp = (() => {
  const CAR = ['cc', 'ccs', 'ccn', 'cchow', 'cct'], clone = (x) => JSON.parse(JSON.stringify(x)), pickCar = (d) => { const o = {}; CAR.forEach((k) => { if (d && d[k] !== undefined && d[k] !== null) o[k] = clone(d[k]); }); return o; };
  const cars = (c) => [c && c.cc, ...((c && Array.isArray(c.ccs) && c.ccs) || [])].filter((x) => x && x.club), day = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
  // чужие карьеры на свободные места
  function fill(c, add) {
    const o = clone(c); if (!Array.isArray(o.ccs)) o.ccs = [null, null, null]; o.ccn = o.ccn || 0;
    add.forEach((x) => { if (!o.cc) { o.cc = clone(x); return; } const i = [0, 1, 2].find((n) => n !== o.ccn && !o.ccs[n]); if (i !== undefined) o.ccs[i] = clone(x); }); return o;
  }
  // играли в двух местах: разные карьеры просто складываем вместе; null — одна и та же карьера ушла разными путями, решает игрок
  function join(a, b) {
    const by = new Map(cars(a).map((c) => [c.seed, c])), add = []; for (const c of cars(b)) { const x = by.get(c.seed); if (!x) add.push(c); else if (JSON.stringify(x) !== JSON.stringify(c)) return null; }
    return by.size + add.length > 3 ? null : fill(a, add);
  }
  const win = (a, b) => { const has = new Set(cars(a).map((c) => c.seed)); return fill(a, cars(b).filter((c) => !has.has(c.seed))); }; // выбрали a: из b берём только то, чего в a нет
  function take(c, cct) { CAR.forEach((k) => { if (c[k] === undefined) delete Store.d[k]; else Store.d[k] = clone(c[k]); }); if (cct) Store.d.cct = cct; Store.save(); if (typeof CMode !== 'undefined' && CMode.isOpen) CMode.fresh(); else if (typeof FCM !== 'undefined') FCM.refresh(); }
  const later = (a, b) => Math.max(Date.now(), (a || 0) + 1, (b || 0) + 1), local = () => Store.d.cct || 0;

  // ---------- окно ----------
  let el = null, onX = null;
  function sheet(title, html, tap, x) {
    close(); el = document.createElement('div'); el.className = 'bt-win oa-win'; onX = x || null; document.body.appendChild(el);
    el.innerHTML = `<div class="bt-bg" data-o="close"></div><section class="bt-s" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${title}</h2><button data-o="close" aria-label="Закрыть">✕</button></header>${html}</section>`;
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (!b || b.disabled) return; Sound.play('tap'); if (b.dataset.o === 'close') { const f = onX; close(); if (f) f(); return; } tap(b.dataset.o, b); });
  }
  function close() { if (el) el.remove(); el = null; onX = null; }
  const rows = (c) => cars(c).map((x) => `<div class="oa-c"><b>${esc(x.club)}</b><small>Сезон ${x.season}${x.step ? `, тур ${x.step}` : ''}</small></div>`).join('') || '<div class="oa-c"><b>Карьеры нет</b></div>';
  const when = (t) => (t ? new Date(t).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '');
  // here — что здесь, there — что там; ответ: true — оставить здешнюю, false — тамошнюю, null — решу позже
  const choose = (here, there, names) => new Promise((ok) => sheet('Какую карьеру оставить?', `<p class="bt-p">Ты играл и в Telegram, и без интернета. Останется одна из двух.</p>${[[here, names[0], 1], [there, names[1], 0]].map(([c, n, v]) => `<section class="bt-c"><div class="bt-h"><b>${n}</b><small>${when(c.cct)}</small></div>${rows(c)}<button class="bt-b go" data-o="v:${v}">Оставить эту</button></section>`).join('')}`, (a) => { close(); ok(a === 'v:1'); }, () => ok(null)));

  // ---------- приложение ----------
  const on = typeof OFFAPP !== 'undefined' && OFFAPP, ST = 'jg.app.stat', SY = 'jg.app.sync', read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* нет места */ } };
  let L = null, syncing = null, tm = 0, ask9 = 0; // L — app/load.js
  const online = () => navigator.onLine !== false;
  // статистика: по дням, сколько раз зашли и во что играли. Уходит пачками с номером: потерялся ответ — второй раз не посчитается
  function stat(f) { const s = read(ST, {}); if (!s.dev) s.dev = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''); s.days = s.days || {}; const d = s.days[day()] = s.days[day()] || { n: 0, g: {} }; f(d); write(ST, s); }
  function ev(e) { if (!e || !e.game || e.kind === 'win') return; stat((d) => { const g = d.g[e.game] = d.g[e.game] || [0, 0]; g[e.kind === 'open' ? 0 : 1]++; }); }
  async function sendStat() {
    const s = read(ST, {}), os = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'pc';
    if (!s.out) { if (!s.days || !Object.keys(s.days).length) return; s.seq = (s.seq || 0) + 1; s.out = { seq: s.seq, days: s.days }; s.days = {}; write(ST, s); }
    const r = await L.ask({ act: 'stat', tok: (L.acc() || {}).tok, dev: s.dev, os, ...s.out }); if (r.ok || r.error === 'bad') { const n = read(ST, {}); delete n.out; write(ST, n); }
  }
  // карьера: base — какая отметка была у Telegram, когда мы сходились; sent — что последнее отдали
  async function career() {
    const a = L.acc(); if (!a) return; const s = read(SY, { base: 0, sent: 0 }), keep = () => write(SY, s);
    const r = await L.ask({ act: 'pull', tok: a.tok, has: local() }); if (!r.ok) { if (r.error === 'unauthorized') { L.setAcc(null); toast('Вход из Telegram отключён. Карьера осталась в телефоне'); refresh(); } return; }
    if (r.nick && r.nick !== a.nick) L.setAcc({ ...a, nick: r.nick });
    const me = local(), tg = r.cct; let base = s.base;
    if (tg && tg === me) { s.base = tg; return keep(); }
    if (tg && tg === s.sent) base = s.base = tg; // Telegram забрал нашу прошлую копию, а мы ушли дальше
    keep(); const car = r.car || {}, got = cars(car).length, mine = cars(Store.d).length;
    if (!me && !mine && got) { take(car); s.base = tg; keep(); toast('Карьера из Telegram загружена'); return; }
    if (tg === base) { // в Telegram ничего не менялось
      if (me && me !== base && r.done !== me && s.sent !== me) await push(s, r.done && r.done === s.sent ? r.done : base); return;
    }
    if (me === base || !mine || r.done === me) { if (LVon()) return; take(car); s.base = tg; keep(); toast('Карьера обновлена: ты играл в Telegram'); return; }
    let out = join(Store.d, car); if (!out) { if (LVon() || el || ask9 === tg) return; const v = await choose(pickCar(Store.d), car, ['Здесь, без интернета', 'В Telegram']); if (v === null) { ask9 = tg; return; } if (!v) { take(win(car, Store.d), later(tg, local())); } else take(win(Store.d, car), later(tg, local())); }
    else take(out, later(tg, me));
    s.base = tg; keep(); await push(s, tg);
  }
  async function push(s, base) { const car = pickCar(Store.d), r = await L.ask({ act: 'push', tok: L.acc().tok, base, car }); if (r.ok) { s.sent = car.cct; write(SY, s); refresh(); } else if (r.error === 'clock') toast('Проверь дату и время в телефоне'); }
  const LVon = () => !!document.querySelector('.ck-lv'); // идёт матч карьеры: под ногами ничего не меняем
  function sync() { if (!on || !L || !online()) return Promise.resolve(); if (syncing) return syncing; syncing = (async () => { try { await career(); } catch (e) { /* нет сети */ } try { await sendStat(); } catch (e) { /* позже */ } })().finally(() => { syncing = null; }); return syncing; }
  const touch = () => { clearTimeout(tm); tm = setTimeout(sync, 6000); };
  const refresh = () => { if (typeof FCM !== 'undefined') FCM.refresh(); };
  // после Store.load: ник без вопроса, без обучения и подарков
  function prep() { const a = read('jg.app.acc', null), d = Store.d; d.user = d.user || {}; if (!d.user.nick || a) d.user.nick = (a && a.nick) || d.user.nick || 'Игрок'; d.ob = { done: true, step: 8, res: {} }; if (typeof Rewards !== 'undefined') Rewards.onEnd = () => ''; if (typeof ModePay !== 'undefined') ModePay.once = ModePay.week = () => null; /* паков здесь нет */ }
  function start() {
    if (!on) return; document.body.classList.add('oa-on'); stat((d) => { d.n++; });
    const s = document.createElement('script'); s.src = 'app/load.js'; s.onload = () => { L = JGLoad; L.on(() => { const b = document.querySelector('.oa-st'); if (b) b.innerHTML = status(); }); refresh(); sync(); if (online()) L.register().catch(() => {}).then(() => L.run()); }; document.head.appendChild(s);
    addEventListener('online', () => { sync(); if (L && !L.state.done) L.run(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync(); if (L && online() && !L.state.done) L.run(); } else if (L) sync(); });
  }
  const mb = (v) => Math.round(v / 1048576);
  function status() {
    const S = L ? L.state : {}, a = L && L.acc(), s = read(SY, {}), wait = a && local() && local() !== s.sent && local() !== s.base;
    const t = !L ? ['Проверяем файлы', ''] : L.busy && S.core && S.all && S.got < S.all ? [S.fresh ? 'Скачиваем обновление' : 'Докачиваем фото', `${mb(S.got)} из ${mb(S.all)} МБ. Без них часть лиц не покажется`] : S.err === 'full' ? ['В телефоне мало места', 'Часть фото не скачалась'] : S.fresh && S.done ? ['Обновление скачано', 'Откроется при следующем запуске'] : S.err && S.all && S.got < S.all ? ['Фото скачаны не все', `${mb(S.got)} из ${mb(S.all)} МБ, докачаем при интернете`] : ['Работает без интернета', a ? (wait ? 'Карьера уйдёт в Telegram, когда будет сеть' : 'Карьера совпадает с Telegram') : 'Прогресс хранится в телефоне'];
    return `<i class="${/Работает|Обновление/.test(t[0]) ? 'ok' : ''}"></i><span><b>${t[0]}</b><small>${t[1]}</small></span><em>›</em>`;
  }
  // главная приложения: карьера, мини-игры и одна строка состояния
  function home(cr, games) {
    const c = Store.d.cc && Store.d.cc.v === 2 ? Store.d.cc : null;
    return `<div class="st oa-h"><button class="st-c car" data-fm-tab="career"><span class="st-cr">${c ? cr(c.club, 128) : cr('Барселона', 74) + cr('Черноморец', 96) + cr('Реал Мадрид', 74)}</span><span class="st-t"><b>Карьера</b><small>${c ? `${esc(c.club)}, сезон ${c.season}${c.step ? `, тур ${c.step}` : ''}` : 'Стань тренером клуба'}</small></span></button>
      <button class="st-c mg" data-fm-tab="modes"><span class="st-gi">${games.map((x) => `<img src="${x}" alt="">`).join('')}</span><span class="st-t"><b>Мини-игры</b><small>Одному или вдвоём на одном телефоне</small></span></button>
      <button class="oa-st" data-oa="set">${status()}</button></div>`;
  }
  function settings(err = '') {
    const a = L && L.acc(), T = (k, t, v) => `<button class="oa-r" role="switch" aria-checked="${v}" data-o="${k}"><b>${t}</b><em class="${v ? 'on' : ''}"><i></i></em></button>`;
    sheet('Настройки', `<section class="bt-c">${a ? `<div class="bt-h"><b>${esc(a.nick)}</b><small>Карьера переходит в Telegram и обратно, когда есть интернет</small></div><button class="bt-b dim" data-o="sync">Сверить сейчас</button><button class="bt-b dim" data-o="out">Отключить Telegram</button>` : `<label class="bt-l">Код из Telegram<input class="oa-in" inputmode="numeric" autocomplete="one-time-code" maxlength="9" placeholder="0000 0000"></label><p class="bt-p">${err || 'Код покажет игра в Telegram: Карьера, «Играть без интернета».'}</p><button class="bt-b go" data-o="login">Подключить</button>`}</section>
      ${T('sound', 'Звуки', !!Store.d.sound)}<p class="bt-p">Монеты отсюда идут на подсказки в мини-играх и в основную игру не переходят. Дивизионы, карточки и магазин открыты в Telegram.</p>`, async (k, b) => {
      if (k === 'sound') { Store.d.sound = !Store.d.sound; Store.save(); return settings(); }
      if (k === 'out') { if (b.dataset.sure) { L.ask({ act: 'out', tok: a.tok }).catch(() => {}); L.setAcc(null); try { localStorage.removeItem(SY); } catch (e) { /* ок */ } settings(); refresh(); } else { b.dataset.sure = 1; b.textContent = 'Точно отключить? Карьера останется здесь'; } return; }
      if (!online()) return toast('Сейчас нет интернета'); b.disabled = true;
      if (k === 'sync') { ask9 = 0; close(); await sync(); toast('Готово'); refresh(); return; }
      if (k === 'login') { const r = await L.login((el.querySelector('.oa-in').value || '').replace(/\D/g, '')); if (!r.ok) return settings(r.error === 'net' ? 'Нет связи. Попробуй ещё раз.' : r.error === 'many' ? 'Слишком много попыток. Подожди 10 минут.' : 'Такого кода нет или он устарел.'); Store.d.user.nick = r.nick; Store.save(); close(); refresh(); sync(); }
    });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-oa]'); if (!b) return; if (b.dataset.oa === 'set') { Sound.play('tap'); settings(); } else if (b.dataset.oa === 'get') { Sound.play('tap'); get(); } });

  // ---------- игра в Telegram ----------
  const inTg = () => !on && typeof TG !== 'undefined' && !!(TG && TG.initData) && typeof CONFIG !== 'undefined' && !!CONFIG.api, post = (act, b = {}) => fetch(`${CONFIG.api}/app`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...b, act, initData: TG.initData }) }).then((r) => r.json());
  const link = (code) => new URL('app/', location.href.split(/[?#]/)[0]).href + (code ? `#c=${code}` : ''), btn = (cls) => (inTg() ? `<button class="${cls}" data-oa="get">` : '');
  async function get() {
    if (!inTg()) return; let r = null; const view = () => sheet('Играть без интернета', `<p class="bt-p oa-t">Карьера и мини-игры на иконке в телефоне, работают даже в самолёте. Потом карьера вернётся сюда.</p>
      <ol class="oa-l"><li><b>1</b><span>Открой страницу и поставь иконку на экран «Домой»</span></li><li><b>2</b><span>Открой иконку и введи код</span></li><li><b>3</b><span>Дождись загрузки, около 60 МБ</span></li></ol>
      <div class="oa-code">${r && r.ok ? `<small>Код действует 20 минут</small><strong>${r.code.slice(0, 4)} ${r.code.slice(4)}</strong><button class="bt-b dim" data-o="copy">Скопировать код</button>` : `<small>${r ? 'Код не пришёл. Проверь интернет' : 'Получаем код'}</small>${r ? '<button class="bt-b dim" data-o="new">Ещё раз</button>' : '<strong>···· ····</strong>'}`}</div><button class="bt-b go" data-o="open" ${r && r.ok ? '' : 'disabled'}>Открыть страницу</button>`, (k, b) => {
      if (k === 'new') { r = null; view(); ask(); } if (k === 'copy' && navigator.clipboard) navigator.clipboard.writeText(r.code).then(() => { b.textContent = 'Скопирован'; }).catch(() => toast('Запомни код: ' + r.code));
      if (k === 'open') { const u = link(r.code); try { TG.openLink(u); } catch (e) { window.open(u, '_blank'); } } });
    const ask = async () => { try { r = await post('code', { nick: Store.d.user && Store.d.user.nick }); } catch (e) { r = { ok: false }; } if (el) view(); };
    view(); if (Cloud.career) Cloud.career(1); ask();
  }
  // карьера, которую прислало приложение
  let peekT = 0, peeking = 0; async function peek(force) {
    if (!inTg() || peeking || (!force && Date.now() - peekT < 20000)) return; peeking = 1; peekT = Date.now();
    try {
      const r = await post('peek'), p = r && r.ok && r.p; if (!p || !p.car) return; const me = local(), done = () => { Cloud.career(1); return post('done', { cct: p.cct }); };
      if (p.cct === me) { await done(); return; } if (LVon()) return;
      if (me === p.base || !cars(Store.d).length) { take(p.car); toast('Карьера из игры без интернета загружена'); await done(); return; }
      const out = join(Store.d, p.car); if (out) { take(out, later(me, p.cct)); toast('Карьеры из двух мест собраны вместе'); await done(); return; }
      if (el) return; const v = await choose(pickCar(Store.d), p.car, ['Здесь, в Telegram', 'Без интернета']); if (v === null) return;
      take(v ? win(Store.d, p.car) : win(p.car, Store.d), later(local(), p.cct)); await done();
    } catch (e) { /* нет сети: спросим в другой раз */ } finally { peeking = 0; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) peek(); });
  return { on, prep, start, ev, touch, sync, home, peek, get, btn, join, win, inTg, get L() { return L; } };
})();
