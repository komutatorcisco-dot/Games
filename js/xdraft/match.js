// «Драфт» и «Мой состав»: матч 11 на 11 против бота, клуба или живого игрока, турнир драфта.
// Сам матч (поле, решения, пенальти) — js/match11.js, правила — js/m11eng.js. Здесь: соперник, сохранение, итог, турнир.
'use strict';

const XMatch = (() => {
  let link = null;
  // откуда матч: драфт (по умолчанию) или «Мой состав» из карточек — у каждого свой экран, состав и сохранение
  const DRAFT = { screen: 'xdraft', body: '#xd-body', st: () => XDraft.S(), form: () => XDraft.A().form, sys: () => XDraft.A().sys, xi: () => XDraft.xiOf(), back: () => { XDraft.S().match = null; Store.save(); XDraft.render(); }, title: () => `Драфт ${XDraft.A().form} · ${XDraft.SYS[XDraft.A().sys]}`, link: 'xdraft',
    onEnd: (w) => { if (typeof Rewards !== 'undefined') Rewards.onEnd(w === 'win', 'act:xdraft'); if (typeof Track !== 'undefined') Track.end(w === 'win', 'act:xdraft'); } };
  let C = DRAFT;
  const S = () => C.st();
  const BODY = () => $(C.body);
  const oppName = (m) => (m.online ? m.online.nick : m.club ? m.club : XD.BOTS[m.level].name);
  const opp = (m) => (m.online || m.club ? oppName(m) : `Бот · ${oppName(m)}`);
  // состав соперника: у онлайн-соперника приходят сами игроки (могут быть карточки не из базы драфта)
  const botXi = (m) => (m.bot.obj ? m.bot.obj : m.bot.xi.map(XDraft.P));
  // соперник — настоящий клуб: лучшие игроки клуба по позициям (кого нет — добираем из его лиги)
  // cap — потолок рейтинга игроков (ротация в турнире: в 1/8 клуб выходит слабее, в финале — почти основой)
  function clubTeam(club, pool, cap = 99) {
    const own = pool.filter((p) => p.club === club && p.r <= cap), lg = (pool.find((p) => p.club === club) || {}).lg;
    let best = null;
    Object.keys(XD.FORMATIONS).forEach((form) => {
      const taken = new Set(), xi = XD.FORMATIONS[form].slots.map((sl) => {
        const fit = (list) => list.filter((p) => !taken.has(p.name) && p.pos.includes(sl.pos)).sort((a, b) => b.r - a.r)[0];
        const p = fit(own) || fit(pool.filter((q) => q.lg === lg && q.r <= Math.min(84, cap))) || fit(pool.filter((q) => q.r <= cap)) || fit(pool);
        if (p) taken.add(p.name); return p;
      });
      const r = XD.teamRating(xi), n = xi.filter((p) => p && p.club === club).length;
      if (!best || n * 10 + r > best.n * 10 + best.r) best = { form, xi, r, n };
    });
    return best;
  }

  function use(ctx) { C = ctx || DRAFT; }
  function choose(ctx) {
    if (ctx) C = ctx;
    const cl = tourClubs(), pick3 = [[cl[0], 'easy', 'попроще'], [cl[1], 'normal', 'на равных'], [cl[3], 'hard', 'топ-клуб']];
    Modal.open('<h2>С кем играем?</h2>',
      [{ label: 'Онлайн против игрока', onClick: () => { Modal.close(); online(C); } }].concat(pick3.map(([c, lv, t]) => ({ label: `${c} · ${t}`, cls: 'ghost', onClick: () => start(lv, undefined, c) })), [{ label: 'Отмена', cls: 'ghost' }]));
  }
  const me = () => ({ form: C.form(), sys: C.sys(), xi: Match11.pack(C.xi()), name: Store.d.user.nick || 'Ты', emo: Store.d.user.emoji });
  const them = (m) => ({ form: m.bot.form, sys: m.bot.sys || C.sys(), xi: Match11.pack(botXi(m)), name: oppName(m), club: m.club || '', emo: m.online ? m.online.emo : '🤖' });

  // ---------- онлайн ----------
  function online(ctx, code, hostCb) {
    if (ctx) C = ctx;
    const my = C;
    if (!C.xi().every(Boolean)) { toast(code ? `Собери драфт до конца, потом введи код ${code} в «Онлайн-матч с игроком»` : 'Сначала собери всех 11 игроков'); return; }
    Online.open(BODY(), {
      game: 'xdraft', title: 'Онлайн-матч', join: code, host: !!hostCb, onCode: hostCb, lead: 'Твои одиннадцать против состава живого соперника. В опасный момент выбираете оба.',
      hello: () => ({ v: M11.V, form: my.form(), sys: my.sys(), xi: Match11.pack(my.xi()) }),
      back: () => my.back(),
      bot: () => { C = my; start('normal'); }, // никого онлайн — матч против бота тем же составом
      onReady: (L) => { C = my; startOnline(L); },
    });
  }
  function startOnline(L) {
    const d = L.op.data || {};
    if (d.v !== M11.V || !Match11.valid(d)) { toast(d.xi ? 'У соперника другая версия игры' : 'У соперника не собран состав'); L.close(); return C.back(); }
    link = L; S().match = { seed: L.seed, level: 'normal', club: null, online: { host: L.host, nick: L.op.nick, emo: L.op.emo }, bot: { form: d.form, sys: d.sys === 'classic' ? 'classic' : 'new', xi: d.xi.map((p) => p.name), obj: d.xi }, done: false };
    play();
  }
  function start(level, tourRound, club) {
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    const bt = club ? clubTeam(club, XDraft.pool(), tourRound !== undefined ? TOUR_CAP[tourRound] : 99) : XD.botTeam(level, XDraft.pool(), C.sys(), XD.rng(seed ^ 0x5bd1));
    S().match = { seed, level, club: club || null, bot: { form: bt.form, xi: bt.xi.map((p) => p && p.name) }, done: false };
    if (tourRound !== undefined) S().match.tour = tourRound;
    Store.save(); intro();
  }
  function resume(ctx) {
    if (ctx) C = ctx;
    const m = S().match; if (!m) return;
    if (m.online || (m.done && !m.score)) { S().match = null; Store.save(); return C.back(); } // онлайн-матч после перезапуска не восстановить
    if (m.done) return end();
    if (m.rec) play(); else intro();
  }
  function intro() {
    const m = S().match, A = M11.side(me()), t = them(m), B = M11.side(t);
    BODY().innerHTML = `<div class="xm-intro">${m.tour !== undefined ? `<div class="xt-round">${Ui.get('trophy')} Турнир драфта · ${TOUR[m.tour][1]}</div>` : ''}<div class="xm-vs"><span><b>${esc(Store.d.user.nick || 'Ты')}</b><small>${C.form()} · рейтинг ${A.rating}</small></span><i>VS</i>
      <span><b>${m.club ? `${crestImg(m.club, 's')} ` : ''}${esc(opp(m))}</b><small>${m.bot.form} · рейтинг ${B.rating}</small></span></div>
      <button class="btn gold" data-xm="go">Начать матч</button></div>`;
  }
  function play() {
    const m = S().match, ctx = C; if (!m) return; const A = me(), B = them(m), guest = m.online && !m.online.host;
    const ok = Match11.open({ me: guest ? 1 : 0, T: guest ? [B, A] : [A, B], seed: m.seed, level: m.level, rec: m.rec, link: m.online ? link : null, knock: m.tour !== undefined,
      save: (rec) => { m.rec = rec; Store.save(true); },
      leave: (on) => { C = ctx; if (on) { S().match = null; Store.save(); C.back(); } else { Store.save(); App.home(); } }, // свой матч сохранён: откроешь режим — продолжится
      end: (r) => { C = ctx; m.score = r.score; m.pens = r.pens && { a: r.pens.a.map(Boolean), b: r.pens.b.map(Boolean) }; m.st = [r.M.ch, r.M.on].map((x) => [x[r.me], x[1 - r.me]]);
        m.goals = r.M.ev.filter((e) => e.k === 'goal').map((e) => [e.min, e.s === r.me ? 0 : 1, r.M.T[e.s].xi[e.i].name]); m.rec = null; end(); } });
    if (m.online) link = null; if (!ok) { S().match = null; Store.save(); C.back(); }
  }
  function end() {
    const m = S().match, first = !m.done, [a, b] = m.score, w = a > b ? 'win' : a < b ? 'lose' : 'draw'; m.done = true; Store.save();
    if (first && C.onEnd) C.onEnd(w, m.level);
    if (m.tour !== undefined && C === DRAFT) return tourAfter(m, first);
    BODY().innerHTML = `<div class="xd-res"><div class="sb"><div class="sb-k">ФИНАЛЬНЫЙ СВИСТОК · ${esc(oppName(m).toUpperCase())}</div>
      <div class="xm-final ${w}"><b>${a}</b><i>:</i><b>${b}</b></div><div class="xd-best">${w === 'win' ? 'Победа!' : w === 'lose' ? 'Поражение' : 'Ничья'} · удары ${m.st[0].join(':')} · в створ ${m.st[1].join(':')}</div></div>
      <div class="xm-feed all">${m.goals.map(([t, s, n]) => `<div class="xm-ev ${s ? 'them' : 'us'} k-goal"><b>${t}'</b><span>${Ui.get('ball')}</span><em>${esc(n)}</em></div>`).join('') || '<p class="xm-note">Без голов</p>'}</div>
      <div class="xd-act col"><button class="btn gold" data-xm="${m.online ? 'online' : 'again'}">${m.online ? 'Ещё онлайн-матч' : 'Ещё матч'}</button><button class="btn ghost" data-xm="share">Поделиться результатом</button><button class="btn ghost" data-xm="squad">К составу</button></div></div>`;
    if (first && w === 'win' && typeof confetti === 'function') confetti();
  }
  function share() {
    const m = S().match;
    const text = `⚽ ${C.title()}\nМатч против «${oppName(m)}»: ${m.score.join(':')}\nСтарики Джексоны`;
    const url = appLink(C.link);
    try { if (TG && TG.openTelegramLink) { TG.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`); return; } } catch (e) { /* не в Telegram */ }
    if (navigator.share) navigator.share({ text, url }).catch(() => {}); else toast(text);
  }
  // ---------- турнир драфта: 4 матча, соперники сильнее с каждым раундом; ничья — пенальти ----------
  const TOUR_CAP = [82, 84, 86, 88]; // сила соперника по раундам (подобрано симуляцией: состав 84 берёт титул ~9%, 87 — ~30%)
  const TOUR = [['easy', '1/8 финала'], ['normal', 'Четвертьфинал'], ['hard', 'Полуфинал'], ['hard', 'Финал']];
  // соперники по кругам — настоящие клубы, от середняков к топам
  const TOUR_CLUBS = [['Лидс', 'Эвертон', 'Фулхэм', 'Севилья', 'Вольфсбург', 'Торино', 'Брентфорд'], ['Тоттенхэм', 'Атлетико', 'Наполи', 'Боруссия Дортмунд', 'Астон Вилла', 'Ювентус'],
    ['Бавария', 'Ливерпуль', 'Интер', 'Арсенал', 'Челси'], ['Барселона', 'Реал Мадрид', 'Манчестер Сити', 'ПСЖ']];
  const tourClubs = () => { const have = new Set(XDraft.pool().map((p) => p.club)); return TOUR_CLUBS.map((l) => { const ok = l.filter((c) => have.has(c)); return ok[(Math.random() * ok.length) | 0] || l[0]; }); };
  const PRIZE = [{ coins: 60 }, { pack: 0, coins: 40 }, { pack: 1 }, { pack: 2 }, { pack: 3, coins: 300 }]; // мячи убраны: 3D-матча нет, их негде было увидеть
  const TROPHY = [3, 8, 14, 22, 40];
  const prizeLine = (p) => [p.pack !== undefined ? ['Обычный', 'Сверхредкий', 'Эпический', 'Легендарный'][p.pack] + ' пак' : '', p.coins ? `${p.coins} монет` : '', p.ball ? `мяч «${Arena3D.BALLS[p.ball].name}»` : ''].filter(Boolean).join(' + ');
  const tourRoster = () => XDraft.xiOf().map((p) => p && p.name);
  async function tourStart() {
    C = DRAFT;
    const players = tourRoster();
    if (players.length !== 11 || players.some((n) => !n)) return toast('Сначала собери стартовый состав из 11 игроков');
    const cl = tourClubs(), initial = { round: 0, res: [], over: false, paid: false, clubs: cl };
    if (Board.ready()) {
      try {
        const r = await Board.post('/tour', { act: 'start', players, state: JSON.stringify(initial) });
        if (!r || !r.ok) return toast((r && r.error) || 'Не удалось сохранить попытку турнира. Попробуй ещё раз');
        S().tour = Object.assign({}, r.state || initial, { attempt: r.attempt, paid: !!r.claimed || !!(r.state && r.state.paid) });
        Store.save();
        if (r.locked) { toast(r.claimed ? 'Этот состав уже прошёл турнир и забрал награду' : 'Этот состав уже проходил турнир'); return tourScreen(); }
        if (S().tour.over) return tourScreen();
      } catch (e) { return toast('Нет связи с сервером: турнир не начат, попробуй ещё раз'); }
    } else {
      const key = [...players].sort().join('|'), used = Store.d.xd.tourUsed || (Store.d.xd.tourUsed = []);
      if (used.includes(key)) return toast('Этот состав уже проходил турнир. Собери новый драфт');
      used.push(key); S().tour = initial;
    }
    Store.save(); start(TOUR[S().tour.round][0], S().tour.round, S().tour.clubs[S().tour.round]);
  }
  async function syncTour() {
    const T = S().tour;
    if (!T || !T.attempt || !Board.ready()) return { ok: true, local: true };
    let r;
    try { r = await Board.post('/tour', { act: 'sync', attempt: T.attempt, state: JSON.stringify(T) }); }
    catch (e) { return { ok: false, error: 'Нет связи с сервером' }; }
    // турнир уже продвинулся на другом устройстве (или здесь старое сохранение): правда — на сервере.
    // Берём его состояние и продолжаем с него, иначе это устройство застрянет на отказе синхронизации.
    if (r && !r.ok && r.state && Array.isArray(r.state.res)) {
      S().tour = Object.assign({}, r.state, { attempt: T.attempt, paid: !!r.claimed || !!r.state.paid, starting: false, claiming: false });
      Store.save();
      toast('Турнир продолжен на другом устройстве — загружено сохранение с сервера');
      return { ok: true, adopted: true };
    }
    return r || { ok: false, error: 'Пустой ответ сервера' };
  }
  async function tourAfter(m, first) {
    const T = S().tour; if (!T) return;
    if (first && T.res.length === m.tour) {
      const n = (l) => l.filter(Boolean).length, pens = m.pens, win = pens ? n(pens.a) > n(pens.b) : m.score[0] > m.score[1];
      T.res.push({ s: m.score.slice(), pens, win });
      if (!win || m.tour === 3) T.over = true; else T.round = m.tour + 1;
      // кубок драфта недели: считаем выигранные турниры за эту неделю (уходит в таблицу на сервер)
      if (win && m.tour === 3) { const wk = Release.weekKey(), c = Store.d.cup && Store.d.cup.week === wk ? Store.d.cup : (Store.d.cup = { week: wk, wins: 0 }); c.wins++; if (typeof Board !== 'undefined') Board.submit(); }
      Store.save();
      const saved = await syncTour();
      if (!saved.ok) toast('Не удалось сохранить ход турнира — проверь интернет перед продолжением');
      if (saved.adopted) return tourScreen(); // этот матч уже сыгран на другом устройстве — показываем сохранение сервера
      if (win && typeof confetti === 'function') confetti();
      Sound.play(win ? 'goal' : 'lose');
    }
    tourScreen();
  }
  function tourScreen() {
    const T = S().tour, wins = T.res.filter((r) => r.win).length;
    const last = T.res[T.res.length - 1];
    const dots = (arr) => arr.map((x) => `<i class="${x ? 'in' : 'out'}"></i>`).join('');
    const rows = TOUR.map(([lv, name], i) => {
      const r = T.res[i], st = r ? (r.win ? 'win' : 'lose') : i === T.round && !T.over ? 'next' : 'wait';
      return `<div class="xt-r ${st}"><b>${name}</b><small>${T.clubs ? `${crestImg(T.clubs[i], 'xs')} ${esc(T.clubs[i])}` : `Бот · ${XD.BOTS[lv].name}`}</small><span>${r ? `${r.s[0]}:${r.s[1]}${r.pens ? ` <em>пен. ${r.pens.a.filter(Boolean).length}:${r.pens.b.filter(Boolean).length}</em>` : ''}` : st === 'next' ? 'следующий' : '—'}</span></div>`;
    }).join('');
    const ladder = PRIZE.map((p, i) => `<div class="xt-p ${T.over && wins === i ? 'got' : ''}"><b>${i}</b><span>${i === 4 ? 'Чемпион' : `${i} ${i === 1 ? 'победа' : i > 1 && i < 5 ? 'победы' : 'побед'}`}</span><small>${prizeLine(p)} · +${TROPHY[i]} ${Ui.get('trophy')}</small></div>`).join('');
    const head = last ? `<div class="sb"><div class="sb-k">ТУРНИР ДРАФТА · ${TOUR[T.res.length - 1][1].toUpperCase()}</div>
      <div class="xm-final ${last.win ? 'win' : 'lose'}"><b>${last.s[0]}</b><i>:</i><b>${last.s[1]}</b></div>
      ${last.pens ? `<div class="xt-pens"><span>Ты ${dots(last.pens.a)}</span><span>${esc(T.clubs ? T.clubs[T.res.length - 1] : 'Бот')} ${dots(last.pens.b)}</span></div>` : ''}
      <div class="xd-best">${T.over ? (wins === 4 ? 'Чемпион турнира!' : `Турнир окончен · побед: ${wins}`) : 'Победа! Проходишь дальше'}</div></div>` : '';
    const btn = T.over ? (T.paid ? '<button class="btn gold" data-xm="tnew">Новый драфт</button>' : '<button class="btn gold" data-xm="tprize">Забрать награду</button>') : `<button class="btn gold" data-xm="tnext">Играть: ${TOUR[T.round][1]}</button>`;
    BODY().innerHTML = `<div class="xd-res xt">${head}<div class="xt-br">${rows}</div><h3 class="gl-h">Награды за турнир</h3><div class="xt-ladder">${ladder}</div>
      <div class="xd-act col">${btn}<button class="btn ghost" data-xm="squad">К составу</button></div></div>`;
    if (T.over && wins === 4 && typeof confetti === 'function') confetti();
  }
  async function tourNext() {
    const T0 = S().tour; if (!T0 || T0.over || T0.starting) return;
    T0.starting = true;
    const saved = await syncTour();
    T0.starting = false;
    if (!saved.ok) return toast('Не удалось проверить сохранение турнира. Проверь интернет и попробуй ещё раз');
    const T = S().tour; // после синхронизации могло прийти состояние с сервера
    if (saved.adopted && T.over) return tourScreen();
    Store.save(); start(TOUR[T.round][0], T.round, T.clubs && T.clubs[T.round]);
  }
  async function tourPrize() {
    const T = S().tour; if (!T || !T.over || T.paid) return;
    if (T.claiming) return;
    T.claiming = true;
    if (Board.ready() && T.attempt) {
      try {
        const saved = await syncTour();
        if (!saved.ok) { T.claiming = false; return toast('Не удалось проверить итог турнира. Проверь интернет и попробуй ещё раз'); }
        if (saved.adopted) { tourScreen(); if (!S().tour.over || S().tour.paid) return; return tourPrize(); }
        const claim = await Board.post('/tour', { act: 'claim', attempt: T.attempt });
        if (!claim || !claim.ok) { T.claiming = false; return toast((claim && claim.error) || 'Награду пока нельзя забрать'); }
        if (!claim.granted) { T.paid = true; T.claiming = false; Store.save(); tourScreen(); return toast('Награда за этот состав уже получена'); }
      } catch (e) { T.claiming = false; return toast('Нет связи с сервером — награда не списана и её можно забрать позже'); }
    }
    const wins = T.res.filter((r) => r.win).length, p = PRIZE[wins];
    T.paid = true; T.claiming = false;
    const u = Arena3D.ballState(); if (p.ball && !u.balls.includes(p.ball)) { u.balls.push(p.ball); u.ball = p.ball; }
    const trophyGain = Rewards.addTrophies(TROPHY[wins]); Store.save();
    if (typeof Board !== 'undefined') Board.submit();
    if (p.coins) { Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(p.coins, 'event'); }
    if (p.pack !== undefined) Rewards.openDrop({ title: wins === 4 ? 'ЧЕМПИОН ТУРНИРА ДРАФТА' : `ТУРНИР ДРАФТА · ПОБЕД: ${wins}`, minLevel: p.pack });
    toast(`${trophyGain ? `+${trophyGain} трофеев` : 'У тебя максимум трофеев — 15 000'}${p.ball ? ` · новый мяч «${Arena3D.BALLS[p.ball].name}»` : ''}`);
    Rewards.refresh(); tourScreen();
  }
  const tourState = () => S().tour;

  function bind(sel = '#xd-body', ctx = DRAFT) {
    const box = $(sel); if (!box || box.dataset.xmb) return; box.dataset.xmb = 1;
    const act = { go: play, again: () => choose(), online: () => online(), share, squad: () => C.back(), tnext: tourNext, tprize: tourPrize, tnew: () => { S().tour = null; S().match = null; Store.save(); C.back(); } };
    box.addEventListener('click', (e) => { C = ctx; const b = e.target.closest('[data-xm]'); if (b && act[b.dataset.xm]) act[b.dataset.xm](); });
  }
  return { choose, start, resume, bind, use, online, clubTeam, DRAFT, tourStart, tourScreen, tourState };
})();
