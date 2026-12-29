// Новые виды драфта (29.12): только правила, без экрана (экран — js/xmodes.js, тест — tests/xmodes.test.js).
// Быстрый драфт: 11 выборов подряд, потом серия матчей до первого поражения. Выиграл — забираешь игрока у соперника.
// Дуэль: одна пятёрка на двоих, выбираете по очереди, потом играете друг против друга. Наград нет, только рекорд.
'use strict';
(function (root) {
  const X = () => root.XD;
  const VARS = {
    blind: { t: 'Вслепую', d: 'Видно только клуб и страну. Кто это, узнаешь после выбора', bands: [[74, 79, 0.3], [80, 84, 0.36], [85, 89, 0.24], [90, 99, 0.1]] },
    duel: { t: 'Дуэль', d: 'Одна пятёрка на двоих. Что не взял ты, заберёт соперник', bands: [[76, 80, 0.3], [81, 85, 0.4], [86, 99, 0.3]] },
    stars: { t: 'Только звёзды', d: 'Каждый игрок не ниже 85', min: 85, bands: [[85, 87, 0.5], [88, 90, 0.34], [91, 99, 0.16]] },
    old: { t: 'Легенды', d: 'Состав из великих прошлых лет', icon: 1, bands: [[80, 99, 1]] },
    lg: { t: 'Одна лига', d: 'Все игроки из лиги, которую выберешь', bands: [[72, 77, 0.28], [78, 82, 0.36], [83, 86, 0.24], [87, 99, 0.12]] },
  };
  const LGS = ['АПЛ', 'Ла Лига', 'Серия А', 'Бундеслига', 'Лига 1'];
  const poolFor = (v, pool, lg) => { const V = VARS[v]; return pool.filter((p) => (V.icon ? p.icon : lg ? p.lg === lg && !p.icon : true) && (!V.min || p.r >= V.min)); };
  // пятёрка на место; если подходящих мало (у легенд всего несколько правых защитников) — добираем из всей базы, но не ниже минимума
  function five(v, pool, team, pos, rnd, lg, n = 5) {
    const V = VARS[v], own = poolFor(v, pool, lg), get = (P, k, t) => X().offer({ pool: P, team: t, slotPos: pos, sys: 'new', rnd, bands: V.bands, n: k });
    let out = get(own, n, team);
    if (out.length < n) { const low = V.icon ? 86 : V.min || 70; out = out.concat(get(pool.filter((p) => p.r >= low && (!lg || p.lg === lg)), n - out.length, team.concat(out))); }
    return out.slice(0, n);
  }
  // соперник в дуэли берёт лучшего, но иногда ошибается
  const rival = (list, rnd) => { const L = list.slice().sort((a, b) => b.r - a.r); return L.length > 1 && rnd() < 0.25 ? L[1] : L[0]; };

  // ---------- серия матчей ----------
  const STEP = [-6, -4, -3, -2, -1, 0, 1, 2, 3, 3, 4, 4, 5]; // насколько соперник сильнее собранного состава
  const ALL = ['Сборная мира', 'Звёзды Европы', 'Сборная легенд', 'Все звёзды', 'Непобедимые'];
  const level = (n) => (n < 2 ? 'easy' : n < 5 ? 'normal' : 'hard');
  const CLUBS = ['Лидс', 'Эвертон', 'Фулхэм', 'Севилья', 'Вольфсбург', 'Торино', 'Брентфорд', 'Тоттенхэм', 'Атлетико', 'Наполи', 'Боруссия Дортмунд', 'Астон Вилла', 'Ювентус', 'Бавария', 'Ливерпуль', 'Интер', 'Арсенал', 'Челси', 'Барселона', 'Реал Мадрид', 'Манчестер Сити', 'ПСЖ', 'Милан', 'Рома', 'Валенсия', 'Байер', 'Порту', 'Бенфика', 'Спортинг', 'Аякс', 'ПСВ', 'Галатасарай', 'Марсель', 'Лион', 'Монако', 'Ньюкасл', 'Манчестер Юнайтед', 'РБ Лейпциг', 'Аталанта', 'Лацио'];
  // клуб нужной силы, если такой есть; иначе — сборная из игроков около нужного рейтинга
  function foe(n, base, pool, rnd, used, clubTeam) {
    const T = Math.max(66, Math.min(91, base + (STEP[n] === undefined ? 6 : STEP[n])));
    const L = CLUBS.filter((c) => !used.includes(c)).sort(() => rnd() - 0.5).slice(0, 9); let best = null;
    L.forEach((c) => { const top = pool.filter((p) => p.club === c && !p.icon).sort((a, b) => b.r - a.r).slice(0, 11); if (top.length < 9) return; const r = X().teamRating(top), d = Math.abs(r - T); if (!best || d < best.d) best = { c, d }; });
    if (best && best.d <= 2) { const t = clubTeam(best.c, pool.filter((p) => !p.icon)); if (Math.abs(t.r - T) <= 3) return { name: best.c, club: best.c, form: t.form, xi: t.xi }; }
    const forms = Object.keys(X().FORMATIONS), form = forms[Math.floor(rnd() * forms.length)], got = new Set();
    const xi = X().FORMATIONS[form].slots.map((s) => { const F = pool.filter((p) => p.pos[0] === s.pos && !got.has(p.name)).sort((a, b) => Math.abs(a.r - T) - Math.abs(b.r - T)).slice(0, T > 87 ? 4 : 10), p = F[Math.floor(rnd() * F.length)]; got.add(p.name); return p; });
    return { name: ALL.find((x) => !used.includes(x)) || ALL[n % ALL.length], club: '', form, xi };
  }
  // кого можно забрать: до трёх игроков соперника, которые сильнее наших на своей позиции
  function steal(form, xi, foeXi) {
    const S = X().FORMATIONS[form].slots, out = [], mine = new Set(xi.map((p) => p.name));
    foeXi.forEach((p) => { if (mine.has(p.name)) return; let k = -1; S.forEach((s, i) => { if (p.pos.includes(s.pos) && xi[i].r < p.r && (k < 0 || xi[i].r < xi[k].r)) k = i; }); if (k >= 0) out.push({ p, i: k, up: p.r - xi[k].r }); });
    const seen = new Set(); return out.sort((a, b) => b.up - a.up || b.p.r - a.p.r).filter((x) => !seen.has(x.i) && seen.add(x.i)).slice(0, 3);
  }
  // звёзды за эпизод: 0 — не вышло, 1 — победа по пенальти, 2 — победа, 3 — победа с запасом
  function stars(score, pens, need = 1) {
    const d = score[0] - score[1], n = (a) => a.filter(Boolean).length;
    if (d >= need) return d > need ? 3 : 2; return pens && d === 0 && n(pens.a) > n(pens.b) ? 1 : 0;
  }
  // удержать счёт (сторона соперника): need — на сколько тем нужно победить, their — их голы в начале эпизода
  function hold(score, pens, need = 1, their = 0, win = 0) {
    const d = score[1] - score[0], n = (a) => a.filter(Boolean).length; if (!win && d === 0) return pens && n(pens.a) > n(pens.b) ? 1 : 0; if (d >= need) return 0; return score[1] === their ? 3 : 2;
  }
  root.XRun = { VARS, LGS, five, rival, foe, steal, stars, hold, level, poolFor, STEP, CLUBS };
})(typeof window !== 'undefined' ? window : globalThis);
