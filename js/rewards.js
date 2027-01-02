// Награды как в Brawl Stars:
//  • путь трофеев — за победы растут трофеи, на ступенях пути лежат награды;
//  • сезонный пропуск — 4 недели, 30 уровней; бесплатная линия всем, премиум — за звёзды Telegram;
//  • задания — 3 на день и 3 на неделю, дают очки пропуска.
// Всё хранится в Store.d.rw и уезжает в облако Telegram вместе с остальным сохранением.
'use strict';

const Rewards = (() => {
  const WIN_TROPHIES = 12, PLAY_TROPHIES = 3, MAX_TROPHIES = 15000;
  const PASS_LEVELS = 30, PASS_STEP = 300, PASS_STARS = 100; // 300 очков на уровень: пропуск идёт весь сезон, а не неделю
  const SEASON_START = Date.parse('2026-10-05T08:00:00Z'), SEASON_DAYS = 28;

  const S = () => {
    const d = Store.d;
    if (!d.rw) d.rw = {};
    const r = d.rw;
    r.trophies = Math.max(0, Math.min(MAX_TROPHIES, Math.floor(Number(r.trophies) || 0))); r.road = r.road || []; r.pending = r.pending || 0;
    // новая дорога (v2): что уже забрано по старой — считаем забранным до того же порога, чтобы не выдать дважды
    if (r.rv !== 2) { const max = Math.max(0, ...r.road.map((i) => OLD_ROAD[i] || 0)); r.road = ROAD.map(([t], i) => (t <= max ? i : -1)).filter((i) => i >= 0); r.rv = 2; }
    r.pass = r.pass || { season: 0, xp: 0, free: [], prem: [], premium: false };
    r.q = r.q || { day: '', list: [], week: '', wlist: [] };
    r.games = r.games || { week: '', ids: [] };
    return r;
  };
  const dayKey = () => Release.dayKey(); // задания меняются в 10:00 по Европе
  function addTrophies(n) {
    const r = S(), before = r.trophies;
    r.trophies = Math.min(MAX_TROPHIES, before + Math.max(0, Math.floor(Number(n) || 0)));
    return r.trophies - before;
  }
  // Одинаковое начисление трофеев во все дни недели.
  const weekend = () => false;
  const weekKey = () => Release.weekKey();
  const season = () => Math.max(1, Math.floor((Date.now() - SEASON_START) / (SEASON_DAYS * 864e5)) + 1);
  const seasonEnd = () => SEASON_START + season() * SEASON_DAYS * 864e5;

  // ---------- что может выпасть ----------
  // Содержимое пака по итоговой редкости: монеты и иногда предмет
  function contents(lv) {
    const R = PackOpen.LV[lv];
    const coins = R.prize[0] + Math.round((Math.random() * (R.prize[1] - R.prize[0])) / 5) * 5;
    // главное в паке — карточки футболистов; монеты идут довеском
    const L = typeof ECON !== 'undefined' && ECON.lime.pack ? ECON.lime.pack[Math.max(0, Math.min(4, lv))] : null; // 22.11: из каждого пака — лаймовые очки
    return { coins, cards: Cards.packCards(lv), lime: L ? L[0] + Math.floor(Math.random() * (L[1] - L[0] + 1)) : 0 };
  }
  // записать содержимое пака: монеты, карточки (повторы — монетами); вернуть, что выпало
  function commit(c) {
    if (c.coins) { Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(c.coins); }
    if (c.lime && typeof Lime !== 'undefined') Promise.resolve(Lime.add(c.lime, 'pack')).then((got) => { if (got && typeof Notify !== 'undefined') setTimeout(() => Notify.lime(got), 1500); });
    const res = Cards.add(c.cards || []);
    const dup = res.reduce((s, x) => s + x.coins, 0);
    if (dup) Coins.add(dup);
    quest('pack'); refresh();
    return res;
  }
  // карточки без пака (дорога трофеев, награды): в коллекцию и показать
  function giveCards(keys, then) {
    const res = Cards.add(keys);
    const dup = res.reduce((s, x) => s + x.coins, 0);
    if (dup) Coins.add(dup);
    refresh();
    PackOpen.reveal(res, () => { refresh(); then && then(); });
  }
  // открыть пак: minLevel — гарантированная редкость (с пути трофеев и пропуска)
  // Монеты, очки и карточки записываются до анимации: закрытая игра или ошибка на экране награду не теряют.
  async function openDrop({ title, minLevel = 0, onStart, onDone, label } = {}) {
    if (typeof Eco !== 'undefined' && Eco.live()) {
      const lv = Math.max(minLevel, typeof window.__packLv === 'number' ? window.__packLv : PackOpen.rollLevel());
      onStart && onStart();
      const c = contents(lv); if (c.coins) Coins.add(c.coins, 'pass');
      const lime = c.lime && typeof Lime !== 'undefined' ? Lime.add(c.lime, 'pack') : 0, keys = await Eco.rpack(lv, title);
      quest('pack'); refresh();
      if (!keys) { onDone && onDone(); return; }
      const res = Cards.add(keys, { server: true }), got = { coins: c.coins, cards: keys };
      PackOpen.drop({ title, minLevel: Math.min(minLevel, lv), level: lv, keep: true, label, contents: () => got, onDone,
        commit: () => { Promise.resolve(lime).then((n) => { if (n && typeof Notify !== 'undefined') setTimeout(() => Notify.lime(n), 1500); }); refresh(); return res; } });
      return;
    }
    PackOpen.drop({ title, minLevel, label, contents, commit, onStart, onDone });
  }

  // ---------- путь трофеев ----------
  // до 80 🏆 паков и карточек ещё нет (раздел открывается на 80) — ранние награды монетами
  const ROAD = [
    [10, { coins: 50 }], [25, { coins: 80 }], [50, { coins: 100 }], [80, { pack: 1 }], [100, { coins: 120 }],
    [120, { pack: 1 }], [170, { card: 'gold' }], [230, { pack: 2 }], [300, { pack: 2 }], [400, { card: 'legend' }],
    [500, { pack: 3 }], [600, { lime: 60 }], [700, { pack: 2 }], [800, { card: 'legend' }], [950, { pack: 3 }],
    [1100, { pack: 2 }], [1300, { card: 'jack' }], [1500, { pack: 3 }], [1750, { lime: 120 }], [2000, { pack: 4 }],
    // дальше дорога идёт вместе с новыми играми (по одной на 200 трофеев): награда между ними
    // 5.11: дальше — до 15 000 каждые 250: лаймовые очки, паки, монеты; на 2 500…15 000 — уникальные карточки пути (RD: в js/cards.js)
    ...Array.from({ length: 51 }, (_, i) => { const t = 2500 + i * 250, CARD = [2500, 4000, 6000, 8000, 10000, 12500, 15000];
      return [t, CARD.includes(t) ? { key: `RD:${t}` } : t % 5000 === 0 ? { pack: 4 } : [{ lime: 80 + i * 6 }, { pack: 2 }, { coins: 900 }, { lime: 100 + i * 6 }, { pack: 3 }][i % 5]]; }),
  ];
  const OLD_ROAD = [10, 25, 50, 80, 120, 170, 230, 300, 380, 470, 570, 680, 800, 950, 1100, 1300, 1500, 1750, 2000];
  const PACKNAME = ['Обычный пак', 'Сверхредкий пак', 'Эпический пак', 'Легендарный пак', 'Пак «ДЖЕКСОН!!»'];
  const PACKCOL = ['#7fe0a0', '#56d4ff', '#b98bff', '#f2cb5c', '#c6ff3d'];
  const CARDNAME = { gold: 'Золотая карточка', legend: 'Карточка-легенда', jack: 'Карточка «Джексон»' };
  function rewardLabel(r) {
    if (r.key) { const c = Cards.get(r.key); return c ? { ico: `<span class="rs-pc">${Cards.html(c, { w: 34 })}</span>`, txt: `${Cards.surname ? Cards.surname(c.name) : c.name} ${c.r}`, art: `<span class="rs-pc big">${Cards.html(c, { w: 120 })}</span>`, name: `${c.name} · ${c.r}` } : { ico: Ui.get('gift'), txt: 'Карточка', art: Ui.get('gift'), name: 'Карточка' }; }
    if (r.lime) return { ico: '<i class="lime"></i>', txt: `${r.lime}`, art: '<i class="lime big"></i>', name: `+${r.lime} лаймовых очков` };
    if (r.coins) return { ico: '<i class="coin"></i>', txt: `${r.coins}`, art: `<span class="rs-coins">${Art.img(r.coins >= 150 ? 'coinpile' : 'coins')}</span>`, name: `+${r.coins}` };
    if (r.lives) return { ico: `<span class="ui-red">${Ui.get('heart')}</span>`, txt: `×${r.lives}`, art: `<span class="rs-heart">${Ui.get('heart')}</span>`, name: `Жизни ×${r.lives}` };
    if (r.card) return { ico: `<span class="rs-card sm ${r.card}">?</span>`, txt: CARDNAME[r.card].split(' ')[0], art: `<span class="rs-card ${r.card}">?</span>`, name: CARDNAME[r.card].replace('Карточка-', '').replace('Карточка ', '') };
    if (r.skin) return { ico: `<span class="ps-skin"><img src="img/skins/${r.skin}.webp" alt=""></span>`, txt: 'Скин', art: `<span class="ps-skin"><img src="img/skins/${r.skin}.webp" alt=""></span>`, name: 'Скин «Золото»' };
    if (r.pack !== undefined) return { ico: `<span class="rw-pk" style="--c:${PACKCOL[r.pack]}"></span>`, txt: PACKNAME[r.pack].replace(' пак', '').replace('Пак «', '«'), art: PackOpen.art(r.pack, 'rs'), name: PACKNAME[r.pack].replace(' пак', '').replace('Пак «', '«') };
    return { ico: Ui.get('gift'), txt: '', art: Ui.get('gift'), name: '' };
  }
  function giveReward(r, title) {
    if (r.lime && typeof Lime !== 'undefined') { Lime.add(r.lime, /ДОРОГА/.test(title || '') ? 'road' : 'pass'); (typeof Notify !== 'undefined' ? Notify.lime(r.lime) : toast(`+${r.lime} лаймовых очков прокачки`)); }
    if (r.coins) { Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(r.coins, 'pass'); }
    if (r.lives) { Store.d.shop.lives += r.lives; Store.save(); toast(`+${r.lives} ${plural(r.lives, 'жизнь', 'жизни', 'жизней')}`); }
    if (r.pack !== undefined) openDrop({ title, minLevel: r.pack });
    if (r.card) giveCards([Cards.draw(r.card).key]);
    if (r.key && Cards.get(r.key)) giveCards([r.key]);
    if (r.skin && typeof Skins !== 'undefined') { Skins.grant(r.skin); toast('Эксклюзивный скин «Золото» — включён. Сменить можно в Профиле → Оформление'); }
    refresh();
  }
  function claimRoad(i) {
    const s = S(); if (s.road.includes(i) || s.trophies < ROAD[i][0]) return;
    s.road.push(i); Store.save(); Sound.play('coin'); haptic('ok');
    giveReward(ROAD[i][1], `ДОРОГА ТРОФЕЕВ · ${ROAD[i][0]}`);
  }

  // ---------- сезонный пропуск ----------
  // [бесплатная, премиум] на каждом уровне
  const PASS = Array.from({ length: PASS_LEVELS }, (_, i) => {
    const L = i + 1;
    // 5.11: на 10, 20 и 30 уровнях — карточки пропуска (премиум — с рейтингом выше); жизней в пропуске больше нет
    const free = L % 10 === 0 ? { key: `PS:f${L}` } : L % 5 === 0 ? { pack: 2 } : L % 2 === 0 ? { pack: 0 } : L % 4 === 3 ? { lime: 20 + L * 2 } : { coins: 30 + L * 2 };
    const prem = L === 1 ? { pack: 2 } : L % 10 === 0 ? { key: `PS:p${L}` } : L === 25 ? { pack: 4 } : L % 5 === 0 ? { pack: 3 } : L % 2 === 0 ? { pack: 1 } : L % 4 === 3 ? { lime: 40 + L * 4 } : { coins: 60 + L * 4 };
    return [free, prem];
  });
  function passSync() {
    const p = S().pass, sn = season();
    if (p.season !== sn) { p.season = sn; p.xp = 0; p.free = []; p.prem = []; p.premium = false; p.xv = 2; Store.save(); }
    if (p.xv !== 2) { p.xv = 2; p.xp *= 3; Store.save(); } // уровень был за 100 очков, стал за 300 — уровень и прогресс сохраняются
    if (Store.d.admin && !p.premium) { p.premium = true; Store.save(); } // админу пропуск бесплатно
    return p;
  }
  const passLevel = () => Math.min(PASS_LEVELS, Math.floor(passSync().xp / PASS_STEP));
  function addPassXp(n) {
    const p = passSync(), before = passLevel();
    p.xp += n; Store.save();
    const after = passLevel();
    if (after > before) setTimeout(() => (typeof Notify !== 'undefined' ? Notify.pass(after, PASS_LEVELS) : toast(`Пропуск: уровень ${after}! Забери награду во вкладке «Награды»`)), 1400);
  }
  // подробности награды пропуска (будущей или уже полученной) — только просмотр
  let psFresh = true; // открыли «Награды» заново — дорожка пропуска встаёт на текущий уровень
  // значок задания по его типу: паки, победы, матчи и игры, остальное — лист заданий
  const questArt = (d) => { const e = (d && d.ev) || ''; return /sbc|card/.test(e) ? 'qcards' : e === 'pack' ? 'qpack' : e.startsWith('win') ? 'qwin' : /^(end|game|dgame)/.test(e) ? 'qplay' : 'qlist'; };
  function passInfo(v) {
    const [line, si] = String(v).split(':'), i = +si; if (!PASS[i]) return;
    const r = PASS[i][line === 'free' ? 0 : 1], l = rewardLabel(r), p = passSync(), got = p[line === 'free' ? 'free' : 'prem'].includes(i);
    Sound.play('tap');
    Modal.open(`<div class="ps-info-m"><span class="ps-art big">${l.art}</span><h2>${esc(l.name)}</h2><p>${line === 'free' ? 'Бесплатная линия' : 'Премиум-пропуск'} · уровень ${i + 1}</p><p class="ps-st">${got ? 'Уже получено ✓' : passLevel() > i ? 'Можно забрать' : `Откроется на уровне ${i + 1}`}</p></div>`, [{ label: 'Понятно', cls: 'ghost' }]);
  }
  function claimPass(i, line) {
    const p = passSync(), L = i + 1;
    if (passLevel() < L) return;
    if (line === 'prem' && !p.premium) return buyPass();
    if (p[line].includes(i)) return;
    p[line].push(i); Store.save(); Sound.play('coin'); haptic('ok');
    giveReward(PASS[i][line === 'free' ? 0 : 1], `ПРОПУСК · УРОВЕНЬ ${L}`);
  }
  // забрать всё готовое разом: монеты и лаймовые — сразу, карточки — показом, паки — друг за другом
  function passReady() { const p = passSync(), L = passLevel(), out = []; for (let i = 0; i < L; i++) { if (!p.free.includes(i)) out.push([i, 'free']); if (p.premium && !p.prem.includes(i)) out.push([i, 'prem']); } return out; }
  function claimPassAll() {
    const p = passSync(), L = passReady(); if (!L.length) return; const packs = [], keys = []; let coins = 0, lime = 0;
    L.forEach(([i, line]) => { p[line].push(i); const r = PASS[i][line === 'free' ? 0 : 1]; if (r.pack !== undefined) packs.push(r.pack); else if (r.coins) coins += r.coins; else if (r.lime) lime += r.lime; else if (r.key && Cards.get(r.key)) keys.push(r.key); });
    if (packs.length) givePacks(packs.sort((a, b) => a - b), true); Store.save(); Sound.play('coin'); haptic('ok');
    if (lime) giveReward({ lime }, 'ПРОПУСК'); if (coins) giveReward({ coins }, 'ПРОПУСК'); const next = () => { if (packs.length) setTimeout(openPacks, 300); };
    if (keys.length) giveCards(keys, next); else next(); refresh();
  }
  async function buyPass() {
    if (typeof CONFIG !== 'undefined' && CONFIG.stage) { toast('В превью покупки отключены — это проверочная версия'); return; }
    const base = CONFIG.api;
    if (!(base && TG && TG.openInvoice && TG.initData)) { toast('Купить пропуск можно в Telegram через бота @JacksonGamesbot'); return; }
    try {
      const r = await fetch(`${base}/invoice?item=pass&season=${season()}&initData=${encodeURIComponent(TG.initData)}`).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || 'invoice');
      TG.openInvoice(r.link, (status) => {
        if (status === 'paid') { passSync().premium = true; Store.save(); confetti(); Sound.play('goal'); toast('Премиум-пропуск открыт! Забирай награды'); refresh(); }
        else if (status === 'failed') toast('Платёж не прошёл');
      });
    } catch (e) { toast('Не получилось открыть оплату. Попробуй позже'); }
  }
  // сервер подтверждает покупку (ответ /hello) — на случай, если оплатил с другого устройства
  function serverPass(seasons) { if (Array.isArray(seasons) && seasons.includes(season())) { const p = passSync(); if (!p.premium) { p.premium = true; Store.save(); refresh(); } } }

  // ---------- задания ----------
  // задания как в Brawl Stars: 4 на день, 4 на неделю и длинные сезонные — дают очки пропуска
  // 01.01: мини-игр в заданиях нет совсем (просьба пользователя): ни отдельных заданий, ни зачёта в общие
  const DAILY = [
    { id: 'play3', t: 'Сыграй 3 матча', ev: 'end', n: 3, xp: 100 },
    { id: 'play6', t: 'Сыграй 6 матчей', ev: 'end', n: 6, xp: 160 },
    { id: 'win2', t: 'Выиграй 2 матча', ev: 'win', n: 2, xp: 120 },
    { id: 'win3', t: 'Выиграй 3 матча', ev: 'win', n: 3, xp: 150 },
    { id: 'win4', t: 'Выиграй 4 матча', ev: 'win', n: 4, xp: 180 },
    { id: 'games2', t: 'Сыграй в 2 разных режимах', ev: 'dgame', n: 2, xp: 150 },
    { id: 'pack', t: 'Открой пак', ev: 'pack', n: 1, xp: 80 },
    { id: 'pack3', t: 'Открой 3 пака', ev: 'pack', n: 3, xp: 150 },
    { id: 'div', t: 'Сыграй матч в дивизионе', ev: 'end:div:match', n: 1, xp: 110 },
    { id: 'divw', t: 'Выиграй матч в дивизионе', ev: 'win:div:match', n: 1, xp: 130 },
    { id: 'div2', t: 'Сыграй 2 матча в дивизионе', ev: 'end:div:match', n: 2, xp: 140 },
    { id: 'draft', t: 'Сыграй матч в «Драфте»', ev: 'end:act:xdraft', n: 1, xp: 150 },
    { id: 'draftw', t: 'Выиграй матч в «Драфте»', ev: 'win:act:xdraft', n: 1, xp: 200 },
    { id: 'squad', t: 'Сыграй дружеский матч', ev: 'end:squad', n: 1, xp: 140 },
    { id: 'sbc', t: 'Сдай состав в «Испытаниях»', ev: 'sbc', n: 1, xp: 140 },
    { id: 'sbc2', t: 'Сдай два состава в «Испытаниях»', ev: 'sbc', n: 2, xp: 200 },
    { id: 'wch', t: 'Сыграй матч «Испытания недели»', ev: 'end:xm:wch', n: 1, xp: 140 },
    { id: 'auction', t: 'Выиграй аукцион', ev: 'win:act:auction-bot', n: 1, xp: 130 },
    { id: 'pen', t: 'Сыграй серию пенальти', ev: 'end:xm:pen', n: 1, xp: 110 },
    { id: 'penw', t: 'Выиграй серию пенальти', ev: 'win:xm:pen', n: 1, xp: 130 },
  ];
  // четыре задания дня — из четырёх разных групп, и внутри группы по кругу: вчерашнее сегодня не повторяется
  const DAYSET = [['win2', 'games2', 'play3', 'win3', 'pack', 'win4', 'play6', 'pack3'], ['div', 'divw', 'div2'],
    ['draft', 'sbc', 'wch', 'squad', 'draftw', 'sbc2'], ['pen', 'penw']];
  function dayPick(d, avail) {
    const n = Math.floor(Date.parse(d) / 864e5), out = [];
    DAYSET.forEach((G, g) => { const L = G.filter((id) => avail.some((x) => x.id === id)); if (L.length) out.push(L[(n + g * 2) % L.length]); });
    return out;
  }
  const WEEKLY = [
    { id: 'w-win15', t: 'Выиграй 15 матчей', ev: 'win', n: 15, xp: 450 },
    { id: 'w-win25', t: 'Выиграй 25 матчей', ev: 'win', n: 25, xp: 650 },
    { id: 'w-play30', t: 'Сыграй 30 матчей', ev: 'end', n: 30, xp: 400 },
    { id: 'w-games4', t: 'Сыграй в 4 разных режимах', ev: 'game', n: 4, xp: 450 },
    { id: 'w-pack8', t: 'Открой 8 паков', ev: 'pack', n: 8, xp: 450 },
    { id: 'w-draft3', t: 'Выиграй 3 матча в «Драфте»', ev: 'win:act:xdraft', n: 3, xp: 550 },
    { id: 'w-div5', t: 'Сыграй 5 матчей в дивизионе', ev: 'end:div:match', n: 5, xp: 500 },
    { id: 'w-div3', t: 'Выиграй 3 матча в дивизионе', ev: 'win:div:match', n: 3, xp: 500 },
  ];
  const SEASONAL = [
    { id: 's-win60', t: 'Выиграй 60 раз за сезон', ev: 'win', n: 60, xp: 500 },
    { id: 's-play120', t: 'Сыграй 120 матчей за сезон', ev: 'end', n: 120, xp: 400 },
    { id: 's-div25', t: 'Сыграй 25 матчей в дивизионе', ev: 'end:div:match', n: 25, xp: 500 },
    { id: 's-pack25', t: 'Открой 25 паков', ev: 'pack', n: 25, xp: 400 },
    { id: 's-draft10', t: 'Выиграй 10 матчей в «Драфте»', ev: 'win:act:xdraft', n: 10, xp: 600 },
  ];
  // убранные задания: новых таких нет, но выполненное до обновления можно забрать
  const GONE = [
    { id: 'games3', t: 'Сыграй в 3 разные игры', ev: 'dgame', n: 3, xp: 150 },
    { id: 'dly', t: 'Угадай «Игрока дня»', ev: 'win:act:dly', n: 1, xp: 150 },
    { id: 'duel', t: 'Сыграй «Футбольную дуэль»', ev: 'end:ng:duel', n: 1, xp: 120 },
    { id: 'wordle', t: 'Сыграй в Wordle', ev: 'end:ng:wordle', n: 1, xp: 100 },
    { id: 'wordlew', t: 'Отгадай слово в Wordle', ev: 'win:ng:wordle', n: 1, xp: 140 },
    { id: 'nation', t: 'Сыграй «Угадай сборную»', ev: 'end:act:nation', n: 1, xp: 100 },
    { id: 'nationw', t: 'Угадай сборную', ev: 'win:act:nation', n: 1, xp: 130 },
    { id: 'pick', t: 'Обыграй бота в «Этого или того»', ev: 'win:act:pick-bot', n: 1, xp: 130 },
    { id: 'ttt', t: 'Сыграй в «Тики-таку»', ev: 'end:act:ttt', n: 1, xp: 110 },
    { id: 'trumps', t: 'Выиграй в «Козыри»', ev: 'win:ng:trumps', n: 1, xp: 140 },
    { id: 'career', t: 'Угадай игрока по карьере', ev: 'win:act:guess-career', n: 1, xp: 130 },
    { id: 'games4', t: 'Сыграй в 4 разные игры', ev: 'dgame', n: 4, xp: 180 },
    { id: 'club', t: 'Угадай клуб', ev: 'win:act:club', n: 1, xp: 130 },
    { id: 'hl', t: 'Сыграй в «Дороже или дешевле»', ev: 'end:act:hl', n: 1, xp: 100 },
    { id: 'transfer', t: 'Угадай, куда ушёл игрок', ev: 'win:act:transfer', n: 1, xp: 130 },
    { id: 'whoami', t: 'Сыграй в «Кто я?»', ev: 'end:ng:whoami', n: 1, xp: 110 },
    { id: 'top10', t: 'Сыграй в «Топ-10»', ev: 'end:ng:top10', n: 1, xp: 110 },
    { id: 'connect', t: 'Сыграй в «Связи»', ev: 'end:ng:connect', n: 1, xp: 110 },
    { id: 'lineup', t: 'Угадай состав', ev: 'win:ng:lineup', n: 1, xp: 140 },
    { id: 'w-dly4', t: 'Угадай «Игрока дня» 4 раза', ev: 'win:act:dly', n: 4, xp: 500 },
    { id: 'w-auction5', t: 'Выиграй 5 аукционов', ev: 'win:act:auction-bot', n: 5, xp: 500 },
    { id: 'w-games5', t: 'Сыграй в 5 разных игр', ev: 'game', n: 5, xp: 450 },
    { id: 'w-wordle5', t: 'Отгадай 5 слов в Wordle', ev: 'win:ng:wordle', n: 5, xp: 500 },
    { id: 's-dly15', t: 'Угадай «Игрока дня» 15 раз', ev: 'win:act:dly', n: 15, xp: 500 },
  ];
  // режимы, которые идут в задания; всё остальное (угадайки, викторины, головоломки) мимо
  const MAIN = /^(div:match|act:xdraft|act:auction-bot|squad|xm:\w+|sbc|pack)$/;
  // выбор заданий детерминирован по дню, чтобы при перезапуске не менялись
  function pick(pool, k, seed) {
    let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const a = pool.slice(); const out = [];
    while (out.length < k && a.length) { h = (h * 1103515245 + 12345) >>> 0; out.push(a.splice(h % a.length, 1)[0]); }
    return out;
  }
  function questSync() {
    const q = S().q, d = dayKey(), w = weekKey();
    const avail = DAILY.filter((x) => { const g = x.ev.split(':').slice(1).join(':'); return !g || g === 'act:dly' || Release.isOut(g); });
    if (!q.day || d > q.day || Date.parse(q.day) - Date.parse(d) > 2 * 864e5) { q.day = d; q.list = dayPick(d, avail).map((id) => ({ id, p: 0, done: false, got: false })); } // d раньше q.day — переход с московской полуночи на 10:00: сегодняшние задания доигрываются
    if (q.week !== w) { q.week = w; q.wlist = pick(WEEKLY, 4, w).map((x) => ({ id: x.id, p: 0, done: false, got: false })); S().games = { week: w, ids: [] }; }
    if (q.season !== season()) { q.season = season(); q.slist = SEASONAL.map((x) => ({ id: x.id, p: 0, done: false, got: false })); }
    if (q.dgday !== d) { q.dgday = d; q.dg = []; }
    // 01.01: невыполненные задания про мини-игры меняются на обычные сразу, не дожидаясь нового дня
    const swap = (L, pool) => (L || []).forEach((x, i) => { if (x.done || !GONE.some((g) => g.id === x.id)) return; const n = pool.find((id) => !L.some((y) => y.id === id)); if (n) L[i] = { id: n, p: 0, done: false, got: false }; });
    swap(q.list, [...dayPick(d, avail), ...avail.map((x) => x.id)]); swap(q.wlist, WEEKLY.map((x) => x.id).reverse()); swap(q.slist, SEASONAL.map((x) => x.id));
    return q;
  }
  const qdef = (id) => DAILY.find((x) => x.id === id) || WEEKLY.find((x) => x.id === id) || SEASONAL.find((x) => x.id === id) || GONE.find((x) => x.id === id);
  function quest(ev, game = '') {
    if (typeof NewYear !== 'undefined') safe('ny', () => NewYear.ev(ev, game));
    const q = questSync();
    const hit = (def) => def.ev === ev || (game && def.ev === `${ev}:${game}`);
    let changed = false;
    [...q.list, ...q.wlist, ...(q.slist || [])].forEach((x) => {
      const def = qdef(x.id); if (!def || x.done) return;
      if (hit(def)) { x.p = Math.min(def.n, x.p + 1); changed = true; if (x.p >= def.n) { x.done = true; setTimeout(() => (typeof Notify !== 'undefined' ? Notify.quest(def.t, def.n) : toast(`Задание выполнено: ${def.t} ✓`)), 1200); } }
    });
    if (changed) Store.save();
  }
  function claimQuest(id) {
    const q = questSync(), x = [...q.list, ...q.wlist, ...(q.slist || [])].find((y) => y.id === id);
    if (!x || !x.done || x.got) return;
    x.got = true; addPassXp(qdef(id).xp); Sound.play('coin'); haptic('ok'); refresh();
    if (q.wlist.includes(x)) givePacks([1]); // недельное задание — сверхредкий пак
  }

  // ---------- сыграли партию ----------
  // win — победа, game — ключ игры ('ng:wordle', 'act:dly'…). Возвращает подпись для экрана итога.
  // 5.11: трофеи — только из дивизионов (js/division.js передаёт tro); мини-игры дают очки пропуска и задания (мяч-дропы убраны 25.12)
  function onEnd(win, game = '', tro = 0) {
    const s = S(), main = MAIN.test(game);
    if (main) quest('end', game);
    const g = s.games; if (g.week !== weekKey()) { g.week = weekKey(); g.ids = []; }
    if (main && !g.ids.includes(game)) { g.ids.push(game); quest('game'); }
    const q = questSync(); if (main && !q.dg.includes(game)) { q.dg.push(game); quest('dgame'); }
    addPassXp(win ? 20 : 5);
    if (tro > 0) addTrophies(tro);
    if (!win) { Store.save(); refresh(); safe('board', () => Board.submit()); return tro > 0 ? `<div class="rw-earn"><span>${Ui.get('trophy')} +${tro}</span></div>` : ''; }
    if (main) quest('win', game);
    if (game) { const gw = Store.d.gw || (Store.d.gw = {}); gw[game] = (gw[game] || 0) + 1; } // победы по играм — для таблицы
    safe('board', () => Board.submit());
    let note = tro > 0 ? `<span>${Ui.get('trophy')} +${tro}</span>` : '';
    Store.save(); refresh();
    return note ? `<div class="rw-earn">${note}</div>` : '';
  }
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  // ---------- злой мяч (5.11): чёрно-красный, минимум эпический, внутри лаймовые очки или золотая карточка ----------
  // 31.12: новых злых мячей игра не выдаёт (вместо них паки, см. ниже), осталось открытие накопленных
  function angry(n = 1) { const s = S(); s.angry = (s.angry || 0) + n; Store.save(); refresh(); setTimeout(() => (typeof Notify !== 'undefined' ? Notify.angry(n) : toast('Злой мяч! Открой его на главной')), 900); }
  // ---------- паки, которые ждут открытия (31.12, вместо злых мячей): дивизионы, лига, недельные задания, глава, победа в дуэли ----------
  // Уровни лежат в сохранении, пока пак не открыт. Уже полученные злые мячи остаются и открываются как раньше.
  const waiting = () => { const s = S(); if (!Array.isArray(s.wp)) s.wp = []; return s.wp; };
  function givePacks(L, quiet) { const w = waiting(); L.forEach((lv) => { if (w.length < 300) w.push(Math.max(0, Math.min(4, lv | 0))); }); Store.save(); refresh(); if (!quiet) setTimeout(() => (typeof Notify !== 'undefined' ? Notify.pack(L) : toast('Пак ждёт в магазине')), 900); }
  function openPacks() {
    const w = waiting(); if (!w.length) return; const lv = w[0];
    openDrop({ title: w.length > 1 ? `Ещё паков: ${w.length - 1}` : 'Твой пак', minLevel: lv,
      onStart: () => { const k = waiting().indexOf(lv); if (k >= 0) waiting().splice(k, 1); Store.save(); refresh(); }, onDone: () => setTimeout(() => { if (waiting().length) openPacks(); }, 400) });
  }
  function duelWin() { const s = S(), d = Day.key(); if (!s.ad || s.ad.day !== d) s.ad = { day: d, n: 0 }; if (s.ad.n >= 2) return; s.ad.n++; givePacks([0]); } // онлайн-победа: обычный пак, до 2 в день
  // награда злого мяча по его редкости (0 — редкий … 4 — легендарный): в основном лаймовые очки и карточки
  const ANGRY_W = [{ lime: 70, coins: 30 }, { lime: 60, card: 25, coins: 15 }, { lime: 55, card: 35, pack: 10 }, { lime: 50, card: 35, pack: 15 }, { lime: 45, card: 35, pack: 20 }];
  const ANGRY_MIN = [0, 0, 80, 83, 85], ANGRY_PACK = [0, 0, 2, 3, 4], ANGRY_COINS = [[150, 250], [300, 500]];
  function angryPrize(lv) {
    const W = ANGRY_W[lv] || ANGRY_W[0]; let x = Math.random() * Object.values(W).reduce((a, b) => a + b, 0), kind = 'lime';
    for (const [k, w] of Object.entries(W)) { if ((x -= w) <= 0) { kind = k; break; } }
    if (kind === 'lime' && typeof Lime === 'undefined') kind = 'coins';
    if (kind === 'lime') { const L = ECON.lime.angry[lv]; return { lime: rnd(L[0], L[1]) }; }
    if (kind === 'coins') { const C = ANGRY_COINS[Math.min(1, lv)]; return { coins: Math.round(rnd(C[0], C[1]) / 5) * 5 }; }
    if (kind === 'pack') return { pack: ANGRY_PACK[lv] };
    const pool = Cards.all().filter((c) => c.rar === 'gold' && !c.sbcOnly && c.r >= ANGRY_MIN[lv]);
    const c = pool.length ? pool[Math.floor(Math.random() * pool.length)] : Cards.draw('gold');
    return c ? { key: c.key } : { lime: ECON.lime.angry[lv][1] };
  }
  function openAngry() {
    const s = S(); if (!s.angry) return;
    let prize = null;
    const next = () => setTimeout(() => (S().angry ? openAngry() : null), 500);
    PackOpen.angry({ title: `Злой мяч · осталось ${s.angry}`,
      prize: (lv) => (prize = angryPrize(lv)),
      commit: (p) => {
        if (p.lime) Lime.add(p.lime, 'angry');
        if (p.coins) { Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(p.coins, 'game'); }
        const res = p.key ? Cards.add([p.key]) : [], dup = res.reduce((a, r) => a + r.coins, 0); if (dup) Coins.add(dup);
        refresh(); return res;
      },
      onStart: () => { s.angry = Math.max(0, s.angry - 1); Store.save(); refresh(); },
      onDone: () => { if (prize && prize.pack !== undefined) openDrop({ title: 'ПАК ИЗ ЗЛОГО МЯЧА', minLevel: prize.pack, onDone: next }); else next(); } });
  }
  const angryN = () => S().angry || 0;

  // ---------- экран «Награды»: дорога трофеев лентой, ниже коллекция / пропуск / задания ----------
  let tab = 'road', scrolled = false;
  function claimable() {
    const s = S(), p = passSync(), q = questSync(), L = passLevel();
    const road = ROAD.filter(([t], i) => s.trophies >= t && !s.road.includes(i)).length;
    let pass = 0; for (let i = 0; i < L; i++) { if (!p.free.includes(i)) pass++; if (p.premium && !p.prem.includes(i)) pass++; }
    const qs = [...q.list, ...q.wlist, ...(q.slist || [])].filter((x) => x.done && !x.got).length;
    const sets = safe('sets', () => Cards.readySets()) || 0;
    return { road, pass, qs, sets, all: road + pass + qs + sets };
  }
  function header() {
    const u = Store.d.user || {};
    $$('.mh-nick').forEach((el) => { el.textContent = u.nick || 'Игрок'; });
    $$('.mh-ava').forEach((el) => { el.textContent = u.emoji || '⚽'; });
    $$('.mh-tro').forEach((el) => { el.innerHTML = `${Ui.get('trophy')} ${S().trophies}`; });
    $$('.mh-cn').forEach((el) => { el.textContent = Cards.count(); });
    const cardsOn = Release.feature('cards');
    $$('.mh-cards').forEach((el) => { el.hidden = !cardsOn; });
    $$('.mh-cards').forEach((el) => el.classList.toggle('fresh', Cards.freshN() > 0));
  }
  function refresh() {
    const c = claimable();
    $$('.rw-dot').forEach((el) => { el.textContent = c.all > 9 ? '9+' : c.all; el.hidden = !c.all; });
    header();
    if (Screens.current === 'rewards') render();
    if (Screens.current === 'hub' && typeof Home !== 'undefined') safe('home2', () => Home.render());
  }
  function cell(r, state, i, line) {
    const l = rewardLabel(r);
    return `<button class="rw-cell ${state}" ${state === 'ready' ? `data-${line}="${i}"` : ''}><span class="rw-ico">${l.ico}</span><b>${l.txt}</b>${state === 'got' ? '<i class="rw-ok">✓</i>' : state === 'lock' ? `<i class="rw-lock">${Ui.get('lock')}</i>` : ''}</button>`;
  }
  function road(s) {
    const next = ROAD.find(([t]) => s.trophies < t);
    const items = [...ROAD.map(([t, r], i) => ({ t, r, i })), ...Release.UNLOCKS.filter((u) => u[0] > 0 && u[0] <= 2000).map((u) => ({ t: u[0], u }))].sort((a, b) => a.t - b.t || (a.u ? -1 : 1));
    let prev = 0;
    const steps = items.map((x) => {
      const fill = s.trophies >= x.t ? 100 : s.trophies <= prev ? 0 : Math.round(((s.trophies - prev) / (x.t - prev)) * 100);
      prev = x.t;
      if (x.u) {
        const k = x.u[2][0], g = Home.catalog().get(k), on = s.trophies >= x.t;
        const ic = k === 'feat:cards' ? Ui.get('pack') : k === 'feat:pass' ? Ui.get('star') : g && typeof Icons !== 'undefined' ? Icons.get(g.ico) : Ui.get('lock');
        return `<div class="rs un ${on ? 'got' : 'lock'}" style="--c1:${(g && g.c1) || '#ffcf3a'};--c2:${(g && g.c2) || '#ff8a2a'}">
          <span class="rs-art"><span class="rs-hex">${ic}</span>${on ? '' : `<i class="rs-lk">${Ui.get('lock')}</i>`}</span><span class="rs-name">${esc(x.u[1])}</span>
          <span class="rs-seg"><i style="width:${fill}%"></i></span><span class="rs-t">${x.t}</span></div>`;
      }
      const l = rewardLabel(x.r), got = s.road.includes(x.i), ready = !got && s.trophies >= x.t;
      return `<button class="rs ${got ? 'got' : ready ? 'ready' : 'lock'}" ${ready ? `data-road="${x.i}"` : ''}>
        <span class="rs-art">${l.art}</span><span class="rs-name">${ready ? 'Забрать!' : l.name}</span>${got ? '<i class="rs-ok">✓</i>' : ''}
        <span class="rs-seg"><i style="width:${fill}%"></i></span><span class="rs-t">${x.t}</span></button>`;
    }).join('');
    return `<div class="rw-sec"><div class="rw-row"><b>Дорога трофеев</b><small>${Ui.get('trophy')} ${s.trophies}${next ? ` → ${next[0]}` : ' · пройдена!'}</small></div>
      <div class="rs-strip">${steps}</div><p class="rw-sub">${Ui.get('trophy')} Трофеи — за матчи дивизионов</p></div>`;
  }
  // ---------- дорога трофеев: вертикальный путь как в Brawl Stars ----------
  const PACK_CARDS = [3, 5, 8, 15, 30];
  function roadTitle(r) {
    if (r.coins) return [`${r.coins} монет`, 'На счёт сразу'];
    if (r.lives) return [`${r.lives} ${plural(r.lives, 'жизнь', 'жизни', 'жизней')}`, 'Продолжить серию в играх'];
    if (r.card) return [CARDNAME[r.card], 'Случайный игрок этой редкости'];
    if (r.pack !== undefined) return [PACKNAME[r.pack], `${PACK_CARDS[r.pack]} ${plural(PACK_CARDS[r.pack], 'карточка', 'карточки', 'карточек')} внутри`];
    return ['Награда', ''];
  }
  const RDCOL = { coins: ['#ffd84a', '#e59a12'], lives: ['#ff6b7d', '#c9223e'], gold: ['#ffd84a', '#c98a12'], legend: ['#c99bff', '#6a3fd0'], jack: ['#ff6b7d', '#b0123a'] };
  function trophyRoad(s) {
    const t = s.trophies;
    const items = [...ROAD.map(([th, r], i) => ({ t: th, r, i })), ...Release.UNLOCKS.filter((u) => u[0] > 0).map((u) => ({ t: u[0], u }))]
      .filter((x) => x.t <= Math.max(t + 2500, 2000)).sort((a, b) => a.t - b.t || (a.u ? -1 : 1));
    const next = items.find((x) => x.t > t);
    const prevT = [...items].reverse().find((x) => x.t <= t), from = prevT ? prevT.t : 0;
    const pct = next ? Math.round(((t - from) / (next.t - from)) * 100) : 100;
    const nextName = next ? (next.u ? next.u[1] : roadTitle(next.r)[0]) : '';
    const hero = `<div class="rd-hero"><span class="rd-cup">${Ui.get('trophy')}</span><b class="rd-n">${t}</b>
      <div class="rd-hn">${next ? `<small>До «${esc(nextName)}» — ещё <b>${next.t - t}</b></small><span class="rd-bar"><i style="width:${pct}%"></i></span>` : '<small><b>Дорога пройдена!</b></small>'}</div>
      <div class="rd-how"><span>Трофеи — за матчи <b>дивизионов</b></span></div></div>`;
    let hereDone = false, side = 0;
    const here = () => `<div class="rd-here"><span class="rd-me">${esc((Store.d.user || {}).emoji || '⚽')}</span><b>Ты здесь</b></div>`;
    const rows = items.map((x) => {
      let out = '';
      if (!hereDone && x.t > t) { hereDone = true; out += here(); }
      const reached = t >= x.t;
      if (x.u) {
        const k = x.u[2][0], g = Home.catalog().get(k), feat = k.startsWith('feat:');
        const ic = k === 'feat:cards' ? Ui.get('pack') : k === 'feat:pass' ? Ui.get('star') : g && typeof Icons !== 'undefined' ? Icons.get(g.ico) : Ui.get('lock');
        out += `<div class="rd-gate ${reached ? 'got' : 'lock'}" style="--c1:${(g && g.c1) || '#ffcf3a'};--c2:${(g && g.c2) || '#ff8a2a'}">
          <span class="rd-hex"><span>${ic}</span>${reached ? '' : `<i>${Ui.get('lock')}</i>`}</span>
          <span class="rd-gp"><small>${feat ? 'Новый раздел' : 'Новая игра'}</small><b>${esc(x.u[1])}</b><em>${reached ? 'Открыто' : `${x.t} ${Ui.get('trophy')}`}</em></span></div>`;
      } else {
        const got = s.road.includes(x.i), ready = !got && reached, l = rewardLabel(x.r), [ti] = roadTitle(x.r);
        const col = x.r.pack !== undefined ? [PACKCOL[x.r.pack], `color-mix(in srgb, ${PACKCOL[x.r.pack]} 45%, #1a1446)`] : RDCOL[x.r.card || (x.r.coins ? 'coins' : 'lives')] || RDCOL.coins;
        const st = got ? 'got' : ready ? 'ready' : 'lock';
        out += `<div class="rd-row ${side++ % 2 ? 'r' : 'l'} ${st}">
          <button class="rd-tile" style="--t1:${col[0]};--t2:${col[1]}" ${ready ? `data-road="${x.i}"` : ''}>
            <span class="rd-art">${l.art}</span><b class="rd-nm"><span>${esc(ti)}</span></b>
            ${got ? '<i class="rd-ok">✓</i>' : ready ? '<i class="rd-take">Забрать</i>' : ''}</button>
          <span class="rd-sh">${x.t}</span></div>`;
      }
      return out;
    }).join('') + (hereDone ? '' : here());
    return hero + `<div class="rd-path"><i class="rd-fill"></i>${rows}</div>`;
  }

  function render() {
    const s = S(), p = passSync(), q = questSync(), c = claimable();
    const TB = [['road', 'Путь', c.road], Release.feature('cards') && ['cards', 'Галерея', c.sets || (Cards.freshN() ? 'NEW' : '')], Release.feature('pass') && ['pass', 'Пропуск', c.pass], Release.feature('pass') && ['quests', 'Задания', c.qs]].filter(Boolean);
    if (TB.length && !TB.some(([k]) => k === tab)) tab = TB[0][0];
    const sbcOn = Release.isOut('act:sbc');
    const locked = [!Release.feature('cards') && ['Галерея', 'feat:cards'], !Release.feature('pass') && ['Задания', 'feat:pass']].filter(Boolean);
    const lockBtns = locked.map(([n, k]) => `<button class="rw-lk" data-rwlock="${Release.need(k)}">${Ui.get('lock')} ${n}<small>${Release.need(k)} ${Ui.get('trophy')}</small></button>`).join('');
    // рисованные иконки разделов (img/icons); «@» — картинка, иначе прежний значок Ui (замок у закрытых)
    const IC = { road: '@road', cards: '@gallery', pass: '@pass', quests: '@quests' };
    const ico = (k) => (k[0] === '@' ? Art.img(k.slice(1), '', 96) : Ui.get(k));
    const rb = (attr, ic, name, badge, cls = '') => `<button ${attr} class="sr-b ${cls}"><span class="sr-i${ic[0] === '@' ? ' art' : ''}">${ico(ic)}</span><small>${name}</small>${badge ? `<i class="sr-n">${badge}</i>` : ''}</button>`;
    const tabs = !TB.length ? '' : `<nav class="sr-rail rw-rail">${TB.map(([k, n, k2]) => rb(`data-rwtab="${k}"`, IC[k], n, k2, tab === k ? 'on' : '')).join('')}${Release.feature('cards') ? rb('data-act="squad"', '@squad', 'Состав', '', 'go') : ''}${sbcOn ? rb('data-act="sbc"', '@sbc', 'ИПК', typeof SBC !== 'undefined' && SBC.ready() ? '1' : '', 'go') : ''}${locked.map(([n, k]) => rb(`data-rwlock="${Release.need(k)}"`, 'lock', n, '', 'lk')).join('')}</nav>`;
    let body = '';
    const nx = Release.next();
    if (tab === 'road') body = trophyRoad(s);
    else if (!TB.length) body = nx ? `<div class="rw-soon"><span>${Ui.get('lock')}</span><b>${esc(nx.title)}</b><small>Откроется на ${nx.need} ${Ui.get('trophy')}. Побеждай в играх!</small></div>` : '';
    else if (tab === 'cards') body = `<div class="rw-coll">${Cards.album()}</div>`;
    else if (tab === 'pass') {
      const L = passLevel(), left = Math.max(0, Math.ceil((seasonEnd() - Date.now()) / 864e5)), xp = L >= PASS_LEVELS ? PASS_STEP : p.xp % PASS_STEP;
      const pcell = (r, st, i, line) => { const l = rewardLabel(r), nm = r.pack !== undefined ? PACKNAME[r.pack].replace(' пак', '') : r.coins ? `${r.coins}` : l.name;
        const act = st === 'ready' ? `data-${line}="${i}"` : st === 'buy' ? 'data-act="rw-buy"' : `data-psinfo="${line}:${i}"`;
        return `<button class="ps-cell ${line} ${st}" ${act}><span class="ps-art">${l.art}</span><b>${esc(nm)}</b>${st === 'got' ? `<i class="ps-ok">✓</i>` : st === 'ready' ? '<i class="ps-take">Забрать</i>' : `<i class="ps-lk">${Ui.get('lock')}</i>`}</button>`; };
      const perks = ['Эксклюзивный скин «Золото» — только здесь', 'Вторая линия наград: паки сильнее, жизни, пак «ДЖЕКСОН!!»', '+1 пак за победы каждый день', 'Награды за пройденные уровни — сразу'];
      body = `<div class="ps-hero"><span class="ps-lv"><small>УР.</small><b>${L}</b></span>
          <div class="ps-info"><b>Сезон ${season()}</b><small>${left} ${plural(left, 'день', 'дня', 'дней')} до конца сезона</small>
            <span class="ps-bar"><i style="width:${Math.round((xp / PASS_STEP) * 100)}%"></i><em>${L >= PASS_LEVELS ? 'Пропуск пройден' : `${xp}/${PASS_STEP} до ур. ${L + 1}`}</em></span></div></div>
        <div class="ps-cols"><span class="pr">▲ Премиум</span><span>▼ Бесплатно</span></div>
        <div class="ps-track" data-pslevel="${L}">${PASS.map(([f, pr], i) => `<div class="ps-row ${L > i ? 'reach' : ''} ${L === i + 1 ? 'cur' : ''}">${pcell(pr, p.prem.includes(i) ? 'got' : L > i ? (p.premium ? 'ready' : 'buy') : 'lock', i, 'prem')}<span class="ps-node">${i + 1}</span>${pcell(f, p.free.includes(i) ? 'got' : L > i ? 'ready' : 'lock', i, 'free')}</div>`).join('')}</div>
        ${p.premium ? `<div class="ps-on">${Ui.get('star')} Премиум активен${Store.d.admin ? ' · админ' : ''}</div>` : `<div class="ps-buy"><b>${Ui.get('star')} Премиум-пропуск</b><ul>${perks.map((x) => `<li>${x}</li>`).join('')}</ul><button class="btn gold rw-buy" data-act="rw-buy">Открыть за ${PASS_STARS} ⭐</button></div>`}
        <p class="rw-note">Очки пропуска: победа +20, матч +5, задания — больше всего.</p>`;
    } else {
      const dl = Math.max(0, Math.ceil((seasonEnd() - Date.now()) / 864e5));
      const row = (x, kind) => { const d = qdef(x.id); return `<div class="qs ${kind} ${x.got ? 'got' : x.done ? 'done' : ''}"><span class="qs-ico art">${Art.img(questArt(d), '', 96)}</span>
        <div class="qs-b"><b>${d.t}</b><span class="qs-bar"><i style="width:${(x.p / d.n) * 100}%"></i><em>${x.p}/${d.n}</em></span></div>
        ${x.got ? '<i class="qs-ok">✓</i>' : x.done ? `<button class="qs-take" data-quest="${x.id}"><b>+${d.xp}</b><small>Забрать</small></button>` : `<span class="qs-xp"><b>+${d.xp}</b><small>очков</small></span>`}</div>`; };
      body = `<div class="qs-h"><b>На сегодня</b><small>обновятся в полночь по МСК</small></div>${q.list.map((x) => row(x, 'd')).join('')}
        <div class="qs-h"><b>На неделю</b><small>новые в понедельник</small></div>${q.wlist.map((x) => row(x, 'w')).join('')}
        <div class="qs-h"><b>Сезонные</b><small>до конца сезона ${dl} ${plural(dl, 'день', 'дня', 'дней')}</small></div>${(q.slist || []).map((x) => row(x, 's')).join('')}
        <p class="rw-note">Очки идут в сезонный пропуск — с ними открываются его награды.</p>`;
    }
    // заглянул в галерею — значок NEW больше не горит (карточки помечены NEW в этот раз ещё видны)
        if (tab === 'cards' && Cards.freshN()) setTimeout(() => { Cards.clearFresh(); const c2 = claimable(); $$('.rw-dot').forEach((el) => { el.textContent = c2.all > 9 ? '9+' : c2.all; el.hidden = !c2.all; }); }, 1200);
    const box = $('#rewards-body');
    const keep = box.querySelector('.rs-strip'), sx = keep ? keep.scrollLeft : null;
    const pst = !psFresh && box.querySelector('.ps-track'), psx = pst ? pst.scrollLeft : null; psFresh = false; // забрал награду — дорожка остаётся на месте
    box.innerHTML = tabs ? `<div class="srw">${tabs}<div class="sr-main">${body}</div></div>` : body;
    if (tab === 'pass') {
      const tr = box.querySelector('.ps-track');
      if (tr && psx !== null) tr.scrollLeft = psx;
      else if (tr) { const lv = +tr.dataset.pslevel || 0, col = tr.children[Math.max(0, Math.min(tr.children.length - 1, lv - 1))]; if (col) tr.scrollLeft = Math.max(0, col.offsetLeft - (tr.clientWidth - col.offsetWidth) / 2); }
    }
    if (tab === 'road') {
      const here = box.querySelector('.rd-here'), path = box.querySelector('.rd-path'), fill = box.querySelector('.rd-fill');
      if (path && fill) fill.style.height = (here ? here.offsetTop + 26 : path.offsetHeight) + 'px';
      if (here && !scrolled) { scrolled = true; requestAnimationFrame(() => scrollTo(0, Math.max(0, here.getBoundingClientRect().top + scrollY - innerHeight * 0.42))); }
      // плавно проявляем дорогу целиком (каскад по каждому шагу на iPhone успевал показать пустой экран)
      if (!box.dataset.roadIn) { box.dataset.roadIn = 1; const pth = box.querySelector('.rd-path'); if (pth && pth.animate) pth.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); }
    }
    header();
  }
  function open(t) { if (t) tab = t; scrolled = false; psFresh = true; delete $('#rewards-body').dataset.roadIn; Modal.close(); Screens.show('rewards'); window.scrollTo(0, 0); render(); }
  function bind() {
    $('#rewards-body').addEventListener('input', (e) => Cards.onInput(e));
    $('#rewards-body').addEventListener('click', (e) => {
      const t = e.target.closest('[data-rwtab]'); if (t) { tab = t.dataset.rwtab; Sound.play('tap'); render(); return; }
      const lk = e.target.closest('[data-rwlock]'); if (lk) { haptic('bad'); toast(`Откроется на ${lk.dataset.rwlock} трофеях — побеждай в играх`); return; }
      const cl = Cards.onClick(e); if (cl === true) { render(); if (Cards.takeJump()) { const g = $('#rewards-body .rw-coll'); if (g) scrollTo(0, g.getBoundingClientRect().top + scrollY - 70); } return; } if (cl) return;
      const r = e.target.closest('[data-road]'); if (r) return claimRoad(+r.dataset.road);
      const f = e.target.closest('[data-free]'); if (f) return claimPass(+f.dataset.free, 'free');
      const pr = e.target.closest('[data-prem]'); if (pr) return claimPass(+pr.dataset.prem, 'prem');
      const q = e.target.closest('[data-quest]'); if (q) return claimQuest(q.dataset.quest);
      const pi = e.target.closest('[data-psinfo]'); if (pi) return passInfo(pi.dataset.psinfo);
    });
    header();
  }

  return { givePacks, openPacks, packsN: () => waiting().length, waiting, duelWin, passReady, claimPassAll, dayPick, openAngry, angryN, passLevel, passSync, PASS, PASS_STEP, PASS_LEVELS, seasonEnd, questArt, claimPass, claimRoad, ROAD, questSync, qdef, claimQuest, DAILY, weekend, onEnd, addTrophies, MAX_TROPHIES, quest, openDrop, open, bind, refresh, buyPass, serverPass, claimable, contents, season, S, giveReward, giveCards, rewardLabel };
})();
