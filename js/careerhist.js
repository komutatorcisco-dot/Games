// Архив карьеры: победители всех турниров, «Золотой мяч» по всей Европе, рекорды чемпионатов и кто закончил карьеру.
// Записывается один раз в конец сезона и лежит в s.ar. Правила — CareerHist, экран — CareerHistUI (tests/career-hist.test.js).
const CareerHist = ((E, D) => {
  const LG = Object.keys(D.LEAGUES), top5 = { epl: 1, lal: 1, ser: 1, bun: 1, li1: 1 };
  // настоящие обладатели до начала карьеры: год, имя, клуб. В 2020-м награду не вручали
  const REAL = [[2026, 'Харри Кейн', 'Бавария'], [2025, 'Усман Дембеле', 'ПСЖ'], [2024, 'Родри', 'Манчестер Сити'], [2023, 'Лионель Месси', 'Интер Майами'], [2022, 'Карим Бензема', 'Реал Мадрид'], [2021, 'Лионель Месси', 'ПСЖ'], [2019, 'Лионель Месси', 'Барселона'], [2018, 'Лука Модрич', 'Реал Мадрид'], [2017, 'Криштиану Роналду', 'Реал Мадрид'], [2016, 'Криштиану Роналду', 'Реал Мадрид'], [2015, 'Лионель Месси', 'Барселона'], [2014, 'Криштиану Роналду', 'Реал Мадрид'], [2013, 'Криштиану Роналду', 'Реал Мадрид'], [2012, 'Лионель Месси', 'Барселона'], [2011, 'Лионель Месси', 'Барселона'], [2010, 'Лионель Месси', 'Барселона'], [2009, 'Лионель Месси', 'Барселона'], [2008, 'Криштиану Роналду', 'Манчестер Юнайтед'], [2007, 'Кака', 'Милан'], [2006, 'Фабио Каннаваро', 'Реал Мадрид'], [2005, 'Роналдиньо', 'Барселона'], [2004, 'Андрей Шевченко', 'Милан'], [2003, 'Павел Недвед', 'Ювентус'], [2002, 'Роналдо', 'Реал Мадрид'], [2001, 'Майкл Оуэн', 'Ливерпуль'], [2000, 'Луиш Фигу', 'Реал Мадрид'], [1999, 'Ривалдо', 'Барселона'], [1998, 'Зинедин Зидан', 'Ювентус'], [1997, 'Роналдо', 'Интер'], [1996, 'Маттиас Заммер', 'Боруссия Дортмунд'], [1995, 'Джордж Веа', 'Милан'], [1994, 'Христо Стоичков', 'Барселона'], [1993, 'Роберто Баджо', 'Ювентус'], [1992, 'Марко ван Бастен', 'Милан'], [1991, 'Жан-Пьер Папен', 'Марсель'], [1990, 'Лотар Маттеус', 'Интер'], [1989, 'Марко ван Бастен', 'Милан'], [1988, 'Марко ван Бастен', 'Милан'], [1987, 'Рууд Гуллит', 'Милан'], [1986, 'Игорь Беланов', 'Динамо Киев'], [1985, 'Мишель Платини', 'Ювентус'], [1984, 'Мишель Платини', 'Ювентус'], [1983, 'Мишель Платини', 'Ювентус'], [1982, 'Паоло Росси', 'Ювентус'], [1981, 'Карл-Хайнц Румменигге', 'Бавария'], [1980, 'Карл-Хайнц Румменигге', 'Бавария'], [1979, 'Кевин Киган', 'Гамбург'], [1978, 'Кевин Киган', 'Гамбург'], [1977, 'Аллан Симонсен', 'Боруссия Мёнхенгладбах'], [1976, 'Франц Беккенбауэр', 'Бавария'], [1975, 'Олег Блохин', 'Динамо Киев'], [1974, 'Йохан Кройф', 'Барселона'], [1973, 'Йохан Кройф', 'Барселона'], [1972, 'Франц Беккенбауэр', 'Бавария'], [1971, 'Йохан Кройф', 'Аякс'], [1970, 'Герд Мюллер', 'Бавария'], [1969, 'Джанни Ривера', 'Милан'], [1968, 'Джордж Бест', 'Манчестер Юнайтед'], [1967, 'Флориан Альберт', 'Ференцварош'], [1966, 'Бобби Чарльтон', 'Манчестер Юнайтед'], [1965, 'Эйсебио', 'Бенфика'], [1964, 'Денис Лоу', 'Манчестер Юнайтед'], [1963, 'Лев Яшин', 'Динамо Москва'], [1962, 'Йозеф Масопуст', 'Дукла Прага'], [1961, 'Омар Сивори', 'Ювентус'], [1960, 'Луис Суарес', 'Барселона'], [1959, 'Альфредо Ди Стефано', 'Реал Мадрид'], [1958, 'Раймон Копа', 'Реал Мадрид'], [1957, 'Альфредо Ди Стефано', 'Реал Мадрид'], [1956, 'Стэнли Мэтьюз', 'Блэкпул']];
  const fin = (s, k) => { if (s.euro && s.euro.v !== 2 && s.euro.cup === k) return s.euro.won ? s.club : ''; const V = E.euView(s, k), F = V.ko[4] && V.ko[4][0]; return (F && F.w) || ''; };
  // кто что взял в этом сезоне: чемпионы, еврокубки, кубки стран, суперкубок нашей страны
  function winners(s) {
    const ch = {}, cu = {}; LG.forEach((l) => { const T = E.wtable(s, l, 1), V = E.cupView(s, l); if (T[0]) ch[l] = T[0][0]; if (V && V.w) cu[l] = V.w; });
    const su = s.su && s.su.done ? (s.su.won ? s.club : s.su.id) : s.suw; return { ch, cu, eu: ['lch', 'le', 'lk'].map((k) => fin(s, k)), su: su ? [E.lgOf(s), su] : 0 };
  }
  // «Золотой мяч»: лига и Лига чемпионов вместе, трофеи клуба и уровень чемпионата. [ключ, имя, клуб, позиция, голы, пасы, фото, номер у нас]
  let bC = '', bV = null; function ballon(s) {
    const key = [s.seed, s.season, s.step, s.club, (s.cal || []).length, Object.keys(s.mv).length].join('|'); if (key === bC) return bV;
    const W = winners(s), EU = {}, all = []; ['lch', 'le', 'lk'].forEach((q) => E.stat(s, q).forEach((x) => { EU[x.k || 'i' + x.i] = x; }));
    LG.forEach((l) => E.stat(s, `lg:${l}:1`).forEach((x) => {
      const N = 2 * (E.tier(s, l, 1).length - 1), p = x.me ? E.by(s, x.i) : E.W.P.get(x.k); if (!p || x.gm < N * 0.55) return; const r = x.me ? p.r : E.nowR(s, p); if (r < 78) return;
      const e = EU[x.k || 'i' + x.i], g = x.g + (e ? e.g : 0), a = x.a + (e ? e.a : 0), gm = x.gm + (e ? e.gm : 0), K = { GK: 0, DF: 0.35, MF: 1.1, FW: 1.05 }[p.p], c = x.c;
      const v = (r - 80) * 0.085 + (x.v - 6.8) * 0.5 + (g + a * 0.6) / gm * K * (top5[l] ? 1 : 0.55) + (W.ch[l] === c ? 0.28 : 0) * (top5[l] ? 1 : 0.4) + (W.eu[0] === c ? 0.5 : 0) + (W.cu[l] === c ? 0.08 : 0) + (p.p === 'GK' ? 0.05 : 0) - (top5[l] ? 0 : 0.2) + E.rnd(s.seed, s.season, 'зм', x.k || x.t) * 0.12;
      all.push([v, [x.k || '', p.t, c, p.p, g, a, p.fc || '', x.me ? x.i : 0]]);
    }));
    // второй и третий из одного клуба проигрывают голоса друг другу: тройка не должна быть из одной команды
    all.sort((x, y) => y[0] - x[0]); const top = [], L = all.slice(0, 60); while (top.length < 3 && L.length) { let b = 0, bv = -99; L.forEach((x, i) => { const n = top.filter((t) => t[2] === x[1][2]).length, v = x[0] - (n > 1 ? 1.5 : n * 0.22); if (v > bv) { bv = v; b = i; } }); top.push(L.splice(b, 1)[0][1]); } bC = key; return (bV = top);
  }
  const pts = (t) => E.pts(t);
  // рекорды чемпионатов: очки, голы клуба и голы игрока за сезон. rc[лига] = {p, f, g}
  function records(s, rc) {
    const up = (l, k, v, n, c) => { const R = rc[l] = rc[l] || {}; if (v > 0 && (!R[k] || v > R[k][0])) R[k] = [v, n, c, s.season]; };
    LG.forEach((l) => { E.wtable(s, l, 1).forEach(([c, t]) => { up(l, 'p', pts(t), '', c); up(l, 'f', t[4], '', c); }); const b = E.stat(s, `lg:${l}:1`).reduce((a, x) => (!a || x.g > a.g ? x : a), null); if (b) up(l, 'g', b.g, b.t, b.c); });
  }
  const LIM = (p) => (p.p === 'GK' ? 40 : 37);
  // кто закончил: самые известные из чужих и все наши. [ключ, имя, клуб, позиция, лучший рейтинг, фото, наш]
  function retired(s) {
    const O = [], seen = {}; s.sq.forEach((p) => { if (p.k) seen[p.k] = 1; if (!p.ln && E.ageOf(s, p) >= LIM(p)) O.push([p.k || '', p.t, s.club, p.p, Math.max(p.r, p.k && E.W.P.has(p.k) ? E.peak(s, E.W.P.get(p.k)) : 0), p.fc || '', 1]); });
    E.W.A.forEach((c) => { if (c !== s.club) E.keysOf(s, c).forEach((k) => { const p = E.W.P.get(k); if (!p || seen[k] || p.ln || E.ageOf(s, p) < LIM(p)) return; seen[k] = 1; O.push([k, p.t, c, p.p, E.peak(s, p), '', 0]); }); });
    return O.sort((a, b) => b[6] - a[6] || b[4] - a[4]).slice(0, 8 + O.filter((x) => x[6]).length).filter((x) => x[6] || x[4] >= 75);
  }
  // у начатых раньше карьер в архив попадают чемпионы, которых игра уже помнила
  const make = (s) => (s.ar = s.ar || { w: (s.wh || []).slice().reverse().map(([n, ch, eu]) => [n, ch, eu, {}, 0]), b: [], rc: {}, o: [] });
  function year(s) {
    const W = winners(s), B = ballon(s), O = retired(s), A = make(s); if (A.w.some((x) => x[0] === s.season)) return B;
    A.w.push([s.season, W.ch, W.eu, W.cu, W.su]); A.b.push([s.season, B.map((x) => x.slice(0, 7))]); records(s, A.rc); if (O.length) A.o.push([s.season, O]); return B;
  }
  const by = (L) => { const m = {}; L.forEach((c) => { if (c) m[c] = (m[c] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru')); };
  // победители одного турнира, новые сверху: [сезон, клуб]; k: lch, le, lk, ch:лига, cu:лига, su:лига
  function hist(s, k) {
    const [q, l] = k.split(':'), i = ['lch', 'le', 'lk'].indexOf(q); return ((s.ar && s.ar.w) || (s.wh || []).slice().reverse().map((x) => [...x, {}, 0])).map((x) => [x[0], i >= 0 ? x[2][i] : q === 'ch' ? x[1][l] : q === 'cu' ? (x[3] || {})[l] : x[4] && x[4][0] === l ? x[4][1] : '']).filter((x) => x[1]).reverse();
  }
  const titles = (s, k) => by(hist(s, k).map((x) => x[1]));
  // сколько «Золотых мячей» у игрока в этой карьере и до неё
  const balls = (s, k, t) => ((s.ar && s.ar.b) || []).filter(([, B]) => B[0] && (k ? B[0][0] === k : B[0][1] === t)).length + REAL.filter((x) => x[1] === t).length;
  E.chron(year);
  return { REAL, winners, ballon, year, hist, titles, balls, retired };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'), typeof CAREER !== 'undefined' ? CAREER : require('./careerdata.js'));

const CareerHistUI = (C) => {
  const { esc, sur, pl, face, shirt, crest, I, h3, flag, cupI, champs } = C, E = CareerEng, D = CAREER, H = CareerHist, LG = Object.keys(D.LEAGUES);
  let at = '', no = -1, all = 0; const yr = (n) => `${2025 + n}/${String(2026 + n).slice(2)}`, pw = (x) => ({ t: x[1], p: x[3], k: x[0], fc: x[5 + (x.length > 7 ? 1 : 0)] || '' });
  const empty = (t) => `<p class="ck-em">${t}</p>`, club = (c) => (E.W.C.has(c) ? `data-a="sheet:club:${esc(c)}"` : 'disabled'), num = (n, a, b, c) => `${n} ${pl(n, a, b, c)}`;
  const known = {}, realK = (t) => { if (known[t] === undefined) { known[t] = ''; E.W.P.forEach((p) => { if (p.t === t && !p.ln) known[t] = p.k; }); } return known[t]; };
  const pic = (p, c) => face(p, 46, shirt(p, 42, c)), who = (s, k) => (k && E.W.P.has(k) ? `button data-a="sheet:mk:${esc(k)}"` : 'div');
  const line = (s, l, r, k, act) => { const T = act || who(s, k); return `<${T} class="ck-hr9 a29"><i>${l}</i>${r}</${T.split(' ')[0]}>`; };
  const NM = (k) => { const [q, l] = k.split(':'); return q === 'ch' ? D.LEAGUES[l].t : q === 'cu' ? 'Кубок' : q === 'su' ? 'Суперкубок' : E.EURO[q].t; };
  // турниры: один сезон целиком или один турнир за все годы
  function cups(s) {
    const A = (s.ar && s.ar.w) || []; if (!A.length) return empty('Первые чемпионы появятся здесь в конце сезона');
    const own = E.lgOf(s), OL = [own, ...LG.filter((l) => l !== own)], chip = (k, ic, t) => `<button data-a="ar:t-${k}" class="${at === k ? 'on' : ''}">${ic}<b>${t}</b></button>`;
    const bar = `<nav class="ck-a29">${chip('', I('league'), 'Все')}${['lch', 'le', 'lk'].map((k) => chip(k, cupI(k), { lch: 'ЛЧ', le: 'ЛЕ', lk: 'ЛК' }[k])).join('')}${OL.map((l) => chip('ch:' + l, flag(l), D.LEAGUES[l].t)).join('')}</nav>`;
    if (!at) { const i = no < 0 || no >= A.length ? A.length - 1 : no, [n, ch, eu, cu, su] = A[i], CU = OL.filter((l) => (cu || {})[l]);
      return `${bar}<div class="ck-rd9"><button data-a="ar:s-${i - 1}" aria-label="Прошлый сезон" ${i ? '' : 'disabled'}>${I('back')}</button><b>Сезон ${yr(n)}</b><button data-a="ar:s-${i + 1}" aria-label="Следующий сезон" ${i < A.length - 1 ? '' : 'disabled'}>${I('back')}</button></div>
        ${champs(s, Object.fromEntries(OL.filter((l) => ch[l]).map((l) => [l, ch[l]])), eu, 'Чемпионы')}${CU.length ? `${h3('Кубки стран')}<section class="ck-wch">${CU.map((l) => `<button ${club(cu[l])} class="${cu[l] === s.club ? 'me' : ''}">${crest(cu[l], 40)}<b>${esc(cu[l])}</b><small>${D.LEAGUES[l].t}</small></button>`).join('')}${su ? `<button ${club(su[1])} class="e ${su[1] === s.club ? 'me' : ''}">${crest(su[1], 40)}<b>${esc(su[1])}</b><small>Суперкубок</small></button>` : ''}</section>` : ''}`; }
    const [q, l] = at.split(':'), list = (k, t) => { const L = H.hist(s, k); return L.length ? `${h3(t)}<section class="ck-hl10">${L.map(([n, c]) => line(s, yr(n), `${crest(c, 36)}<span><b class="${c === s.club ? 'me' : ''}">${esc(c)}</b></span>`, '', `button ${club(c)}`)).join('')}</section>` : ''; };
    const T = H.titles(s, at), best = T.length && T[0][1] > 1 ? `${h3('Больше всех титулов')}<section class="ck-hl10">${T.filter((x) => x[1] > 1).slice(0, 5).map(([c, n], i) => line(s, i + 1, `${crest(c, 36)}<span><b class="${c === s.club ? 'me' : ''}">${esc(c)}</b></span><strong>${n}</strong>`, '', `button ${club(c)}`)).join('')}</section>` : '';
    return `${bar}${best}${list(at, q === 'ch' ? 'Чемпионы' : NM(at))}${q === 'ch' ? list('cu:' + l, 'Кубок страны') + list('su:' + l, 'Суперкубок') : ''}`;
  }
  // «Золотой мяч»: наши сезоны, а ниже настоящие обладатели
  function ball(s) {
    const B = ((s.ar && s.ar.b) || []).filter((x) => x[1][0]).slice().reverse(), R = H.REAL.slice(0, all ? 99 : 10);
    const last = B[0] ? `${h3(`Золотой мяч ${2026 + B[0][0]}`)}${podium(s, B[0][1])}` : '';
    const got = (k, t) => { const n = H.balls(s, k, t); return n > 1 ? `<strong>×${n}</strong>` : ''; };
    return `${last}${h3('Все обладатели')}<section class="ck-hl10">${B.map(([n, [x]]) => line(s, 2026 + n, `${pic(pw(x), x[2])}<span><b>${esc(x[1])}</b><small>${crest(x[2], 16)}${esc(x[2])}</small></span>${got(x[0], x[1])}`, x[0])).join('')}${R.map(([y, t, c]) => { const k = realK(t), p = k && E.W.P.get(k); return line(s, y, `${p ? pic({ t, p: p.p, k }, c) : E.W.C.has(c) ? crest(c, 34) : '<u></u>'}<span><b>${esc(t)}</b><small>${esc(c)}</small></span>${got(k, t)}`, k); }).join('')}</section>${all ? '' : C.btn('ar:all', 'Показать всех с 1956 года', 'dim')}`;
  }
  const podium = (s, B) => `<section class="ck-hl10 b29">${B.map((x, i) => line(s, i + 1, `${pic(pw(x), x[2])}<span><b>${esc(x[1])}</b><small>${crest(x[2], 16)}${esc(x[2])}</small><small>${x[3] === 'GK' ? 'вратарь' : `${num(x[4], 'гол', 'гола', 'голов')}, ${num(x[5], 'пас', 'паса', 'пасов')}`}</small></span>`, x[0])).join('')}</section>`;
  function recs(s) {
    const rc = (s.ar && s.ar.rc) || {}, own = E.lgOf(s), OL = [own, ...LG.filter((l) => l !== own)].filter((l) => rc[l]); if (!OL.length) return empty('Рекорды чемпионатов появятся здесь в конце сезона');
    return OL.map((l) => { const R = rc[l], T = H.titles(s, 'ch:' + l)[0], row = (h, v, a, c, n) => `<button class="r29" ${club(c)}><span><small>${h}</small><b>${crest(c, 20)}${esc(a || c)}</b></span><strong>${v}</strong>${n ? `<small>${yr(n)}</small>` : '<small></small>'}</button>`;
      return `<h3 class="f29">${flag(l)}${D.LEAGUES[l].t}</h3><section class="ck-hl10">${T && T[1] > 1 ? row('Больше всех титулов', T[1], '', T[0]) : ''}${R.p ? row('Очков за сезон', R.p[0], '', R.p[2], R.p[3]) : ''}${R.f ? row('Голов клуба за сезон', R.f[0], '', R.f[2], R.f[3]) : ''}${R.g ? row('Голов игрока за сезон', R.g[0], R.g[1], R.g[2], R.g[3]) : ''}</section>`; }).join('');
  }
  function gone(s) {
    const O = ((s.ar && s.ar.o) || []).slice().reverse(); if (!O.length) return empty('Здесь появятся те, кто закончил карьеру');
    return O.map(([n, L]) => `${h3(`Закончили в ${2026 + n}-м`)}<section class="ck-hl10">${L.map((x) => { const b = H.balls(s, x[0], x[1]); return `<div class="ck-hr9 gn29">${pic({ t: x[1], p: x[3], k: x[0], fc: x[5] }, x[2])}<span><b class="${x[6] ? 'me' : ''}">${esc(x[1])}</b><small>${crest(x[2], 16)}${esc(x[2])}</small>${b ? `<small class="y">Золотой мяч${b > 1 ? ` ×${b}` : ''}</small>` : ''}</span><span class="pk29"><strong>${x[4]}</strong><small>на пике</small></span></div>`; }).join('')}</section>`).join('');
  }
  const view = (s, tab) => ({ b: ball, r: recs, o: gone }[tab] || cups)(s);
  const act = (v) => { if (v === 'all') all = 1; else if (v[0] === 't') { at = v.slice(2); no = -1; requestAnimationFrame(() => { const x = document.querySelector('.ck-a29 .on'); if (x) x.scrollIntoView({ inline: 'center', block: 'nearest' }); }); } else no = +v.slice(2); };
  return { view, act, podium, reset: () => { at = ''; no = -1; all = 0; } };
};
if (typeof module !== 'undefined') module.exports = CareerHist;
