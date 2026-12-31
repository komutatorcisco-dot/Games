// «Испытание недели» (31.12): только правила, без экрана (экран — js/weekch.js, тест — tests/weekch.test.js).
// Всю неделю у всех одно условие, один набор игроков и одни и те же пять соперников. Карточки и прокачка не влияют: решает, кого взять за те же деньги.
// Неделя меняется в понедельник в 10:00 по Европе. Условия идут по кругу, поэтому две недели подряд одинаковыми не бывают.
'use strict';
(function (root) {
  const LG = ['АПЛ', 'Ла Лига', 'Серия А', 'Бундеслига', 'Лига 1'], MATCHES = 5, TRIES = 3;
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // цена игрока в миллионах: рейтинг 74 стоит 3, 80 — 10, 85 — 30, 90 — 85
  const price = (p) => Math.max(1, Math.round(10 * Math.pow(1.24, p.r - 80)));
  const cnt = (L, k) => new Set(L.map((p) => p[k])).size;
  const TASKS = [
    { t: 'Сто миллионов', d: 'Собери состав не дороже 100 млн', money: 100 },
    { t: 'Сборная мира', d: 'Все одиннадцать из разных стран', money: 130, one: 'nat' },
    { t: 'Одна лига', d: (l) => `Только игроки лиги: ${l}`, money: 110, lg: 1 },
    { t: 'Без звёзд', d: 'Никого выше 80', money: 70, max: 80 },
    { t: 'Из каждого клуба по одному', d: 'Все одиннадцать из разных клубов', money: 120, one: 'club' },
    { t: 'Одна суперзвезда', d: 'Один игрок 89 или выше, остальные на что хватит', money: 150, star: 89 },
    { t: 'Мимо топ-лиг', d: 'Никого из пяти главных лиг Европы', money: 90, small: 1 },
  ];
  function task(week) { // week — дата понедельника
    const n = Math.max(0, Math.round((Date.parse(week) - Date.parse('2026-12-28')) / 6048e5)), T = TASKS[n % TASKS.length], lg = T.lg ? LG[Math.floor(n / TASKS.length) % 5] : '';
    return { ...T, lg, d: typeof T.d === 'function' ? T.d(lg) : T.d, week, seed: hash('wch' + week) };
  }
  const base = (pool, T) => pool.filter((p) => !p.icon && (!T.lg || p.lg === T.lg) && (!T.max || p.r <= T.max) && (!T.small || !LG.includes(p.lg)));
  const cost = (xi) => xi.filter(Boolean).reduce((a, p) => a + price(p), 0);
  // чего не хватает составу: пустой список — можно играть
  function check(T, xi) {
    const L = xi.filter(Boolean), out = []; if (L.length < 11) out.push(`Не хватает игроков: ${11 - L.length}`); if (cost(xi) > T.money) out.push(`Дороже на ${cost(xi) - T.money} млн`);
    if (T.one && cnt(L, T.one) < L.length) out.push(T.one === 'nat' ? 'Есть игроки из одной страны' : 'Есть игроки из одного клуба'); if (T.star && L.length === 11 && !L.some((p) => p.r >= T.star)) out.push(`Нужен игрок ${T.star} или выше`);
    if (L.some((p) => !base([p], T).length)) out.push('Есть игрок не по условию'); return out;
  }
  // кого можно поставить на место i: по силе, с отметкой, хватает ли денег (остальным местам оставляем хотя бы по миллиону)
  function choices(T, pool, form, xi, i) {
    const pos = root.XD.FORMATIONS[form].slots[i].pos, rest = xi.filter((p, k) => p && k !== i), names = new Set(rest.map((p) => p.name)), left = T.money - cost(rest) - (10 - rest.length);
    return base(pool, T).filter((p) => p.pos.includes(pos) && !names.has(p.name) && !(T.one && rest.some((q) => q[T.one] === p[T.one]))).map((p) => ({ p, c: price(p), ok: price(p) <= left })).sort((a, b) => b.p.r - a.p.r || a.p.name.localeCompare(b.p.name));
  }
  // быстрый состав: сначала всем по скромному игроку, потом деньги уходят туда, где дают больше рейтинга. Рабочий, но не лучший
  function auto(T, pool, form) {
    const S = root.XD.FORMATIONS[form].slots, xi = Array(11).fill(null), free = (i) => choices(T, pool, form, xi, i).filter((x) => x.ok);
    if (T.star) { let k = -1, s = null; S.forEach((_, i) => { const x = free(i).filter((q) => q.p.r >= T.star).pop(); if (x && (!s || x.c < s.c)) { s = x; k = i; } }); if (s) xi[k] = s.p; }
    const N = S.map((_, i) => i).filter((i) => !xi[i]).sort((a, b) => free(a).length - free(b).length); N.forEach((i) => { const L = free(i), n = xi.filter((p) => !p).length, per = (T.money - cost(xi)) / n, x = L.find((q) => q.c <= per) || L[L.length - 1]; if (x) xi[i] = x.p; });
    for (let g = 0; g < 40; g++) { let b = null; S.forEach((_, i) => { if (!xi[i] || (T.star && xi[i].r >= T.star)) return; const x = free(i).find((q) => q.p.r > xi[i].r); if (x) { const v = (x.p.r - xi[i].r) / Math.max(1, x.c - price(xi[i])); if (!b || v > b.v) b = { v, i, p: x.p }; } }); if (!b) break; xi[b.i] = b.p; }
    return xi;
  }
  // пять соперников недели, от слабого к сильному; одни и те же у всех
  const STEP = [76, 78, 80, 82, 84];
  function foes(T, pool, clubTeam) { const used = [], P = pool.filter((p) => !p.icon); return STEP.map((r, i) => { const f = root.XRun.foe(5, r, P, root.XD.rng(T.seed + i * 7919), used, clubTeam); used.push(f.name); return f; }); }
  // итог: три очка за победу, одно за ничью; при равенстве очков выше разница мячей. Одно число для таблицы
  const points = (log) => log.reduce((a, [x, y]) => a + (x > y ? 3 : x === y ? 1 : 0), 0), diff = (log) => log.reduce((a, [x, y]) => a + x - y, 0);
  const score = (log) => (log.length ? points(log) * 100 + Math.max(0, Math.min(99, diff(log) + 50)) : 0), read = (v) => ({ p: Math.floor(v / 100), d: v % 100 - 50 });
  root.WeekRules = { MATCHES, TRIES, TASKS, task, base, price, cost, check, choices, auto, foes, points, diff, score, read, hash };
})(typeof window !== 'undefined' ? window : globalThis);
