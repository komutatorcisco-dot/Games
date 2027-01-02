// Онлайн против живого соперника для любого режима: случайный соперник (сервер сводит игроков одного режима)
// или комната по коду для друга. Телефоны соединяются напрямую (WebRTC через PeerJS), как в «Футбольной дуэли».
// Online.open(box, { game, title, hello, onReady, back }) рисует лобби в box; когда оба на связи —
// onReady(link): link = { host, op: { nick, emo, data }, seed, send(m), onMsg, onClose, close() }.
'use strict';

const Online = (() => {
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PRE = 'jacksongames-';
  const SHORT = { xdraft: 'xd', trumps: 'tr' }, LONG = { xd: 'xdraft', tr: 'trumps' };
  const code5 = () => Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
  const me = () => ({ nick: String(Store.d.user.nick || 'Игрок').slice(0, 16), emo: Store.d.user.emoji || '⚽' });
  const opts = () => Object.assign({ debug: 0 }, window.DUEL_PEER || {});
  let cur = null;
  let activity = 'hub', presenceTimer = null, presenceBusy = false, onlineCounts = { total: null, modes: {} };
  let presenceError = false;
  let presenceAt = 0, presenceFailures = 0, retryAt = 0;
  function paintPresence() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('#online-total, #online-switch-count, [data-presence-total]').forEach(el => {
      el.textContent = Number.isFinite(onlineCounts.total) ? onlineCounts.total.toLocaleString('ru-RU') : '—';
    });
    document.querySelectorAll('[data-presence-status]').forEach(el => {
      el.textContent = presenceError ? 'Сервер временно недоступен. Повторим позже.' : Number.isFinite(onlineCounts.total) ? 'Активные за последние 5 минут · обновление раз в 2 минуты' : 'Обновляем число игроков…';
    });
    document.querySelectorAll('[data-presence-game]').forEach((el) => {
      const n = onlineCounts.modes && onlineCounts.modes[el.dataset.presenceGame];
      el.textContent = Number.isFinite(n) ? n.toLocaleString('ru-RU') : '—';
    });
  }
  async function refreshPresence() {
    if (presenceBusy || (typeof document !== 'undefined' && document.hidden)) return;
    const now = Date.now();
    if (now < retryAt || (presenceAt && now - presenceAt < 20000)) return;
    if (!Board.ready() && !Array.from(document.querySelectorAll('[data-presence-total], #online-total')).some(el => el.getClientRects().length)) return;
    presenceAt = now;
    presenceBusy = true;
    try {
      const r = Board.ready() ? await Board.post('/presence', { act: 'heartbeat', game: activity }) : await fetch(CONFIG.api + '/presence').then(r => r.json());
      if (!r || !r.ok) throw new Error('presence');
      onlineCounts = r; presenceError = false; presenceFailures = 0; retryAt = 0;
    } catch (e) { presenceError = true; onlineCounts = {total:null,modes:{}}; retryAt = Date.now() + Math.min(900000, 120000 * 2 ** presenceFailures++); }
    finally { presenceBusy = false; paintPresence(); }
  }
  function setActivity(game) {
    // остальные режимы (карьера, мини-игры) уходят со следующим обычным пингом: лишних запросов нет
    const next = /^[a-z0-9:-]{2,40}$/.test(game || '') ? game : 'hub', L = ['duel', 'xdraft', 'trumps', 'div'], was = activity;
    if (next === activity) return;
    activity = next;
    if (next === 'hub' || L.includes(next) || L.includes(was)) refreshPresence();
  }
  function startPresence() {
    if (presenceTimer) return;
    refreshPresence();
    presenceTimer = setInterval(refreshPresence, 120000);
    document.addEventListener('visibilitychange', () => {
      // Expiry removes disconnected players; hiding/reopening no longer deletes/reinserts rows.
      if (!document.hidden) refreshPresence();
    });
    paintPresence();
  }
  // онлайн идёт через наш сервер (js/relay.js) — нужен только вход через Telegram
  function loadPeer() {
    return Relay.ready() ? Promise.resolve() : Promise.reject(new Error('Онлайн работает в Telegram через бота @JacksonGamesbot'));
  }
  const mm = (body) => Board.post('/mm', body).catch(() => ({ ok: false }));

  // закрыть всё: поиск, соединение, таймеры
  function stop() {
    if (!cur) return;
    const c = cur; cur = null;
    if (c.inviteCleanup) { c.inviteCleanup(); c.inviteCleanup = null; }
    c.alive = false; c.timers.forEach(clearTimeout); clearInterval(c.clock);
    if (c.mm) mm({ act: 'cancel', game: c.o.game });
    try { c.conn && c.conn.close(); } catch (e) { /* уже закрыто */ }
    try { c.peer && c.peer.destroy(); } catch (e) { /* уже закрыто */ }
    setActivity('hub');
  }

  function open(box, o) {
    stop();
    setActivity(o.game);
    const c = cur = { o, box, screen: Screens.current, alive: true, timers: [], peer: null, conn: null, mm: false };
    const T = (fn, ms) => { const id = setTimeout(() => c.alive && fn(), ms); c.timers.push(id); };
    let acts = {};
    box.onclick = null;
    const click = (e) => {
      if (cur !== c) return box.removeEventListener('click', click);
      const b = e.target.closest('[data-on]'); if (!b) return;
      e.stopPropagation(); Sound.play('tap');
      const f = acts[b.dataset.on]; if (f) f();
    };
    box.addEventListener('click', click, true);
    const leave = () => { stop(); box.removeEventListener('click', click, true); o.back && o.back(); };

    function menu() {
      if (cur !== c) return;
      killPeer(); clearInterval(c.clock);
      const n = onlineCounts.modes && onlineCounts.modes[o.game], tot = onlineCounts.total;
      box.innerHTML = `<div class="on-wrap on-lobby">
        <div class="on-head"><div class="on-ico">${Ui.get('bolt')}</div><h3>${esc(o.title)}</h3><p>${esc(o.lead || 'Играй против живого соперника в реальном времени.')}</p>
          <span class="on-live"><i></i>В сети: <b data-presence-total>${Number.isFinite(tot) ? tot : '—'}</b>${Number.isFinite(n) ? ` · в этом режиме: <b>${n}</b>` : ''}</span></div>
        <button class="on-card gold" data-on="rnd"><span class="on-ci">${Ui.get('users')}</span><span><b>Случайный соперник</b><small>Найдём живого игрока, а если никого нет — сыграешь с ботом</small></span><em>›</em></button>
        <div class="on-card on-friend"><span class="on-ci">${Ui.get('send')}</span><span><b>С другом</b><small>Создай комнату и отправь код или войди по коду друга</small></span>
          <div class="on-frow"><button class="btn" data-on="host">Создать комнату</button></div>
          <div class="on-join"><input id="on-code" maxlength="5" placeholder="КОД" autocomplete="off" autocapitalize="characters" inputmode="text"><button class="btn" data-on="join">Войти</button></div></div>
        <button class="btn ghost" data-on="back">Назад</button></div>`;
      acts = { rnd: random, host, back: leave, join: enter };
      refreshPresence();
    }
    const enter = () => { const v = (($('#on-code', box) || {}).value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length === 5) join(v); else toast('В коде 5 символов'); };
    function wait(text, code) {
      clearInterval(c.clock); const t0 = Date.now();
      c.clock = setInterval(() => { const el = cur === c && $('.on-clock', box); if (!el) return clearInterval(c.clock); const sec = Math.floor((Date.now() - t0) / 1000); el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }, 1000);
      box.innerHTML = `<div class="on-wrap on-wait"><div class="du-radar"><i></i><i></i><i></i><span>${o.pic || esc(me().emo)}</span></div><h3>${text}</h3><span class="on-clock">0:00</span>
        ${code ? `<div class="du-code">${code.split('').map((ch, k) => `<b style="--i:${k}">${ch}</b>`).join('')}</div>
        <button class="btn gold" data-on="invite">${Ui.get('send')} Отправить приглашение</button><button class="btn ghost" data-on="copy">Скопировать код</button>` : ''}
        ${code && o.onCode ? '<p>Вызов в чате клуба. Оставайся здесь до подключения соперника. Отмена закроет вызов.</p>' : ''}
        ${code && o.more ? o.more : ''}${o.live ? `<p class="on-tip"></p>${o.info || ''}` : ''}<button class="btn ghost" data-on="menu">Отмена</button></div>`;
      acts = { menu: () => { mmStop(); if (o.live) leave(); else menu(); } };
    }
    function fail(msg) {
      if (cur !== c) return;
      mmStop(); killPeer();
      box.innerHTML = `<div class="on-wrap"><div class="on-ico">${Ui.get('signal')}</div><h3>${esc(msg)}</h3><p>Проверь интернет и попробуй ещё раз.</p>
        <button class="btn gold" data-on="menu">Попробовать снова</button><button class="btn ghost" data-on="back">Назад</button></div>`;
      acts = { menu: o.room ? host : o.live ? random : menu, back: leave }; // дивизионы: без лобби, сразу снова поиск
    }
    function clearInvite() { if (c.inviteCleanup) { c.inviteCleanup(); c.inviteCleanup = null; } }
    function killPeer() { clearInvite(); try { c.conn && c.conn.close(); } catch (e) { /* */ } try { c.peer && c.peer.destroy(); } catch (e) { /* */ } c.conn = null; c.peer = null; }
    const mmStop = () => { if (c.mm) { c.mm = false; mm({ act: 'cancel', game: o.game }); } };

    async function random(again) {
      if (!Board.ready()) { toast('Онлайн работает в Telegram через бота @JacksonGamesbot'); if (o.live) leave(); return; }
      wait('Ищем соперника…'); if (again === true) { const tip = $('.on-tip', box); if (tip) tip.textContent = 'Тот игрок уже вышел. Ищем следующего.'; }
      try { await loadPeer(); } catch (e) { return fail(e.message); }
      if (cur !== c) return;
      const code = code5(), t0 = Date.now();
      killPeer(); c.mm = true;
      c.peer = new Relay.Peer(PRE + code, opts());
      c.peer.on('connection', (x) => { if (c.conn) { x.on('open', () => x.close()); return; } mmStop(); wire(x, true); });
      c.peer.on('error', (e) => { if (e.type === 'unavailable-id') { mmStop(); random(); } else if (!c.conn) fail('Не удалось выйти в онлайн'); });
      const poll = async () => {
        if (cur !== c || !c.mm || c.conn) return;
        const r = await mm({ act: 'find', game: o.game, code, nick: me().nick, emo: me().emo });
        if (cur !== c || !c.mm || c.conn) return;
        if (r.ok && r.role === 'join') { c.mm = false; return join(r.code, true); }
        const h = $('.on-wait h3', box); if (h) h.textContent = r.ok && r.waiting > 1 ? `Ищем соперника… ищут: ${r.waiting}` : 'Ищем соперника…';
        const ms = Date.now() - t0;
        if (o.live && ms < 300000) { // дивизионы: только живой соперник, ищем до пяти минут; после первой минуты спрашиваем сервер реже
          const tip = $('.on-tip', box); if (tip && ms > 12000) tip.textContent = 'Пока никого. Не закрывай поиск: игрокам в меню придёт приглашение.';
          T(poll, ms < 60000 ? 3000 : 8000); return;
        }
        if (o.live || ms > 12000) { // 21.11: не две минуты, а 12 секунд — дальше сразу бот, если он есть у режима
          mmStop(); killPeer();
          box.innerHTML = `<div class="on-wrap on-nobody"><div class="on-ico">${Ui.get('users')}</div><h3>Сейчас никого нет онлайн</h3>
            ${o.bot ? '<p>Сыграем с ботом — начнётся через <b class="on-cd">3</b></p><button class="btn gold" data-on="bot">Играть с ботом</button>' : o.live ? '<p>Зайди чуть позже или поищи ещё.</p>' : '<p>Позови друга — отправь ему код комнаты.</p>'}
            <button class="btn ${o.live ? 'gold' : ''}" data-on="rnd">Искать ещё</button>${o.live ? '' : `<button class="btn" data-on="host">${Ui.get('send')} Позвать друга</button>`}<button class="btn ghost" data-on="menu">Назад</button></div>`;
          let n = 3; const go = () => { clearInterval(c.clock); stop(); o.bot && o.bot(); };
          acts = { rnd: () => { clearInterval(c.clock); random(); }, host: () => { clearInterval(c.clock); host(); }, menu: () => { clearInterval(c.clock); if (o.live) leave(); else menu(); }, bot: go };
          if (o.bot) { clearInterval(c.clock); c.clock = setInterval(() => { n--; const el = cur === c && $('.on-cd', box); if (!el) return clearInterval(c.clock); el.textContent = n; if (n <= 0) go(); }, 1000); }
          return;
        }
        T(poll, 3000);
      };
      c.peer.on('open', poll);
    }
    async function host() {
      wait('Создаём комнату…');
      try { await loadPeer(); } catch (e) { return fail(e.message); }
      if (cur !== c) return;
      const code = code5();
      killPeer();
      c.peer = new Relay.Peer(PRE + code, opts());
      c.peer.on('open', () => {
        wait('Ждём друга…', code);
        if (o.onCode) {
          const advertisedPeer = c.peer;
          Promise.resolve().then(() => o.onCode(code)).then(clean => {
            if (typeof clean !== 'function') return;
            if (cur === c && c.peer === advertisedPeer && !c.conn) c.inviteCleanup = clean; else clean();
          }).catch(() => { if (cur === c && c.peer === advertisedPeer) fail('Не удалось отправить вызов в клуб'); });
        }
        acts.invite = () => Duel.share(`o_${SHORT[o.game] || o.game}_${code}`, `⚡ ${o.text || `${o.title} — сыграем онлайн!`} Код комнаты: ${code}`);
        if (o.more) { acts.join = enter; acts.pc = () => { leave(); Squad.play(); }; }
        acts.copy = () => { try { navigator.clipboard.writeText(code).then(() => toast('Код скопирован')); } catch (e) { toast(code); } };
      });
      c.peer.on('disconnected', () => { clearInvite(); if (cur === c && !c.conn) fail('Соединение с комнатой потеряно — создай новый вызов'); });
      c.peer.on('close', clearInvite);
      c.peer.on('connection', (x) => { if (c.conn) { x.on('open', () => x.close()); return; } wire(x, true); });
      c.peer.on('error', (e) => { if (e.type === 'unavailable-id') host(); else if (!c.conn) fail('Не удалось создать комнату'); });
    }
    // auto — соперника нашёл сервер: если он успел уйти, не ругаемся, а ищем следующего
    async function join(code, auto) {
      const miss = (text) => { if (cur !== c) return; if (auto && (c.again = (c.again | 0) + 1) < 6) { killPeer(); return random(true); } fail(text); };
      wait(auto ? 'Соперник найден' : `Подключаемся к ${code}…`);
      try { await loadPeer(); } catch (e) { return fail(e.message); }
      if (cur !== c) return;
      killPeer();
      c.peer = new Relay.Peer(opts());
      c.peer.on('open', () => wire(c.peer.connect(PRE + code, { reliable: true }), false));
      c.peer.on('error', (e) => miss(e.type === 'peer-unavailable' ? 'Комната не найдена — проверь код' : e.type === 'room-full' ? 'В комнате уже двое' : 'Не удалось подключиться'));
      const P0 = c.peer; T(() => { if (c.peer === P0 && (!c.conn || !c.conn.open)) miss('Не удалось подключиться'); }, auto ? 9000 : 20000);
    }
    // рукопожатие: оба шлют hi {nick, emo, data}; хозяин отвечает go {seed}; дальше — сообщения режима
    function wire(x, isHost) {
      c.conn = x;
      let link = null, op = null;
      const send = (m, lazy) => { try { x.open && x.send(m, lazy); } catch (e) { /* соединение пропало */ } };
      x.on('open', () => { clearInvite(); send({ t: 'hi', ...me(), data: o.hello ? o.hello() : null }); });
      x.on('close', () => { if (c.conn !== x) return; c.conn = null; if (link) { if (link.onClose) link.onClose(); } else fail('Соединение закрыто'); });
      x.on('error', () => {});
      const ready = (seed) => {
        box.removeEventListener('click', click, true); clearInterval(c.clock);
        link = { host: isHost, op, seed, send, onMsg: null, onClose: null, close: () => { if (cur === c) stop(); } };
        const buf = []; link.onMsg = (m) => buf.push(m); // сообщения за время заставки не теряем
        Sound.play('whistle'); haptic('ok');
        const m = me();
        if (o.vs) box.innerHTML = o.vs(op); else box.innerHTML = `<div class="on-wrap on-found"><small>Соперник найден</small><div class="on-vs"><span><i>${esc(m.emo)}</i><b>${esc(m.nick)}</b></span><em>VS</em><span><i>${esc(op.emo)}</i><button class="on-nk" data-social-room="${esc(x.peer)}">${esc(op.nick)}</button></span></div></div>`;
        setTimeout(() => {
          if (cur !== c || !c.conn) return;
          link.onMsg = null; o.onReady(link);
          if (link.onMsg) buf.forEach((x) => link.onMsg(x));
        }, o.vs ? 3200 : 1300);
      };
      x.on('data', (m) => {
        if (!m || typeof m !== 'object') return;
        if (link) { if (link.onMsg) link.onMsg(m); return; }
        if (m.t === 'hi') {
          op = { nick: String(m.nick || 'Соперник').replace(/[<>]/g, '').slice(0, 16), emo: String(m.emo || '⚽').slice(0, 4), data: m.data };
          if (isHost) { const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0; send({ t: 'go', seed }); ready(seed); }
        } else if (m.t === 'go' && !isHost && op) ready(m.seed >>> 0);
      });
    }

    if (o.join) join(o.join); else if (o.host) host(); else if (o.auto === 'rnd') random(); else menu();
  }

  // ссылка-приглашение o_xd_CODE / o_tr_CODE
  function deep(param) {
    const m = /^o_([a-z]+)_([A-Z0-9]{5})$/.exec(param || ''); if (!m) return false;
    const game = LONG[m[1]] || m[1];
    if (game === 'xdraft' && typeof XMatch !== 'undefined') { Promise.resolve(XDraft.open()).then(() => XMatch.online(XMatch.DRAFT, m[2])); return true; }
    if (game === 'fr') { Friendly.open(m[2]); return true; }
    if (game === 'trumps') { NG.open('trumps', { online: m[2] }); return true; }
    return false;
  }
  // Плашка «Игрок ищет соперника»: пока ты в меню, раз в 20 с спрашиваем сервер, ищет ли кто-то матч прямо сейчас.
  // Нажал «Играть» — сразу встаёшь в поиск этого режима и попадаешь к нему. Отказался — этот режим молчит 3 минуты.
  const SEEK_TITLE = { duel: 'Футбольная дуэль', trumps: 'Козыри', xdraft: 'Драфт', div: 'Дивизионы' };
  let seekTimer = null, seekMuted = {}, seekBar = null, seekFast = 0;
  function seekHide() { clearTimeout(seekFast); if (seekBar) { seekBar.remove(); seekBar = null; } }
  // пока плашка на экране, проверяем чаще: ушёл соперник — плашка исчезает, а не висит впустую
  const seekKeep = (onPlay) => { clearTimeout(seekFast); seekFast = setTimeout(() => seekTick(onPlay), 9000); };
  async function seekTick(onPlay) {
    const idle = ['hub', 'profile', 'shop', 'rewards', 'board'].includes(Screens.current) && !document.hidden && !cur && !Modal.isOpen;
    if (!Board.ready() || !idle) return seekHide();
    const r = await mm({ act: 'peek' });
    if (!r || !r.ok) return seekHide();
    const now = Date.now(), game = ['div', 'xdraft'].find((g) => r.waiting && r.waiting[g] > 0 && !(seekMuted[g] > now));
    if (!game) return seekHide();
    if (seekBar && seekBar.dataset.game === game) return seekKeep(onPlay);
    seekHide();
    seekBar = document.createElement('div'); seekBar.className = 'seek-bar'; seekBar.dataset.game = game;
    seekBar.innerHTML = `<span class="seek-dot"></span><span><b>Игрок ищет соперника</b><small>${SEEK_TITLE[game]} · онлайн</small></span><button class="btn gold" data-seek="go">Играть</button><button class="seek-x" data-seek="x" aria-label="Скрыть">✕</button>`;
    seekBar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-seek]'); if (!b) return;
      seekMuted[game] = Date.now() + (b.dataset.seek === 'x' ? 180000 : 30000); seekHide();
      if (b.dataset.seek === 'go') { Sound.play('tap'); onPlay(game); }
    });
    document.body.appendChild(seekBar); seekKeep(onPlay);
    haptic('pop');
  }
  function watch(onPlay) { if (seekTimer) return; seekTimer = setInterval(() => seekTick(onPlay), 60000); setTimeout(() => seekTick(onPlay), 6000); }

  return { open, stop, deep, startPresence, watch, seekHide, setActivity, refreshPresence, paintPresence, counts: () => onlineCounts, leaveScreen: id => { if (cur && cur.screen !== id) stop(); if (id === 'hub') setActivity('hub'); if (!['hub', 'profile', 'shop', 'rewards', 'board'].includes(id)) seekHide(); } };
})();
