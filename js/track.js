// Связь с сервером для статистики: вход в приложение, какие игры открывают и доигрывают, «Нашёл ошибку»,
// разрешение боту писать в личку и экран «Админка» (виден только админу — его назначает команда /admin в боте).
// Всё работает только в Telegram и когда в js/config.js указан адрес сервера; иначе тихо ничего не делает.
'use strict';

const Track = (() => {
  const api = () => CONFIG.api || '';
  const on = () => !!(api() && TG && TG.initData);
  const post = (path, body) => fetch(api() + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: TG.initData, ...body }),
  }).then((r) => r.json());
  const ver = () => ((document.querySelector('script[src*="js/app.js"]') || {}).src || '').split('v=')[1] || '';

  // ---------- события игр ----------
  let queue = [], timer = null, cur = null, pending = null, sending = false, serial = 0;
  function push(e) {
    if (typeof JGApp !== 'undefined' && JGApp.on) return JGApp.ev(e);
    if (!on()) return;
    queue.push(e);
    clearTimeout(timer);
    timer = setTimeout(flush, queue.length >= 30 ? 0 : 30000); // batch events to reduce writes
  }
  function flush() {
    if (!on() || sending) return;
    if (!pending && queue.length) {
      pending = {
        events: queue.splice(0, 40),
        batchId: [Date.now().toString(36), Math.random().toString(36).slice(2, 12), (++serial).toString(36)].join('-'),
      };
    }
    if (!pending) return;
    sending = true;
    post('/event', pending).then((r) => {
      if (!r || r.ok !== true) throw new Error('event batch was not accepted');
      pending = null;
      sending = false;
      if (queue.length) { clearTimeout(timer); timer = setTimeout(flush, 1000); }
    }).catch(() => {
      // Retry the SAME batchId: if the server committed before a lost response, it will not count twice.
      sending = false;
      clearTimeout(timer); timer = setTimeout(flush, 10000);
    });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  // игру открыли: game — ключ плитки ('ng:wordle', 'act:nation'…), title — название
  function open(game, title) {
    if (!game) return;
    cur = { game, t: Date.now() };
    if (typeof Online !== 'undefined' && Online.setActivity) Online.setActivity(game);
    push({ game, kind: 'open', title: String(title || '').trim().slice(0, 40) });
  }
  // партия закончилась (вызывается из общего экрана итога)
  // game — для режимов со своим экраном итога (драфт, дуэль, состав, ИПК): засчитать именно эту игру
  function end(win, game) {
    if (game && (!cur || cur.game !== game)) { push({ game, kind: 'end', ms: 0 }); if (win) push({ game, kind: 'win', ms: 0 }); Track.games = (Track.games || 0) + 1; return; }
    if (!cur) return;
    const ms = Date.now() - cur.t;
    // «Ещё раз» без выхода в меню — новая партия: считаем и её открытие, иначе доигранных выйдет больше 100%
    if (cur.ended) push({ game: cur.game, kind: 'open', title: '' });
    cur.ended = true;
    push({ game: cur.game, kind: 'end', ms });
    if (win) push({ game: cur.game, kind: 'win', ms });
    cur.t = Date.now(); // «Ещё раз» без выхода в меню — новая партия той же игры
    Track.games = (Track.games || 0) + 1;
    if (win) wantAsk = true; // спросим про сообщения бота, когда игрок вернётся на главную
  }
  let wantAsk = false;
  function maybeAsk() { if (wantAsk) { wantAsk = false; setTimeout(askWrite, 700); } }

  // ---------- вход ----------
  async function hello(extra = {}) {
    if (!on()) return;
    try {
      const r = await post('/hello', { nick: Store.d.user.nick, platform: (TG && TG.platform) || '', version: ver(), remind: !(Store.d.ui && Store.d.ui.noRemind), ...extra });
      if (r && r.ok) safe('pass', () => Rewards.serverPass(r.pass));
      if (r && r.ok) safe('starshop', () => StarShop.sync(r.shop));
      // приз за кубок драфта прошлой недели — легендарный пак, один раз
      // сервер помнит лучший счёт трофеев: если на этом устройстве меньше (откатилось со старой копии) — возвращаем
      if (r && r.ok && r.tro > Rewards.S().trophies) { const was = Rewards.S().trophies; Rewards.S().trophies = r.tro; Store.save(); Rewards.refresh(); if (typeof renderHub === 'function') safe('hub', renderHub); toast(`Трофеи восстановлены: ${was} → ${r.tro}`); }
      if (r && r.ok && r.cupWin) { const g = Store.d.cupGot || (Store.d.cupGot = []); if (!g.includes(r.cupWin)) { g.push(r.cupWin); Store.save(); setTimeout(() => Rewards.openDrop({ title: 'КУБОК ДРАФТА НЕДЕЛИ · 1 МЕСТО', minLevel: 3 }), 2500); } }
      if (r && r.ok && r.refGift && typeof Refs !== 'undefined') Refs.welcome(); // пришёл по ссылке друга — подарок один раз
      if (r && r.ok && !!r.admin !== !!Store.d.admin) { Store.d.admin = !!r.admin; Store.save(true); if (typeof App !== 'undefined') App.refresh(); }
    } catch (e) { /* нет сети */ }
  }

  // ---------- бот может писать в личку ----------
  // Один раз после первой победы спрашиваем, присылать ли новую игру недели и итоги рейтинга
  function askWrite() {
    const u = TG && TG.initDataUnsafe && TG.initDataUnsafe.user;
    const s = Store.d.ui || (Store.d.ui = {});
    if (!on() || s.askedWrite || (u && u.allows_write_to_pm) || Modal.isOpen || !TG.requestWriteAccess) return;
    s.askedWrite = true; Store.save();
    Modal.open(`<div class="ng-res"><span class="ask-ico">🔔</span><h2>Присылать новости?</h2>
        <p class="res-text">Раз в неделю бот напишет, какая новая игра вышла и кто забрал первое место в рейтинге. Без спама.</p></div>`, [
      { label: 'Да, присылать', cls: 'gold', onClick: () => {
        try { TG.requestWriteAccess((ok) => { if (ok) { hello({ writeOk: true }); toast('Готово! Бот напишет в понедельник'); } }); } catch (e) { /* старый Telegram */ }
      } },
      { label: 'Не надо', cls: 'ghost' },
    ]);
  }

  // ---------- «Нашёл ошибку» ----------
  function report() {
    if (!on()) { toast('Открой игры через бота @JacksonGamesbot, чтобы отправить сообщение'); return; }
    const last = cur ? cur.game : '';
    Modal.open(`<h2>Нашёл ошибку? 🐞</h2><p>Опиши, что случилось и что ты нажимал. Сообщение получит админ канала.</p>
      <textarea class="nick-input rep-text" id="rep-text" maxlength="1200" rows="5" placeholder="Например: в «Wordle» после третьей попытки пропала клавиатура"></textarea>`, [
      { label: 'Отправить', cls: 'gold', keepOpen: true, onClick: async () => {
        const text = ($('#rep-text').value || '').trim();
        if (text.length < 5) { toast('Напиши чуть подробнее'); return; }
        const info = [`${(TG && TG.platform) || '?'} · Telegram ${(TG && TG.version) || '?'}`, `экран: ${Screens.current}`, last && `игра: ${last}`, `версия ${ver()}`,
          `${innerWidth}×${innerHeight}`, navigator.userAgent.slice(0, 160)].filter(Boolean).join(' · ');
        try {
          const r = await post('/report', { text, info, nick: Store.d.user.nick });
          if (!r.ok) throw new Error();
          Modal.close(); toast('Спасибо! Сообщение отправлено 🙌');
        } catch (e) { toast('Не получилось отправить. Попробуй позже'); }
      } },
      { label: 'Отмена', cls: 'ghost' },
    ]);
  }

  // экран со статистикой — js/astats.js
  const admin = () => { Modal.close(); AStats.open(); };
  // отметить режим, который живёт вне списка мини-игр (карьера): текущую партию не трогает
  const mark = (game, title) => { if (typeof Online !== 'undefined' && Online.setActivity) Online.setActivity(game); push({ game, kind: 'open', title }); };

  const game = () => (cur ? cur.game : '');
  return { game, open, end, flush, hello, report, admin, mark, askWrite, maybeAsk, on };
})();
