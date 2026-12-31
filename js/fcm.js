// Новый вид игры «как FC Mobile» (макет, 27.10; только тестовая версия, только лёжа).
// Своя оболочка во весь экран: сверху профиль и валюта, в центре раздел, снизу меню
// «Команда · События · Играть · Задания · Магазин». Ничего не листается под кнопками Telegram — листается
// только содержимое раздела. Кнопки открывают уже существующие игры и покупки (data-act, data-coinpack, data-ss),
// поэтому прогресс, награды и цены не меняются. Событие «Николас Джексон» — макет: награды подключим позже
// с проверкой на сервере.
'use strict';

const FCM = (() => {
  const UI = () => Store.d.ui || (Store.d.ui = {});
  // старого вида больше нет (28.10): новый всегда; старая главная остаётся только для вертикального экрана
  const on = () => true;
  // старые разделы с живой логикой (таблица канала, ИПК, клуб) показываются внутри нового меню: их содержимое (#…-body)
  // переносится в новую оболочку, шапка и нижнее меню — новые; старое нижнее меню и старые экраны не видны
  const HOST = { board: ['board-body', 'Таблица канала'], sbc: ['sbc-body', 'Испытания'], myclub: ['club-body', 'Клуб'] };
  const park = () => Object.entries(HOST).forEach(([id, [bid]]) => { const n = document.getElementById(bid), sec = document.getElementById(id); if (n && sec && root && root.contains(n)) sec.appendChild(n); });
  let tab = 'start', sub = { quests: 'day', store: 'top', events: 'car', modes: 'hub' };
  let lastPlace = ''; // положение камеры при прошлой расстановке карточек
  let focusI = -1; // игрок, на которого наехала камера в «Команде»
  let bg3 = null; // 3D-стадион за меню (Arena3D.backdrop), null — нет WebGL или ещё грузится

  const TABS = [
    ['team', 'Команда', 'squad'], ['events', 'События', 'daily'], ['play', 'Играть', 'qplay'], ['quests', 'Задания', 'quests'], ['store', 'Магазин', 'shop'],
  ];
  // Свой набор значков в духе FC Mobile (27.10): белые заливки, одна толщина, вместо разнородных картинок-эмодзи
  const IC = {
    team: '<path d="M8.2 3 3 6.1l2.1 5 2-1V21h9.8V10.1l2 1L21 6.1 15.8 3c-.6 1.6-2 2.6-3.8 2.6S8.8 4.6 8.2 3z"/>',
    events: '<path fill-rule="evenodd" d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zM5 9v10h14V9zm7 1 1.4 2.9 3.1.4-2.3 2.2.6 3.1L12 17l-2.8 1.6.6-3.1-2.3-2.2 3.1-.4z"/>',
    home: '<path d="M12 3 2.5 11h2.8v9h5.4v-6h2.6v6h5.4v-9h2.8z"/>',
    play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z"/>',
    quests: '<path fill-rule="evenodd" d="M9 2h6a1 1 0 0 1 1 1v1h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V3a1 1 0 0 1 1-1zm1 2v2h4V4zm5.6 6.2-5 5-2.3-2.3-1.5 1.5 3.8 3.8 6.5-6.5z"/>',
    store: '<path d="M2 3h3.1l.8 2.5H21l-2.3 8a2 2 0 0 1-1.9 1.5H9.3l.5 1.5H19V18.5H8.3a1 1 0 0 1-1-.7L4 5H2z"/><circle cx="9" cy="21" r="1.6"/><circle cx="17" cy="21" r="1.6"/>',
    daily: '<circle cx="10" cy="7.5" r="4"/><path d="M2 21c0-4.4 3.6-7.5 8-7.5 1.8 0 3.4.5 4.7 1.4-.4.8-.7 1.7-.7 2.6 0 1.3.4 2.5 1.2 3.5z"/><path d="M19.2 13.2c1.6 0 2.8 1 2.8 2.4 0 1-.6 1.6-1.4 2.1-.4.3-.6.5-.6 1v.3h-1.7v-.4c0-1 .5-1.5 1.1-1.9.5-.3.8-.6.8-1 0-.5-.4-.9-1-.9s-1.1.4-1.2 1l-1.6-.3c.3-1.4 1.3-2.3 2.8-2.3zm-.9 7.3h1.8V22h-1.8z"/>',
    online: '<path d="M13.5 2 4 13.5h6.2L9 22l10-12.2h-6.3z"/>',
    cards: '<path d="M8.5 3.5h9a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zm4.5 4.8-1 2.3-2.4.2 1.8 1.6-.5 2.4 2.1-1.3 2.1 1.3-.5-2.4 1.8-1.6-2.4-.2z"/><path d="M4.5 6.5v11a3 3 0 0 0 1 2.2V6.5z" opacity=".6"/>',
    gift: '<path d="M4 11h7v10H5a1 1 0 0 1-1-1zm9 0h7v9a1 1 0 0 1-1 1h-6zM3 7h18v3H3zm8.1-1.2C9.6 5.6 7 5 7 3.6 7 2.7 7.7 2 8.6 2c1.6 0 2.6 2.2 2.9 3.8zm1.8 0c.3-1.6 1.3-3.8 2.9-3.8.9 0 1.6.7 1.6 1.6 0 1.4-2.6 2-4.5 2.2z"/>',
    target: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>',
    puzzle: '<path d="M10 2.5a2.5 2.5 0 0 1 2.5 2.5V6H17a1 1 0 0 1 1 1v4.5h1a2.5 2.5 0 0 1 0 5h-1V21a1 1 0 0 1-1 1h-4.5v-1.2a2.5 2.5 0 0 0-5 0V22H3a1 1 0 0 1-1-1v-4.5h1.2a2.5 2.5 0 0 0 0-5H2V7a1 1 0 0 1 1-1h4.5V5A2.5 2.5 0 0 1 10 2.5z"/>',
    bolt: '<path d="M13.5 2 4 13.5h6.2L9 22l10-12.2h-6.3z"/>',
    timer: '<path fill-rule="evenodd" d="M9 1h6v2H9zm3 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 2.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM11 8h2v5.2l3.4 2-1 1.7L11 14.3z"/>',
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3h1.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5v-9A1.5 1.5 0 0 1 5.5 10H7zm2.5 0h5V7a2.5 2.5 0 0 0-5 0v3z"/>',
    story: '<path d="M3 5.500C5.500 4 8.500 4 11 5.500V20c-2.500-1.500-5.500-1.500-8 0zm10 0c2.500-1.500 5.500-1.500 8 0V20c-2.500-1.500-5.500-1.500-8 0z"/>',
    modes: '<path d="M7.500 7h9A5.500 5.500 0 0 1 22 12.500c0 3-1 5.500-3 5.500-1.500 0-2.500-1.500-3.500-3h-7C7.500 16.500 6.500 18 5 18c-2 0-3-2.500-3-5.500A5.500 5.500 0 0 1 7.500 7zM7 9.500v1.750H5.250v1.500H7v1.750h1.500v-1.750h1.750v-1.500H8.500V9.500zm8.500 0a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zm2.500 2.600a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z"/>',
    match: '<path fill-rule="evenodd" d="M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v3h2.500v6H4v3h7v-3.200a3 3 0 0 1 0-5.600V6zm9 0v3.200a3 3 0 0 1 0 5.600V18h7v-3h-2.500V9H20V6z"/>',
    coll: '<path d="M9 3h9.500A1.500 1.500 0 0 1 20 4.500v13a1.500 1.500 0 0 1-1.500 1.500H9a1.500 1.500 0 0 1-1.500-1.500v-13A1.500 1.500 0 0 1 9 3zM4 7h1.800v12.200c0 .8.700 1.500 1.500 1.500H16V21a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 4 21z"/>',
    star: '<path d="m12 2 3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.6l-6.1 3.2L7.1 14l-5-4.8 6.9-.9z"/>',
  };
  const ico = (k, cls = '') => `<svg class="fm-ic ${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${IC[k] || IC.star}</svg>`;
  const coin = '<i class="coin"></i>';
  const cup = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3h12v2h3v3a5 5 0 0 1-4.6 5A6 6 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A6 6 0 0 1 7.6 13 5 5 0 0 1 3 8V5h3zm0 4H5v1a3 3 0 0 0 1.4 2.5A8 8 0 0 1 6 8zm12 0v1a8 8 0 0 1-.4 2.5A3 3 0 0 0 19 8V7z"/></svg>';
  const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z"/></svg>';
  const trophies = () => (typeof Release !== 'undefined' && Release.trophies ? Release.trophies() : (Rewards.S().trophies || 0));

  // ---------- верх ----------
  function top() {
    if (OFFAPP) return tab === 'start' ? '<header class="fm-top"><span class="oa-logo"><img src="img/brand/mark-lime.png" alt="">Джексоны</span></header>' : `<header class="fm-top"><button class="fm-back" data-fm-tab="start" aria-label="Назад">‹</button><b class="fm-title">${TITLE[tab] || ''}</b></header>`;
    const u = Store.d.user || {}, title = tab === 'play' || tab === 'start' ? '' : tab === 'quests' && sub.quests === 'road' ? 'Путь трофеев' : TITLE[tab] || (HOST[tab] ? HOST[tab][1] : '');
    return `<header class="fm-top">
      ${title ? `<button class="fm-back" ${HOST[tab] ? 'data-fm-hback' : `data-fm-tab="${BACK[tab] || 'play'}"`} aria-label="Назад">‹</button><b class="fm-title">${title}</b>`
        : `${tab === 'play' ? '<button class="fm-back" data-fm-tab="start" aria-label="Выбор режима">‹</button>' : ''}<button class="fm-me" data-act="profile"><span class="fm-ava">${esc(u.emoji || '⚽')}</span><span class="fm-who"><b>${esc(u.nick || 'Игрок')}</b></span></button>`}
      <i class="fm-sp"></i>
      ${typeof Lime !== 'undefined' ? `<span class="fm-cur fm-lime" title="Лаймовые очки прокачки">${Lime.ico()}<b class="lime-count">${Lime.n()}</b></span>` : ''}
      <span class="fm-cur">${coin}<b class="coin-count">${Store.d.coins || 0}</b></span>
      <span class="fm-cur fm-tr">${cup}<b>${trophies()}</b></span>
      ${!title && typeof Music !== 'undefined' && Music.btn ? Music.btn() : ''}
    </header>`;
  }
  // меню снизу — ровная полоса из 4 разделов, как в FC (большая «Играть» — плитка на главной)
  // меню снизу: Команда · События · [Главная] · Задания · Магазин — главная по центру, как кнопка «домой»
  // 22.12 (решение пользователя): три режима — своими вкладками: «Клуб» (состав, матчи, коллекция, рынок) · «История» ·
  // Главная · «Мини-игры» · «Магазин». Задания, события и лига — значками на главной.
  const TITLE = { team: 'Состав', match: 'Матчи', div: 'Дивизионы', coll: 'Коллекция', market: 'Рынок', story: 'История', modes: 'Мини-игры', events: 'События', quests: 'Задания', store: 'Магазин', league: 'Лига канала', career: 'Карьера' };
  const BACK = { div: 'match', market: 'coll', story: 'start', modes: 'start' };
  const GROUP = { team: 'team', match: 'match', div: 'match', coll: 'coll', market: 'coll', sbc: 'team', play: 'play', events: 'play', quests: 'play', league: 'play', board: 'play', store: 'store' };
  // 26.12 (по слову пользователя, как выбор режима в FIFA): вход — экран «start» с режимами. «Моя команда» — онлайн со своим
  // меню снизу; карьера, история и мини-игры живут отдельно, без нижнего меню, «‹» ведёт обратно к выбору.
  const SOLO = new Set(['start', 'story', 'modes']);
  const CLUB = [['coll', 'Коллекция'], ['market', 'Рынок']];
  const dvPrize = () => { try { return !!Division.S().prize; } catch (e) { return false; } };
  function clubNav() { if (!ECON.market.on || GROUP[tab] !== 'coll') return ''; const on = tab;
    return `<div class="fm-clubnav">${CLUB.map(([id, t]) => `<button class="${id === on ? 'on' : ''}" data-fm-tab="${id}">${t}${id === 'match' && dvPrize() ? '<em class="fm-dot"></em>' : ''}</button>`).join('')}</div>`; }
  // подарки, которые ждут открытия: злые мячи
  const balls = () => { const R = typeof Rewards !== 'undefined' ? Rewards : null; return [['angry', 'Злой мяч', R && R.angryN ? R.angryN() : 0, 'angry-360.webp?v=a2'], ['waitpacks', 'Твои паки', R && R.packsN ? R.packsN() : 0, `fp${R && R.packsN && R.packsN() ? Math.max(...R.waiting()) : 1}-360.webp?v=f1`]]; };
  const pkImg = (lv, w = 160) => `<img class="pk9" src="img/packs/fp${lv}-${w}.webp?v=f1" alt="${['Обычный', 'Сверхредкий', 'Эпический', 'Легендарный', 'Джексон!!'][lv]} пак" loading="lazy">`;
  function nav() {
    if (SOLO.has(tab)) return '';
    const L = [['team', 'Состав'], ['match', 'Матчи'], ['play', 'Главная'], ['coll', 'Карточки'], ['store', 'Магазин']], g = GROUP[tab] || 'play';
    const dot = { match: dvPrize, play: () => questsReady() || claimAny() || (typeof ClubPath !== 'undefined' && ClubPath.ready()), store: () => (typeof Wheel !== 'undefined' && Wheel.ready()) || balls().some((x) => x[2]) };
    return `${clubNav()}<nav class="fm-nav">${L.map(([id, t]) => `<button class="fm-tab ${id === g ? 'on' : ''} ${id === 'store' ? 'shop' : ''} ${id === 'play' ? 'home' : ''}" data-fm-tab="${id}">${ico(id === 'play' ? 'home' : id, 'fm-ti')}<b>${t}</b>${dot[id] && dot[id]() ? '<em class="fm-dot"></em>' : ''}</button>`).join('')}</nav>`;
  }

  // ---------- Играть (главная) ----------
  const MODES = [
    { id: 'draft', t: 'Драфт', d: 'Собери состав из случайных карточек и пройди турнир', act: 'xdraft', ico: 'img/fcm/player-stand.webp', cls: 'blue' },
    { id: 'mgr', t: 'Товарищеский', d: 'Матч «Моим составом» против клуба или друга', ico: 'img/fcm/mode-mgr.webp?v=3', cls: 'dark' },
  ];
  // Главная как в FC Mobile (28.10): слева столбик плиток, в центре большой баннер со слайдами, справа карточка
  // предложения, под ней «Клуб» (ОБЩ) и «Играть». Режимы — на отдельной странице «Играть» (modes()).
  const SLIDES = [
    { k: 'car', small: 'Карьера', t: 'Путь клуба', d: 'Главы с заданиями во всех режимах — жетоны и паки', btn: 'Играть главу', go: 'data-fm-car', img: 'img/fcm/mode-mgr.webp?v=3' },
    { k: 'jg', small: 'Особое событие', t: 'Николас Джексон', d: 'Пройди путь главы — особая карточка 84', btn: 'Перейти сейчас', go: 'data-fm-tab="events"' },
  ];
  let slideI = 0, slideT = 0;
  // карточка паков на главной: сначала все три, потом по одному — обычный, редкий, эпический, легендарный, «Джексон!!»
  const PKS = [{ lv: [1, 3, 4], t: 'Все паки' }, { lv: [0], t: 'Обычный' }, { lv: [1], t: 'Сверхредкий' }, { lv: [2], t: 'Эпический' }, { lv: [3], t: 'Легендарный' }, { lv: [4], t: 'Джексон!!' }];
  let pkI = 0;
  // Главная как в FC Mobile (28.10, по скриншоту пользователя): слева 3 маленькие плитки, в центре баннер без рамки —
  // картинка лежит прямо на стадионе и растворяется по краям, золотая кнопка; справа карточка предложения, «Клуб» и «Играть».
  // главный баннер (3.11): что делать сейчас — глава «Испытания Джексона», прогресс и одна кнопка
  function homeHero(jg) {
    let ch = { id: 1, t: 'Дворовая команда', col: '#7fe0a0' }, done = 0, all = 7, ready = 0;
    try { const S0 = ClubPath.S(), c = ClubPath.CH[Math.min(S0.ch, ClubPath.CH.length) - 1]; ch = c; all = c.tasks.length; done = Object.keys(S0.tok).filter((k) => k.startsWith(c.id + ':')).length; ready = ClubPath.ready(); } catch (e) { /* без карьеры */ }
    return `<button class="fm-sl jg on" data-i="0" data-fm-car>
        <span class="fm-sl-art">${jg ? `<span class="fm-sl-card">${Cards.html(jg, { w: 150 })}</span>` : ''}</span>
        <span class="fm-sl-t"><small>Путь клуба · глава ${ch.id}</small><b>${esc(ch.t)}</b>
          <span class="fm-hb"><span class="fm-bar"><i style="width:${Math.max(3, Math.round(100 * done / all))}%"></i></span><u>${done}/${all}</u></span>
          <i class="fm-sl-go">${ready ? 'Забрать награду' : done ? 'Продолжить' : 'Начать главу'}</i></span></button>`;
  }
  // ---- дивизионы (5.11, js/division.js) ----
  const carLabel = () => { try { const S0 = ClubPath.S(), c = ClubPath.CH[Math.min(S0.ch, ClubPath.CH.length) - 1]; return `Глава ${c.id} · ${c.t}`; } catch (e) { return 'Сюжет и задания'; } };
  // значок дивизиона (21.11) — 3D-рендер из tools/art/divs.html: щит из металла ступени, номер, звёзды, лавры, корона
  const dvImg = (i, big) => `img/div/d${Math.max(0, Math.min(9, i))}-${big ? 384 : 192}.webp?v=4`;
  const dvBadge = (i, big) => `<span class="dvb2 ${big ? 'big' : ''}"><i class="dvb2-glow t-${Division.tier(i)}"></i><img src="${dvImg(i, big)}" alt="${esc(Division.name(i))}"></span>`;
  const dvBar = () => { const D = Division, s = D.week(), i = D.idx(), nx = D.START[i + 1]; return { s, i, nx, pct: nx ? Math.max(3, Math.round(100 * (s.pts - D.START[i]) / (nx - D.START[i]))) : 100 }; };
  function divHero() {
    const { s, i, nx, pct } = dvBar();
    return `<button class="fm-sl dvh on" data-i="0" data-fm-tab="div">
        <span class="dvh-art">${dvBadge(i, true)}</span>
        <span class="fm-sl-t"><small>Дивизионы</small><b>${esc(Division.name(i))}</b>
          <span class="fm-hb"><span class="fm-bar"><i style="width:${pct}%"></i></span><u>${nx ? `${s.pts}/${nx}` : s.pts}</u></span>
          <i class="fm-sl-go">${s.prize ? 'Забрать награду недели' : 'Играть матч'}</i></span></button>`;
  }
  // ---- лига канала (22.11): твоё место крупно, сосед сверху (сколько до него) и снизу, награды за места, таблица недели ----
  function leagueView() {
    const D = typeof League !== 'undefined' ? League.data : null;
    if (typeof League !== 'undefined') League.load(false, () => { if (tab === 'league') render(); });
    const M = ['🥇', '🥈', '🥉'], F = (v) => Number(v || 0).toLocaleString('ru-RU');
    const prizes = ECON.league.places.map(([a, b, z]) => `<span class="lg-pz ${a <= 3 ? 'p' + a : ''}"><b>${a === b ? (M[a - 1] || a) : `${a}–${b}`}</b><span class="lg-rw" aria-label="${esc(League.prizeText(z))}">${z.packs ? `<i class="pks">${z.packs.map((lv) => pkImg(lv)).join('')}</i>` : ''}${z.lime ? `<i>${Lime.ico()}${z.lime}</i>` : ''}${z.coins ? `<i>${coin}${F(z.coins)}</i>` : ''}</span></span>`).join('');
    if (!D) return `<div class="lg"><div class="lg-empty">${typeof League !== 'undefined' && League.ready() ? 'Загружаем таблицу…' : 'Лига работает в Telegram: открой игру через бота @JacksonGamesbot'}</div><h3 class="lg-t">Награды недели</h3><div class="lg-pzs">${prizes}</div></div>`;
    const me = D.me, nx = D.above, bl = D.below;
    const meBox = me ? `<div class="lg-me"><small>Твоё место</small><b class="lg-pl">${me.place <= 3 ? M[me.place - 1] : ''}${me.place}</b><em>${F(me.score)} ${cup} за неделю</em>
        ${nx ? `<div class="lg-nb up"><small>До ${me.place - 1}-го места</small><b>+${F(nx.score - me.score + 1)} ${cup}</b><span>${esc(nx.emoji || '⚽')} ${esc(nx.nick)} · ${F(nx.score)}</span></div>` : '<div class="lg-nb up top"><b>Ты первый! Держись</b></div>'}
        ${bl ? `<div class="lg-nb dn"><small>За тобой</small><span>${esc(bl.emoji || '⚽')} ${esc(bl.nick)} · ${F(bl.score)}</span></div>` : ''}
        <button class="fm-btn gold lg-go" data-dv-play>Играть матч</button></div>`
      : `<div class="lg-me none"><small>Ты ещё не в лиге</small><b class="lg-pl">—</b><em>Выиграй матч в дивизионах — трофеи за неделю поставят тебя в таблицу</em><button class="fm-btn gold lg-go" data-dv-play>Играть матч</button></div>`;
    const prize = D.prize ? `<div class="lg-prize"><span><small>Прошлая неделя</small><b>${D.prize.place}-е место · ${F(D.prize.score)} ${cup}</b><em>${League.prizeText(League.prizeFor(D.prize.place) || {})}</em></span><button class="fm-btn gold" data-lg-claim>Забрать</button></div>` : '';
    const rows = D.rows.length ? D.rows.map((x, i) => `<div class="lg-r ${x.me ? 'me' : ''} ${i < 3 ? 'p' + (i + 1) : ''}"><b>${i < 3 ? M[i] : i + 1}</b><span>${esc(x.emoji || '⚽')}</span><i>${esc(x.nick)}</i><em>${F(x.score)}</em></div>`).join('')
      : '<p class="fm-none">На этой неделе ещё никто не набрал трофеев — стань первым!</p>';
    const last = D.last && D.last.rows.length ? `<div class="lg-last"><small>Победители прошлой недели</small>${D.last.rows.slice(0, 3).map((x) => `<span>${M[x.place - 1]} ${esc(x.nick)}</span>`).join('')}${Store.d.admin ? '<button class="fm-btn sm" data-lg-post>Текст для канала</button>' : ''}</div>` : '';
    return `<div class="lg">
      <div class="lg-l">${prize}${meBox}</div>
      <div class="lg-c">
        <div class="lg-h"><span><b>Неделя</b><small>Трофеи за матчи в дивизионах · ${D.total} ${plural(D.total, 'игрок', 'игрока', 'игроков')}</small></span><span class="lg-tm">${ico('timer')}<span><small>Итоги через</small><b>${left(D.weekEnd - Date.now())}</b></span></span></div>
        <h3 class="lg-t">Награды недели</h3><div class="lg-pzs">${prizes}</div>
        <div class="lg-rows">${rows}</div>${last}
      </div></div>`;
  }
  function leaguePost() {
    const t = League.postText(); if (!t) return toast('Итогов прошлой недели пока нет');
    const el = document.createElement('div'); el.className = 'fm-sheet fm-prof';
    el.innerHTML = `<div class="fm-prf"><b class="lg-pt">Итоги недели — текст для канала</b><textarea class="lg-ta" readonly>${esc(t)}</textarea><button class="fm-btn gold" data-lg-copy>Скопировать</button><button class="fm-sh-x" aria-label="Закрыть">✕</button></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.fm-sh-x')) return close();
      if (e.target.closest('[data-lg-copy]')) { const ta = el.querySelector('textarea'); ta.select(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Скопировано — вставь в канал'), () => { document.execCommand('copy'); toast('Скопировано'); }); }
    });
  }
  // 23.11: повышение — старый щит трескается и улетает, новый влетает с вращением и вспышкой
  function promoFx(i) {
    const el = document.createElement('div'); el.className = 'promo';
    el.innerHTML = `<i class="promo-rays"></i><img class="promo-old" src="${dvImg(Math.max(0, i - 1), true)}" alt=""><img class="promo-new" src="${dvImg(i, true)}" alt=""><b>${esc(Division.name(i))}</b><small>Новый дивизион</small>`;
    document.body.appendChild(el); Sound.play('whistle'); haptic('ok');
    setTimeout(() => { if (typeof confetti === 'function') confetti(); Sound.play('goal'); }, 900);
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    el.addEventListener('click', close); setTimeout(close, 3600);
  }
  function divView() {
    const D = Division, { s, i, nx, pct } = dvBar(), L = s.last && !s.last.seen ? s.last : null;
    if (L) { s.last.seen = true; Store.save(); if (L.up) setTimeout(() => promoFx(L.i), 300); }
    const K = typeof Eco !== 'undefined' && Eco.on() ? Eco.K() : 1, [a, lime, cn] = D.WEEK[s.wbest];
    // 31.12: сверху свой дивизион, очки и награда недели паками; ниже все дивизионы с их наградами
    const prize = (k) => { const [L9, lm, c9] = D.WEEK[k]; return `<span class="dz-pk">${L9.map((lv) => pkImg(lv)).join('')}</span><span class="dz-cn"><i>${Lime.ico()}${lm}</i><i>${coin}${String(Math.round(c9 * K)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}</i></span>`; };
    const all = s.w + s.dr + s.l, wEnd = qLeft('week');
    const road = D.START.map((st0, k) => `<div class="dz-r ${k === i ? 'on' : k < i ? 'done' : ''}" data-k="${k}"><img class="dz-i" src="${dvImg(k)}" alt="" loading="lazy"><span class="dz-n"><b>${k >= 9 ? 'Элита' : 'Дивизион ' + D.num(k)}</b><small>${k === i ? 'Ты здесь' : k < i ? 'Пройден' : `с ${st0} очков`}</small></span>${prize(k)}</div>`).reverse().join('');
    return `<div class="dz">
      <div class="dz-l">${L ? `<div class="dv-res ${L.res}"><b>${L.res === 'win' ? 'Победа' : L.res === 'draw' ? 'Ничья' : 'Поражение'} ${L.score[0]}:${L.score[1]}</b><span>${L.dp >= 0 ? '+' : ''}${L.dp} очков${L.coins ? ` · +${L.coins} монет` : ''}${L.tro ? ` · +${L.tro} ${cup}` : ''}${L.up ? ' · <u>Новый дивизион!</u>' : ''}</span></div>` : ''}
      <section class="dz-h">
        <div class="dz-t">${dvBadge(i, true)}<span><b>${esc(D.name(i))}</b><span class="hm-bar"><i style="width:${pct}%"></i></span><em>${nx ? `${s.pts} / ${nx} очков` : `${s.pts} очков`}</em></span></div>
        ${s.prize ? `<button class="dz-g" data-dv-week><span class="dz-pk">${D.WEEK[s.prize.i][0].map((lv) => pkImg(lv)).join('')}</span><b>Забрать награду прошлой недели</b></button>`
          : `<div class="dz-w"><span><b>Награда недели</b><small>через ${left(wEnd)}</small></span>${prize(s.wbest)}</div>`}
        <div class="dz-b"><button class="fm-btn" data-dv-team>Состав</button><button class="fm-btn gold" data-dv-play>Играть</button></div>
        <p>Победа +30 очков, ничья +10, поражение −15.${all ? ` Сыграно ${all}: ${s.w} побед, ${s.dr} ничьих, ${s.l} поражений.` : ''}</p>
      </section></div>
      <div class="dz-all"><h3>Награды по дивизионам</h3>${road}</div></div>`;
  }
  // ---- главная (21.11, проще): слева крупный 3D-значок дивизиона, название, полоса очков и одна большая «Играть»;
  // снизу (25.12): подсказка «Дальше», карточка дивизиона с «Играть», плитки «История», «Карьера», «Драфт»; мини-игры — на нижней полосе.
  // Рынок, пак дня, злой мяч — в «Магазине», игрок дня и карьера — в «Событиях», пропуск и путь трофеев — в «Заданиях»
  // (на вкладках внизу точка, когда там есть что забрать) ----
  // одна подсказка «что дальше»: сначала то, что можно забрать, потом пустые места в составе, потом задание главы
  function nextStep(D) {
    let empty = 0; try { empty = Squad.S().xi.filter((k) => !k).length; } catch (e) { empty = 0; }
    const ball = balls().find((x) => x[2]); let x = null, cp = null; try { cp = ClubPath.next(); } catch (e) { cp = null; }
    if (D && D.s.prize) x = ['Забери награду недели', 'div'];
    else if (ball) x = [ball[0] === 'waitpacks' ? 'Открой свои паки' : `${ball[1]} ждёт: открой`, 'store'];
    else if (empty) x = [empty > 10 ? 'Собери свой состав' : `В составе ${empty} ${plural(empty, 'пустое место', 'пустых места', 'пустых мест')}`, 'team'];
        else if (typeof ClubPath !== 'undefined' && ClubPath.ready()) x = ['Забери награду главы', 'events'];
    else if (cp) x = [cp.t + (cp.n > 1 && !cp.ovr ? ` · ${cp.p} из ${cp.n}` : ''), 'events'];
    return x ? `<button class="hnx" ${x[1] === 'events' ? 'data-fm-car' : `data-fm-tab="${x[1]}"`}><small>Дальше</small><b>${esc(x[0])}</b><i>›</i></button>` : '';
  }
  // ---------- выбор режима ----------
  function start() {
    let D = null, C3 = [], ov = 0; try { D = dvBar(); } catch (e) { D = null; }
    const RT = (c) => (typeof Lime !== 'undefined' ? Lime.r(c) : c.r);
    try { C3 = Squad.S().xi.map((k) => k && Cards.get(k)).filter(Boolean).sort((a, b) => RT(b) - RT(a)); ov = C3.length === 11 ? Math.round(C3.reduce((a, c) => a + RT(c), 0) / 11) : 0; } catch (e) { C3 = []; }
    const fan = [C3[1], C3[0] || Cards.get('JG:nicolas-jackson'), C3[2]].filter(Boolean), cs = Store.d.cc && Store.d.cc.v === 2 ? Store.d.cc : null, cr = (t, w) => (typeof CMode !== 'undefined' ? CMode.crest(t, w) : '');
    const hot = questsReady() || claimAny() || dvPrize() || balls().some((x) => x[2]) || (typeof ClubPath !== 'undefined' && ClubPath.ready());
    const ch = typeof Story !== 'undefined' ? Story.chapter() : 1, G = ['guess', 'quiz', 'pz'].map((c) => shelfGames(c)[0]).concat(shelfGames('duo')[0]).filter(Boolean).map((g) => gImg(g.key)).filter(Boolean).slice(0, 4);
    if (OFFAPP) return JGApp.home(cr, G);
    return `<div class="st"><h3>Онлайн</h3>
      <button class="st-c on" data-fm-tab="play"><span class="st-fan">${fan.map((c) => `<i>${Cards.html(c, { w: 118 })}</i>`).join('')}</span><span class="st-t"><b>Моя команда</b><small>${D ? esc(Division.name(D.i)) : 'Дивизионы'}${ov ? `, состав ${ov}` : ''}</small></span>${hot ? '<em class="fm-dot"></em>' : ''}</button>
      <h3>Одиночная игра</h3>
      <button class="st-c car" data-fm-tab="career"><span class="st-cr">${cs ? cr(cs.club, 104) : cr('Барселона', 62) + cr('Черноморец', 80) + cr('Реал Мадрид', 62)}</span><span class="st-t"><b>Карьера</b><small>${cs ? `${esc(cs.club)}, сезон ${cs.season}` : 'Стань тренером клуба'}</small></span></button>
      <div class="st-2"><button class="st-c sto" data-fm-tab="story"><img class="bg" src="img/story/ch${ch}.webp?v=1" alt=""><img class="jx" src="img/story/jac.webp?v=1" alt=""><span class="st-t"><b>История</b><small>Глава ${ch}</small></span></button>
      <button class="st-c mg" data-fm-tab="modes"><span class="st-gi">${G.map((x) => `<img src="${x}" alt="">`).join('')}</span><span class="st-t"><b>Мини-игры</b><small>${typeof Daily !== 'undefined' && !Daily.state().done ? 'Угадай игрока дня' : 'Одному и с другом'}</small></span></button></div>${typeof Donate !== 'undefined' ? Donate.strip() : ''}</div>`;
  }
  function play() {
    const jg = Cards.get('JG:nicolas-jackson');
    let D = null; try { D = dvBar(); } catch (e) { D = null; }
    // лига канала: место недели (последнее известное) и «награда ждёт»
    if (typeof League !== 'undefined') League.load(false, () => { if (tab === 'play') render(); });
    const LD = typeof League !== 'undefined' ? League.data : null, lgP = LD && LD.me ? LD.me.place : 0, lgPrize = !!(LD && LD.prize);
    // 31.12: одна главная карточка с дивизионом и лучшими игроками, ниже «Сегодня»: что нового и сколько сделано. 3D-игрока на главной больше нет
    const RT = (c) => (typeof Lime !== 'undefined' ? Lime.r(c) : c.r); let best = [], full = 0;
    try { best = Squad.S().xi.map((k) => k && Cards.get(k)).filter(Boolean); full = best.length === 11 ? Math.round(best.reduce((a, c) => a + RT(c), 0) / 11) : 0; best.sort((a, b) => RT(b) - RT(a)); } catch (e) { best = []; }
    const fan = [best[1], best[0] || jg, best[2]].filter(Boolean);
    let q = [], P9 = null; try { q = Rewards.questSync().list; } catch (e) { q = []; }
    try { const p = Rewards.passSync(), lv = Rewards.passLevel(), max = Rewards.PASS_LEVELS, st = Rewards.PASS_STEP, n = Rewards.passReady().length, big = Rewards.PASS.findIndex(([f, pr], k) => k >= lv && (f.pack >= 2 || f.key)); P9 = { lv, n, pct: lv >= max ? 100 : Math.round(100 * (p.xp - lv * st) / st), max, big }; } catch (e) { P9 = null; }
    const sb = typeof SBC !== 'undefined' && SBC.today ? SBC.today() : null, qd = q.filter((x) => x.done).length, qr = q.some((x) => x.done && !x.got), dayL = typeof Release !== 'undefined' ? left(Release.dayEnd() - Date.now()) : '';
    const row = (attr, ic, t, d, st, hot) => `<button class="o1-r" ${attr}><i class="${ic[0]}">${ic[1]}</i><span><b>${t}</b><small>${esc(d)}</small></span><em class="${hot ? 'hot' : ''}">${st}</em></button>`;
    const bigR = P9 && P9.big >= 0 ? Rewards.PASS[P9.big][0] : null;
    return `<div class="o1">
      <section class="o1-m hmp"><button class="o1-t" data-fm-tab="div">${dvBadge(D ? D.i : 0, true)}<span><b>${D ? esc(Division.name(D.i)) : 'Дивизионы'}</b>${D ? `<span class="hm-bar"><i style="width:${D.pct}%"></i></span><em>${D.nx ? `${D.s.pts} / ${D.nx} очков` : `${D.s.pts} очков`}</em>` : ''}</span></button>
        <button class="o1-f" data-fm-tab="team" aria-label="Состав">${fan.map((c) => `<i>${Cards.html(c, { w: 96 })}</i>`).join('')}${full ? `<u>${full}</u>` : ''}</button>
        <button class="fm-btn gold o1-go" data-dv-play>Играть</button></section>
      ${nextStep(D)}
      ${P9 ? `<button class="o1-p" data-fm-sub="quests:pass"><i>${P9.lv}</i><span><b>Пропуск сезона</b><span class="hm-bar"><i style="width:${P9.pct}%"></i></span></span>${P9.n ? `<em>Забрать ${P9.n}</em>` : bigR ? `<small>на ${P9.big + 1} уровне</small>${bigR.pack !== undefined ? pkImg(bigR.pack) : Cards.get(bigR.key) ? `<span class="o1-pc">${Cards.html(Cards.get(bigR.key), { w: 34 })}</span>` : ''}` : ''}</button>` : ''}
      <section class="o1-d"><h3>Сегодня<small>новое через ${dayL}</small></h3>
        ${typeof WeekCh !== 'undefined' ? row('data-act="week"', ['w', '🏆'], 'Испытание недели', WeekCh.sub(), WeekCh.fresh ? 'Новое' : '›', WeekCh.fresh) : ''}
        ${sb ? row('data-act="sbc"', ['s', '<img src="img/games/sbc.webp" alt="">'], 'Собери состав', 'Сдай карточки, получи пак', `${sb.n} из ${sb.all}`) : ''}
        ${q.length ? row('data-fm-sub="quests:day"', ['q', ico('quests')], 'Задания', 'Очки для пропуска', qr ? 'Забрать' : `${qd} из ${q.length}`, qr) : ''}</section>
      <div class="o1-g">${[['data-act="xdraft"', '<img src="img/fcm/plate-draft.webp?v=2" alt="">', 'Драфт', 0], ['data-fm-mode="mgr"', '<img src="img/fcm/poster-eleven.webp?v=1" alt="">', 'Дружеский', 0], ['data-fm-tab="events"', ico('events'), 'Путь', typeof ClubPath !== 'undefined' && ClubPath.ready()], ['data-fm-tab="league"', cup, lgP ? `Лига: ${lgP}` : 'Лига', lgPrize]].map(([a, im, t, hot]) => `<button ${a}><i>${im}</i><b>${t}</b>${hot ? '<em class="fm-dot"></em>' : ''}</button>`).join('')}</div></div>`;
  }
  // страница «Играть»: все режимы плитками (как раньше на главной)
  // «Играть» (3.11): все игры по полкам слева, как режимы в FC Mobile. Футбол — плитками, остальное — сеткой с картинками.
  const SHELF = [
    ['fb', 'Футбол', null],
    ['guess', 'Угадай', ['ng:wordle', 'act:guess-career', 'act:career', 'act:club', 'act:nation', 'ng:whoami', 'ng:lineup', 'ng:treble', 'ng:false9', 'ng:context', 'ng:linkup', 'ng:top10']],
    ['quiz', 'Викторины', ['act:transfer', 'act:hl', 'act:fc', 'act:value', 'ng:replay', 'ng:score', 'ng:numhist', 'ng:timemachine', 'ng:connect', 'ng:rank', 'ng:vs100', 'ng:darts', 'ng:bingo']],
    ['cards', 'Карточные', ['act:xdraft', 'act:sbc', 'act:auction-bot', 'ng:trumps', 'act:pick-solo', 'act:pick-bot', 'act:ttt', 'act:b2b', 'act:pass-levels']],
    ['pz', 'Головоломки', 'pz:'],
    ['duo', 'С другом', ['ng:duel', 'act:pick-duo', 'act:guess-duel', 'act:career-duel', 'act:ttt-duo', 'act:auction-duo']],
  ];
  const GIMG = new Set('auction career-duel career club fc flood g2048 guess-duel guess hl memory nation ng-bingo ng-box2box ng-connect ng-context ng-darts ng-draft ng-duel ng-false9 ng-lineup ng-linkup ng-numhist ng-rank ng-replay ng-score ng-timemachine ng-top10 ng-treble ng-trumps ng-vs100 ng-whoami ng-wordle pass pick-duo pick pipes popit sbc slide sort transfer ttt-duo ttt value words'.split(' '));
  const gImg = (k) => { const [t, n] = k.split(':'); const c = t === 'ng' ? 'ng-' + n : n, alt = { 'auction-bot': 'auction', 'auction-duo': 'auction', 'pick-solo': 'pick', 'pick-bot': 'pick', 'guess-career': 'guess', 'pass-levels': 'pass', xdraft: 'ng-draft', b2b: 'ng-box2box' }[n];
    const f = GIMG.has(c) ? c : alt && GIMG.has(alt) ? alt : null; return f ? `img/games/${f}.webp` : ''; };
  const NEEDNET = new Set(['act:xdraft', 'act:sbc', 'ng:duel', 'ng:draft', 'act:duel-live', 'act:duel-link', 'act:duel-hot']); // без интернета или без карточек клуба не играются
  function shelfGames(id) {
    const S0 = SHELF.find((x) => x[0] === id); if (!S0 || !S0[2] || typeof Home === 'undefined' || !Home.catalog) return [];
    const cat = Home.catalog(), all = [...cat.values()].filter((g) => !OFFAPP || !NEEDNET.has(g.key));
    const used = new Set(SHELF.flatMap((x) => (Array.isArray(x[2]) ? x[2] : [])));
    if (S0[2] === 'pz:') return all.filter((g) => g.key.startsWith('pz:'));
    const list = S0[2].map((k) => cat.get(k)).filter((g) => g && all.includes(g));
    if (id === 'quiz') all.forEach((g) => { if (!used.has(g.key) && !g.key.startsWith('pz:')) list.push(g); }); // новые игры без полки — в викторины
    return list;
  }
  // 22.11: все мини-игры по порядку открываются за трофеи — первые 6 сразу, дальше каждая следующая +150 трофеев
  function allGames() { const seen = new Set(), out = []; ['guess', 'quiz', 'cards', 'pz', 'duo'].forEach((id) => shelfGames(id).forEach((g) => { if (!seen.has(g.key)) { seen.add(g.key); out.push(g); } })); return out; }
  const gNeed = (i) => (i < 6 ? 0 : (i - 5) * 150);
  function gameTile(g, i, cls) { const need = gNeed(i), lk = trophies() < need, im = gImg(g.key);
    return `<button class="${cls} ${lk ? 'locked' : ''}" ${lk ? `data-fm-lock="${need}"` : gAttr(g)}>${im ? `<img src="${im}" alt="" loading="lazy">` : `<i class="fm-gm-i">${ico('play')}</i>`}<b>${esc(g.title)}</b>${lk ? `<em class="gm-lk">${lock}<span>${need}</span></em>` : ''}</button>`; }
  const gAttr = (g) => Object.entries(g.data || {}).map(([k, v]) => `data-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}="${esc(v)}"`).join(' ');
  // «Играть» как в FC Mobile (3.11): слева крупно — испытание «Джексона» (карьера), справа лента больших плашек режимов;
  // плашка футбола запускает режим, плашка разделов (Угадай, Викторины…) открывает его игры. Назад — снова сюда.
  const PLATES = [
    { go: 'data-act="week"', t: 'Испытание недели', get d() { return typeof WeekCh !== 'undefined' ? WeekCh.sub() : ''; }, fc: ['Мохамед Салах', 'Педри'], c: '#7fb4ff' },
    { go: 'data-xm9="week"', t: 'Викенд-лига', get d() { return XModes.weekSub(); }, fc: ['Джуд Беллингем', 'Родри'], c: '#c6ff3d' },
    { go: 'data-act="auction-bot"', t: 'Аукцион', d: 'Против бота, трёх ботов или друга', fc: ['Эрлинг Холанд', 'Ламин Ямаль'], c: '#ffd23c' },
    { go: 'data-fm-mode="hero"', t: 'Голевой момент', d: 'Новое · рисуй пас пальцем', img: 'img/fcm/poster-hero.webp?v=1', c: '#ffd23c' },
    { go: 'data-act="xdraft"', t: 'Драфт', d: 'Шесть видов, турнир и серии', img: 'img/fcm/plate-draft.webp?v=2', c: '#b98bff' },
    { go: 'data-fm-mode="mgr"', t: 'Товарищеский', d: 'Матч против клуба или друга', img: 'img/fcm/poster-mgr.webp?v=1', c: '#ffd23c' },
    { go: 'data-xm9="hist"', t: 'Перепиши историю', d: 'Великие матчи с переломной минуты', fc: ['Стивен Джеррард', 'Дидье Дрогба'], c: '#7fe0a0' },
    { go: 'data-xm9="pen"', t: 'Пенальти', d: 'Сколько серий подряд выиграешь', img: 'img/fcm/ball-net.webp?v=1', c: '#56d4ff' },
    { go: 'data-fm-sub="modes:guess"', t: 'Угадай', d: 'Wordle, клубы, карьеры', cat: 'guess', c: '#56d4ff' },
    { go: 'data-fm-sub="modes:quiz"', t: 'Викторины', d: 'Дороже, трансферы, счёт', cat: 'quiz', c: '#ff9f43' },
    { go: 'data-fm-sub="modes:cards"', t: 'Карточные', d: 'Козыри, аукцион, ИПК', cat: 'cards', c: '#ff4f66' },
    { go: 'data-fm-sub="modes:duo"', t: 'С другом', d: 'Дуэли и онлайн', cat: 'duo', c: '#7fe0a0' },
    { go: 'data-fm-sub="modes:pz"', t: 'Головоломки', d: '2048, пятнашки, поп-ит', cat: 'pz', c: '#c59bff' },
  ];
  function plate(x) {
    const art = x.fc ? `<span class="fm-pl-x9">${x.fc.map((n) => { const c = Cards.all().find((k) => k.name === n); return c && c.face ? `<img src="${FreshFaces.on() ? FreshFaces.url(c.face, 240) : faceSrc(c.face)}" alt="">` : ''; }).join('')}</span>` : x.img ? `<img class="fm-pl-img${/poster-/.test(x.img) ? ' full' : ''}" src="${x.img}" alt="" loading="lazy" style="--z:${x.z || 1}">`
      : `<span class="fm-pl-icons">${shelfGames(x.cat).slice(0, 4).map((g) => { const im = gImg(g.key); return im ? `<img src="${im}" alt="" loading="lazy">` : ''; }).join('')}</span>`;
    const n = x.cat ? shelfGames(x.cat).length : 0;
    return `<button class="fm-plate" ${x.go} style="--pc:${x.c}"><i class="fm-pl-glow"></i>${art}<span class="fm-pl-t"><b>${x.t}</b><small>${x.d}${n ? ` · ${n} игр` : ''}</small></span></button>`;
  }
  function playHero() {
    let ch = { id: 1, t: 'Дворовая команда', col: '#7fe0a0' }, done = 0, all = 7;
    try { const S0 = ClubPath.S(), c = ClubPath.CH[Math.min(S0.ch, ClubPath.CH.length) - 1]; ch = c; all = c.tasks.length; done = Object.keys(S0.tok).filter((k) => k.startsWith(c.id + ':')).length; } catch (e) { /* без карьеры */ }
    const jg = Cards.get('JG:nicolas-jackson');
    return `<button class="fm-phero" data-fm-car style="--pc:${ch.col}">
      <i class="fm-pl-glow"></i><span class="fm-ph-card">${jg ? Cards.html(jg, { w: 108 }) : ''}</span>
      <span class="fm-ph-t"><small>Испытание Джексона · глава ${ch.id}</small><b>${esc(ch.t)}</b>
        <span class="fm-bar"><i style="width:${Math.round(100 * done / all)}%"></i></span><em>${done}/${all} заданий · в конце — карточка Джексона 84</em>
        <i class="fm-ph-go">Играть главу ›</i></span></button>`;
  }
  // «Мини-игры» (22.12): все игры одним экраном, как раньше: сверху «С другом», ниже полки; все открыты без трофеев
  const GSEC = [['duo', 'С другом'], ['guess', 'Угадай'], ['quiz', 'Викторины'], ['cards', 'Карточные'], ['pz', 'Головоломки']]; if (OFFAPP) { GSEC.push(GSEC.shift()); GSEC[4][1] = 'Вдвоём на одном телефоне'; }
  // короткие названия на плитках: полное — в шапке игры
  const GN = { 'ng:wordle': 'Wordle', 'act:guess-career': 'Футболист', 'act:career': 'Карьера', 'act:club': 'Клуб', 'act:nation': 'Сборная', 'ng:false9': 'Ложная 9', 'ng:context': 'Тепло-холодно', 'act:transfer': 'Куда ушёл?', 'act:hl': 'Дороже — дешевле', 'act:fc': 'Рейтинг FC', 'act:value': 'Кто дороже?',
    'ng:replay': 'Повтор гола', 'ng:numhist': 'Номера', 'ng:timemachine': 'Машина времени', 'act:pick-solo': 'Кто легенда?', 'act:pick-bot': 'Этот или тот', 'act:ttt': 'Тики-така', 'act:b2b': 'Box2Box', 'act:pass-levels': 'Пас в ворота', 'pz:sort': 'Сортировка', 'pz:flood': 'Перекрась', 'pz:g2048': '2048',
    'ng:duel': 'Викторина', 'act:pick-duo': 'Этот или тот', 'act:guess-duel': 'Футболист', 'act:career-duel': 'Карьера', 'act:ttt-duo': 'Тики-така', 'act:auction-duo': 'Аукцион' };
  function modes() {
    const tile = (g) => { const im = gImg(g.key); return `<button class="gx-t" ${gAttr(g)} aria-label="${esc(g.title)}">${im ? `<img src="${im}" alt="" loading="lazy">` : `<i>${ico('modes')}</i>`}<b>${esc(GN[g.key] || g.title)}</b></button>`; };
    const D9 = !OFFAPP && typeof Daily !== 'undefined' ? Daily.state() : null, day = D9 ? `<button class="gx-day ${D9.done ? 'done' : ''}" data-act="dly"><i>?</i><span><b>Игрок дня</b><small>${D9.done ? `${D9.won ? 'Сегодня угадано' : 'Сегодня не вышло'}, новый завтра` : D9.begun ? 'Ты ещё не закончил' : 'Один футболист на всех, новый каждый день'}</small></span><em>${D9.done ? 'Итог' : 'Угадать'}</em></button>` : '';
    return `<div class="gx">${day}<div class="gx-r">${GSEC.map(([id, t]) => `<button class="${id}" data-gx="${id}"><b>${t}</b></button>`).join('')}</div>${GSEC.map(([id, t]) => { const L = shelfGames(id); return L.length ? `<section class="gx-s ${id}" id="gx-${id}"><h3>${t}<small>${L.length}</small></h3><div class="gx-g">${L.map(tile).join('')}</div></section>` : ''; }).join('')}</div>`;
  }
  // «Клуб → Матчи»: дивизион крупно, ниже остальные футбольные режимы
  function match() {
    let D = null; try { D = dvBar(); } catch (e) { D = null; }
    return `<div class="mt">${D ? `<section class="mt-dv"><button class="mt-em" data-fm-tab="div" aria-label="Дивизионы">${dvBadge(D.i, true)}</button><div><b>${esc(Division.name(D.i))}</b><span class="hm-bar"><i style="width:${D.pct}%"></i></span><em>${D.nx ? `${D.s.pts} / ${D.nx}` : `${D.s.pts}`} очков</em></div>
        ${D.s.prize ? '<button class="fm-btn gold mt-pr" data-fm-tab="div">Забрать награду недели</button>' : ''}<button class="fm-btn" data-fm-tab="div">Дивизионы</button><button class="fm-btn gold" data-dv-play>Играть</button></section>` : ''}
      <div class="fm-plates">${PLATES.filter((x) => !x.cat && !/hero/.test(x.go)).map(plate).join('')}</div></div>`;
  }
  function slideTo(i) {
    if (!root) return; slideI = (i + SLIDES.length) % SLIDES.length;
    root.querySelectorAll('.fm-sl').forEach((el) => el.classList.toggle('on', +el.dataset.i === slideI));
    root.querySelectorAll('[data-fm-slide]').forEach((el) => el.classList.toggle('on', +el.dataset.fmSlide === slideI));
  }
  // «Играть» в задании карьеры: футбол, игра, раздел меню или матч «Моим составом»
  function carGo(g) {
    if (!g) return;
    if (g.fb) return Division.play();
    if (g.tab) { tab = g.tab; return render(); }
    if (g.act === 'squad-match') return Squad.play();
    if (g.ng && typeof NG !== 'undefined') return NG.open(g.ng);
    if (g.act) { const b = document.createElement('button'); b.dataset.act = g.act; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }
  }
  function startMode(id) {
    if (id === 'mgr') return Squad.play();
    if (id === 'hero') { Story.sync(); return App.openStory(Story.cur()); }
    Division.play();
  }

  // ---------- Команда ----------
  // Есть 3D-фон — карточки стоят на настоящем газоне (позиции считает Arena3D.project), слева панель как в FC.
  // Нет WebGL — плоское поле, как раньше.
  function teamData() {
    const s = Squad.S(), F = XD.FORMATIONS[s.form], cards = s.xi.map((k) => (k && Cards.get(k) ? Cards.get(k) : null)), have = cards.filter(Boolean);
    const ovr = have.length ? Math.round(have.reduce((a, c) => a + (typeof Lime !== 'undefined' ? Lime.r(c) : c.r), 0) / have.length) : 0; // с прокачкой
    const own = (Store.d.cards && Store.d.cards.own) || {}, owned = Object.keys(own).filter((k) => (Cards.spare ? Cards.spare(k) > 0 : own[k] > 0) && Cards.get(k)).length; // только свои ключи, не вся база
    return { s, F, cards, have, ovr, owned };
  }
  // рейтинг команды (5.11): объёмный жетон — металл по уровню, кольцо прогресса до 99, блик
  const OVT = (o) => (o >= 85 ? ['elite', 'Элита'] : o >= 78 ? ['gold', 'Золото'] : o >= 68 ? ['silver', 'Серебро'] : ['bronze', 'Бронза']);
  const ovrBadge = (o, sm = false) => { const [t] = OVT(o), p = Math.max(4, Math.min(100, Math.round(((o - 45) / 54) * 100)));
    return `<span class="ov3 t-${t} ${sm ? 'sm' : ''}" style="--p:${p}"><i class="ov3-ring"></i><span class="ov3-in"><b>${o}</b><small>ОБЩ</small></span><i class="ov3-sh"></i></span>`; };
  function team() {
    const { s, F, cards, have, ovr, owned } = teamData(), u = Store.d.user || {};
    const panel = `<div class="fm-tside">
        <div class="fm-club ov3w">${ovr ? `${ovrBadge(ovr)}<span class="ov3-t"><small>Рейтинг команды</small><b class="t-${OVT(ovr)[0]}">${OVT(ovr)[1]}</b><em>${ovr < 99 ? `до ${ovr + 1}: прокачай игроков` : 'максимум'}</em></span>` : '<span class="fm-club-hint">Поставь игроков — появится рейтинг команды</span>'}</div>
        <div class="fm-stats"><span><small>Схема</small><b>${esc(s.form)}</b></span><span><small>Химия</small><b>${Squad.info ? Squad.info().chem : '—'}</b></span><span><small>Состав</small><b>${have.length}/11</b></span></div>
        <button class="fm-btn gold" data-fm-auto>Лучший состав</button>
        <button class="fm-btn" data-act="collection">Коллекция</button>
        <button class="fm-btn" data-act="sbc">Испытания</button>
      </div>`;
    if (bg3) return `<div class="fm-team is3d ${focusI >= 0 && cards[focusI] ? 'focus' : ''} ${swapI >= 0 ? 'swapping' : ''}">${panel}${swapBar()}${focusI >= 0 && cards[focusI] ? pinfo(cards[focusI], F.slots[focusI]) : ''}<div class="fm-cards">${F.slots.map((sl, i) => { const c = cards[i];
      return `<button class="fm-slot3 ${c ? 'on' : ''} ${i === focusI ? 'sel' : ''}" ${c ? `data-fm-pl="${i}"` : `data-fm-empty="${i}"`} data-i="${i}">${c ? Cards.html(c, { w: 64 }) : '<i>+</i>'}<em>${esc(XD.RU[sl.pos] || sl.pos)}</em></button>`; }).join('')}</div></div>`;
    // поле лёжа: атака вправо — вертикальная координата схемы становится горизонтальной
    return `<div class="fm-team">
      <div class="fm-pitch"><i class="fm-pl"></i>${F.slots.map((sl, i) => { const c = cards[i];
        return `<span class="fm-slot ${c ? 'on' : ''}" style="left:${100 - sl.y}%;top:${sl.x}%">${c ? Cards.html(c, { w: 46 }) : `<i>+</i><small>${esc(XD.RU[sl.pos] || sl.pos)}</small>`}</span>`; }).join('')}</div>
      ${panel}
    </div>`;
  }
  // точка схемы → точка поля (поле вдоль X, атака от камеры)
  const slotWorld = (sl, W, H) => [-W / 2 + 21 + ((93 - sl.y) / 77) * W * 0.47, ((sl.x - 50) / 100) * H * 0.86];
  // панель игрока при наезде камеры: цифры карточки, замена, листание по составу
  function pinfo(c, sl) {
    const gk = sl.pos === 'GK', N = gk ? ['НЫР', 'РУК', 'УДР', 'РЕА', 'СКР', 'ПОЗ'] : ['СКР', 'УДР', 'ПАС', 'ДРБ', 'ЗАЩ', 'ФИЗ'], st = (Cards.stats ? Cards.stats(c) : c.st) || Array(6).fill(c.r);
    return `<div class="fm-pinfo">
      <div class="fm-pi-h"><b class="fm-pi-r">${typeof Lime !== 'undefined' ? Lime.r(c) : c.r}</b><span><b>${esc(c.name)}</b><small>${esc(XD.RU[sl.pos] || sl.pos)} · ${esc(c.club || c.series || '')}</small><small>${esc(c.flag || '')} ${esc(c.nat || '')}${c.lg ? ' · ' + esc(c.lg) : ''}</small></span></div>
      <div class="fm-pi-st">${N.map((n, i) => `<span><small>${n}</small><i><u style="width:${Math.max(4, Math.min(100, st[i]))}%" class="${st[i] >= 85 ? 'hi' : st[i] >= 70 ? 'mid' : 'lo'}"></u></i><b>${st[i]}</b></span>`).join('')}</div>
      <div class="fm-pi-btn"><button class="fm-btn" data-fm-step="-1" aria-label="Предыдущий">‹</button><button class="fm-btn gold" data-fm-swap>Заменить</button><button class="fm-btn" data-fm-step="1" aria-label="Следующий">›</button></div>
      <button class="fm-pi-x" data-fm-unfocus>Весь состав</button>
    </div>`;
  }
  function focusOn(i) {
    const s = Squad.S(), F = XD.FORMATIONS[s.form];
    swapI = -1;
    if (i < 0 || !F.slots[i] || !Cards.get(s.xi[i])) { focusI = -1; if (bg3) bg3.unfocus(); render(); return; }
    focusI = i; const [x, z] = slotWorld(F.slots[i], bg3.W, bg3.H); bg3.focus(x, z); render();
  }
  // замена игрока как в FC: снизу выезжает лента подходящих карточек, нажатие — карточка встаёт на место
  let swapI = -1, swapQ = '';
  function swapBar() {
    if (swapI < 0) return '';
    const sl = XD.FORMATIONS[Squad.S().form].slots[swapI], q = swapQ.trim().toLowerCase();
    const L = Squad.candidates(swapI).filter((x) => !q || x.c.name.toLowerCase().includes(q) || (x.c.club || '').toLowerCase().includes(q)).slice(0, 40);
    const cur = Squad.S().xi[swapI];
    return `<div class="fm-swap"><header><b>${esc(XD.RU[sl.pos] || sl.pos)} · выбери игрока</b><input class="fm-swq" type="search" placeholder="Поиск" value="${esc(swapQ)}" autocomplete="off">${cur ? '<button class="fm-btn sm" data-fm-rm>Убрать</button>' : ''}<button class="fm-sh-x" data-fm-swx aria-label="Закрыть">✕</button></header>
      <div class="fm-swl">${L.length ? L.map((x) => `<button class="fm-swc ${x.fit ? '' : 'off'} ${x.c.key === cur ? 'sel' : ''}" data-fm-pick="${esc(x.c.key)}">${Cards.html(x.c, { w: 70 })}${x.fit ? '' : '<em>не его позиция</em>'}</button>`).join('') : '<p class="fm-none">Нет свободных карточек — открывай паки в Магазине</p>'}</div></div>`;
  }
  function openSwap(i) { swapI = i; swapQ = ''; if (bg3) { const [x, z] = slotWorld(XD.FORMATIONS[Squad.S().form].slots[i], bg3.W, bg3.H); bg3.focus(x, z, true); } render(); const b = root.querySelector('.fm-swap'); if (b && typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(b); }

  // 3D-игроки на газоне: одна модель assets3d/player.glb, форма/номер/внешность из карточки (js/playerkit.js).
  // Игроки крупнее настоящих (MAN), иначе с высоты камеры их не видно. Нет модели — остаются одни карточки.
  const MAN = 4.2, MAN_TOP = 1.45 * MAN;   // карточка чуть ниже макушки: подпись позиции ложится на голову
  let men = null, menKey = '', menFail = false, mixers = [], menT = 0;
  const MEN_ON = false; // 3D-игроки в «Команде» убраны по просьбе пользователя (29.10): на газоне только карточки
  function syncMen() {
    if (!MEN_ON) { if (men) men.visible = false; document.body.classList.remove('fm-men'); return; }
    if (!bg3 || !bg3.scene || typeof PlayerKit === 'undefined' || menFail) return;
    if (men) men.visible = tab === 'team';
    if (tab !== 'team') return;
    const s = Squad.S(), F = XD.FORMATIONS[s.form], key = s.form + '|' + s.xi.join(',');
    if (key === menKey) return;
    menKey = key;
    PlayerKit.load().then((g) => {
      if (menKey !== key || !bg3) return;
      if (men) { bg3.scene.remove(men); men.traverse((o) => { if (o.userData.mixer) PlayerKit.dispose(o); }); }
      mixers = [];
      men = new THREE.Group(); men.visible = tab === 'team';
      const shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
      const disc = new THREE.CircleGeometry(0.45 * MAN, 20);
      F.slots.forEach((sl, i) => {
        const c = s.xi[i] && Cards.get(s.xi[i]); if (!c) return;
        const [x, z] = slotWorld(sl, bg3.W, bg3.H);
        const w = new THREE.Group();
        const man = PlayerKit.make(g, PlayerKit.forCard(c), 'stand');   // живая стойка: у каждого своё место анимации
        PlayerKit.play(man, sl.pos === 'GK' ? 'gk_idle' : 'idle', { fade: 0, at: ((i * 0.37) % 1) });
        mixers.push(man.userData.mixer); w.add(man);
        w.scale.setScalar(MAN); w.position.set(x, 0, z);
        w.rotation.y = -Math.PI / 2 + ((i % 3) - 1) * 0.18;   // лицом к камере, чуть вразнобой
        const sh = new THREE.Mesh(disc, shadow); sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.02, z);
        men.add(w, sh);
      });
      bg3.scene.add(men); document.body.classList.add('fm-men'); placeCards();
    }).catch(() => { menFail = true; });   // без модели «Команда» работает как раньше — на карточках
  }
  // карточки на 3D-газоне: точка схемы → точка поля → экран; дальние меньше, ближние крупнее.
  // С 3D-игроками карточка висит над головой, у выбранного (наезд камеры) — прячется, виден сам игрок.
  // вход в «Команду»: пока камера наезжает на поле, карточки не трогаем (раньше 11 карточек пересчитывались и
  // перерисовывались каждый кадр — на телефоне сильно лагало); камера встала — ставим их один раз и показываем по очереди
  let enterT = 0, prevKey = null, stillN = 0;
  function placeCards() {
    if (!bg3 || tab !== 'team' || !root) return;
    const els = [...root.querySelectorAll('.fm-slot3')]; if (!els.length) return;
    if (enterT) {
      // камера почти встала (сдвиг меньше 2 точек за кадр) или прошло 1,4 с — показываем
      const o0 = bg3.project(0, 0, 0), dt = performance.now() - enterT, mv = prevKey ? Math.hypot(o0.x - prevKey[0], o0.y - prevKey[1]) : 99;
      prevKey = [o0.x, o0.y];
      if (mv > 2 && dt < 1400) { stillN = 0; return; }
      if (++stillN < 2 && dt < 1400) return;
      enterT = 0; lastPlace = '';
      const team = root.querySelector('.fm-team');
      els.forEach((el, k) => el.style.setProperty('--k', k));
      requestAnimationFrame(() => { if (team) { team.classList.remove('fx-wait'); team.classList.add('fx-pop'); setTimeout(() => team.classList.remove('fx-pop'), 1400); } });
    }
    const F = XD.FORMATIONS[Squad.S().form], W = bg3.W, H = bg3.H, up = men && men.visible ? MAN_TOP : 0;
    if (up && mixers.length) { const now = performance.now(), dt = menT ? Math.min(0.1, (now - menT) / 1000) : 0; menT = now; mixers.forEach((m) => m.update(dt)); }
    // карточки двигаем, только когда сдвинулась камера (раньше — каждый кадр: 11 карточек с тенями перерисовывались
    // постоянно, «Команда» лагала на телефоне). Камера стоит — пропускаем; анимация игроков (выше) идёт всегда.
    { const o = bg3.project(0, 0, 0), key = `${o.x.toFixed(1)},${o.y.toFixed(1)},${focusI},${swapI},${els.length},${up}`; if (key === lastPlace) return; lastPlace = key; }
    const P = els.map((el) => { const sl = F.slots[+el.dataset.i]; if (!sl) return null;
      const [x, z] = slotWorld(sl, W, H), sel = +el.dataset.i === focusI, on = el.classList.contains('on'), p = bg3.project(x, z, on ? up : 0);
      return { el, sel, on, x: p.x, y: p.y, d: p.d, k: Math.max(0.62, Math.min(sel ? 1.6 : 0.98, 60 / p.d)) * (up && on ? 0.82 : 1) }; }).filter(Boolean);
    // без 3D-игроков на широких телефонах схема шире свободного места: вписываем её между панелью, шапкой и меню
    // (с игроками так нельзя — карточки уехали бы с голов)
    if (focusI < 0 && !up) {
      const side = root.querySelector('.fm-tside'), topb = root.querySelector('.fm-top'), navb = root.querySelector('.fm-clubnav') || root.querySelector('.fm-nav');
      const prt = innerHeight > innerWidth; // 19.12: стоя панель — полосой сверху, схема под ней во всю ширину
      const L = prt ? 8 : (side ? side.getBoundingClientRect().right : 0) + 10, T = (prt && side ? stableBottom(side, topb) : topb ? topb.getBoundingClientRect().bottom : 0) + (prt ? 10 : 4), B = (navb ? navb.getBoundingClientRect().top : innerHeight) - 6, R = innerWidth - 8;
      const cw = 64, ch = 64 * 1.45 + 20; // ширина карточки и высота с подписью позиции
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      P.forEach((q) => { x0 = Math.min(x0, q.x - cw * q.k / 2); x1 = Math.max(x1, q.x + cw * q.k / 2); y0 = Math.min(y0, q.y - ch * 0.92 * q.k); y1 = Math.max(y1, q.y + ch * 0.08 * q.k + 16); });
      const sc = Math.min(prt ? 1.7 : 1, (R - L) / (x1 - x0), (B - T) / (y1 - y0));
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tx = Math.min(Math.max(cx, L + (x1 - x0) * sc / 2), R - (x1 - x0) * sc / 2), ty = Math.min(Math.max(cy, T + (y1 - y0) * sc / 2), B - (y1 - y0) * sc / 2);
      if (prt) { // 19.12: стоя — карточки крупные и одного размера, схема растянута на всё поле под панелью
        const kk = Math.min(1.3, (R - L) / 5.3 / cw), hw = cw * kk / 2, top = ch * kk * 0.92, bot = ch * kk * 0.08 + 16;
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; P.forEach((q) => { a0 = Math.min(a0, q.x); a1 = Math.max(a1, q.x); b0 = Math.min(b0, q.y); b1 = Math.max(b1, q.y); });
        const X0 = L + hw, X1 = R - hw, Y0 = T + top, Y1 = B - bot, sx = (X1 - X0) / Math.max(1, a1 - a0), sy = Math.min((Y1 - Y0) / Math.max(1, b1 - b0), sx * 1.6);
        const yc = (Y0 + Y1) / 2, bc = (b0 + b1) / 2;
        P.forEach((q) => { q.x = X0 + (q.x - a0) * sx; q.y = yc + (q.y - bc) * sy; q.k = kk; });
      } else P.forEach((q) => { q.x = tx + (q.x - cx) * sc; q.y = ty + (q.y - cy) * sc; q.k *= sc; });
    }
    // 23.11: выбранный игрок не летит за камерой (раньше на «›» карточка выезжала из угла экрана) — стоит на своём месте
    // слева от окна игрока; туда он плавно переезжает один раз (transition только у него)
    if (focusI >= 0) { const pi = root.querySelector('.fm-pinfo'), nav = root.querySelector('.fm-nav'), top = root.querySelector('.fm-top');
      const R = pi ? pi.getBoundingClientRect().left : innerWidth * 0.55, T = top ? top.getBoundingClientRect().bottom : 40, B = nav ? nav.getBoundingClientRect().top : innerHeight;
      if (innerHeight > innerWidth) { // 19.12: стоя — карточка по центру между шапкой и окном игрока снизу
        const sw = root.querySelector('.fm-swap'), box = (e) => e && e.offsetParent && e.getBoundingClientRect(), bb = box(sw) || box(pi), B2 = bb ? bb.top : innerHeight * 0.6;
        P.forEach((q) => { if (!q.sel) return; q.x = innerWidth / 2; q.k = Math.max(0.7, Math.min(2.6, (B2 - T - 30) / (64 * 1.45 + 20))); q.y = T + (B2 - T) / 2 + (64 * 1.45 + 20) * q.k * 0.42; });
      } else P.forEach((q) => { if (!q.sel) return; q.x = R / 2; q.k = Math.min(1.7, (B - T - 40) / (64 * 1.45 + 20)); q.y = T + (B - T) / 2 + (64 * 1.45 + 20) * q.k * 0.42; }); }
    P.forEach((q) => { q.el.classList.toggle('pin', q.sel && focusI >= 0 && !!q.el.style.transform); // нет прежнего места — встаёт сразу, без полёта из угла
      q.el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, ${up && q.on ? -100 : -92}%) scale(${q.k.toFixed(3)})`;
      q.el.style.zIndex = String(Math.round(1000 - q.d)); q.el.classList.toggle('hid', !!(up && q.sel)); });
    if (entryPend && focusI < 0) { // ждём, пока места встанут (Telegram меняет высоту экрана, вкладка въезжает) — потом появление
      const sig = P.map((q) => `${Math.round(q.x / 4)},${Math.round(q.y / 4)}`).join(';');
      if (sig === entrySig || performance.now() - entryT0 > 900) { entryPend = false; entryAnim(P); } else { entrySig = sig; lastPlace = ''; } }
  }
  // появление состава: рядами от вратаря к нападающим, каждая карточка поднимается, разворачивается и мягко садится на место
  let entryPend = false, entrySig = '', entryT0 = 0;
  // низ панели без её анимации появления (transform): иначе, пока панель въезжает, весь состав едет за ней
  // 20.12: от шапки (она не двигается) — вкладка при входе выезжает снизу, и всё, что внутри неё, первые кадры ниже своего места
  const stableBottom = (el, topb) => { const main = root.querySelector('.fm-main'), pt = main ? parseFloat(getComputedStyle(main).paddingTop) || 0 : 8;
    let y = el.offsetTop, e = el.offsetParent; while (e && e !== main && main && main.contains(e)) { y += e.offsetTop; e = e.offsetParent; }
    return (topb ? topb.getBoundingClientRect().bottom : 0) + (e === main ? y : pt) + el.offsetHeight - (main ? main.scrollTop : 0); };
  function entryAnim(P) {
    const tm = root.querySelector('.fm-team'); if (tm) tm.classList.remove('fm-pre');
    const ys = [...new Set(P.map((q) => Math.round(q.y / 30)))].sort((a, b) => b - a); // ряды снизу вверх
    P.forEach((q) => { const row = ys.indexOf(Math.round(q.y / 30)), dx = (q.x - innerWidth / 2) / innerWidth;
      [...q.el.children].forEach((ch) => ch.animate([
        { opacity: 0, transform: `perspective(600px) translate3d(${(-dx * 40).toFixed(1)}px, 46px, 0) rotateX(55deg) scale(.7)` },
        { opacity: 1, transform: 'perspective(600px) translate3d(0, -6px, 0) rotateX(-6deg) scale(1.05)', offset: 0.65 },
        { opacity: 1, transform: 'perspective(600px) translate3d(0, 0, 0) rotateX(0) scale(1)' }],
        { duration: 560, delay: 60 + row * 110, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' })); });
  }

  // ---------- События ----------
  // Путь события по главам, как в FC Mobile. Макет: узлы открывают существующие режимы, награды пока не выдаются.
  const JG = [
    { t: 'Подарок', d: 'Билет события', ico: 'gift', rw: 'Билет', gift: true },
    { t: 'Сборная', d: 'Угадай сборную по клубам игроков', ico: 'target', rw: '50 монет', go: { act: 'nation' } },
    { t: 'Головоломка', d: '«Куда перешёл?»', ico: 'puzzle', rw: '50 монет', go: { act: 'transfer' } },
    { t: 'Драфт', d: 'Собери состав и выиграй матч', ico: 'bolt', rw: '100 монет', go: { act: 'xdraft' } },
    { t: 'С 70-й минуты', d: 'Бавария ведёт 1:0 — переверни игру своим составом', ico: 'timer', rw: '100 монет', lock: true },
    { t: 'Николас Джексон', d: 'Особая карточка 84', ico: 'star', rw: 'Карточка', lock: true, fin: true },
  ];
  const DAILY = [
    { t: 'Игрок дня', d: 'Угадай по подсказкам', act: 'dly', art: 'daily' },
    { t: 'Wordle', d: 'Фамилия по буквам', ng: 'wordle', img: 'img/games/ng-wordle.webp' },
    { t: 'Куда перешёл?', d: 'Трансферы', act: 'transfer', img: 'img/games/transfer.webp' },
    { t: 'Тики-Така-Той', d: 'Сетка клубов', act: 'ttt', img: 'img/games/ttt.webp' },
    { t: 'Угадай сборную', d: 'Состав по клубам', act: 'nation', img: 'img/games/nation.webp' },
    { t: 'Связи', d: '4 группы по 4', ng: 'connect', img: 'img/games/ng-connect.webp' },
  ];
  // Экран события как в FC Mobile (27.10): вкладки сверху; слева логотип события, описание и главная награда,
  // справа путь главы «пазлом» (змейкой: 1→2→3, вниз, 4→5→6). Нажатие на узел — окно задания, как в FC.
  const goAttr = (go) => (go.act ? `data-act="${go.act}"` : `data-fm-mode="${go.mode}"`);
  function events() {
    const T = [['car', 'Путь'], ['jg', 'Джексон'], ['daily', 'Ежедневные']]; // 22.11: тренировки убраны по просьбе пользователя
    if (!T.some((x) => x[0] === sub.events)) sub.events = 'car';
    const tabs = `<nav class="fm-evtabs">${T.map(([id, t]) => `<button class="${sub.events === id ? 'on' : ''}" data-fm-sub="events:${id}">${t}</button>`).join('')}</nav>`;
    const jg = Cards.get('JG:nicolas-jackson');
    let body;
    if (sub.events === 'car') body = ClubPath.view(ico, cup, lock);
    else if (sub.events === 'jg') {
      const ord = [0, 1, 2, 5, 4, 3]; // змейка: второй ряд идёт справа налево
      body = `<div class="fm-evm">
        <div class="fm-evl">
          <div class="fm-logo"><small>JACKSON GAMES · СОБЫТИЕ</small><b>ДЖЕКСОН</b><em>Глава 1 · Знакомство</em></div>
          <p class="fm-evd">Пройди путь главы: сборная, головоломка, драфт и матч с 70-й минуты. В конце — особая карточка Николаса Джексона.</p>
          <button class="fm-evprize" data-fm-node="5"><span class="fm-evcard">${jg ? Cards.html(jg, { w: 84 }) : ''}</span><span><small>Главная награда</small><b>Карточка 84</b><i>Подробнее ›</i></span></button>
        </div>
        <div class="fm-puz"><b class="fm-puz-h">Путь главы</b><div class="fm-puz-g">${ord.map((k) => { const n = JG[k];
          return `<button class="fm-pz ${n.lock ? 'lock' : ''} ${n.fin ? 'fin' : ''} c${k}" data-fm-node="${k}"><i class="fm-pz-m">${ico(n.ico)}</i>${n.lock ? `<u class="fm-pz-l">${lock}</u>` : ''}<b>${n.t}</b><small>${n.rw}</small></button>`; }).join('')}</div></div>
      </div>`;
    } else {
      body = `<div class="fm-grid fm-all">${allGames().map((g, i) => gameTile(g, i, 'fm-gc')).join('')}</div>`; // 22.11: все игры, открываются за трофеи
    }
    return `<div class="fm-evw">${tabs}${body}</div>`;
  }
  // окно задания узла: что сделать, сложность, награды, «Играть» (как «Развитие навыков» в FC)
  const DIFF = ['Подарок', 'Новичок', 'Любитель', 'Любитель', 'Профи', 'Финал'];
  function nodeSheet(k) {
    const n = JG[k]; if (!n) return;
    const el = document.createElement('div'); el.className = 'fm-sheet fm-task-w';
    const act = n.lock ? `<button class="fm-btn off" disabled>${lock} Откроется после прошлых узлов</button>`
      : n.gift ? '<button class="fm-btn gold" data-fm-gift>Забрать</button>' : `<button class="fm-btn gold" data-fm-run="${k}">Играть</button>`;
    el.innerHTML = `<div class="fm-task ${n.fin ? 'fin' : ''}">
      <header><i class="fm-pz-m">${ico(n.ico)}</i><b>${esc(n.t)}</b><button class="fm-sh-x" aria-label="Закрыть">✕</button></header>
      <div class="fm-task-r"><span><small>Задание</small><b>${esc(n.d)}</b></span><em>${DIFF[k]}</em></div>
      <div class="fm-task-p"><span>Выполнено 0/1</span></div>
      <p class="fm-task-h">Награда</p>
      <div class="fm-task-rw">${n.fin ? `<span class="fm-task-card">${Cards.get('JG:nicolas-jackson') ? Cards.html(Cards.get('JG:nicolas-jackson'), { w: 70 }) : ''}</span>` : `<span class="fm-task-coin">${n.gift ? ico('gift') : coin}<b>${esc(n.rw)}</b></span>`}</div>
      ${act}</div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.fm-sh-x')) { Sound.play('tap'); return close(); }
      if (e.target.closest('[data-fm-gift]')) { close(); Modal.open('<h2>Билет события</h2><p>Здесь будет подарок события: билет, который открывает главу. Награды подключим с проверкой на сервере.</p>', [{ label: 'Понятно' }]); return; }
      const r = e.target.closest('[data-fm-run]'); if (!r) return;
      Sound.play('tap'); close(); const go = n.go;
      if (go.mode) startMode(go.mode); else if (go.act) setTimeout(() => { const b = document.createElement('button'); b.dataset.act = go.act; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, 0);
    });
  }
  const rail = (L, key) => `<div class="fm-rail">${L.map(([id, t, d]) => `<button class="${sub[key] === id ? 'on' : ''}" data-fm-sub="${key}:${id}"><b>${t}</b>${d !== undefined ? `<small class="${/наград/.test(d) ? 'hot' : ''}">${d}</small>` : ''}</button>`).join('')}</div>`; // hot — «есть награды»: видна и без мелких подписей

  // ---------- Задания ----------
  const GO = (ev) => { const p = ev.split(':'); if (p[1] === 'act') return `data-act="${p[2]}"`; if (p[1] === 'ng') return `data-ng="${p[2]}"`; if (p[1] === 'squad') return 'data-act="squad"'; if (p[1] === 'xm') return 'data-act="week"'; if (ev === 'sbc') return 'data-act="sbc"'; if (ev === 'pack') return 'data-fm-tab="store"'; return 'data-fm-tab="play"'; };
  function claimAny() { try { const c = Rewards.claimable(); return !!(c.pass || c.road); } catch (e) { return false; } }
  function questsReady() { try { const q = Rewards.questSync(); return [...q.list, ...q.wlist, ...(q.slist || [])].some((x) => x.done && !x.got); } catch (e) { return false; } }
  // «Задания» как в FC Mobile (29.10): сверху — сколько выполнено и когда обновятся, полоса пропуска со следующей наградой,
  // задания — плитками со значком по типу; готовые к получению — первыми, полученные — в конце. Награды прежние.
  const QT = { qwin: ['star', 'win'], qpack: ['store', 'pack'], qplay: ['play', 'play'], qcards: ['cards', 'card'], qlist: ['target', 'list'] };
  const left = (ms) => { ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? `${d} д ${h} ч` : h ? `${h} ч ${m} мин` : `${m} мин`; };
  function qLeft(kind) {
    const now = Date.now();
    if (kind === 'day') return Release.dayEnd() - now; // новые задания в 10:00 по Европе
    if (kind === 'week') { try { const nx = new Date(Date.parse(Release.weekKey()) + 7 * 864e5).toISOString().slice(0, 10); return Release.at(nx) - now; } catch (e) { return 0; } }
    try { return Rewards.seasonEnd() - now; } catch (e) { return 0; }
  }
  // ---- пропуск сезона в новом виде: две линии наград (премиум сверху, бесплатно снизу), уровни, «Забрать» ----
  function rwCell(r, st, attr) {
    const l = Rewards.rewardLabel(r);
    const art = r.pack !== undefined ? `<img src="img/packs/fp${r.pack}-360.webp?v=f1" alt="">` : r.coins ? '<i class="coin big"></i>' : l.ico;
    return `<button class="fm-ps-c ${st}" ${attr}><span class="fm-ps-a">${art}</span><b>${esc(l.txt || l.name)}</b>${st === 'got' ? '<i>✓</i>' : st === 'ready' ? '<em>Забрать</em>' : st === 'buy' ? '<em class="pr">Премиум</em>' : ''}</button>`;
  }
  // ---- пропуск (5.11): сверху премиум-линия, снизу бесплатная, посередине уровни на линии прогресса; дорожка встаёт на текущий уровень ----
  function psCell(r, st, attr, prem, cw = 42) {
    const l = Rewards.rewardLabel(r);
    const pc = r.key && Cards.get(r.key);
    const art = pc ? `<span class="ps2-card">${Cards.html(pc, { w: cw })}</span>` : r.pack !== undefined ? `<img class="ps2-pk" src="img/packs/fp${r.pack}-360.webp?v=f1" alt="">` : r.coins ? '<i class="coin big"></i>' : r.lime ? '<i class="lime big"></i>' : `<span class="ps2-ic">${l.ico}</span>`;
    const name = r.lime ? `${r.lime}` : pc ? '' : r.pack !== undefined ? '' : r.coins ? `${r.coins}` : (l.name || l.txt); // 22.11: у паков и карточек без подписи — цвет мяча говорит сам
    const tag = st === 'got' ? '<i class="ps2-ok">✓</i>' : st === 'ready' ? '<em>Забрать</em>' : /buy/.test(st) ? `<i class="ps2-lock">${ico('lock')}</i>` : '';
    return `<button class="ps2-c ${st} ${prem ? 'pr' : ''} ${pc ? 'sp' : ''}" ${attr}><span class="ps2-a">${art}</span>${name ? `<b>${esc(name)}</b>` : ''}${tag}</button>`;
  }
  // 31.12: сверху вниз. Слева то, что получают все, справа премиум; наверху уровень, ближайшая крупная награда и одна кнопка «Забрать всё»
  const PN = ['Обычный пак', 'Сверхредкий пак', 'Эпический пак', 'Легендарный пак', 'Пак «Джексон!!»'];
  function bpCell(r, st, attr, prem) {
    const c = r.key && Cards.get(r.key), art = c ? `<span class="bp-cd">${Cards.html(c, { w: 58 })}</span>` : r.pack !== undefined ? pkImg(r.pack, 360) : r.lime ? '<i class="lime big"></i>' : r.coins ? '<i class="coin big"></i>' : `<span>${Rewards.rewardLabel(r).ico}</span>`;
    const K = r.coins && typeof Eco !== 'undefined' ? Eco.K() : 1, name = c ? `${esc(Cards.surname ? Cards.surname(c.name) : c.name)} ${c.r}` : r.pack !== undefined ? PN[r.pack] : r.lime ? `${r.lime} лаймовых` : r.coins ? `${Math.round(r.coins * K)} монет` : esc(Rewards.rewardLabel(r).name);
    return `<button class="bp-c ${st} ${prem ? 'pr' : ''} ${r.pack >= 2 || c ? 'top' : ''}" ${attr}><span class="bp-a">${art}</span><b>${name}</b>${st === 'got' ? '<em class="ok">Получено</em>' : st === 'ready' ? '<em>Забрать</em>' : st === 'buy' ? `<i class="bp-l">${ico('lock')}</i>` : ''}</button>`;
  }
  let bpAll = false;
  function passView() {
    const p = Rewards.passSync(), L = Rewards.passLevel(), max = Rewards.PASS_LEVELS, step = Rewards.PASS_STEP, xp = L >= max ? step : p.xp - L * step, days = Math.max(0, Math.ceil((Rewards.seasonEnd() - Date.now()) / 864e5)), ready = Rewards.passReady().length;
    const big = Rewards.PASS.findIndex(([f], i) => i >= L && (f.pack >= 2 || f.key)), bigR = big >= 0 ? Rewards.PASS[big][0] : null;
    let hid = 0; const rows = Rewards.PASS.map(([f, pr], i) => {
      const fs = p.free.includes(i) ? 'got' : L > i ? 'ready' : 'lock', ps = p.prem.includes(i) ? 'got' : !p.premium ? 'buy' : L > i ? 'ready' : 'lock';
      if (!bpAll && L > i && fs === 'got' && ps !== 'ready' && i < L - 1) { hid++; return ''; } // полученное свёрнуто
      return `<div class="bp-r ${L > i ? 'reach' : ''} ${L === i ? 'cur' : ''}" data-i="${i}">${bpCell(f, fs, fs === 'ready' ? `data-fm-ps="free:${i}"` : '')}<span class="bp-n">${i + 1}</span>${bpCell(pr, ps, ps === 'ready' ? `data-fm-ps="prem:${i}"` : ps === 'buy' ? 'data-fm-psbuy' : '', 1)}</div>`; }).join('');
    return `<div class="bp">
      <section class="bp-h"><div class="bp-t"><i>${L}</i><span><b>${L >= max ? 'Пропуск пройден' : `Уровень ${L}`}</b><span class="hm-bar"><i style="width:${Math.round(100 * xp / step)}%"></i></span><small>${L >= max ? `Сезон ${Rewards.season()}, ещё ${days} ${plural(days, 'день', 'дня', 'дней')}` : `Ещё ${step - xp} очков до уровня ${L + 1}`}</small></span></div>
        ${bigR && !ready ? `<div class="bp-x">${bigR.pack !== undefined ? pkImg(bigR.pack, 360) : Cards.get(bigR.key) ? Cards.html(Cards.get(bigR.key), { w: 50 }) : ''}<span><small>Крупная награда на уровне ${big + 1}</small><b>${bigR.pack !== undefined ? PN[bigR.pack] : 'Карточка пропуска'}</b></span></div>` : ''}
        ${ready ? `<button class="fm-btn gold bp-go" data-bp-all>Забрать всё: ${ready}</button>` : `<button class="fm-btn bp-go" data-fm-sub="quests:day">К заданиям за очками</button>`}
        ${L >= max ? '' : `<p>Сезон закончится через ${days} ${plural(days, 'день', 'дня', 'дней')}. Очки дают задания, матчи и победы.</p>`}</section>
      <div class="bp-s"><div class="bp-hd"><b>Бесплатно</b><span></span>${p.premium ? '<b class="g">Премиум</b>' : '<button class="g" data-fm-psbuy>Открыть премиум</button>'}</div>
        ${hid || bpAll ? `<button class="bp-more" data-bp-more>${bpAll ? 'Свернуть полученные' : `Показать полученные: ${hid}`}</button>` : ''}${rows}</div></div>`;
  }
  // ---- путь трофеев (22.12): сверху вниз, как дорога; наверху — сколько до следующей награды ----
  // Полученные награды свёрнуты в одну строку, уникальные карточки пути — крупной плашкой.
  let roadAll = false;
  function roadView() {
    const s = Rewards.S(), t = s.trophies || 0, R = Rewards.ROAD, nf = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const st = (i) => (s.road.includes(i) ? 'got' : t >= R[i][0] ? 'ready' : 'lock'), ready = R.filter((x, i) => st(i) === 'ready').length, got = R.filter((x, i) => st(i) === 'got').length;
    const ni = R.findIndex(([th]) => th > t), next = ni < 0 ? null : R[ni][0], prev = ni > 0 ? R[ni - 1][0] : 0, pct = next ? Math.round(100 * (t - prev) / Math.max(1, next - prev)) : 100;
    const PC = ['#5fd394', '#4aa8ff', '#b57bff', '#ffc53d', '#c6ff3d'], RC = { gold: ['#ffc53d', 'Золотой игрок'], legend: ['#d6a6ff', 'Игрок-легенда'], jack: ['#ff5a6e', 'Игрок «Джексон»'] };
    const info = (r) => { const c = r.key && Cards.get(r.key);
      if (c) return [`<span class="rd3-card">${Cards.html(c, { w: 92 })}</span>`, esc(c.name), 'Уникальная карточка', '#ffd23c'];
      if (r.pack !== undefined) return [`<img src="img/packs/fp${r.pack}-360.webp?v=f1" alt="" loading="lazy">`, r.pack === 4 ? 'Пак «ДЖЕКСОН!!»' : esc(['Обычный', 'Сверхредкий', 'Эпический', 'Легендарный'][r.pack]) + ' пак', `${Cards.PACKS[r.pack].n} ${plural(Cards.PACKS[r.pack].n, 'карта', 'карты', 'карт')}`, PC[r.pack]];
      if (r.coins) return ['<i class="coin big"></i>', `${nf(r.coins)} монет`, 'На паки', '#ffc53d'];
      if (r.lime) return ['<i class="lime big"></i>', `${nf(r.lime)} лаймовых`, 'На прокачку игроков', '#a6e62e'];
      if (r.card) return [`<span class="rd3-q" style="--c:${RC[r.card][0]}">?</span>`, RC[r.card][1], 'Кто именно, узнаешь при открытии', RC[r.card][0]];
      const l = Rewards.rewardLabel(r); return [l.ico, esc(l.name || l.txt), '', '#7fb4ff']; };
    let here = false; const me = `<div class="rd3-me"><i></i><b>${cup}${nf(t)}</b><span>Ты здесь</span></div>`;
    const rows = R.map(([th, r], i) => { const z = st(i), [art, name, sub, col] = info(r); let o = '';
      if (!here && th > t) { here = true; o = me; }
      if (z === 'got' && !roadAll) return o;
      return `${o}<div class="rd3-r ${z} ${r.key ? 'big' : ''}" style="--c:${col}"><span class="rd3-n">${nf(th)}</span><div class="rd3-c"><span class="rd3-a">${art}</span><span class="rd3-t"><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</span>
        ${z === 'ready' ? `<button class="fm-btn gold" data-fm-road="${i}">Забрать</button>` : z === 'got' ? '<i class="rd3-ok">✓</i>' : `<i class="rd3-lk">${ico('lock')}</i>`}</div></div>`; }).join('') + (here ? '' : me);
    return `<div class="rd3">
      <div class="rd3-h"><span class="rd3-cup"><img src="img/items/cup-256.webp" alt=""></span><span class="rd3-ht"><b>${next ? `До награды: ${nf(next - t)}` : 'Путь пройден!'}</b><span class="rd3-bar"><i style="width:${pct}%"></i></span><small>${ready ? `Можно забрать: ${ready}` : 'Побеждай в матчах, и трофеев станет больше'}</small></span></div>
      ${got ? `<button class="rd3-got" data-rd-all>${roadAll ? 'Скрыть полученные' : `Получено наград: ${got}`}<i>${roadAll ? '▴' : '▾'}</i></button>` : ''}
      <div class="rd3-p">${rows}</div></div>`;
  }
  function quests() {
    let q; try { q = Rewards.questSync(); } catch (e) { q = { list: [], wlist: [], slist: [] }; }
    const lists = { day: q.list, week: q.wlist, season: q.slist || [] };
    const n = (l) => l.filter((x) => x.done && !x.got).length;
    let c = {}; try { c = Rewards.claimable(); } catch (e) { /* ок */ }
    // 21.11: в разделах слева — «N наград» вместо непонятного «Забрать: N»
    const rw = (k) => (k ? `${k} ${k % 10 === 1 && k % 100 !== 11 ? 'награда' : [2, 3, 4].includes(k % 10) && ![12, 13, 14].includes(k % 100) ? 'награды' : 'наград'}` : '');
    const L = [['day', 'День', rw(n(lists.day))], ['week', 'Неделя', rw(n(lists.week))], ['season', 'Сезон', rw(n(lists.season))],
      ['pass', 'Пропуск', rw(c.pass)], ['road', 'Трофеи', rw(c.road)]];
    if (sub.quests === 'pass') return `<div class="fm-split">${rail(L, 'quests')}<div class="fm-body">${passView()}</div></div>`;
    if (sub.quests === 'road') return `<div class="fm-split">${rail(L, 'quests')}<div class="fm-body">${roadView()}</div></div>`;
    const list = lists[sub.quests], rank = (x) => (x.done && !x.got ? 0 : x.got ? 2 : 1);
    const done = list.filter((x) => x.done).length;
    const gq = (ev) => { const p = String(ev || '').split(':'); return p.length > 2 ? gImg(`${p[1]}:${p[2]}`) : ''; }; // значок — картинка самой игры
    const tiles = list.slice().sort((a, b) => rank(a) - rank(b)).map((x) => { const d = Rewards.qdef(x.id); if (!d) return '';
      const [ic, k] = QT[Rewards.questArt(d)] || QT.qlist, pc = Math.round(100 * Math.min(1, x.p / d.n));
      return `<div class="fm-q ${x.got ? 'got' : x.done ? 'done' : ''}">
        ${gq(d.ev) ? `<span class="fm-q-ic img"><img src="${gq(d.ev)}" alt="" loading="lazy"></span>` : `<span class="fm-q-ic k-${k}">${ico(ic)}</span>`}
        <span class="fm-q-t"><b>${esc(d.t)}</b><span class="fm-bar"><i style="width:${pc}%"></i></span></span>
        <span class="fm-q-f"><small>${x.p}/${d.n}</small><em class="fm-q-rw">${ico('star')}+${d.xp}</em>
        ${x.got ? '<span class="fm-q-ok">Получено ✓</span>' : x.done ? `<button class="fm-btn gold sm" data-fm-claim="${x.id}">Забрать</button>` : `<button class="fm-btn sm" ${GO(d.ev)}>Играть ›</button>`}</span></div>`; }).join('');
    let pass = '';
    try {
      const p = Rewards.passSync(), lv = Rewards.passLevel(), max = Rewards.PASS_LEVELS, step = Rewards.PASS_STEP;
      const nx = Rewards.PASS[Math.min(lv, max - 1)], lb = nx ? Rewards.rewardLabel(nx[0]) : null, xp = lv >= max ? step : p.xp - lv * step;
      pass = `<button class="fm-qpass" data-fm-sub="quests:pass"><span class="fm-qp-lv"><small>Ур.</small><b>${lv}</b></span>
        <span class="fm-qp-t"><b>Пропуск сезона</b><span class="fm-bar"><i style="width:${Math.round(100 * xp / step)}%"></i></span><small>${lv >= max ? (c.pass ? 'Пропуск пройден — забери награды' : 'Пропуск пройден') : `${xp}/${step} очков до уровня ${lv + 1}`}</small></span>
        ${lb && lv < max ? `<span class="fm-qp-nx"><small>Дальше</small><span class="fm-qp-art">${lb.ico}</span><b>${esc(lb.txt || lb.name)}</b></span>` : ''}<i class="fm-qp-go">›</i></button>`;
    } catch (e) {}
    const T = { day: 'Ежедневные задания', week: 'Недельные задания', season: 'Задания сезона' }[sub.quests];
    return `<div class="fm-split">${rail(L, 'quests')}<div class="fm-body fm-qbody">
      <div class="fm-qh"><span class="fm-qh-t"><b>${T}</b><span class="fm-pips">${list.map((x) => `<i class="${x.done ? 'on' : ''}"></i>`).join('')}</span><small>Выполнено ${done} из ${list.length}</small></span>
        <span class="fm-qh-tm">${ico('timer')}<span><small>Обновятся через</small><b>${left(qLeft(sub.quests))}</b></span></span></div>
      ${pass}
      <div class="fm-qs">${tiles || '<p class="fm-none">Заданий пока нет</p>'}</div></div></div>`;
  }

  // ---------- Магазин (как в FC Mobile): слева разделы, паки крупно со свечением, перед покупкой — окно пака ----------
  // Цены, состав и шансы — прежние (StarShop, Cards.PACKS); меняется только вид и путь до покупки.
  function packList() {
    const out = [], by = {};
    StarShop.COIN_PACKS.forEach((x) => { by[x.id] = { ...x }; out.push(by[x.id]); });
    StarShop.ITEMS.filter((x) => x.level !== undefined && !x.once).forEach((x) => { if (by[x.id]) by[x.id].stars = x.stars; else { by[x.id] = { ...x }; out.push(by[x.id]); } });
    return out;
  }
  // легенды и «Джексон» в сезоне 1 из паков не выпадают — их слот даёт золото (как Cards.draw)
  const effRar = (r) => ((r === 'legend' || r === 'jack') && !Cards.all().some((c) => c.rar === r && !c.retired && !c.sbcOnly) ? 'gold' : r);
  const effW = (w) => { const o = {}; w.forEach(([r, n]) => { r = effRar(r); o[r] = (o[r] || 0) + n; }); return Object.entries(o); };
  const RRU = { bronze: 'бронза', silver: 'серебро', gold: 'золото', legend: 'легенда', jack: '«Джексон»' };
  function chips(x) {
    const P = Cards.PACKS[x.level], n = P.n * (x.count || 1), sure = {};
    P.sure.forEach((r) => { r = effRar(r); sure[r] = (sure[r] || 0) + (x.count || 1); });
    return [`${n} ${plural(n, 'карта', 'карты', 'карт')}`, ...Object.entries(sure).reverse().map(([r, k]) => `${k} × ${RRU[r] || r}`)];
  }
  const price = (x) => `${x.coins ? `<span class="fm-pr c">${coin}${x.coins}</span>` : ''}${x.stars ? `<span class="fm-pr s">${StarShop.free() ? 'Бесплатно' : x.stars} ⭐</span>` : ''}`;
  const pkCard = (x, big) => `<button class="fm-pk lv${x.level} ${big ? 'big' : ''}" data-fm-pk="${x.id}">
      <i class="fm-pk-glow"></i><img class="fm-pk-img" src="img/packs/fp${x.level}-360.webp?v=f1" alt="" loading="lazy" draggable="false">
      <span class="fm-pk-t"><b>${esc(x.name)}</b><span class="fm-chips">${chips(x).map((c) => `<em>${esc(c)}</em>`).join('')}</span></span>
      <span class="fm-pk-p">${price(x)}</span></button>`;
  // 22.12: одна страница без вкладок — пак дня, лучший пак крупно, остальные плитками; под названием видно, что внутри
  function store() {
    sub.store = 'top';
    const list = packList(), day = typeof Wheel !== 'undefined' && Wheel.ready(), jack = list.find((x) => x.id === 'jack');
    const own = (x) => { const m = /^(\d+) (карт[аы]?|случайные карты)(?: · (.+))?$/.exec(x.sub || ''); return m ? [m[1], m[3] || ''] : ['', x.sub || '']; };
    const tile = (x) => { const [n, best] = own(x); return `<button class="sh-p lv${x.level}" data-fm-pk="${x.id}"><span class="sh-im"><img src="img/packs/fp${x.level}-360.webp?v=f1" alt="" loading="lazy" draggable="false">${n ? `<em>${n}</em>` : ''}</span><b>${esc(x.name)}</b><small>${esc(best ? best.replace(/^минимум /, 'Точно ') : 'Случайные карты')}</small><span class="fm-pk-p">${price(x)}</span></button>`; };
    const coins = StarShop.ITEMS.find((x) => x.id === 'coins');
    return `<div class="sh">
      ${balls().filter((x) => x[2]).map(([a, t, n, im]) => `<button class="sh-day hot" data-act="${a}"><img src="img/packs/${im}" alt=""><span><b>${t}</b><small>${n > 1 ? `Ждут открытия: ${n}` : 'Ждёт открытия'}</small></span><em>Открыть</em></button>`).join('')}
      <button class="sh-day ${day ? 'hot' : ''}" data-act="wheel"><img src="img/packs/fp0-360.webp?v=f1" alt=""><span><b>Пак дня</b><small>${day ? 'Бесплатно, раз в день' : 'Новый пак завтра'}</small></span><em>${day ? 'Забрать' : 'Завтра'}</em></button>
      ${jack ? `<button class="sh-top" data-fm-pk="jack"><i class="fm-st-rays"></i><img src="img/packs/fp4-360.webp?v=f1" alt="" draggable="false"><span><b>${esc(jack.name)}</b><small>${esc(own(jack)[0])} карт: ${esc(own(jack)[1].replace(/^минимум /, 'точно '))}</small><span class="fm-pk-p">${price(jack)}</span></span></button>` : ''}
      ${StarShop.has('start') ? '' : `<button class="sh-day hot st" data-ss="start"><img src="img/packs/fp3-360.webp?v=f1" alt=""><span><b>Набор новичка</b><small>Легендарный пак и 3000 монет. Только один раз</small></span><em>${StarShop.free() ? 0 : 29} ⭐</em></button>`}
      <button class="sh-day hot fr" data-act="refs"><img src="img/packs/fp4-360.webp?v=f1" alt=""><span><b>Пригласи друга</b><small>Пак «Джексон!!», монеты и лаймы вам обоим</small></span><em>Позвать</em></button>
      <div class="sh-g">${list.filter((x) => x.id !== 'jack').map(tile).join('')}
        ${coins ? `<button class="sh-p cset" data-ss="coins"><span class="sh-im">${coins.art()}</span><b>${esc(coins.name)}</b><small>Сразу на счёт</small><span class="fm-pk-p"><span class="fm-pr s">${coins.stars} ⭐</span></span></button>` : ''}</div></div>`;
  }
  // окно пака: пак крупно, что внутри, шансы, кнопки цены
  // профиль и настройки в новом виде (вместо старого экрана «Профиль»): ник, трофеи, коллекция, звук, история, «Начать заново»
  // 23.11: «Играть» — мяч влетает из-за края, бьёт в кнопку, экран вздрагивает, потом поиск соперника
  let kicking = false;
  function kickToPlay(btn) {
    if (kicking) return; kicking = true;
    const done = () => { kicking = false; Division.play(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !btn.animate) return done();
    const r = btn.getBoundingClientRect(), b = document.createElement('img');
    b.src = 'img/packs/pk0-160.webp?v=b5'; b.className = 'kick-ball'; document.body.appendChild(b);
    const tx = r.left + r.width / 2 - 40, ty = r.top + r.height / 2 - 40;
    Sound.play('kick');
    const fly = b.animate([{ transform: `translate(${innerWidth + 40}px, ${innerHeight * 0.1}px) rotate(0) scale(.6)` }, { transform: `translate(${tx}px, ${ty}px) rotate(-540deg) scale(1.1)` }], { duration: 380, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' });
    fly.onfinish = () => {
      haptic('ok'); Sound.play('goal');
      const fl = document.createElement('i'); fl.className = 'kick-flash'; fl.style.left = `${r.left + r.width / 2}px`; fl.style.top = `${r.top + r.height / 2}px`; document.body.appendChild(fl);
      btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.88)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 300 });
      if (root) root.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'translate(0,0)' }], { duration: 220 });
      b.animate([{ transform: `translate(${tx}px, ${ty}px) scale(1.1)`, opacity: 1 }, { transform: `translate(${tx - 160}px, ${ty - 260}px) rotate(-900deg) scale(.4)`, opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => { b.remove(); fl.remove(); done(); }, 380);
    };
  }
  // твоя статистика: дивизион, матчи и новые режимы
  function divStats() {
    const s = Division.week(), i = Division.idx(), m = s.w + s.dr + s.l, x = Store.d.xm9 || {}, gg = Object.values(x.gg || {}).reduce((a, b) => a + b, 0), dr = Math.max(0, ...Object.values(x.best || {}).map(Number).filter(Number.isFinite)), z = x.wl || {}, nx = Division.START[i + 1];
    const L = [['Серия драфта', dr], ['Серия пенальти', (x.pen && x.pen.best) || 0], ['Звёзды истории', gg], ['Викенд-лига', z.n ? `${z.w} из ${z.n}` : 0], ['Аукционы', (Store.d.au9 && Store.d.au9.w) || 0]].filter(([, v]) => v);
    return `<section class="pf-dv"><div class="h">${dvBadge(i)}<span><b>${esc(Division.name(i))}</b><small>${nx ? `До повышения ${nx - s.pts} очков` : `${s.pts} очков`}</small><small>Лучший: ${esc(Division.name(Math.max(i, s.best || 0)))}</small></span></div>
      <div class="k"><span><b>${s.w}</b><small>победы</small></span><span><b>${s.dr}</b><small>ничьи</small></span><span><b>${s.l}</b><small>поражения</small></span><span><b>${m ? Math.round(s.w / m * 100) : 0}%</b><small>побед</small></span></div>${L.length ? `<div class="l">${L.map(([t, v]) => `<p><span>${t}</span><b>${v}</b></p>`).join('')}</div>` : ''}</section>`;
  }
  function profileSheet() {
    const u = Store.d.user || {}, own = Object.keys((Store.d.cards && Store.d.cards.own) || {}).length;
    const el = document.createElement('div'); el.className = 'fm-sheet fm-prof';
    /* 21.11: профиль в новом стиле — два переключателя плитками, ниже пункты со значками */
    const SV = { music: '<path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.8"/><circle cx="17.5" cy="16" r="2.8"/>',
      sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      coll: '<rect x="3" y="5" width="11" height="15" rx="2"/><path d="M16 4.5l4.2 1.4-3.6 13.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
      board: '<rect x="3" y="12" width="4.5" height="8" rx="1"/><rect x="9.75" y="6" width="4.5" height="14" rx="1"/><rect x="16.5" y="9" width="4.5" height="11" rx="1"/>',
      refs: '<circle cx="9" cy="8" r="4"/><path d="M2 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5z"/><path d="M19 7v6M16 10h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
      report: '<path d="M12 3a6 6 0 0 1 6 6v4.5l1.8 3.5H4.2L6 13.5V9a6 6 0 0 1 6-6z"/><path d="M9.5 19.5a2.5 2.5 0 0 0 5 0" fill="none" stroke="currentColor" stroke-width="2"/>',
      admin: '<path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z"/>',
      wipe: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' };
    const sv = (k) => `<i class="fm-pf-i"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SV[k]}</svg></i>`;
    const tg = (act, t, on) => `<button class="fm-pf-tg ${on ? 'on' : ''}" data-act="${act}">${sv(act)}<span>${t}<small>${on ? 'Включено' : 'Выключено'}</small></span><em class="fm-sw"><i></i></em></button>`;
    const row = (attr, k, t) => `<button class="fm-pf-row" ${attr}>${sv(k)}<span>${t}</span><b>›</b></button>`;
    const draw = () => { el.innerHTML = `<div class="fm-prf">
        <div class="fm-pf-me"><span class="fm-ava big">${esc(u.emoji || '⚽')}</span><span><b>${esc(u.nick || 'Игрок')}</b><small>${esc(Division.name(Division.idx()))}, карточек ${own}</small></span></div>${divStats()}
        <div class="fm-pf-tgs"><button class="fm-pf-tg ${Store.d.music ? 'on' : ''}" data-act="music">${sv('music')}<span>Музыка<small>${typeof Music !== 'undefined' && Music.now && Store.d.music ? esc(Music.now().t.n) : 'Выключена'}</small></span><b class="mu-ar">›</b></button>${tg('sound', 'Звуки', !!Store.d.sound)}</div>
        <div class="fm-pf-list">
          ${row('data-fmp="coll"', 'coll', 'Коллекция')}
          ${row('data-act="refs"', 'refs', 'Пригласи друга')}
          ${JGApp.inTg() ? row('data-oa="get"', 'coll', 'Играть без интернета') : ''}
          ${row('data-act="board"', 'board', 'Таблица канала')}
          ${row('data-act="report"', 'report', 'Нашёл ошибку')}
          ${typeof Beta !== 'undefined' && Beta.role() ? row('data-fmp="beta"', 'report', 'Бета-тест') : ''}
          ${Store.d.admin ? row('data-fmp="stats"', 'board', 'Статистика').replace('fm-pf-row', 'fm-pf-row adm') : ''}
          ${Store.d.admin ? row('data-fmp="admin"', 'admin', 'Админка').replace('fm-pf-row', 'fm-pf-row adm') : Store.d.ecoNoAdmin && typeof Eco !== 'undefined' && Eco.on() ? row('data-fmp="claim"', 'admin', 'Стать админом (тест)').replace('fm-pf-row', 'fm-pf-row adm') : ''}
          ${typeof CONFIG !== 'undefined' && CONFIG.stage ? row('data-act="wipe"', 'wipe', 'Начать заново (только превью)').replace('fm-pf-row', 'fm-pf-row danger') : ''}
        </div><button class="fm-sh-x" aria-label="Закрыть">✕</button></div>`; };
    draw(); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.fm-sh-x')) return close();
      const p = e.target.closest('[data-fmp]'); if (p) { close(); if (p.dataset.fmp === 'coll') { tab = 'coll'; render(); }
        else if (p.dataset.fmp === 'stats') AStats.open(); else if (p.dataset.fmp === 'admin') adminSheet(); else if (p.dataset.fmp === 'beta') Beta.open();
        else if (p.dataset.fmp === 'claim') Eco.post('a_claim', {}).then((r) => { if (r && r.ok) { Store.d.admin = true; Store.d.ecoNoAdmin = false; Store.save(); toast('Ты админ проверочного сервера'); adminSheet(); } else toast('Админ уже есть'); });
        return; }
      const a = e.target.closest('[data-act]'); if (a && /^(music|sound)$/.test(a.dataset.act)) setTimeout(draw, 50);
      else if (a) close();
    });
  }
  // ---- админка (5.11, только превью): свои трофеи, монеты, лаймовые очки, мячи, уровень пропуска ----
  function adminSheet() {
    const el = document.createElement('div'); el.className = 'fm-sheet fm-adm';
    const draw = () => { const R = Rewards.S(); el.innerHTML = `<div class="fm-prf adm">
        <div class="fm-pf-me"><span class="fm-ava big">🛠</span><span><b>Админка</b><small>Меняет только твой аккаунт · проверочный сервер</small></span></div>
        <div class="adm-g"><small>Трофеи</small><button class="fm-btn gold" data-adm="tro-max" style="width:100%;margin-bottom:6px">Все трофеи (15 000)</button><div class="adm-row"><button class="fm-btn" data-adm="tro:-1000">−1000</button><input id="adm-tro" type="number" min="0" max="15000" step="100" value="${R.trophies}"><button class="fm-btn" data-adm="tro:1000">+1000</button><button class="fm-btn gold" data-adm="tro-save">Сохранить</button></div></div>
        <div class="adm-g"><small>Выдать себе</small><div class="adm-row">
          <button class="fm-btn" data-adm="coins">${coin} +10 000</button><button class="fm-btn limeb" data-adm="lime">${Lime.ico()} +1 000</button>
          <button class="fm-btn" data-adm="angry">Паки: по одному каждого</button><button class="fm-btn" data-adm="pass">Пропуск +5 ур.</button></div></div>
        <p class="mk-note">У тебя: ${Rewards.packsN()} неоткрытых паков · пропуск ур. ${Rewards.passLevel()} · ${Lime.n()} лаймовых очков</p>
        <button class="fm-sh-x" aria-label="Закрыть">✕</button></div>`; };
    draw(); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); render(); };
    el.addEventListener('click', async (e) => {
      if (e.target === el || e.target.closest('.fm-sh-x')) return close();
      const b = e.target.closest('[data-adm]'); if (!b) return; const a = b.dataset.adm, inp = el.querySelector('#adm-tro'); Sound.play('tap');
      if (a.startsWith('tro:')) { inp.value = Math.max(0, Math.min(15000, (+inp.value || 0) + +a.split(':')[1])); return; }
      b.disabled = true;
      try {
        if (a === 'tro-max') { inp.value = 15000; const r = await Eco.post('a_tro', { tro: 15000 }); if (!r || !r.ok) throw new Error(r && r.error); Rewards.S().trophies = r.tro; Store.save(); toast(`Трофеи: ${r.tro}`); }
        if (a === 'tro-save') { const r = await Eco.post('a_tro', { tro: +inp.value || 0 }); if (!r || !r.ok) throw new Error(r && r.error); Rewards.S().trophies = r.tro; Store.save(); toast(`Трофеи: ${r.tro}`); }
        if (a === 'coins' || a === 'lime') { const r = await Eco.post('a_give', a === 'coins' ? { coins: 10000 } : { lime: 1000 }); if (!r || !r.ok) throw new Error(r && r.error); Eco.apply(r); toast('Готово'); }
        if (a === 'angry') { Rewards.givePacks([0, 1, 2, 3, 4], true); toast('Пять паков ждут в магазине'); }
        if (a === 'pass') { Rewards.passSync().xp += 5 * Rewards.PASS_STEP; Store.save(); toast('Пропуск +5 уровней'); }
      } catch (err) { toast('Не получилось: ' + (err.message || 'нет связи')); }
      b.disabled = false; draw(); if (typeof Coins !== 'undefined') Coins.render();
    });
  }
  function packSheet(id) {
    const x = packList().find((p) => p.id === id); if (!x) return;
    const P0 = Cards.PACKS[x.level], P = { ...P0, w: effW(P0.w) }, tot = P.w.reduce((a, w) => a + w[1], 0);
    const el = document.createElement('div'); el.className = `fm-sheet lv${x.level}`;
    el.innerHTML = `<div class="fm-sh-card">
        <div class="fm-sh-art"><i class="fm-st-rays"></i><img src="img/packs/fp${x.level}-360.webp?v=f1" alt="" draggable="false"></div>
        <div class="fm-sh-info">
          <small>Пак</small><b>${esc(x.name)}</b>
          <span class="fm-chips">${chips(x).map((c) => `<em>${esc(c)}</em>`).join('')}</span>
          <p class="fm-sh-h">Шанс каждой карты</p>
          <div class="fm-odds">${P.w.map(([r, n]) => `<span class="${r}"><small>${esc(Cards.RAR[r].n)}</small><i><u style="width:${Math.max(2, (n / tot) * 100)}%"></u></i><b>${n}%</b></span>`).join('')}</div>
          <p class="fm-sh-n">${Eco.on() ? 'Повторы остаются в клубе — их можно продать за монеты.' : 'Повторы дают монеты.'} ИПК-карты из паков не выпадают.</p>
          <div class="fm-sh-buy">${x.coins ? `<button class="fm-btn gold" data-fm-buyc="${x.id}">Открыть ${coin}${x.coins}</button>` : ''}${x.stars ? `<button class="fm-btn star" data-fm-buys="${x.id}">${StarShop.free() ? 'Бесплатно' : x.stars} ⭐</button>` : ''}</div>
        </div>
        <button class="fm-sh-x" aria-label="Закрыть">✕</button></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.fm-sh-x')) { Sound.play('tap'); return close(); }
      const c = e.target.closest('[data-fm-buyc]'); if (c) { Sound.play('tap'); if (StarShop.buyCoinsNow(c.dataset.fmBuyc)) { close(); setTimeout(render, 400); } return; }
      const st = e.target.closest('[data-fm-buys]'); if (st) { Sound.play('tap'); close(); document.dispatchEvent(new CustomEvent('ss-buy', { detail: st.dataset.fmBuys })); }
    });
  }

  // ---------- Коллекция (28.10): как «Звёздные подписания» в FC — слева счётчик, поиск и фильтры, справа сетка ----------
  // Только вид: карточки и их число берутся из Cards (owned/spare), ничего не начисляется.
  const CQ = { view: 'my', dup: '', mine: true, rar: '', pos: '', q: '', sort: 'r', n: 48 };
  const RARG = [['', 'Все'], ['silver', 'Серебро'], ['gold', 'Золото'], ['legend', 'Легенды'], ['sp', 'Особые']];
  const POSG = [['', 'Все'], ['gk', 'Вратари'], ['def', 'Защита'], ['mid', 'Полузащита'], ['att', 'Атака']];
  const POSOF = { 'ВРТ': 'gk', 'ЦЗ': 'def', 'ЛЗ': 'def', 'ПЗ': 'def', 'ЦОП': 'mid', 'ЦП': 'mid', 'ЦАП': 'mid', 'ЛП': 'mid', 'ПП': 'mid', 'ФРВ': 'att', 'ЛВ': 'att', 'ПВ': 'att' };
  const SPECIAL = new Set(['jack', 'jg', 'future', 'forgotten', 'ps', 'psp']);
  const own = (c) => (Cards.owned ? Cards.owned(c.key) : 0) > 0;
  function collList() {
    const q = CQ.q.trim().toLowerCase();
    let L = Cards.all().filter((c) => (!CQ.mine || own(c))
      && (!CQ.dup || Cards.spare(c.key) > 1)
      && (!CQ.rar || (CQ.rar === 'sp' ? SPECIAL.has(c.rar) : c.rar === CQ.rar))
      && (!CQ.pos || POSOF[c.pos] === CQ.pos)
      && (!q || c.name.toLowerCase().includes(q) || (c.club || '').toLowerCase().includes(q)));
    const nm = (a, b) => a.name.localeCompare(b.name, 'ru');
    L.sort(CQ.sort === 'name' ? nm : (a, b) => b.r - a.r || nm(a, b));
    return L;
  }
  function collGrid() {
    const L = collList(), shown = L.slice(0, CQ.n);
    if (!L.length) return `<p class="fm-none fm-cnone">${CQ.dup ? 'Повторов нет' : CQ.mine ? 'Таких карточек пока нет. Они выпадают из паков в магазине' : 'Ничего не нашлось'}</p>`;
    return shown.map((c) => { const has = own(c), n = Cards.spare ? Cards.spare(c.key) : 0;
      return `<button class="fm-cc ${has ? '' : 'no'}" data-fm-card="${esc(c.key)}">${Cards.html(c, { w: 96, locked: !has })}${n > 1 ? `<i class="fm-cn">×${n}</i>` : ''}</button>`; }).join('')
      + (L.length > shown.length ? `<button class="fm-btn fm-cmore" data-fm-more>Показать ещё · ${L.length - shown.length}</button>` : '');
  }
  // 23.11: пак коллекции — дешёвый, в основном новые для коллекции карточки (ECON.coll); превью — через сервер
  let collBusy = false;
  async function buyColl() {
    if (collBusy || Eco.away()) return; const P = ECON.coll;
    if ((Store.d.coins || 0) < P.price) return toast('Недостаточно монет');
    collBusy = true;
    try {
      let keys;
      if (typeof Eco !== 'undefined' && Eco.on()) { const r = await Eco.pack(P.id); if (!r || !r.ok) { toast(r && r.error === 'not enough coins' ? 'Недостаточно монет' : 'Сервер не ответил — монеты не списаны'); return; } keys = r.keys || (r.cards || []).map((x) => x.key || x); }
      else { keys = Cards.collCards(); Store.d.coins -= P.price; }
      const res = Cards.add(keys, typeof Eco !== 'undefined' && Eco.on() ? { server: true } : undefined); Coins.render(); if (typeof Rewards !== 'undefined') Rewards.refresh();
      PackOpen.reveal(res, () => { if (tab === 'coll') render(); }, { pack: 0, name: P.name });
    } finally { collBusy = false; }
  }
  // 23.11: галерея как в основной игре (Cards.album: лиги → клубы → карточки, «Можно забрать», «Почти собраны», награды за сбор),
  // сверху — пак коллекции; карточку открывает своё окно (cardView)
  function coll() {
    const pk = `<button class="fm-clpk" data-fm-collpk><img src="img/packs/fp0-360.webp?v=f1" alt=""><span><b>Пак коллекции</b><small>6 карт · 4 новых</small></span><em><i class="coin"></i>${(ECON.coll.price).toLocaleString('ru-RU')}</em></button>`;
    const A = Cards.all(), n = A.filter(own).length, on = (k, v) => (CQ[k] === v ? 'on' : '');
    const seg = `<div class="fm-seg cmy-seg"><button class="${on('view', 'my')}" data-fm-cf="view:my">Мои · ${n}</button><button class="${on('view', 'all')}" data-fm-cf="view:all">Альбом</button></div>`;
    if (CQ.view === 'all') return `<div class="cmy">${seg}<div class="fm-gal">${pk}${Cards.album()}</div></div>`;
    CQ.mine = true;
    return `<div class="cmy">${seg}
      <div class="cmy-t"><input class="fm-cq" type="search" placeholder="Найти игрока или клуб" value="${esc(CQ.q)}" autocomplete="off"><button class="fm-sort" data-fm-sort>${CQ.sort === 'name' ? 'По имени' : 'По рейтингу'}</button></div>
      <div class="fm-chips2">${POSG.map(([v, t]) => `<button class="${on('pos', v)}" data-fm-cf="pos:${v}">${t}</button>`).join('')}<button class="${CQ.dup ? 'on' : ''}" data-fm-cf="dup:${CQ.dup ? '' : '1'}">Повторы</button></div>
      <div class="fm-cg">${collGrid()}</div></div>`;
  }
  // карточка крупно: качается в 3D за пальцем, справа цифры; ‹ › — соседние в текущем списке
  function cardView(key) {
    let L = collList(), i = L.findIndex((c) => c.key === key); if (i < 0) { L = [Cards.get(key)].filter(Boolean); i = 0; } // не из текущего списка (галерея, главная) — только эта карточка
    const el = document.createElement('div'); el.className = 'fm-sheet fm-cv-w';
    const draw = () => { const c = L[i] || Cards.get(key), has = own(c), gk = c.pos === 'ВРТ', N = gk ? ['НЫР', 'РУК', 'УДР', 'РЕА', 'СКР', 'ПОЗ'] : ['СКР', 'УДР', 'ПАС', 'ДРБ', 'ЗАЩ', 'ФИЗ'], st = (Cards.stats ? Cards.stats(c) : c.st) || Array(6).fill(c.r);
      const big = innerHeight > innerWidth ? Math.min(230, Math.floor(innerWidth * 0.58), Math.floor((innerHeight - 400) / 1.5)) : Math.min(220, Math.floor((innerHeight - 100) / 1.5)); // 19.12: стоя — карточка сверху, цифры под ней
      el.innerHTML = `<div class="fm-cv ${esc(c.rar)}">
        <div class="fm-cv-stage"><i class="fm-st-rays"></i><div class="fm-cv-card">${Cards.html(c, { w: big, locked: !has })}</div></div>
        <div class="fm-cv-info">
          <small>${esc(Cards.RAR[c.rar] ? Cards.RAR[c.rar].n : '')}</small><b>${esc(c.name)}</b>
          <p>${esc(c.pos)} · ${esc(c.club || c.series || '')}<br>${esc(c.flag || '')} ${esc(c.nat || '')}${c.lg ? ' · ' + esc(c.lg) : ''}</p>
          <div class="fm-pi-st">${N.map((n, k) => `<span><small>${n}</small><i><u style="width:${Math.max(4, Math.min(100, st[k]))}%" class="${st[k] >= 85 ? 'hi' : st[k] >= 70 ? 'mid' : 'lo'}"></u></i><b>${st[k]}</b></span>`).join('')}</div>
          <p class="fm-cv-own">${has ? `В клубе: ×${Cards.spare ? Cards.spare(c.key) : 1}` : 'Ещё нет в клубе — может выпасть из пака'}</p>
          ${has ? `<div class="fm-cv-act">${typeof Lime !== 'undefined' ? '<button class="fm-btn limeb" data-cv-up>Прокачать</button>' : ''}${Eco.on() && !(typeof Lime !== 'undefined' && Lime.up(c.key)) ? '<button class="fm-btn" data-cv-sell>Продать</button>' : ''}</div>` : ''}
          <div class="fm-pi-btn"><button class="fm-btn" data-cv="-1" aria-label="Предыдущая">‹</button><span class="fm-cv-n">${i + 1} / ${L.length}</span><button class="fm-btn" data-cv="1" aria-label="Следующая">›</button></div>
        </div><button class="fm-sh-x" aria-label="Закрыть">✕</button></div>`;
      if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(el); };
    draw(); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
    // наклон карточки за пальцем
    el.addEventListener('pointermove', (e) => { const cd = el.querySelector('.fm-cv-card'); if (!cd) return; const r = cd.getBoundingClientRect(), cl = (v) => Math.max(-0.5, Math.min(0.5, v)), x = cl((e.clientX - r.left) / r.width - 0.5), y = cl((e.clientY - r.top) / r.height - 0.5); if (e.pointerType !== 'mouse' && !e.buttons) return; // наклон — не больше ±12°, на телефоне только пока палец на экране
      cd.style.setProperty('--rx', `${(-y * 18).toFixed(1)}deg`); cd.style.setProperty('--ry', `${(x * 24).toFixed(1)}deg`); cd.classList.add('hand'); });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { const cd = el.querySelector('.fm-cv-card'); if (cd) cd.classList.remove('hand'); }));
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.fm-sh-x')) { Sound.play('tap'); return close(); }
      const st = e.target.closest('[data-cv]'); if (st) { Sound.play('tap'); i = (i + +st.dataset.cv + L.length) % L.length; return draw(); }
      if (e.target.closest('[data-cv-up]')) { Sound.play('tap'); const k = (L[i] || {}).key; close(); return Lime.open(k); }
      if (e.target.closest('[data-cv-sell]')) { Sound.play('tap'); const k = (L[i] || {}).key; close(); return Market.sellSheet(k); }
    });
  }

  // ---------- сборка ----------
  let root = null;
  function render() {
    if (!root || !on()) return;
    if (OFFAPP && tab !== 'career' && tab !== 'modes') tab = 'start';
    if (tab === 'career') { tab = 'start'; if (typeof CMode !== 'undefined') CMode.open(); } // карьера — отдельный режим поверх меню (js/careermode.js)
    if (tab === 'store' && sub.store === 'market') { sub.store = 'top'; tab = 'market'; }
    if (tab === 'market' && !ECON.market.on) tab = 'coll'; // торговля выключена — старые ссылки ведут в коллекцию
    if (tab === 'play' && typeof Division !== 'undefined' && Division.S().last && !Division.S().last.seen) tab = 'div'; // после матча дивизиона — сразу итог
    park();
    if (tab === 'team' && root && root.dataset.view !== 'team') { focusI = -1; swapI = -1; } // 23.11: вход в «Команду» — всегда весь состав (камера тоже на общем виде)
    const body = HOST[tab] ? `<div class="fm-host fm-host-${tab}"></div>` : { start, play, team, match, story: () => Story.view(), events, quests, store, coll, modes, div: divView, league: leagueView, market: () => Market.render() }[tab]();
    const entering = tab === 'team' && root.dataset.view !== 'team', mv9 = typeof Move !== 'undefined' && Move.snap(root), same9 = root.dataset.view === tab, sub9 = root.dataset.sub || ''; root.dataset.sub = `${tab}:${sub[tab] || ''}`;
    root.dataset.view = tab;
    const oldTrk = root.querySelector('.ps2-track'), keepX = oldTrk && root.dataset.view === tab ? oldTrk.scrollLeft : null;
    const pinEl = root.querySelector('.fm-slot3.pin'), pinT = pinEl && pinEl.style.transform, pinI = pinEl && pinEl.dataset.i;
    const oldPos = {}; root.querySelectorAll('.fm-slot3').forEach((el) => { oldPos[el.dataset.i] = el.style.transform; }); // 23.11: карточки после перерисовки — с прежнего места, без прыжка в угол
    const rdBox = () => { let e = root.querySelector('.rd3'); while (e && e !== root) { if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e; e = e.parentElement; } return null; }, rdY = root.querySelector('.rd3') ? (rdBox() || {}).scrollTop : null; // путь трофеев не прыгает после «Забрать»
    root.innerHTML = `${top()}<main class="fm-main">${body}</main>${nav()}`;
    { const bx = rdBox(); if (bx) { const go = root.querySelector('.rd3-r.ready') || root.querySelector('.rd3-me'); if (rdY !== null && rdY !== undefined) bx.scrollTop = rdY; else if (go) bx.scrollTop = Math.max(0, go.getBoundingClientRect().top - bx.getBoundingClientRect().top - 170); } }
    root.querySelectorAll('.fm-slot3').forEach((el) => { if (oldPos[el.dataset.i]) el.style.transform = oldPos[el.dataset.i]; });
    if (tab === 'team' && focusI >= 0 && pinT && String(focusI) !== pinI) { const ne = root.querySelector(`.fm-slot3[data-i="${focusI}"]`); if (ne) { ne.style.transform = pinT; ne.classList.add('swapin'); } } // «‹ ›»: новый игрок появляется на месте прежнего
    { const trk = root.querySelector('.ps2-track'); if (trk) { // пропуск: после «Забрать» дорожка не прыгает, при входе — встаёт на текущий уровень
      if (keepX !== null) trk.scrollLeft = keepX; else { const c = trk.children[+trk.dataset.cur || 0]; if (c) trk.scrollLeft = Math.max(0, c.offsetLeft - trk.clientWidth / 2 + c.offsetWidth / 2); } } }
    if (typeof Coins !== 'undefined') Coins.render();
    if (mv9 && tab !== 'team') { Move.play(root, mv9, same9 && sub9 === root.dataset.sub); if (same9 && sub9 !== root.dataset.sub) Move.come(root.querySelector('.fm-main'), 0); } // цифры досчитываются, полоски дотягиваются, строки переезжают (js/move.js)
    lastPlace = '';
    // вход в «Команду» (5.11): камера сразу на поле (без наезда), карточки — сразу, с коротким появлением
    // 22.11: карточки ждут, пока сцена отрисуется (первые кадры после входа телефон занят 3D), и только потом выпрыгивают по очереди —
    // иначе анимация пролетала за время этих кадров и состав просто «появлялся»
    if (bg3) { bg3.view({ market: 'store', story: 'quests', match: 'play', modes: 'events', career: 'events', start: 'play' }[tab] || tab, entering); bg3.onFrame = tab === 'team' ? placeCards : null; syncMen(); placeCards(); }
    // 23.11 (переписано): появление состава — Web Animations прямо на каждой карточке (видеокарта, 60 кадров), без классов и CSS-таймеров.
    // Карточки скрыты первые 90 мс (пока экран собирается и встают позиции), затем волной от дальних к ближним:
    // опускаются сверху с прозрачности, чуть «пружинят» и садятся на место.
    // 20.12 (переписано): появление состава запускает placeCards, когда места карточек уже посчитаны (раньше анимация шла
    // с мест до расчёта, и карточки «прыгали»). До этого карточки скрыты классом fm-pre.
    if (entering && tab === 'team' && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const tm = root.querySelector('.fm-team'); if (tm) { tm.classList.add('fm-pre'); entryPend = true; entrySig = ''; entryT0 = performance.now(); lastPlace = ''; if (bg3) placeCards(); } }
    { const h3 = tab === 'play' && root.querySelector('.hm-star-3d'); if (h3 && typeof Hero3D !== 'undefined') Hero3D.mount(h3, Cards.get(h3.dataset.key)); } // 23.11: звезда команды — 3D-игрок чеканит мяч
    if (tab === 'market') Market.load();

    if (!render.pre && typeof Squad !== 'undefined' && Cards.preload) { render.pre = 1; const go = () => { try { Cards.preload(Squad.S().xi); } catch (e) { /* нет состава */ } }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1500); }
    if (HOST[tab]) { const n = document.getElementById(HOST[tab][0]), h = root.querySelector('.fm-host'); if (n && h) h.appendChild(n); }
  }
  // Telegram во весь экран: сверху ряд его кнопок («Назад»/«Закрыть» слева, «⋁ …» справа). Свою шапку ставим в этот
  // же ряд — между кнопками, чтобы не терять высоту экрана лёжа.
  function insets() {
    let sa = 0, ca = 0;
    try { sa = (TG && TG.safeAreaInset && TG.safeAreaInset.top) || 0; ca = (TG && TG.contentSafeAreaInset && TG.contentSafeAreaInset.top) || 0; } catch (e) { /* не в Telegram */ }
    const st = document.documentElement.style;
    st.setProperty('--fm-sa', sa + 'px'); st.setProperty('--fm-ca', ca + 'px');
    if (root) root.classList.toggle('tgbar', ca > 0);
    document.body.classList.toggle('fm-tgbar', ca > 0); // внутренние экраны тоже ставят шапку в ряд кнопок Telegram
  }
  // 20.12: награды «Голевого момента» (prototypes/hero) — режим копит их в localStorage, игра забирает при возвращении
  function heroClaim() {
    let g = null; try { g = JSON.parse(localStorage.getItem('jg.hero.pending') || 'null'); localStorage.removeItem('jg.hero.pending'); } catch (e) { g = null; }
    if (!g || !(g.coins || g.lime)) return;
    if (g.coins) Coins.add(g.coins / (typeof Eco !== 'undefined' && Eco.K ? Eco.K() : 1)); // Coins.add сам умножает на шкалу экономики (×10) — начисляем ровно показанное
    if (g.lime && typeof Lime !== 'undefined' && Lime.add) Lime.add(g.lime, 'hero');
    toast('История: ' + [g.coins ? `+${g.coins} монет` : '', g.lime ? `+${g.lime} лаймовых` : ''].filter(Boolean).join(' · '));
    if (typeof render === 'function') setTimeout(render, 300);
  }
  addEventListener('pageshow', () => setTimeout(heroClaim, 800)); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(heroClaim, 500); });
  function init() {
    root = document.createElement('div'); root.id = 'fcm'; root.className = 'fcm';
    insets();
    try { if (TG && TG.onEvent) ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged'].forEach((ev) => TG.onEvent(ev, insets)); } catch (e) { /* старый Telegram */ }
    // 3D-стадион — отдельный слой под оболочкой: render() переписывает оболочку, холст остаётся
    const bgHost = document.createElement('div'); bgHost.className = 'fcm-bg'; bgHost.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bgHost);
    document.body.appendChild(root);
    document.body.classList.toggle('fcm-on', on());
    const land = { matches: true }; // 19.12: новый вид и стоя
    const shown = () => on() && land.matches && !document.body.classList.contains('ck-on') && (!document.body.dataset.scr || document.body.dataset.scr === 'hub') && !(typeof Modal !== 'undefined' && Modal.isOpen);
    if (OFFAPP) { window.__fm3d = true; dispatchEvent(new Event('fm3d')); } else if (typeof Arena3D !== 'undefined') Arena3D.backdrop(bgHost, () => shown() && tab !== 'start' && tab !== 'modes').then((b) => {
      if (b) { bg3 = b; b.view(tab, true); document.body.classList.add('fm3d'); render(); }
      window.__fm3d = true; dispatchEvent(new Event('fm3d')); // экран загрузки ждёт стадион (index.html, Boot)
    }).catch((e) => { console.warn('FCM 3D', e); window.__fm3d = true; dispatchEvent(new Event('fm3d')); });
    // Старые экраны оболочки в новом виде не открываются: ведём в новые разделы (раньше пропуск, задания, галерея, состав, профиль
    // открывали прежнюю игру). Игры и викторины (остальные экраны) открываются как обычно.
    const OLD = { rewards: () => { tab = 'quests'; sub.quests = 'pass'; }, shop: () => { tab = 'store'; }, squad: () => { tab = 'team'; }, profile: () => setTimeout(profileSheet, 0), achievements: () => setTimeout(profileSheet, 0), hub: () => { if (HOST[tab]) tab = 'play'; } };
    const show0 = Screens.show.bind(Screens);
    if (typeof Rewards !== 'undefined') { const open0 = Rewards.open; Rewards.open = (t) => { if (!on()) return open0(t); Modal.close();
      if (HOST[tab] === HOST.sbc && !t) { tab = 'team'; show0('hub'); return render(); } if (t === 'cards') tab = 'coll'; else { tab = 'quests'; sub.quests = t === 'road' ? 'road' : t === 'quests' ? 'day' : 'pass'; } show0('hub'); render(); }; }
    Screens.show = (id) => {
      if (on() && HOST[id]) { tab = id; show0('hub'); Screens.current = id; if (typeof Modal !== 'undefined' && Modal.isOpen) Modal.close(); render(); return; }
      if (on() && OLD[id] && !(id === 'squad' && window.__sqPlay)) { OLD[id](); show0('hub'); if (typeof Modal !== 'undefined' && Modal.isOpen && id !== 'hub') Modal.close(); render(); return; } show0(id); };
    render();
    root.addEventListener('click', (e) => {
      if (typeof Story !== 'undefined' && Story.click(e, render)) return;
      { const gx = e.target.closest('[data-gx]'); if (gx) { Sound.play('tap'); const n = root.querySelector('#gx-' + gx.dataset.gx), m = root.querySelector('.fm-main'); if (n && m) m.scrollTo({ top: n.offsetTop - 6, behavior: 'smooth' }); return; } }
      if (tab === 'market' && Market.click(e)) return;
      if (tab === 'events' && sub.events === 'car' && typeof ClubPath !== 'undefined' && ClubPath.click(e, carGo, render)) return;
      if (e.target.closest('[data-fm-hback]')) { Sound.play('tap'); if (tab === 'sbc') { const b = document.getElementById('sbc-back'); if (b) b.click(); return; } tab = tab === 'myclub' ? 'play' : 'play'; Screens.current = 'hub'; return render(); }
      const t = e.target.closest('[data-fm-tab]'); if (t) { Sound.play('tap'); if (t.dataset.fmTab === 'career' && typeof CMode !== 'undefined') return CMode.open(); if (HOST[Screens.current]) Screens.current = 'hub'; tab = t.dataset.fmTab; swapI = -1; if (focusI >= 0) { focusI = -1; if (bg3) bg3.unfocus(); } render(); root.querySelector('.fm-main').scrollTop = 0; return; }
      const s = e.target.closest('[data-fm-sub]'); if (s) { Sound.play('tap'); const [k, v] = s.dataset.fmSub.split(':'); sub[k] = v; render(); return; }
      if (e.target.closest('[data-fm-auto]')) { Sound.play('whistle'); haptic('ok'); Squad.auto(); return render(); }
      if (e.target.closest('[data-fm-swap]')) { Sound.play('tap'); return openSwap(focusI); }
      const em = e.target.closest('[data-fm-empty]'); if (em) { Sound.play('tap'); const i = +em.dataset.fmEmpty; focusI = i; return openSwap(i); }
      if (e.target.closest('[data-fm-swx]')) { Sound.play('tap'); const i = swapI; swapI = -1; return focusOn(Cards.get(Squad.S().xi[i]) ? i : -1); }
      if (e.target.closest('[data-fm-rm]')) { Sound.play('tap'); const s2 = Squad.S(); s2.xi[swapI] = null; Store.save(); swapI = -1; focusI = -1; bg3.unfocus(); return render(); }
      const pk2 = e.target.closest('[data-fm-pick]'); if (pk2) { Sound.play('coin'); haptic('pop'); const i = swapI; Squad.put(i, pk2.dataset.fmPick); swapI = -1; focusOn(i);
        const el = root.querySelector(`.fm-slot3[data-i="${i}"] .cc`); if (el && el.animate) el.animate([{ transform: 'translateY(-80px) rotateY(180deg) scale(1.3)', opacity: 0 }, { transform: 'rotateY(-10deg) scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
        return; }
      const pl = e.target.closest('[data-fm-pl]'); if (pl) { Sound.play('tap'); return focusOn(+pl.dataset.fmPl === focusI ? -1 : +pl.dataset.fmPl); }
      if (e.target.closest('[data-fm-unfocus]')) { Sound.play('tap'); return focusOn(-1); }
      const stp = e.target.closest('[data-fm-step]'); if (stp) { Sound.play('tap'); const xi = Squad.S().xi, d = +stp.dataset.fmStep; let i = focusI;
        for (let n = 0; n < 11; n++) { i = (i + d + 11) % 11; if (Cards.get(xi[i])) break; } return focusOn(i); }
      if (e.target.closest('.fm-me[data-act="profile"]')) { e.stopPropagation(); Sound.play('tap'); return profileSheet(); }
      const co = e.target.closest('[data-act="collection"]'); if (co) { e.stopPropagation(); Sound.play('tap'); tab = 'coll'; render(); return; }
      const cf = e.target.closest('[data-fm-cf]'); if (cf) { Sound.play('tap'); const [k, v] = cf.dataset.fmCf.split(':'); CQ[k] = k === 'mine' ? !!v : v; CQ.n = 48; render(); return; }
      if (e.target.closest('[data-fm-sort]')) { Sound.play('tap'); CQ.sort = CQ.sort === 'r' ? 'name' : 'r'; render(); return; }
      if (e.target.closest('[data-fm-more]')) { Sound.play('tap'); CQ.n += 48; const g = root.querySelector('.fm-cg'); if (g) { g.innerHTML = collGrid(); if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(g); } return; }
      const cc = e.target.closest('[data-fm-card]'); if (cc) { Sound.play('tap'); return cardView(cc.dataset.fmCard); }
      if (e.target.closest('[data-lg-claim]')) { Sound.play('tap'); return League.claim(() => { if (tab === 'league') render(); }); }
      if (e.target.closest('[data-lg-post]')) { Sound.play('tap'); return leaguePost(); }
      if (e.target.closest('[data-fm-collpk]')) { Sound.play('tap'); return buyColl(); }
      if (tab === 'coll') { const cc = e.target.closest('.cl-cell [data-card]'); if (cc && Cards.get(cc.dataset.card)) { Sound.play('tap'); return cardView(cc.dataset.card); }
        const r = Cards.onClick(e); if (r === true) { const sc = root.querySelector('.fm-main'); render(); if (Cards.takeJump()) { const m = root.querySelector('.fm-main'); if (m) m.scrollTop = 0; } else if (sc) { /* остаёмся на месте */ } return; } if (r) return; }
      const lkb = e.target.closest('[data-fm-lock]'); if (lkb) { Sound.play('tap'); return toast(`Откроется на ${lkb.dataset.fmLock} трофеях — играй матчи в дивизионах`); }
      const go = e.target.closest('[data-fm-go]'); if (go) { Sound.play('tap'); const [t, v] = go.dataset.fmGo.split(':'); tab = t; sub[t] = v; return render(); }
      if (e.target.closest('[data-fm-car]')) { Sound.play('tap'); tab = 'events'; sub.events = 'car'; return render(); }
      const sd = e.target.closest('[data-fm-slide]'); if (sd) { Sound.play('tap'); slideT = Date.now(); return slideTo(+sd.dataset.fmSlide); }
      const nd = e.target.closest('[data-fm-node]'); if (nd) { Sound.play('tap'); return nodeSheet(+nd.dataset.fmNode); }
      const pk = e.target.closest('[data-fm-pk]'); if (pk) { Sound.play('tap'); return packSheet(pk.dataset.fmPk); }
      const m = e.target.closest('[data-fm-mode]'); if (m) { Sound.play('tap'); return startMode(m.dataset.fmMode); }
      { const pb = e.target.closest('[data-dv-play]'); if (pb) { Sound.play('tap'); return kickToPlay(pb); } }
      if (e.target.closest('[data-dv-week]')) { Division.claimWeek(); return setTimeout(render, 60); }
      if (e.target.closest('[data-dv-team]')) { Sound.play('tap'); tab = 'team'; return render(); }
      const ps = e.target.closest('[data-fm-ps]'); if (ps) { const [line, i] = ps.dataset.fmPs.split(':'); Rewards.claimPass(+i, line); return setTimeout(render, 50); }
      if (e.target.closest('[data-fm-psbuy]')) { Sound.play('tap'); return Rewards.buyPass(); }
      if (e.target.closest('[data-bp-all]')) { Rewards.claimPassAll(); return setTimeout(render, 60); }
      if (e.target.closest('[data-bp-more]')) { bpAll = !bpAll; Sound.play('tap'); return render(); }
      if (e.target.closest('[data-rd-all]')) { roadAll = !roadAll; Sound.play('tap'); return render(); }
      const rd = e.target.closest('[data-fm-road]'); if (rd) { Rewards.claimRoad(+rd.dataset.fmRoad); return setTimeout(render, 50); }
      const c = e.target.closest('[data-fm-claim]'); if (c) { Rewards.claimQuest(c.dataset.fmClaim); return render(); }
      if (e.target.closest('[data-fm-gift]')) { Modal.open('<h2>Билет события</h2><p>Здесь будет подарок события: билет, который открывает главу. В макете награды ещё не выдаются — подключим их с проверкой на сервере.</p>', [{ label: 'Понятно' }]); return; }
    });
    root.addEventListener('change', (e) => { if (tab === 'market') Market.input(e); });
    root.addEventListener('input', (e) => { if (tab === 'market' && Market.input(e)) return; if (tab === 'coll' && e.target.id === 'gl-q') { Cards.onInput(e); return; } if (e.target.matches('.fm-swq')) { swapQ = e.target.value; const l = root.querySelector('.fm-swl'), tmp = document.createElement('div'); tmp.innerHTML = swapBar(); const nl = tmp.querySelector('.fm-swl'); if (l && nl) { l.replaceWith(nl); if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(nl); } return; }
      if (!e.target.matches('.fm-cq')) return; CQ.q = e.target.value; CQ.n = 48; const g = root.querySelector('.fm-cg'); if (g) { g.innerHTML = collGrid(); if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(g); } });
    setInterval(() => { if (tab !== 'play' || document.body.dataset.scr !== 'hub' || document.hidden || !root) return; pkI = (pkI + 1) % PKS.length;
      root.querySelectorAll('.fm-pf').forEach((el) => el.classList.toggle('on', +el.dataset.i === pkI)); }, 3000);
    // слайды главного баннера листаются сами раз в 6 с (после нажатия на точку — пауза)
    // (3.11) на главной один баннер — слайды не листаются
    // вернулись на главную из игры — обновить цифры (монеты, задания)
    new MutationObserver(() => { if (document.body.dataset.scr === 'hub') { render(); setTimeout(heroClaim, 400); } }).observe(document.body, { attributes: true, attributeFilter: ['data-scr'] });
  }
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    const G = window.JGStart; if (G) G.mark('экран');
    try { init(); } catch (e) { console.error('FCM', e); }
    if (G) { G.mark('экран собран'); G.reveal(() => { if (window.__lite) { render(); dispatchEvent(new Event('resize')); } window.__shown = true; dispatchEvent(new Event('jgshown')); }); }
  }, 0));
  return { render, insets, refresh: () => render(), open: (t) => { tab = t; render(); }, get tab() { return tab; } };
})();
