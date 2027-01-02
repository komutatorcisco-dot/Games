// Карьера тренера, правила без экранов (tests/career-mode.test.js). Вторая версия (24.12): шесть лиг, настоящие составы
// из базы карточек, цены Transfermarkt, репутация, правление, предложения работы, трофеи и достижения.
// Третья версия (24.12): травмы и удаления, контракты, настроение игроков, кубок страны, задачи правления, новости, календарь,
// настоящие замены и разговор в перерыве, просмотр академии, избранное, бомбардиры лиги.
// Четвёртая версия (24.12): молодёжь у всех клубов, прорыв выше потенциала, чемпионат в два круга, группы в еврокубках и Кубок лиги,
// торг, аренда, свободные игроки, навыки тренера, шесть зданий, вторая позиция, события с игроками.
// Пятая версия (24.12): вторые лиги с повышением и вылетом, здания до 10 уровня, платный поиск талантов, личные курсы.
// Между турами чемпионата — кубки. Деньги — тысячи € карьеры: с монетами игры не связаны,
// в основную игру карьера ничего не даёт (решение пользователя 24.12).
'use strict';
const CareerEng = ((D) => {
  const ORDER = ['GK', 'DF', 'MF', 'FW'], FORMS = {}; // схема: сколько защитников, полузащитников и нападающих; считается по местам в FM9
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random, avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const hash = (t) => { let h = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
  const rnd = (...a) => hash(a.join('|')) / 4294967296; // постоянная случайность: одно и то же для одного зерна
  const nice = (k) => { if (k < 1) return 0; const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(k)) - 1)); return Math.round(k / p) * p; };

  // ---------- мир ----------
  // игрок: { k, t имя, r рейтинг, p линия, c клуб, fl флаг, y год рождения, v цена Transfermarkt в тыс. € (0 — нет) }
  // c.dv: 1 — высшая лига страны, 2 — вторая. W.L — высшие, W.B — вторые на старте карьеры; кто поднялся и вылетел, помнит s.sw
  const W = { P: new Map(), C: new Map(), L: {}, B: {}, A: [] };
  const best11 = (rs) => { const g = rs.filter((x) => x[1] === 'GK').map((x) => x[0]).sort((a, b) => b - a)[0] || 45, f = rs.filter((x) => x[1] !== 'GK').map((x) => x[0]).sort((a, b) => b - a).slice(0, 10); while (f.length < 10) f.push(48); return (g + f.reduce((a, b) => a + b, 0)) / 11; };
  const NEW9 = new Set(['tur', 'pol', 'sau', 'arg', 'mex', 'usa']); // лиги, которых не было в старых сохранениях
  // имена, прочитанные по буквам: «Книгхт», «Мицхал», «Патрицк» → Найт, Михал, Патрик
  const RUF = [[/Галлагхер/g, 'Галлахер'], [/Хугхес/g, 'Хьюз'], [/Леигх/g, 'Ли'], [/аугх/g, 'ох'], [/Книгхт/g, 'Найт'], [/Уригхт/g, 'Райт'], [/уригхт/g, 'райт'], [/игхт/g, 'айт'], [/гх/g, 'г'], [/Мицхеле/g, 'Микеле'], [/Мицхаэл/g, 'Михаэль'], [/(Бо|Во)[ий]?[цс]?иэцх/g, 'Войцех'], [/Воициэц/g, 'Войцех'], [/Мациэй/g, 'Мацей'], [/[сш]цх/gi, (x) => (x[0] === x[0].toUpperCase() ? 'Ш' : 'ш')], [/цх(?=[аеёиоуыэюяклмнрст -]|$)/g, 'х'], [/Патри(кк|цк)/g, 'Патрик'], [/Янни(кк|цк)/g, 'Янник'], [/Джоэ(?= )/g, 'Джо'], [/Уиллиам/g, 'Уильям'], [/Таилор/g, 'Тейлор'], [/Джакоб/g, 'Джейкоб'], [/Мк(?=[а-я])/g, 'Мак'], [/Жакк/g, 'Жак'], [/Джохн/g, 'Джон'], [/Дджорддж/g, 'Джордж'], [/Виэц/g, 'Вец']], RUX = /цхв|Квара|Бицха|Гоцха|Цха/, ruF = (t) => { if (!/[гцк][хк]|Мк|Джохн|Дджо|Виэц|Джоэ|Уиллиам|Таилор|Джакоб|Мациэй|Воиц/.test(t) || RUX.test(t)) return t; return RUF.reduce((q, [a, b]) => q.replace(a, b), t); };
  function setWorld(players, leagueOf, second = {}) { // leagueOf: клуб → id лиги из D.LEAGUES (остальные клубы — только рынок)
    W.P = new Map(); W.C = new Map(); W.L = {}; W.B = {}; Object.keys(D.LEAGUES).forEach((l) => { W.L[l] = []; W.B[l] = []; });
    players.forEach((p) => { p.t = ruF(p.t); W.P.set(p.k, p); let c = W.C.get(p.c); if (!c) { const l1 = leagueOf[p.c] || '', lg = l1 || second[p.c] || ''; W.C.set(p.c, c = { id: p.c, lg, dv: l1 ? 1 : lg ? 2 : 0, ks: [] }); if (lg) (l1 ? W.L : W.B)[lg].push(p.c); } c.ks.push(p.k); });
    Object.entries(D.EUX || {}).forEach(([id, [, v]]) => { if (!W.C.has(id)) W.C.set(id, { id, lg: '', dv: 0, ks: [], sx: v }); });
    Object.values(D.CUPX || {}).forEach((o) => Object.entries(o).forEach(([id, v]) => { if (!W.C.has(id)) W.C.set(id, { id, lg: '', dv: 0, ks: [], sx: v }); }));
    W.C.forEach((c) => { c.s0 = c.sx || best11(c.ks.map((k) => { const p = W.P.get(k); return [p.r, p.p]; })); c.ks0 = c.ks.slice(); c.w = c.ks.reduce((a, k) => { const p = W.P.get(k); return a + (p.v || model(p.r, 2026 - (p.y || 2001))); }, 0); });
    W.P.forEach((p) => { p.v = fairV(p, W.C.get(p.c)); }); // после подсчёта казны клубов: бюджеты от этого не растут
    [W.L, W.B].forEach((o) => Object.values(o).forEach((a) => a.sort((x, y) => W.C.get(y).s0 - W.C.get(x).s0))); Object.entries(W.B).forEach(([l, a]) => { let n = Math.min(a.length, D.LEAGUES[l].n2); n -= n % 2; a.splice(n).forEach((c) => { Object.assign(W.C.get(c), { lg: '', dv: 0 }); }); }); Object.entries(W.L).forEach(([l, a]) => { if (!NEW9.has(l)) return; a.splice(a.length - a.length % 2).forEach((c) => { Object.assign(W.C.get(c), { lg: '', dv: 0 }); }); }); myK = ''; myU = null; order9();
    W.N = new Map(Object.entries(D.NAT).map(([id, q]) => { const L = players.filter((p) => p.nt === id), xi = natXI(L.map((p) => [p.r, p])); return [id, { id, eu: q[3], ks: L.map((p) => p.k), s0: xi ? avg(xi.map((x) => x[0])) : q[4], ok: !!xi }]; }));
  }
  function order9() { W.A = Object.values(W.L).flat().concat(Object.values(W.B).flat()); W.ks = null; tierK = ''; W.O = W.A.concat(...Object.values(D.EUC || {}), Object.keys(D.EUX || {})).filter((c, i, a) => W.C.has(c) && a.indexOf(c) === i).sort(); W.OI = new Map(W.O.map((c, i) => [c, i])); W.OH = hash(W.O.join()).toString(36); }
  // ---------- свой клуб ----------
  // s.my = { n название, lg страна, l с чего начинаем 0–2, o чьё место занял, c цвета, f форма эмблемы, p узор, i знак }. Клуб живёт только в своей карьере:
  // мир общий на все сохранения, поэтому own9 вписывает клуб перед работой с этой карьерой и убирает для остальных
  let myK = '', myU = null; const MYL = ['GK', 'GK', 'DF', 'DF', 'DF', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW', 'FW'], MYO = [0, -6, 1, 0, 0, -1, -3, -4, -6, 2, 1, 0, -1, -3, -5, -6, 2, 0, -2, -5];
  const MYP = ['ВРТ', 'ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦОП', 'ЦП', 'ЦАП', 'ЦОП', 'ЦП', 'ЦАП', 'ФРВ', 'ЛФА', 'ПФА', 'ФРВ'];
  const myOut2 = () => (myU ? myU.o : '');
  const myKey = (m) => (m ? [m.n, m.lg, m.l, m.o || ''].join('|') : ''), myOut = (m) => { const B = W.B[m.lg] || []; return m.o && B.includes(m.o) ? m.o : B[B.length - 1]; };
  // что не так с названием: пусто, занято настоящим клубом или сборной
  function myBad(n) { n = String(n).trim(); if (n.length < 2 || !/[a-zа-яёіїєґ]/i.test(n)) return 'Нужно название, хотя бы две буквы'; const l = n.toLowerCase(); if (n in {} || [...W.C.keys(), ...Object.keys(D.NAT)].some((x) => x !== (myU && myU.n) && x.toLowerCase() === l)) return 'Такая команда уже есть, придумай другое'; return ''; }
  function own9(m) {
    const k = myKey(m); if (k === myK || !W.A.length) return;
    if (myU) { const u = myU; W.B[u.lg] = u.B; W.C.delete(u.n); Object.assign(W.C.get(u.o), { lg: u.lg, dv: 2 }); u.ks.forEach((x) => W.P.delete(x)); myU = null; }
    if (m && W.B[m.lg] && W.B[m.lg].length && !W.C.has(m.n)) {
      const lg = m.lg, B = W.B[lg], o = myOut(m), C = (x) => W.C.get(x), lv = m.l ? avg(B.map((x) => C(x).s0)) : C(B[B.length - 1]).s0 - 1, [A, Z] = D.NAMES[lg], q = (i, x) => rnd('мой', m.n, lg, i, x), seen = new Set(), ks = [];
      const L = MYL.map((p, i) => { let t, j = 0; do { t = `${A[Math.floor(q(i, 'n' + j) * A.length)]} ${Z[Math.floor(q(i, 'm' + j) * Z.length)]}`; } while (seen.has(t) && ++j < 40); seen.add(t); const kid = [6, 13, 18].includes(i), a = kid ? 17 + Math.floor(q(i, 'a') * 3) : 21 + Math.floor(q(i, 'a') * 12); return { k: `Z:${hash(m.n + lg) % 1e6}:${i}`, t, r: 60 + MYO[i], pt: kid ? 1 : 0, p, d: [MYP[i]], w: 0, c: m.n, fl: '', na: LNA[lg], y: 2026 - a, v: 0 }; });
      const d = lv - best11(L.map((p) => [p.r, p.p])); L.forEach((p) => { p.r = Math.round(p.r + d); if (p.pt) p.pt = Math.min(88, Math.round(lv + 7 + hash(p.k) % 5)); else delete p.pt; W.P.set(p.k, p); ks.push(p.k); });
      const wOf = (x) => C(x).w, w = L.reduce((a, p) => a + model(p.r, 2026 - p.y), 0);
      W.C.set(m.n, { id: m.n, lg, dv: 2, ks: ks.slice(), ks0: ks, s0: best11(L.map((p) => [p.r, p.p])), w: m.l === 2 ? Math.max(w, ...B.map(wOf)) : Math.max(w, Math.min(...B.map(wOf))) });
      L.forEach((p) => { p.v = fairV(p, C(m.n)); }); W.B[lg] = B.map((x) => (x === o ? m.n : x)).sort((x, y) => C(y).s0 - C(x).s0); Object.assign(C(o), { lg: '', dv: 0 }); myU = { lg, B, n: m.n, o, ks };
    }
    myK = k; order9(); [ratC, fmC, cacheW, wkC].forEach((x) => x.clear());
  }
  // сильнейшие одиннадцать страны по схеме 4-3-3; игроков не хватает — null
  function natXI(L) { const out_ = []; for (const [l, n] of [['GK', 1], ['DF', 4], ['MF', 3], ['FW', 3]]) { const A = L.filter((x) => x[1].p === l).sort((a, b) => b[0] - a[0]).slice(0, n); if (A.length < n) return null; out_.push(...A); } return out_; }
  // лига, где клуб играет сейчас: s.sw — клубы, которые сменили уровень относительно старта
  const dvOf = (s, c) => { const d = (W.C.get(c) || {}).dv || 0; return d && s && s.sw && s.sw[c] ? 3 - d : d; };
  let tierK = '', tierC = {}; function tier(s, lg, d) { const k = s && s.sw ? Object.keys(s.sw).join() : '-'; if (k !== tierK) { tierK = k; tierC = {}; } return tierC[lg + d] || (tierC[lg + d] = W.L[lg].concat(W.B[lg]).filter((c) => dvOf(s, c) === d).sort((x, y) => W.C.get(y).s0 - W.C.get(x).s0)); }
  // молодые таланты: каждый сезон в каждом клубе высших лиг появляются трое ребят 16–19 лет, во вторых лигах — двое. В сохранение не пишутся — их задаёт зерно карьеры
  function kids(s) {
    const ky = s.seed + '.' + (s.a9 || 1); if (W.ks === ky && W.kn === s.season) return; const from = W.ks === ky && W.kn < s.season ? W.kn + 1 : 1;
    if (from === 1) { [...W.P.keys()].forEach((k) => { if (k.startsWith('Y:') && !k.startsWith('Y:0:')) W.P.delete(k); }); W.C.forEach((c) => { c.ks = c.ks0.slice(); }); }
    mnK = ''; [strCache, topCache].forEach((o) => Object.keys(o).forEach((k) => delete o[k])); W.ks = ky; W.kn = s.season;
    const GM = {}; for (let n = from; n <= s.season; n++) GM[n] = gemC(s, n);
    W.A.forEach((club) => { const c = W.C.get(club), [A, B] = D.NAMES[c.lg]; for (let n = from; n <= s.season; n++) for (let j = 0; j < 4 - c.dv; j++) {
      const a9 = s.a9 || 1, q = (x) => rnd(s.seed, 'kid', club, n, j, x), k = `Y:${n}:${hash(club) % 1e6}:${j}`, a = 16 + Math.floor(q('a') * 4), v = Math.round(cl(c.s0 - 17 + (a - 16) * 1.4 + q('r') * 5, 47, 63 + (a - 16) * 2)), star = q('s') < 0.04;
      const z = n >= a9 ? real9(s, club, n, j) : null, a1 = z ? 2025 + n - z.y : a, v1 = z ? Math.round(cl(c.s0 - 17 + (a1 - 16) * 1.4 + q('r') * 5 + z.i, 47, 63 + (a1 - 16) * 2)) : v;
      W.P.set(k, { k, t: z ? ruF(z.t) : `${A[Math.floor(q('n') * A.length)]} ${B[Math.floor(q('m') * B.length)]}`, r: v1, pt: Math.min(94, Math.max(v1 + 4, Math.round(c.s0 - (c.lg === 'ukr' ? 3 : 6) + Math.pow(q('p'), 2.2) * 10 + (star ? 6 : 0) + (z ? z.i * 2 : 0)))), p: z ? z.p : ORDER[q('l') < 0.1 ? 0 : 1 + Math.floor(q('l2') * 3)], c: club, fl: '', na: z ? z.na : LNA[c.lg], y: 2025 + n - a1, v: 0, sn: n }); c.ks.push(k); if (!j && GM[n].has(club)) { const p = W.P.get(k); p.gem = 1; p.pt = 87 + Math.floor(q('gem') * 7); p.r = cl(p.r + 2, 52, 67); } } });
  }
  // скрытые вундеркинды: каждый год десятеро ребят (в старых карьерах — с нового лета, раньше было шестеро) в небольших клубах мира с потолком 87–93. Рынок о них не знает, скаут понимает не с первого взгляда
  const gemC = (s, n) => (s.gm9 && n >= s.gm9 ? new Set(W.A.filter((c) => W.C.get(c).s0 < 74).map((c) => [rnd(s.seed, 'алмаз', n, c), c]).sort((a, b) => a[0] - b[0]).slice(0, n >= (s.g10 || 1e9) ? 10 : 6).map((x) => x[1])) : new Set()), GEMF = 11;
  const gemLow = (s, p) => !!p.gem && !s.nat && ageOf(s, p) < 20 && nowR(s, p) < 70 /* рынок ещё не заметил: цена низкая, даже если наш скаут уже всё понял */, gemHid = (s, p) => gemLow(s, p) && !sure(s, p.k);
  // слух о вундеркинде: называем клуб и линию, но не имя. Один раз за сезон
  function gemTip(s, r = R) {
    if (s.nat || !s.gm9) return null; const g = s.gmt && s.gmt[0] === s.season ? s.gmt : (s.gmt = [s.season, 0]); if (g[1] > 0 || s.step < 2 || r() > 0.12) return null; kids(s); const L = [...W.P.values()].filter((p) => p.gem && gemHid(s, p) && !looks(s, p.k) && clubOf(s, p.k) && clubOf(s, p.k) !== s.club && !held(s, p.k)); if (!L.length) return null; g[1]++;
    const p = L[Math.floor(r() * L.length)], c = clubOf(s, p.k), a = ageOf(s, p), w = { GK: 'вратарь', DF: 'защитник', MF: 'полузащитник', FW: 'нападающий' }[p.p];
    say(s, 'scout', [`Слух: в клубе ${c} подрастает ${w}, ${a} лет. Говорят, такие рождаются раз в десять лет, а стоит он пока копейки.`, `Старый тренер шепнул: загляни в ${c}, там ${w} ${a} лет. Имени не помнит, но глаза горели.`, `Скаут видел один матч: ${c}, молодой ${w}, ${a} лет. Просит съездить ещё, пока его не заметили другие.`][Math.floor(r() * 3)]); return [p.k, c];
  }
  // Настоящие воспитанники академий (js/data/careeryouth.js): раздаём по летам и клубам один раз на карьеру, порядок задаёт её зерно.
  // Сначала свои у своего клуба, потом земляки лиги, потом остальные (в украинские клубы чужих почти нет). Кончились подходящие по возрасту — остаются придуманные.
  let yL = null, yP = null, yK = '';
  function youth9() { if (yL) return yL; const Y = typeof CAREER_YOUTH !== 'undefined' ? CAREER_YOUTH : typeof module !== 'undefined' ? require('./data/careeryouth.js') : null; if (!Y) return []; const LN = { G: 'GK', D: 'DF', M: 'MF', F: 'FW' }; return (yL = Y.p.split('|').map((x) => { const [t, p, y, na, c, i] = x.split(';'); return { t, p: LN[p], y: 2000 + +y, na: Y.na[na], c: c ? Y.cl[c] : '', i: i ? 1 : 0 }; })); }
  // часть земляков лиги бережём для молодёжки игрока, на рынке их нет
  const kept9 = (s, z, i) => Object.keys(LNA).some((l) => LNA[l] === z.na && L99(s, l)) && rnd(s.seed, 'своя', i) < (z.na === 'Украина' ? 0.25 : 0.15);
  function mine9(s, l, r) { if (s.nat || s.a9 > s.season) return null; const na = LNA[lgOf(s)], Q = new Set([...s.sq, ...(s.yt || []), ...(s.ak || [])].map((p) => p.t).concat(s.yu || [])), A = youth9().filter((z, i) => { const a = year(s) - z.y; return z.p === l && z.na === na && a > 15 && a < 20 && kept9(s, z, i) && !Q.has(z.t); }); if (!A.length) return null; const g = (z) => Math.max(0, year(s) - z.y - 17) + (z.c === s.club ? 0 : 1), g0 = Math.min(...A.map(g)), L = A.filter((z) => g(z) === g0), /* свои и помладше */ z = L[Math.floor(r() * L.length)]; (s.yu = s.yu || []).push(z.t); return z; }
  function real9(s, club, n, j) {
    const key = s.seed + '.' + (s.a9 || 1); if (yK !== key) {
      yK = key; yP = {}; const used = new Set(), L = youth9().map((z, i) => [z, i, rnd(s.seed, 'ак', i)]).filter(([z, i]) => !kept9(s, z, i)).sort((a, b) => (a[0].y - a[0].i * 0.6 + a[2] * 4) - (b[0].y - b[0].i * 0.6 + b[2] * 4)) /* возраста вперемешку, игроки сборных чуть раньше */, slots = W.A.map((c) => [c, W.C.get(c)]).filter(([, c]) => c.dv && L99(s, c.lg)).sort((a, b) => b[1].s0 - a[1].s0);
      for (let m = s.a9 || 1; m < (s.a9 || 1) + 9 && used.size < L.length; m++) {
        const ok = L.filter(([z, i]) => { const a = 2025 + m - z.y; return !used.has(i) && a > 16 && a < (m > 4 ? 22 : 21); }), own = {}, land = {}, rest = []; ok.forEach((x) => { (own[x[0].c] = own[x[0].c] || []).push(x); }); const left = [], put = (c, h, x) => { used.add(x[1]); yP[`${m}.${c}.${h}`] = x[0]; };
        for (let h = 0; h < 3; h++) slots.forEach(([c, C]) => { if (h >= 4 - C.dv) return; const x = own[c] && own[c].shift(); if (x) put(c, h, x); else left.push([c, h, C.lg]); });
        ok.forEach((x) => { if (used.has(x[1])) return; const lg = Object.keys(LNA).find((l) => LNA[l] === x[0].na && L99(s, l)); if (lg) (land[lg] = land[lg] || []).push(x); else rest.push(x); });
        left.forEach(([c, h, lg]) => { const u = rnd(s.seed, 'ак', m, c, h); let x = land[lg] && land[lg].shift(); if (!x && (lg !== 'ukr' || u < 0.12)) x = rest.shift(); if (x) put(c, h, x); });
      }
    }
    return yP[`${n}.${club}.${j}`] || null;
  }
  const LNA = { ukr: 'Украина', epl: 'Англия', lal: 'Испания', ser: 'Италия', bun: 'Германия', li1: 'Франция', por: 'Португалия', ned: 'Нидерланды', bel: 'Бельгия', tur: 'Турция', pol: 'Польша', sau: 'Саудовская Аравия', arg: 'Аргентина', mex: 'Мексика', usa: 'США' }, L99 = (s, l) => !!s.l9 || !NEW9.has(l); // в старой карьере новички новых лиг вымышленные: настоящих уже раздали остальным
  // страна игрока; у воспитанника академии — страна клуба, у неизвестных пусто
  const natOf = (s, p) => { const w = p.k ? W.P.get(p.k) : null; return w ? w.nt || w.na || '' : p.nt || p.na || (p.k || !s ? '' : LNA[lgOf(s)] || ''); };
  function nations(s) { const m = {}; W.P.forEach((p) => { const n = p.nt || p.na; if (n && free(s, p)) m[n] = (m[n] || 0) + 1; }); return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0], 'ru')); }
  // Потолок молодого виден по цене: за 20-летнего с рейтингом 71 просят 15 млн, потому что ждут от него 80+. Украинские клубы растят своих, а Шахтёр покупает лучших молодых бразильцев
  const PVK = { 19: 3, 20: 2.6, 21: 2.3, 22: 2, 23: 1.6, 24: 1.3 }, ptC = new Map();
  // Украинская лига растёт: потолок её игроков выше обычного, у молодых заметно. potO — потолок без этой прибавки (так считались сезоны до обновления), potW — с ней
  const upU = (p) => { if ((W.C.get(p.c) || {}).lg !== 'ukr' || !p.k) return 0; const a = p.sn ? 18 : 2026 - (p.y || 2001), u = hash('укр' + p.k); return a <= 21 ? 5 + u % 4 : a <= 23 ? 4 + u % 3 : a <= 26 ? 2 + u % 3 : a <= 29 ? 1 + u % 2 : 0; };
  const pwM = new WeakMap(), potW = (p) => { let q = pwM.get(p); if (q && q[0] === p.r && q[1] === p.v && q[2] === p.y && q[3] === p.c && q[4] === p.pt) return q[5]; const x = potO(p), u = upU(p); q = [p.r, p.v, p.y, p.c, p.pt, u ? Math.max(x, Math.min(90, x + u)) : x]; pwM.set(p, q); return q[5]; };
  function potO(p) {
    if (p.pt) return p.pt; const y = p.y || 2001, id = `${p.k}|${p.r}|${y}|${p.v}|${p.c}`; let x = ptC.get(id); if (x) return x; const a = 2026 - y; x = potOf(p.k, p.r, a);
    if (a <= 24) {
      if (p.v) { const w = p.v * PVK[Math.max(19, a)]; let q = p.r; while (q < 94 && fair(q + 1, 24) <= w) q++; if (q < 88) x = Math.max(x, Math.min(q, p.r + 13)); }
      if (a <= 23 && (W.C.get(p.c) || {}).lg === 'ukr') { const u = hash('рост' + p.k), br = p.c === 'Шахтёр' && (p.na || p.nt) === 'Бразилия'; x = Math.max(x, Math.min(88, x + (br ? 3 + u % 4 : 1 + u % 3 + (u % 11 === 0 ? 4 : 0)))); }
    } ptC.set(id, x); return x;
  }
  // цена по рейтингу и возрасту, тыс. €: кривая подобрана по 8590 игрокам с ценой Transfermarkt
  const model = (r, a) => { a = cl(a, 16, 40); return 1000 * Math.exp(-10.55027 + 0.05564 * r + 0.0011831 * r * r + 0.23251 * a - 0.00672 * a * a); };
  // Обычная цена по рейтингу и возрасту, млн €: медианы 10 279 игроков (рейтинги FC 27 и цены Transfermarkt), строки — рейтинг, столбцы — возраст 19, 22, 25, 29, 32, 36.
  // Сверено с ценами карьеры FC 26: 73 — около 7 млн, 76 — 15–18, 80 — 40–45.
  const FAIR = [[60, 0.3, 0.3, 0.2, 0.15, 0.1, 0.1], [64, 1, 0.6, 0.5, 0.4, 0.3, 0.1], [66, 2.5, 1, 0.7, 0.6, 0.4, 0.15], [68, 3.5, 2, 1.2, 0.8, 0.5, 0.2], [70, 7, 3.5, 2, 1.4, 0.7, 0.3], [72, 12, 6, 3, 2, 1.2, 0.35], [74, 18, 10, 5, 3.5, 1.8, 0.5], [76, 30, 18, 10, 6, 3, 1], [78, 40, 25, 20, 10, 4, 1.6], [80, 60, 38, 30, 16, 6, 2.5], [82, 70, 50, 40, 22, 8, 3.5], [84, 85, 75, 50, 25, 13, 5], [86, 110, 100, 80, 50, 20, 9], [88, 130, 120, 100, 70, 30, 12]], FA9 = [19, 22, 25, 29, 32, 36];
  function fair(r, a) { r = cl(r, 60, 88); a = cl(a, 19, 36); let i = 0, j = 0; while (i < FAIR.length - 2 && FAIR[i + 1][0] < r) i++; while (j < 4 && FA9[j + 1] < a) j++; const y = (r - FAIR[i][0]) / (FAIR[i + 1][0] - FAIR[i][0]), x = (a - FA9[j]) / (FA9[j + 1] - FA9[j]), g = (m, n) => Math.log(FAIR[m][n + 1]); return 1000 * Math.exp((g(i, j) * (1 - x) + g(i, j + 1) * x) * (1 - y) + (g(i + 1, j) * (1 - x) + g(i + 1, j + 1) * x) * y); }
  // Ниже 90% обычной цены не стоит почти никто (в сильном клубе порог выше). Каждый девятый из заниженных — алмаз: 45% обычной.
  // Где играет и кем: из гранда дороже, из среднего клуба дешевле, вне пяти главных лиг ещё дешевле; вратари и защитники дешевле полузащитников и нападающих
  const LGK = { epl: 1.08, lal: 1, ser: 1, bun: 1, li1: 0.95, por: 0.8, ned: 0.8, sau: 0.8, tur: 0.76, bel: 0.74 }, TOP5 = new Set(['epl', 'lal', 'ser', 'bun', 'li1']), POK = { GK: 0.62, DF: 0.8, MF: 1, FW: 1.1 };
  const posK = (p) => POK[p.p] || 1, clubK = (id) => { const c = W.C.get(id); return c ? (LGK[c.lg] || 0.65) * (c.dv === 2 ? 0.88 : 1) * cl(1 + (c.s0 - 77) * 0.025, 0.8, 1.22) : 0.8; };
  // клубу вне пяти главных лиг никто не платит сотню миллионов
  const capL = (id, v, M) => { const c = W.C.get(id); return c && TOP5.has(c.lg) ? v : v > 4.5e4 ? Math.min(M, 4.5e4 * Math.sqrt(v / 4.5e4)) : v; };
  // свой игрок: цена растёт до уровня клуба постепенно, иначе купил дёшево и сразу продал дорого
  const ownK = (s, p) => { const k = s.nat ? 1 : Math.pow(clubK(s.club), 0.4), u = p.lk === undefined ? 1 : cl((s.season - (p.lt || s.season)) * 0.5 + (p.gm || 0) / 50, 0, 1); return posK(p) * (p.lk === undefined ? k : p.lk + (k - p.lk) * u); };
  function fairV(p, c) { if (p.r < 64) return p.v; const a = 2026 - (p.y || 2001), K = posK(p) * clubK(c && c.id), f = fair(p.r, a) * K, v = p.v || nice(base(p.r, a, potW(p)) * K); return v >= f * 0.9 ? p.v : Math.max(p.v, nice(f * (hash('самородок' + p.k) % 9 ? 0.9 : 0.45))); }
  const year = (s) => 2025 + s.season, ageOf = (s, p) => year(s) - (p.y || 2001);
  const potOf = (k, r, a) => { const b = a <= 18 ? 10 : a <= 20 ? 8 : a === 21 ? 6 : a <= 23 ? 4 : a === 24 ? 2 : 0; return b ? Math.min(95, r + Math.max(1, b + Math.floor(rnd('pot', k) * 5) - 2)) : r; };
// Рейтинги мира. У каждого игрока каждый сезон свой: -2 провал … 2 сезон жизни. Растут и падают поровну, выше потолка пускает только сильный сезон.
  // Меняются по ходу сезона, четвертями. В сохранение не пишутся: всё задаёт зерно карьеры; s.rd — поправка тем, кто играл у нас и ушёл другим
  const SZ = (s, k, n) => { const c = (W.P.get(k) || {}).c, u = rnd(s.seed, n, 'sz', k) - (c ? (rnd(s.seed, c, n) - 0.5) * 0.1 : 0); /* у клуба удачный сезон — и игроки прибавляют чаще */ if (n >= (s.b9 || 1)) { const a = 2025 + n - ((W.P.get(k) || {}).y || 2001); if (a < 24 && rnd(s.seed, n, 'взрыв', k) < 0.016) return 3; } /* редкий взрыв: никому не известный парень за сезон становится звездой */ return u < 0.05 ? 2 : u < 0.18 ? 1 : u < 0.82 ? 0 : u < 0.95 ? -1 : -2; };
  // na — новый счёт возраста: спад с 32 лет по единице, с 36 — по две (старые сезоны считаются по-прежнему, см. s.d9)
  function year9(st, a, pt, q, na, fa) {
    if (q > 2) { const d = Math.round(cl((94 - st.r) / 4.5, 2, 7)), r2 = Math.min(95, st.r + d); return { r: r2, up: Math.max(st.up, Math.min(96, r2 + (a < 21 ? 4 : 2)) - pt) }; }
    let { r, up } = st; const cap = () => Math.min(97, pt + up), g = fa && a <= 28 && pt - r > 3 ? (a <= 21 ? 5 : a <= 24 ? 4 : 3) : a <= 21 ? (pt - r > 8 ? 3 : 2) : a <= 24 ? (pt - r > 5 ? 2 : 1) : a <= 29 ? 1 : 0;
    if (q > 0) { r = Math.min(cap(), r + g); if (r >= cap() && a <= 33) { up = Math.max(up, Math.min(4, up + (q > 1 && pt + up < 88 ? 2 : 1))); /* после взрыва потолок уже выше: удачный сезон его не роняет */ r = cap(); } else r = Math.min(cap(), r + q); }
    else if (q < 0) { if (a >= 25) up = Math.max(-3, up + q); r = a <= 24 ? (q < -1 ? r - 1 : r) : Math.min(r + q, cap()); }
    else r = Math.min(Math.max(r, cap()), r + g);
    if (na ? a > 35 : a > 33) r -= 2; else if (na ? a > 31 : a > 30) r -= 1; return { r, up };
  }
  // Талант раскрывается не у всех. Судьба у каждого своя в каждой карьере: у части потолок на деле ниже (d), редкие поздние таланты догоняют рывком (d = -1). s.h9 — с какого сезона
  const fate9 = (s, p, pt) => { const a = 2026 - (p.y || 2001) + (p.sn ? p.sn - 1 : 0), gap = pt - p.r; if (a > 23 || gap < 3) return 0; const u = rnd(s.seed, 'судьба', p.k); if (gap >= 9 && u > 0.93) return -1; return u < 0.3 ? 2 + Math.floor(rnd(s.seed, 'недобор', p.k) * Math.min(7, gap * 0.6)) : 0; };
  const potN = (s, p, n, r = 0) => { const pt = n >= (s.u9 || 1) ? potW(p) : potO(p); /* s.u9 — с какого сезона действует новый потолок */ if (n < (s.h9 || 1)) return pt; const d = fate9(s, p, pt); return d > 0 ? Math.max(p.r + 1, r, pt - d) : pt; }, fast9 = (s, p, n) => n >= (s.h9 || 1) && fate9(s, p, potN(s, p, n)) < 0;
  let ratU, ratS = -1, ratN = -1, qtS = -1, qtC = '', qtV = 0; const ratC = new Map(), qt = (s) => { if (qtS !== s.step || qtC !== s.club) { qtS = s.step; qtC = s.club; qtV = Math.floor(Math.min(1, s.step / tours(s)) * 4) / 4; } return qtV; };
  function rat(s, p) { if (s.seed !== ratS || s.season !== ratN || ratU !== s.u9 + '|' + s.d9 + '|' + s.h9) { ratU = s.u9 + '|' + s.d9 + '|' + s.h9; ratS = s.seed; ratN = s.season; qtS = -1; ratC.clear(); } let x = ratC.get(p.k); if (x) return x; const a0 = 2026 - (p.y || 2001); let st = { r: p.r, up: 0 }, was = st; for (let n = p.sn || 1; n <= s.season; n++) { was = st; st = year9(st, a0 + n, potN(s, p, n, st.r), SZ(s, p.k, n), n >= (s.d9 || 1), fast9(s, p, n)); } x = [was.r, st.r]; ratC.set(p.k, x); return x; }
  function nowR(s, p) { if (!p.k || s.nat) return p.r; if (s.season === 1 && !p.sn && qt(s) === 0) return cl(Math.round(p.r) + ((s.rd || {})[p.k] || 0) + boo(s, p.k), 45, 97); /* первый сезон только начался: рост ещё не нужен */ const [a, b] = rat(s, p); return cl(Math.round(a + (b - a) * qt(s)) + ((s.rd || {})[p.k] || 0) + boo(s, p.k), 45, 97); }
  // ---------- рост по делу ----------
  // Чужой молодой игрок, который тащит сезон, растёт от своей игры, а не только от удачи: 24 гола за 20 матчей в 19 лет — это +6, а не +1.
  // s.bo[ключ] = [закрепилось за прошлые сезоны, прибавил в этом]. Пересчёт раз в четверть сезона и в его конце
  const boo = (s, k) => { const x = s.bo && s.bo[k]; return x ? x[0] + x[1] : 0; }, ramp = (v, L) => { let i = 0; if (v <= L[0][0]) return 0; while (i < L.length - 1 && v > L[i + 1][0]) i++; if (i === L.length - 1) return L[i][1]; const [a, b] = [L[i], L[i + 1]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); };
  // Сравниваем с тем, чего ждут от игрока такой силы в такой лиге: 74 в сильной лиге с 14 голами и 6 пасами прибавит 3, с 25 голами — 6–7. Сам себя сдерживает: вырос — и ждут уже больше.
  const wait9 = (r, lm) => 0.3 + (Math.max(72, r) - 70) * 0.02 + Math.max(0, r - lm - 2) * 0.03, lmC = {}, lgM = (s, c) => { const w = W.C.get(c), l = w && w.lg; if (!l) return 72; const d = dvOf(s, c), k = [s.seed, s.season, l, d].join('|'); return lmC[k] || (lmC[k] = avg(tier(s, l, d).map((z) => (W.C.get(z) || {}).s0 || 70))); };
  // Лига сильнее игрока — тот же сезон ценнее: 15 голов форварда 70 в 20 лет это +4 в УПЛ и +6–7 в АПЛ. Так же для защитников, полузащитников и вратарей
  const hard9 = (r, lm) => 1 + cl(lm - r, 0, 12) * 0.07, rise9 = (ln, out, v, a, r, lm, own) => { const y = a < 23 ? 0.06 : 0; /* молодому хороший сезон даёт больше */ return Math.min(9, rise8(ln, out + (ln === 'MF' ? y / 1.3 : y), v + y, a, r, lm, own) * hard9(r, lm)); }, rise8 = (ln, out, v, a, r, lm, own) => (ln === 'FW' || ln === 'MF' ? ramp(out * (ln === 'MF' ? 1.3 : 1) - wait9(r, lm), [[0.07, 0], [0.12, 1.6], [0.17, 3], [0.28, 4.4], [0.55, 7]]) : ramp(v - (own ? 0.15 : 0), ln === 'GK' ? [[6.72, 0], [6.85, 2], [7, 4], [7.25, 6]] : [[6.8, 0], [6.95, 2], [7.12, 4], [7.4, 6]]) * cl((93 - r) / 16, 0.15, 1)) * (a < 27 ? 1 : a < 30 ? 0.9 : a < 32 ? 0.65 : 0.4) * cl((95 - r) / 14, 0.1, 1);
  // Еврокубки — отдельная прибавка сверху: там соперники сильнее. Голы, пасы и оценка в Лиге чемпионов могут дать больше, чем сезон в лиге; в Лиге Европы и Лиге конференций меньше
  const EUP = { lch: 1, le: 0.6, lk: 0.35 }, euUp = (q, ln, x, a, r) => { if (!x || !x.gm || !EUP[q]) return 0; const c = (x.g + x.a * 0.6) * (ln === 'MF' ? 1.35 : ln === 'DF' ? 1.6 : 1), n = cl(x.gm / 8, 0.3, 1.2), go = ramp(c, [[1.5, 0], [4, 1.2], [7, 2.8], [10, 4.5], [16, 7]]) * cl(c / x.gm / 0.55, 0.45, 1.15), ma = ramp(x.v, ln === 'GK' || ln === 'DF' ? [[6.85, 0], [7, 1.3], [7.25, 3.2], [7.6, 6]] : [[6.95, 0], [7.2, 1.2], [7.6, 2.8]]) * n; return EUP[q] * Math.max(go, ma) * (a < 23 ? 1.1 : a < 27 ? 1 : a < 30 ? 0.85 : a < 32 ? 0.6 : 0.35) * cl((95 - r) / 14, 0.1, 1) * cl((94 - r) / 11, 0.1, 1); /* к девяноста прибавлять всё труднее */ };
  const euMine = (p, a, r) => Object.keys(EUP).reduce((m, q) => { const t = stP(p)[q]; return m + (t && t[0] ? euUp(q, p.p, { gm: t[0], g: t[1], a: t[2], v: t[3] / t[0] }, a, r) : 0); }, 0);
  // прошлый рывок надо подтверждать: сыграл заметно слабее ожиданий — часть прибавки уходит
  const low9 = (s, p, x, r) => { const d = p.p === 'FW' || p.p === 'MF' ? ((x.g + x.a * 0.6) / x.gm) * (p.p === 'MF' ? 1.4 : 1) - wait9(r, lgM(s, x.c)) : (x.v - 6.72) * 0.9; return d < -0.22 ? 2 : d < -0.02 ? 1 : 0; };
  // голов в матчах стало больше, поэтому в росте они весят чуть меньше: иначе через несколько сезонов в мире слишком много звёзд
  const jump = (s, p, x, a, r) => rise9(p.p, (x.g + x.a * 0.6) / x.gm, x.v, a, r, lgM(s, x.c));
  function bloom(s, end) {
    if (s.nat) return; const n = tours(s), f = end ? 1 : cl(s.step / n, 0, 1), B = s.bo = s.bo || {}, hot = []; if (f < 0.2) return; const EU = new Map(); Object.keys(EUP).forEach((q) => stat(s, q).forEach((x) => { if (!x.me) EU.set(x.k, [q, x]); }));
    Object.keys(D.LEAGUES).forEach((l) => [1, 2].forEach((d) => { if (!tier(s, l, d).length) return; const L = [];
      stat(s, `lg:${l}:${d}`).forEach((x) => { const p = !x.me && W.P.get(x.k), a = p && ageOf(s, p); if (!p || x.gm < 5 || x.gm < f * n * 0.4) return; const o = B[x.k] || [0, 0]; if (end && o[0] > 0 && a > 21 && !o[1]) { const d = low9(s, p, x, nowR(s, p)); if (d) o[0] = Math.max(0, o[0] - d); } if (a > 33) return; const r0 = nowR(s, p) - o[1], r9 = r0 - (trend(s, p) - o[1]), eu = EU.get(x.k), J = Math.min(11, jump(s, p, { ...x, g: x.g * 0.88, a: x.a * 0.88 }, a, r9) * f + 0.6 * (eu ? euUp(eu[0], p.p, eu[1], a, r9) : 0)), c0 = Math.round(J - Math.max(0, r0 - r9)), ov = r0 + c0 - (a < 23 ? potW(p) : potS(s, p)), c = Math.max(o[1], ov > 1 ? c0 - Math.round(ov * (a < 24 && c0 > 3 ? 0.3 : a < 23 ? 0.9 : 0.6)) : c0); /* выше своего потолка растут труднее */ if (c > 0 && (c > 1 || o[0] || o[1])) L.push([c, p, x, o, r0]); });
      L.sort((x, y) => y[0] - x[0] || y[2].v - x[2].v); const Q = { GK: 1, DF: 3, MF: 4, FW: 5 }; /* у каждой линии свои места: растут не только нападающие. Молодой, который тащил, растёт всегда */ L.filter((x) => Q[x[1].p]-- > 0 || (x[0] > 3 && ageOf(s, x[1]) < 24)).forEach(([c, p, x, o, r0]) => { if (c >= 4 && o[1] < 4) hot.push([c + (l === lgOf(s) ? 3 : 0) + r0 / 40, p, x]); B[p.k] = [o[0], c]; }); }));
    const K = Object.keys(B); if (K.length > 1000) K.sort((x, y) => B[x][0] + B[x][1] - B[y][0] - B[y][1]).slice(0, K.length - 1000).forEach((k) => { delete B[k]; });
    if (!end) hot.sort((x, y) => y[0] - x[0]).slice(0, 2).forEach(([, p, x]) => { const a = ageOf(s, p), y = a % 10 === 1 && a !== 11 ? 'год' : a % 10 > 1 && a % 10 < 5 && (a < 12 || a > 14) ? 'года' : 'лет'; say(s, 'news', `Открытие сезона: ${sn(p.t)} (${clubOf(s, p.k)}), ${a} ${y}. ${p.p === 'FW' || p.p === 'MF' ? `Голы: ${x.g}, пасы: ${x.a}, матчи: ${x.gm}` : `Средняя оценка ${String(x.v.toFixed(1)).replace('.', ',')}`}. Цена уже ${mon(valW(s, p))}.`); });
  }
  // потолок того, кто его уже пробил игрой: молодому есть куда расти дальше
  const rose = (s, p) => boo(s, p.k) > 1 || (p.k && nowR(s, p) > potW(p) + 1), late = (a) => (a < 24 ? 99 : [14, 11, 9, 7, 5, 4][a - 24] || 3), potS = (s, p) => { const a = ageOf(s, p), w = a < 24 || s.nat ? potW(p) : Math.max(nowR(s, p), Math.min(potW(p), nowR(s, p) + late(a))); /* в 26 с рейтингом 71 потолка 90 уже нет */ return a > 29 || !rose(s, p) ? w : Math.max(w, Math.min(95, nowR(s, p) + (a < 21 ? 5 : a < 23 ? 3 : a < 27 ? 2 : 1))); };
  // и у своих: к 25–29 годам нераскрытый потенциал понемногу тает
  const trimPt = (s) => s.sq.forEach((p) => { if (p.pt > p.r) p.pt = Math.min(p.pt, p.r + late(ageOf(s, p))); });
  // насколько игрок прибавил или сдал с начала сезона
  const trend = (s, p) => (p.k && !s.nat ? nowR(s, p) - cl(rat(s, p)[0] + ((s.rd || {})[p.k] || 0) + (((s.bo || {})[p.k] || [0])[0]), 45, 97) : 0);
  // кто сильнее всех вырос и упал: d — 1 рост, -1 падение
  // лучший рейтинг за карьеру
  function peak(s, p) { const a0 = 2026 - (p.y || 2001); let st = { r: p.r, up: 0 }, m = p.r; for (let n = p.sn || 1; n < s.season; n++) { st = year9(st, a0 + n, potN(s, p, n, st.r), SZ(s, p.k, n), n >= (s.d9 || 1), fast9(s, p, n)); m = Math.max(m, st.r); } return Math.max(m, nowR(s, p)); }
  function movers(s, d, n = 5) { const L = []; W.P.forEach((p) => { if (p.ln || clubOf(s, p.k) === s.club || !clubOf(s, p.k)) return; const t = trend(s, p) * d; if (t < 1) return; const v = nowR(s, p); if (v < 72) return; L.push([v + t * 6 + rnd(s.seed, s.season, 'mv', p.k) * 6, p, v - t * d, v]); }); return L.sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x.slice(1)); }
  // ушёл от нас другим, чем был: клуб получает игрока таким, каким мы его вырастили
  function keep9(s, p) { const w = p.k && W.P.get(p.k); if (!w) return; const rd = s.rd = s.rd || {}; delete rd[p.k]; const d = p.r - nowR(s, w); if (Math.abs(d) > 0) rd[p.k] = d; const K = Object.keys(rd); if (K.length > 60) delete rd[K[0]]; }
  // выше 100 млн цена растёт медленнее, иначе звёзды стоят миллиарды
  const soft = (m) => (m > 1e5 ? 1e5 * Math.pow(m / 1e5, 0.4) : m);
  // цена = сила и возраст; молодому доплачивают за потолок: чем он ближе, тем дороже
  function base(r, a, pt) { const m = Math.max(soft(model(r, a)), r >= 62 ? soft(fair(r, a) * 0.93 * cl((r - 61) / 3, 0, 1)) : 0); if (!pt || pt <= r || a > 25) return m; return Math.max(m, soft(model(pt, 23)) * 0.55 * Math.exp((r - pt) / 14) * (a > 23 ? 0.7 : 1)); }
  // цена Transfermarkt помнится, пока игрок похож на себя прежнего: вырос на 7 — стоит уже как все игроки его силы
  // самый дорогой переход в истории — 222 млн, поэтому выше 180 цена почти не растёт: иначе такого игрока никому не купить
  const rec9 = (v) => (v > 1.8e5 ? 1.8e5 * Math.pow(v / 1.8e5, 0.35) : v);
  function cost(s, r, k, a, pt, K = 1) { const p = k && W.P.get(k), b = base(r, a, pt); if (!p || !p.v) return Math.max(20, nice(rec9(b * K))); const w = cl(1 - Math.abs(r - p.r) / 7, 0, 1) * Math.pow(0.85, s.season - 1); return Math.max(20, nice(rec9(b * Math.pow(p.v / base(p.r, 2026 - (p.y || 2001), potW(p)), w) * Math.pow(K, 1 - w)))); }
  // сезон игрока двигает цену: голы, пасы и оценки поднимают её почти вдвое, слабая игра опускает
  const shine = (p) => (p.gm < 5 ? p.vf || 1 : cl(1 + (p.rs / p.gm - 6.7) * 0.45 + (p.p === 'GK' ? 0 : (p.g + p.a * 0.6) / p.gm * 0.6), 0.8, 1.5));
  // кто взлетел, стоит как все игроки его силы и возраста, а не как в день старта карьеры
  const keptV = (s, p, a) => { const x = !s.nat && a < 32 && was9(s, p.k), n = x ? s.season - x[1] : 9; return n > 2 || n < 0 ? 0 : nice(x[0] * [0.95, 0.8, 0.6][n]); };
  const valW = (s, p) => Math.max(valW0(s, p), keptV(s, p, ageOf(s, p))), valW0 = (s, p) => { const at = clubOf(s, p.k), K = posK(p) * clubK(at), r = nowR(s, p), a = ageOf(s, p), v = Math.max(cost(s, r, p.k, a, buzz(s, p, potS(s, p)), K), p.v && a < 24 && r > p.r && !s.nat ? nice(rec9(p.v * (1 + (r - p.r) * 0.05))) : 0); /* молодой прибавил — дешеветь ему не с чего */ return nice(capL(at, s.nat || a > 27 || !rose(s, p) ? v : Math.max(v, fair(r, a) * K), 7.8e4)); }, valM = (s, p) => { const a = ageOf(s, p), K = ownK(s, p), m = soft(model(p.r, a)) * K, c = cost(s, p.r, p.k, a, p.pt, K); return nice(rec9((p.k ? c : Math.min(c, m + (c - m) * 0.45)) * shine(p) * (p.ln || !p.c ? 1 : [0.85, 1, 1.06, 1.12][cl(p.c - s.season, 0, 3)]))); };
  const clubOf = (s, k) => (kids(s), s.mv[k] !== undefined ? s.mv[k] : (W.P.get(k) || {}).c);
  function keysOf(s, club) { if (s.nat) return natKeys(s, club); kids(s); const c = W.C.get(club); let a = c ? c.ks.filter((k) => s.mv[k] === undefined || s.mv[k] === club) : []; const hv = new Set(a); for (const k in s.mv) if (s.mv[k] === club && W.P.has(k) && !hv.has(k)) a.push(k); if (s.ar && s.season > 1) { /* кто закончил карьеру (js/careerhist.js), в составе больше не стоит */ const b = a.filter((k) => { const p = W.P.get(k); return ageOf(s, p) <= (p.p === 'GK' ? 40 : 37); }); if (b.length > 17) a = b; } return s.season < 2 || !c || a.length < 24 ? a : a.map((k) => { const p = W.P.get(k), g = ageOf(s, p); return [k, nowR(s, p) + (g < 22 ? 12 : g < 24 ? 4 : 0) - (p.p === 'GK' ? 0 : g > 36 ? 40 : 0) + (p.p === 'GK' ? 3 : 0)]; }).sort((x, y) => y[1] - x[1]).slice(0, 30).map((x) => x[0]); }
  const strCache = {}, topCache = {};
  // Сила клуба по нынешним игрокам: молодые выросли, старики сдали, кого-то купили и продали. Общий сдвиг мира вычитаем, чтобы сравнивались клубы, а не годы
  const now0 = (s, p) => cl(rat(s, p)[0] + ((s.rd || {})[p.k] || 0) + (((s.bo || {})[p.k] || [0])[0]), 45, 97), old0 = (s, p) => p.p !== 'GK' && ageOf(s, p) > 36, sum0 = (s, L) => best11(L.map((k) => W.P.get(k)).filter((p) => p && !old0(s, p)).map((p) => [now0(s, p), p.p]));
  let mnK = '', mnV = 0; function drift(s) { const k = s.seed + '|' + s.season; if (k !== mnK) { kids(s); mnV = avg(W.A.map((c) => sum0(s, W.C.get(c).ks) - W.C.get(c).s0)); mnK = k; } return mnV; }
  function devOf(s, c) { const mv = Object.keys(s.mv), id = ['dev', s.seed, s.season, c, mv.length, mv[mv.length - 1], s.mv[mv[mv.length - 1]] || ''].join('|'); return strCache[id] !== undefined ? strCache[id] : (strCache[id] = W.C.get(c).sx ? W.C.get(c).s0 : sum0(s, keysOf(s, c)) - drift(s)); }
  // клуб на подъёме сильнее, в упадке слабее; новый тренер встряхивает команду
  const bump = (s, c) => cl(((s.rp || {})[c] || 0) * 0.04, -2, 2) + ((s.sack || {})[c] !== undefined ? 1.2 : 0);
  function strength(s, club) {
    if (club === s.club) return power(s).all; if (s.nat) { const n = W.N.get(club); return Math.round((n ? n.s0 : 70) + (rnd(s.seed, club, s.season, 'nt') - 0.5) * 3); }
    const c = W.C.get(club); if (!c) return 65; let b = c.s0; const mv = Object.keys(s.mv);
    if (mv.some((k) => s.mv[k] === club || (W.P.get(k) || {}).c === club)) { const id = [club, s.seed, s.season, mv.length, mv[mv.length - 1], s.mv[mv[mv.length - 1]] || ''].join('|'); b = strCache[id] !== undefined ? strCache[id] : (strCache[id] = best11(keysOf(s, club).map((k) => { const p = W.P.get(k); return [p.r, p.p]; }))); }
    if (s.season > 1) b = cl(devOf(s, club), b - 8, b + 8);
    return Math.round(b + bump(s, club) + (rnd(s.seed, club, s.season) - 0.5) * (s.season > 1 ? 3 : 1.5) + (c.lg === lgOf(s) ? Math.min(2.5, (s.season - 1) * 0.6) : 0)); // соперники по лиге тоже покупают
  }

  // ---------- состав ----------
  const slots = (s) => SL9[s.fm];
  // ---------- точные позиции ----------
  // L9: позиция → линия; FM9: места схемы слева направо, от вратаря к атаке; NR — насколько позиции близки (сколько рейтинга теряется)
  const L9 = { ВРТ: 'GK', ЛЗ: 'DF', ЦЗ: 'DF', ПЗ: 'DF', ЛП: 'MF', ЦОП: 'MF', ЦП: 'MF', ЦАП: 'MF', ПП: 'MF', ЛФА: 'FW', ФРВ: 'FW', ПФА: 'FW' }, lineOf = (x) => L9[x] || x;
const BK = { 4: 'ЛЗ ЦЗ ЦЗ ПЗ', 3: 'ЦЗ ЦЗ ЦЗ', 5: 'ЛЗ ЦЗ ЦЗ ЦЗ ПЗ' }, FM9 = Object.fromEntries(Object.entries({
    '4-3-3': 'ЦП ЦОП ЦП ЛФА ФРВ ПФА', '4-2-3-1': 'ЦОП ЦП ЛФА ЦАП ПФА ФРВ', '4-4-2': 'ЛП ЦП ЦП ПП ФРВ ФРВ', '4-1-4-1': 'ЦОП ЛП ЦП ЦП ПП ФРВ', '4-3-1-2': 'ЦП ЦОП ЦП ЦАП ФРВ ФРВ', '4-2-2-2': 'ЦОП ЦОП ЦАП ЦАП ФРВ ФРВ', '4-2-4': 'ЦП ЦОП ЛФА ФРВ ФРВ ПФА',
    '3-5-2': 'ЛП ЦП ЦАП ЦП ПП ФРВ ФРВ', '3-4-3': 'ЛП ЦП ЦОП ПП ЛФА ФРВ ПФА', '3-4-2-1': 'ЛП ЦП ЦОП ПП ЦАП ЦАП ФРВ', '5-3-2': 'ЦП ЦОП ЦП ФРВ ФРВ', '5-4-1': 'ЛП ЦП ЦОП ПП ФРВ' }).map(([f, t]) => [f, `ВРТ ${BK[f[0]]} ${t}`]));
  const SL9 = {}; Object.keys(FM9).forEach((f) => { SL9[f] = FM9[f].split(' ').map((c) => L9[c]); FORMS[f] = ['DF', 'MF', 'FW'].map((l) => SL9[f].filter((x) => x === l).length); });
  // ряды схемы от вратаря к атаке: [с какого места, сколько]
  const rows9 = (f) => { let k = 1; return [[0, 1], ...f.split('-').map((n) => { const q = [k, +n]; k += +n; return q; })]; };
  // какие схемы любят команды каждого стиля; если на неё не хватает людей — следующая
  const FS9 = { p: ['4-3-3', '4-2-3-1', '3-4-3', '4-2-2-2', '4-2-4'], k: ['4-3-3', '4-2-3-1', '4-1-4-1', '3-4-2-1', '4-3-1-2'], c: ['4-4-2', '5-3-2', '3-5-2', '5-4-1', '4-2-3-1'] }, fmC = new Map();
  function fmOf(s, id) {
    if (id === s.club) return s.fm; if (s.nat || !W.C.has(id)) return '4-3-3'; const ck = `${s.seed}.${s.season}.${id}.${Object.keys(s.mv).length}.${(s.sack || {})[id]}`; if (fmC.has(ck)) return fmC.get(ck); if (fmC.size > 900) fmC.clear();
    // тренер берёт из любимых схем ту, где его лучшие игроки стоят на своих местах; при равных решает вкус клуба
    const L = keysOf(s, id).map((k) => W.P.get(k)).filter((p) => p && !p.ln).map((p) => [nowR(s, p), p]).sort((a, b) => b[0] - a[0]), five = W.L[W.C.get(id).lg] && rank(id, s) <= 6;
    const fit = (x) => { const u = new Set(); return FM9[x].split(' ').reduce((a, c) => { let m = null, v = 0; for (const q of L) { if (m && q[0] <= v) break; if (q[1].p === L9[c] && !u.has(q)) { const w = q[0] - off(q[1], c); if (!m || w > v) { m = q; v = w; } } } if (!m) return a - 60; u.add(m); return a + v; }, 0) + hash(`${id}:${x}:${(s.sack || {})[id] || ''}`) % 14; };
    const best = (A) => A.map((x) => [fit(x), x]).sort((a, b) => b[0] - a[0])[0], ok = (x) => FORMS[x].every((n, i) => L.filter((q) => q[1].p === ORDER[i + 1]).length > n), A = FS9[usual(id)].filter((x) => (x[0] !== '5' || !five) && ok(x)), B = A.length ? A : Object.keys(FM9).filter(ok), f = best(B.length ? B : Object.keys(FM9))[1]; fmC.set(ck, f); return f;
  }
  // какая схема сильнее всего подходит нашим игрокам
  function formFit(s) { return Object.keys(FM9).map((f) => { const c = { ...s, fm: f, xi: [] }; auto(c); const cd = codes(c); return [f, c.xi.reduce((a, id, i) => { const p = by(c, id); return a + (p ? p.r - off(p, cd[i]) : 40); }, 0) / 11]; }).sort((a, b) => b[1] - a[1]); }
  const NR = {}; [[1, 'ЛП ЛФА|ПП ПФА|ЦП ЦОП|ЦП ЦАП|ЛФА ПФА|ЛП ПП'], [2, 'ЛЗ ПЗ|ЛЗ ЛП|ПЗ ПП|ЦОП ЦАП|ФРВ ЛФА|ФРВ ПФА|ЦОП ЦЗ|ЦП ЛП|ЦП ПП|ЦАП ЛФА|ЦАП ПФА'], [3, 'ЦАП ФРВ']].forEach(([n, t]) => t.split('|').forEach((x) => { const [a, b] = x.split(' '); NR[a + b] = NR[b + a] = n; }));
  // у воспитанников и тех, кого нет в источниках, позиция постоянная, по имени и линии
  const GEN = { GK: ['ВРТ'], DF: ['ЦЗ', 'ЛЗ', 'ЦЗ', 'ПЗ'], MF: ['ЦП', 'ЦОП', 'ЦАП', 'ЦП', 'ЛП', 'ПП', 'ЦОП'], FW: ['ФРВ', 'ЛФА', 'ФРВ', 'ПФА'] };
  const det = (p) => { const w = p.d ? p : p.k && W.P.get(p.k), d = w && w.d; if (d && d.length && L9[d[0]] === p.p) return d; const g = GEN[p.p] || GEN.MF; return [g[hash('поз' + p.t) % g.length]]; };
  const codes = (s) => FM9[s.fm].split(' ');
  function off(p, c) { if (p.p === 'GK' || c === 'ВРТ') return p.p === 'GK' && c === 'ВРТ' ? 0 : 6; let m = p.p2 === c ? 0 : p.p2 && p.p2 === L9[c] ? 1 : 6; det(p).forEach((d) => { m = Math.min(m, d === c ? 0 : NR[d + c] || (L9[d] === L9[c] ? 3 : 6)); }); return m; }
  const by = (s, id) => s.sq.find((p) => p.i === id), eff0 = (p) => eff(p), eff = (p) => p.r + (p.gb || 0) - (p.f < 80 ? (80 - p.f) * 0.12 : 0) + moodK(p), moodK = (p) => (p.h >= 84 ? 2 : p.h >= 71 ? 1 : p.h >= 42 ? 0 : p.h >= 28 ? -1 : -2), /* настроение видно в рейтинге: плюс не реже минуса */ out = (p) => p.inj > 0 || p.ban > 0 || !!p.lo, fits = (p, l) => p.p === l || (!!p.p2 && lineOf(p.p2) === l);
  const freeNum = (s, p) => { const pref = { GK: [1, 12, 13], DF: [2, 3, 4, 5, 6, 15], MF: [8, 10, 14, 16, 18, 20], FW: [9, 7, 11, 17, 19, 21] }[p]; for (const n of pref) if (!s.sq.some((q) => q.n === n)) return n; for (let n = 22; n < 100; n++) if (!s.sq.some((q) => q.n === n)) return n; return 99; };
  const add = (s, o) => { const p = { i: s.nid++, n: o.n && !s.sq.some((q) => q.n === o.n) ? o.n : freeNum(s, o.p), t: o.t, p: o.p, r: o.r, pt: o.pt, y: o.y, f: 100, x: 0, g: 0, a: 0, gm: 0, rs: 0, h: 70, c: o.c || s.season + hash(o.t + s.seed) % 4 }; if (o.k) p.k = o.k; if (o.ln) p.ln = 1; if (o.from) p.from = o.from; if (!p.ln && !s.nat) p.pt = Math.min(97, Math.max(p.pt, p.r + potX(p.k, ageOf(s, p)))); if (!s.nat) p.p0 = p.pt; s.sq.push(p); return p; };
  const need = { GK: 2, DF: 7, MF: 6, FW: 4 };
  function squadFrom(s, club) {
    s.sq = []; const L = keysOf(s, club).map((k) => W.P.get(k)).filter((p) => ageOf(s, p) < 38).map((p) => ({ k: p.k, t: p.t, p: p.p, r: nowR(s, p), y: p.y || 2001, n: p.n, ln: p.ln && s.season === 1, w: p.w, pp: potW(p) })).sort((a, b) => b.r - a.r);
    // мало нападающих — вперёд идут вингеры из полузащиты
    let fw = L.filter((p) => p.p === 'FW').length; L.forEach((p) => { if (fw < need.FW && p.p === 'MF' && p.w) { p.p = 'FW'; fw++; } });
    const used = new Set(); ORDER.forEach((l) => L.filter((p) => p.p === l).slice(0, need[l]).forEach((p) => used.add(p))); L.forEach((p) => { if (used.size < 26 && !(p.p === 'GK' && [...used].filter((q) => q.p === 'GK').length > 2)) used.add(p); });
    L.filter((p) => used.has(p)).forEach((p) => add(s, { ...p, pt: p.pp }));
    s.sq.forEach((p) => { p.pt = Math.max(p.pt, p.r); }); s.cap = (s.sq.slice().sort((a, b) => b.r + (a.y - b.y) * -0.3 - a.r)[0] || {}).i || 0;
    ORDER.forEach((l) => { while (s.sq.filter((p) => p.p === l).length < need[l]) youth(s, l); }); auto(s);
  }
  const kid0 = (s) => 58 + (W.C.get(s.club).s0 - 58) * 0.6; // академия большого клуба лучше, но звёзды и там редкость
  // даже в академии топ-клуба семнадцатилетний — ещё не игрок основы, а потолок выше 80 — редкость
  const softR = (v) => Math.round(v > 61 ? 61 + (v - 61) * 0.4 : v), softP = (v, q) => Math.round((v > 76 ? 76 + (v - 76) * 0.5 : v) + (q < 0.05 ? 5 : 0));
  function youth(s, l, r = R) { const lg9 = lgOf(s), [a, b] = D.NAMES[lg9] || D.YOUTH; /* имена по стране клуба */ let t, n = 0; do { t = `${a[Math.floor(r() * a.length)]} ${b[Math.floor(r() * b.length)]}`; } while (s.sq.concat(s.yt || [], s.ak || []).some((q) => q.t.split(' ').pop() === t.split(' ').pop()) && ++n < 60); const z9 = mine9(s, l, r); if (z9) t = z9.t; const S0 = kid0(s), r0 = Math.round(S0 - 11 + bLv(s, 'ac') * 1.2 + r() * 4); return add(s, { t, p: l, r: Math.max(48, softR(r0)), pt: Math.min(93, softP(S0 + bLv(s, 'ac') * 1.2 + Math.pow(r(), 1.6) * 6, r()) + (lg9 === 'ukr' && !s.nat ? 4 : 0)), y: z9 ? z9.y : year(s) - 17 }); }
  // «Свежие»: сначала те, у кого больше сил и кто реже играл. Совсем слабых (на 12 ниже команды) не берём, пока есть кому выйти
  function autoFresh(s) { const N = Math.max(1, (s.cal || []).length), P = power(s).all, was = s.xi.join(); auto(s, (p) => p.r * 0.55 + p.f * 0.4 + (1 - Math.min(1, p.gm / N)) * 14 - (p.r < P - 12 ? 25 : 0)); return s.xi.join() !== was; }
  // Помощник даёт играть молодым: против тех, кто слабее нас, и в кубках с ними же выпускает до трёх талантов. В решающих матчах и против сильных играют лучшие
  const kidOk = (s, p, P) => ageOf(s, p) <= 21 && !p.ln && !p.lo && !out(p) && p.f >= 72 && p.p !== 'GK' && p.r >= P - 15 && p.r < P && p.pt >= P - 7 && p.pt > p.r;
  function kids9(s) {
    s.ky = []; if (!s.au || s.nk || s.nat) return 0; const m = next(s); if (!m || (m.k === 'eu' && m.gr === undefined) || m.k === 'sc') return 0;
    const P = power(s).all, d = P - strength(s, m.id) - (s.hd ? 2 : 0), n = d >= 11 ? 3 : d >= 7 ? 2 : d >= 3 ? 1 : 0; if (!n || (m.k === 'lg' && derby(s.club, m.id))) return 0;
    const N = Math.max(1, (s.cal || []).length), sl = slots(s), need = (p) => (p.gm || 0) / N, L = s.sq.filter((p) => !s.xi.includes(p.i) && kidOk(s, p, P) && need(p) < 0.55).sort((a, b) => b.pt - need(b) * 45 - (a.pt - need(a) * 45)); let k = 0;
    for (const p of L) { if (k >= n) break; let at = -1; s.xi.forEach((id, i) => { const q = by(s, id); if (!i || !q || !fits(p, sl[i]) || q.p !== p.p || s.ky.includes(id) || (ageOf(s, q) <= 21 && q.pt > p.pt)) return; const o = at < 0 ? null : by(s, s.xi[at]); if (!o || q.f + (q.r > P + 2 ? 12 : 0) < o.f + (o.r > P + 2 ? 12 : 0)) at = i; }); if (at < 0) continue; s.xi[at] = p.i; s.ky.push(p.i); k++; }
    if (k) { s.bk = null; settle(s, (p) => eff0(p) + (s.ky.includes(p.i) ? 40 : 0)); /* иначе расстановка снова поставит вместо молодого сильного */ } return k;
  }
  // кому нужна практика: талант сильно слабее основы и почти не играет. Таких лучше отдать туда, где они выйдут на поле
  const loanTip = (s) => { if (s.nat || !open(s)) return []; const P = power(s).all, N = Math.max(1, (s.cal || []).length); return s.sq.filter((p) => !p.ol && canLend(s, p) && ageOf(s, p) <= 21 && p.pt > p.r && p.r < P - 5 && p.pt >= P - 12 && !s.xi.includes(p.i) && ((p.gm || 0) / N < 0.35 || N < 6)).sort((a, b) => b.pt - a.pt || a.r - b.r).slice(0, 3); };
  // ---------- роли ----------
  // s.ro: схема → место → роль, которую выбрал тренер. Где не выбрал, игрок сам играет в той, что ему ближе
  const MR = () => (typeof CareerMoments !== 'undefined' && CareerMoments.RO ? CareerMoments : null), roSet = (s, i) => { const M = MR(), k = ((s.ro || {})[s.fm] || {})[i]; return M && k && M.RO[codes(s)[i]].includes(k) ? k : ''; };
  const roFor = (s, p, i) => { const M = MR(); if (!M || !p) return ['', 0]; const c = codes(s)[i], k = roSet(s, i); if ((p.p === 'GK') !== (c === 'ВРТ')) return ['', 0]; return k ? [k, M.roZ(p, k)] : M.roAll(p, c)[0] || ['', 0]; }, roAdd = (s, p, i) => { const q = roFor(s, p, i); return q[0] ? MR().roB(q[1]) : 0; };
  function setRole(s, i, k) { const M = MR(); if (!M || (k && !(M.RO[codes(s)[i]] || []).includes(k))) return false; s.ro = s.ro || {}; const q = (s.ro[s.fm] = s.ro[s.fm] || {}); if (k) q[i] = k; else delete q[i]; return true; }
  // роли соперника: каждый играет в лучшей для себя
  const foR = new Map(), foeRo = (s, o) => { const M = MR(); if (!M) return []; const id = o.t || o.id, q = [id, s.seed, s.season, s.step, !!s.nat].join('|'); if (!foR.has(q)) { if (foR.size > 200) foR.clear(); const cd = FM9[fmOf(s, id)].split(' '); foR.set(q, foeXI(s, id, o.r).map((x, i) => (x[0] && M.roAll(W.P.get(x[0]), cd[i])[0]) || ['', 0])); } return foR.get(q); };
  const foeAdd = (s, o) => { const M = MR(), R9 = foeRo(s, o), sl = SL9[fmOf(s, o.t || o.id)], a = (l) => { const A = R9.filter((x, i) => sl[i] === l && x[0]); return A.length ? avg(A.map((x) => M.roB(x[1]))) : 0; }; return R9.length ? [a('FW') * 0.5 + a('MF') * 0.5, a('DF') * 0.5 + a('GK') * 0.25 + a('MF') * 0.25] : [0, 0]; };
  function auto(s, eff = eff0) { s.ky = []; s.bk = null; const used = new Set(); s.xi = slots(s).map((l) => { const p = s.sq.filter((q) => fits(q, l) && !used.has(q.i) && !out(q)).sort((a, b) => eff(b) - eff(a))[0] || s.sq.filter((q) => !used.has(q.i) && q.p !== 'GK' && !out(q)).sort((a, b) => eff(b) - eff(a))[0] || s.sq.find((q) => !used.has(q.i) && !out(q)) || s.sq.find((q) => !used.has(q.i)); if (p) used.add(p.i); return p ? p.i : 0; }); return settle(s, eff); }
  // расставляем по родным местам: меняем местами и берём со скамейки, пока состав становится сильнее
  function settle(s, eff = eff0) {
    const cd = codes(s), A = s.xi.map((id) => by(s, id)), all = [...A, ...s.sq.filter((p) => !out(p) && !s.xi.includes(p.i))], V = all.map((p) => cd.map((c, n9) => { if (!p) return -99; const o = off(p, c); return eff(p) + (o < 2 ? roAdd(s, p, n9) * 0.9 : 0) - ([0, 3, 7, 11][o] ?? 18) - (o && L9[c] !== p.p && p.p2 !== c ? 3 : 0) /* в чужую линию ставим только от безысходности */ - (det(p)[0] === c ? 0 : 0.6) - (out(p) ? 99 : 0); /* не на своём месте играют, только если замены и правда слабее */ })), X = A.map((_, i) => i), P = A;
    const free_ = () => all.map((_, n) => n).filter((n) => !X.includes(n) && all[n] && !out(all[n]));
    for (let n = 0, ok = true; ok && n < 14; n++) {
      ok = false; for (let i = 0; i < 11; i++) {
        for (let j = i + 1; j < 11; j++) if (V[X[i]][j] + V[X[j]][i] > V[X[i]][i] + V[X[j]][j] + 0.01) { [X[i], X[j]] = [X[j], X[i]]; ok = true; }
        // запасной на место i, а тот, кто там стоял, садится или сдвигается на место j вместо другого
        for (const b of free_()) { const now_ = V[X[i]][i]; let g = V[b][i] - now_, to = i; for (let j = 0; j < 11; j++) if (j !== i) { const d = V[b][i] + V[X[i]][j] - now_ - V[X[j]][j]; if (d > g) { g = d; to = j; } } if (g > 0.01) { if (to !== i) X[to] = X[i]; X[i] = b; ok = true; } }
      }
    }
    X.forEach((n, i) => { P[i] = all[n]; });
    s.xi = P.map((p) => (p ? p.i : 0)); return s.xi;
  }
  // продали, травма, удаление: меняем только выбывших, остальную расстановку тренера не трогаем
  // восстановление: сколько сил вернётся за матч без игры, когда игрок снова свежий и кто его подменит
  // чем сильнее устал, тем быстрее возвращаются силы: основа держится около 75–80% и без замен, база и физрук поднимают до 85–90
  const morK = (m) => (m - 60) * 0.045; // настрой: от −2,3 до +1,8 к силе команды
  let CH = null; const chats = (f) => { CH = f({ sn, grow, wid }); }; // чат с игроками и пресса (js/careerchat.js)
  let LH = null; // жизнь клуба (js/careerlife.js): штаб, план, сборы, наставники, соперник. Нет файла — всё работает как раньше
  const heal1 = (s) => 0.44 + (LH ? LH.heal(s) : 0) + (s.spo && perk(s, 'rest') ? 0.04 : 0) + gLv(s, 'rec') * 0.012 + bLv(s, 'ba') * 0.03 + sk(s, 'fi') * 0.03 + (s.tr === 'fit' ? 0.14 : 0), tire = (s, f, age, u) => f - 8.5 - u * 3 - (age > 31 ? 2 : 0) + (100 - f) * Math.min(0.85, heal1(s)), relax = (s, f) => 14 + (100 - f) * Math.min(0.85, heal1(s));
  const FRESH = 85, TIRED = 68, restIn = (s, p) => { let f = p.f, n = 0; while (f < FRESH && n < 9) { f += relax(s, f); n++; } return n; };
  function sub1(s, p, no = []) { const at = s.xi.indexOf(p.i), l = slots(s)[at], c = codes(s)[at]; if (!l) return null; const L = s.sq.filter((q) => !s.xi.includes(q.i) && !no.includes(q.i) && !out(q) && !q.lo && fits(q, l) && q.f > p.f + 8).sort((a, b) => eff(b) - off(b, c) - eff(a) + off(a, c)); return L[0] || null; }
  const tired = (s) => s.xi.map((i) => by(s, i)).filter((p) => p && p.f < TIRED).sort((a, b) => a.f - b.f);
  function rest(s, id, to = 0) { const p = by(s, id), q = p && ((to && !s.xi.includes(to) && by(s, to)) || sub1(s, p)); if (!q) return null; s.xi[s.xi.indexOf(id)] = q.i; s.au = 0; return q; }
  function heal(s) {
    if (s.xi.length !== 11) return auto(s); const sl = slots(s), cd = codes(s), ch = []; s.xi = s.xi.map((id) => { const p = by(s, id); return p && !out(p) ? id : 0; });
    s.xi.forEach((id, i) => { if (id) return; const free_ = s.sq.filter((q) => !s.xi.includes(q.i)).sort((a, b) => (out(a) - out(b)) || (fits(a, sl[i]) ? 0 : 1) - (fits(b, sl[i]) ? 0 : 1) || eff(b) - off(b, cd[i]) - eff(a) + off(a, cd[i])).filter((q) => sl[i] === 'GK' || q.p !== 'GK'), p = free_[0]; if (p) { s.xi[i] = p.i; ch.push(p.i); } }); if (s.xi.includes(0)) auto(s); return ch;
  }
  // ---------- заявка на матч: одиннадцать, двенадцать запасных, остальные в резерве ----------
  // s.bk — кого посадил сам тренер; пустые места помощник занимает так, чтобы прикрыть каждую линию
  const BN = 12;
  function bench(s) {
    const F = s.sq.filter((p) => !s.xi.includes(p.i) && !out(p) && !p.lo).sort((a, b) => eff(b) - eff(a)), id = (p) => p.i, B = (s.bk || []).filter((i) => F.some((p) => p.i === i)).slice(0, BN), GK = F.filter((p) => p.p === 'GK').map(id), put = (i) => { if (i && B.length < BN && !B.includes(i)) B.push(i); };
    if (GK.length && !B.some((i) => GK.includes(i))) { if (B.length === BN) B.pop(); put(GK[0]); }
    [['DF', 3], ['MF', 3], ['FW', 2]].forEach(([l, n]) => { const L = F.filter((p) => p.p === l && !B.includes(p.i)), has = B.filter((i) => by(s, i).p === l).length; L.slice(0, Math.max(0, n - has)).forEach((p) => put(p.i)); });
    F.filter((p) => p.p !== 'GK').forEach((p) => put(p.i)); GK.forEach(put); return B;
  }
  const reserve = (s) => { const B = bench(s); return s.sq.filter((p) => !s.xi.includes(p.i) && !B.includes(p.i) && !p.lo).map((p) => p.i); };
  // во время матча скамейка та, с которой вышли: из резерва никого не позвать
  const bnL = (s, L) => L.bs || (L.bs = bench(L.xi0 ? { ...s, xi: L.xi0 } : s));
  // запасного в резерв, а на его место другого; без вратаря на скамейке нельзя
  function bSwap(s, a, b) { const B = bench(s), at = B.indexOf(a), q = by(s, b); if (at < 0 || !q || out(q) || q.lo || s.xi.includes(b) || B.includes(b)) return false; if (by(s, a).p === 'GK' && q.p !== 'GK' && B.filter((i) => by(s, i).p === 'GK').length < 2) return null; B[at] = b; s.bk = B; s.au = 0; return true; }
  // кем поменяться одним касанием: самый слабый (или сильный) той же линии, иначе любой полевой
  function bMate(s, id) { const p = by(s, id), on = bench(s).includes(id), L = (on ? reserve(s) : bench(s)).map((i) => by(s, i)).filter((q) => !out(q) && (q.p === 'GK') === (p.p === 'GK')).sort((a, b) => (on ? eff(b) - eff(a) : eff(a) - eff(b))), n = (l) => bench(s).filter((i) => by(s, i).p === l).length; return (n(p.p) > (on ? 0 : 1) && L.find((q) => q.p === p.p)) || L.find((q) => on || q.p === p.p || n(q.p) > 2) || L[0] || null; }
  function swap(s, i, id) { const j = s.xi.indexOf(id), was = s.xi[i], B = bench(s), k = B.indexOf(id); if (j >= 0) s.xi[j] = was; else if (k >= 0) B[k] = was; s.xi[i] = id; s.bk = B; }
  function setForm(s, f) { if (FORMS[f]) { s.fm = f; auto(s); } }
  function power(s) {
    const g = { GK: [], DF: [], MF: [], FW: [] }, sl = slots(s), cd = codes(s), F = FORMS[s.fm]; s.xi.forEach((id, i) => { const p = by(s, id); if (p) g[sl[i]].push(eff(p) - off(p, cd[i]) + roAdd(s, p, i)); });
    const a = (l) => (g[l].length ? avg(g[l]) : 45), k = morK(s.mor) + (s.cap && s.xi.includes(s.cap) ? 0.4 : 0);
    return { att: a('FW') * 0.5 + a('MF') * 0.5 + k + (F[2] - 3) * 0.9 + (F[1] - 3) * 0.6, def: a('DF') * 0.5 + a('GK') * 0.25 + a('MF') * 0.25 + k + (F[0] - 4) * 1 + (F[1] - 3) * 0.4,
      all: Math.round(avg(s.xi.map((id) => (by(s, id) || { r: 45 }).r))), fit: Math.round(avg(s.xi.map((id) => (by(s, id) || { f: 0 }).f))) };
  }

  // ---------- начало ----------
  const up0 = () => ({ st: 0, ba: 0, ac: 0, me: 0, sc: 0, fa: 0 });
  const one9 = (l) => !!(D.LEAGUES[l] || {}).one; // чемпионат в один круг
  const lgOf = (s) => W.C.get(s.club).lg, clubs = (s) => tier(s, lgOf(s), dvOf(s, s.club)), tours = (s) => (clubs(s).length - 1) * (s.dr && !one9(lgOf(s)) ? 2 : 1), mid = (s) => Math.floor(tours(s) / 2);
  const own = (club, s) => tier(s, W.C.get(club).lg, dvOf(s, club)), rank = (club, s) => own(club, s).indexOf(club) + 1, league = (s) => D.LEAGUES[lgOf(s)], dv = (s) => dvOf(s, s.club);
  // здания: до пятого уровня полная прибавка, дальше половинная
  const pw = (n) => (n > 5 ? 5 + (n - 5) / 2 : n), bLv = (s, k) => pw(s.up[k]);
  function income(club, st = 0, s = null) { const c = W.C.get(club), top = Math.max(...own(club, s).map((x) => W.C.get(x).w)), L = D.LEAGUES[c.lg]; return Math.round(((dvOf(s, club) === 2 ? L.tv2 : L.tv) * (0.6 + 0.8 * c.w / top) + 0.06 * c.w) * (1 + 0.15 * st)); } // за сезон, тыс. €
  const inc = (s) => income(s.club, bLv(s, 'st'), s), startBud = (club, s) => nice(W.C.get(club).w * 0.06 + income(club, 0, s) * 0.25);
  function goalOf(club, s) { const r = rank(club, s), n = own(club, s).length, m = D.LEAGUES[W.C.get(club).lg].mv; if (dvOf(s, club) === 2) return r <= m + 2 ? m : Math.min(n - 3, r); return r === 1 ? 1 : r === 2 ? 2 : r <= 4 ? 4 : Math.min(n - (m || 2), r + 1); }
  const euroFor = (lg, place, d = 1) => { if (d !== 1) return null; const [a, b, c] = D.LEAGUES[lg].euro; return place <= a ? 'lch' : place <= a + b ? 'le' : place <= a + b + c ? 'lk' : null; };
  // богатый владелец сразу кладёт в казну долю телевизионных денег высшей лиги
  function create(club, my) {
    own9(my || null);
    const s = { v: 2, x: 4, w5: 1, dr: 1, co: { x: 0, l: 1, p: 0, k: {} }, tf: [], club, b9: 1, u9: 1, d9: 1, a9: 1, l9: 1, gm9: 1, g10: 1, sc5: 1, season: 1, step: 0, seed: Math.floor(R() * 1e9), bud: 0, mor: 60, tru: 60, rep: Math.round(W.C.get(club).s0), tr: 'fit', tac: 'c', fm: '4-3-3', au: 1, up: up0(), nid: 1, sq: [], xi: [], mv: {}, tbl: {}, form: [], euro: null, ev: null, evs: [], bid: null, no: {}, last: null, live: 0, hist: [], cups: [], ach: {}, cnt: {} };
    if (my) { s.my = { ...my, o: myOut2() }; s.nf = 1; myK = myKey(s.my); } enter(s, club); if (my && my.l === 2) s.bud = nice(s.bud + D.LEAGUES[my.lg].tv * 0.5); draw(s); aims(s); { const k = MM() && Object.keys(TKS).filter((x) => !['wall', 'storm'].includes(x)).map((x) => [fitOf(s, x), x]).sort((a, b) => b[0] - a[0])[0]; if (k) setTk(s, k[1]); } /* начинаем с тактики, которая лучше всего подходит составу */ say(s, 'board', my ? `${club} выходит во вторую лигу! Клуб твой: уволить тебя никто не может. Цель на сезон: ${s.goal}-е место или выше.` : `Добро пожаловать в ${club}! Цель на сезон: ${s.goal}-е место или выше.`); return s;
  }
  // сохранение второй версии → третья: недостающее дописываем, ничего не теряем
  function fix(s) {
    if (!s) return s; if (!s.l01 && !s.nat && s.sq) { s.l01 = 1; trimPt(s); } if (s.wt && !s.nat) wtPack(s); if (s.x === 4) return mig5(s); if (s.x === 3) return mig5(fix4(s)); s.x = 3; s.sq.forEach((p) => { if (p.h === undefined) Object.assign(p, { a: 0, gm: 0, rs: 0, h: 70, c: s.season + 1 + hash(p.t + s.seed) % 3 }); }); s.cal = []; s.msg = []; s.ls = {}; s.obj = []; s.fav = s.fav || []; s.yt = []; s.cup = s.step ? null : s.cup || null; if (!s.step) cupDraw(s); s.nm = 1; scoutYouth(s); aims(s); heal(s); say(s, 'board', 'Карьера обновилась: теперь здесь травмы, контракты, кубок страны и новости.'); return mig5(fix4(s));
  }
  // третья → четвёртая: идущий сезон продлевается вторым кругом, сыгранное остаётся
  function fix4(s) {
    s.x = 4; s.co = s.co || { x: 0, l: 1, p: 0, k: {} }; s.up = { ...up0(), ...s.up }; s.tf = s.tf || []; s.fa = s.fa || []; if (s.step < clubs(s).length - 1) { s.dr = 1; if (s.step <= 3) { lcDraw(s); if (s.euro && !s.euro.stage && !s.euro.out) { const b = s.bud; draw(s); s.bud = b; } } agents(s); }
    s.no = {}; say(s, 'board', 'Большое обновление карьеры: второй круг, группы в кубках, молодёжь у всех клубов, аренда, торг и навыки тренера.'); return s;
  }
  // ---------- новости: { t вид, s сезон, n тур, x текст, i игрок } ----------
  function say(s, t, x, i, d) { put9(s, Object.assign({ t, s: s.season, n: s.step, x, u: 1 }, i ? { i } : {}, d ? { d } : {})); }
  function put9(s, m) { s.msg = s.msg || []; s.msg.unshift(m); if (s.msg.length > 25) { const w = isW(s.msg[0]), n = s.msg.filter((m) => isW(m) === w).length, cut = n > 14 ? w : !w; for (let i = s.msg.length - 1; i >= 0; i--) if (isW(s.msg[i]) === cut) { s.msg.splice(i, 1); break; } } }
  // новость о других клубах, а не о нас; место в ленте у своих и чужих раздельное
  const isW = (m) => m.t === 'news' || (m.t === 'market' && !!m.d && m.d.length > 3 && / перешёл из /.test(m.x)) || (m.t === 'cup' && / выиграл Лигу /.test(m.x));
  function enter(s, club) { s.spo = {}; delete s.ak; delete s.ay; s.af = []; s.ct = []; s.club = club; s.up = up0(); ['wb', 'wy', 'wx', 'wq', 'wa', 'wfl'].forEach((k) => { delete s[k]; }); s.bud = startBud(club, s); s.tru = 60; s.mor = 62; squadFrom(s, club); fresh(s); s.goal = goalOf(club, s); delete s.iq; delete s.cash; delete s.fP; delete s.mo; delete s.mp; delete s.cQ; kassa(s); }
  function fresh(s) { s.step = 0; s.ph = []; s.cs = 0; s.dr = 1; s.pv = null; s.lc = null; s.form = []; s.ev = null; s.bid = null; s.bq = []; s.no = {}; s.last = null; s.bt = null; s.mt = null; s.res = null; s.rr = []; s.euro = null; s.cup = null; s.lv = null; s.cal = []; s.ls = {}; s.vg = {}; s.su = null; s.obj = []; s.fav = s.fav || []; s.msg = s.msg || []; s.nm = 0; s.sq.forEach((p) => { p.inj = 0; p.ban = 0; p.yc = 0; p.r0 = p.r; }); scoutYouth(s); cupDraw(s); lcDraw(s); agents(s); yrEnd9(s); s.mm = ''; Object.keys(s.mv).forEach((k) => { const p = W.P.get(k); if (p && p.y && ageOf(s, p) > 37 && s.mv[k] !== s.club && s.mv[k] !== '' && p.c !== s.club) delete s.mv[k]; }); /* закончивших не помним */ slim9(s); delete s.qm; plan9(s); s.tbl = {}; clubs(s).forEach((id) => { s.tbl[id] = [0, 0, 0, 0, 0, 0]; }); } // игры, В, Н, П, забито, пропущено

  // ---------- календарь ----------
  // кубок страны: четыре матча на вылет, соперники по нарастающей
  const CUP_F = [0.13, 0.32, 0.62, 0.86], CUPST = ['1/8 финала', 'Четвертьфинал', 'Полуфинал', 'Финал'];
  // в кубке встречаются обе лиги: клубам высшей на старте попадаются шесть сильнейших из второй
  function cupDraw(s) { const T2 = tier(s, lgOf(s), 2), L = tier(s, lgOf(s), 1).concat(dv(s) === 1 ? T2.slice(0, 6) : T2).filter((c) => c !== s.club).sort((a, b) => W.C.get(a).s0 - W.C.get(b).s0), n = L.length, used = new Set(), ids = [[0, 0.6], [0.2, 0.75], [0.45, 0.95], [0.72, 1]].map(([a, b], k) => { let i = Math.floor((a + (b - a) * rnd(s.seed, s.season, 'cup', k)) * n); i = Math.min(n - 1, i); while (used.has(i)) i = (i + 1) % n; used.add(i); return L[i]; }); s.cup = { stage: 0, out: 0, won: 0, ids }; }
  // Кубок лиги: группа из четырёх (три матча), двое лучших — в полуфинал
  const LC_F = [0.05, 0.1, 0.17], LC_K = [0, 0.45, 0.54], LCST = ['Группа', 'Полуфинал', 'Финал'], G0 = () => [0, 0, 0, 0, 0, 0];
  function lcDraw(s) { const L = clubs(s).filter((c) => c !== s.club), n = L.length, used = new Set(), pick = (a, b, k) => { let i = Math.min(n - 1, Math.floor((a + (b - a) * rnd(s.seed, s.season, 'lc', k)) * n)); while (used.has(i)) i = (i + 1) % n; used.add(i); return L[i]; }; const g = [pick(0, 0.34, 0), pick(0.34, 0.67, 1), pick(0.67, 1, 2)]; s.lc = { g, gt: Object.fromEntries([s.club, ...g].map((c) => [c, G0()])), n: 0, stage: 0, out: 0, won: 0, ids: [0, pick(0, 0.5, 3), pick(0, 0.3, 4)] }; }
  const gTable = (c) => Object.entries(c.gt).sort(([, x], [, y]) => pts(y) - pts(x) || (y[4] - y[5]) - (x[4] - x[5]) || y[4] - x[4]), gPlace = (s, c) => gTable(c).findIndex(([id]) => id === s.club) + 1;
  // тур группы: с кем мы и кто играет в другой паре; в еврокубках два круга
  const gPair = (c, n) => { const i = n % 3, [a, b] = c.g.filter((_, k) => k !== i); return { id: c.g[i], home: n % 2 === 0, o: n > 2 ? [b, a] : [a, b] }; };
  const EURO_F = [0.1, 0.28, 0.47, 0.67, 0.88], EG_F = [0.07, 0.14, 0.21, 0.28, 0.35, 0.42], EK_F = [0, 0.58, 0.7, 0.81, 0.93], due = (s, f) => s.step >= Math.ceil(f * tours(s)), STAGES = ['Стыковые матчи', '1/8 финала', 'Четвертьфинал', 'Полуфинал', 'Финал'];
  const EURO = { lch: { t: 'Лига чемпионов', s: 'ЛЧ', from: 74, to: 87, win: 3000, cup: 20000, in: 6000 }, le: { t: 'Лига Европы', s: 'ЛЕ', from: 70, to: 81, win: 1000, cup: 8000, in: 1500 }, lk: { t: 'Лига конференций', s: 'ЛК', from: 66, to: 77, win: 500, cup: 4000, in: 600 } };
  // ---------- мир: чужие лиги и еврокубки играют свой сезон. В сохранении только силы клубов на старте и зимой — счета считаются заново и всегда одни и те же ----------
  const sim = (...a) => { let z = hash(a.join('|')); return () => { z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const freeze = (s) => W.O.map((c) => { const x = W.C.get(c), v = c === s.club ? power(s).all : strength(s, c) - ((s.sack || {})[c] !== undefined ? 1.2 : 0) + (x.s0 - Math.round(x.s0)) * 0.5; return cl(Math.round((v - 40) * 10), 0, 1295).toString(36).padStart(2, '0'); }).join('');
  function wput(s, h) { if (!s.wp || s.wn !== W.OH || s.ws !== s.season) { s.wn = W.OH; s.ws = s.season; s.wp = [freeze(s)]; } if (h && !s.wp[1]) s.wp[1] = freeze(s); }
  const wval = (s, c, h) => { wput(s, 0); const i = W.OI.get(c), w = (h && s.wp[1]) || s.wp[0]; return i === undefined ? 65 : 40 + parseInt(w.substr(i * 2, 2), 36) / 10; };
  const cacheW = new Map(), memo = (k, f) => { if (cacheW.has(k)) return cacheW.get(k); if (cacheW.size > 60) cacheW.clear(); const v = f(); cacheW.set(k, v); return v; };
  const wkey = (s) => { wput(s, 0); return [s.seed, s.season, hash(s.wp.join('.')), hash(JSON.stringify(s.sack || 0)), Object.keys(s.sw || {}).length]; };
  const prog = (s) => cl(s.step / tours(s), 0, 1), rr = (ids, k) => { const n = ids.length, rot = ids.slice(1), q = k % (n - 1), b = k >= n - 1 ? 1 : 0, a = [ids[0], ...rot.slice(q), ...rot.slice(0, q)], o = []; for (let i = 0; i < n / 2; i++) o.push((q + i + b) % 2 ? [a[i], a[n - 1 - i]] : [a[n - 1 - i], a[i]]); return o; };
  // все туры чужой лиги до сегодняшнего дня: [хозяева, гости, голы, голы]
  function wleague(s, l, d = 1) {
    const T0 = tier(s, l, d), n = T0.length - T0.length % 2, T = (one9(l) ? 1 : 2) * (n - 1), k = Math.floor(T * prog(s) + 1e-6); if (n < 4) return { r: [], t: [], n: 0, T: 0 };
    return memo([...wkey(s), l, d, k].join('|'), () => { const ids = T0.slice(0, n).sort((a, b) => rnd(s.seed, s.season, l, a) - rnd(s.seed, s.season, l, b)), t = Object.fromEntries(ids.map((c) => [c, G0()])), r = []; for (let q = 0; q < k; q++) { const h = q * 2 >= T ? 1 : 0, g = sim(s.seed, s.season, l, d, q), v = (c) => wval(s, c, h) + ((s.sack || {})[c] !== undefined && q / T >= s.sack[c] / 100 ? 1.2 : 0); r.push(rr(ids, q).map(([a, b]) => { const [x, y] = duel(v(a) - v(b), g); add2(t, a, b, x, y); return [a, b, x, y]; })); } return { r, t: sortT(t, s), n: k, T }; });
  }
  const add2 = (t, a, b, x, y) => { [[a, x, y], [b, y, x]].forEach(([c, u, v]) => { const q = t[c]; q[0]++; q[u > v ? 1 : u === v ? 2 : 3]++; q[4] += u; q[5] += v; }); };
  const sortT = (t) => Object.entries(t).sort(([a, x], [b, y]) => pts(y) - pts(x) || (y[4] - y[5]) - (x[4] - x[5]) || y[4] - x[4] || W.C.get(b).s0 - W.C.get(a).s0);
  // все сыгранные туры лиги: [номер тура с нуля, матчи]. Своя лига помнит счета с этого обновления, чужие считаются заново
  const rounds = (s, l, d = 1) => (l === lgOf(s) && d === dv(s) ? (s.rr || []).map((q, i) => (q ? [i, pairs(s, i).map(([a, b], j) => [a, b, parseInt(q[j * 2], 36), parseInt(q[j * 2 + 1], 36)])] : null)).filter(Boolean) : wleague(s, l, d).r.map((m, i) => [i, m]));
  const wtable = (s, l, d = 1) => (l === lgOf(s) && d === dv(s) ? table(s) : wleague(s, l, d).t);
  // дела клуба: место в своей лиге и последние матчи
  function clubLife(s, c) { const w = W.C.get(c); if (!w || !w.lg) return null; const d = dvOf(s, c), T = wtable(s, w.lg, d), own_ = w.lg === lgOf(s) && d === dv(s), p = T.findIndex(([id]) => id === c) + 1; return { p, t: p ? T[p - 1][1] : null, f: own_ ? [] : wleague(s, w.lg, d).r.slice(-5).map((r) => r.find((m) => m[0] === c || m[1] === c)).filter(Boolean).map(([a, b, x, y]) => (a === c ? [b, 1, x, y] : [a, 0, y, x])) }; }

  // ---------- еврокубки: 36 клубов в одной таблице, потом плей-офф из двух матчей ----------
  const EN = { lch: 8, le: 8, lk: 6 }, LF = { 8: [0.08, 0.13, 0.19, 0.25, 0.31, 0.37, 0.44, 0.5], 6: [0.13, 0.2, 0.26, 0.32, 0.38, 0.45] }, KF = [[0.55, 0.59], [0.65, 0.69], [0.76, 0.8], [0.87, 0.91], [0.95]], ctry = (c) => { const w = W.C.get(c); if (w && w.lg) return w.lg; if ((D.EUX[c] || [])[0]) return D.EUX[c][0]; return Object.keys(D.EUC).find((k) => D.EUC[k].includes(c)) || c; };
  const by36 = (L) => { const u = new Set(); return L.filter((c) => W.C.has(c) && !u.has(c) && u.add(c)); };
  // кто где играет: первый сезон — как в жизни, дальше по местам в лигах; других стран — по силе
  function euBuild(s, tables) {
    const out = { lch: [], le: [], lk: [] }, u = new Set(), put = (k, c) => { if (c && !u.has(c) && out[k].length < 36) { u.add(c); out[k].push(c); } }; Object.keys(D.LEAGUES).forEach((l) => { const [a, b, c] = D.LEAGUES[l].euro; tables[l].forEach((id, i) => put(i < a ? 'lch' : i < a + b ? 'le' : 'lk', i < a + b + c ? id : null)); });
    const O = [...new Set([].concat(...Object.values(D.EUC), Object.keys(D.EUX)))].filter((c) => W.C.has(c) && !W.C.get(c).lg).map((c) => [strength(s, c) + rnd(s.seed, s.season, 'eo', c) * 5, c]).sort((x, y) => y[0] - x[0]).map((x) => x[1]); ['lch', 'le', 'lk'].forEach((k) => { while (out[k].length < 36 && O.length) put(k, O.shift()); });
    ['lk', 'le', 'lch'].forEach((k) => Object.keys(D.LEAGUES).forEach((l) => D.LEAGUES[l].euro[2] && tables[l].forEach((id) => put(k, id)))); return Object.fromEntries(Object.entries(out).map(([k, L]) => [k, L.sort((a, b) => W.C.get(b).s0 + fame(b) - W.C.get(a).s0 - fame(a))]));
  }
  const euIds = (s, k) => { if (!s.eq && s.season === 1) { const L = by36(D.EU26[k]); if (k === 'lk' && s.eqx && !L.includes(s.eqx)) L[L.length - 1] = s.eqx; return L; } if (!s.eq) s.eq = euBuild(s, Object.fromEntries(Object.keys(D.LEAGUES).map((l) => [l, tier(s, l, 1).filter((c) => c !== s.club)]))); return s.eq[k]; };
  const euOf = (s, c) => ['lch', 'le', 'lk'].find((k) => euIds(s, k).includes(c)) || null;
  const potOrd = (s, cup) => { const ids = euIds(s, cup), r = []; ids.map((c, i) => [wval(s, c, 0), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i], n) => { r[i] = n; }); return r.map((x) => x.toString(36)).join(''); };
  // календарь общего этапа: соперники из всех корзин, без земляков и повторов, половина матчей дома
  function euPlan(s, cup) {
    // корзины считаем по силе на старте сезона. В большом кубке сильные чаще встречают сильных: из первой корзины трое, из последней один; у слабых наоборот
    const ids = euIds(s, cup), N = EN[cup], n = ids.length, nw = s.epW === s.season, od = nw ? (s.euro && s.euro.cup === cup && s.euro.po) || potOrd(s, cup) : ''; return memo(['plan', s.seed, s.season, cup, hash(ids.join()), od].join('|'), () => {
      const g = sim(s.seed, s.season, 'plan', cup), P = N === 8 ? 9 : 6, rk = nw ? [...od].map((x) => parseInt(x, 36)) : null, pot = (i) => Math.floor((rk ? rk[i] : i) / P), WM = N === 8 ? (nw ? [[3, 2, 2, 1], [2, 2, 2, 2], [2, 2, 2, 2], [1, 2, 2, 3]] : null) : 0, want = (i, q) => (WM ? WM[pot(i)][q] : WM === 0 ? 1 : 2), np = Math.ceil(n / P), ct = ids.map(ctry), met = Array.from({ length: n }, () => new Uint8Array(n)), cnt = Array.from({ length: n }, () => new Int8Array(np)), rounds = [];
      const pc = (i, q, dl) => { const a = cnt[i][q] - want(i, q); return dl > 0 ? 2 * a + 1 : 1 - 2 * a; }, bad = (a, b) => (ct[a] === ct[b] ? 60 : 0) + (met[a][b] ? 90 : 0);
      const put = (a, b, v) => { met[a][b] += v; met[b][a] += v; cnt[a][pot(b)] += v; cnt[b][pot(a)] += v; }, cost2 = (a, b) => { const c = bad(a, b) + pc(a, pot(b), 1) + (cnt[b][pot(a)] - want(b, pot(a))) * 2 + 1; put(a, b, 1); return c; };
      for (let r = 0; r < N; r++) { const o = ids.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(g() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } const R1 = []; for (let i = 0; i < n; i += 2) { R1.push([o[i], o[i + 1]]); put(o[i], o[i + 1], 1); } rounds.push(R1); }
      let T = 6; for (let q = 0; q < 26000; q++) { const R1 = rounds[Math.floor(g() * N)], i = Math.floor(g() * R1.length), j = Math.floor(g() * R1.length); if (i === j) continue; const [a, b] = R1[i], [c, d] = R1[j], sw = g() < 0.5, x = sw ? [a, d] : [a, c], y = sw ? [c, b] : [b, d]; put(a, b, -1); put(c, d, -1); const old = cost2(a, b) + cost2(c, d); put(a, b, -1); put(c, d, -1); const nw = cost2(...x) + cost2(...y); if (nw <= old || g() < Math.exp((old - nw) / T)) { R1[i] = x; R1[j] = y; } else { put(...x, -1); put(...y, -1); put(a, b, 1); put(c, d, 1); } T = Math.max(0.15, T * 0.9998); }
      // дома и в гостях поровну: обходим все пары по кругу
      const E1 = rounds.flatMap((R1, r) => R1.map((p, i) => [p, r, i])), adj = ids.map(() => []); E1.forEach((e) => { adj[e[0][0]].push(e); adj[e[0][1]].push(e); }); const used = new Set(), out = rounds.map((R1) => R1.slice()); for (let v = 0; v < n; v++) for (;;) { let x = v, e = adj[x].find((q) => !used.has(q)); if (!e) break; while (e) { used.add(e); const w = e[0][0] === x ? e[0][1] : e[0][0]; out[e[1]][e[2]] = [x, w]; x = w; e = adj[x].find((q) => !used.has(q)); } } return out;
    });
  }
  // турнир на сегодня: таблица, туры и сетка. Матчи нашего клуба берутся из сохранения
  function euView(s, cup) {
    const e = s.euro && s.euro.v === 2 && s.euro.cup === cup ? s.euro : null, ids = euIds(s, cup), N = EN[cup], me = e ? ids.indexOf(s.club) : -1, T = tours(s), at = (f) => s.step >= Math.ceil(f * T), n = e ? e.n : LF[N].filter(at).length, live_ = e && !e.out && !e.won, legs = (st) => (e && live_ && e.ko && e.stage === st ? (e.k[st] || []).length : KF[st].filter(at).length);
    return memo([...wkey(s), 'eu', cup, hash(ids.join()), n, [0, 1, 2, 3, 4].map(legs).join(''), e ? JSON.stringify([e.r, e.k, e.p, e.o]) : ''].join('|'), () => {
      const plan = euPlan(s, cup), h = (st) => (st ? 1 : 0), v = (i, w) => wval(s, ids[i], w), t = Object.fromEntries(ids.map((c) => [c, G0()])), r = []; for (let q = 0; q < n; q++) { const g = sim(s.seed, s.season, cup, q); r.push(plan[q].map(([a, b]) => { let [x, y] = duel(v(a, 0) - v(b, 0), g); if (a === me) [x, y] = e.r[q]; else if (b === me) [y, x] = e.r[q]; add2(t, ids[a], ids[b], x, y); return [ids[a], ids[b], x, y]; })); }
      const S1 = sortT(t); let o = S1.map(([c]) => ids.indexOf(c)); if (e && e.o) o = [...e.o].map((x) => parseInt(x, 36)); const ko = []; if (n < N) return { ids, r, t: S1, n, N, ko };
      // сетка: 1–2 ждут победителей пар 15–18, 3–4 — 13–20, 5–6 — 11–22, 7–8 — 9–24
      const g = sim(s.seed, s.season, cup, 'draw'), c1 = [0, 1, 2, 3].map(() => [g() < 0.5 ? 1 : 0, g() < 0.5 ? 1 : 0]), H = [0, 3, 1, 2], pos = new Map(o.map((x, i) => [x, i])); let P = [], byes = []; [0, 1].forEach((side) => H.forEach((q) => { const [u, w] = c1[q]; byes.push(o[2 * q + (side ^ u)]); P.push([o[14 - 2 * q + side], o[17 + 2 * q - (side ^ w)]]); }));
      for (let st = 0; st < 5; st++) { const L = legs(st); const R1 = P.map(([a, b], i) => { if (pos.get(a) < pos.get(b)) [a, b] = [b, a]; /* второй матч дома у того, кто выше */ const q = sim(s.seed, s.season, cup, 'ko', st, i), mine = a === me || b === me, X = { a: ids[a], b: ids[b], l: [], w: null, pen: null }, sc = []; if (st === 4) { sc.push(duel(v(a, 1) - v(b, 1) - 1.3, q)); } else { sc.push(duel(v(a, 1) - v(b, 1), q)); const [y, x] = duel(v(b, 1) - v(a, 1), q); sc.push([x, y]); } const coin = q() < cl(0.5 + (v(a, 1) - v(b, 1)) * 0.01, 0.35, 0.65);
        if (mine) { const k = e.k[st] || []; X.l = k.map(([x, y]) => (a === me ? [x, y] : [y, x])); } else X.l = sc.slice(0, L); const full = X.l.length === (st === 4 ? 1 : 2); if (full) { const x = X.l.reduce((z, y) => z + y[0], 0), y = X.l.reduce((z, q2) => z + q2[1], 0); let wa = x > y; if (x === y) { wa = mine ? (a === me) === !!e.p[st] : coin; X.pen = wa ? 1 : 2; } X.w = wa ? X.a : X.b; } return X; });
        ko.push(R1); if (R1.some((x) => !x.w)) break; const Wn = R1.map((x) => ids.indexOf(x.w)); P = st === 0 ? byes.map((b, i) => [b, Wn[i]]) : Array.from({ length: Wn.length / 2 }, (_, i) => [Wn[2 * i], Wn[2 * i + 1]]); if (st === 4) break; } return { ids, r, t: S1, n, N, ko, o };
    });
  }
  const euTie = (s, st) => { const x = euView(s, s.euro.cup).ko[st]; return x && x.find((q) => q.a === s.club || q.b === s.club); };
  // следующий матч нашего клуба в еврокубке, если его день настал
  function euNext(s) {
    const e = s.euro; if (e.out || e.won) return null; if (!e.ko) { const f = LF[EN[e.cup]][e.n]; if (f === undefined || !due(s, f)) return null; const ids = euIds(s, e.cup), i = ids.indexOf(s.club), p = euPlan(s, e.cup)[e.n].find((x) => x.includes(i)); return { k: 'eu', e: 0, gr: e.n, id: ids[p[0] === i ? p[1] : p[0]], home: p[0] === i }; }
    const st = e.stage, k = e.k[st] || [], f = KF[st][k.length]; if (!due(s, f)) return null; const X = euTie(s, st); if (!X) return null; const a = X.a === s.club, m = { k: 'eu', e: st, id: a ? X.b : X.a, home: st === 4 ? true : k.length ? !a : a, final: st === 4 }; if (st < 4) { m.leg = k.length + 1; if (k.length) m.ag = k[0].slice(); } return m;
  }
  // запись результата: общий этап, потом пары по сумме двух матчей
  function euFin(s, m, sc, o, my, pay, r, L0) {
    const e = s.euro, E = EURO[e.cup], N = EN[e.cup]; if (!e.ko) { e.r.push(sc.slice()); e.n++; if (e.n < N) return null; const V = euView(s, e.cup), p = V.t.findIndex(([c]) => c === s.club) + 1; e.o = V.t.map(([c]) => V.ids.indexOf(c).toString(36)).join(''); if (p > 24) { e.out = 1; say(s, 'cup', `${E.t}: ${p}-е место, дальше идут 24 клуба.`); return null; } e.ko = 1; e.stage = p <= 8 ? 1 : 0; s.cnt.grp = 1; s.rep += p <= 8 ? 1 : 0.4; pay(p <= 8 ? 'Прямой выход в 1/8' : 'Выход в плей-офф', E.win * (p <= 8 ? 1.4 : 0.6)); say(s, 'cup', p <= 8 ? `${E.t}: ${p}-е место, мы сразу в 1/8 финала!` : `${E.t}: ${p}-е место, впереди стыковые матчи.`); return null; }
    const st = e.stage; (e.k[st] = e.k[st] || []).push(sc.slice()); if (st < 4 && e.k[st].length < 2) return { adv: 0 }; const x = e.k[st].reduce((a, q) => a + q[0], 0), y = e.k[st].reduce((a, q) => a + q[1], 0); let w = x > y, pen = null; if (x === y) { pen = pkSc(L0, my - o.r, r); w = pen[0] > pen[1]; e.p[st] = w ? 1 : 0; }
    if (!w) e.out = 1; else if (st === 4) { e.won = 1; pay('Победа в турнире', E.cup); s.cups.push([e.cup, s.season, s.club]); s.rep += 3; s.tru = cl(s.tru + 30, 0, 100); fam(s, s.club, 12); } else { e.stage++; pay('Проход дальше', E.win * (st ? 1 : 0.6)); } return { adv: w ? 1 : -1, ag: [x, y], pen };
  }
  function draw(s) {
    s.euro = null; s.eqx = 0; s.epW = s.season; wput(s, 0); let cup = s.season === 1 && !s.eq ? ['lch', 'le', 'lk'].find((k) => D.EU26[k].includes(s.club)) : euOf(s, s.club); if (!cup && s.season === 1 && !s.eq && lgOf(s) === 'ukr' && dv(s) === 1 && euroFor('ukr', rank(s.club, s))) { cup = 'lk'; s.eqx = s.club; } if (!cup) return;
    s.euro = { v: 2, cup, n: 0, r: [], ko: 0, stage: 0, k: [[], [], [], [], []], p: [], out: 0, won: 0 }; s.euro.po = potOrd(s, cup); /* взнос за выход в еврокубок: четверть сразу на трансферы, остальное в кассу */ s.bud += nice(EURO[cup].in * 0.25); if (s.cash !== undefined) fin(s, 'pz', nice(EURO[cup].in * 0.75));
  }

  // ---------- репутация клуба: сила, громкое имя и последние сезоны; 1–5 звёзд с половинками ----------
  const fame = (c) => (D.FAME || {})[c] || 0, fam = (s, c, v) => { s.rp = s.rp || {}; const x = cl(Math.round((s.rp[c] || 0) + v), -40, 60); if (x) s.rp[c] = x; else delete s.rp[c]; };
  // титулы последних восьми сезонов понемногу делают клуб громче, но за год гранд не вырастет
  const cupV = (s, c) => (!s || c !== s.club || !s.cups ? 0 : Math.min(3, s.cups.reduce((a, x) => a + (x[2] === c && s.season - x[1] < 8 ? { lch: 0.8, ch: 0.4, le: 0.4, lk: 0.3, cu: 0.15 }[x[0]] || 0.1 : 0), 0)));
  const repV = (s, c) => { const w = W.C.get(c); return w ? w.s0 + fame(c) + ((s && s.rp && s.rp[c]) || 0) * 0.12 + cupV(s, c) + (s && s.cg && s.cg[c] ? cl(Math.log(s.cg[c]) * 3.2, -1, 9) : 0) : 60; }, rep0 = (s, c) => (repV(s, c) - 58) / 6.2, star5 = (v) => cl(Math.round(v * 2) / 2, 0.5, 5), repS = (s, c) => star5(rep0(s, c));
  // имя игрока: рейтинг, а у возрастных ещё и заслуги, их помнят и после спада. Звёзды в той же шкале, что у клубов
  const oldV = (r, a) => (a < 29 ? 0 : Math.min(7, (a - 28) * 0.9) * cl((r - 70) / 10, 0, 1)), nameV = (s, p) => { const r = p.i || !s ? p.r : nowR(s, p), a = s ? ageOf(s, p) : 2026 - (p.y || 2001); return r + oldV(r, a) - (a <= 20 ? 3 : a <= 23 ? 1.5 : 0); }, repP0 = (s, p) => Math.min(5.2, (nameV(s, p) - 58) / 6.4), repP = (s, p) => star5(repP0(s, p));
  // условные подписчики: у игрока по имени, у клуба по репутации, а у нашего ещё и часть тех, кто пришёл за своими звёздами
  const fansP = (s, p) => Math.round((D.FOLW || {})[p.t] * 1000 || 2e6 * Math.exp((nameV(s, p) - 80) * 0.28) * (0.6 + rnd('подписчики', p.k || p.t) * 0.9)), FSH = 0.03, fansUp = (s, p) => Math.round(fansP(s, p) * FSH);
  const fansC = (s, c) => Math.round(3e6 * Math.exp((repV(null, c) - 80) * 0.33 + (repV(s, c) - repV(null, c)) * 0.1) + (s && c === s.club ? s.sq.reduce((a, p) => a + (p.lo ? 0 : fansUp(s, p)), 0) : 0));
  // Подписчики приносят деньги. fanK — во сколько раз нас любят больше, чем обычно этот клуб: купил звёзд и взял титулы — растёт
  const fan0 = (s) => { const c = W.C.get(s.club); return 3e6 * Math.exp((repV(null, s.club) - 80) * 0.33) + (c ? c.ks0 || [] : []).reduce((a, k) => a + fansUp(null, W.P.get(k)), 0); };
  const fanK = (s) => (s.nat ? 1 : cl(Math.pow(fansC(s, s.club) / Math.max(1, fan0(s)), 0.7), 0.6, 3)), SHY = 0.13, ADY = 0.045, shirtY = (s) => inc(s) * SHY * fanK(s), adsY = (s) => inc(s) * ADY * fanK(s), spFan = (s) => Math.pow(fanK(s), 0.6);
  // чьи футболки берут: громкое имя важнее всего, запасных покупают вдвое реже
  const shirts = (s) => { const L = s.sq.filter((p) => !p.lo).map((p) => [p, Math.pow(fansP(s, p), 0.6) * (s.xi.includes(p.i) ? 1 : 0.5)]), n = L.reduce((a, x) => a + x[1], 0) || 1; return L.sort((a, b) => b[1] - a[1]).map(([p, v]) => [p, nice(shirtY(s) * v / n)]); };
  // первый день новичка: чем больше за ним пришло людей, тем длиннее очередь в магазин
  const shirt1 = (s, p) => nice(shirtY(s) * 0.5 * Math.min(1, fansUp(s, p) / Math.max(1, fansC(s, s.club))));
  // на сколько звёзд имя игрока громче нашего клуба. Чуть выше уровня он ещё пойдёт, дальше просит доплату за шаг вниз, а с GAP не поедет ни за какие деньги
  const GAP = 3, snub = (s, p) => Math.max(0, repP0(s, p) - Math.max(0.5, rep0(s, s.club))), snubK = (s, p) => 1 + Math.max(0, snub(s, p) - 0.5) * 0.8 * (clubOf(s, p.k) ? 1 : 0.5);
  // конец сезона: чемпионы, кто прыгнул выше головы и кто провалился; старое понемногу забывается
  function yearEnd(s) {
    const ch = {}, tb = {}; s.rp = s.rp || {}; Object.keys(s.rp).forEach((c) => { const v = Math.trunc(s.rp[c] * 0.75); if (v) s.rp[c] = v; else delete s.rp[c]; });
    Object.keys(D.LEAGUES).forEach((l) => [1, 2].forEach((d) => { const T = wtable(s, l, d); if (!T.length) return; const ex = T.map(([c]) => c).sort((a, b) => W.C.get(b).s0 - W.C.get(a).s0); if (d === 1) { ch[l] = T[0][0]; tb[l] = T.map((x) => x[0]); } T.forEach(([c], i) => { const df = ex.indexOf(c) - i; if (i === 0) fam(s, c, d === 1 ? 7 : 4); if (Math.abs(df) > 3) fam(s, c, cl(df, -8, 8) * 0.7); }); }));
    const eu = ['lch', 'le', 'lk'].map((k) => { if (s.euro && s.euro.v !== 2 && s.euro.cup === k) return s.euro.won ? s.club : ''; const V = euView(s, k), F = V.ko[4] && V.ko[4][0]; (V.ko[3] || []).forEach((x) => [x.a, x.b].forEach((c) => { if (c !== s.club) fam(s, c, 2); })); if (F && F.w && F.w !== s.club) fam(s, F.w, k === 'lch' ? 10 : 6); return (F && F.w) || ''; });
    s.wh = [[s.season, ch, eu]].concat(s.wh || []).slice(0, 8); return tb;
  }
  // тренеры клубов: на старте настоящие (CAREER.COACH), после увольнения приходит свободный или новый. s.coN — кто где теперь, s.cf — кто без работы
  const newCo = (s, c, n) => { const [A, B] = D.NAMES[(W.C.get(c) || {}).lg] || D.NAMES.epl, h = (x) => hash(`${s.seed}:${c}:${n}:${x}`); return `${A[h('т1') % A.length]} ${B[h('т2') % B.length]}`; };
  const coachOf = (s, c) => (s.coN && s.coN[c]) || (D.COACH || {})[c] || newCo(s, c, 0);
  function hire(s, c, fire = 1) { const was = coachOf(s, c), F = s.cf = s.cf || []; let to = ''; if (F.length && rnd(s.seed, s.season, s.step, c, 'co') < 0.6) to = F.splice(hash(c + s.season) % F.length, 1)[0]; if (!to) to = newCo(s, c, `${s.season}.${s.step}`); s.coN = s.coN || {}; s.coN[c] = to; if (fire) { F.push(was); if (F.length > 12) F.shift(); } return to; }
  // увольнения: клуб играет хуже, чем должен, — приходит новый тренер
  const SACK = [0.3, 0.5, 0.7];
  function sacks(s, r) {
    const f = SACK.find((x) => s.step === Math.ceil(x * tours(s))); if (!f) return; let n = 0; const L = []; Object.keys(D.LEAGUES).forEach((l) => { const T = wtable(s, l, 1), ex = T.map(([c]) => c).sort((a, b) => W.C.get(b).s0 - W.C.get(a).s0); T.forEach(([c], i) => { const d = i - ex.indexOf(c); if (c !== s.club && d > 5 && (s.sack || {})[c] === undefined) L.push([d + repV(s, c) * 0.2 + r() * 3, c, i + 1]); }); });
    L.sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([, c, p]) => { s.sack = s.sack || {}; s.sack[c] = Math.round(f * 100); const was = coachOf(s, c), to = hire(s, c); if (n++ < 2) say(s, 'news', `${c} уволил тренера. ${was} уходит: ${p}-е место, а ждали большего. Новый тренер: ${to}.`); });
  }
  // новости мира: раз в несколько туров, только громкое
  function worldNews(s, r) {
    const T9 = tours(s); if (T9 > 7 && [0.5, 0.75].some((x) => s.step === Math.ceil(T9 * x) + 1)) { const u = movers(s, 1, 1)[0], d = movers(s, -1, 1)[0]; if (u) say(s, 'news', `${sn(u[0].t)} на подъёме: +${u[2] - u[1]} к рейтингу с начала сезона.`, 0, [u[0].k]); if (d) say(s, 'news', `${sn(d[0].t)} сдаёт: −${d[1] - d[2]} к рейтингу с начала сезона.`, 0, [d[0].k]); }
    if (s.step === Math.ceil(0.96 * tours(s))) { const V = euView(s, 'lch'), F = V.ko[4] && V.ko[4][0]; if (F && F.w && F.w !== s.club) { say(s, 'cup', `${F.w} выиграл Лигу чемпионов!`); return; } } if (s.step % 5 !== 2) return;
    const L = Object.keys(D.LEAGUES).filter((l) => l !== lgOf(s) && ['epl', 'lal', 'ser', 'bun', 'li1', 'por', 'ned'].includes(l)).map((l) => { const T = wtable(s, l, 1); if (!T.length || !T[0][1][0]) return null; const ex = T.map(([c]) => c).sort((a, b) => W.C.get(b).s0 - W.C.get(a).s0), up = ex.indexOf(T[0][0]), g = pts(T[0][1]) - pts(T[1][1]); if ((s.msg || []).some((m) => m.t === 'news' && m.s === s.season && m.x.includes(T[0][0] + (up > 2 ? ' на первом' : ' лидирует')))) return null; return [up * 2 + g * 0.4 + r() * 4, up > 2 ? `Сюрприз в Европе: ${T[0][0]} на первом месте, ${D.LEAGUES[l].full}.` : `${T[0][0]} лидирует: ${D.LEAGUES[l].full}${g > 1 ? `, отрыв ${g} ${g % 10 === 1 && g % 100 !== 11 ? 'очко' : g % 10 > 1 && g % 10 < 5 && (g % 100 < 12 || g % 100 > 14) ? 'очка' : 'очков'}` : ''}.`]; }).filter(Boolean).sort((a, b) => b[0] - a[0]); if (L[0]) say(s, 'news', L[0][1]);
  }
  function pairs(s, round) { // круговая таблица
    const ids = clubs(s).slice().sort((a, b) => rnd(s.seed, s.season, a) - rnd(s.seed, s.season, b)), n = ids.length, rot = ids.slice(1), k = round % (n - 1), a = [ids[0], ...rot.slice(k), ...rot.slice(0, k)], out = [];
    const b = round >= n - 1 ? 1 : 0, q = round - b * (n - 1); for (let i = 0; i < n / 2; i++) out.push((q + i + b) % 2 ? [a[i], a[n - 1 - i]] : [a[n - 1 - i], a[i]]); return out;
  }
  const busyW = (s) => { const c = (s.cal || [])[(s.cal || []).length - 1]; return !!c && c.k !== 'lg' && c.n === s.step && s.step < tours(s) - 2; }, // на этой неделе кубок уже был: следующий ждёт
    lgNext = (s) => { const r = s.step; if (r >= tours(s)) return null; const m = pairs(s, r).find((p) => p.includes(s.club)), home = m[0] === s.club; return { k: 'lg', r, id: home ? m[1] : m[0], home }; };
  function next(s) {
    if (s.nat) return natNext(s); gearFit(s); if (s.su && !s.su.done && !s.step) return { k: 'sc', e: 0, id: s.su.id, home: 1, final: 1 }; if (busyW(s)) return lgNext(s);
    const eu = s.euro; kids(s); if (eu && eu.g && !eu.n && !eu.stage && !eu.out && s.dr && s.step < 3) { const b = s.bud; draw(s); s.bud = b; return next(s); } /* сезон только начался — сразу новый формат */ if (eu && eu.v === 2) { const m = euNext(s); if (m) return m; }
    else if (eu && eu.g && !eu.stage && !eu.out) { if (due(s, EG_F[eu.n])) { const p = gPair(eu, eu.n); return { k: 'eu', e: 0, gr: eu.n, id: p.id, home: p.home }; } }
    else if (eu && !eu.out && !eu.won) { const e = eu.stage; if (due(s, (eu.g ? EK_F : EURO_F)[e])) return { k: 'eu', e, id: s.euro.ids[e], home: e === 4 || rnd(s.seed, s.season, 'h', e) < 0.5, final: e === 4 }; }
    if (s.cup && !s.cup.out && !s.cup.won) { const e = s.cup.stage; if (due(s, CUP_F[e])) return { k: 'cu', e, id: s.cup.ids[e], home: e === 3 || rnd(s.seed, s.season, 'ch', e) < 0.5, final: e === 3 }; }
    if (s.lc && !s.lc.out && !s.lc.won) { const c = s.lc, e = c.stage; if (!e && due(s, LC_F[c.n])) { const p = gPair(c, c.n); return { k: 'lc', e: 0, gr: c.n, id: p.id, home: p.home }; } if (e && due(s, LC_K[e])) return { k: 'lc', e, id: c.ids[e], home: e === 2 || rnd(s.seed, s.season, 'lh', e) < 0.5, final: e === 2 }; }
    return lgNext(s);
  }
  // ---------- дни между матчами ----------
  // Матч и неделя после него считаются сразу (finish), а доходит всё по дням: s.d — сегодня (нет — уже день матча), s.d0 — день прошлого матча,
  // s.dq — что придёт [{ d, m новость | b заявка | ev | pv }], s.tg — переходы в пути: { p игрок, d день, md медосмотр } к нам, { o:1, i, c, $, d } от нас
  const day = (s) => (!s.nat && s.d ? Math.min(s.d, now(s)) : now(s)), daysLeft = (s) => (!s.nat && s.d ? Math.max(0, Math.round((now(s) - s.d) / DAY)) : 0);
  const LATE = { market: 1, news: 1, mood: 1, contract: 1, scout: 1, kid: 1 };
  const mark9 = (s) => ({ t: s.nat ? 0 : now(s), st: s.step, m: new Set(s.msg || []), b: bids(s).slice(), ev: s.ev, pv: s.pv });
  function spread(s, k, r = R) {
    if (s.nat || !k.t || !next(s)) return; const t1 = now(s), n = Math.round((t1 - k.t) / DAY); s.d0 = k.t; if (n < 2) return; s.d = k.t; const q = [], jan = s.step >= mid(s) && k.st < mid(s) ? Math.min(n - 1, Math.max(1, Math.ceil((windows(s)[1][0] - k.t) / DAY))) : 1, at = (a = 1, b = n - 1) => k.t + Math.min(n - 1, a + Math.floor(r() * Math.max(1, b - a + 1))) * DAY;
    s.msg = (s.msg || []).filter((m) => { if (k.m.has(m) || !(LATE[m.t] || isW(m))) return true; const op = m.x.startsWith('Открылось зимнее'); q.push({ d: op ? k.t + jan * DAY : at(m.t === 'market' ? jan : 1), m }); return false; });
    const B = bids(s), nb = B.filter((b) => !k.b.includes(b)); setBids(s, B.filter((b) => k.b.includes(b))); nb.forEach((b) => q.push({ d: b.listed ? at(1, 1) : at(jan), b }));
    if (s.ev !== null && s.ev !== undefined && s.ev !== k.ev) { q.push({ d: at(1, 3), ev: s.ev }); s.ev = null; } if (s.pv && s.pv !== k.pv) { q.push({ d: at(1, 3), pv: s.pv }); s.pv = null; }
    if (n > 3 && k.st > -1 && r() < 0.5) { const L = s.sq.filter((p) => !out(p) && !p.lo && !s.xi.includes(p.i)).concat(s.sq.filter((p) => !out(p) && ageOf(s, p) < 23)); if (L.length) { const p = L[Math.floor(r() * L.length)]; q.push({ d: at(2), tr: p.i }); } }
    if (n > 2 && r() < 0.85) q.push({ d: at(1, Math.min(4, n - 1)), sc: 1 }); if (n > 5 && r() < 0.6) q.push({ d: at(5), sc: 1 });
    s.dq = q.sort((a, b) => a.d - b.d);
  }
  // Перед первым сезоном карьеры десять дней сборов. Дальше между сезонами целое лето: отпуск с 21 июня, с 1 июля окно, с 6 июля сборы и товарищеские матчи
  const isSum = (s) => !s.nat && !s.step && s.season > 1 && !(s.cal || []).length, sumT = (s) => [Date.UTC(year(s), 5, 21), Date.UTC(year(s), 6, 6)];
  const camp = (s) => {
    if (s.nat || s.step || (s.cal || []).length || !next(s)) return; const sum = isSum(s), T1 = now(s), t0 = sum ? Math.min(sumT(s)[0], T1 - 10 * DAY) : T1 - 10 * DAY; (s.tg || []).forEach((x, i) => { if (x.hold) x.d = sum ? Date.UTC(year(s), 6, 2 + i % 5) : T1 - (8 - i % 3) * DAY; });
    spread(s, { t: t0, st: -1, m: new Set((s.msg || []).slice(1).filter((m) => m.s !== s.season)), b: [], ev: s.ev, pv: s.pv }); if (!sum || !s.dq) return; const P = tier(s, lgOf(s), 1).concat(tier(s, lgOf(s), 2)).filter((c) => c !== s.club && !clubs(s).includes(c)), all = W.A.filter((c) => c !== s.club && !clubs(s).includes(c) && CLOSE9.has(W.C.get(c).lg) && Math.abs(W.C.get(c).s0 - W.C.get(s.club).s0) < 6), F = all.length > 4 ? all : P;
    [13, 20, 27].forEach((d, i) => { const q = Date.UTC(year(s), 6, d); if (q < T1 - 2 * DAY && F.length) s.dq.push({ d: q, fr: F[Math.floor(rnd(s.seed, s.season, 'тов', i) * F.length)] }); }); s.dq.sort((a, b) => a.d - b.d);
  };
  // товарищеский матч: счёт по силе, команда наигрывает тактику, молодые получают время
  function friendly(s, x, r) { const [a, b] = duel(power(s).all - strength(s, x.fr), r), L = s.sq.filter((p) => p.p !== 'GK' && !out(p) && !p.lo), g = L.length && a ? L.slice().sort((p, q) => q.r + (q.p === 'FW' ? 8 : q.p === 'MF' ? 3 : 0) - p.r - (p.p === 'FW' ? 8 : p.p === 'MF' ? 3 : 0))[Math.floor(r() * Math.min(7, L.length))] : null; twUp(s, 2, 0); s.sq.forEach((p) => { if (p.r < p.pt && ageOf(s, p) < 24) { p.x += 0.6; grow(p); } }); s.mor = cl(s.mor + (a > b ? 2 : a < b ? -1 : 0), 10, 100); note(s, x.d, 'cup', `Товарищеский матч: ${s.club} ${a}:${b} ${x.fr}.${g ? ` Забил ${sn(g.t)}.` : ''}`, g ? g.i : 0); }
  // что пришло к этому дню; возвращает важное: ради него промотка останавливается
  function deliver(s, t, r) {
    const L = []; while (s.dq && s.dq.length && s.dq[0].d <= t) { const x = s.dq.shift();
      if (x.m) { x.m.at = x.d; put9(s, x.m); if (x.m.t === 'market' && !isW(x.m) && (x.m.d || x.m.x.startsWith('Открылось'))) L.push('news'); }
      else if (x.b) { if (by(s, x.b.i) && !leaving(s, x.b.i)) { setBids(s, [...bids(s), x.b]); L.push('bid'); } }
      else if (x.tr) { const p = by(s, x.tr); if (p) { p.h = cl(p.h + 4, 0, 100); p.x += 0.5; note(s, x.d, 'fit', `Лучший на тренировке: ${sn(p.t)}.`, p.i); } }
      else if (x.fr) friendly(s, x, r);
      else if (x.sc) { if ((s.sc = scene9(s, x.d, r))) L.push('sc'); }
      else if (x.ev !== undefined) { s.ev = x.ev; L.push('ev'); } else if (x.pv && by(s, x.pv.i)) { s.pv = x.pv; L.push('ev'); } }
    (s.tg || []).slice().forEach((x) => { if (x.hold === 2 && (x.p || t !== Infinity)) return;
      if (x.p && !x.md && x.d - DAY <= t) { x.md = 1; if (!x.p.ln && x.$ > 0 && r() < 0.07) { x.md = 2; x.cut = nice(x.$ * 0.25); L.push('med'); } }
      if (x.d > t || x.md === 2) return; if (x.p) { land(s, x, t); L.push(['in', x.p.i]); } else { const p = by(s, x.i); if (!p) { s.tg = s.tg.filter((y) => y !== x); return; } L.push(['out', { t: p.t, p: p.p, k: p.k, fc: p.fc, r: p.r, g: p.g, gm: p.gm }, x.c, x.$]); off9(s, x, p, t); } });
    return L;
  }
  const note = (s, t, k, x, i, d) => put9(s, Object.assign({ t: k, s: s.season, n: s.step, x, u: 1, at: t }, i ? { i } : {}, d ? { d } : {}));
  function land(s, x, t) { s.tg = s.tg.filter((y) => y !== x); if (x.hold) { const p = x.p, w = W.P.get(p.k); if (w) { p.r = nowR(s, w); p.pt = Math.max(p.r, p.pt); s.mv[p.k] = s.club; } p.nw = wid(s); if (!p.ln) p.c = s.season + (p.yr || 4) - 1; } delete x.p.yr; x.p.r0 = x.p.r; s.sq.push(x.p); twDn(s, 1); log9(s, x.p, x.from, s.club, x.$, x.p.ln ? 'l' : 'b'); if (!x.p.ln) hallAdd(s, 'hb', x.p, x.from, x.$); (x.m || []).forEach((m) => { m.at = t; m.s = s.season; m.n = s.step; put9(s, m); }); if (s.au) auto(s); }
  const cutSo = (s, p, $) => { if (!p.so) return 0; const v = nice($ * p.so / 100); s.bud = Math.max(0, s.bud - v); say(s, 'market', `${p.so}% от продажи игрока ${sn(p.t)} ушли прежнему клубу: ${mon(v)}.`); return v; };
  function off9(s, x, p, t) { cutSo(s, p, x.$); s.tg = s.tg.filter((y) => y !== x); saleTo(s, x.$); paid(s, x.c, x.$); s.cnt.sold = Math.max(s.cnt.sold || 0, x.$); hallAdd(s, 'hs', p, x.c, x.$); log9(s, p, s.club, x.c, x.$, 'b'); gone(s, p, x.c); earn(s, x.$); note(s, t, 'market', `${p.t} уехал в ${x.c}: +${mon(x.$)}.`, 0, p.k ? [p.k] : 0); }
  // договорились с новичком: сначала медосмотр, потом приезд. fn — обычная покупка или аренда
  function sign9(s, k, fn) {
    const xi = s.xi.slice(), M = new Set(s.msg || []), b = s.bud, from = k && clubOf(s, k), P0 = k && W.P.get(k), hold = P0 && agent(s, P0) ? 0 : shut(s), mv0 = k && s.mv[k]; pre = 1; let x; try { x = fn(); } finally { pre = 0; } if (!x || !x.p) return x; const p = x.p, m = (s.msg || []).filter((q) => !M.has(q)); s.msg = s.msg.filter((q) => M.has(q)); s.sq = s.sq.filter((q) => q !== p); s.xi = xi; if (s.au) auto(s);
    const y = { p, $: b - s.bud, ct: x.ct || 0, d: hold || !(P0 && agent(s, P0)) && !shut(s) ? wayAt(s) : day(s) + 2 * DAY, m, from }; if (hold) { y.hold = hold; if (mv0 === undefined) delete s.mv[k]; else s.mv[k] = mv0; } /* до окна он играет за свой клуб */ s.tg = [...(s.tg || []), y]; return { ...x, way: y };
  }
  // продажа: ударили по рукам, игрок прощается и уезжает через два дня, деньги приходят с отъездом
  function sold9(s, id, c, $) { const p = by(s, id); if (!p || !mayGo(s, p)) return null; setBids(s, bids(s).filter((b) => b.i !== id)); p.tl = 0; delete p.ns; const x = { o: 1, i: id, c, $, d: wayAt(s) }; if (shut(s)) x.hold = shut(s); s.tg = [...(s.tg || []), x]; return x; }
  // врачи нашли старую травму: взять со скидкой или отказаться
  function medic(s, i, yes) { const x = (s.tg || []).find((y) => y.p && y.p.i === i && y.md === 2); if (!x) return null; if (yes) { x.md = 1; s.bud += x.cut; x.$ -= x.cut; x.p.inj = 2; x.d = Math.max(x.d, day(s)); return x; } s.tg = s.tg.filter((y) => y !== x); s.bud += x.$; if (s.sg) s.sg[1] = Math.max(0, s.sg[1] - 1); if (x.p.k) { const c = (W.P.get(x.p.k) || {}).c; const f = x.from; if (f === c) delete s.mv[x.p.k]; else s.mv[x.p.k] = f || ''; } return x; }
  // рынок живёт каждый день: скауты возвращаются, клубы перебивают друг друга или передумывают
  function trade(s, r) {
    const L = []; if ((s.eye || []).length) { s.eyd = (s.eyd || 0) + 1; if (s.eyd > (scBest(s) > 2 ? 0 : 1)) { const E0 = s.eye.filter((k) => W.P.has(k)); s.eye = []; s.eyd = 0; E0.forEach((k) => learnt(s, k)); if (E0.length) { note(s, s.d, 'scout', `Скауты посмотрели: ${E0.map((k) => sn(W.P.get(k).t)).join(', ')}. Отчёт готов.`, 0, E0.length === 1 ? [E0[0]] : 0); L.push('scout'); } } } else s.eyd = 0; if (tasksDone(s)) L.push('scout');
    const B = bids(s).filter((b) => !b.sp); if (B.length && open(s) && B.length === bids(s).length) { const b = B[Math.floor(r() * B.length)], p = by(s, b.i), u = r(); if (p && u < 0.13 && B.length < 4 && !b.up) { const C = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c) && Math.abs(W.C.get(c).s0 - p.r) < 7 && !B.some((q) => q.c === c)), v = nice(Math.max(...B.filter((q) => q.i === p.i).map((q) => q.$)) * (1.04 + r() * 0.08)), D9 = C.filter((c) => purse(s, c) > v); if (D9.length) { const c = D9[Math.floor(r() * D9.length)]; B.forEach((q) => { if (q.i === p.i) q.up = 1; }); setBids(s, [...B, { i: p.i, c, $: v, n: s.step, up: 1 }]); note(s, s.d, 'market', `${c} перебил цену: ${sn(p.t)}, теперь ${mon(v)}.`, p.i); L.push('bid'); } }
      else if (p && u > 0.95 && !b.ok && !b.listed) { setBids(s, B.filter((q) => q !== b)); note(s, s.d, 'market', `${b.c} передумал. ${sn(p.t)} больше не нужен.`, p.i); L.push('news'); } }
    if ((!isSum(s) || r() < 0.4) && listedBids(s, r)) L.push('bid'); if (open(s) && r() < (isSum(s) ? (s.d < windows(s)[0][0] ? 0 : 0.3) : 0.65)) saga(s, r); /* до 1 июля окно закрыто */
    return L;
  }
  // ---------- сцена дня: короткий выбор, пока нет матчей. s.sc = { k вид, L кто участвует, r что вышло }; не ответил — день прошёл ----------
  // duel спор двоих, solo кому помочь после тренировки, kids спарринг с молодёжкой, off выходной, press вопрос журналистов, fans встреча с болельщиками
  const SC9 = { tr: ['duel', 'solo', 'kids', 'duel'], pre: ['press'], off: ['off', 'fans'], rec: ['fans', 'off'] };
  function scene9(s, t, r) {
    const K = (SC9[dayKind(s, t)] || []).filter((k) => k !== s.scl); if (!K.length) return null; const k = K[Math.floor(r() * K.length)], A = s.sq.filter((p) => !out(p) && !p.lo && !leaving(s, p.i)), F = A.filter((p) => p.p !== 'GK'), Y = F.filter((p) => ageOf(s, p) < 23 && p.r < p.pt), top = F.filter((p) => s.xi.includes(p.i)), pick = (L, n) => { const c = L.slice(), o = []; while (c.length && o.length < n) o.push(c.splice(Math.floor(r() * c.length), 1)[0].i); return o; };
    let L = []; if (k === 'duel') { const a = by(s, pick(top, 1)[0]); if (!a) return null; L = [a.i, ...pick(F.filter((p) => p !== a && Math.abs(p.r - a.r) < 6), 1)]; if (L.length < 2) return null; } else if (k === 'solo') { L = pick(Y, 3); if (L.length < 2) return null; } else if (k === 'kids') { L = pick(Y.filter((p) => !s.xi.includes(p.i)), 1); if (!L.length) return null; } else if (k === 'press') { L = pick(top.filter((p) => p.p !== 'DF'), 3); if (L.length < 2) return null; } else if (k === 'fans') L = pick(A, 3);
    s.scl = k; return { k, L, ...(k === 'kids' ? { g: [2 + Math.floor(r() * 3), 1 + Math.floor(r() * 3)] } : {}) };
  }
  // ответ: n — кого или что выбрали
  function scene(s, n, r = R) {
    const x = s.sc; if (!x || x.r) return null; const p = by(s, x.L[n]), ex = (q, v) => { if (q && q.r < q.pt) { q.x += v; grow(q); } }, hp = (q, v) => { if (q) q.h = cl(q.h + v, 0, 100); }, mo = (v) => { s.mor = cl(s.mor + v, 10, 100); };
    if (x.k === 'duel') { const [a, b] = x.L.map((i) => by(s, i)); if (!a || !b) { s.sc = null; return null; } const sh = (q) => Array.from({ length: 5 }, () => (r() < cl(0.55 + ((q.p === 'FW' ? 3 : q.p === 'DF' ? -3 : 0) + (q.r - (a.r + b.r) / 2)) * 0.03, 0.3, 0.85) ? 1 : 0)), u = [sh(a), sh(b)], c = (l) => l.reduce((m, v) => m + v, 0); while (c(u[0]) === c(u[1])) { const g = r() < 0.5 ? 0 : 1, z = u[g].indexOf(0); if (z >= 0) u[g][z] = 1; else u[1 - g][4] = 0; } const w = c(u[0]) > c(u[1]) ? 0 : 1; ex(w ? b : a, 1); hp(w ? b : a, 4); if (w === n) mo(2); x.r = { u, w, ok: w === n ? 1 : 0 }; }
    else if (x.k === 'solo') { ex(p, 2); hp(p, 4); x.r = { n }; } else if (x.k === 'kids') { const q = by(s, x.L[0]); if (n) hp(q, 3); else { ex(q, 2); hp(q, 5); } x.r = { n }; }
    else if (x.k === 'off') { if (n === 0) s.sq.forEach((q) => { q.f = cl(q.f + 4, 35, 100); }); else if (n === 1) mo(3); else s.sq.forEach((q) => { if (ageOf(s, q) < 23) ex(q, 0.4); }); x.r = { n }; }
    else if (x.k === 'press') { if (!p) return null; hp(p, 4); s.prs = p.i; x.r = { n }; } else { if (!p) return null; hp(p, 6); s.tru = cl(s.tru + 1, 1, 100); x.r = { n }; }
    return x.r;
  }
  // обещали журналистам, что решит он: забил — вся команда довольна
  const pressEnd = (s, goals) => { if (!s.prs) return; const p = by(s, s.prs); delete s.prs; if (p && goals.includes(p.i)) { s.mor = cl(s.mor + 4, 10, 100); p.h = cl(p.h + 5, 0, 100); say(s, 'mood', `Ты назвал его перед матчем, и он забил: ${sn(p.t)}!`, p.i); } };
  function dayOn(s, r = R) { if (!s.d || s.nat) return null; delete s.sc; s.d += DAY; s.sq.forEach((p) => { if (p.lt && p.lt.length > 2 && !p.lo) learned(s, p); }); flow9(s); const t = Math.min(s.d, now(s)); if (s.tr === 'tac' && dayKind(s, t) === 'tr') twUp(s, 0.12, 0); const H = LH ? LH.day(s, t, r) : [], L = [...H, ...deliver(s, t, r), ...trade(s, r)]; if (s.d >= now(s)) { L.push(...deliver(s, now(s), r)); delete s.d; delete s.dq; delete s.sc; } else if (LH) L.push(...LH.day(s, t, r, 1)); return L; }
  function arrive(s, r = R, all) { const L = []; let g = 0; while (s.d && g++ < 90) L.push(...(dayOn(s, r) || [])); if ((s.tg || []).length || (s.dq || []).length) { if (all) (s.tg || []).forEach((x) => { if (x.p) x.md = 1; }); L.push(...deliver(s, all ? Infinity : now(s), r)); } return L; }
  // чем занята команда: восстановление после матча, выходной, подготовка, зимние каникулы
  function dayKind(s, t) {
    const t1 = now(s), a = s.d0 ? Math.round((t - s.d0) / DAY) : -1, b = Math.round((t1 - t) / DAY), w = new Date(t).getUTCDay(), M = new Date(t).getUTCMonth(), D0 = new Date(t).getUTCDate(); if (b === 0) return 'match'; if (isSum(s) && t < sumT(s)[1]) return 'vac'; if (b === 1) return 'pre'; if (a === 1) return 'rec'; if ((M === 11 && D0 > 23) || (M === 0 && D0 < 2)) return 'hol'; if ((a === 2 && b > 3) || (a > 2 && w === 0)) return 'off'; return 'tr';
  }
  // чем жил футбол в этот день: по воскресеньям главный матч большой лиги, в среду вечером еврокубок
  function dayWorld(s, t) {
    if (s.nat || !s.step) return null; const w = new Date(t).getUTCDay(), top = (R0) => R0 && R0.slice().sort((x, y) => strength(s, y[0]) + strength(s, y[1]) - strength(s, x[0]) - strength(s, x[1]))[0];
    if (w === 0) { const L = ['epl', 'lal', 'ser', 'bun', 'li1'].filter((l) => D.LEAGUES[l] && l !== lgOf(s)), l = L[Math.floor(t / DAY / 7) % L.length], V = l && wleague(s, l), m = V && top(V.r[V.r.length - 1]); return m ? { l, m } : null; }
    if (w === 3 && !(s.euro && s.euro.cup === 'lch')) { const V = euView(s, 'lch'); if (V.n && V.n < V.N && Math.ceil(LF[V.N][V.n - 1] * tours(s)) === s.step) return { l: 'lch', m: top(V.r[V.n - 1]) }; } return null;
  }
  // весь сезон списком: сыгранное (s.cal) и то, что впереди
  // ---------- даты: туры по субботам с августа по май, кубки посреди недели; дальше всё считается от номера тура ----------
  const DAY = 864e5, sat = (y, m, d) => { const t = Date.UTC(y, m, d); return t + ((6 - new Date(t).getUTCDay() + 7) % 7) * DAY; };
  function date(s, r, k = 'lg') { const Y = year(s), T = tours(s), m = mid(s) || 1, h = r < m || T < 8, n = Math.max(1, (h ? (T < 8 ? T : m) : T - m) - 1), i = h ? r : r - m, w = h ? 18 : 19, d = i * w / n; return (h ? sat(Y, 7, 8) : sat(Y + 1, 0, 9)) + (n <= w ? Math.round(d) * 7 : Math.round(d * 7)) * DAY - ({ eu: 3, lc: 4, cu: 2, sc: 7 }[k] || 0) * DAY; }
  const windows = (s) => [[Date.UTC(year(s), 6, 1), date(s, Math.min(tours(s), W1(s)) - 1) + DAY], [Date.UTC(year(s) + 1, 0, 2), date(s, Math.min(tours(s) - 1, mid(s) + W2(s) - 1)) + DAY]];
  const now = (s) => { const m = next(s); return m ? date(s, Math.min(s.step, tours(s) - 1), m.k) : date(s, tours(s) - 1) + DAY; };
  // все матчи сезона с датами: сыгранные, туры впереди и кубковые дни (без id — соперник ещё неизвестен)
  function agenda(s) {
    const L = [], T = tours(s); let last = 0; (s.cal || []).forEach((m) => { if (m.k === 'lg') last = m.r + 1; const n = m.n !== undefined ? m.n : m.k === 'lg' ? m.r : last; L.push({ ...m, done: 1, t: date(s, Math.min(n, T - 1), m.k) }); });
    if (s.su && !s.su.done && !s.step) L.push({ k: 'sc', e: 0, id: s.su.id, home: 1, final: 1, t: date(s, 0, 'sc') });
    for (let r = s.step; r < T; r++) { const m = pairs(s, r).find((p) => p.includes(s.club)), home = m[0] === s.club; L.push({ k: 'lg', r, id: home ? m[1] : m[0], home, t: date(s, r) }); }
    const C = [], at = (f) => Math.min(T - 1, Math.max(s.step, Math.ceil(f * T))), cupD = (k, c, F, G0) => { if (!c || c.out || c.won) return; if (G0 && !c.stage) for (let n = c.n; n < G0.length; n++) { const p = gPair(c, n); C.push({ k, e: 0, gr: n, id: p.id, home: p.home, d: at(G0[n]) }); } for (let e = G0 ? Math.max(1, c.stage) : c.stage; e < F.length; e++) C.push({ k, e, id: e === c.stage ? c.ids[e] : null, home: 1, d: at(F[e]) }); };
    if (s.euro && s.euro.v === 2) { const e = s.euro; if (!e.out && !e.won) { const F = LF[EN[e.cup]], ids = euIds(s, e.cup), i = ids.indexOf(s.club), P = euPlan(s, e.cup); if (!e.ko) for (let n = e.n; n < F.length; n++) { const p = P[n].find((x) => x.includes(i)); C.push({ k: 'eu', e: 0, gr: n, id: ids[p[0] === i ? p[1] : p[0]], home: p[0] === i, d: at(F[n]) }); } const X = e.ko ? euTie(s, e.stage) : null; for (let st = e.stage; st < 5; st++) KF[st].forEach((f, q) => { if (st === e.stage && q < e.k[st].length) return; const z = st === e.stage && X, a = z && X.a === s.club; C.push({ k: 'eu', e: st, leg: st < 4 ? q + 1 : 0, id: z ? (a ? X.b : X.a) : null, home: st === 4 || !z ? 1 : q ? !a : a, final: st === 4, d: at(f) }); }); } }
    else cupD('eu', s.euro, s.euro && s.euro.g ? EK_F : EURO_F, s.euro && s.euro.g ? EG_F : null); cupD('lc', s.lc, LC_K, LC_F); cupD('cu', s.cup, CUP_F, null); 
    for (let r = s.step, one = busyW(s); C.length && r < T; r++, one = false) for (let go = !one; go;) { const m = ['eu', 'cu', 'lc'].map((k) => C.find((x) => x.k === k)).find((x) => x && (x.d <= r || r === T - 1)); if (!m) break; C.splice(C.indexOf(m), 1); L.push({ ...m, t: date(s, r, m.k) }); go = r >= T - 2; }
    return L.sort((a, b) => a.t - b.t);
  }
  function calendar(s) { const out = (s.cal || []).map((m) => ({ ...m, done: 1 })); for (let r = s.step; r < tours(s); r++) { const m = pairs(s, r).find((p) => p.includes(s.club)), home = m[0] === s.club; out.push({ k: 'lg', r, id: home ? m[1] : m[0], home }); } return out; }
  const usual = (id) => (D.INFO[id] && D.INFO[id].st) || 'pkc'[hash(id) % 3];
  const HARD = 3.5; // «Сложно»: соперник играет сильнее своего рейтинга
  // Scout the most used route over the last five club matches, including neutral games.
  function read11(s) {
    const h=s.book11;
    if(s.nat || !h || h.club!==s.club || !Array.isArray(h.games)) return '';
    return ['mid','side','far'].find(k=>h.games.filter(x=>x===k).length>=3)||'';
  }
  // уважение соперника, 0…1: к лидеру и к тому, кто заметно сильнее, приезжают обороняться — моментов меньше, ничьих больше, как в жизни.
  // Начало сезона судим по прошлому: чемпиона боятся с первого тура
  function fear(s, id) { if (s.nat) return 0; const t = (s.tbl || {})[s.club] || [0, 0, 0], p0 = s.season > 1 && s.p9 ? (s.p9 === 1 ? 2 : s.p9 < 4 ? 1.7 : 1.4) : 1.4, ppg = (t[1] * 3 + t[2] + p0 * 5) / (t[0] + 5); return cl(cl((ppg - 1.4) / 0.8, 0, 1) * 0.75 + cl((power(s).all - strength(s, id)) / 9, 0, 0.6), 0, 1); }
  function opp(s, m) { const u = usual(m.id), x = rnd(s.seed, s.season, s.step, m.k, m.e || 0, ...(m.gr === undefined ? [] : [m.gr])), ex = 0.7 + sk(s, 'an') * 0.08; return { fear: fear(s, m.id), read11: read11(s), id: m.id, t: m.id, eu: m.k === 'eu' ? 1 : 0, ko: m.k === 'lg' || m.gr !== undefined ? 0 : 1, r: strength(s, m.id), usual: u, real: x < ex ? u : 'pkc'[Math.floor(x * 1000) % 3], dy: Math.round((rnd(s.seed, s.season, s.step, m.k, 'd1') + rnd(s.seed, s.season, s.step, m.k, 'd2') + rnd(s.seed, s.season, s.step, m.k, 'd3') - 1.5) * 50) / 10 + (foeMiss(s, m.id) ? 1 : 0) - (s.hd ? HARD : 0) - (s.hx || 0), db: derby(s.club, m.id) ? 1 : 0 }; }

  // ---------- матч: контратака бьёт прессинг, прессинг — контроль, контроль — контратаку ----------
  const BEATS = { c: 'p', p: 'k', k: 'c' }, TAC = { p: 'Прессинг', k: 'Контроль', c: 'Контратака' }, tacK = (me, he) => (BEATS[me] === he ? 1.08 : BEATS[he] === me ? 0.93 : 1);
  // готовые тактики: название, суть, стиль (бьёт и проигрывает как он), куда атакуем, темп (сколько моментов у обеих команд), насколько выше стоит команда
  const TKS = {
    wall: ['Глухая оборона', 'Все сзади, моментов почти нет', 'c', '', 0.74, -6], def: ['От обороны', 'Сначала не пропустить, потом атака', 'c', '', 0.87, -3], cnt: ['Контратака', 'Отобрали мяч и сразу вперёд', 'c', '', 1, 0], long: ['Длинные передачи', 'Заброс вперёд на быстрых крайних', 'c', 'side', 1.05, 0],
    ctrl: ['Контроль', 'Держим мяч и ждём ошибку', 'k', '', 1, 0], mid: ['Через центр', 'Короткий пас и проходы по центру', 'k', 'mid', 1, 1], wing: ['Через фланги', 'Идём краями и навешиваем', 'k', 'side', 1.03, 1],
    far: ['Дальние удары', 'Отбираем повыше и бьём издали', 'p', 'far', 1.04, 1], press: ['Прессинг', 'Не даём сопернику дышать', 'p', '', 1, 0], storm: ['Штурм', 'Все вперёд, сзади свободно', 'p', 'mid', 1.22, 5],
  }, TK0 = { p: 'press', k: 'ctrl', c: 'cnt' };
  const tkOf = (s) => (TKS[s.tk] && TKS[s.tk][2] === s.tac ? s.tk : TK0[s.tac] || 'cnt'), way = (s) => (s.nat ? '' : TKS[tkOf(s)][3]);
  // ---------- команда учит тактику ----------
  // s.tw = { тактика: знание 0…100 }. Растёт от матчей и тренировок, быстрее всего с планом «Тактика»; чужая понемногу забывается. 60 — обычный уровень без плюсов и минусов
  const TW0 = 60, twOf = (s, k = tkOf(s)) => { const v = s.tw && s.tw[k]; return v !== undefined ? v : k === (s.tw1 || tkOf(s)) ? TW0 : TKS[k][2] === TKS[s.tw1 || tkOf(s)][2] ? 48 : 38; }, twK = (s, k) => (s.nat ? 0 : cl((twOf(s, k) - TW0) / 40, -0.6, 1) * 0.05);
  function twUp(s, n, x = 1) { if (s.nat) return; if (!s.tw) { s.tw1 = tkOf(s); const o = {}; Object.keys(TKS).forEach((k) => { o[k] = twOf(s, k); }); s.tw = o; delete s.tw1; } const now9 = tkOf(s), T = s.tr === 'tac' ? 2.2 : 1; Object.keys(TKS).forEach((k) => { const v = s.tw[k], q = k === now9 ? 1 : TKS[k][2] === TKS[now9][2] ? 0.3 : 0; s.tw[k] = Math.round((q ? Math.min(100, v + Math.max(0.25, (100 - v) * 0.018) * n * T * q * (1 + sk(s, 'ta') * 0.08)) : Math.max(Math.min(v, 30), v - 0.25 * x * n)) * 10) / 10; }); }
  // новички и лето: часть наигранного теряется
  const twDn = (s, n) => { if (s.tw) Object.keys(s.tw).forEach((k) => { s.tw[k] = Math.round(Math.max(Math.min(s.tw[k], 30), s.tw[k] - n) * 10) / 10; }); };
  // L — идёт матч: меняем только на него, после свистка вернётся прежняя
  function setTk(s, k, L) { if (!TKS[k]) return false; if (L) { L.tk0 = L.tk0 || tkOf(s); L.tac = TKS[k][2]; } s.tk = k; s.tac = TKS[k][2]; return true; }
  // шансы подобраны по настоящим лигам: 2,7 гола за матч, фаворит выигрывает около 70%, а не всегда
  const soften = (d) => (d > 5 ? 5 + (d - 5) * 0.55 : d < -5 ? -5 + (d + 5) * 0.55 : d);
  const HAND = 0.95; // в моментах тренер сам выбирает лучший вариант, поэтому сами атаки чуть реже опасны
  const FA = 0.3;
  // Невидимые прибавки (экипировка, настроение, настрой, капитан) складываются с убывающей отдачей: каждая помогает, но все вместе дают не больше двух очков, а не шесть.
  // Лидера ждут: соперник, который его боится, выкладывается сильнее. Поэтому равный матч остаётся равным
  const BMAX = 2, plus9 = (s) => { const L = s.xi.map((i) => by(s, i)).filter(Boolean); return L.length ? avg(L.map((p) => (p.gb || 0) + moodK(p))) + morK(s.mor) + (s.cap && s.xi.includes(s.cap) ? 0.4 : 0) : 0; }, over9 = (s) => { const b = plus9(s); return b > 0 ? b - BMAX * (1 - Math.exp(-b / BMAX)) : 0; }, less = (v) => Math.pow(v, 0.62);
  // ---------- состав под тактику ----------
  // Команда, собранная под свою игру, сильнее своего рейтинга на два с лишним очка; чужая тактика отнимает до двух. Соперник играет по тем же правилам и выбирает тактику под своих
  const MM = () => (typeof CareerMoments !== 'undefined' ? CareerMoments : null), fitOf = (s, k = tkOf(s)) => { const M = MM(), sl = slots(s); return M ? M.fitT(s.xi.map((i, n) => [by(s, i), sl[n]]).filter((x) => x[0]), k) : 0; }, foeF = new Map();
  const fitFoe = (s, o) => { const M = MM(); if (!M) return 0; const q = [o.t, s.seed, s.season, s.step, o.real].join('|'); if (!foeF.has(q)) { if (foeF.size > 300) foeF.clear(); const X = foeXI(s, o.t, o.r).filter((x) => x[0]).map((x) => [W.P.get(x[0]), x[2]]); foeF.set(q, X.length ? Math.max(...Object.keys(TKS).filter((k) => TKS[k][2] === o.real).map((k) => M.fitT(X, k))) : 0); } return foeF.get(q); };
  const fitMe = (s, p, k = tkOf(s)) => { const M = MM(); return M ? M.fitP(p, k) : null; };
  // EASE — небольшая фора тренеру: при равных составах он побеждает на несколько процентов чаще компьютера
  const EASE = 1.1, fitK = (s, o) => { const M = MM(); return !M || s.nat ? [0, 0] : [M.fitR(fitOf(s)) + EASE, M.fitR(fitFoe(s, o) - 0.25)]; };
  function rates(s, o, home, tac) { const p0 = power(s), ft9 = fitK(s, o), c9 = (s.nat ? 0 : over9(s)) + (o.fear || 0) * 1.5 - ft9[0] + ft9[1], fr9 = foeAdd(s, o), p = { att: p0.att - c9 - fr9[1], def: p0.def - c9 - fr9[0] }, [m0, m1] = markK(s, o), [h0, h1] = LH ? LH.rate(s, o) : [1, 1], ch0 = CH && home === 1 ? CH.home(s) : 1, k0 = tacK(tac, o.real), k = k0 === 1 ? 1 : k0 + sk(s, 'ta') * 0.025, fh = 1 + bLv(s, 'fa') * 0.012, tr = s.tr === 'att' ? 1.06 : 1, td = s.tr === 'def' ? 0.94 : 1, tm = TKS[tkOf(s)][4] * (1 - FA * (o.fear || 0)), kt9 = twK(s), dy = o.dy || 0, db = o.db ? 0.6 : 1; return [cl(1.32 * Math.exp(soften((p.att - o.r) * db + dy) / 13) * less(k * tr * m0 * h0 * ch0 * fh) * (1 + kt9) * tm * (home === 2 ? 1.03 : home ? 1.12 : 0.94), 0.2, 3.6), cl(1.32 * Math.exp(-soften((p.def - o.r) * db + dy) / 13) * less(1 / k * td * m1 * h1 / fh) * (1 - kt9 * 0.8) * TKS[tkOf(s)][4] * (home === 2 ? 1 : home ? 0.92 : 1.1), 0.2, 3.6)]; }
  // счёт меняет игру: ведём крупно — бережём силы, к концу все устали и ошибаются чаще, а отстающий бросает вперёд всех
  const mood = (x, y, min) => { const d = x - y; const l = cl((min - 55) / 25, 0, 1); return d > 2 ? 0.5 : d === 2 ? 0.75 : d === 1 ? 0.95 - l * 0.05 : d === 0 ? 1 + l * 0.05 : d === -1 ? 1.1 + l * 0.35 : d === -2 ? 1.08 + l * 0.42 : 0.9 + l * 0.2; };
  // матч двух чужих команд по тем же правилам, отрезками по десять минут; день у команды бывает хороший и плохой
  function duel(d, r) { const q = soften(d + (r() + r() + r() - 1.5) * 5), a = 1.68 * Math.exp(q / 13), b = 1.38 * Math.exp(-q / 13); let x = 0, y = 0; for (let t = 0; t < 9; t++) { const u = pois(a / 9 * mood(x, y, t * 10), r), v = pois(b / 9 * mood(y, x, t * 10), r); x += u; y += v; } return [x, y]; }
  const live = (s, m) => ({ sim11: !s.nat && typeof CareerField!=='undefined' && typeof CareerMoments!=='undefined' ? 1 : 0, min: 0, sc: [0, 0], bs: bench(s), tac: s.tac, subs: 0, call: null, left: 0, calls: 4 + (sk(s, 'an') > 1 ? 1 : 0), ev: [], cn: [0, 0], home: m.home });
  // штрафной и пенальти: шанс бьющего и трое, из кого выбрать; сами моменты — в careermoments.js
  const pieceK = (L, o, p) => { const d = eff(p) - o.r; return L.pen ? cl(0.74 + d * 0.008 + ({ FW: 0.05, MF: 0.02 }[p.p] || -0.07), 0.45, 0.88) : cl(0.15 + d * 0.007 + ({ MF: 0.05, FW: 0.03 }[p.p] || -0.02) + (hash(String(p.k || p.t)) % 6) * 0.026, 0.04, 0.42); };
  const takers = (s, L, o) => s.xi.map((i) => by(s, i)).filter((p) => p && p.p !== 'GK' && !out(p) && !(L.bn || []).concat(L.dn || []).includes(p.i)).sort((a, b) => pieceK(L, o, b) - pieceK(L, o, a)).slice(0, 7).map((p, i) => [p, i]).sort((x, y) => (x[1] < 2 ? x[1] : x[0].h + 10) - (y[1] < 2 ? y[1] : y[0].h + 10)).slice(0, 3).map(([p]) => p); // двое лучших и самый грустный из остальных: ему гол нужнее
  // тренер соперника: после перерыва выпускает свежих, а если проигрывает — может сменить тактику
  function foeCoach(s, L, o, r) {
    if (L.min < 55 || L.min > 88) return; const fx = L.fx = L.fx || [], nw = L.nw = L.nw || [];
    if (!L.fr && L.min > 57 && L.sc[1] < L.sc[0] && r() < 0.07) { L.fr = o.real = 'pkc'.replace(o.real, '')[r() < 0.5 ? 0 : 1]; nw.push([L.min, `Соперник сменил тактику: ${TAC[L.fr].toLowerCase()}`]); return; }
    if (fx.length > 3 || r() > (L.min < 74 ? 0.1 : 0.15)) return; const X = foeXI(s, o.id, o.r), st = star(s, o), G = L.ev.filter((e) => e.k === 'goal' && e.side).map((e) => e.f), used = X.map((x) => x[0]).concat(fx.map((q) => q.k));
    const ms = foeMiss(s, o.id), B = keysOf(s, o.id).map((k) => W.P.get(k)).filter((p) => p && p.p !== 'GK' && !p.ln && !used.includes(p.k) && !(ms && ms.k === p.k)).sort((a, b) => nowR(s, b) - nowR(s, a)), C = X.map((x, i) => i).filter((i) => i && X[i][0] && !G.includes(i) && !(st && st.i === i) && !fx.some((q) => q.o === i) && !(L.fb || []).includes(i) && B.some((p) => p.p === X[i][2])); if (!C.length) return;
    const i = C[Math.floor(r() * C.length)], p = B.find((x) => x.p === X[i][2]); fx.push({ o: i, k: p.k, m: L.min }); nw.push([L.min, `Замена у соперника: ${sn(p.t)} вместо ${X[i][1]}`]);
  }
  // кто у соперника на этом месте на такой-то минуте
  function foeAt(s, o, L, i, min = 99) { const q = ((L && L.fx) || []).find((x) => x.o === i && x.m <= min), p = q && W.P.get(q.k); return p ? [p.k, sn(p.t), p.p, 0, 0, nowR(s, p)] : foeXI(s, o.id, o.r)[i]; }
  // добавленное время: к 45-й и 90-й минуте; карточки, травмы и замены его удлиняют
  const addOf = (L, r) => { const i = L.min === 45 ? 0 : L.min === 90 ? 1 : -1; if (i < 0) return 0; L.ad = L.ad || [0, 0]; return L.ad[i] || (L.ad[i] = i ? cl(2 + Math.round(((L.subs | 0) + (L.cd || []).length) * 0.25 + r() * 2), 2, 8) : 1 + Math.floor(r() * 3)); }, minT = (e) => `${e.min}${e.ad ? `+${e.ad}` : ''}`;
  // кого уже нет на поле: удалённые и травмированные, которых некем заменить
  const offL = (L) => (L.bn || []).concat(L.dn || []);
  // жёлтая; вторая — удаление. Возвращает 'y' или 'r'
  function book(s, L, id, red) {
    const p = by(s, id); L.cd = L.cd || []; const two = L.cd.some((c) => !c[1] && c[2] === id), k = red || two ? 'r' : 'y'; L.cd.push([L.min, 0, id, k, two ? 1 : 0]); if (k === 'r') { (L.bn = L.bn || []).push(id); (L.mo2 = L.mo2 || {})[id] = L.min; }
    if (p) (L.nw = L.nw || []).push([L.min, k === 'r' ? `${two ? 'Вторая жёлтая' : 'Красная карточка'}: ${sn(p.t)} удалён, нас ${11 - offL(L).length}` : `Жёлтая карточка: ${sn(p.t)}`, k, id]); return k;
  }
  // травмы: что случилось, сколько матчей пропустит (от, до), лёгкая ли — с лёгкой можно терпеть
  const INJ = [['ушиб голени', 0, 1, 1], ['свело икру', 0, 0, 1], ['рассекли бровь', 0, 0, 1], ['отбили колено', 0, 2, 1], ['потянул пах', 1, 3, 1], ['удар по рёбрам', 0, 1, 1], ['подвернул голеностоп', 1, 4, 1], ['прихватило спину', 1, 2, 1], ['сотрясение', 1, 2, 0], ['надрыв задней мышцы бедра', 3, 6, 0], ['растяжение связок колена', 4, 7, 0], ['перелом пальца на ноге', 3, 5, 0], ['травма плеча', 2, 5, 0], ['разрыв связок голеностопа', 6, 10, 0], ['перелом ключицы', 5, 9, 0], ['травма ахилла', 7, 12, 0]];
  // тренер решил: пусть терпит. Может обойтись, а может стать хуже
  function endure(s, L, id, r = R) { const q = (L.hq || []).find((x) => x.i === id), p = by(s, id); if (!q || !q.lt || !p) return null; L.hq = L.hq.filter((x) => x !== q); const bad = r() < 0.3 + (p.f < 65 ? 0.15 : 0) - bLv(s, 'me') * 0.03; if (bad) { const n = q.n + 2 + Math.floor(r() * 3); (L.ih = L.ih || []).push([id, n, q.t]); } else if (q.n) (L.ih = L.ih || []).push([id, Math.max(0, q.n - 1), q.t]); p.f = cl(p.f - 8, 30, 100); p.h = cl(p.h + (bad ? -8 : 4), 0, 100); (L.pm = L.pm || {})[id] = ((L.pm || {})[id] || 0) + (bad ? -0.3 : 0.15); return bad ? 0 : 1; }
  // промотка: травмы, по которым тренер ещё не решил, решает помощник
  function patch9(s, L, r = R) { (L.hq || []).slice().forEach((q) => { const p = by(s, q.i); if (!p) return; if (q.lt && r() < 0.6 && endure(s, L, q.i, r) !== null) return; const l = slots(s)[s.xi.indexOf(q.i)], b = (L.subs | 0) < 5 && s.sq.filter((x) => bnL(s, L).includes(x.i) && !s.xi.includes(x.i) && !out(x) && !(L.off || []).includes(x.i) && fits(x, l)).sort((x, y) => eff(y) - eff(x))[0]; if (!b || !sub(s, L, q.i, b.i)) noSub(L, q.i); }); L.hq = []; }
  const noSub = (L, id) => { const q = (L.hq || []).find((x) => x.i === id); if (!q) return; L.hq = L.hq.filter((x) => x !== q); if (q.lt) { if (q.n) (L.ih = L.ih || []).push([id, q.n, q.t]); (L.dn = L.dn || []).push(id); (L.mo2 = L.mo2 || {})[id] = L.min; } };
  // место удалённого можно закрыть: игрок с поля встаёт туда, дыра переходит на его место
  function cover(s, L, gone_, id) { const a = s.xi.indexOf(gone_), b = s.xi.indexOf(id); if (a < 0 || b < 0 || !offL(L).includes(gone_) || offL(L).includes(id)) return false; const sl = slots(s), p = by(s, id); if ((sl[a] === 'GK') !== (p.p === 'GK')) return false; L.xi0 = L.xi0 || s.xi.slice(); s.xi[a] = id; s.xi[b] = gone_; return true; }
  // замена с закрытием дыры: id уходит, to выходит на место удалённого
  function coverSub(s, L, gone_, id, to) { const p = by(s, id), q = by(s, to); if (!p || !q || !offL(L).includes(gone_) || offL(L).includes(id)) return false; const a = s.xi.indexOf(gone_), sl = slots(s)[a]; if ((sl === 'GK') !== (q.p === 'GK') || (p.p === 'GK' && sl !== 'GK')) return false; if (!sub(s, L, id, to)) return false; return cover(s, L, gone_, to); }
  // совет помощника: кого снять и кого выпустить на пустое место
  function holeTip(s, L) { const G = (L.bn || []).concat((L.dn || []).filter((i) => !(L.hq || []).some((q) => q.i === i))).filter((i) => s.xi.includes(i)), cd = codes(s), sl = slots(s); if (!G.length) return null; const W9 = { GK: 9, DF: 3, MF: 1.6, FW: 0 }, g = G.sort((a, b) => W9[sl[s.xi.indexOf(b)]] - W9[sl[s.xi.indexOf(a)]])[0], a = s.xi.indexOf(g); if (sl[a] === 'FW') return null;
    const F = s.xi.map((id, i) => [by(s, id), sl[i]]).filter(([p, l]) => p && l !== 'GK' && !offL(L).includes(p.i) && W9[l] < W9[sl[a]]).sort((x, y) => W9[x[1]] - W9[y[1]] || eff(x[0]) - eff(y[0])), out9 = F[0] && F[0][0]; if (!out9) return null;
    const Q = (L.subs | 0) < 5 ? s.sq.filter((p) => bnL(s, L).includes(p.i) && !s.xi.includes(p.i) && !out(p) && !(L.off || []).includes(p.i) && (p.p === 'GK') === (sl[a] === 'GK') && off(p, cd[a]) < 4).sort((x, y) => eff(y) - off(y, cd[a]) - eff(x) + off(x, cd[a])) : [], mv = sl[a] === 'GK' ? null : F.map((x) => x[0]).filter((p) => off(p, cd[a]) < 3)[0]; return Q[0] ? { g, id: out9.i, to: Q[0].i, c: cd[a] } : mv ? { g, id: mv.i, to: 0, c: cd[a] } : null; }
  // где дыра, там и больно: без защитника чаще пропускаем, без нападающего реже забиваем
  function holes(s, L) { let a = 1, b = 1; const sl = slots(s); offL(L).forEach((id) => { const l = sl[s.xi.indexOf(id)] || 'MF', k = { GK: [0.8, 2.6], DF: [0.78, 1.5], MF: [0.72, 1.28], FW: [0.62, 1.14] }[l]; a *= k[0]; b *= k[1]; }); return [a, b]; }
  // карточки обеих команд и наши травмы по ходу матча
  function incid(s, L, o, r) {
    const cd = L.cd = L.cd || [], nw = L.nw = L.nw || [], W0 = { DF: 5, MF: 5, FW: 2, GK: 0.3 }, pick = (A, w) => { let u = r() * A.reduce((q, x) => q + w(x), 0); return A.find((x) => (u -= w(x)) <= 0) || A[0]; }, late = 0.6 + L.min / 90 * 0.8;
    if (r() < 1.9 / 90 * late * (L.tac === 'p' ? 1.2 : 1) * (L.left > 0 && L.ck ? L.ck[2] : 1) * (o.db ? 1.3 : 1)) { const X = s.xi.map((i) => by(s, i)).filter((p) => p && !offL(L).includes(p.i)), p = pick(X, (x) => W0[x.p] * (cd.some((c) => !c[1] && c[2] === x.i) ? (L.cy ? 0.05 : 0.3) : 1)); if (p) book(s, L, p.i, r() < 0.016); }
    if (r() < 1.9 / 90 * late * (o.real === 'p' ? 1.2 : 1) * (o.db ? 1.3 : 1)) { const F = foeXI(s, o.id, o.r).map((x, i) => [i, x[2]]).filter(([i]) => !(L.fb || []).includes(i)), x = pick(F, (q) => W0[q[1]] * (cd.some((c) => c[1] && c[2] === q[0]) ? 0.3 : 1)); if (x) { const i = x[0], two = cd.some((c) => c[1] && c[2] === i), red = two || r() < 0.016, n = foeAt(s, o, L, i, L.min)[1]; cd.push([L.min, 1, i, red ? 'r' : 'y', two ? 1 : 0]); if (red) (L.fb = L.fb || []).push(i); nw.push([L.min, red ? `${two ? 'Вторая жёлтая' : 'Красная карточка'} у соперника: ${n}. Их ${11 - L.fb.length}` : `Жёлтая у соперника: ${n}`, red ? 'fr' : 'fy']); } }
    if (s.nat || r() >= 0.021 / 90 * 11 * 2.6) return; /* общий бросок на команду, дальше — кто именно */ if (s.sq.filter((p) => p.inj > 0).length + (L.ih || []).length >= 4) return; const me = 1 - bLv(s, 'me') * 0.11;
    for (const id of [s.xi[Math.floor(r() * s.xi.length)]]) { const p = by(s, id); if (!p || offL(L).includes(id) || (L.ih || []).some((q) => q[0] === id)) continue; if (r() >= (p.f < 60 ? 2.6 : p.f < 72 ? 1.5 : 1) * me / 2.6) continue;
      const [nm, a9, b9, lt] = INJ[Math.floor(r() * INJ.length)], n = Math.max(lt ? 0 : 1, a9 + Math.floor(r() * (b9 - a9 + 1)) - Math.floor(bLv(s, 'me') / 2)), l = slots(s)[s.xi.indexOf(id)], c = codes(s)[s.xi.indexOf(id)], q = s.sq.filter((x) => bnL(s, L).includes(x.i) && !s.xi.includes(x.i) && !out(x) && !(L.off || []).includes(x.i) && (x.p === 'GK') === (p.p === 'GK')).sort((a, b) => (fits(b, l) ? 20 : 0) + eff(b) - off(b, c) - (fits(a, l) ? 20 : 0) - eff(a) + off(a, c))[0]; if (p.p === 'GK' && (!q || (L.subs | 0) >= 5)) continue; /* без вратаря не остаёмся */
      if (L.hand) { (L.hq = L.hq || []).push({ i: id, n, t: nm, lt, m: L.min }); if (!lt) { (L.ih = L.ih || []).push([id, n, nm]); (L.dn = L.dn || []).push(id); (L.mo2 = L.mo2 || {})[id] = L.min; } nw.push([L.min, `${sn(p.t)}: ${nm}`, 'inj', id]); break; } /* смотрим матч сами: решает тренер */
      if (lt && p.p !== 'GK' && r() < 0.6) { nw.push([L.min, `${sn(p.t)}: ${nm}, но играет дальше`, '', id]); break; } (L.ih = L.ih || []).push([id, n, nm]); if (q && sub(s, L, id, q.i)) nw.push([L.min, `${sn(p.t)}: ${nm}. Вышел ${sn(q.t)}`, 'inj', id]); else { (L.dn = L.dn || []).push(id); (L.mo2 = L.mo2 || {})[id] = L.min; nw.push([L.min, `${sn(p.t)}: ${nm}. Замен нет, нас ${11 - offL(L).length}`, 'inj', id]); } break; }
  }
  // ---------- кубки: ничья → дополнительное время (в Кубке лиги сразу) → пенальти ----------
  const endOf = (L) => (L.et ? 120 : 90);
  // нужен ли победитель при таком счёте: в ответном матче считаем сумму двух
  function koNeed(s, m, sc) {
    if (s.nat) return !!s.T.br && sc[0] === sc[1]; if (!['eu', 'cu', 'lc', 'sc'].includes(m.k) || m.gr !== undefined) return false;
    if (m.k === 'eu' && s.euro.v === 2) { const e = s.euro, K = e.k[e.stage] || []; if (!e.ko || (e.stage < 4 && K.length < 1)) return false; return K.concat([sc]).reduce((a, q) => a + q[0] - q[1], 0) === 0; } return sc[0] === sc[1];
  }
  // что дальше: '' играем, 'et' дополнительное время, 'pk' пенальти, 'over' конец
  const phase = (s, m, L) => (L.min < endOf(L) ? '' : !koNeed(s, m, L.sc) || (L.pk && L.pk.w !== undefined) ? 'over' : !L.et && m.k !== 'lc' && m.k !== 'sc' ? 'et' : 'pk');
  const goET = (L) => { L.et = 1; L.fat = (L.fat || 0) + 7; };
  // решена ли серия: по пять ударов, дальше до первого промаха. a, b — удары [кто, забил]
  function pkEnd(K) { const g = (A) => A.filter((x) => x[1]).length, x = g(K.a), y = g(K.b), n = K.a.length, k = K.b.length; if (n <= 5 && k <= 5 ? x > y + 5 - k || y > x + 5 - n || (n === 5 && k === 5 && x !== y) : n === k && x !== y) K.w = x > y ? 1 : 0; return K.w; }
  function pkSim(d, r, K = { a: [], b: [] }) { const p = cl(0.76 + d * 0.006, 0.62, 0.88), q = cl(0.76 - d * 0.006, 0.62, 0.88); for (let n = 0; n < 60 && pkEnd(K) === undefined; n++) (K.a.length <= K.b.length ? K.a : K.b).push([0, r() < (K.a.length <= K.b.length ? p : q) ? 1 : 0]); if (K.w === undefined) { K.a.push([0, 1]); K.b.push([0, 0]); K.w = 1; } return K; }
  const pkSc = (L0, d, r) => { const K = pkSim(d, r, (L0 && L0.pk) || undefined); return [K.a.filter((x) => x[1]).length, K.b.filter((x) => x[1]).length]; };
  function tick(s, L, o, r = R) { // одна минута; go — вперёд, hold — держим счёт
    if (L.min >= endOf(L)) return [];
    if(!s.nat){
      const k=way(s) || 'auto';
      const counts=L.minutes11 || (L.minutes11={});
      counts[k]=(counts[k]||0)+1;
    }
    if (L.fr) o.real = L.fr; foeCoach(s, L, o, r); const [a0, b0] = rates(s, o, L.home, L.tac), a = !L.sim11 && L.mo && !L.et ? Math.max(a0 * 0.28, a0 - 1.3) : a0, b = !L.sim11 && L.mo && !L.et ? Math.max(b0 * 0.55, b0 - 0.4) : b0, /* часть голов приходит из решающих моментов */ go = L.left > 0 ? L.call : null, ck = go ? L.ck || (go === 'go' ? [1.7, 1.35] : go === 'hold' ? [0.5, 0.45] : [1, 1]) : [1, 1], ek = L.ek && L.ek[2] > 0 ? L.ek : [1, 1, 0], late = (L.min >= 60 && L.subs ? 1 + Math.min(3, L.subs) * 0.035 : 1) * (L.bo > 0 ? 1 + L.bk : 1) * (L.s0 > 0 ? 1 + L.sk : 1), out = [];
    /* слова, команды и замены вместе: каждая помогает, но втроём они не превращают равный матч в разгром */ const SQ = 0.5, sq = (v) => (v > 1 ? Math.pow(v, SQ) : v), sq1 = (v) => (v < 1 ? Math.pow(v, SQ) : v), ka = sq(ck[0] * ek[0] * late), kb = sq1(ck[1] * ek[1] / late) * (1 + Math.min(3, (L.fx || []).length) * 0.02); L.min++; if (L.left > 0) L.left--; if (L.bo > 0) L.bo--; if (L.s0 > 0) L.s0--; if (ek[2]) L.ek[2]--;
    const mn = () => L.min, one = (side, l, add) => { const x = r(); if (x < l) { L.sc[side]++; const cn = r() < 0.16, who = side ? null : scorer(s, r, cn ? 2 : 0, offL(L)), g = { k: 'goal', side, min: mn(), who }; if (cn) g.cn = 1; if (!side && r() < 0.72) { const as = scorer(s, r, 1, offL(L)); if (as !== who) g.as = as; } if (side) g.f = foeGoal(s, o, r, L.fb); out.push(g); } else if (x < l * 2.4 + 0.026 * (add ? add * 0.8 : 1)) { const cn = r() < 0.18, k = r() < 0.5 ? 'save' : 'miss', e = { k, side, min: mn(), who: side ? null : scorer(s, r, cn ? 2 : 0, offL(L)) }; if (cn) e.cn = 1; else if (r() < (k === 'save' ? 0.55 : 0.2)) e.c1 = 1; /* отбил за линию — угловой */ out.push(e); } };
    const n1 = (L.fb || []).length, add = addOf(L, r), cv = (0.78 + L.min / 90 * 0.3) * (add ? 1 + add * 0.8 : 1) / 90, A = a * ka * mood(L.sc[0], L.sc[1], L.min) * cv * holes(s, L)[0] * Math.pow(1.3, n1), B = b * kb * mood(L.sc[1], L.sc[0], L.min) * cv * Math.pow(0.7, n1) * holes(s, L)[1]; if(L.sim11 && typeof CareerField!=='undefined'){
      out.push(...CareerField.minute(CareerEng,CareerMoments,s,L,o,r,A/cv*(L.hand?HAND:1),B/cv,go,!!L.hand,add));
      const F9 = L.field11; if (F9 && F9.pen) { const k = F9.pen.sd ? 'opn' : 'pen'; (L.nw = L.nw || []).push([L.min, F9.pen.sd ? 'Судья указал на точку: пенальти в наши ворота' : 'Пенальти! Соперник сфолил в своей штрафной', '']); L.mo = [[L.min, k]]; if (!L.hand) { const M = MM(); while (M.due(L)) { const e = M.auto(s, L, o, r); if (e) { L.ev.pop(); out.push(e); } else break; } } }
    }else{one(0, A, add); one(1, B, add);} if (add) out.forEach((e) => { e.ad = 1 + Math.floor(r() * add); }); L.cn = L.cn || [0, 0]; out.forEach((e) => { if (e.cn || e.c1) L.cn[e.side]++; }); out.sort((x, y) => (x.ad || 0) - (y.ad || 0)); L.ev.push(...out); incid(s, L, o, r); return out;
  }
  // замена во время матча: до пяти; вышедший играет до конца, после матча состав возвращается
  function sub(s, L, from, to) { const i = s.xi.indexOf(from), p = by(s, to), hurt9 = (L.hq || []).find((q) => q.i === from); if (i < 0 || !bnL(s, L).includes(to) || (offL(L).includes(from) && !hurt9) || !p || out(p) || s.xi.includes(to) || (L.subs | 0) >= 5 || (L.off || []).includes(to)) return false; L.xi0 = L.xi0 || s.xi.slice(); L.off = L.off || []; L.off.push(from); (L.mo2 = L.mo2 || {})[from] = L.min; (L.mi = L.mi || {})[to] = Math.max(1, L.min); if (hurt9) { if (hurt9.lt && hurt9.n) (L.ih = L.ih || []).push([from, hurt9.n, hurt9.t]); L.hq = L.hq.filter((q) => q !== hurt9); L.dn = (L.dn || []).filter((q) => q !== from); } s.xi[i] = to; L.subs = (L.subs | 0) + 1; return true; }
  // помощник ведёт матч, когда его не смотрят: меняет уставших и слабо сыгравших, как в жизни — трое-пятеро за матч
  function helper(s, L, r = R) { if (L.min < 58 || (L.subs | 0) >= 5 || r() > (L.min < 76 ? 0.13 : 0.2)) return; const sl = slots(s), cd = codes(s), gone_ = L.off || [], big = Math.abs(L.sc[0] - L.sc[1]) > 1; let best = null; s.xi.forEach((id, i) => { if (!i) return; const p = by(s, id); if (!p || (L.mi || {})[id] || offL(L).includes(id)) return; const q = s.sq.filter((x) => bnL(s, L).includes(x.i) && !s.xi.includes(x.i) && !gone_.includes(x.i) && !out(x) && x.p !== 'GK' && fits(x, sl[i])).sort((a, b) => eff(b) - off(b, cd[i]) + (big && ageOf(s, b) < 22 ? 5 : 0) - eff(a) + off(a, cd[i]) - (big && ageOf(s, a) < 22 ? 5 : 0))[0]; if (!q) return; const v = (100 - p.f) * 0.22 + eff(q) - eff(p) + (big ? 5 : 0) + r() * 4; if (v > 2 && (!best || v > best[0])) best = [v, id, q.i]; }); if (best) sub(s, L, best[1], best[2]); }
  // весь матч без экрана: быстрый счёт и промотка
  function fast(s, r = R) { if (!s.nat) arrive(s, r); const m = next(s); if (!m) return null; const o = opp(s, m), L = live(s, m); while (['', 'et'].includes(phase(s, m, L))) { if (L.min >= endOf(L)) goET(L); helper(s, L, r); tick(s, L, o, r); } return finish(s, m, o, L.sc, L.ev.filter((x) => x.k === 'goal' && !x.side).map((x) => x.who), 'sim', r, L); }
  // сколько матча провёл игрок: 1 — все девяносто минут
  const share = (L0, id, r) => { if (!L0) return 1; const i = (L0.mi || {})[id], o = (L0.mo2 || {})[id]; return cl(((o === undefined ? 90 : o) - (i || 0)) / 90, 0.05, 1); };
  // перерыв: слова работают, только если подходят к счёту. d — сила соперника минус наша
  const TALKS = { cheer: 'Подбодрить', push: 'Потребовать больше', calm: 'Спокойно, всё идёт хорошо' };
  function talk(s, L, o, w) { const x = L.sc[0] - L.sc[1], d = o.r - power(s).all, ok = w === 'cheer' ? x < 0 || (x === 0 && d > 1) : w === 'push' ? x <= 0 && d <= 1 : x > 0; L.tk = 1; L.bk = ok ? 0.1 + sk(s, 'mo') * 0.03 : -0.07; L.bo = 25; return ok; }
  function scorer(s, r, pass, not = []) { const w = [], sl = slots(s), pw9 = power(s).all; s.xi.forEach((id, i) => { const p = by(s, id), k = (pass === 2 ? { GK: 0, DF: 4, MF: 2, FW: 6 } /* головой с углового забивают и защитники */ : pass ? { GK: 0, DF: 2, MF: 6, FW: 4 } : { GK: 0, DF: 1, MF: 3, FW: 7 })[sl[i]]; if (p && !not.includes(id)) for (let q = 0; q < k * (p.r > pw9 + 2 ? 1.5 : 1); q++) w.push(id); }); return w[Math.floor(r() * w.length)] || 0; }
  const pois = (l, r) => { let k = 0, p = Math.exp(-l), q = p; const u = r(); while (u > q && k < 8) { k++; p *= l / k; q += p; } return k; };

  // ---------- зарплаты, тыс. € в неделю ----------
  // wageR — сколько игрок такой силы получает на рынке. wageK — какую долю рынка платит клуб: у Барселоны больше, у Черноморца меньше
  // Суммы близки к настоящим: у Мбаппе и Холанда сотни тысяч в неделю. Возрастным звёздам платят и за имя
  const WS = 4, topR = (r) => (r > 88 ? 88 + (r - 88) * 0.5 : r), wageR = (r, a) => 60 * WS * Math.exp((topR(r + oldV(r, a) * 0.6) - 80) * 0.18) * (a <= 19 ? 0.55 : a <= 21 ? 0.75 : a <= 23 ? 0.9 : a >= 30 ? 1.05 : 1), wkC = new Map();
  function wageK(c) { if (wkC.has(c)) return wkC.get(c); const w = W.C.get(c), L = w ? w.ks.map((k) => W.P.get(k)).filter(Boolean).sort((a, b) => b.r - a.r).slice(0, 26) : [], m = L.reduce((a, p) => a + wageR(p.r, 2026 - (p.y || 2000)), 0), v = m && w.w ? cl(w.w * 0.05 * WS / 52 / m, w.lg ? 0.05 : 0.4, 0.8) : 0.2; /* вне наших лиг (Аравия, США) платят щедрее, чем стоит состав */ wkC.set(c, v); return v; }
  const n1 = (v) => (v < 1 ? Math.max(0.1, Math.round(v * 10) / 10) : v < 10 ? Math.round(v * 2) / 2 : v < 100 ? Math.round(v) : Math.round(v / 5) * 5);
  // сколько получает наш игрок. wg — о чём договорились; без записи — по силе и клубу. За арендованного платим половину
  const wageOf = (s, p) => (p.lo ? 0 : p.wg !== undefined ? p.wg : n1(wageR(p.r, ageOf(s, p)) * wageK(s.club) * (p.ln ? 0.5 : 1)));
  const bill = (s) => Math.round(s.sq.reduce((a, p) => a + wageOf(s, p), 0) * 10) / 10, billIn = (s) => (s.tg || []).reduce((a, x) => a + (x.p ? wageOf(s, x.p) : x.o ? -wageOf(s, by(s, x.i) || { lo: 1 }) : 0), 0);
  // Тысячи евро в неделю. Надбавка остаётся в клубе и не переезжает с тренером.
  const backing = s => cl(Number(s.clubBacking?.[s.club]) || 0, 0, 80);
  function seasonRaise(s, m) {
    if (m.down || m.fired) return 0;
    const leagueBonus = m.champ ? 12 : m.up ? 10 : m.p <= 3 ? 7 : m.ok ? 4 : 0;
    return Math.min(80 - backing(s), leagueBonus + (s.euro?.won ? 6 : 0) + (s.lc?.won ? 2 : 0));
  }
  // рост клуба: s.cg[клуб] — во сколько раз он стал больше своего старта. Копится по итогам сезона: маленький растёт быстро, гранд почти нет.
  // Множит доходы и лимит зарплат, понемногу поднимает имя клуба. Стройка дорожает от старта, а не от роста
  const clubX = (s, c = s.club) => (s && s.cg && s.cg[c]) || 1, baseRev = (s) => { const w = W.C.get(s.club).w * 0.075 * WS / 52; return Math.max(s.club === 'Шахтёр' ? 500 : 1, w) * 52 / 0.6; };
  function growBy(s, m) {
    const e = s.euro, x = (m.champ ? 0.3 : m.up ? 0.3 : m.first ? 0.2 : m.p <= 3 ? 0.18 : m.ok ? 0.09 : !m.down && m.p < ((s.hist[s.hist.length - 2] || [])[1] || 0) ? 0.04 : -0.04) - (m.down ? 0.12 : 0) + (s.cup && s.cup.won ? 0.05 : 0) + (e ? (e.won ? 0.2 : e.ko || e.stage ? 0.1 : 0.05) : 0);
    const small = Math.pow(cl(1 - Math.log(Math.max(1, baseRev(s) * clubX(s) / 4000)) / 4.3, 0.05, 1), 1.3); /* 4 млн оборота — полный рост, 40 млн — треть, 300 млн — почти ничего */ return x > 0 ? x * small : x * (clubX(s) > 1 ? 1 : 0.4);
  }
  function growYear(s, m) { const a = clubX(s), b = Math.round(cl(a * (1 + growBy(s, m)), 0.8, 30) * 100) / 100; if (b !== a) s.cg = { ...s.cg, [s.club]: b }; return b / a - 1; }
  const WCAP = 0.8, AGF = 0.07; // лимит зарплат от правления и доля агента с перехода (платит касса клуба)
  function wageCap(s) {
    const base = W.C.get(s.club).w * 0.075 * WS / 52;
    const revenue = Math.max(1, inc(s) / Math.max(1, income(s.club, 0, s)));
    const fund = s.club === 'Шахтёр' ? Math.max(500 * revenue, base * revenue + 1) : base * revenue;
    const cap = fund * WCAP * clubX(s) * (1 + (s.wx || 0)) + (s.club === 'Шахтёр' ? 0 : 1);
    return Math.max(n1(cap * (1 + backing(s) / 100)) + (s.wa || 0), s.wfl || 0);
  }
  // ---------- касса клуба, как в менеджерах ----------
  // s.cash — деньги клуба (тыс. €): сюда идут билеты, ТВ, спонсоры и призовые, отсюда зарплаты, штаб и содержание. s.bud — трансферный бюджет:
  // его выделяет правление из кассы летом и зимой. s.fL и s.fP — что пришло и ушло в этом и прошлом сезоне
  const rk = (s) => inc(s) / Math.max(1, income(s.club, 0, s)), rev0 = (s) => baseRev(s) * clubX(s), rev = (s) => Math.round(rev0(s) * rk(s) * (1 + backing(s) / 200) * Math.pow(fanK(s), 0.3)), revK = (s) => rev(s) / Math.max(1, inc(s));
  const kassa = (s) => { if (s.cash === undefined) { s.cash = nice(rev0(s) * 0.2); s.fL = {}; } return s.cash; }, fin = (s, k, $) => { if (s.nat || !$) return; kassa(s); s.cash = Math.round(s.cash + $); s.fL = s.fL || {}; s.fL[k] = Math.round((s.fL[k] || 0) + $); if (s.mo && MOK[k] !== undefined) s.mo[MOK[k]] = Math.round((s.mo[MOK[k]] || 0) + $); };
  // итоги месяца: [месяц, доходы, зарплаты со штабом, содержание]. s.mo копится, закрытые лежат в s.mp (последние шесть)
  const MOK = { tk: 1, tv: 1, cm: 1, sp: 1, pz: 1, wg: 2, st: 2, ag: 2, op: 3 }, MOI = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'], moSum = (x) => (x[1] || 0) + (x[2] || 0) + (x[3] || 0);
  function month(s) { if (s.nat) return null; const k = new Date(now(s)).getUTCMonth(); if (!s.mo) { s.mo = [k, 0, 0, 0]; return null; } if (s.mo[0] === k) return null; const x = s.mo; s.mo = [k, 0, 0, 0]; if (!x[1] && !x[2]) return null;
    // месяц в минус, а зарплаты в лимите: правление ужимает содержание (не больше чем на 80%), чтобы клуб жил по средствам. Раздул зарплаты сверх лимита — помощи нет
    if (moSum(x) < 0 && bill(s) <= wageCap(s) * 1.01) { const v = Math.round(Math.min(-x[3] * 0.8, -moSum(x) - (x[2] || 0) * 0.02)); if (v > 0) { x[3] += v; s.cash += v; s.fL = s.fL || {}; s.fL.op = (s.fL.op || 0) + v; } }
    s.mp = [x].concat(s.mp || []).slice(0, 6); return x; }
  // маленькому клубу база и стадион обходятся дешевле: 12% оборота против 30% у гранда
  const OPX = 0.3, opx = (s) => 0.12 + (OPX - 0.12) * cl(Math.log(Math.max(1, rev(s) / 4000)) / 2.4, 0, 1) + Object.values(s.up || {}).reduce((a, b) => a + b, 0) * 0.0025 /* каждую постройку надо содержать */, stash = (s) => bill(s) * 10; // содержание стадиона и базы — доля оборота; запас на десять недель зарплат правление не трогает
  // успех тоже стоит денег: треть призовых уходит премиями команде. Трансферный бюджет не копится годами: летом половину лишнего правление возвращает в кассу,
  // а из полной кассы владелец забирает прибыль. Хочешь дорогого новичка — продай своего
  const PZB = 0.35, BUDK = 0.38, CASK = 0.5, SALE = (s) => (s.nat ? 1 : cl(0.6 + (s.tru - 50) / 200, 0.5, 0.8));
  function skim(s) { const q = rev(s), a = nice(Math.max(0, s.bud - q * BUDK) * 0.5), c = nice(Math.max(0, kassa(s) + a - stash(s) - q * CASK) * 0.7); if (a > q * 0.03) { s.bud -= a; fin(s, 'tb', a); } if (c > q * 0.03) fin(s, 'dv', -c); if (a > q * 0.03 || c > q * 0.03) say(s, 'board', `${a > q * 0.03 ? `Правление вернуло в кассу ${mon(a)} неистраченного трансферного бюджета. ` : ''}${c > q * 0.03 ? `Владелец забрал прибыль: ${mon(c)}.` : ''}`.trim()); }
  // меньше этого правление летом не выделит: чем выше доверие, тем щедрее. У «МЮ» после 6-го места это около 70 млн, а не 20
  const low8 = (s) => Math.min(startBud(s.club, s) * (rev(s) < 3e4 ? 0.7 : cl(0.7 + (s.tru - 40) / 150, 0.55, 1.05)), rev(s) * BUDK);
  function board(s, part) {
    if (s.nat) return 0; if (part === 1) s.bz9 = s.season; kassa(s); if (part === 1) skim(s); if (s.cash < 0) { if (s.cash < -rev(s) * 0.12) { fin(s, 'ow', -s.cash); s.tru = cl(s.tru - 12, 1, 100); say(s, 'board', 'Владелец закрыл долги клуба из своего кармана. Доверие упало, нужно сократить зарплаты.'); } else say(s, 'board', 'Касса клуба в минусе, поэтому трансферный бюджет не пополняется. Продай игроков или сократи зарплаты.'); if (part !== 1 || rev(s) > 3e4) return 0; }
    const free_ = Math.max(0, s.cash - stash(s)); let a = nice(Math.min(Math.max(0, rev(s) * (BUDK + (s.tru - 50) / 500) - s.bud), free_ * part * cl(0.45 + (s.tru - 50) / 250, 0.3, 0.65))); const sb9 = low8(s), low = part === 1 && s.bud < sb9 ? nice(sb9 - s.bud) : 0; if (a < low) { fin(s, 'ow', rev(s) < 3e4 ? Math.max(0, low - Math.max(0, s.cash)) : low - Math.max(0, a)); /* недостающее доплачивает владелец, касса на зарплаты остаётся */ a = low; }
    if (a < 1) return 0; fin(s, 'tb', -a); s.bud += a; say(s, 'board', `Правление выделило на трансферы ${mon(a)}. В кассе клуба осталось ${mon(Math.max(0, s.cash))}.`); return a;
  }
  // просьба о деньгах на трансферы: раз в окно, за каплю доверия
  const cashAsk = (s) => (s.cQ === wid(s) ? 'wait' : s.tru < 45 ? 'tru' : kassa(s) - stash(s) < rev(s) * 0.02 ? 'no' : ''), cashSum = (s) => nice(Math.max(0, kassa(s) - stash(s)) * 0.35);
  function cashMore(s) { if (cashAsk(s)) return null; const $ = cashSum(s); s.cQ = wid(s); const ok = s.tru >= 60 || rnd(s.seed, wid(s), 'cq') < 0.55; if (!ok) return 0; fin(s, 'tb', -$); s.bud += $; s.tru = cl(s.tru - 4, 1, 100); return $; }
  // продажа: тренеру на трансферы остаётся 50–80% суммы, смотря как ему доверяют; остальное идёт в кассу на зарплаты. Пока клуб в долгах — половина
  const saleTo = (s, $) => { const k = s.nat ? 0 : Math.round($ * (kassa(s) < 0 ? 0.5 : 1 - SALE(s))); if (k) fin(s, 'sl', k); s.bud += $ - k; };
  const wageFree = (s) => Math.round((wageCap(s) - bill(s) - billIn(s)) * 10) / 10;
  // правление добавляет к зарплатам раз в окно, если доверяет тренеру
  // до какого сезона контракт у игрока другого клуба: свой у каждого, кончился — клуб продлил на три года
  // Подписывают надолго: молодых на пять сезонов, основу на четыре-пять, после тридцати меньше. Продлевают обычно за год до конца, поэтому последний сезон — редкость
  let sgK9 = '', sgM9 = new Map(); const signY = (s, k, c) => { const id = [s.seed, s.season, (s.th || []).length, ((s.wt || {})[s.season] || '').length].join('.'); if (id !== sgK9) { sgK9 = id; sgM9 = new Map(); thOf(s).forEach((x) => { if (!sgM9.has(x[0])) sgM9.set(x[0], [x[3], x[5]]); }); } const x = sgM9.get(k); return x && x[0] === c ? x[1] : 0; };
  function ctrOf(s, k) {
    const c = clubOf(s, k), p = W.P.get(k); if (!c) return 0; const u = (...x) => rnd(s.seed, c, k, 'ctr', ...x), age = (n) => (p ? ageOf(s, p) - s.season + n : 26), len = (n) => { const a = age(n); return a < 24 ? (u('л', n) < 0.75 ? 4 : 3) : a < 29 ? (u('л', n) < 0.55 ? 4 : 3) : a < 32 ? (u('л', n) < 0.6 ? 3 : 2) : a < 34 ? 2 : 1; };
    const t0 = p && p.c !== c ? signY(s, k, c) : 0, a1 = age(1); let e = t0 ? t0 + len(t0) : p && p.sn ? p.sn + 4 : 1 + (a1 < 24 ? 2 + Math.floor(u() * 3) : a1 < 30 ? Math.floor(Math.pow(u(), 0.6) * 5) : Math.floor(u() * 3));
    for (let g = 0; g < 40; g++) { const t = age(e) < 34 && u('р', e) < 0.85 ? e - 1 : e + 1; if (s.season < t) break; e = t + len(t); if (e < t + 1) e = t + 1; } return Math.max(e, s.season);
  }
  const wageAsk = (s) => (s.wq === wid(s) ? 'wait' : s.tru < 45 ? 'tru' : ''); function wageMore(s) { if (wageAsk(s)) return null; s.wq = wid(s); const ok = s.tru >= 60 || rnd(s.seed, wid(s), 'wq') < 0.55; if (ok) { s.wa = (s.wa || 0) + Math.max(1, n1(wageCap(s) * 0.08)); s.tru = cl(s.tru - 4, 1, 100); } return ok ? 1 : 0; }
  // чего просит чужой игрок: сильный для нашего клуба хочет почти рыночную зарплату и никогда не меньше нынешней
  // Имя громче клуба — доплата snubK: в маленький клуб звезда поедет только за огромные деньги
  function wantW(s, p) { const c = clubOf(s, p.k), r = nowR(s, p), a = ageOf(s, p), m = wageR(r, a), k = wageK(s.club), u = cl((r - W.C.get(s.club).s0 + 1) / 7, 0, 1), want = m * (k + Math.max(0, 0.42 - k) * u), now_ = c ? m * wageK(c) : 0; const x = Math.max(want, Math.min(now_, m * 0.8) * 1.08) * snubK(s, p); return n1(c ? Math.min(x, Math.max(now_ * (a >= 32 ? 1.25 : 1.45), m * (a >= 32 ? 0.2 : 0.28))) : Math.min(x, m * 0.45)); } /* просьба считается от нынешней зарплаты: щедрость нашего клуба и «шаг вниз» не раздувают её втрое */
  const nowW = (s, p) => { const c = clubOf(s, p.k); return c ? n1(wageR(nowR(s, p), ageOf(s, p)) * wageK(c)) : 0; };
  // продление: вырос или загрустил — попросит больше
  const renewW = (s, p) => { const w = wageOf(s, p), k = wageK(s.club), u = cl((p.r - W.C.get(s.club).s0 + 1) / 7, 0, 1), m = wageR(p.r, ageOf(s, p)) * (k + Math.max(0, 0.36 - k) * u); return n1(Math.max(w * (p.h < 45 ? 1.2 : 1.05), Math.min(m * (p.h > 80 ? 1 : 1.12), Math.max(w * 1.4, m * 0.65, 1)))); }; /* выросшая звезда просит много, но своему клубу делает скидку: не больше чем в 1,6 раза за раз */
  // 28.12, «надо как в FM»: зарплатный бюджет считается в неделю. wageCap — сколько разрешило правление, bill — сколько уже занято.
  // Подписал — занял место в лимите, ушёл — освободил. Из трансферного зарплаты не вычитаются, за матчи ничего не списывается.
  const contract = (s, p, w) => w, baseW = (s, p) => wantW(s, p), loanPay = (s, p) => n1(Math.max(0.1, nowW(s, p) * 0.5));
  const wageAl = (s) => wageCap(s), wbud = (s) => Math.max(0, wageFree(s));
  // перевести десятую часть трансферного бюджета на зарплаты: сумма делится на три года недель
  const moveSum = (s) => nice(s.bud * 0.1), moveUp = (s) => Math.round(moveSum(s) / 156 * 10) / 10, moveW = (s) => { const $ = moveSum(s), w = moveUp(s); if (!(w > 0) || s.bud < $) return 0; s.wa = Math.round(((s.wa || 0) + w) * 10) / 10; if (s.wfl) s.wfl = Math.round((s.wfl + w) * 10) / 10; s.bud -= $; return w; };
  // старые сохранения: зарплаты в новом масштабе, а лимит не ниже того, что уже платим, плюс весь накопленный зарплатный бюджет (трёхлетними контрактами)
  // смешные заявки (клуб потратился и предложил остаток) в старых карьерах поднимаем до честной цены
  function heal9(s) { if (s.nat) return; for (const b of bids(s)) { const p = !b.sp && by(s, b.i), m = p ? valM(s, p) * oldK(s, p) * endK(s, p) : 0; if (p && b.$ < m * 0.45) { b.$ = nice(m * (0.82 + rnd(s.seed, s.season, 'h9', b.c) * 0.14)); delete b.top; delete b.b0; if (b.hu && s.oh) s.oh.$ = b.$; } } }
  function mig5(s) { heal9(s); if (!s.sc5) { s.sc5 = 1; if (s.ct) s.ct = s.ct.map((x) => [x[0], Math.min(4, x[1] + 1), x[2] * 2]); if (s.kn) { const o = s.kl || {}; s.kl = {}; Object.keys(s.kn).forEach((k) => { s.kl[k] = [2, 2, 3, 5][o[k] || 0]; }); } } /* скауты стали пятизвёздными, прежние отчёты остаются */ if (s.b9 === undefined) s.b9 = s.season; /* взрывы только с этого сезона: прошлое старых карьер не переписываем */
    if (s.g10 === undefined) s.g10 = s.season + 1; if (s.gm9 === undefined) s.gm9 = s.season + 1; /* вундеркинды — тоже с нового лета */ if (s.a9 === undefined) s.a9 = s.season + 1; /* имена уже пришедших ребят не меняем, настоящие академии — с нового лета */
    if (s.bz9 === undefined) { s.bz9 = s.season; if (s.season > 1 && !s.step && !s.nat && s.club && rev(s) >= 3e4) { const g = nice(low8(s) - Math.max(s.bud, -((s.fL || {}).tb || 0))); if (g > 500) { s.bud += g; say(s, 'board', `Владелец добавил на трансферы ${mon(g)}.`); } } } /* лето уже шло по старым скупым правилам — добавляем один раз */
    if (s.d9 === undefined) s.d9 = s.step ? s.season + 1 : s.season;
    if (s.h9 === undefined) s.h9 = s.step ? s.season + 1 : s.season; /* судьбы талантов и рывки: с нового сезона, прошлое не меняем */
    if (s.u9 === undefined) { s.u9 = s.step ? s.season + 1 : s.season; const ukr = lgOf(s) === 'ukr', lift = (p) => { if (p.ln || p.pt === undefined) return; const w = p.k && W.P.get(p.k), a = ageOf(s, p), u = w ? Math.min(upU(w), a <= 23 ? 9 : a <= 26 ? 4 : a <= 29 ? 2 : 0) : ukr ? (a <= 21 ? 4 + hash(p.t) % 4 : a <= 23 ? 3 : a <= 26 ? 1 : 0) : 0; if (u) { p.pt = Math.max(p.pt, Math.min(90, p.pt + u)); if (p.p0 !== undefined) p.p0 = p.pt; } }; if (!s.nat) { s.sq.forEach(lift); (s.ak || []).forEach(lift); } } /* потолки украинской лиги подняты один раз */
    if (s.w5 || s.nat) return s; [...s.sq, ...(s.tg || []).map((x) => x.p).filter(Boolean)].forEach((p) => { if (p.wg !== undefined) p.wg = n1(p.wg * WS); }); (s.tg || []).forEach((x) => { if (x.p && x.ct) x.ct = wageOf(s, x.p); });
    delete s.wx; s.wfl = Math.round((bill(s) + billIn(s)) * 1.1 + (s.wb || 0) * WS / 156); delete s.wb; delete s.wy; s.w5 = 1; return s;
  }
  const needC = (s, p, ln) => (ln ? loanPay(s, p) : wantW(s, p)), upW = (s, p, w) => Math.max(0, w - wageOf(s, p)), fitW = (s, p, w) => upW(s, p, w) <= wbud(s);
  // продление и выкуп: разовая сумма из трансферного, а в лимит идёт только прибавка
  const renewSum = (s, p) => Math.max(1, renewCost(s, p)), buyoutW = (s, p) => n1(Math.max(wageOf(s, p), wageR(p.r, ageOf(s, p)) * wageK(s.club))), buyoutNo = (s, p) => (s.bud < buyoutCost(s, p) ? 'bud' : fitW(s, p, buyoutW(s, p)) ? '' : 'wage'), rcUp = (s, p) => Math.round(Math.max(0, rcWage(s, p) - wageOf(s, p)) * 10) / 10;
  // ---------- разрыв контракта: игрок уходит за 40% того, что клуб ещё должен ему до конца срока ----------
  const weeksL = (s, p) => Math.max(1, Math.round((p.c - s.season + 1 - Math.min(1, s.step / tours(s))) * 52)), dropCost = (s, p) => (p.ln ? backCost(s, p) : nice(wageOf(s, p) * weeksL(s, p) * 0.4));
  // вернуть арендованного раньше срока: четверть платы за аренду, место в зарплатном лимите освобождается. Отозвать своего — неустойка клубу, который на него рассчитывал
  const backCost = (s, p) => { const w = W.P.get(p.k); return nice(Math.max(5, w ? loanFee(s, w) * 0.25 : 0)); }, recallCost = (s, p) => nice(Math.max(5, valM(s, p) * 0.03));
  const dropNo = (s, p) => (s.nat ? 'nat' : p.lo ? 'lo' : leaving(s, p.i) ? 'tg' : s.sq.filter((q) => !leaving(s, q.i)).length <= 17 || s.sq.filter((q) => q.p === p.p && !leaving(s, q.i)).length <= minL[p.p] ? 'few' : '');
  function drop(s, id) {
    const p = by(s, id); if (!p || dropNo(s, p)) return null; const $ = dropCost(s, p); if (s.bud < $) return false; const star = s.xi.includes(id) && p.h >= 55; s.bud -= $;
    if (p.ln) { log9(s, p, s.club, p.from, $, 'r'); s.sq = s.sq.filter((q) => q !== p); if (p.from && (W.P.get(p.k) || {}).c === p.from) delete s.mv[p.k]; else s.mv[p.k] = p.from || ''; setBids(s, bids(s).filter((b) => b.i !== id)); if (s.foc) s.foc = s.foc.filter((i) => i !== id); if (s.au) auto(s); else heal(s); }
    else { log9(s, p, s.club, '', 0, 'f'); gone(s, p, ''); if (p.k) s.fa = [...(s.fa || []).filter((k) => k !== p.k), p.k]; if (star) { s.mor = cl(s.mor - 4, 10, 100); s.sq.forEach((q) => { q.h = cl(q.h - 2, 0, 100); }); } }
    say(s, 'market', p.ln ? `${sn(p.t)} досрочно вернулся в ${p.from || 'свой клуб'}. Отмена аренды: ${mon($)}.` : `${sn(p.t)} больше не наш игрок: контракт расторгнут.`); return { p, $, star };
  }
  // ---------- спонсоры ----------
  // s.spo[место] = { b бренд, c условие, $ сколько за раз, y до какого сезона, m уже заплатил }. up — деньги сразу, остальные платят за дело
  const brand = (b) => D.SPONS.find((x) => x[0] === b), spOf = (s, k) => ((s.spo || {})[k] ? { ...s.spo[k], k, B: brand(s.spo[k].b) } : null), perk = (s, p) => Object.values(s.spo || {}).some((x) => (brand(x.b) || [])[8] === p);
  // сколько раз за сезон условие обычно выполняется у такого клуба, как наш
  function spN(s, c) { const N = tours(s) + 6 + (s.euro ? 10 : 0), n = clubs(s).length, q = cl(1 - (rank(s.club, s) - 1) / Math.max(1, n - 1), 0, 1), w = 0.26 + 0.48 * q; return { up: 1, win: N * w, goal: N * (1 + 1.5 * q * q), home: N / 2, hwin: N / 2 * (w + 0.08), awin: N / 2 * (w - 0.08), dry: N * (0.2 + 0.22 * q), hat: N * (0.12 + 0.34 * q * q), kid: N * 0.7, eu: 5, cup: 0.35 + 1.25 * q * q, plan: 0.6, top: Math.max(2, N * 0.22 * (1 - q)) }[c]; }
  // три предложения на место: одно спокойное, два платят больше, но за дело
  // уровень клуба для спонсоров: хватает звёзд репутации или рейтинга состава. Чем выше, тем крупнее бренды и щедрее договор
  const spLv = (s) => { const r = repS(s, s.club), v = Math.round(power(s).all); let n = 1; D.SPLV.forEach(([a, b], i) => { if (i && (r >= a || v >= b)) n = i; }); return n; };
  const SPK = 0.6; const spLock = (s, k) => { const n = spLv(s); return D.SPONS.filter((x) => x[2] === k && x[9] > n).sort((a, b) => a[9] - b[9]); };
  function spOffers(s, k) {
    const lv = spLv(s);
    const I = inc(s) * revK(s) * SPK * D.SPOTS[k][1] * spFan(s), L = D.SPONS.filter((x) => x[2] === k && x[9] <= lv && (x[3] !== 'eu' || s.euro)).map((x) => [rnd(s.seed, s.season, 'spo', s.club, x[0]) + (lv - x[9]) * 0.45, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), up = L.find((x) => x[3] === 'up'), O = [up, ...L.filter((x) => x !== up).slice(0, 2)].filter(Boolean);
    return O.map((x) => { const y = 1 + Math.floor(rnd(s.seed, s.season, 'spy', x[0]) * 3), cut = [1, 0.95, 0.9][y - 1] * (x[8] ? 0.85 : 1), full = I * cut * (0.86 + x[9] * 0.06) * (x[3] === 'up' ? 1 : 1.2 + rnd(s.seed, s.season, 'sp$', x[0]) * 0.2) / spN(s, x[3]); return { b: x[0], c: x[3], $: Math.max(1, nice(full)), now: x[3] === 'up' ? Math.max(1, nice(full * Math.max(0.25, 1 - s.step / tours(s)))) : 0, y: s.season + y - 1, n: y, B: x }; });
  }
  function spSign(s, k, b) { s.spo = s.spo || {}; if (s.nat || s.spo[k]) return null; const x = spOffers(s, k).find((o) => o.b === b), l9 = ((s.so || {}).L || []).find((l) => l.b === b); if (!x) return null; if (l9 && l9.m) { x.$ = nice(x.$ * l9.m); if (x.now) x.now = nice(x.now * l9.m); } if (s.so) s.so.L = s.so.L.filter((l) => l.k !== k); s.spo[k] = { b, c: x.c, $: x.$, y: x.y, m: x.now }; fin(s, 'sp', x.now); tzFill(s); return x; }
  // ---------- экипировка: шесть видов по пять уровней на всю команду и именные вещи за задания спонсоров ----------
  // вид: [название, кому, какая линия, место спонсора со скидкой]. Уровень: +0,3 к силе линии; восстановление и тренажёры дают силы и рост
  const GEAR = { boot: ['Бутсы', 'Нападающим', 'FW', 'boot'], vest: ['Жилеты GPS', 'Полузащитникам', 'MF', 'slv'], shin: ['Щитки', 'Защитникам', 'DF', 'kit'], glove: ['Перчатки', 'Вратарям', 'GK', 'scr'], rec: ['Массаж', 'Отдых всем', '', 'wat'], gym: ['Тренажёры', 'Рост молодых', '', 'base'] }, GMAX = 5, GCO = [0.012, 0.02, 0.032, 0.048, 0.07], GSTEP = 0.3;
  const GIT = { boot: ['Бутсы', ['DF', 'MF', 'FW']], glove: ['Перчатки', ['GK']], shin: ['Щитки', ['DF']], vest: ['Жилет', ['MF']] };
  const gx = (s) => (s.gx = s.gx || { lv: {}, it: [], n: 0 }), gLv = (s, k) => (s.nat || !s.gx ? 0 : s.gx.lv[k] | 0), gOff = (s, k) => !!spOf(s, GEAR[k][3]);
  const gCost = (s, k) => { const n = gLv(s, k); return n >= GMAX ? 0 : Math.max(1, nice(inc(s) * GCO[n] * (gOff(s, k) ? 0.75 : 1))); };
  const gVal = (k, n) => (k === 'rec' ? n * 1.2 : k === 'gym' ? n * 3 : n * GSTEP);
  function gUp(s, k) { const c = gCost(s, k); if (s.nat || !c || s.bud < c) return false; s.bud -= c; gx(s).lv[k] = gLv(s, k) + 1; gearFit(s); return true; }
  const gOf = (s, i) => (s.gx ? s.gx.it.find((x) => x.w === i) : null), gCan = (x, p) => GIT[x.k][1].includes(p.p) && !p.lo;
  function gGive(s, id, i) { const x = gx(s).it.find((q) => q.id === id), p = i && by(s, i); if (!x || (i && (!p || !gCan(x, p)))) return false; const o = i && gOf(s, i); if (o) o.w = 0; x.w = i || 0; gearFit(s); return true; }
  // сила вещей лежит у игрока (p.gb), поэтому видна везде, где считается его готовность
  function gearFit(s) {
    if (!s.gx) return; const G = s.gx; const old = G.it.filter((x) => x.y < s.season); if (old.length) { G.it = G.it.filter((x) => x.y >= s.season); say(s, 'team', `Износились именные вещи: ${old.length}. Новые дают за задания спонсоров.`); }
    G.it.forEach((x) => { if (x.w && !by(s, x.w)) x.w = 0; }); const own = {}; G.it.forEach((x) => { if (x.w) own[x.w] = x.v; });
    s.sq.forEach((p) => { const k = Object.keys(GEAR).find((q) => GEAR[q][2] === p.p), v = Math.round(((k ? gLv(s, k) * GSTEP : 0) + (own[p.i] || 0)) * 10) / 10; if (v) p.gb = v; else delete p.gb; });
  }
  // ---------- письма: бренды сами пишут на свободные места и ждут ответа несколько матчей ----------
  // s.so: { y сезон, n на каком туре смотрели почту, f когда искали сами, no кому отказали, L [{ k место, b бренд, d до какого тура ждут, m надбавка после торга, h торговались }] }
  function spMail(s) {
    if (s.nat) return []; if (!s.so || s.so.y !== s.season) s.so = { y: s.season, n: -1, f: -1, no: {}, L: [] }; const O = s.so, fr = spFree(s); O.L = O.L.filter((l) => fr.includes(l.k) && l.d >= s.step && spOffers(s, l.k).some((o) => o.b === l.b)); if (O.n >= s.step) return O.L;
    const put = (k) => { const x = spOffers(s, k).find((o) => !O.no[o.b] && !O.L.some((l) => l.b === o.b)); if (x && fr.includes(k)) { O.L.push({ k, b: x.b, d: s.step + 4 }); O.no[x.b] = 1; } return !!x; };
    if (O.n < 0) { put('kit'); put('kit'); put('stad'); put('boot'); } else if (O.L.length < 4 && fr.length && rnd(s.seed, s.season, s.step, 'spw') < (s.last && s.last.res === 'w' ? 0.8 : 0.5)) { const at = Math.floor(rnd(s.seed, s.season, s.step, 'spk') * fr.length); fr.some((_, i) => put(fr[(at + i) % fr.length])); }
    O.n = s.step; return O.L;
  }
  // сами ищем на свободное место: раз в тур отвечают двое, даже те, кому уже отказали
  const spSeek = (s) => !s.nat && (s.so || {}).f !== s.step;
  function spFind(s, k) { spMail(s); if (!spSeek(s) || !spFree(s).includes(k)) return 0; const O = s.so, L = spOffers(s, k).filter((o) => !O.L.some((l) => l.b === o.b)).slice(0, 2); if (!L.length) return 0; O.f = s.step; L.forEach((o) => { O.no[o.b] = 1; O.L.push({ k, b: o.b, d: s.step + 4 }); }); return L.length; }
  const spNo = (s, b) => { if (s.so) s.so.L = s.so.L.filter((l) => l.b !== b); };
  // торг один раз: прибавят, останутся при своём или обидятся и уйдут
  function spHag(s, b) { const l = spMail(s).find((x) => x.b === b); if (!l || l.h) return null; l.h = 1; const v = rnd(s.seed, s.season, l.d, 'sph', b), w = 0.5 + sk(s, 'ne') * 0.05 + (s.last && s.last.res === 'w' ? 0.1 : 0); if (v < w) { l.m = 1.12; return 'ok'; } if (v > 0.88) { spNo(s, b); return 'bye'; } return 'no'; }
  // ---------- ступени: у каждого спонсора за сезон три цели подряд ----------
  // 1 — деньги, 2 — именная вещь, 3 — экипировка всей команде на уровень выше. Каждая пройденная ступень поднимает выплаты на 6%
  const STEPN = [6, 15, 22], SPW = { boot: 'boot', kit: 'boot', stad: 'shin', slv: 'vest', wat: 'vest', base: 'shin', bus: 'shin', scr: 'glove' }, SPG = { boot: 'boot', slv: 'vest', kit: 'shin', scr: 'glove', wat: 'rec', bus: 'rec', base: 'gym', stad: 'gym' }, stepK = (x) => 1 + 0.06 * (x.sp || 0);
  // цель и награда ступени n (0–2). Сложность — по последним матчам, на старте сезона — по силе
  function spStep(s, k, n) {
    const x = s.spo[k], B = brand(x.b), r = (q) => rnd(s.seed, s.season, x.b, 'st', q), N = tours(s) + 6 + (s.euro ? 10 : 0), C = (s.cal || []).slice(-10), M = STEPN[n], per = (c) => (C.length > 4 ? C.reduce((a, y) => a + (c === 'win' ? y.res === 'w' : c === 'dry' ? !y.sc[1] : c === 'big' ? y.sc[0] - y.sc[1] > 1 : y.sc[0]), 0) / C.length : c === 'big' ? spN(s, 'win') / N * 0.4 : spN(s, c) / N * 0.85);
    const T = ['win', 'goal', 'dry', 'kid', 'big'].map((t) => [r(t), t]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), t = T[n], c = t === 'kid' ? Math.round(M * 0.85) : t === 'goal' ? Math.max(3, Math.round(per('goal') * M * 1.15)) : cl(Math.round(per(t) * M * 1.2), 1, Math.ceil(M * 0.85));
    const mon = (q) => Math.max(1, nice(inc(s) * revK(s) * SPK * q * (0.86 + B[9] * 0.06))); return { k, t, n: c, x: 0, s: n + 1, ...(n === 0 ? { $: mon(0.004) } : n === 1 ? { w: SPW[k], v: r('v') < 0.12 + B[9] * 0.06 ? 2 : 1 } : gLv(s, SPG[k]) < GMAX ? { g: SPG[k] } : { $: mon(0.008) }) };
  }
  function tzFill(s) {
    if (s.nat) return; const have = Object.keys(s.spo || {}); s.tz = (s.tz || []).filter((t) => t.s && t.b === (s.spo[t.k] || {}).b && t.y === s.season);
    have.forEach((k) => { const x = s.spo[k]; if (x.sy !== s.season) { x.sy = s.season; x.sp = 0; } if (x.sp < 3 && !s.tz.some((t) => t.k === k)) s.tz.push({ ...spStep(s, k, x.sp), b: x.b, y: s.season }); });
  }
  function tzPlay(s, c) {
    const out = []; tzFill(s); s.tz = (s.tz || []).filter((t) => {
      t.x += { win: c.res === 'w', goal: c.sc[0], dry: !c.sc[1], kid: [...c.played].some((i) => { const p = by(s, i); return p && ageOf(s, p) < 22; }), big: c.sc[0] - c.sc[1] > 1 }[t.t] | 0; if (t.x < t.n) return true;
      const x = s.spo[t.k], o = { b: t.b, ok: 1, s: t.s }; if (t.w) { const G = gx(s); G.it.push({ id: ++G.n, k: t.w, b: t.b, v: t.v, w: 0, y: s.season + 1 }); if (G.it.length > 14) G.it.splice(G.it.findIndex((q) => !q.w) < 0 ? 0 : G.it.findIndex((q) => !q.w), 1); o.w = t.w; o.v = t.v; } else if (t.g && gLv(s, t.g) < GMAX) { gx(s).lv[t.g] = gLv(s, t.g) + 1; gearFit(s); o.g = t.g; } else o.$ = t.$ || 1;
      x.sp = (x.sp || 0) + 1; if (x.c === 'up') o.$ = (o.$ || 0) + Math.max(1, nice(x.$ * 0.04)); s.cnt.tz = (s.cnt.tz || 0) + 1; out.push(o); return false;
    }); tzFill(s); return out;
  }
  const spFree = (s) => (s.nat ? [] : Object.keys(D.SPOTS).filter((k) => !(s.spo || {})[k]));
  function spPay(s, c) { // после матча: кто за что заплатил
    let n = 0; const L = []; Object.entries(s.spo || {}).forEach(([k, x]) => { const u = { win: c.res === 'w', goal: c.sc[0], home: c.home, hwin: c.home && c.res === 'w', awin: !c.home && c.res === 'w', dry: !c.sc[1], hat: c.sc[0] > 2, kid: c.kid, eu: c.eu && c.res === 'w', cup: c.cups, top: c.res === 'w' && c.top }[x.c] | 0; if (u > 0) { const v = Math.max(1, Math.round(x.$ * stepK(x) * u * (LH ? LH.relK(s, k) : 1))); x.m = (x.m || 0) + v; n += v; L.push([k, v]); } }); return { n, L };
  }
  // лето: спокойные платят за новый сезон, у кого срок вышел — уходят
  function spYear(s, m, ch) { const bye = []; Object.entries(s.spo || {}).forEach(([k, x]) => { if (x.c === 'plan' && m.ok) { fin(s, 'sp', x.$); x.m += x.$; } if (x.c === 'cup' && ch) { fin(s, 'sp', x.$ * ch); x.m += x.$ * ch; } if (x.y < s.season) { bye.push(brand(x.b)[1]); delete s.spo[k]; } else if (x.c === 'up') { fin(s, 'sp', x.$); x.m += x.$; } }); return bye; }
  const arena = (s) => { const x = (s.spo || {}).stad, B = x && brand(x.b); return B ? `${B[1].toLowerCase().replace(/(^|[ -])([^ -])/g, (_, a, b) => a + b.toUpperCase())} Арена` : ''; };
  // ---------- отступные и бонусы в контракте ----------
  // p.rc — сумма, за которую игрока забирают без нашего согласия; p.bn — премия за гол, а защитникам и вратарю за сухой матч
  // Отступные — любая сумма от цены игрока до шести цен. rcBase — цена с учётом заслуг, rcFit — во сколько цен обычно вписывают: молодым и звёздам больше, возрастным меньше.
  // Чем ниже сумма, тем меньше зарплату просит игрок: ему легче уйти. Огромная сумма его держит, и он хочет доплату
  const RCN = 24, RCM = 6, rcBase = (s, p) => { const r = p.i ? p.r : nowR(s, p); return Math.max(1, p.i ? valM(s, p) : valW(s, p), vet(r, ageOf(s, p))); }, rcFit = (s, p) => { const a = ageOf(s, p), r = p.i ? p.r : nowR(s, p); return a >= 31 ? 1.4 : 1.8 + (a <= 23 ? 1.2 : 0) + (r >= 85 ? 0.7 : 0); };
  const fine5 = (v) => { const q = 5 * Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 2)); return Math.max(1, Math.round(v / q) * q); }, rcAt = (s, p, i) => fine5(rcBase(s, p) * Math.pow(RCM, cl(i, 0, RCN) / RCN)), rcI = (s, p) => Math.round(Math.log(rcFit(s, p)) / Math.log(RCM) * RCN), rcX = (s, p, sum) => sum / rcBase(s, p);
  const rcW = (s, p, sum) => { const x = rcX(s, p, sum), h = rcFit(s, p) * 1.3; return x < h ? 1 - 0.15 * cl((h - x) / (h - 1), 0, 1) : 1 + 0.06 * cl((x - h) / (RCM - h), 0, 1); }, rcRisk = (s, p, sum) => { const x = rcX(s, p, sum); return x < 1.3 ? 3 : x < 1.75 ? 2 : x < 3 ? 1 : 0; };
  const BNW = 0.88, rcAsk = (s, p) => ageOf(s, p) < 29 && rnd(s.seed, 'rca', p.k || p.t) < 0.4, optK = (s, p, o = {}) => ((o.rc ? rcW(s, p, o.rc) : 1) * (o.bn ? BNW : 1) * (rcAsk(s, p) && !(o.rc | 0) ? 1.07 : 1));
  const bnSum = (p, w) => n1(w * { FW: 0.12, MF: 0.17, DF: 0.15, GK: 0.15 }[p.p]), n01 = (v) => (v < 10 ? Math.max(0.1, Math.round(v * 10) / 10) : n1(v)), wantO = (s, p, o) => n01(wantW(s, p) * optK(s, p, o) * (p.k && s.xb && s.xb.k === p.k && s.season - s.xb.s < 2 ? 0.8 : 1)), renewO = (s, p, o) => n01(renewW(s, p) * optK(s, p, o));
  const setO = (s, p, o, w) => { if (!o) return; if (o.rc) p.rc = Math.round(o.rc); else delete p.rc; if (o.bn) p.bn = bnSum(p, w); else delete p.bn; };
  // у чужих отступные есть примерно у каждого четвёртого: внёс сумму, и торговаться с клубом не нужно
  function rcOf(s, k) { const p = W.P.get(k), c = p && clubOf(s, k); if (!c || p.ln || c === s.club) return 0; const u = rnd(s.seed, 'rc', k, c); return u < 0.27 ? nice(Math.max(rcBase(s, p) * (1.2 + u * 6) * (nowR(s, p) >= 86 ? 1.4 : 1), ask(s, k) * (1.08 + u))) : 0; }
  function rcNo(s, k) { const p = W.P.get(k), $ = rcOf(s, k), d = $ && deal(s, k); return !$ || s.nat || !free(s, p) || (d && (d.no || d.$)) ? 'сейчас нельзя' : busy(s, k) ? 'сначала закончи другие переговоры' : spots(s) < 1 || !room(s) ? 'в команде нет места' : s.bud < $ ? 'не хватает денег' : ''; }
  function rcPay(s, k) { if (rcNo(s, k)) return null; const $ = rcOf(s, k), d = dealOf(s, k); d.$ = $; d.rc = 1; return $; }
  // клубы замечают наших с отступными: чем сумма ближе к цене, тем чаще. Один матч на то, чтобы уговорить остаться
  function rcDay(s, r) {
    bids(s).filter((b) => b.sp === 'rc' && s.step > b.n).forEach((b) => rcGo(s, b)); if (!open(s) || bids(s).length > 3 || bids(s).some((b) => b.sp === 'rc')) return;
    for (const p of s.sq) { if (!p.rc || !mayGo(s, p) || r() > cl(0.17 * (1.75 - rcX(s, p, p.rc)), 0.006, 0.17)) continue; const C = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c) && W.C.get(c).s0 >= starR(p) && W.C.get(c).s0 <= p.r + 8 && purse(s, c) * 1.4 > p.rc); if (!C.length) continue; const c = C[Math.floor(r() * C.length)]; setBids(s, [{ i: p.i, c, $: p.rc, n: s.step, sp: 'rc' }, ...bids(s).filter((b) => b.i !== p.i)]); say(s, 'market', `${c} вносит отступные за игрока ${sn(p.t)}: ${mon(p.rc)}. До следующего матча его ещё можно уговорить.`, p.i); return; }
  }
  function rcGo(s, b) { const p = by(s, b.i), x = p && sold9(s, b.i, b.c, b.$); setBids(s, bids(s).filter((q) => q !== b)); if (x) say(s, 'market', `${sn(p.t)} уходит по отступным. ${b.c} платит ${mon(b.$)}.`, p.i); return x; }
  const rcStay = (s, b) => { const p = by(s, b.i); return p ? cl(0.36 + (p.h - 55) * 0.012 + (s.cap === p.i ? 0.12 : 0) + (repS(s, s.club) - repS(s, b.c)) * 0.13 + sk(s, 'mo') * 0.03, 0.05, 0.92) : 0; }, rcWage = (s, p) => n1(wageOf(s, p) * 1.2);
  function rcKeep(s, b, r = R) { const p = by(s, b.i); if (!p || b.sp !== 'rc') return null; const up9 = rcUp(s, p); if (wbud(s) < up9) return 'cash'; if (r() >= rcStay(s, b)) return rcGo(s, b) ? 0 : 1; p.wg = rcWage(s, p); delete p.rc; p.h = cl(p.h + 8, 0, 100); setBids(s, bids(s).filter((q) => q !== b)); say(s, 'mood', `${sn(p.t)} остаётся! ${b.c} получил отказ, отступных в контракте больше нет.`, p.i); return 1; }
  // ---------- цифры по турнирам ----------
  // свои: p.st[турнир] = [матчи, голы, пасы, сумма оценок]; ключи lg cu lc sc lch le lk, old — что было до обновления
  const cKey = (s, m) => (m.k === 'eu' ? (s.euro && s.euro.cup) || 'lk' : m.k), stP = (p) => { if (!p.st) p.st = p.gm ? { old: [p.gm, p.g, p.a, p.rs] } : {}; return p.st; };
  const stAdd = (p, k, g, a, v) => { const t = stP(p)[k] || (p.st[k] = [0, 0, 0, 0]); t[0]++; t[1] += g; t[2] += a; t[3] = Math.round((t[3] + v) * 10) / 10; };
  // кубок страны целиком: шестнадцать клубов, наш путь — как в сохранении, остальное считается одинаково при каждом заходе
  function cupView(s, l) {
    const mine = l === lgOf(s), c = mine ? s.cup : null, T = tours(s); if (mine && !c) return null; const by_ = CUP_F.filter((f) => s.step >= Math.ceil(f * T)).length, n = !c ? by_ : c.won ? 4 : c.out ? Math.max(c.stage + 1, by_) : c.stage, my = c ? (s.cal || []).filter((m) => m.k === 'cu') : [];
    return memo([...wkey(s), 'cup', l, n, c ? c.ids.join() + c.stage + c.out : '', my.map((m) => m.sc.join(':')).join()].join('|'), () => {
      const got = new Set(c ? [s.club, ...c.ids] : []), P = tier(s, l, 1).concat(tier(s, l, 2), Object.keys((D.CUPX || {})[l] || {})).filter((x) => !got.has(x) && x !== s.club).slice(0, 16 - got.size), rest = P.map((x) => [rnd(s.seed, s.season, 'cv', x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      let A = c ? [s.club, c.ids[0], c.ids[1], rest.pop(), c.ids[2], rest.pop(), rest.pop(), rest.pop(), c.ids[3], ...rest] : rest; if (A.length < 16) return null; const r = [];
      for (let q = 0; q < n; q++) { const L = []; for (let i = 0; i < A.length; i += 2) { const a = A[i], b = A[i + 1], X = { a, b, l: [], w: null, pen: null }; if (c && a === s.club) { const m = my.find((x) => x.e === q); X.l = [m ? m.sc.slice() : [1, 0]]; X.w = m ? (m.res === 'w' ? a : b) : q < c.stage ? a : b; X.pen = m && m.pen ? 1 : null; } else { const g = sim(s.seed, s.season, 'cup', l, q, a, b); let [x, y] = duel(wval(s, a, q > 1) - wval(s, b, q > 1), g); const need = c && [a, b].find((z) => c.ids.indexOf(z) > q); if (need && x !== y && (x > y ? a : b) !== need) [x, y] = [y, x]; X.l = [[x, y]]; X.w = x === y ? need || (g() < 0.5 ? a : b) : x > y ? a : b; if (x === y) X.pen = 1; } L.push(X); } r.push(L); A = L.map((x) => x.w); }
      return { r, n, w: n > 3 ? A[0] : null };
    });
  }
  // сколько клуб сыграл и забил в турнире: клуб → [матчи, забил, пропустил, победы, поражения]
  function clubSums(s, k) {
    const O = new Map(), put = (c, x, y) => { const t = O.get(c) || [0, 0, 0, 0, 0]; t[0]++; t[1] += x; t[2] += y; if (x > y) t[3]++; else if (x < y) t[4]++; O.set(c, t); }, both = (a, b, x, y) => { put(a, x, y); put(b, y, x); }, [q, l, d] = k.split(':');
    if (q === 'lg') wtable(s, l, +d).forEach(([c, t]) => O.set(c, [t[0], t[4], t[5], t[1], t[3]]));
    else if (q === 'cu') { const V = cupView(s, l); if (V) V.r.flat().forEach((x) => x.l.forEach(([a, b]) => both(x.a, x.b, a, b))); }
    else if (q === 'lc') { const G = s.lc; if (G) { Object.entries(G.gt).forEach(([c, t]) => { if (t[0]) O.set(c, [t[0], t[4], t[5], t[1], t[3]]); }); (s.cal || []).filter((m) => m.k === 'lc' && m.gr === undefined).forEach((m) => both(s.club, m.id, m.sc[0], m.sc[1])); const X = G.ids.slice(1).concat(clubs(s).filter((c) => !G.gt[c] && !G.ids.includes(c)).sort((a, b) => rnd(s.seed, s.season, 'lcb', a) - rnd(s.seed, s.season, 'lcb', b)).slice(0, 2)), at = LC_F.filter((f) => s.step >= Math.ceil(f * tours(s))).length; if (X.length === 4) for (let n = 0; n < at; n++) NP[n].forEach(([i, j]) => { const [x, y] = duel(wval(s, X[i]) - wval(s, X[j]), sim(s.seed, s.season, 'lcb', n, i)); both(X[i], X[j], x, y); }); } }
    else if (q === 'sc') (s.cal || []).filter((m) => m.k === 'sc').forEach((m) => both(s.club, m.id, m.sc[0], m.sc[1]));
    else { const V = euView(s, q); V.t.forEach(([c, t]) => { if (t[0]) O.set(c, [t[0], t[4], t[5], t[1], t[3]]); }); V.ko.flat().forEach((x) => x.l.forEach(([a, b]) => both(x.a, x.b, a, b))); }
    return O;
  }
  // игроки одного клуба в турнире. Голы лиги и голы нам настоящие, остальное раздаётся тем же людям при каждом заходе
  function clubPl(s, k, c, t) {
    const [n, gf, ga, w, l] = t, q = k.split(':')[0], CN = { GK: 1, DF: 4, MF: 4, FW: 2 }, SB = { GK: 1, DF: 2, MF: 3, FW: 2 }, seen = {}, L = keysOf(s, c).map((x) => W.P.get(x)).filter((p) => p && (!p.ln || !p.k)).map((p) => [nowR(s, p), p]).sort((a, b) => b[0] - a[0]).filter(([, p]) => { const i = seen[p.p] = (seen[p.p] || 0) + 1; return i <= CN[p.p] + SB[p.p]; }), R0 = L.length ? avg(L.slice(0, 11).map((x) => x[0])) : 65, at = {};
    const A = L.map(([r, p]) => { const i = at[p.p] = (at[p.p] || 0) + 1, core = i <= CN[p.p], h = hash([s.seed, s.season, k, p.k].join('|')), u = (h & 1023) / 1024, u2 = ((h >>> 10) & 1023) / 1024, sh = core ? 0.78 + 0.2 * u : p.p === 'GK' ? 0.06 : 0.28 + 0.3 * u, z = 1 + SZ(s, p.k, s.season) * 0.22, f = (0.3 + sh) * (1 + Math.max(-0.5, (r - R0) * 0.05)) * z; return { k: p.k, t: p.t, c, p: p.p, r, h, gm: Math.min(n, Math.floor(n * sh + (core ? 0.6 : u2 * 0.9))), g: 0, a: 0, u, wg: { GK: 0, DF: 1, MF: 3, FW: 8 }[p.p] * f, wa: { GK: 0.05, DF: 2, MF: 6, FW: 4 }[p.p] * f }; });
    ['wg', 'wa'].forEach((w9) => { const b = A.reduce((a, x) => (!a || x[w9] * x.gm > a[w9] * a.gm ? x : a), null); if (b) b[w9] *= w9 === 'wg' ? 1.6 : 1.5; });
    const share_ = (m, w9, f, salt) => { const B = A.filter((x) => x[w9] > 0); for (let i = 0; i < m && B.length; i++) { let b = null, bv = 1e9; for (const x of B) { let z = Math.imul(x.h ^ Math.imul(i + salt, 0x9E3779B1), 0x85EBCA6B); z ^= z >>> 13; z = Math.imul(z, 0xC2B2AE35); z = (z ^ (z >>> 16)) >>> 0; const v = -Math.log((z + 1) / 4294967297) / x[w9]; if (v < bv) { bv = v; b = x; } } b[f]++; } };
    if (q === 'lg' && k === `lg:${lgOf(s)}:${dv(s)}`) A.forEach((x) => { x.g = (s.ls || {})[x.k] || 0; }); else { const V = (s.vg || {})[q] || {}; let was = 0; A.forEach((x) => { if (V[x.k]) { x.g = V[x.k]; was += x.g; } }); share_(Math.max(0, gf - was), 'wg', 'g', 1); }
    share_(Math.floor(gf * 0.72), 'wa', 'a', 7001);
    return A.map((x) => { const gm = Math.min(n, Math.max(x.gm, x.g || x.a ? Math.ceil((x.g + x.a) / 2) : 0)); if (!gm) return null; const back = x.p === 'GK' || x.p === 'DF', v = cl(6.55 + (x.r - R0) * 0.03 + (x.g * 0.8 + x.a * 0.5) / gm + (w - l) / n * 0.25 + (back ? (1.3 - ga / n) * 0.28 : 0) + (x.u - 0.5) * 0.35, 5.6, 9.2); return { k: x.k, t: x.t, c, p: x.p, gm, g: x.g, a: x.a, v: Math.round(v * 100) / 100 }; }).filter(Boolean);
  }
  const mineSt = (s, k) => { const q = k.split(':')[0], ok = q !== 'lg' && q !== 'cu' ? 1 : k === `lg:${lgOf(s)}:${dv(s)}` || k === `cu:${lgOf(s)}`; return !ok ? [] : s.sq.map((p) => { const t = stP(p), x = t[q] || [0, 0, 0, 0], y = q === 'lg' && t.old ? t.old : [0, 0, 0, 0], gm = x[0] + y[0]; return gm ? { k: p.k, i: p.i, t: p.t, c: s.club, p: p.p, gm, g: x[1] + y[1], a: x[2] + y[2], v: Math.round((x[3] + y[3]) / gm * 100) / 100, me: 1 } : null; }).filter(Boolean); };
  // весь турнир списком; k: 'lg:epl:1', 'cu:epl', 'lc', 'sc', 'lch', 'le', 'lk'
  function stat(s, k) {
    const L = memo([...wkey(s), 'stat', k, s.club, s.step, (s.cal || []).length, Object.keys(s.mv).length].join('|'), () => { const O = clubSums(s, k), out = []; O.forEach((t, c) => { if (c !== s.club && t[0]) out.push(...clubPl(s, k, c, t)); }); return out; });
    return L.filter((x) => clubOf(s, x.k) !== s.club).concat(mineSt(s, k));
  }
  const statKeys = (s, c) => { const w = W.C.get(c); if (!w) return []; const O = []; if (w.lg) O.push(`lg:${w.lg}:${dvOf(s, c)}`, `cu:${w.lg}`); if (w.lg === lgOf(s)) O.push('lc'); if (s.su && s.su.id === c) O.push('sc'); const e = euOf(s, c); if (e) O.push(e); return O; };
  // один игрок: [турнир, строка] по всем, где играл
  // Перешёл зимой — первая половина сезона осталась в прежнем клубе. Не попал в обойму — несколько выходов на замену
  function statOf(s, k) {
    const c = clubOf(s, k), L = statKeys(s, c).map((q) => [q, stat(s, q).find((x) => x.k === k)]).filter((x) => x[1]), w = W.P.get(k); if (!w || s.nat || !c || c === s.club) return L;
    const lk = (L9) => { const x = W.C.get(L9); return x && x.lg ? `lg:${x.lg}:${dvOf(s, L9)}` : ''; }, n9 = (L9) => { const q = lk(L9); return q ? stat(s, q).reduce((m, x) => (x.c === L9 ? Math.max(m, x.gm) : m), 0) : 0; };
    if (!L.length && lk(c)) { const u = (x) => rnd(s.seed, s.season, x, k), n = n9(c), near = nowR(s, w) > W.C.get(c).s0 - 8 && w.p !== 'GK', gm = near ? Math.round(n * (0.14 + u('зам') * 0.26)) : Math.floor(Math.pow(u('зам'), 1.5) * Math.min(7, n * 0.22)), g = Math.round(gm * u('зг') * ({ FW: 0.3, MF: 0.14, DF: 0.06 }[w.p] || 0)), a = Math.round(gm * u('зп') * ({ FW: 0.16, MF: 0.18, DF: 0.07 }[w.p] || 0)); if (gm) L.push([lk(c), { k, t: w.t, c, p: w.p, gm, g, a, v: Math.round((6.2 + u('зо') * 0.6 + (g * 0.7 + a * 0.4) / gm) * 100) / 100 }]); }
    const m = moveOf(s, w).find((x) => x[5] === s.season && x[3] === c && x[2] && x[2] !== s.club && W.C.has(x[2])), mo = m && m[8] ? new Date(m[8]).getUTCMonth() : 7; if (m && (mo > 10 || mo < 3) && lk(m[2])) { const y = est9(s, w, s.season, m[2], nowR(s, w), Math.round((tier(s, W.C.get(m[2]).lg, dvOf(s, m[2])).length - 1) * 0.95)); if (y) L.push([`was:${m[2]}`, { k, t: w.t, c: m[2], p: w.p, gm: y[0], g: y[1], a: y[2], v: y[3] }]); } return L;
  }
  // ---------- прошлые сезоны любого игрока ----------
  // s.ps[сезон] = «ключ,клуб,матчи,голы,пасы,оценка×100,рейтинг;…»: наши игроки, лучшие нашей лиги, бомбардиры остальных и избранные. Шесть последних сезонов
  function psPut(s) {
    if (s.nat) return; const M = new Map(), lg = lgOf(s), put = (k, c, gm, g, a, v, r) => { if (k && gm && !M.has(k)) M.set(k, [k, c3of(c3(c)) === c ? c3(c) : c, gm, g, a, Math.round(v * 100), r].join(',')); };
    s.sq.forEach((p) => { if (p.k && p.gm) put(p.k, s.club, p.gm, p.g, p.a, p.rs / p.gm, p.r); });
    const all = (k) => { const w = W.P.get(k), L = w && clubOf(s, k) && clubOf(s, k) !== s.club ? statOf(s, k).map((x) => x[1]) : [], T = L.reduce((q, x) => [q[0] + x.gm, q[1] + x.g, q[2] + x.a, q[3] + x.v * x.gm], [0, 0, 0, 0]); if (T[0]) put(k, clubOf(s, k), T[0], T[1], T[2], T[3] / T[0], nowR(s, w)); };
    s.fav.forEach(all); Object.keys(D.LEAGUES).forEach((l) => [1, 2].forEach((d) => { if (!tier(s, l, d).length) return; const L = stat(s, `lg:${l}:${d}`).filter((x) => !x.me); if (l === lg && d === dv(s)) L.slice().sort((a, b) => b.v - a.v).slice(0, 26).forEach((x) => all(x.k)); L.sort((a, b) => b.g - a.g).slice(0, l === lg ? 8 : 3).forEach((x) => all(x.k)); }));
    s.ps = s.ps || {}; s.ps[s.season] = [...M.values()].join(';'); Object.keys(s.ps).forEach((n) => { if (+n < s.season - 5) delete s.ps[n]; });
  }
  let psK = '', psM = {}; const psOf = (s) => { const id = [s.seed, s.club, ...Object.keys(s.ps || {}).map((n) => n + ':' + s.ps[n].length)].join(); if (id !== psK) { psK = id; psM = {}; Object.keys(s.ps || {}).forEach((n) => { const m = psM[n] = new Map(); s.ps[n].split(';').forEach((q) => { const x = q.split(','); m.set(x[0], x); }); }); } return psM; };
  // сколько сыграл за T матчей клуба: [матчи, голы, пасы, оценка]
  function est9(s, w, n, cur, r, T) {
    const c = W.C.get(cur), u = (x) => rnd(s.seed, n, 'пс' + x, w.k), fit = cl(r - c.s0, -14, 10), sz = SZ(s, w.k, n), gm = Math.min(T, Math.round(T * cl(w.p === 'GK' ? (fit > -2 ? 0.75 + u('м') * 0.23 : 0.12 * u('м')) : 0.7 + fit * 0.05 + (u('м') - 0.5) * 0.4, 0, 0.97))); if (!gm) return null;
    const z = Math.exp(fit * 0.05) * (1 + cl(sz, -2, 2) * 0.22), g = Math.round(gm * ({ GK: 0, DF: 0.04, MF: 0.13, FW: 0.34 }[w.p] * z * (0.5 + u('г')))), a = Math.round(gm * ({ GK: 0.004, DF: 0.05, MF: 0.15, FW: 0.13 }[w.p] * z * (0.5 + u('п'))));
    return [gm, g, a, Math.round(cl(6.58 + fit * 0.03 + cl(sz, -2, 2) * 0.12 + (g * 0.8 + a * 0.5) / gm * 0.9 + (u('о') - 0.5) * 0.3, 5.7, 8.9) * 100) / 100];
  }
  // строки [сезон, клуб, матчи, голы, пасы, оценка, аренда, рейтинг], от старых к новым. Записанное берём как есть, остальное считаем по силе, клубу и удаче того сезона: зерно одно, поэтому цифры не меняются
  function past(s, p) {
    const w = p.k && W.P.get(p.k), own_ = (p.sh || []).map((x) => [...x.slice(0, 6), x[6] || 0, x[7] || 0, x[8]]); if (!w || s.nat || s.season < 2) return own_; const have = new Set(own_.map((x) => x[0])), P = psOf(s), O = [], mine = new Set([s.club, ...(s.hist || []).map((h) => h[2])]);
    const mv = moveOf(s, w).slice().sort((a, b) => b[5] - a[5]), a0 = 2026 - (w.y || 2001), Q = {}; let st = { r: w.r, up: 0 }, cur = clubOf(s, p.k); for (let n = w.sn || 1; n < s.season; n++) { const was = st.r; st = year9(st, a0 + n, potN(s, w, n, st.r), SZ(s, w.k, n), n >= (s.d9 || 1), fast9(s, w, n)); Q[n] = [was, st.r]; }
    let i = 0; for (let n = s.season - 1; n >= (w.sn || 1); n--) {
      while (i < mv.length && mv[i][5] > n) cur = mv[i++][2]; const y = P[n] && P[n].get(w.k); if (have.has(n)) continue; if (y) { O.push([n, c3of(y[1]), +y[2], +y[3], +y[4], y[5] / 100, 0, +y[6]]); continue; }
      const c = W.C.get(cur); if (!c || mine.has(cur) || a0 + n - 1 > 38) continue; const r = Math.round((Q[n][0] + Q[n][1]) / 2), u = (x) => rnd(s.seed, n, 'пс' + x, w.k), T = c.lg ? (tier(s, c.lg, dvOf(s, cur)).length - 1) * 2 + Math.round(2 + u('к') * 6) : 34, y9 = est9(s, w, n, cur, r, T); if (y9) O.push([n, cur, ...y9, 0, r]);
    }
    return own_.concat(O).sort((a, b) => a[0] - b[0]);
  }
  // ---------- суперкубок: чемпион против обладателя кубка ----------
  function suPair(s) { const l = lgOf(s), T = wtable(s, l, 1).map((x) => x[0]), V = cupView(s, l), a = T[0], b = V && V.w && V.w !== a ? V.w : T[1]; return a && b ? [a, b] : null; }
  function suSet(s, X, r = R) { s.su = null; delete s.suw; if (!X) return; const [a, b] = X; if (a === s.club || b === s.club) { s.su = { id: a === s.club ? b : a }; return; } const [x, y] = duel(strength(s, a) - strength(s, b), r), w = x === y ? (r() < 0.5 ? a : b) : x > y ? a : b, l = w === a ? b : a; s.suw = w; say(s, 'news', `Суперкубок у клуба ${w}. В финале против клуба ${l} ${x === y ? 'всё решили пенальти' : `счёт ${Math.max(x, y)}:${Math.min(x, y)}`}.`); }
  // ---------- зал славы: самые дорогие покупки и продажи ----------
  const hallAdd = (s, f, p, c, $) => { if (!($ > 0) || s.nat) return; s[f] = (s[f] || []).concat([{ t: p.t, k: p.k || '', fc: p.fc || '', p: p.p, n: p.n, c: c || '', $, s: s.season, me: s.club }]).sort((a, b) => b.$ - a.$).slice(0, 8); };
  const hallTop = (s, by_, n = 10) => (s.lgs || []).concat(s.sq.filter((p) => p.tm).map((p) => ({ ...lgd(s, p), on: 1 }))).filter((x) => x[by_]).sort((a, b) => b[by_] - a[by_] || a.tm - b.tm).slice(0, n);
  const TVK = 0.32; // телевидение платит за каждый тур, а не одной суммой летом
  function finish(s, m, o, sc, goals = [], how = 'sim', r = R, L0 = null) {
    if (s.nat) return natFin(s, m, o, sc, goals, r, L0); if (s.d) arrive(s, r);
    const history= s.book11 && s.book11.club===s.club ? s.book11.games : [];
    const minutes=L0 && L0.minutes11;
    const main=minutes ? Object.keys(minutes).sort((a,b)=>minutes[b]-minutes[a])[0] : way(s);
    s.book11={club:s.club,games:(history||[]).slice(-4).concat(main||'auto')};
    if (L0 && L0.tk0) setTk(s, L0.tk0); pressEnd(s, goals);
    const F0 = L0 && L0.field11 && L0.field11.stats; if (F0) s.lk9 = [0, 1].map((i) => cl(Math.round((((s.lk9 || [])[i] || 0) * 0.97 + F0[i].xg - sc[i]) * 100) / 100, -8, 8)); /* невезение копится, но не на весь сезон */
    const st0 = s.step; let res = sc[0] > sc[1] ? 'w' : sc[0] === sc[1] ? 'd' : 'l', pen = null; const eu = m.k === 'eu', cu = m.k === 'cu', lc = m.k === 'lc', su = m.k === 'sc', c0 = s.cups.length, E2 = eu && s.euro.v === 2, gr = m.gr !== undefined, G = gr && (eu ? s.euro : s.lc), slow = s.dr ? 0.6 : 1, E = eu && EURO[s.euro.cup], played = new Set(s.xi.concat((L0 && L0.off) || [])), XI = s.xi.slice(); if (L0 && L0.xi0) s.xi = L0.xi0.slice(); const my = power(s).all;
    if ((eu || cu || lc || su) && !gr && !E2 && res === 'd') { pen = pkSc(L0, my - o.r, r); res = pen[0] > pen[1] ? 'w' : 'l'; }
    const mo9 = month(s), p0 = place(s), per = inc(s) / tours(s), L = []; let sum = 0; const ek = s.nat ? 1 : revK(s) * 0.85, FC = { 'Билеты': 'tk', 'ТВ': 'tv', 'Футболки': 'cm', 'Реклама в соцсетях': 'cm', 'Футболки новичков': 'cm' }, pay = (t, n, k = ek) => { n = nice(n * 0.75 * k * (FC[t] === 'cm' && k === ek ? 0.75 : 1)); if (n > 0) { sum += n; L.push([t, n]); fin(s, FC[t] || 'pz', n); if (!FC[t]) fin(s, 'ag', -Math.round(n * PZB)); } }, EUK = 1.2, pay2 = (t, n) => pay(t, n, EUK); /* еврокубки платят в своих суммах, остальное — от оборота клуба */
    if (m.home) pay('Билеты', per * 0.38 * (1 + bLv(s, 'fa') * 0.1) * (perk(s, 'fan') ? 1.08 : 1)); pay('ТВ', per * TVK); if (!s.nat) { pay('Футболки', shirtY(s) / tours(s) / 0.75 * (res === 'w' ? 1.2 : res === 'l' ? 0.8 : 1)); pay('Реклама в соцсетях', adsY(s) / tours(s) / 0.75); if (s.s1) { pay('Футболки новичков', s.s1 / 0.75, 1); delete s.s1; } } /* спонсоры теперь платят отдельно */ if (res === 'w') pay('Премия за победу', eu ? E.win * (E2 ? (gr ? 0.38 : 0.2) : gr ? 0.5 : 1) : per * (cu || lc || su ? 0.32 : 0.22), eu ? EUK : ek); else if (res === 'd') pay('Премия за ничью', per * 0.07);
    const F2 = E2 ? euFin(s, m, sc, o, my, pay2, r, L0) : null; if (F2 && F2.pen) pen = F2.pen; if (F2 && m.final) res = F2.adv > 0 ? 'w' : 'l';
    if (gr && !E2) { const put = (id, x, y) => { const t = G.gt[id]; t[0]++; t[x > y ? 1 : x === y ? 2 : 3]++; t[4] += x; t[5] += y; }, [a, b] = gPair(G, m.gr).o, [x, y] = duel(strength(s, a) - strength(s, b), r); put(s.club, sc[0], sc[1]); put(m.id, sc[1], sc[0]); put(a, x, y); put(b, y, x); G.last = [a, b, x, y]; G.n++;
      if (G.n >= (eu ? 6 : 3)) { const p = gPlace(s, G), t = eu ? E.t : 'Кубок лиги'; if (p <= 2) { G.stage = 1; pay('Выход из группы', eu ? E.win : per * 0.6, eu ? EUK : ek); s.cnt.grp = 1; s.rep += eu ? 0.5 : 0; say(s, 'cup', `${t}: вышли из группы с ${p}-го места!`); } else { G.out = 1; say(s, 'cup', `${t}: ${p}-е место в группе, дальше идут другие.`); } } }
    if (lc && !gr) { if (res === 'w') { if (m.e === 2) { s.lc.won = 1; pay('Кубок лиги', inc(s) * 0.07); s.cups.push(['lc', s.season, s.club]); s.rep += 0.6; s.tru = cl(s.tru + 10, 0, 100); say(s, 'cup', 'Кубок лиги наш! Первый трофей сезона уже на полке.'); } else s.lc.stage++; } else s.lc.out = 1; }
    if (eu && !gr && !E2) { if (res === 'w') { if (m.e === 4) { s.euro.won = 1; pay('Победа в турнире', E.cup, EUK); s.cups.push([s.euro.cup, s.season, s.club]); s.rep += 3; s.tru = cl(s.tru + 30, 0, 100); } else s.euro.stage++; } else s.euro.out = 1; }
    if (cu) { if (res === 'w') { if (m.e === 3) { s.cup.won = 1; pay('Кубок страны', inc(s) * 0.12); s.cups.push(['cu', s.season, s.club]); s.rep += 1; s.tru = cl(s.tru + 15, 0, 100); say(s, 'cup', 'Кубок страны наш! Вся команда празднует.'); } else s.cup.stage++; } else s.cup.out = 1; }
    if (su) { s.su.done = 1; if (res === 'w') { s.su.won = 1; pay('Суперкубок', inc(s) * 0.05); s.cups.push(['sc', s.season, s.club]); s.rep += 0.4; s.tru = cl(s.tru + 6, 0, 100); say(s, 'cup', 'Суперкубок наш! Сезон начинается с трофея.'); } }
    const SP = spPay(s, { res, sc, home: m.home && !su, eu, cups: s.cups.length - c0, top: o.r > my, kid: [...played].some((i) => { const p = by(s, i); return p && ageOf(s, p) < 22; }) }); if (SP.n) { sum += SP.n; L.push(['Спонсоры', SP.n]); fin(s, 'sp', SP.n); }
    const TZ = tzPlay(s, { res, sc, home: m.home, played, goals }); { const n = TZ.reduce((a, x) => a + (x.$ || 0), 0); if (n) { sum += n; L.push(['Задания спонсоров', n]); fin(s, 'sp', n); } }
    /* месяц закрываем первым матчем следующего: его доходы и зарплаты уже идут в новый */
    if (LH && LH.bill(s)) { const w = Math.max(1, Math.round(LH.bill(s) / tours(s))); fin(s, 'st', -w); }
    if (m.k === 'lg' && !s.nat) { const w = Math.round(bill(s) * 52 / tours(s)), c = Math.round(rev(s) * opx(s) / tours(s)); /* это расходы недели, а не матча: в итог матча не входят, видны в итогах месяца */ fin(s, 'wg', -w); fin(s, 'op', -c); }
    if (s.nat) s.bud += sum; s.mor = cl(Math.round(s.mor + (res === 'w' ? 6 + sk(s, 'mo') : res === 'd' ? 0 : -6 + sk(s, 'mo')) + (60 - s.mor) * 0.09), 10, 100); s.tru = cl(s.tru + (res === 'w' ? 2 : res === 'l' && my >= o.r ? -3 : res === 'l' ? -1 : 0) * slow, 1, 100); const lvl = coachXp(s, (res === 'w' ? 4 : res === 'd' ? 2 : 1) + (res === 'w' && m.final ? 12 : 0));
    const bk_ = betEnd(s, betOf(s, m), sc, res); if (o.db) { s.mor = cl(s.mor + (res === 'w' ? 6 : res === 'l' ? -4 : 0), 10, 100); s.tru = cl(s.tru + (res === 'w' ? 3 : res === 'l' ? -2 : 0), 1, 100); if (res === 'w') { s.cnt.db = (s.cnt.db || 0) + 1; say(s, 'cup', `${derby(s.club, m.id)} за нами, ${sc.join(':')}! Город празднует.`); } }
    const asT = ((L0 && L0.ev) || []).filter((x) => x.k === 'goal' && x.as).map((x) => x.as); goals.forEach((id) => { const p = by(s, id); if (p) p.g++; }); asT.forEach((id) => { const p = by(s, id); if (p) p.a++; }); if (perk(s, 'mor')) s.mor = cl(s.mor + 1, 10, 100);
    { let n = 0; played.forEach((i) => { const p = by(s, i); if (p && p.bn) n += p.bn * (p.p === 'GK' || p.p === 'DF' ? (sc[1] ? 0 : 1) : goals.filter((q) => q === i).length + (p.p === 'MF' ? asT.filter((q) => q === i).length : 0)); }); n = Math.round(n); if (n > 0) { sum -= n; L.push(['Бонусы игрокам', -n]); fin(s, 'wg', -n); } }
    const st = stats(L0, sc, my - o.r, s.tac, r), rt = marks(s, played, XI, sc, goals, asT, res, r, L0, st, cKey(s, m)); twUp(s, 1); s.cnt.gm = (s.cnt.gm || 0) + 1; if (res === 'w') { s.cnt.w = (s.cnt.w || 0) + 1; s.cnt.run = (s.cnt.run || 0) + 1; } else s.cnt.run = 0; records(s, sc, m.id, res);
    const op = foes(s, o, sc, res, r, L0); if (m.k !== 'lg') { const V = s.vg = s.vg || {}, q = V[cKey(s, m)] = V[cKey(s, m)] || {}; op.forEach((x) => { if (x[0] && x[4]) q[x[0]] = (q[x[0]] || 0) + x[4]; }); }
    const fx = { x: XI, f: s.fm, o: fmOf(s, o.id) }, grew = week(s, r, played, L0); if (L0 && L0.fat) played.forEach((i) => { const p = by(s, i); if (p) p.f = cl(p.f - L0.fat * share(L0, i), 30, 100); }); s.cal.push({ n: st0, k: m.k, e: m.e, gr: m.gr, leg: m.leg, r: m.r, id: o.id, home: m.home ? 1 : 0, sc: sc.slice(), res, ...(st.xg && m.k === 'lg' ? { xq: Math.round(st.xg[0] * 100) * 1000 + Math.min(999, Math.round(st.xg[1] * 100)) } : {}), ...(pen ? { pen } : {}), ...(L0 && L0.et ? { et: 1 } : {}), c: eu ? s.euro.cup : undefined, ...(L0 && L0.bn && L0.bn.length ? { red: 1 } : {}), ...(res === 'w' && sc[0] - sc[1] === 1 && L0 && (L0.ev || []).filter((x) => x.k === 'goal').slice(-1).some((x) => !x.side && x.min >= 85) ? { late: 1 } : {}) });
    if (!eu && !cu && !lc && !su) {
      if (st0 === mid(s) - 1) board(s, 0.5);
      s.form.push(res); if (s.form.length > 5) s.form.shift(); const put = (id, x, y) => { const t = s.tbl[id]; t[0]++; t[x > y ? 1 : x === y ? 2 : 3]++; t[4] += x; t[5] += y; }, all = [];
      pairs(s, m.r).forEach(([h, a]) => { let x, y; if (h === s.club || a === s.club) [x, y] = h === s.club ? sc : [sc[1], sc[0]]; else [x, y] = duel(strength(s, h) - strength(s, a), r); const put2 = (c, n) => (c === s.club ? 0 : h === s.club || a === s.club ? op.forEach((q) => { if (q[0] && q[4]) s.ls[q[0]] = (s.ls[q[0]] || 0) + q[4]; }) : lgGoals(s, c, n, r)); put2(h, x); put2(a, y); put(h, x, y); put(a, y, x); all.push([h, a, x, y]); });
      s.res = all; akWeek(s, o.id, r); demand(s, r); (s.rr = s.rr || [])[m.r] = all.map(([, , x, y]) => Math.min(35, x).toString(36) + Math.min(35, y).toString(36)).join(''); flow9(s); /* до дня этого матча */ s.step++; { const q9 = (x) => Math.floor(x / tours(s) * 4); if (q9(st0 + 1) > q9(st0) || !s.bo) bloom(s); } /* четверть сезона позади: смотрим, кто вырос */ lendWeek(s); if (s.step === tours(s) - 3) { const A = s.sq.filter((p) => p.ln && p.from); if (A.length) say(s, 'contract', `Аренда кончается летом: ${A.map((p) => `${sn(p.t)} (выкуп ${mon(buyoutCost(s, p))})`).join(', ')}. Решай до конца сезона.`); } (s.ph = s.ph || []).push(place(s)); sacks(s, r); worldNews(s, r); if (s.step === mid(s)) { wput(s, 1); s.no = {}; scoutYouth(s); say(s, 'market', 'Открылось зимнее окно переходов: три тура.'); flow9(s, 1); plan9(s); const e = s.sq.filter((p) => !p.ln && p.c <= s.season && p.r >= power(s).all - 4); if (e.length) say(s, 'contract', `Контракты кончаются летом: ${e.slice(0, 4).map((p) => sn(p.t)).join(', ')}${e.length > 4 ? ' и другие' : ''}.`); } monthly(s); roundNews(s, all, r); if (s.step < tours(s)) { rcDay(s, r); tidy(s); const op = open(s), tl = s.sq.some((p) => p.tl); const interest = backing(s) / 800;
      if (tl) listedBids(s, r); else loanBids(s, r);
      if (r() < (op ? 1 : (tl ? 0.68 : 0.38) + interest)) newBid(s, r);
      if (op && r() < 0.76 + interest) newBid(s, r); if (r() < (op ? 0.4 : 0.14)) spec(s, r); if (op) moves(s, 8); if (s.mk9 !== s.season) market(s, 0.75); /* старая карьера: переходы этого сезона появятся сразу, а не со следующего окна */ if (!s.pv && s.ev === null && r() < 0.6) newEvent(s, r); } surprise(s, r);
    }
    s.last = { k: m.k, e: m.e, gr: m.gr, leg: m.leg, adv: F2 ? F2.adv : undefined, ag: F2 && F2.ag, gp: gr ? (E2 ? euView(s, s.euro.cup).t.findIndex(([c]) => c === s.club) + 1 : gPlace(s, G)) : 0, gn: E2 ? 36 : 4, lvl, spo: SP.L, tz: TZ, r: m.r, id: o.id, home: m.home, sc: sc.slice(), res, pen, et: L0 && L0.et ? 1 : 0, inc: sum, L, p0, p1: place(s), grew, how, goals: goals.slice(0, 8), rt, op, fx, st, db: o.db, bet: bk_, mins: goalMins(L0, op), dm: (L0 && L0.dm) || null, dl: (L0 && L0.dl) || null, cup: eu ? s.euro.cup : null, obj: aimsCheck(s, { res, goals, m, o, my, grew }), ach: check(s, { res, sc, my, o, goals, eu }) }; if (mo9) s.last.mo = mo9; s.last.fan = fan(s, s.last, !!(L0 && L0.bn && L0.bn.length), r); chCheck(s);
    marketDay(s, r); s.live = 0; s.lv = null; s.mkr = 0; hurt(s, played, r, L0); ((L0 && L0.bn) || []).forEach((i) => { const p = by(s, i); if (p) p.ban = Math.max(p.ban | 0, 1); }); if (s.au) { auto(s); kids9(s); } else { const ch = heal(s); if (ch && ch.length) say(s, 'team', `Состав поменялся: вместо выбывших вышли ${ch.map((i) => sn(by(s, i).t)).join(', ')}.`); } if (LH) s.last.lf = LH.after(s, { m, o, res, sc, played, goals, tz: TZ }); if (CH) s.last.vw = CH.after(s, { m, o, res, sc, played, goals, L0, xi0: (L0 && L0.xi0) || XI, min: (i) => Math.round(share(L0, i) * 90) }) || []; if (RC) RC(s, { m, o, L0, sc, res, my, xg: st.xg }); if (AR9) AR9.match(s, L0); gemTip(s); if (HT) HT.day(s, r); return s.last;
  }
  const sn = (t) => { const a = String(t).split(' '); return a.length > 1 ? a.slice(1).join(' ') : a[0]; };
  // одиннадцать соперника по его схеме с оценками: [ключ, имя, линия, оценка, голы, рейтинг]
  // у соперника тоже бывают потери: иногда к матчу не готов кто-то из лидеров
  function foeMiss(s, id, L0) {
    if (s.nat || id === s.club || rnd(s.seed, s.season, s.step, id, 'mis') > 0.22) return null; const L = L0 || keysOf(s, id).map((k) => W.P.get(k)).filter((p) => p && !p.ln).map((p) => [nowR(s, p), p]).sort((a, b) => b[0] - a[0]), C = L.length > 14 ? L.filter((x) => x[1].p !== 'GK').slice(0, 7) : []; if (!C.length) return null;
    const x = C[Math.floor(rnd(s.seed, s.season, s.step, id, 'mi2') * C.length)]; return { k: x[1].k, r: x[0], why: rnd(s.seed, s.season, s.step, id, 'mi3') < 0.7 ? 'травма' : 'дисквалификация' };
  }
  function foeXI(s, id, q = 65) {
    const L = keysOf(s, id).map((k) => W.P.get(k)).filter((p) => p && (s.nat || !p.ln)).map((p) => [nowR(s, p), p]).sort((a, b) => b[0] - a[0]), out_ = [], ms = foeMiss(s, id, L); if (ms) L.splice(L.findIndex((x) => x[1].k === ms.k), 1); const fm = fmOf(s, id), sl = SL9[fm], G9 = {}; sl.forEach((l) => { const A = G9[l] || (G9[l] = L.filter((x) => x[1].p === l)), x = A.shift(); out_.push(x ? [x[1].k, sn(x[1].t), l, 0, 0, x[0]] : ['', '', l, 0, 0, q]); });
    // внутри линии каждый на своём месте: левый слева, опорник в центре
    const cd = FM9[fm].split(' '), mis = (x, i) => (x[0] ? off(W.P.get(x[0]), cd[i]) : 1); for (let ok = true, n = 0; ok && n < 6; n++) { ok = false; for (let i = 1; i < 11; i++) for (let j = i + 1; j < 11; j++) if (sl[i] === sl[j] && mis(out_[i], j) + mis(out_[j], i) < mis(out_[i], i) + mis(out_[j], j)) { [out_[i], out_[j]] = [out_[j], out_[i]]; ok = true; } }
    return out_;
  }
  // самый опасный у соперника: сильный и ближе к нашим воротам. Опека режет его удары, но один наш занят только им
  function star(s, o) { let b = null; foeXI(s, o.id, o.r).forEach((x, i) => { const v = x[5] + ({ FW: 3, MF: 1.5 }[x[2]] || -4); if (x[0] && x[2] !== 'GK' && (!b || v > b.v)) b = { v, i, k: x[0], n: x[1], p: x[2], r: x[5] }; }); return b; }
  const markK = (s, o) => { if (!s.mkr) return [1, 1]; if (!o.mk) { const x = star(s, o); o.mk = x ? [0.95, 0.95 - cl(x.r - o.r, 0, 9) * 0.012] : [1, 1]; } return o.mk; };
  // кто забил у соперника: сильный бьёт чаще, закрытый — реже
  function foeGoal(s, o, r = R, not = []) { const L = foeXI(s, o.id, o.r), x = star(s, o), w = L.map((q, i) => ({ GK: 0, DF: 1, MF: 3, FW: 8 }[q[2]]) * (x && x.i === i ? (s.mkr ? 0.35 : 1.6) : 1) * ((not || []).includes(i) ? 0 : 1)); let u = r() * w.reduce((a, b) => a + b, 0), i = 0; while ((u -= w[i]) > 0 && i < 10) i++; return i; }
  function foes(s, o, sc, res, r, L0) {
    const out_ = foeXI(s, o.id, o.r), G = ((L0 && L0.ev) || []).filter((e) => e.k === 'goal' && e.side && e.f !== undefined).slice(0, sc[1]); G.forEach((e) => { const x = foeAt(s, o, L0, e.f, e.min); if (x[0] !== out_[e.f][0]) out_[e.f] = x; out_[e.f][4]++; }); for (let g = G.length; g < sc[1]; g++) out_[foeGoal(s, o, r)][4]++;
    out_.forEach((x) => { x[3] = mark(x[2], { d: x[5] - o.r, g: x[4], a: 0, f: sc[1], c: sc[0], sv: 0, sh: 1 }, r); }); return out_;
  }
  // оценка: 6,6 — обычный матч. Важны счёт, позиция, голы, передачи, сейвы и сколько минут сыграл
  function mark(l, q, r) {
    const back = l === 'GK' || l === 'DF', m = cl(q.f - q.c, -4, 4), n = (r() + r() + r() - 1.5) * 1.15; let v = 6.6 + n + m * 0.13 + (m > 0 ? 0.12 : m < 0 ? -0.12 : 0) + cl(q.d, -8, 8) * 0.035;
    v += q.g ? 0.95 + (q.g - 1) * 0.8 : 0; v += q.a * 0.55; if (back) v += q.c === 0 ? 0.42 : -Math.max(0, q.c - 1) * 0.17; else if (!q.f && l === 'FW') v -= 0.22; if (l === 'GK') v += Math.min(1.3, q.sv * 0.13); if (q.sh < 0.5 && !q.g && !q.a) v = 6.4 + (v - 6.4) * 0.45; if (q.red) v -= 1.6;
    return Math.round(cl(v, 3.5, 10) * 10) / 10;
  }
  // цифры матча: удары, в створ, владение. Берутся из настоящих событий, владение — из силы и тактики
  function stats(L0, sc, d, tac, r) { const n = (side, k) => ((L0 && L0.ev) || []).filter((e) => (e.side | 0) === side && k.includes(e.k)).length, S = [0, 1].map((i) => { const on = Math.max(sc[i], n(i, ['goal', 'save'])); return [on + n(i, ['miss']) + Math.floor(r() * 4) + 2, on]; }), T = (L0 && L0.tac) || tac; const F9 = L0 && L0.field11 && L0.field11.stats; return { ...(F9 ? { xg: F9.map((x) => Math.round(x.xg * 100) / 100) } : {}), sh: S.map((x) => x[0]), on: S.map((x) => x[1]), cd: L0 && L0.cd ? ['y', 'r'].map((k) => [0, 1].map((i) => L0.cd.filter((c) => c[1] === i && (c[3] === k || (k === 'y' && c[4]))).length)) : null, cn: L0 && L0.cn ? L0.cn.map((x, i) => x + Math.floor(r() * 3) + 1) : null, ps: Math.round(cl(50 + d * 0.9 + ({ k: 6, c: -7, p: 2 }[T] || 0) + (r() - 0.5) * 10, 24, 76)) }; }
  const goalMins = (L0, op) => ((L0 && L0.ev) || []).filter((e) => e.k === 'goal').slice(0, 12).map((e) => [minT(e), e.side | 0, e.side ? (op && e.f !== undefined && op[e.f][1]) || 0 : e.who || 0]);
  // оценки за матч и настроение: играет — доволен, сильный сидит — обижается; обещание места проверяется
  function marks(s, played, XI, sc, goals, asT, res, r, L0, st, ck) {
    const out_ = [], P = power(s).all; s.sq.forEach((p) => { p.tk = Math.max(0, (p.tk || 0) - 1);
      if (played.has(p.i)) { const g = goals.filter((i) => i === p.i).length, a = asT.filter((i) => i === p.i).length, v = mark(p.p, { d: eff(p) - P, g, a, f: sc[0], c: sc[1], sv: p.p === 'GK' && st ? st.on[1] - sc[1] : 0, sh: share(L0, p.i), red: ((L0 && L0.bn) || []).includes(p.i) }, r) + (((L0 && L0.pm) || {})[p.i] || 0); p.lr = Math.round(cl(v, 3.5, 10) * 10) / 10; if (ck) stAdd(p, ck, g, a, p.lr); p.gm++; p.rs = Math.round((p.rs + p.lr) * 10) / 10; p.h = cl(Math.round(p.h + (p.lr - 6.8) * 5 + (res === 'w' ? 3 : res === 'l' ? -2 : 0.5) + (65 - p.h) * 0.12), 0, 100); form5(s, p); p.pr = 0; p.tm = (p.tm || 0) + 1; p.tg = (p.tg || 0) + g; out_.push([p.i, p.lr, g, a]); }
      else { p.h = cl(p.h - (out(p) ? 0 : p.r >= P + 1 ? 4 : p.r >= P - 2 ? 2 : p.h > 55 ? 1 : 0), 0, 100); if (p.pr) { p.pr--; if (!p.pr) { p.h = cl(p.h - 22, 0, 100); say(s, 'mood', `${sn(p.t)} обижен: место в составе ты обещал, а он не играл.`, p.i); } } if (p.h < 30 && !p.sad) { p.sad = 1; say(s, 'mood', `${sn(p.t)} недоволен, что мало играет. Поговори с ним.`, p.i); } }
      if (p.h > 50) p.sad = 0; });
    return out_.sort((a, b) => b[1] - a[1]);
  }
  // травмы и удаления; уставших ломает чаще, база бережёт
  function hurt(s, played, r, L0) {
    s.sq.forEach((p) => { if (p.inj > 0) { p.inj--; if (!p.inj) say(s, 'fit', `${sn(p.t)} вылечился и снова готов играть.`, p.i); } if (p.ban > 0) p.ban--; }); let n = s.sq.filter((p) => p.inj > 0).length;
    if (L0 && L0.cd) { // матч шёл по минутам: всё уже случилось на поле, пятая жёлтая — пропуск матча
      (L0.ih || []).forEach(([i, k, nm]) => { const p = by(s, i); if (p && k > 0) { p.inj = k; say(s, 'inj', `${sn(p.t)}: ${nm || 'травма'}. Пропустит ${k} ${k === 1 ? 'матч' : k < 5 ? 'матча' : 'матчей'}.`, p.i); } });
      (L0.bn || []).forEach((i) => { const p = by(s, i); if (p) say(s, 'ban', `${sn(p.t)} удалён и пропустит следующий матч.`, p.i); });
      L0.cd.forEach((c) => { const p = !c[1] && c[3] === 'y' && by(s, c[2]); if (!p || (L0.bn || []).includes(p.i)) return; p.yc = (p.yc || 0) + 1; if (p.yc >= 5) { p.yc = 0; p.ban = 1; say(s, 'ban', `Пятая жёлтая: ${sn(p.t)} пропустит следующий матч.`, p.i); } }); return;
    }
    s.sq.forEach((p) => { if (!played.has(p.i)) return; if (n < 4 && r() < 0.0085 * (p.f < 60 ? 2.6 : p.f < 72 ? 1.5 : 1) * (1 - bLv(s, 'me') * 0.11)) { n++; p.inj = Math.max(1, 1 + Math.floor(r() * r() * 7) - Math.floor(bLv(s, 'me') / 2)); say(s, 'inj', `${sn(p.t)} травмирован: пропустит ${p.inj} ${p.inj === 1 ? 'матч' : p.inj < 5 ? 'матча' : 'матчей'}.`, p.i); } else if (p.p !== 'GK' && r() < 0.005) { p.ban = 1; say(s, 'ban', `${sn(p.t)} удалён и пропустит следующий матч.`, p.i); } });
  }
  // у каждого клуба есть главный бомбардир: он бьёт пенальти и забивает заметно больше остальных. L: [ключ, вес]
  const main9 = (L) => { const b = L.reduce((a, x) => (!a || x[1] > a[1] ? x : a), null); if (b) b[1] *= 1.6; return L; };
  // голы других клубов — настоящим игрокам: таблица бомбардиров лиги
  function lgGoals(s, club, n, r) { if (!n) return; const id = [club, s.seed, s.season, Object.keys(s.mv).length].join('|'); const L = topCache[id] || (topCache[id] = main9(keysOf(s, club).map((k) => W.P.get(k)).filter((p) => p.p !== 'GK').sort((a, b) => b.r - a.r).slice(0, 11).map((p) => [p.k, { DF: 1, MF: 3, FW: 8 }[p.p] * (1 + Math.max(0, nowR(s, p) - 70) * 0.045) * (1 + SZ(s, p.k, s.season) * 0.25)]))); const sum = L.reduce((a, x) => a + x[1], 0); for (let q = 0; q < n && L.length; q++) { let u = r() * sum, k = L[0][0]; for (const [kk, w] of L) { u -= w; if (u <= 0) { k = kk; break; } } s.ls[k] = (s.ls[k] || 0) + 1; } const K = Object.keys(s.ls); if (K.length > 140) K.filter((k) => s.ls[k] < 2).slice(0, 40).forEach((k) => delete s.ls[k]); }
  function scorers(s, n = 15) { return Object.entries(s.ls || {}).map(([k, g]) => { const p = W.P.get(k); return p && { k, t: p.t, c: clubOf(s, k) || p.c, g }; }).filter(Boolean).concat(s.sq.filter((p) => p.g).map((p) => ({ k: p.k, i: p.i, t: p.t, c: s.club, g: p.g, me: 1 }))).sort((a, b) => b.g - a.g).slice(0, n); }
  function roundNews(s, all, r) { if (s.step % 5 === 3) { const L = D.FUN.map((_, i) => i).filter((i) => !(s.fn || []).includes(i)), i = L[Math.floor(r() * L.length)]; s.fn = [i].concat(s.fn || []).slice(0, 26); say(s, 'news', D.FUN[i]); return; } const up = all.filter(([h, a, x, y]) => h !== s.club && a !== s.club && x !== y).map(([h, a, x, y]) => [strength(s, x > y ? a : h) - strength(s, x > y ? h : a), x > y ? h : a, x > y ? a : h, `${Math.max(x, y)}:${Math.min(x, y)}`]).sort((a, b) => b[0] - a[0])[0]; if (up && up[0] >= 5) say(s, 'news', [`Сенсация тура: ${up[1]} обыграл ${up[2]}, ${up[3]}.`, `${up[2]} споткнулся: ${up[1]} победил ${up[3]}.`, `Никто не ждал: ${up[1]} сильнее, чем ${up[2]}, ${up[3]}.`, `${up[1]} удивил всех. ${up[2]} повержен, ${up[3]}.`][s.step % 4]); else if (s.step % 4 === 0) { const T = table(s); say(s, 'news', `Лидер чемпионата: ${T[0][0]}, ${pts(T[0][1])} очк. Второй: ${T[1][0]}, ${pts(T[1][1])}.`); } }
  // ---------- задачи правления: две на сезон, премия и доверие ----------
  // три задачи разного рода: деньги, молодёжь, игра. n — сколько сделано, of — сколько нужно, $ — сколько правление даст на трансферы
  const AIMSH = { kid: 'Молодёжь', ow: 'Своя школа', up: 'Рост игроков', gf: 'Голы', cup: 'Кубок', lc: 'Кубок лиги', win: 'Победы дома', dry: 'Без голов', top: 'Сильный соперник', sell: 'Продажи', bank: 'Касса' };
  const aimT = (s, k) => Math.max(0.25, 1 - s.step / tours(s)), wk1 = (s, n, k) => Math.max(k || 1, Math.round(n * aimT(s)));
  // [название, что сделать, сколько нужно, прибавка за матч или { set } — значение целиком, иконка, доля дохода в премию]
  const AIMS = {
    kid: ['Дай шанс молодым', (n) => `${n} выходов в основе игрокам до 21 года`, (s) => wk1(s, tours(s) * 0.9, 4), (s, c) => s.xi.filter((i) => { const p = by(s, i); return p && year(s) - p.y <= 21; }).length, 'ac', 0.08],
    ow: ['Своя школа', (n) => `${n} ${n > 1 ? 'воспитанника сыграют' : 'воспитанник сыграет'} по 5 матчей за основу`, (s) => (s.up.ac > 4 ? 2 : 1), (s) => ({ set: s.sq.filter((p) => p.ow && p.gm >= 5).length }), 'ac', 0.09],
    up: ['Развивай игроков', (n) => `Прибавь команде ${n} рейтинга тренировками`, (s) => wk1(s, 15, 4), (s, c) => (c.grew || []).length, 'up', 0.08],
    gf: ['Забивай больше', (n) => `${n} голов за сезон`, (s) => wk1(s, tours(s) * 1.5, 6), (s, c) => c.goals.length, 'ball', 0.08], cup: ['Удиви в кубке', (n) => 'Дойди до полуфинала кубка страны', () => 2, (s) => ({ set: s.cup ? s.cup.stage : 0 }), 'league', 0.09], lc: ['Кубок лиги', (n) => 'Выйди из группы Кубка лиги', () => 1, (s) => ({ set: s.lc && s.lc.stage > 0 ? 1 : 0 }), 'league', 0.08],
    win: ['Радуй своих', (n) => `${n} побед дома`, (s) => wk1(s, tours(s) * 0.29, 2), (s, c) => (c.m.home && c.res === 'w' ? 1 : 0), 'home', 0.08], dry: ['Сухая оборона', (n) => `${n} матчей без пропущенных`, (s) => wk1(s, tours(s) * 0.31, 2), (s) => (s.cal[s.cal.length - 1].sc[1] === 0 ? 1 : 0), 'shld', 0.08],
    top: ['Бей сильных', (n) => `Обыграй ${n} соперников сильнее нас`, (s) => wk1(s, tours(s) * 0.12, 2), (s, c) => (c.res === 'w' && c.o && c.o.r > c.my ? 1 : 0), 'bolt', 0.1],
    sell: ['Торгуй с умом', (n) => `Продай игроков на ${mon(n)}`, (s) => nice(avg(s.sq.map((p) => valM(s, p))) * 1.6), () => 0, 'market', 0.08],
    bank: ['Копи запас', (n) => `Доведи кассу до ${mon(n)}`, (s) => nice(s.bud + inc(s) * 0.25), (s) => ({ set: s.bud }), 'bag', 0.08],
  };
  const AIMG = [['sell', 'bank'], ['kid', 'ow', 'up'], ['gf', 'cup', 'lc', 'win', 'dry', 'top']];
  const aimNew = (s, k) => ({ k, n: 0, of: AIMS[k][2](s), $: nice(inc(s) * AIMS[k][5]) });
  function aims(s) {
    const c = chOn(s), ok = (k) => (k !== 'cup' || (s.cup && !s.cup.out && s.cup.stage < 2)) && (k !== 'lc' || (s.lc && !s.lc.out && !s.lc.stage)) && (k !== 'top' || rank(s.club, s) > 3) && !(c && c.nobuy && AIMG[0].includes(k));
    s.obj = AIMG.map((G) => G.filter(ok).sort((a, b) => rnd(s.seed, s.season, a) - rnd(s.seed, s.season, b))[0]).filter(Boolean).map((k) => aimNew(s, k)); s.ob3 = 1;
  }
  // в начатой карьере старые две задачи остаются, недостающие добавляем
  function aims3(s) { if (s.ob3 || s.nat || s.step >= tours(s) * 0.8) return; const old = (s.obj || []).filter((o) => AIMS[o.k]); aims(s); const used = AIMG.map((G) => old.find((o) => G.includes(o.k))); s.obj = AIMG.map((G, i) => used[i] || s.obj.find((o) => G.includes(o.k))).filter(Boolean); s.obj.forEach((o) => { if (!o.$) o.$ = nice(inc(s) * AIMS[o.k][5]); }); }
  function aimAdd(s, o, v) { if (o.ok) return 0; o.n = v && v.set !== undefined ? cl(v.set, 0, o.of) : Math.min(o.of, o.n + v); if (o.n < o.of) return 0; o.ok = 1; const $ = o.$ || nice(inc(s) * AIMS[o.k][5]); s.bud += $; s.tru = cl(s.tru + 8, 0, 100); say(s, 'board', `Задача правления выполнена: ${AIMS[o.k][0].toLowerCase()}. На трансферы: ${mon($)}.`); return $; }
  function aimsCheck(s, c) { const out_ = []; aims3(s); (s.obj || []).forEach((o) => { const $ = aimAdd(s, o, AIMS[o.k][3](s, c)); if ($) out_.push([o.k, $]); }); return out_; }
  // продажа засчитывается сразу, не дожидаясь матча
  const aimSell = (s, $) => { if (s.nat) return; aims3(s); (s.obj || []).forEach((o) => { if (o.k === 'sell') aimAdd(s, o, $); }); };
  // ---------- разговор с игроком: тема, реплика, ответ тренера, иногда второй вопрос. Раз в два матча ----------
  const TK = () => (typeof CAREER_TALKS !== 'undefined' ? CAREER_TALKS : typeof module !== 'undefined' ? require('./data/careertalks.js') : null);
  const traitOf = (p) => { const K = ['work', 'joker', 'proud', 'quiet', 'star']; return K[hash('характер' + (p.k || p.t)) % 5]; };
  const talkSt = (s, p, t) => { const a = ageOf(s, p), m = p.lr || 0; return t === 'form' ? (p.inj ? 'inj' : !m ? 'mid' : m >= 7.2 ? 'hot' : m < 6.5 ? 'cold' : 'mid') : t === 'place' ? (s.cap === p.i ? 'cap' : s.xi.includes(p.i) ? 'xi' : 'bench') : t === 'future' ? (!p.ln && p.c <= s.season ? 'end' : a >= 32 ? 'old' : a <= 20 ? 'kid' : 'ok') : t === 'grow' ? (p.r < p.pt ? 'grow' : 'peak') : t === 'team' ? (s.mor >= 55 ? 'up' : 'down') : t === 'foe' ? (() => { const m = next(s), o = m && opp(s, m); return o && (derby(s.club, m.id) || m.final || o.r > power(s).all + 1) ? 'big' : 'std'; })() : p.nw === wid(s) ? 'new' : p.h < 45 ? 'sad' : 'ok'; };
  const mix9 = (L, r) => L.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), any = (L, r) => L[Math.floor(r() * L.length)];
  function talkOpen(s, id, t, r = R) { const p = by(s, id), T = TK(); if (!p || p.tk || p.lo || !T || !T.T[t]) return null; const st = talkSt(s, p, t), q = T.T[t].s[st]; return { t, st, n: 0, say: any(q.say, r), r: mix9(q.r, r).slice(0, 4) }; }
  // подходит ли тон: общая уместность + характер + настроение
  const FIT = { praise: { hot: 0.95, mid: 0.7, cold: 0.25, bench: 0.35 }, push: { hot: 0.55, mid: 0.7, cold: 0.45, bench: 0.6, sad: 0.25, inj: 0.1, ok: 0.55, grow: 0.8, peak: 0.6 }, joke: { sad: 0.35, cold: 0.4, inj: 0.55, bench: 0.35, hot: 0.8 }, calm: { cold: 0.85, sad: 0.9, inj: 0.9, bench: 0.45 }, promise: {}, honest: { cold: 0.6, bench: 0.6, end: 0.85, peak: 0.6 }, help: { cold: 0.85, sad: 0.75 } }, FIT0 = { praise: 0.8, push: 0.6, joke: 0.65, calm: 0.72, promise: 0.85, honest: 0.72, help: 0.8 };
  function talkSay(s, id, o, i, r = R) {
    const p = by(s, id), T = TK(), a = o && o.r && o.r[i]; if (!p || !a || (o.n === 0 && p.tk) || o.done) return null; const [tone, me] = a, tr = T.MOOD[traitOf(p)][1][tone] || 0, ok = r() < cl((FIT[tone][o.st] || FIT0[tone]) + tr + (p.h > 75 ? 0.06 : p.h < 35 ? -0.1 : 0) - (tone === 'promise' && p.pr ? 0.35 : 0), 0.05, 0.97), k = o.n ? 0.5 : 1, fx = []; p.tk = 2;
    const h0 = p.h; p.h = cl(p.h + Math.round((ok ? { praise: 11, push: 5, joke: 9, calm: 10, promise: 13, honest: 8, help: 8 } : { praise: -4, push: -9, joke: -6, calm: -4, promise: -5, honest: -6, help: -3 })[tone] * k), 0, 100); if (p.h !== h0) fx.push(['h', p.h - h0]);
    if (ok && tone === 'promise' && !o.n) { p.pr = 3; fx.push(['pr', 3]); } if (ok && (tone === 'push' || tone === 'help') && !o.n && !p.ln) { if (p.r < p.pt) { p.x += tone === 'help' ? 4 : 3; grow(p); } else { p.br = (p.br || 0) + 2; through(s, p); } fx.push(['x', 1]); }
    if (ok && tone === 'calm' && !o.n && p.f < 96) { p.f = cl(p.f + 4, 0, 100); fx.push(['f', 4]); } if (ok && s.cap === id && !o.n) { s.mor = cl(s.mor + 2, 10, 100); fx.push(['m', 2]); }
    const out9 = { ok: ok ? 1 : 0, me, say: any((ok ? T.OK : T.NO)[tone], r), fx }; if (ok && !o.n && r() < 0.7) { const q = any(T.MORE, r); out9.next = { t: o.t, st: 'more', n: 1, say: q[0], r: mix9(q[1], r) }; } o.done = 1; return out9;
  }
  // короткий разговор одной фразой: для событий и проверок
  function chat(s, id, w) {
    const p = by(s, id); if (!p || p.tk) return null; p.tk = 3; const m = p.lr || 0;
    if (w === 'praise') { if (m >= 7) { p.h = cl(p.h + 12, 0, 100); return [1, 'Приятно, что ты заметил. Буду стараться ещё.']; } p.h = cl(p.h - 4, 0, 100); return [0, 'Да ладно, тренер, я же сам видел, как сыграл.']; }
    if (w === 'push') { if (m && m < 6.7) { p.h = cl(p.h + 4, 0, 100); if (p.r < p.pt) { p.x += 3; grow(p); } return [1, 'Понял. На тренировке отработаю вдвойне.']; } p.h = cl(p.h - 9, 0, 100); return [0, 'Я и так выкладываюсь. Обидно слышать.']; }
    if (w === 'promise') { p.h = cl(p.h + 14, 0, 100); p.pr = 3; return [1, 'Спасибо! Жду своего шанса в ближайших трёх матчах.']; } return null;
  }
  // ---------- контракты: c — последний сезон по контракту ----------
  // Игрок вырос и тащит команду — хочет платы по игре. p.dm = [когда попросил, сколько раз напомнил]. Молчим: настроение падает, потом агент сам ищет ему клуб
  function demand(s, r = R) {
    if (s.nat) return; const t = s.season * 100 + s.step; for (const p of s.sq) if (p.dm && t - p.dm[0] >= (t - p.dm[0] > 60 ? 70 : 6) && p.dm[1] < 3) { p.dm = [t, p.dm[1] + 1]; p.h = cl(p.h - 9, 0, 100); if (p.dm[1] === 2 && !p.tl) { p.tl = 1; delete p.ns; say(s, 'mood', `${sn(p.t)} не дождался нового контракта и хочет уйти. Агент ищет ему клуб.`, p.i); } else if (p.dm[1] === 1) say(s, 'mood', `${sn(p.t)} ждёт ответа по контракту и начинает злиться.`, p.i); }
    if (r() > 0.3 || s.sq.filter((p) => p.dm).length > 2) return; const L = s.sq.filter((p) => !p.dm && !p.ln && !p.lo && p.nc !== s.season && p.c > s.season && p.gm > 7 && p.rs / p.gm >= 7 && renewW(s, p) >= wageOf(s, p) * 1.2).sort((a, b) => b.rs / b.gm - a.rs / a.gm); if (!L.length) return;
    const p = L[0]; p.dm = [t, 0]; say(s, 'mood', `${sn(p.t)} играет лучше, чем получает. Просит новый контракт: ${renewW(s, p)} тыс. € в неделю вместо ${wageOf(s, p)}.`, p.i);
  }
  const renewYears = (s, p) => (ageOf(s, p) > 32 ? 1 : 3), renewCost = (s, p) => nice(Math.min(valM(s, p) * 0.06, inc(s) * 0.07) * (p.h < 45 ? 1.6 : p.h > 80 ? 0.8 : 1));
  function renew(s, id, o) { const p = by(s, id); if (!p || p.ln || (p.c > s.season + 1 && !p.dm)) return null; if (p.h < 25) return 'no'; const $ = o && o.w ? o.sb || 0 : renewSum(s, p), w = o ? o.w || renewO(s, p, o) : renewW(s, p); if (!fitW(s, p, w)) return 'cap'; if (s.bud < $) return false; s.bud -= $; p.wg = w; setO(s, p, o, w); p.c = Math.min(s.season + 4, Math.max(p.c, s.season) + ((o && o.y) || renewYears(s, p))); if (p.dm) { if (p.dm[1] > 1) p.tl = 0; delete p.dm; } p.nc = s.season; p.h = cl(p.h + 6, 0, 100); if (CH && p.vw) CH.signed(s, p); return $; }
  // ---------- просмотр академии: трое летом и трое зимой ----------
  function scoutYouth(s) { const L = []; for (let k = 0; k < 3 + Math.floor((s.up.sc + 1) / 2); k++) { const p = youth(s, ORDER[1 + Math.floor(R() * 3)]); s.sq.pop(); s.nid--; p.r = Math.max(45, p.r + Math.floor(R() * 5) - 1); p.pt = Math.max(p.r + 2, p.pt); L.push({ t: p.t, p: p.p, r: p.r, pt: p.pt, y: p.y - (R() < 0.4 ? 1 : 0) }); } s.yt = L; }
  const youthCost = (s, y) => nice(cost(s, y.r, null, year(s) - y.y) * 0.6 + 10);
  // ---------- молодёжная команда U19 ----------
  // s.ak — ребята академии: свой состав, свои матчи и рост; в основу их поднимает тренер. n — сколько туров с нами, x — опыт до +1
  const akCap = (s) => 8 + Math.floor(s.up.ac / 2), akFocN = (s) => 1 + (s.up.ac > 2 ? 1 : 0) + (s.up.ac > 6 ? 1 : 0), AKL = 19;
  const akNew = (s, y) => ({ t: y.t, p: y.p, r: y.r, pt: y.pt, y: y.y, i: (s.an = (s.an || 0) + 1), x: 0, n: 0, g: 0, gm: 0, r0: y.r });
  function akBorn(s, l, r = R) { const p = youth(s, l, r); s.sq.pop(); s.nid--; return { t: p.t, p: p.p, r: p.r, pt: p.pt, y: p.y + (s.yu && s.yu.includes(p.t) ? 0 : r() < 0.45 ? 1 : 0) }; }
  function ak(s) { if (s.ak || s.nat) return s.ak || []; const q = s.seed; let n = 0; const r = () => rnd(q, s.club, 'u19', s.season, n++); s.ak = []; ['GK', 'DF', 'DF', 'MF', 'MF', 'FW'].forEach((l) => s.ak.push(akNew(s, akBorn(s, l, r)))); s.ay = null; return s.ak; }
  const akBy = (s, i) => ak(s).find((p) => p.i === i);
  // потолок сразу не виден: чем дольше парень с нами, тем уже вилка
  function akPot(s, p) { const w = Math.max(0, 9 - Math.floor(s.up.ac / 3) - Math.floor((p.n || 0) / 3)), a = Math.floor(rnd(s.seed, 'akp', p.t) * (w + 1)); return w ? [Math.max(p.r, p.pt - a), Math.min(96, p.pt - a + w)] : [p.pt, p.pt]; }
  const akReady = (s, p) => { const L = s.sq.filter((q) => q.p === p.p && !q.lo).sort((a, b) => b.r - a.r), n = { GK: 1, DF: 5, MF: 4, FW: 3 }[p.p]; return p.r >= (L[n] ? L[n].r : 0) - 1; };
  // игра U19: сила — лучшие ребята, пустые места закрывают дети слабее
  const u19 = (s, c) => 54 + (W.C.get(c).s0 - 58) * 0.42, akPow = (s) => { const L = ak(s).map((p) => p.r).sort((a, b) => b - a).slice(0, 11), g = u19(s, s.club) - 3; while (L.length < 11) L.push(g); return L.reduce((a, b) => a + b, 0) / 11; };
  function akWeek(s, opp, r = R) {
    if (s.nat) return; const A = ak(s), T = tours(s); s.ay = s.ay || { p: 0, w: 0, d: 0, l: 0, f: [] }; const Y = s.ay;
    if (opp && W.C.get(opp)) { const sc = duel(akPow(s) - u19(s, opp), r), F = A.filter((p) => p.p !== 'GK'), g = []; for (let n = 0; n < sc[0] && F.length; n++) { const k = F.map((p) => (p.p === 'FW' ? 5 : p.p === 'MF' ? 3 : 1) * Math.exp((p.r - 55) / 9)); let u = r() * (k.reduce((a, b) => a + b, 0) * 1.25); const z = F.find((p, i) => (u -= k[i]) < 0); if (z) { z.g++; g.push(z.t); } } A.forEach((p) => { p.gm++; }); const q = sc[0] > sc[1] ? 'w' : sc[0] === sc[1] ? 'd' : 'l'; Y[q]++; Y.p += q === 'w' ? 3 : q === 'd' ? 1 : 0; Y.f.push(q); if (Y.f.length > 5) Y.f.shift(); Y.m = { c: opp, sc, g }; const h = g.find((t) => g.filter((x) => x === t).length > 2); if (h) say(s, 'kid', `${sn(h)} забил трижды за молодёжку. U19 обыграла ${opp} ${sc.join(':')}.`); }
    A.forEach((p) => { p.n++; const foc = (s.af || []).includes(p.i), last = Y.m && Y.m.g.includes(p.t); if (p.r >= p.pt) return; p.x += (3.9 + pw(s.up.ac) * 0.28) / T * (foc ? 1.7 : 1) * (0.6 + r() * 0.8) * (last ? 1.25 : 1) * cl((p.pt - p.r) / 8, 0.35, 1.2); while (p.x >= 1 && p.r < p.pt) { p.x--; p.r++; if (!p.rd && akReady(s, p)) { p.rd = 1; say(s, 'kid', `${sn(p.t)} из молодёжки уже не слабее запасных. Можно поднимать в основу.`); } } });
  }
  // место в молодёжной лиге: очки соперников считаются из их силы и постоянной случайности
  function akTab(s) { const me = s.ay ? s.ay.p : 0, n = s.ay ? s.ay.w + s.ay.d + s.ay.l : 0, C = clubs(s).filter((c) => c !== s.club), avg = C.reduce((a, c) => a + u19(s, c), 0) / Math.max(1, C.length); return 1 + C.filter((c) => { const k = cl(0.37 + (u19(s, c) - avg) * 0.03, 0.12, 0.75); let q = 0; for (let i = 0; i < n; i++) { const u = rnd(s.seed, s.season, 'u19', c, i); q += u < k ? 3 : u < k + 0.25 ? 1 : 0; } return q > me; }).length; }
  function akFoc(s, i) { s.af = (s.af || []).filter((x) => akBy(s, x)); if (s.af.includes(i)) s.af = s.af.filter((x) => x !== i); else { if (s.af.length >= akFocN(s)) return false; s.af.push(i); } return true; }
  function akUp(s, i) { const p = akBy(s, i); if (!p || s.sq.length >= MAX) return null; s.ak = s.ak.filter((q) => q !== p); s.af = (s.af || []).filter((x) => x !== i); const q = add(s, { t: p.t, p: p.p, r: p.r, pt: p.pt, y: p.y, c: s.season + 3 }); q.nw = wid0(s); q.h = 85; q.ow = 1; return q; }
  function akOut(s, i) { const p = akBy(s, i); if (!p) return false; s.ak = s.ak.filter((q) => q !== p); s.af = (s.af || []).filter((x) => x !== i); return true; }
  // лето: кому исполнилось 20, тот либо идёт в основу, либо уходит; на их место приходят новые
  function akYear(s, r = R) { const up = [], out = []; ak(s).slice().forEach((p) => { if (year(s) - p.y <= AKL) { p.g = p.gm = 0; p.r0 = p.r; return; } if ((akReady(s, p) || p.pt >= power(s).all) && akUp(s, p.i)) up.push(p.t); else { akOut(s, p.i); out.push(p.t); } }); s.ay = null; const born = [], N = 2 + (s.up.ac > 3 ? 1 : 0) + (s.up.ac > 7 ? 1 : 0); for (let k = 0; k < N && s.ak.length < akCap(s); k++) { const l = ORDER.map((x) => [x, s.ak.filter((q) => q.p === x).length / { GK: 1, DF: 3, MF: 3, FW: 2 }[x]]).sort((a, b) => a[1] - b[1])[0][0], y = akNew(s, akBorn(s, l, r)); s.ak.push(y); born.push(y.t); } if (up.length) say(s, 'kid', `Из молодёжки в основу перешли: ${up.map(sn).join(', ')}.`); if (out.length) say(s, 'kid', `Выросли из молодёжки и ушли: ${out.map(sn).join(', ')}.`); return born; }
  function takeYouth(s, i) { const y = s.yt[i], $ = y && youthCost(s, y); if (!y || s.bud < $ || ak(s).length >= akCap(s)) return null; s.bud -= $; s.yt.splice(i, 1); const p = akNew(s, y); s.ak.push(p); return p; }
  const noYouth = (s, i) => !!(s.yt[i] && s.yt.splice(i, 1));
  // рост как в жизни: до двадцати быстро, к двадцати пяти почти всё. Решают минуты на поле и оценки, база и тренировки помогают.
  // Подросток в основе прибавляет за сезон 3–5, на скамейке 1–2; с лучшей базой и личным вниманием до 7–8
  const PK9 = { GK: 2, DF: 1, MF: 0, FW: -1 }; // расцвет по линиям (модель ChatGPT, season): вратари зреют позже всех, нападающие раньше
  const PACE = (a) => (a <= 18 ? 1.2 : a <= 20 ? 1.05 : a <= 22 ? 0.85 : a <= 24 ? 0.6 : a <= 27 ? 0.36 : a <= 32 ? 0.24 : 0.2);
  // запас роста у взрослых: у каждого свой, к тридцати пяти его нет
  const potX = (k, a) => (a <= 24 || !k ? 0 : Math.floor(rnd('potx', k) * (a <= 28 ? 3.4 : a <= 31 ? 2.5 : a <= 34 ? 1.6 : 0)));
  // потенциал игрока чужого клуба и куда он идёт: 1 растёт, -1 падает
  const potV = (s, p) => { const a = ageOf(s, p), r = nowR(s, p); return Math.min(97, Math.max(r, a <= 24 ? potS(s, p) : Math.max(a < 30 ? potS(s, p) : r, r + (trend(s, p) < 0 ? 0 : potX(p.k, a))))); }, potT = (s, p) => { const t = trend(s, p); return t > 0 ? 1 : t < 0 || ageOf(s, p) > 33 ? -1 : 0; };
  const potD = (p) => (p.p0 === undefined ? 0 : Math.sign(p.pt - p.p0)); // у своих: против начала сезона
  // Потолок поднимается редко: раз за сезон и не больше трёх раз за карьеру, после 29 лет никогда. Чем он выше, тем реже (до 28.12 росли без предела, все становились 97)
  // сильные сезоны игрока: каждый открывает ещё один прорыв потолка, поэтому лидер с годами оценок 7,3+ не застревает
  // планка у линий своя: защитник и вратарь почти не получают 7,3. Крепкие сезоны тоже идут в счёт: три таких — ещё один прорыв
  const HOT = { GK: 6.95, DF: 6.98, MF: 7.12, FW: 7.25 }, STD = { GK: 6.6, DF: 6.6, MF: 6.5, FW: 6.7 }, hotY = (p) => (p.sh || []).filter((x) => Array.isArray(x) && x[2] >= 18 && x[5] >= HOT[p.p]), hotN = (p) => hotY(p).length + (p.gm >= 18 && p.rs / p.gm >= HOT[p.p] ? 1 : 0) + Math.floor((p.sh || []).filter((x) => Array.isArray(x) && x[2] >= 25 && x[5] >= STD[p.p] && x[5] < HOT[p.p]).length / 3);
  // перерос свой клуб — дальше растёт медленно: для следующего шага нужны соперники посильнее
  const small9 = (s, p) => cl(1 - (p.r - ((W.C.get(s.club) || {}).s0 || p.r) - 7) * 0.08, 0.25, 1);
  // большой скачок после отличного сезона: не всегда. Шанс растёт с оценкой, голами и числом сильных сезонов без скачка. [шанс, плюс к рейтингу]
  function leap(s, p) {
    const a = ageOf(s, p), v = p.gm ? p.rs / p.gm + 7.25 - HOT[p.p] : 0; if (p.ln || p.lo || p.gm < Math.max(18, tours(s) * 0.5) || v < 7.3 || a > 30 || (p.lj && s.season - p.lj < 2)) return [0, 0];
    const wait = hotY(p).filter((x) => x[0] > (p.lj || 0)).length, out = (p.g + p.a * 0.6) / p.gm, star = p.p === 'FW' ? out >= 0.55 : p.p === 'MF' ? out >= 0.35 : v >= 7.5;
    return [cl((cl((v - 7.25) * 1.3, 0.05, 0.45) + (star ? 0.1 : 0) + wait * 0.1) * (a > 28 ? 0.55 : 1) * (p.r >= 88 ? 0.3 : p.r >= 84 ? 0.55 : 1) * small9(s, p), 0, 0.85), a <= 24 || v >= 7.6 ? 3 : 2];
  }
  const LMAX = 3, mayUp = (s, p) => p.lus !== s.season && (p.lu || 0) < LMAX + Math.min(6, hotN(p)) && p.pt < 95 && ageOf(s, p) <= 29, lift = (s, p, n = 1, r = R) => { if (!mayUp(s, p) || r() > (p.pt >= 91 ? 0.25 : p.pt >= 87 ? 0.5 : 1) * small9(s, p) * ((p.lu || 0) >= LMAX ? 0.6 : 1)) return 0; p.lus = s.season; p.lu = (p.lu || 0) + 1; const a = p.pt; p.pt = Math.min(95, Math.max(p.pt, p.r) + n); return p.pt - a; };
  // пять матчей подряд двигают потолок в любом возрасте: сильная серия вверх, провальная вниз; за сезон не больше двух раз в каждую сторону
  function form5(s, p) {
    if (s.nat) return; if (p.p0 === undefined) p.p0 = p.pt; const L = p.l5 = [...(p.l5 || []), Math.round(p.lr * 10)].slice(-5); if (L.length < 5 || p.ln) return; const m = avg(L) / 10, a = ageOf(s, p), q = p.pq || [0, 0];
    if (m >= 7.8 && !q[0] && mayUp(s, p)) { const top = p.r >= p.pt; p.pq = [1, q[1]]; p.l5 = []; if (!lift(s, p)) return; if (top) s.cnt.br = (s.cnt.br || 0) + 1; p.x += 2; say(s, 'kid', `${sn(p.t)} пять матчей подряд играет отлично${a > 29 ? `, и это в ${a} ${a % 10 === 1 && a !== 11 ? 'год' : a % 10 > 1 && a % 10 < 5 ? 'года' : 'лет'}` : ''}. Потенциал вырос до ${ptx(s, p)}.`, p.i); }
    else if (m <= 6.3 && q[1] < 2 && p.pt > p.r) { p.pq = [q[0], q[1] + 1]; p.pt--; p.l5 = []; say(s, 'mood', `${sn(p.t)} пять матчей играет слабо. Потенциал упал до ${ptx(s, p)}.`, p.i); }
  }
  // старым сохранениям: запас роста взрослым и точка отсчёта
  // старые сохранения: во второй украинской лиге были выдуманные игроки (Y:0:клуб:номер). Подменяем их настоящими той же линии, сила и история остаются
  function fixY(s) {
    const isY = (k) => typeof k === 'string' && k.startsWith('Y:') && !W.P.get(k); if (!s || !s.sq) return; const need = s.sq.concat((s.tg || []).map((x) => x.p).filter(Boolean)), mv = Object.keys(s.mv || {}).filter(isY); const own = s.sq.some((p) => isY(p.k)); if (!own && !mv.length && !need.some((p) => isY(p.k))) return;
    const names = Object.keys(D.UKR2 || {}), used = new Set(need.map((p) => p.k)), map = {}, LN = ['GK', 'GK', 'DF', 'DF', 'DF', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW', 'FW', 'FW'];
    const real = (k) => { if (map[k] !== undefined) return map[k]; const [, , ci, i] = k.split(':'), c = W.C.get(names[ci]), q = c && c.ks0.map((x) => W.P.get(x)).filter((x) => x && x.p === LN[i] && !used.has(x.k)).sort((a, b) => b.r - a.r)[0]; if (q) used.add(q.k); return (map[k] = q ? q.k : ''); };
    need.forEach((p) => { if (!isY(p.k)) return; const w = W.P.get(real(p.k)); if (w) { p.k = w.k; p.t = w.t; if (w.fl) p.fl = w.fl; } else delete p.k; });
    mv.forEach((k) => { const n = real(k), to = s.mv[k]; delete s.mv[k]; if (n && to !== s.club) s.mv[n] = to; });
    if (own && names.includes(s.club)) (W.C.get(s.club).ks0 || []).forEach((k) => { if (!used.has(k) && s.mv[k] === undefined) s.mv[k] = ''; }); // кого нет в нашем составе, те свободны
  }
  function pot0(s) { s.sq.forEach((p) => { if (p.p0 !== undefined) return; if (!p.ln) p.pt = Math.min(97, Math.max(p.pt, p.r + potX(p.k, ageOf(s, p)))); p.p0 = p.pt; }); }
  function xpOf(s, p, sh, lr, foc) { const k = 1 + ((1 + bLv(s, 'ba') * 0.05) * (1 + gLv(s, 'gym') * 0.04) * (s.tr === 'grow' ? 1.2 : 1) * (foc ? 1.35 : 1) * (1 + sk(s, 'te') * 0.1) - 1) * 0.75, play = p.lo ? (p.lx && p.lx.t > 2 ? 0.55 + 0.6 * Math.min(1, p.lx.mn / (p.lx.t * 80)) : 1) : /* в аренде растёт тот, кто там играет */ 0.36 + 0.64 * sh, form = sh && lr ? (lr >= 7.5 ? 1.35 : lr >= 7 ? 1.12 : lr < 6.2 ? 0.75 : 1) : 1; return 2.4 * (LH ? LH.grow(s, p) : 1) * PACE(ageOf(s, p) - (PK9[p.p] || 0)) * play * form * k * cl(0.6 + (p.pt - p.r) * 0.06, 0.66, 1.25) * cl(1 - (p.r - 74) * 0.05, 0.25, 1) * Math.min(1, 14 / tours(s)) * (p.r - (p.r0 || p.r) >= 2 && ageOf(s, p) > 18 && !(p.gm > 7 && p.rs / p.gm >= 7.5) ? 0.4 : 1); } // за сезон +2, дальше быстро растёт только тот, кто тащит команду; чем выше уровень, тем труднее прибавлять
  // прогноз: через сколько матчей плюс один, если играть или сидеть; 0 — уже на потолке
  const fore = (s, p, sh = s.xi.includes(p.i) ? 1 : 0) => (p.r >= p.pt || p.ln ? 0 : Math.max(1, Math.ceil((UPX - p.x) / Math.max(0.05, xpOf(s, p, sh, p.gm > 3 ? p.rs / p.gm : 0, (s.foc || []).includes(p.i) && drillOf(s, p.i) === 'r')))));
  // неделя после матча: свежесть, рост, прорыв, вторая позиция. pc — чтобы сезон из двух кругов растил не вдвое быстрее
  const BRK = (p) => 40 + (p.bk || 0) * 20 + Math.max(0, p.pt - 79) * 13; // сколько хороших матчей копить до прорыва выше потенциала
  function through(s, p) { if (p.br > BRK(p) * 3) p.br = BRK(p) * 3; if (p.br >= BRK(p) && mayUp(s, p)) { const n9 = Math.min(2, Math.floor(p.br / BRK(p) + 0.01)); /* копил дольше — вырос сильнее */ p.br = 0; if (!lift(s, p, n9)) return; p.bk = (p.bk || 0) + 1; s.cnt.br = (s.cnt.br || 0) + 1; p.x += 4; say(s, 'kid', `${sn(p.t)} так много работает, что пробил свой потолок. Теперь может вырасти до ${ptx(s, p)}!`, p.i); } }
  function week(s, r, xi = new Set(s.xi), L0 = null) {
    const foc = new Set((s.foc || []).filter((i) => drillOf(s, i) === 'r')), out_ = [], te = 1 + sk(s, 'te') * 0.12;
    s.sq.forEach((p) => {
      const age = ageOf(s, p); p.f = p.lo ? 100 : cl(Math.round(xi.has(p.i) ? tire(s, p.f, age, r()) * share(L0, p.i) + (p.f + relax(s, p.f)) * (1 - share(L0, p.i)) : p.f + relax(s, p.f)), 35, 100);
      if (p.lt && !p.lo) learned(s, p);
      if (xi.has(p.i) && age <= 31 && p.r >= p.pt - 1 && p.lr >= 6.5) { p.br = (p.br || 0) + (1 + (p.lr >= 7.3 ? 0.7 : 0) + (p.lr >= 8.2 ? 1 : 0)) * te * (age < 24 ? 1.3 : 1); through(s, p); }
      if (p.r < p.pt) { p.x += xpOf(s, p, xi.has(p.i) ? share(L0, p.i) : 0, p.lr, foc.has(p.i)); grow(p, out_); }
    }); drills(s, xi, L0); return out_;
  }
  // личный тренер: три места; качают рейтинг (r) или навык для решающих моментов матча. Навык растёт до +8: матч сыграл — единица, просидел — половина
  const DRL = { GK: ['r', 'gk'], DF: ['r', 'tack', 'head', 'run', 'pass', 'far', 'fk'], MF: ['r', 'pass', 'drib', 'far', 'fk', 'pen', 'run', 'tack'], FW: ['r', 'run', 'drib', 'head', 'pen', 'far', 'fk'] }, DMAX = 8, DSL = 3, dsl = (s) => DSL + (s.xs || 0), dslCost = (s) => nice(inc(s) * 0.03 * (1 + (s.xs || 0))), dslBuy = (s) => { if (dsl(s) >= 6 || s.bud < dslCost(s)) return false; s.bud -= dslCost(s); s.xs = (s.xs || 0) + 1; return true; }, drillOf = (s, i) => (s.fk && s.fk[i]) || 'r';
  function drill(s, id, k) {
    s.foc = (s.foc || []).filter((i) => { const q = by(s, i); return q && !q.lo; }); s.fk = Object.fromEntries(Object.entries(s.fk || {}).filter(([i]) => s.foc.includes(+i))); const p = by(s, id), has = s.foc.includes(id); if (!k) { s.foc = s.foc.filter((i) => i !== id); delete s.fk[id]; return true; }
    if (!p || p.lo || !DRL[p.p].includes(k) || (k === 'r' ? p.pt >= 97 && p.r >= p.pt : ((p.sk || {})[k] || 0) >= DMAX) || (!has && s.foc.length >= dsl(s))) return false; if (!has) s.foc.push(id); s.fk[id] = k; return true;
  }
  function drills(s, xi, L0) {
    const NM = { gk: 'отбивать пенальти', pass: 'передачу', tack: 'отбор', head: 'игру головой', run: 'рывок', far: 'дальний удар', fk: 'штрафные', drib: 'обводку', pen: 'пенальти' }; [...(s.foc || [])].forEach((i) => { const p = by(s, i), k = drillOf(s, i); if (!p || p.lo) return; if (k === 'r') { if (p.r >= p.pt && !p.inj) { p.br = (p.br || 0) + (xi.has(i) ? 1.6 : 0.6) * (ageOf(s, p) > 31 ? 0.6 : 1); through(s, p); } return; } /* на пике личный тренер работает на прорыв потолка */
      if (p.inj > 0) return; p.sk = p.sk || {}; p.sk[k] = Math.min(DMAX, (p.sk[k] || 0) + (xi.has(i) ? Math.max(0.5, share(L0, i)) : 0.5)); if (p.sk[k] >= DMAX) { drill(s, i, ''); say(s, 'fit', `${sn(p.t)} отточил ${NM[k]}. Место у личного тренера свободно.`, i); } });
  }
  // помощник занимает свободные места: молодые с самым большим запасом
  function drillAuto(s) { let n = 0; s.sq.filter((p) => !p.lo && !p.ln && p.r < p.pt && !(s.foc || []).includes(p.i)).sort((a, b) => (b.pt - b.r) * PACE(ageOf(s, b)) - (a.pt - a.r) * PACE(ageOf(s, a))).forEach((p) => { if ((s.foc || []).length < dsl(s) && drill(s, p.i, 'r')) n++; }); return n; }
  const UPX = 13; // сколько опыта нужно на +1 к рейтингу
  function grow(p, out) { if (p.x >= UPX && p.r < p.pt) { p.x -= UPX; p.r++; if (out) out.push([p.i, p.r]); } p.x = Math.round(p.x * 10) / 10; }
  const LINE = { GK: 'вратарь', DF: 'защита', MF: 'полузащита', FW: 'нападение' };
  // решение для команды или для одного игрока (D.PEV); игрок подбирается по условию события
  const PC = { any: () => true, y: (s, p) => ageOf(s, p) <= 21, o: (s, p) => ageOf(s, p) >= 31, s: (s, p, P) => p.r >= P + 1, b: (s, p) => !s.xi.includes(p.i), g: (s, p) => p.g >= 3 };
  // чем запомнился последний матч: по этому подбираются вопросы журналистов и реплики трибун
  function moodsOf(s, l = null) {
    const m = l || (s.cal || [])[(s.cal || []).length - 1]; if (!m || !m.sc) return []; const [x, y] = m.sc, F = s.form || [], out_ = [], C = (s.cal || []).slice(-5);
    if (m.red) out_.push('red'); if (l && l.late) out_.push('late'); if (l && l.hat) out_.push('hat'); if (x - y > 2) out_.push('w3'); if (y - x > 2) out_.push('l3'); if (!x && !y) out_.push('nil'); else if (!x) out_.push('dry'); if (l && l.gk && x >= y) out_.push('gk');
    if (C.length > 4 && C.every((q) => q.res !== 'l')) out_.push('run'); if (F.length > 2 && F.slice(-3).every((q) => q === 'l')) out_.push('bad'); if (m.late && !l) out_.push('late'); return out_;
  }
  // одна реплика болельщика к итогам матча: сначала к случаю, иначе по результату; подряд не повторяется
  function fan(s, l, bn, r) {
    const G = l.goals.reduce((q, i) => ({ ...q, [i]: (q[i] || 0) + 1 }), {}), top = Object.keys(G).sort((a, b) => G[b] - G[a])[0], gk = (l.rt || []).find((x) => { const p = by(s, x[0]); return p && p.p === 'GK' && x[1] >= 7.8; }), lastG = (l.mins || []).slice(-1)[0], late = l.res === 'w' && l.sc[0] - l.sc[1] === 1 && lastG && !lastG[1] && parseInt(lastG[0], 10) >= 85;
    const M = moodsOf(s, { sc: l.sc, red: bn, late, hat: top && G[top] > 2, gk }), K = M.filter((k) => D.CHAT[k]), k = K.length && r() < 0.8 ? K[Math.floor(r() * K.length)] : l.res, A = D.CHAT[k].map((x, i) => [k, i, x]).filter((x) => !(s.fz || []).includes(x[0] + x[1])), x = A[Math.floor(r() * A.length)] || [k, 0, D.CHAT[k][0]]; s.fz = [x[0] + x[1]].concat(s.fz || []).slice(0, 36);
    const p = by(s, k === 'gk' && gk ? gk[0] : +top || (l.rt[0] || [])[0]); return [D.FANS[Math.floor(r() * D.FANS.length)], x[2].replace('{n}', p ? sn(p.t) : 'Капитан').replace('{c}', l.id)];
  }
  function newEvent(s, r) {
    if (r() < (moodsOf(s).some((k) => D.EVENTS.some((e, i) => e[3] === k && !s.evs.includes(i))) ? 0.35 : 0.65)) { const P = power(s).all, seen = s.pvs = s.pvs || [], L = D.PEV.map((_, i) => i).filter((i) => !seen.includes(i)); if (seen.length > D.PEV.length - 6) seen.splice(0, 8); for (let k = 0; k < 6 && L.length; k++) { const e = L.splice(Math.floor(r() * L.length), 1)[0], C = s.sq.filter((p) => !out(p) && PC[D.PEV[e][0]](s, p, P)); if (!C.length) continue; seen.push(e); s.pv = { e, i: C[Math.floor(r() * C.length)].i }; return; } }
    const now9 = moodsOf(s), okE = (i) => !D.EVENTS[i][3] || now9.includes(D.EVENTS[i][3]); let L = D.EVENTS.map((_, i) => i).filter((i) => okE(i) && !s.evs.includes(i)); if (!L.length) { s.evs = []; L = D.EVENTS.map((_, i) => i).filter(okE); } const H = L.filter((i) => D.EVENTS[i][3]); if (H.length) L = H; s.ev = L[Math.floor(r() * L.length)]; s.evs.push(s.ev);
  }
  // ответ на событие с игроком: [удачно ли, что вышло] или false — не хватает денег. q — шанс удачи, ok и no — последствия
  function answerP(s, i, r = R) {
    const e = s.pv && D.PEV[s.pv.e], p = e && by(s, s.pv.i); if (!p) { s.pv = null; return null; } const o = e[2 + i], b = evMoney(s, (o[1] || {}).b); if (b < 0 && s.bud + b < 0) return false; const good = o[2] === undefined || r() < o[2], x = { ...(o[1] || {}), ...((good ? o[3] : o[4]) || {}) };
    s.bud = Math.max(0, s.bud + evMoney(s, x.b)); if (x.h) p.h = cl(p.h + x.h, 0, 100); if (x.f) p.f = cl(p.f + x.f, 35, 100); if (x.inj) p.inj = x.inj; if (x.pt) lift(s, p, x.pt); if (x.x) { p.x += x.x; grow(p); } if (x.m) s.mor = cl(s.mor + x.m, 10, 100); if (x.tru) s.tru = cl(s.tru + x.tru, 1, 100); s.pv = null; if (x.inj) { if (s.au) auto(s); else heal(s); } return [good ? 1 : 0, (x.t || 'Решено.').replace('{n}', sn(p.t))];
  }
  // внезапные новости без выбора
  function surprise(s, r) {
    const u = r(), Y = s.sq.filter((p) => ageOf(s, p) <= 21 && p.pt < 88 && mayUp(s, p) && !p.ln); if (u < 0.035 && Y.length) { const p = Y[Math.floor(r() * Y.length)], n = 1 + Math.floor(r() * 2); lift(s, p, n, r); p.x += 4; say(s, 'kid', `${sn(p.t)} удивляет тренеров: потенциал вырос до ${ptx(s, p)}.`, p.i); }
    else if (u < 0.06) { const L = s.sq.filter((p) => s.xi.includes(p.i) && p.lr >= 7.5); if (L.length) { const p = L[Math.floor(r() * L.length)]; p.h = cl(p.h + 10, 0, 100); say(s, 'cup', `${sn(p.t)} попал в символическую сборную тура.`, p.i); } }
    else if (u < 0.085) { const b = nice(inc(s) / tours(s) * 0.8); s.bud += b; say(s, 'market', `Футболки клуба раскупили за выходные: +${mon(b)}.`); }
    // остальное — мелкие случаи из жизни клуба: два десятка разных, подряд не повторяются
    else if (u < 0.33 && D.SURP) { const P = power(s).all, seen = s.sp9 || [], L = D.SURP.map((_, i) => i).filter((i) => !seen.includes(i)), i = L[Math.floor(r() * L.length)], [t, k, x, e] = D.SURP[i], C = k ? s.sq.filter((p) => !out(p) && !p.lo && PC[k](s, p, P)) : [], p = C[Math.floor(r() * C.length)]; if (k && !p) return; s.sp9 = [i, ...seen].slice(0, 14); const b = evMoney(s, e.b);
      s.bud = Math.max(0, s.bud + b); if (e.m) s.mor = cl(s.mor + e.m, 10, 100); if (e.t) s.tru = cl(s.tru + e.t, 1, 100); if (e.f) s.sq.forEach((q) => { q.f = cl(q.f + e.f, 35, 100); }); if (p) { if (e.h) p.h = cl(p.h + e.h, 0, 100); if (e.pf) p.f = cl(p.f + e.pf, 35, 100); } (p ? [p] : s.sq).forEach((q) => { if (e.x && q.r < q.pt && !q.ln) { q.x += e.x; grow(q); } });
      say(s, t, x.replace('{n}', p ? sn(p.t) : '') + (b ? ` ${b > 0 ? 'Доход' : 'Расход'}: ${mon(Math.abs(b))}.` : ''), p ? p.i : 0); }
  }
  // тренер: опыт за матчи, уровни дают очки навыков
  const SK = { ta: ['Тактик', 'Удачная тактика сильнее, неудачная мягче'], mo: ['Мотиватор', 'Настрой растёт быстрее, слова в перерыве сильнее'], te: ['Воспитатель', 'Игроки растут и прорываются быстрее'], fi: ['Физрук', 'Команда быстрее восстанавливается'], ne: ['Переговорщик', 'Покупаешь дешевле, продаёшь дороже'], an: ['Аналитик', 'Соперник реже удивляет, со 2 уровня +1 команда'] };
  // что навык даёт на уровне l, в процентах — те же числа, что в формулах ниже
  const SKP = { ta: [['Верная тактика', (l) => `+${String(12 + 2.5 * l).replace(".", ",")}%`], ['Ошибка в тактике', (l) => `−${String(11 - 2.5 * l).replace(".", ",")}%`]], mo: [['Настрой за победу', (l) => `+${Math.round(l / 6 * 100)}%`], ['Слова в перерыве', (l) => `+${14 + 3 * l}%`]], te: [['Рост игроков', (l) => `+${Math.round(7.5 * l)}%`], ['Шанс прорыва', (l) => `+${12 * l}%`]], fi: [['Восстановление', (l) => `+${Math.round(3 * l / 44 * 100)}%`]], ne: [['Цена при покупке', (l) => (l ? `−${3 * l}%` : '0%')], ['Цена при продаже', (l) => `+${2 * l}%`]], an: [['Угадать тактику', (l) => `${70 + 8 * l}%`]] };
  const sk = (s, k) => (s.co && s.co.k[k]) || 0, coachNeed = (l) => 14 + l * 7;
  function coachXp(s, n) { const c = s.co; let up = 0; c.x += n; while (c.x >= coachNeed(c.l)) { c.x -= coachNeed(c.l); c.l++; c.p++; up = c.l; } if (up) say(s, 'board', `Ты вырос до ${up}-го уровня тренера. Есть очко навыка.`); return up; }
  function learn(s, k) { if (!SK[k] || s.co.p < 1 || sk(s, k) >= 3) return false; s.co.p--; s.co.k[k] = sk(s, k) + 1; return true; }
  // переучивание: чем дальше новое место от своего, тем дольше. p.lt = [место, день начала, сколько дней]; у старых сохранений [место, сыграно матчей из 12]
  const retDays = (s, p, l) => { const a = ageOf(s, p), o = off(p, l), d = o < 2 ? 21 : o < 3 ? 40 : o < 4 ? 60 : (lineOf(l) === 'DF' && p.p === 'FW') || (lineOf(l) === 'FW' && p.p === 'DF') ? 126 : 95; return Math.round(d * (a < 22 ? 0.8 : a > 29 ? 1.25 : 1)); };
  const day0 = (s) => Math.round((day(s) || 0) / DAY), retLeft = (s, p) => (!p.lt ? 0 : p.lt.length < 3 ? Math.max(1, 12 - p.lt[1]) * 7 : Math.max(0, p.lt[1] + p.lt[2] - day0(s)));
  function learned(s, p) { if (p.lt.length < 3) p.lt = [p.lt[0], day0(s) - p.lt[1] * 7, 84]; if (retLeft(s, p) > 0) return; p.p2 = p.lt[0]; p.lt = null; say(s, 'fit', `${sn(p.t)} освоил новую позицию: ${LINE[p.p2] || p.p2}.`, p.i); }
  function train2(s, id, l) { const p = by(s, id); if (!p || p.p === 'GK' || l === 'GK' || l === p.p || l === p.p2 || det(p).includes(l) || lineOf(l) === 'GK') return false; p.lt = [l, day0(s), retDays(s, p, l)]; return true; }
  const numT = (v) => (v >= 1e6 ? `${String(v >= 2e7 ? Math.round(v / 1e6) : Math.round(v / 1e5) / 10).replace('.', ',')} млн` : v >= 1000 ? `${Math.round(v / 1000)} тыс.` : String(Math.round(v)));
  const mon = (k) => (k >= 1000 ? (Math.round(k / 100) / 10 + ' млн €').replace('.', ',') : k + ' тыс. €');
  const evMoney = (s, b) => (b ? Math.sign(b) * nice(Math.abs(b) * inc(s) / tours(s)) : 0); // в данных — доля дохода за тур
  function answer(s, i) { const e = D.EVENTS[s.ev]; if (!e) return null; const x = e[1 + i][1], b = evMoney(s, x.b); if (b < 0 && s.bud + b < 0) return false; s.bud += b; s.mor = cl(s.mor + (x.m || 0), 10, 100); if (x.f) s.sq.forEach((p) => { p.f = cl(p.f + x.f, 35, 100); }); if (x.x) s.sq.forEach((p) => { if (p.r < p.pt) { p.x += x.x; grow(p); } }); s.ev = null; return x; }

  // ---------- дерби ----------
  const DB = {}; (D.DERBY || []).forEach(([a, b, t]) => { DB[a + '|' + b] = DB[b + '|' + a] = t || 'Дерби'; }); function derby(a, b) { return DB[a + '|' + b] || ''; }
  // «Атлетик» берёт только своих воспитанников и испанцев из клубов Страны Басков и Наварры, а продаёт кому угодно
  const BASQ = 'Атлетик Бильбао', BASQ4 = new Set(['Реал Сосьедад', 'Алавес', 'Эйбар', 'Осасуна']), basq = (p) => { const c = p.k ? (W.P.get(p.k) || p).c : p.c0 || BASQ; return c === BASQ || (BASQ4.has(c) && (p.na || p.nt || (W.P.get(p.k) || {}).na || (W.P.get(p.k) || {}).nt) === 'Испания'); };
  // почему он не перейдёт из from в to: a — правило «Атлетика», d — заклятые соперники (решается один из тридцати за сезон)
  const noGo = (s, p, from, to) => (!to ? '' : to === BASQ && !basq(p) ? 'a' : from && derby(from, to) && rnd(s.seed, s.season, p.k || p.t, 'враг') > 0.03 ? 'd' : '');

  // ---------- пари с тренером соперника: перед дерби всегда, перед обычным матчем — иногда ----------
  const BET = { win: ['Победим', (sc, res) => res === 'w'], two: ['Забьём два', (sc) => sc[0] >= 2], dry: ['Не пропустим', (sc) => sc[1] === 0] }, betKey = (s, m) => `${s.season}.${s.step}.${m.k}`;
  const betOpen = (s, m) => !!derby(s.club, m.id) || rnd(s.seed, s.season, s.step, m.k, 'bet') < 0.28;
  function bet(s, k) { const m = next(s); if (!m || !BET[k] || !betOpen(s, m)) return false; s.bt = s.bt && s.bt[0] === k && s.bt[1] === betKey(s, m) ? null : [k, betKey(s, m)]; return true; }
  const betOf = (s, m) => (s.bt && s.bt[1] === betKey(s, m) ? s.bt[0] : '');
  function betEnd(s, k, sc, res) { if (!k) return null; const ok = BET[k][1](sc, res) ? 1 : 0; s.mor = cl(s.mor + (ok ? 6 : -5), 10, 100); s.tru = cl(s.tru + (ok ? 3 : -2), 1, 100); s.cnt.bet = (s.cnt.bet || 0) + ok; s.bt = null; return [k, ok]; }
  // ---------- награды месяца ----------
  const monOf = (t) => new Date(t).getUTCMonth(), snap = (s) => ({ m: monOf(date(s, Math.min(s.step, tours(s) - 1))), p: Object.values(s.tbl).map(pts), g: Object.fromEntries(s.sq.map((p) => [p.i, [p.gm, p.rs, p.g]])), l: { ...s.ls } });
  function monthly(s) {
    if (!s.mt) { s.mt = snap(s); return; } if (s.step < tours(s) && monOf(date(s, s.step)) === s.mt.m) return; const M = s.mt, m = M.m; s.mt = snap(s);
    const T = Object.entries(s.tbl).map(([c, t], i) => [pts(t) - ((Array.isArray(M.p) ? M.p[i] : M.p[c]) || 0), c]).sort((a, b) => b[0] - a[0] || rnd(s.seed, s.season, m, b[1]) - rnd(s.seed, s.season, m, a[1])), mine = s.sq.map((p) => { const o = M.g[p.i] || [0, 0, 0], n = p.gm - o[0]; return n > 2 ? [(p.rs - o[1]) / n + (p.g - o[2]) * 0.09, p, p.g - o[2]] : null; }).filter(Boolean).sort((a, b) => b[0] - a[0])[0], his = Object.entries(s.ls).map(([k, g]) => [7.15 + (g - (M.l[k] || 0)) * 0.27, k, g - (M.l[k] || 0)]).sort((a, b) => b[0] - a[0])[0];
    if (T[0][0] < 4) return; const co = T[0][1] === s.club; if (co) { s.tru = cl(s.tru + 4, 0, 100); coachXp(s, 6); award(s, 'mc', m, ''); say(s, 'cup', `Ты лучший тренер месяца! Очков за месяц: ${T[0][0]}.`); }
    if (mine && (!his || mine[0] >= his[0] + 0.2)) { const p = mine[1]; p.h = cl(p.h + 10, 0, 100); award(s, 'mp', m, p.t); say(s, 'cup', `${sn(p.t)} — игрок месяца${mine[2] ? `, голов: ${mine[2]}` : ''}!`, p.i); }
    else if (his && his[2] > 2) say(s, 'news', `Игрок месяца: ${(W.P.get(his[1]) || {}).t}, голов: ${his[2]}.`, 0, [his[1]]);
  }
  // награды: [вид, сезон, месяц, имя]; mc и mp — тренер и игрок месяца, ps — игрок сезона, ts — сборная сезона, gb — бомбардир
  function award(s, k, m, t) { s.aw = s.aw || []; s.aw.unshift([k, s.season, m, t]); if (s.aw.length > 60) s.aw.length = 60; s.cnt.aw = (s.cnt.aw || 0) + 1; }
  // ---------- итоги сезона: сборная лиги и лучший игрок. Считается одинаково, сколько ни открывай ----------
  function gala(s) {
    const T = table(s).map((x) => x[0]), N = tours(s), bon = (c) => Math.max(0, 0.32 - T.indexOf(c) * 0.05), top = avg(T.slice(0, 6).map((c) => W.C.get(c).s0)), K = { GK: 0, DF: 0.018, MF: 0.016, FW: 0.013 }, L = [];
    s.sq.forEach((p) => { if (p.gm >= N * 0.5 && !p.lo) L.push([p.rs / p.gm + p.g * K[p.p] + bon(s.club), p.p, s.club, p.t, p.k || '', p.i, p.g]); });
    T.forEach((c) => { if (c === s.club) return; const Q = keysOf(s, c).map((k) => W.P.get(k)).map((p) => [nowR(s, p), p]).sort((a, b) => b[0] - a[0]).slice(0, 14); Q.forEach(([v, p]) => { const g = s.ls[p.k] || 0; L.push([6.98 + cl((v - top) * 0.045, -0.5, 0.45) + g * (K[p.p] + 0.011) + bon(c) + rnd(s.seed, s.season, 'gala', p.k) * 0.4 + SZ(s, p.k, s.season) * 0.12, p.p, c, p.t, p.k, 0, g]); }); });
    L.sort((a, b) => b[0] - a[0]); const xi = [['GK', 1], ['DF', 4], ['MF', 3], ['FW', 3]].map(([l, n]) => L.filter((x) => x[1] === l).slice(0, n)), sc = scorers(s, 1)[0]; return { xi, top: L.slice(0, 3), sc: sc || null, mine: xi.flat().filter((x) => x[5]).length };
  }
  // ---------- сезон меняет игроков ----------
  // Провёл сильный сезон — прибавил, даже если упёрся в потолок. Играл слабо — сдал. [игрок, был, стал, потолок пробит]
  function seasonR(s) {
    const N = tours(s); return s.sq.map((p) => { if (p.lo && p.lx && p.lx.gm > 9 && p.lj !== s.season) { /* сезон в аренде считается так же, по лиге того клуба */ const x = p.lx, a = ageOf(s, p), was = p.r0 || p.r, J = a > 33 ? 0 : Math.round(rise9(p.p, (x.g + x.a * 0.6) / x.gm, x.rs / x.gm, a, was, lgM(s, x.c), 1) * cl(x.gm / (Math.max(12, x.t || N) * 0.7), 0.5, 1)) - Math.max(0, p.r - was); return J > 1 && p.r < 95 ? [p, p.r, Math.min(95, p.r + J), 2] : null; } if (p.ln || p.lo || p.gm < N * 0.45) return null; const a = ageOf(s, p), v = p.rs / p.gm + (p.p === 'GK' || p.p === 'DF' ? 0.1 : 0), hi = p.r >= p.pt - 1, top = Math.max(p.r, p.pt), [jc, jn] = leap(s, p);
      const was = p.r0 || p.r, J9 = a <= 33 && !(p.lj === s.season) ? Math.round(Math.min(11, rise9(p.p, (p.g + p.a * 0.6) / p.gm, p.rs / p.gm, a, was, lgM(s, s.club), 1) * cl(p.gm / (N * 0.7), 0.5, 1) + euMine(p, a, was))) - Math.max(0, p.r - was) : 0; // сильный для себя сезон поднимает в любом возрасте
      if (J9 > 1 && p.r < 95) return [p, p.r, Math.min(95, p.r + Math.max(J9, rnd(s.seed, s.season, p.i, 'скачок') < jc ? jn : 0)), 2];
      if (jc && p.r < 95 && rnd(s.seed, s.season, p.i, 'скачок') < jc) return [p, p.r, Math.min(95, p.r + jn), 2];
      if (a <= 31 && v >= (top >= 90 ? 7.8 : top >= 86 ? 7.6 : 7.4)) { const to = Math.min(95, p.r + 1); return to > p.r && (to <= p.pt || mayUp(s, p)) ? [p, p.r, to, hi && to > p.pt ? 1 : 0] : null; }
      return a >= 23 && v < 6.35 ? [p, p.r, Math.max(45, p.r - (v < 6.1 ? 2 : 1)), 0] : null; }).filter(Boolean).sort((x, y) => (y[2] - y[1]) - (x[2] - x[1]) || y[2] - x[2]);
  }
  const seasonDo = (s) => seasonR(s).map(([p, a, b, w]) => { p.r = b; if (w === 2) { p.lj = s.season; p.br = 0; p.pt = Math.min(95, Math.max(p.pt, b + 2)); say(s, 'kid', `${sn(p.t)} провёл лучший сезон и вырос сразу на ${b - a}. Рейтинг ${b}, и это ещё не всё.`, p.i); } else if (b > p.pt) { p.pt = b; p.lu = (p.lu || 0) + 1; } return [p.t, a, b, w]; });
  // ---------- рекорды и легенды клуба ----------
  function records(s, sc, id, res) { const R0 = s.rec = s.rec || {}, d = sc[0] - sc[1]; if (d > 0 && (!R0.big || d > R0.big[0][0] - R0.big[0][1])) R0.big = [sc.slice(), id, s.season]; if (d < 0 && (!R0.bad || d < R0.bad[0][0] - R0.bad[0][1])) R0.bad = [sc.slice(), id, s.season]; s.cnt.unb = res === 'l' ? 0 : (s.cnt.unb || 0) + 1; R0.run = Math.max(R0.run || 0, s.cnt.run || 0); R0.unb = Math.max(R0.unb || 0, s.cnt.unb); }
  const lgd = (s, p) => ({ t: p.t, p: p.p, tm: p.tm || 0, tg: p.tg || 0, k: p.k || '', fc: p.fc || '', c: s.club, i: p.i, n: p.n }), LV0 = (x) => x.tm + x.tg * 2.5;
  function arch(s, p) { if ((p.tm || 0) < 25) return; s.lgs = (s.lgs || []).concat(lgd(s, p)).sort((a, b) => LV0(b) - LV0(a)).slice(0, 14); }
  const legends = (s, n = 6) => (s.lgs || []).concat(s.sq.filter((p) => (p.tm || 0) >= 15).map((p) => ({ ...lgd(s, p), on: 1 }))).sort((a, b) => LV0(b) - LV0(a)).slice(0, n);
  // ---------- подсказка помощника во время матча: одна, самая нужная ----------
  function tip(s, L, o) {
    if (L.min < 12 || L.min > 88) return null; const x = L.sc[0] - L.sc[1], k = tacK(L.tac, o.real), best = Object.keys(BEATS).find((q) => BEATS[q] === o.real);
    if (k < 1) return { k: 'tac', v: TK0[best], t: `Нас читают. Попробуй: ${TAC[best].toLowerCase()}` };
    if (L.min > 54 && (L.subs | 0) < 5) { const now_ = (p) => p.f - L.min * 0.35, sl = slots(s), T = s.xi.map((id, i) => [by(s, id), sl[i]]).filter(([p, l]) => p && l !== 'GK' && !(L.mi || {})[p.i] && now_(p) < 52).sort((a, b) => now_(a[0]) - now_(b[0])); for (const [p, l] of T.slice(0, 3)) { const q = s.sq.filter((y) => bnL(s, L).includes(y.i) && !s.xi.includes(y.i) && !(L.off || []).includes(y.i) && !out(y) && fits(y, l) && y.f > 70 && eff(y) > eff(p) - 5).sort((a, b) => eff(b) - eff(a))[0]; if (q) return { k: 'sub', v: `${p.i}:${q.i}`, t: `${sn(p.t)} выдохся. Выпусти: ${sn(q.t)}` }; } }
    if (L.calls && !L.left) { if (x < 0 && L.min > 62) return { k: 'go', t: 'Терять нечего: все вперёд' }; if (x === 1 && L.min > 74) return { k: 'hold', t: 'Держим счёт до свистка' }; } return null;
  }

  // ---------- таблица ----------
  // кто на сколько мест сдвинулся за последний тур
  function moved(T, res) { const D0 = {}; T.forEach(([c, t]) => { D0[c] = t.slice(); }); (res || []).forEach(([a, b, x, y]) => [[a, x, y], [b, y, x]].forEach(([c, f, g]) => { const t = D0[c]; if (!t) return; t[0]--; t[f > g ? 1 : f === g ? 2 : 3]--; t[4] -= f; t[5] -= g; })); const o = T.map(([c]) => c); if (!T.length || T[0][1][0] < 2) return {}; const was = o.slice().sort((a, b) => pts(D0[b]) - pts(D0[a]) || (D0[b][4] - D0[b][5]) - (D0[a][4] - D0[a][5]) || D0[b][4] - D0[a][4] || W.C.get(b).s0 - W.C.get(a).s0); return Object.fromEntries(o.map((c, i) => [c, was.indexOf(c) - i])); }
  const pts = (t) => t[1] * 3 + t[2] - (t[6] || 0), table = (s) => Object.entries(s.tbl).sort(([a, x], [b, y]) => pts(y) - pts(x) || (y[4] - y[5]) - (x[4] - x[5]) || y[4] - x[4] || W.C.get(b).s0 - W.C.get(a).s0), place = (s) => table(s).findIndex(([id]) => id === s.club) + 1;

  // ---------- переходы ----------
  const W1 = (s) => (s.dr ? 4 : 3), W2 = (s) => (s.dr ? 3 : 2), open = (s) => s.step < W1(s) || (s.step >= mid(s) && s.step < mid(s) + W2(s) && !(s.d && s.step === mid(s) && s.d < windows(s)[1][0])), left_ = (s) => (s.step < W1(s) ? W1(s) - s.step : mid(s) + W2(s) - s.step), wid0 = (s) => s.season * 2 + (s.step >= mid(s) ? 1 : 0), wid = (s) => s.season * 2 + (s.step < W1(s) ? 0 : s.step < mid(s) + W2(s) ? 1 : 2), shut = (s) => (open(s) ? 0 : s.step < mid(s) + W2(s) ? 1 : 2);
  // переход оформляют только в окно: до него о сделке лишь договариваются. pre — договор заранее (внутри sign9), held — уже обещан нам, но пока играет за свой клуб
  let pre = 0; const held = (s, k) => (was9(s, k) || [])[1] === s.season || (s.tg || []).some((x) => x.hold && x.p && x.p.k === k), wayAt = (s) => (shut(s) === 1 ? windows(s)[1][0] + DAY : shut(s) ? Date.UTC(year(s) + 1, 6, 2) : Math.max(day(s) + 2 * DAY, isSum(s) ? windows(s)[0][0] + DAY : 0));
  const MAX = 40;
  // сильный возрастной игрок перепродаже не подлежит, но играет-то он сейчас: дешевле этой доли от цены в расцвете его не отдадут
  const vet = (r, a) => (a < 29 ? 0 : base(r, 28) * ([0.5, 0.41, 0.31, 0.21, 0.13, 0.08, 0.05][a - 29] || 0.03));
  // форма игрока другого клуба: средняя оценка за последние матчи, меняется раз в три тура; голы в нашей лиге и рост рейтинга её поднимают
  const form9 = (s, p) => cl(6.8 + (rnd(s.seed, s.season, Math.floor(s.step / 3), 'frm', p.k) - 0.5) * 1.5 + trend(s, p) * 0.12 + ((s.ls || {})[p.k] || 0) / (s.step + 2) * 0.8, 5.9, 8.8);
  const CTK = [0.72, 0.86, 0.94, 1, 1.04]; // сколько сезонов контракта осталось сверх текущего
  // из чего складывается цена: [ключ, множитель, значение]. Рейтинг и рыночная цена уже в основе, здесь — за что клуб просит больше или меньше
  function whyK(s, p, c) {
    const a = ageOf(s, p), v = nowR(s, p), top = tops(s, c), kid = a <= 23 && potO(p) >= W.C.get(c).s0 + 5 && !gemLow(s, p), n = cl(ctrOf(s, p.k) - s.season, 0, 4), f = form9(s, p), at = p.r >= (top[2] || 0) ? 0 : p.r >= (top[10] || 0) ? 1 : p.r >= (top[15] || 0) ? 2 : 3;
    return [['c', CTK[n], n], ['a', a <= 19 ? 1.3 : a <= 21 ? 1.22 : a <= 23 ? 1.12 : a <= 26 ? 1.05 : a <= 29 ? 1 : 0.95, a], ['f', cl(1 + (f - 6.8) * 0.22, 0.84, 1.35), Math.round(f * 10) / 10], ['r', v >= 88 ? 1.2 : v >= 84 ? 1.06 : 1, v], ['l', clubK(c), c], ['z', posK(p), p.p], ['i', kid ? 1.35 : [1.3, 1.15, 1, 0.9][at], kid && at ? 4 : at]];
  }
  function ask(s, k) { const p = W.P.get(k), c = clubOf(s, k), v = valW(s, p), a = ageOf(s, p), r0 = nowR(s, p), bz = buzz(s, p, potS(s, p)), K = posK(p) * clubK(c), hope = a <= 23 && bz > r0 + 3 ? base(r0, a, bz) * 0.7 * K : 0; /* за талант просят и за будущее */ const vt = vet(r0, a) * K; if (!c) return nice(Math.max(v, vt) * 0.8 + 5); const big0 = Math.max(v, hope, vt) * 1.22 * cl(whyK(s, p, c).reduce((q, x) => (x[0] === 'l' || x[0] === 'z' ? q : q * x[1]), 1), 0.85, 2.1) * sgK(s, k), kid9 = a < 24 && r0 < 76 ? cl(0.5 + (r0 - 70) * 0.06, 0.5, 0.86) : 0, big = kid9 && big0 > 2.5e4 ? 2.5e4 * Math.pow(big0 / 2.5e4, kid9) : big0; /* ещё не заиграл: за одни надежды сотню не просят */ /* клуб и линия уже в рыночной цене; выше сотни растёт медленнее, но звезду дешевле рынка не отдадут, а полузащитника и нападающего мирового класса — дешевле 200 */ return nice(capL(c, big > 1e5 ? Math.max(1e5 * Math.pow(big / 1e5, 0.75), v * 1.15, r0 > 87 && a < 29 && (p.p === 'MF' || p.p === 'FW') ? 2e5 : 0) : big, 9.5e4) * (1 - sk(s, 'ne') * 0.03 - bLv(s, 'sc') * 0.015)); }
  const reach = (s) => power(s).all + 3 + cl(Math.round((s.rep - W.C.get(s.club).s0) / 3), 0, 3) + (s.euro ? 1 : 0);
  // большой талант тоже выбирает клуб: ему нужен сильный состав, еврокубки и имя тренера
  const dream = (s, p, rc = reach(s)) => ageOf(s, p) > 23 || gemLow(s, p) || potO(p) <= rc + 6;
  const wants = (s, p, rc = reach(s)) => nowR(s, p) <= rc + (ageOf(s, p) > 31 ? 2 : 0) && dream(s, p, rc) && snub(s, p) < GAP; // слишком сильный в слабый клуб не пойдёт
  const fav = (s, k) => { const i = s.fav.indexOf(k); if (i >= 0) s.fav.splice(i, 1); else { s.fav.unshift(k); s.fav.length = Math.min(s.fav.length, 40); } return i < 0; };
  const agent = (s, p) => (s.fa || []).includes(p.k) && !clubOf(s, p.k);
  const free = (s, p) => !barred(s, p) && !held(s, p.k) && (clubOf(s, p.k) || agent(s, p)) && clubOf(s, p.k) !== s.club && ageOf(s, p) < 38 && !p.ln;
  const hopeP = (s, p) => { const x = seeP(s, p); return x ? (x[0] + x[1]) / 2 : 0; }; // сортировка по таланту: только то, что видели скауты
  function search(s, q = {}, n = 40) { const t = (q.t || '').toLowerCase(), rc = reach(s), out = []; W.P.forEach((p) => { if (q.p && p.p !== q.p) return; if (q.c && off(p, q.c)) return; if (q.nt && (p.nt || p.na) !== q.nt) return; if (t && !p.t.toLowerCase().includes(t) && !String(clubOf(s, p.k)).toLowerCase().includes(t)) return; if (q.lg === 'fa' ? clubOf(s, p.k) : q.lg && (W.C.get(clubOf(s, p.k)) || {}).lg !== q.lg) return; if (!free(s, p)) return; if (q.net && !t && !inNet(s, p)) return; if (q.a) { const a = ageOf(s, p); if (q.a === 'y' ? a > 21 : q.a === 'm' ? a < 22 || a > 29 : a < 30) return; } if (q.a0 || q.a1) { const a = ageOf(s, p); if (a < (q.a0 || 0) || a > (q.a1 || 99)) return; } const f = seeR(s, p); if (f[1] < (q.r0 || 0) || (q.r1 && f[0] > q.r1)) return; if (q.ps && (ageOf(s, p) > 28 || starP(s, (seeP(s, p) || [0])[0]) < q.ps)) return; /* считаем закрашенные звёзды, те же, что на экране */ if (q.ct && (!clubOf(s, p.k) || ctrOf(s, p.k) > s.season)) return; if (q.tk && !(fitMe(s, p) > 0.6)) return; if (q.ro && !(MR() && MR().roZ(p, q.ro) > 0.8)) return; if (q.ln && !canLoan(s, p, rc)) return; if (!t && !q.all && !q.any && !q.ln && !wants(s, p, rc)) return; if (q.s === 'p' && ageOf(s, p) > 24) return; const m9 = (f[0] + f[1]) / 2; out.push([m9 + Math.max(0, hopeP(s, p) - m9) * 0.03 - Math.max(0, ageOf(s, p) - 28) * 0.06, p]); /* при равной силе выше молодые и перспективные */ }); out.sort(q.s === 'y' ? (a, b) => (b[1].y || 0) - (a[1].y || 0) || b[0] - a[0] : q.s === 'p' ? (a, b) => hopeP(s, b[1]) - hopeP(s, a[1]) || b[0] - a[0] : (a, b) => b[0] - a[0]); const L = [], wf = wbud(s); for (const [, p] of out) { if (L.length >= n && !String(q.s).startsWith('$')) break; const $ = q.ln ? loanFee(s, p) : ask(s, p.k); if (!t && !q.all && !q.rich && ($ > s.bud || needC(s, p, q.ln) > wf)) continue; /* rich: цена не мешает смотреть */ if (q.m1 && $ > q.m1) continue; L.push({ p, $ }); } if (String(q.s).startsWith('$')) { L.sort((a, b) => (q.s === '$u' ? a.$ - b.$ : b.$ - a.$)); L.length = Math.min(L.length, n); } return L; }
  let sc0 = '', sc1 = []; // советы пересчитываем только когда что-то изменилось
  function scout(s) { const key = [s.seed, s.season, s.step, s.bud, s.fm, s.sq.length, Object.keys(s.no).length, s.club, sk(s, 'ne'), s.up.sc].join(); if (key !== sc0) { sc1 = advise(s); sc0 = key; } return sc1; }
  function advise(s) { const cur = (l) => { const a = s.sq.filter((p) => p.p === l).map((p) => p.r).sort((x, y) => y - x), n = l === 'GK' ? 1 : FORMS[s.fm][ORDER.indexOf(l) - 1]; return a[n - 1] || 45; }, w = `${s.season}.${s.step > 4 ? 2 : 1}`, out = []; ORDER.map((l) => [l, cur(l)]).sort((a, b) => a[1] - b[1]).forEach(([l, c], i) => { const L = fitTip(s, search(s, { p: l }, 900), w).filter((x) => nowR(s, x.p) > c - 1).map((x) => [nowR(s, x.p) + (ageOf(s, x.p) < 24 ? 2.5 : -Math.max(0, ageOf(s, x.p) - 29) * 0.8) - 3 * x.$ / Math.max(1, s.bud) + rnd(s.seed, w, x.p.k) * 3, x]).sort((a, b) => b[0] - a[0]); out.push(...L.slice(0, i < 2 ? 3 : 2).map((x) => x[1])); }); return out; }
  // торг: у клуба есть скрытый минимум; на предложение ниже он отвечает своей ценой, после трёх отказов до конца окна не разговаривает
  const floor_ = (s, k) => ask(s, k) * (0.82 + rnd(s.seed, wid(s), 'fl', k) * 0.15);
  const room = (s) => s.sq.length + (s.tg || []).filter((x) => x.p).length < MAX;
  function offer(s, k, $) { const p = W.P.get(k); if (!p || !room(s) || !free(s, p) || !wants(s, p) || !(open(s) || agent(s, p)) || s.bud < $) return null; const n = s.no[k] = s.no[k] && s.no[k].n ? s.no[k] : { n: s.no[k] ? 3 : 0 }; if ($ >= ask(s, k)) return buy(s, k); if (n.n >= 3) return 'no'; const f = floor_(s, k); if ($ >= Math.min(f, n.c || f)) return buy(s, k, $); n.n++; n.c = nice(Math.max(f, (f + (n.c || ask(s, k))) / 2)); return n.n >= 3 ? 'no' : n.c; }
  function buy(s, k, sum, o) { // o: { w, y } — зарплата в неделю и срок
    const p = W.P.get(k); if (!p || !(open(s) || pre || agent(s, p)) || !room(s) || !free(s, p) || !wants(s, p)) return null; const $ = sum || ask(s, k), w9 = o ? o.w : baseW(s, p), y9 = (o && o.y) || 4, ct = contract(s, p, w9, y9), fu = fansUp(s, p); if (s.bud < $ || wbud(s) < ct || spots(s) < 1) return null; sign(s); const was = clubOf(s, k); s.bud -= $; if (clubOf(s, k)) fin(s, 'ag', -Math.round($ * AGF)); s.mv[k] = s.club; s.cnt.max = Math.max(s.cnt.max || 0, $); s.cnt.buy = (s.cnt.buy || 0) + 1; const R0 = nowR(s, p), q = add(s, { k, t: p.t, p: p.p, r: R0, pt: Math.max(R0, potS(s, p)), y: p.y || 2001, c: s.season + y9 - 1 }); q.wg = w9; q.yr = y9; q.h = 80; q.nw = wid0(s); q.lk = Math.round(Math.pow(clubK(was), 0.4) * 100) / 100; q.lt = s.season; s.fav = s.fav.filter((x) => x !== k); delete s.no[k]; const s1 = fu > fansC(s, s.club) * 0.02 ? shirt1(s, p) : 0; if (s1) s.s1 = (s.s1 || 0) + s1; /* придут с ближайшим матчем */
    say(s, 'market', `${$ >= inc(s) * 0.3 ? 'Here we go! ' : ''}${p.t} теперь у нас${was ? `, раньше играл за ${was}` : ''}. Цена: ${mon($)}, зарплата: ${mon(ct)} в неделю.${fu > fansC(s, s.club) * 0.04 ? ` За ним придут новые подписчики: +${numT(fu)}.` : ''}${s1 ? ` Болельщики уже заказали его футболок на ${mon(s1)}, деньги придут после матча.` : ''}`, q.i); if (s.au) auto(s); return { p: q, $, ct };
  }
  // ---------- сделка в три шага: просмотр → клуб → сам игрок ----------
  // до просмотра видна только вилка; скауты смотрят один матч, лучший отчёт на каждую линию за окно приносят сами
  // лимита на новичков в окно нет (25.12, по просьбе пользователя): держат только деньги, зарплаты и размер состава
  const NEWS = Infinity, signs = (s) => (s.sgn && s.sgn[0] === wid(s) ? s.sgn[1] : 0), sign = (s) => { s.sgn = [wid(s), signs(s) + 1]; } /* s.sg занят охотой за талантами */, spots = (s) => NEWS - signs(s);
  // ---------- скауты по найму ----------
  // s.ct — нанятые [имя, звёзды 1–5, сезон]. Каждый смотрит ещё одного игрока сразу; с трёх звёзд отчёт за день, с четырёх сам привозит находки, пятизвёздный видит точно. Он редкий и дорогой
  const SCT = [0, 0.02, 0.05, 0.12, 0.26, 0.6], SCM = 3, scouts = (s) => s.ct || [], scBest = (s) => scouts(s).reduce((a, x) => Math.max(a, x[1]), 0), scCost = (s, l) => nice(inc(s) * SCT[l]);
  const scMarket = (s) => { const was = []; const h9 = s.season * 2 + (s.step >= mid(s) ? 1 : 0), z = (n) => rnd(s.seed, h9, 'sct5', n), LV = [z(1) < 0.5 ? 1 : 2, z(2) < 0.6 ? 2 : 3, z(3) < 0.1 ? 5 : z(3) < 0.45 ? 4 : 3]; /* рынок меняется летом и зимой */ return [1, 2, 3].map((i) => { const l = LV[i - 1]; const [A, B] = D.NAMES[['epl', 'lal', 'ser', 'bun', 'li1', 'por', 'ned', 'ukr'].filter((x) => D.NAMES[x])[Math.floor(rnd(s.seed, h9, 'sct', i) * 8) % 8] || lgOf(s)], nm = (j) => `${A[Math.floor(rnd(s.seed, h9, 'sc1', i) * A.length)]} ${B[(Math.floor(rnd(s.seed, h9, 'sc2', i) * B.length) + j) % B.length]}`; let j = 0, n = nm(0); while (j < 9 && (was.includes(n) || scouts(s).some((x) => x[0] === n && x[2] !== h9))) n = nm(++j); /* тёзок на рынке не бывает */ was.push(n); return { n, l, $: scCost(s, l), on: scouts(s).some((x) => x[0] === n), h: h9 }; }); };
  function scHire(s, l) { const x = scMarket(s)[l - 1]; if (!x || x.on || scouts(s).length >= SCM || s.bud < x.$) return null; s.bud -= x.$; (s.ct = s.ct || []).push([x.n, x.l, x.h]); return x; }
  function scFire(s, i) { if (!scouts(s)[i]) return false; const n = eyes(s) - 1; if ((s.eye || []).length > n) return false; /* он сейчас смотрит игрока */ s.ct.splice(i, 1); return true; }
  // находка: игрок по силам и по деньгам на слабое место, уже с отчётом
  function scFind(s) { if (scBest(s) < 4 || s.nat || s.step % 4 !== 2 || (s.fnd || 0) === s.season * 100 + s.step || (chOn(s) || {}).nobuy) return null; s.fnd = s.season * 100 + s.step; let x = null; for (const c of [...new Set(spotsV(s).slice().sort((a, b) => a.v - b.v).map((q) => q.c))].slice(0, 4)) if ((x = shortlist(s, L9[c], c).find((q) => clubOf(s, q.p.k) && !known(s, q.p.k) && !s.fav.includes(q.p.k)))) break; if (!x) return null; const sc = scouts(s).find((q) => q[1] > 3); learnt(s, x.p.k); fav(s, x.p.k); say(s, 'scout', `Скаут ${sn(sc[0])} нашёл усиление: ${sn(x.p.t)}. Он в избранном.`, 0, [x.p.k]); return x.p.k; }
  // Страны скаутов: каждый знает свои лиги, и игроки оттуда сразу видны в поиске. Двое штатных достались с клубом: наша лига, ещё одна, и по одной за три уровня отдела. '' — остальной мир
  const zoneL = () => ['', ...Object.keys(D.LEAGUES)], zRank = (id, no) => zoneL().filter((l) => !no.includes(l)).map((l) => [rnd('страны', id, l) * (l ? 1 : 0.6) + (['epl', 'lal', 'ser', 'bun', 'li1'].includes(l) ? 0.12 : 0), l]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const zoneOf = (n, l) => (l > 4 ? [...zRank(n, ['']).slice(0, 3), ''] : zRank(n, []).slice(0, l > 2 ? 2 : 1)), zoneBase = (s) => [lgOf(s), ...zRank('штат' + s.seed + s.club, [lgOf(s), '']).slice(0, 1 + Math.floor(s.up.sc / 3))];
  let znK = '', znV = null; const zones = (s) => { const id = [s.seed, s.club, s.up.sc, lgOf(s), scouts(s).map((x) => x[0] + x[1]).join()].join('|'); if (id !== znK) { znK = id; znV = new Map(zoneBase(s).map((l) => [l, 1 + Math.floor(s.up.sc / 4)])); scouts(s).forEach(([n, l]) => zoneOf(n, l).forEach((q) => znV.set(q, Math.max(znV.get(q) || 0, l)))); } return znV; };
  const lgP = (s, p) => { const c = clubOf(s, p.k); return c ? (W.C.get(c) || {}).lg || '' : null; };
  // виден ли игрок в поиске: из знакомых стран, свободный, из избранного, уже просмотренный или мировая звезда
  const inNet = () => true; // 01.01: в поиске весь мир, скауты только уточняют цифры
  const hint9 = (s, p) => !s.nat && !looks(s, p.k);
  const zoneN = (s, L) => { const Z = new Set(L); let n = 0; W.P.forEach((p) => { const l = lgP(s, p); if (l !== null && Z.has(l) && clubOf(s, p.k) !== s.club && !p.ln) n++; }); return n; };
  const eyesAll = (s) => 2 + scouts(s).length + Math.floor(s.up.sc / 3), eyes = (s) => Math.max(0, eyesAll(s) - (s.tk9 || []).length), known = (s, k) => { if ((s.xr || {})[k]) return true; const n = (s.kn || {})[k]; return (n !== undefined && s.season - n < 2) || (s.fa || []).includes(k); }, spying = (s, k) => (s.eye || []).includes(k);
  const fork = (s, k, v, x = '') => { const w = 4 - Math.floor(s.up.sc / 4), a = Math.floor(rnd(s.seed, s.season, 'fork', k, x) * (w + 1)); return [Math.max(40, v - a), Math.min(97, v - a + w)]; };
  // ---------- задания скаутам: место, кого ищем, деньги, где. Едет один скаут, через 4–8 дней привозит до трёх имён с отчётом ----------
  // s.tk9 = [{ c место, w кого, m деньги, g где, d когда вернётся, n номер }], s.fd9 = [[ключ, место, сезон]…]. Плохой скаут чаще ошибается и привозит средних
  const TW = { now: [19, 30], tal: [15, 21], old: [29, 36] }, TM = { all: 1, half: 0.5, low: 0.2, fa: 0 }, taskCash = (s, m) => nice(s.bud * TM[m]), taskDays = (s, g) => (g === 'home' ? 4 : 8) - (scBest(s) > 2 ? 1 : 0) - (scBest(s) > 3 ? 1 : 0), finds = (s) => (s.fd9 || []).filter((x) => W.P.has(x[0]) && clubOf(s, x[0]) !== s.club);
  function task(s, o) { if (s.nat || !L9[o.c] || !TW[o.w] || TM[o.m] === undefined || (chOn(s) || {}).nobuy || (s.eye || []).length >= eyes(s)) return null; s.tkn = (s.tkn || 0) + 1; const x = { c: o.c, w: o.w, m: o.m, g: o.g === 'home' ? 'home' : 'all', d: day(s) + taskDays(s, o.g) * DAY, n: s.tkn }; (s.tk9 = s.tk9 || []).push(x); return x; }
  function taskPick(s, x) {
    const [a0, a1] = TW[x.w], q = scQ(s), F = new Set((s.fd9 || []).map((y) => y[0])), P = power(s).all, R = (k, t) => rnd(s.seed, 'tk' + t, x.n, k) + rnd(s.seed, 'tl' + t, x.n, k) - 1;
    const L = search(s, { p: L9[x.c], c: x.c, a0, a1, lg: x.m === 'fa' ? 'fa' : x.g === 'home' ? lgOf(s) : '', m1: x.m === 'fa' ? 0 : taskCash(s, x.m) }, 1200).filter((y) => (x.m === 'fa' || clubOf(s, y.p.k)) && !known(s, y.p.k) && !F.has(y.p.k));
    return L.map((y) => { const v = nowR(s, y.p), g = x.w === 'tal' ? potS(s, y.p) + R(y.p.k, 'a') * (11 - q * 7) + (v - P) * 0.15 : Math.min(v, P + 3) + R(y.p.k, 'a') * (9 - q * 6) - 2 * y.$ / Math.max(1, s.bud); return [g, y.p.k]; }).sort((a, b) => b[0] - a[0]).slice(0, 3).map((y) => y[1]);
  }
  function tasksDone(s) {
    const T = (s.tk9 || []).filter((x) => x.d <= day(s)); if (!T.length) return 0; s.tk9 = s.tk9.filter((x) => !T.includes(x)); T.forEach((x) => { const K = taskPick(s, x); K.forEach((k) => learnt(s, k)); s.fd9 = [...K.map((k) => [k, x.c, s.season]), ...(s.fd9 || [])].slice(0, 30); const t = K.length ? `Скаут вернулся. Нашёл на место ${x.c}: ${K.map((k) => sn(W.P.get(k).t)).join(', ')}.` : `Скаут вернулся ни с чем: на место ${x.c} за эти деньги никого нет.`; if (s.d) note(s, s.d, 'scout', t, 0, K.length === 1 ? [K[0]] : 0); else say(s, 'scout', t, 0, K.length === 1 ? [K[0]] : 0); }); return T.length;
  }
  // что видно без просмотра: ни рейтинга, ни потенциала ни у кого, только слово-слух, и слух врёт до восьми очков
  const seen9 = () => true; // 01.01: примерный рейтинг, звёзды потенциала и цена видны у всех сразу
  const lvl9 = (s, p) => { const d = nowR(s, p) + (rnd(s.seed, 'lv', p.k) + rnd(s.seed, 'lw', p.k) - 1) * 8 - power(s).all; return d > 4.5 ? 3 : d > -2.5 ? 2 : d > -9 ? 1 : 0; };
  const seeAsk = (s, k) => { const $ = ask(s, k); return [$, $]; };
  const learnt = (s, k) => { const n = looks(s, k); s.kn = s.kn || {}; s.kn[k] = s.season; s.kl = s.kl || {}; s.kl[k] = Math.max(n, scLv(s)); const p = W.P.get(k); if (p && p.gem && (looks(s, k) > 3 || sure(s, k)) && !(s.gmf || []).includes(k)) { s.gmf = [k, ...(s.gmf || [])].slice(0, 12); const g = s.gmt && s.gmt[0] === s.season ? s.gmt : (s.gmt = [s.season, 0]); if (!g[1]++) /* про вундеркиндов — одна новость за сезон, остальных видно в отчёте скаута */ say(s, 'scout', `Вундеркинд! ${p.t}, ${ageOf(s, p)} лет, ${clubOf(s, k) || 'без клуба'}. Скаут клянётся: потолок около ${potV(s, p)}. Пока об этом знаем только мы.`, 0, [k]); } };
  // ---------- туман: один просмотр говорит всё, а точность зависит от звёзд лучшего скаута. s.kl[ключ] — сколько звёзд было у того, кто смотрел ----------
  // Пять звёзд видят потолок точно, четыре ошибаются до половины звезды, дальше хуже. Иногда и слабый скаут угадывает точно. Звезда — пять очков рейтинга
  const LOOK = 5, looks = (s, k) => { if ((s.xr || {})[k]) return LOOK; /* бывшего знаем всегда */ const n = (s.kn || {})[k]; return n !== undefined && s.season - n < 2 ? Math.max(1, (s.kl || {})[k] || 0) : 0; }, errK = (s, k) => (rnd(s.seed, 'eye', k) + rnd(s.seed, 'eye2', k) - 1) * 1.7;
  const scLv = (s) => Math.max(1, scBest(s), 1 + Math.floor(s.up.sc / 4)), scQ = (s) => cl((scLv(s) - 1) / 4 * 0.7 + s.up.sc / 9 * 0.3, 0, 1), LUCK = [0, 0.04, 0.08, 0.18, 0.35, 1], sure = (s, k) => { const n = looks(s, k); return rnd(s.seed, 'luk', k, n) < LUCK[n]; }, canSpy = (s, k) => !looks(s, k) || (scLv(s) > looks(s, k) && !sure(s, k)); /* ещё раз едем, только если появился скаут лучше */
  // вилка рейтинга чужого: [от, до]. Чем слабее скаут, тем шире, поэтому купить не того можно и после просмотра
  function seeR(s, p) { const v = nowR(s, p), n = looks(s, p.k), w = s.nat || sure(s, p.k) ? 0 : n ? [0, 3, 2, 1, 0, 0][n] : zones(s).has(lgP(s, p)) ? 4 : 6, a = Math.floor(rnd(s.seed, 'fk', p.k) * (w + 1)); return [Math.max(40, v - a), Math.min(97, v - a + w)]; }
  // свои: взрослых знаем точно, у молодых до 23 лет вилка. Двадцать матчей у нас сужают её на очко, скаут, который видел точно, убирает совсем
  const ownW = (s, p) => { const a = ageOf(s, p); return p.r >= p.pt || a > 23 ? 0 : Math.max(0, (a < 21 ? 4 : a < 23 ? 3 : 2) - Math.floor(((p.gm || 0) + (p.sh || []).reduce((n, x) => n + (Array.isArray(x) ? +x[2] || 0 : 0), 0)) / 20)); };
  // потолок: [от, до] или null, пока никто не смотрел
  function seeP(s, p) {
    const k = p.k || 't' + p.t, own = p.i !== undefined, a = ageOf(s, p), r = own ? p.r : nowR(s, p), n = looks(s, k), ok = n > 0 && sure(s, k), v = own ? p.pt : potV(s, p) - (gemHid(s, p) ? [GEMF + 6, GEMF + 2, GEMF, 7, 3, 0][n] : 0); if (own && !ok) { const w = ownW(s, p), lo = v - Math.floor(w * rnd(s.seed, 'op', k)); return [Math.max(r, lo), Math.max(r, Math.min(97, lo + w))]; } if (own || a > 28 || ok) return [Math.max(r, v), Math.max(r, v)];
    const w = [10, 7, 6, 4, 2, 0][n];
    const z = rnd(s.seed, 'fp', k), miss = n && n < 3 && rnd(s.seed, 'fm', k) < 0.2 ? (z < 0.5 ? 3 : -3) : 0, lo = cl(Math.round(v - z * w + miss), seeR(s, p)[0], 96); return [lo, cl(lo + w, lo, 97)];
  }
  const ptx = (s, p) => { const [a, b] = seeP(s, p); return a === b ? String(a) : `${a}–${b}`; }; // потенциал своего словами: число или вилка
  // насколько он сам хочет к нам: 0 не пойдёт, 1 сомневается, 2 готов говорить, 3 очень хочет
  const keen = (s, p) => { const rc = reach(s); if (!wants(s, p, rc)) return 0; const d = rc - nowR(s, p) - snub(s, p) * 2 + (clubOf(s, p.k) ? 0 : 2); return d >= 4 ? 3 : d >= 1 ? 2 : 1; };
  // что о таланте думает рынок: по слухам, а не по правде. Поэтому бывают и дешёвые алмазы, и дорогие пустышки
  const buzz = (s, p, t) => { const a = ageOf(s, p); if (p.gem && gemLow(s, p)) return Math.max(nowR(s, p), t - GEMF - 3); return a > 23 || !p.k || s.nat ? t : Math.max(nowR(s, p), Math.round(t + (rnd(s.seed, 'bz', p.k) + rnd(s.seed, 'bz2', p.k) - 1) * 6)); };
  // звёзды считаем от силы нашей команды, как в жизни: 3 — свой уровень, 5 — на голову выше
  const starP = (s, v) => cl(Math.round(((v - power(s).all) / 5 + 3) * 2) / 2, 0.5, 5);
  function spy(s, k) { if (!canSpy(s, k) || spying(s, k) || (s.eye || []).length >= eyes(s)) return false; (s.eye = s.eye || []).push(k); if (!s.fav.includes(k)) fav(s, k); /* за кем поехали скауты, тот сразу в избранном */ return true; }
  const deal = (s, k) => { const d = (s.dl || {})[k]; return d && d.w === wid(s) ? d : null; }, dealOf = (s, k) => deal(s, k) || ((s.dl = s.dl || {})[k] = { w: wid(s), c: 3, t: 3 });
  const deals = (s) => Object.keys(s.dl || {}).filter((k) => deal(s, k) && clubOf(s, k) !== s.club);
  const busy = (s, k) => !deal(s, k) && deals(s).filter((x) => { const d = deal(s, x); return !d.no && (d.s9 || d.a9 === undefined); }).length >= 3;
  // торг с клубом: у него есть скрытая цена, ниже которой не отдаст, и терпение на три неудачных предложения; за каждое сбавляет сам
  function clubLow(s, k) { const d = deal(s, k) || {}, a = ask(s, k), star = a / Math.max(1, valW(s, W.P.get(k))) > 2.15 ? 0.05 : 0, u = rnd(s.seed, wid(s), 'low', k); return a * (d.rv ? 1.14 : 1) * (0.78 + star + 0.19 * u - sk(s, 'ne') * 0.02) * (d.lk || 1); }
  const clubAsk = (s, k) => { const d = deal(s, k) || {}, a = nice(ask(s, k) * (d.rv ? 1.34 : 1.2)); return d.q && !d.rv ? Math.min(d.q, a) : a; };
  // насколько смело предложение: 4 согласятся, 3 хорошо, 2 может не пройти, 1 скорее откажут, 0 обидятся. part — доля от того, что просят; точный предел клуба не выдаём
  function daring(s, k, part) { if (part >= 0.9995) return 4; const u = rnd(s.seed, wid(s), 'low', k), low = clubLow(s, k), base = low / (0.78 + 0.19 * u), v = part * clubAsk(s, k), q = (v / base - 0.78) / 0.19; return q >= 0.6 ? 3 : q >= 0 ? 2 : v >= base * 0.78 * 0.74 ? 1 : 0; }
  // то же о зарплате: n — сколько терпения осталось, wl — последнее слово
  const dareW = (part, n, wl) => { if (part >= 0.9995) return 4; const q = part * (wl ? 1 : [1, 1.04, 1.1, 1.17][cl(n, 0, 3)]); return q >= 1.03 ? 3 : q >= 0.92 ? 2 : q >= 0.74 ? 1 : 0; };
  // почему разговор не идёт: кнопка никогда не должна молчать
  function whyNo(s, k) {
    const p = W.P.get(k); if (!p) return 'Этого игрока больше нет'; const d = deal(s, k), b = barred(s, p); if (b) return b; if (held(s, k)) return 'По нему уже есть сделка'; if (clubOf(s, k) === s.club) return 'Он уже у нас'; if (d && d.no) return 'Разговор окончен. Можно вернуться в следующее окно';
    if (!room(s)) return `В команде нет места: сначала продай или отпусти игрока`; if (busy(s, k)) return 'Ты уже ведёшь три сделки. Закончи одну из них'; if (!clubOf(s, k) && !agent(s, p)) return 'Он уже закончил карьеру'; if (!wants(s, p)) return 'Игрок пока не хочет в наш клуб'; if (!d) return 'Началось новое окно, поговори с клубом ещё раз'; if (spots(s) < 1) return 'В это окно больше нельзя покупать'; if (s.bud < (d.$ || (d.pq && d.pq.n) || clubAsk(s, k) * 0.5)) return 'В бюджете не хватает денег'; if (d.$) return 'Клуб уже согласен, слово за игроком'; return 'Сейчас не получится';
  }
  function clubTalk(s, k, $, P) { const p = W.P.get(k); if (!p || s.nat || !free(s, p) || busy(s, k) || spots(s) < 1 || !room(s) || !($ > 0)) return null; const d = dealOf(s, k), low = clubLow(s, k), q = clubAsk(s, k); if (d.no || d.$ || s.bud < (P ? P.n : $)) return null; if ($ >= Math.min(low, q)) { d.$ = P ? P.n : $; if (P) d.pk = P; return 'ok'; } const rude = $ < low * 0.72; d.c -= rude ? 2 : 1; if (d.c < 1) { if (d.fin || rude) { d.no = 1; return 'no'; } lastQ(s, k, d); return 'last'; } d.q = Math.max(nice(q - (q - low) * 0.55), $); return rude ? 'rude' : 'more'; }
  // терпение кончилось, но разговор был нормальный: клуб называет последнюю цену, её можно взять или уйти
  const lastQ = (s, k, d) => { d.c = 1; d.fin = 1; d.q = Math.max(1, Math.min(clubAsk(s, k), Math.ceil(clubLow(s, k) * 1.02))); };
  // ---------- ходы в торге: у директора клуба свой характер, и каждый ход можно сделать один раз ----------
  const BOSS = ['proud', 'greedy', 'jolly', 'rush', 'calm'], bossOf = (s, c) => BOSS[hash('дир' + c + s.seed) % 5];
  const MVK = { joke: { jolly: 0.9, calm: 0.5, rush: 0.4, greedy: 0.4, proud: 0.15 }, praise: { proud: 0.92, jolly: 0.6, calm: 0.6, greedy: 0.35, rush: 0.4 }, rival: { greedy: 0.75, rush: 0.65, calm: 0.45, jolly: 0.4, proud: 0.2 }, today: { rush: 0.92, greedy: 0.6, jolly: 0.5, calm: 0.3, proud: 0.4 }, data: { calm: 0.88, greedy: 0.45, proud: 0.35, jolly: 0.35, rush: 0.4 } };
  // покупка: ход сбавляет цену клуба или злит его; so и ow — условия: процент с будущей продажи и оплата частями
  function clubMove(s, k, m, r = R) {
    const p = W.P.get(k); if (!p || !free(s, p) || busy(s, k)) return null; const d = dealOf(s, k); if (d.no || d.$ || (d.mv || []).includes(m)) return null; const lo0 = clubLow(s, k), q0 = clubAsk(s, k);
    if (m === 'so' || m === 'ow') { d[m] = d[m] ? 0 : m === 'so' ? 15 : 1; d.lk = (d.lk || 1) * (m === 'so' ? (d.so ? 0.9 : 1 / 0.9) : d.ow ? 1.05 : 1 / 1.05); d.q = Math.max(nice(q0 * (m === 'so' ? (d.so ? 0.92 : 1 / 0.92) : d.ow ? 1.03 : 1 / 1.03)), Math.ceil(clubLow(s, k))); return { ok: 1, m, q: d.q }; }
    if (!MVK[m] || (d.mv || []).length >= 3) return null; d.mv = [...(d.mv || []), m]; const ok = r() < MVK[m][bossOf(s, clubOf(s, k))] + sk(s, 'ne') * 0.03; if (ok) { d.lk = (d.lk || 1) * 0.965; d.q = Math.max(nice(q0 - Math.max(0, q0 - lo0) * 0.35), 1); if (m === 'joke') d.c = Math.min(3, d.c + 1); } else { d.c--; if (d.c < 1) lastQ(s, k, d); } return { ok: ok ? 1 : 0, m, q: clubAsk(s, k), no: d.no };
  }
  // продажа: те же ходы, только цену поднимаем
  function bidMove(s, m, r = R) { const b = s.bid, p = b && by(s, b.i); if (!p || b.ok || b.sp || !MVK[m] || (b.mv || []).includes(m) || (b.mv || []).length >= 3) return null; if (b.h === undefined) b.h = 3; b.mv = [...(b.mv || []), m]; const ok = r() < MVK[m][bossOf(s, b.c)] + sk(s, 'ne') * 0.03; if (!b.top) haggleTop(s, b, p); if (ok) { b.top = Math.min(Math.max(b.top, b.$) * 1.025, purse(s, b.c) * 1.12); b.$ = Math.max(b.$, nice(b.$ + (b.top - b.$) * 0.35)); if (m === 'joke') b.h = Math.min(3, b.h + 1); } else { b.h--; if (b.h < 1) lastB(b); } return { ok: ok ? 1 : 0, m, $: b.$ }; }
  // Первая цена — разведка. Потолок зависит от того, как игрок нужен покупателю, сколько он стоит и сколько у клуба денег: от +5% до +80%. Возрастных почти не поднимают
  const haggleTop = (s, b, p) => { const old = oldK(s, p) < 0.9, u = rnd(s.seed, s.season, 'top', b.i + b.c, b.n), w = W.C.has(b.c) ? needOf(s, b.c, p) : 0.5, m = valM(s, p) * oldK(s, p), fairT = m * (0.86 + w * 0.28 + u * 0.25 + sk(s, 'ne') * 0.03 + (p.ns ? 0.12 : p.tl ? -0.08 : 0)); b.b0 = b.$; b.top = Math.max(b.$ * (1.03 + u * 0.07), Math.min(purse(s, b.c) * 1.2, fairT, b.$ * (old ? 1.25 : 1.8))); return b.top; }
  const lastB = (b) => { b.h = 1; b.fin = 1; b.$ = Math.max(b.$, Math.floor(b.top)); };
  // ---------- предложение пунктами: P = { n сразу, l в следующее окно, b после 20 матчей, so процент с перепродажи } ----------
  // Обещанные деньги стоят дешевле живых. Сразу клуб хочет не меньше 40% цены
  const PKM = 20, PKN = 0.4, pkV = (P, base) => P.n + (P.l || 0) * 0.9 + (P.b || 0) * 0.55 + base * (P.so || 0) / 100 * 0.55, pkRest = (P, base) => pkV({ ...P, n: 0 }, base), pkLow = (P, base) => P.n < (P.n + (P.l || 0) + (P.b || 0)) * PKN, up9 = (v) => { const p = v < 100 ? 1 : Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.max(1, Math.ceil(v / p) * p); };
  // сколько клуб хочет сразу при наших остальных пунктах
  const pkWant = (s, k, P) => up9(Math.max(1, clubAsk(s, k) - pkRest(P || { n: 0 }, ask(s, k))));
  function buyTalk(s, k, P) { if (!(P.n > 0)) return null; const base = ask(s, k); if (pkLow(P, base)) return 'cash'; const x = clubTalk(s, k, Math.round(pkV(P, base)), P); if (x && x !== 'ok') { const d = deal(s, k); if (d) d.pq = { ...P }; } return x; }
  function sellTalk(s, P) {
    const b = s.bid, p = b && by(s, b.i); if (!p || b.ok || b.sp || !(P.n > 0)) return null; const base = valM(s, p), rest = pkRest(P, base), C = Math.round(pkV(P, base)); if (pkLow(P, base)) return 'cash'; const v0 = b.v || b.$; if (C <= v0) { b.pk = { ...P }; b.$ = P.n; b.ok = 1; return 'ok'; }
    b.$ = v0; const x = haggle(s, C); if (x === 'gone' || !x) { if (!x) b.$ = (b.pk || b).n || v0; return x; } b.v = b.$; const n = x === 'ok' ? P.n : nice(b.v - rest); if (x === 'ok' || n > 0) { b.pk = { ...P, n }; b.$ = n; } else { b.pk = { n: b.v }; b.$ = b.v; } return x;
  }
  function sellMove(s, m, r = R) { const b = s.bid; if (!b) return null; const pn = b.$, v0 = b.v || b.$; b.$ = v0; const x = bidMove(s, m, r); if (!x) { b.$ = pn; return x; } b.v = b.$; b.$ = nice(pn + b.v - v0); if (b.pk) b.pk.n = b.$; x.$ = b.$; return x; }
  // сделка заключена: запоминаем, что нам ещё должны
  function pkSold(s, p, c, P) { if (!P || !p.k) return; const L = s.pk9 = (s.pk9 || []).slice(-20); if (P.l) L.push([1, p.k, c, P.l, wid0(s)]); if (P.b) L.push([2, p.k, c, P.b, s.season]); if (P.so) L.push([3, p.k, c, P.so, s.season]); }
  const gmAll = (p) => (p.gm || 0) + (p.sh || []).reduce((q, x) => q + (Array.isArray(x) ? +x[2] || 0 : 0), 0);
  function pkDay(s) {
    if (!s.pk9 || !s.pk9.length || s.nat) return; const nm = (k) => sn((W.P.get(k) || { t: '' }).t);
    s.pk9 = s.pk9.filter(([t, k, c, $, w]) => {
      if (t === 1) { if (w >= wid0(s)) return true; s.bud += $; say(s, 'market', `${c} доплатил за игрока ${nm(k)}: ${mon($)}.`, 0, [k]); return false; }
      if (t === 2) { if (clubOf(s, k) !== c || s.season > w + 1) return false; if (s.step % 3) return true; if (statOf(s, k).reduce((q, x) => q + x[1].gm, 0) < PKM) return true; s.bud += $; say(s, 'market', `${nm(k)} провёл ${PKM} матчей за ${c}. Премия нам: ${mon($)}.`, 0, [k]); return false; }
      if (t === 3) return clubOf(s, k) === c && s.season < w + 8;
      const p = s.sq.find((q) => q.k === k); if (!p) return false; if (gmAll(p) < PKM) return true; const q = Math.min(s.bud, $); s.bud -= q; if ($ > q) fin(s, 'ag', q - $); say(s, 'market', `${sn(p.t)} сыграл за нас ${PKM} матчей. Премия клубу ${c}: ${mon($)}.`, p.i); return false;
    });
  }
  // клуб перепродал нашего бывшего: наш процент
  function pkCut(s, k, from, $) { const i = (s.pk9 || []).findIndex((x) => x[0] === 3 && x[1] === k && x[2] === from); if (i < 0 || !($ > 0)) return; const c = nice($ * s.pk9[i][3] / 100); s.pk9.splice(i, 1); s.bud += c; say(s, 'market', `${from} продал игрока ${sn((W.P.get(k) || { t: '' }).t)}. Наш процент: ${mon(c)}.`, 0, [k]); }
  // ---------- зарплата: игрок держит в уме свою цифру и на отказ называет, сколько хочет ----------
  const sbK = (s, k, o) => (o && o.sb ? cl(o.sb / Math.max(1, extra(s, k)) * 0.1 * (wish(s, W.P.get(k)) === '$' ? 2.2 : 1), 0, 0.3) : 0);
  function wNeed(s, k, x, o) { const p = W.P.get(k), W0 = wantO(s, p, o), wx = wish(s, p), top = chance(s, k, wx === '$' ? x : wx, { ...o, w: W0 * 1.19, sb: wx === '$' ? extra(s, k) : o.sb, y: o.y }), u = Math.min(0.5 + rnd(s.seed, wid(s), 'wn', k) * 0.14, top - 0.01), f = (w) => chance(s, k, x, { ...o, w }); if (f(W0 * 1.19) < u) return n01(W0 * Math.min(1.45, 1.2 + (u - f(W0 * 1.19)) * 0.8)); let a = 0.72, b = 1.19; if (f(W0 * a) >= u) return n01(W0 * a); for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (f(W0 * m) >= u) b = m; else a = m; } return n01(W0 * b); }
  function wageTalk(s, k, x, o) {
    const p = W.P.get(k), ag = p && agent(s, p), d = p && (ag ? dealOf(s, k) : deal(s, k)); if (!d || d.no || (!ag && !d.$)) return null; if (wbud(s) < o.w) return 'cap'; if (s.bud < (ag ? ask(s, k) : d.$) + (o.sb || 0)) return 'cash'; const N = wNeed(s, k, x, o);
    if (o.w >= N - 0.05 || o.w >= wAsk(s, k, x, o)) return persuade(s, k, x, () => 0, o);
    const rude = o.w < N * 0.7; d.t -= rude && d.t > 1 ? 2 : 1; if (d.t < 1 && !rude && !d.wl) { d.t = 1; d.wl = 1; } if (d.t < 1) { d.no = 2; return 'no'; } return d.wl ? 'last' : rude ? 'rude' : 'more';
  }
  // сколько он вслух просит при этих условиях: с каждым отказом ближе к своей настоящей цифре
  const wAsk = (s, k, x, o) => { const d = deal(s, k) || {}, N = wNeed(s, k, x, o); return n01(N * (d.wl ? 1 : [1, 1.04, 1.1, 1.18][cl(d.t === undefined ? 3 : d.t, 0, 3)])); };
  const rTry = (s, p) => (p.rt && p.rt.w === wid(s) ? p.rt.t : 3), rAsk = (s, p, o) => n01(renewNeed(s, p, o) * (p.rt && p.rt.w === wid(s) && p.rt.wl ? 1 : [1, 1.04, 1.1, 1.16][cl(rTry(s, p), 0, 3)]));
  // продление: те же правила; o = { w, y, sb, rc, bn }
  function renewNeed(s, p, o) { const f = Math.max(1, renewSum(s, p)), y0 = renewYears(s, p); return n01(renewO(s, p, o) * (0.88 + rnd(s.seed, wid(s), 'rn', p.i) * 0.09 - cl((p.h - 60) / 1000, -0.04, 0.04)) * (1 + cl(1 - (o.sb || 0) / f, -1, 1) * 0.09) * (1 + Math.abs((o.y || y0) - y0) * 0.02)); }
  function renewTalk(s, id, o) {
    const p = by(s, id); if (!p || p.ln || (p.c > s.season + 1 && !p.dm)) return null; if (p.h < 25) return 'no'; const T = p.rt && p.rt.w === wid(s) ? p.rt : (p.rt = { w: wid(s), t: 3 }); if (T.t < 1) return 'no'; if (!fitW(s, p, o.w)) return 'cap'; if (s.bud < (o.sb || 0)) return 'cash'; const N = renewNeed(s, p, o);
    if (o.w >= N - 0.05 || o.w >= rAsk(s, p, o)) { delete p.rt; return renew(s, id, o) === null ? null : 'ok'; } const rude = o.w < N * 0.72; T.t -= rude && T.t > 1 ? 2 : 1; if (T.t < 1 && !rude && !T.wl) { T.t = 1; T.wl = 1; } if (T.t < 1) { p.h = cl(p.h - 6, 0, 100); return 'no'; } return T.wl ? 'last' : rude ? 'rude' : 'more';
  }
  // чего хочет игрок и чем его уговорить
  const WISH = { xi: ['Место в основе', 'Хочу играть каждую неделю'], $: ['Подъёмные', 'Семье нужен хороший контракт'], up: ['Рост', 'Хочу стать сильнее, важна база'], eu: ['Трофеи', 'Хочу биться за трофеи'] };
  function wish(s, p) { const a = ageOf(s, p), u = rnd(s.seed, 'wish', p.k); return a <= 21 ? (u < 0.55 ? 'up' : u < 0.9 ? 'xi' : '$') : a >= 30 ? (u < 0.6 ? '$' : u < 0.8 ? 'xi' : 'eu') : u < 0.35 ? 'xi' : u < 0.65 ? 'eu' : u < 0.85 ? '$' : 'up'; }
  const extra = (s, k) => nice(Math.max(3, ask(s, k) * 0.12));
  function words(s, k) { const p = W.P.get(k), d = deal(s, k) || {}, w = wish(s, p), c = W.C.get(clubOf(s, k)), v = nowR(s, p), b = 0.5 + (reach(s) - v) * 0.035 + cl(power(s).all - (c ? c.s0 : v - 4), -8, 6) * 0.025 - (ageOf(s, p) <= 23 ? cl(potS(s, p) - reach(s), 0, 8) * 0.04 : 0) - (d.rv ? 0.12 : 0) + sk(s, 'mo') * 0.03 + (LH ? LH.talk(s) : 0) + (c && c.id !== s.club ? cl((repS(s, s.club) - repS(s, c.id)) * 0.04, -0.1, 0.1) : 0) - Math.max(0, snub(s, p) - 1) * 0.06; const hit = { xi: 0.24, $: 0.26, up: 0.06 + bLv(s, 'ba') * 0.04, eu: (s.euro ? 0.2 : 0.02) + cl(s.cups.length * 0.03, 0, 0.12) }; return Object.keys(WISH).map((x) => [x, cl(b + (x === w ? 0.06 + hit[x] : hit[x] * 0.35 - 0.08) - (d.u === x ? 0.2 : 0) + Math.max(0, 3 - (d.t || 3)) * 0.07, 0.05, 0.95)]); }
  // условия игроку: w — зарплата в неделю, y — на сколько лет. Возвращает прибавку к шансу
  function termK(s, p, o) { if (!o) return 0; const d = wantO(s, p, o), a = ageOf(s, p), y = o.y || 3; return cl((o.w / d - 1) * 1.7, -0.7, 0.32) + (a >= 30 ? (y - 2) * 0.05 : a <= 22 ? (3 - y) * 0.02 : -Math.abs(y - 3) * 0.02) + (o.w >= nowW(s, p) * 1.5 ? 0.05 : 0); }
  const chance = (s, k, x, o) => { const q = words(s, k).find((y) => y[0] === x); return q ? cl(q[1] + termK(s, W.P.get(k), o) + sbK(s, k, o), 0.02, 0.97) : 0; };
  function persuade(s, k, x, r = R, o = null) {
    const p = W.P.get(k), ag = p && agent(s, p), d = p && (ag ? dealOf(s, k) : deal(s, k)); if (!d || d.no || (!ag && !d.$) || spots(s) < 1 || !room(s)) return null; const $ = (ag ? ask(s, k) : d.$) + (x === '$' ? extra(s, k) : 0) + ((o && o.sb) || 0), q = words(s, k).find((y) => y[0] === x); if (!q || s.bud < $) return null; const w = o ? o.w : wantW(s, p); if (wbud(s) < w) return 'cash';
    if (r() >= chance(s, k, x, o)) { d.t--; d.u = x; if (d.t < 1) { d.no = 2; return 'no'; } return 'more'; } const from9 = clubOf(s, k), b = buy(s, k, $, { w, y: o && o.y }); if (!b) return null; delete s.dl[k]; if (x === 'xi') b.p.pr = 5; setO(s, b.p, o, w); if (d.pk) { const P = d.pk; if (P.so) b.p.so = P.so; if (P.l) s.owe = [...(s.owe || []), [k, from9, P.l, wid0(s)]]; if (P.b) (s.pk9 = s.pk9 || []).push([4, k, from9, P.b, s.season]); } if (d.so) b.p.so = d.so; if (d.ow) { const later = nice($ * 0.4); s.bud += later; s.owe = [...(s.owe || []), [k, from9, later, wid0(s)]]; b.$ -= later; } return b;
  }
  // после матча: отчёты скаутов, соперники за тех, с кем мы говорим
  function marketDay(s, r) {
    if (s.owe && s.owe.length) { const due = s.owe.filter((x) => x[3] < wid0(s)); if (due.length) { s.owe = s.owe.filter((x) => x[3] >= wid0(s)); due.forEach(([k, c, $]) => { const q9 = Math.min(s.bud, $); s.bud -= q9; if ($ > q9) fin(s, 'ag', q9 - $); /* не хватило трансферных, платит касса */ say(s, 'market', `Вторая часть за игрока ${sn((W.P.get(k) || { t: '' }).t)}: ${mon($)}. Клуб ${c || 'продавец'} получил своё.`); }); } }
    pkDay(s); saga(s, r); scFind(s); tasksDone(s);
    const E0 = (s.eye || []).filter((k) => W.P.has(k)); s.eye = []; E0.forEach((k) => learnt(s, k)); if (E0.length) say(s, 'scout', `Скауты посмотрели: ${E0.map((k) => sn(W.P.get(k).t)).join(', ')}. Отчёт готов.`, 0, E0.length === 1 ? [E0[0]] : 0);
    Object.keys(s.dl || {}).forEach((k) => { const d = deal(s, k), p = W.P.get(k); if (!d || !p || clubOf(s, k) === s.club) { delete s.dl[k]; return; } if (d.no || !open(s) || agent(s, p)) return;
      if (d.rv) { if (r() < 0.45) { const from = clubOf(s, k), $ = ask(s, k); s.mv[k] = d.rv; (s.tf = s.tf || []).unshift([k, from, d.rv, $, s.season]); log9(s, p, from, d.rv, $, 'b'); say(s, 'market', `Перехватили! ${p.t} выбрал ${d.rv}.`, 0, [k, from, d.rv, $]); delete s.dl[k]; } return; }
      if (r() < 0.32) { const v = nowR(s, p), L = W.A.filter((c) => c !== s.club && c !== clubOf(s, k) && !noGo(s, p, clubOf(s, k), c) && Math.abs(W.C.get(c).s0 - v) < 5); if (L.length) { d.rv = L[Math.floor(r() * L.length)]; say(s, 'market', `${d.rv} тоже хочет купить: ${p.t}. Поторопись, иначе уведут.`, 0, [k]); } } });
    if (s.fd9) s.fd9 = s.fd9.filter((x) => s.season - x[2] < 1); if (s.kn) Object.keys(s.kn).forEach((k) => { if (s.season - s.kn[k] > 1) delete s.kn[k]; }); if (s.kl) Object.keys(s.kl).forEach((k) => { if (!(s.kn || {})[k]) delete s.kl[k]; });
  }
  // короткий список на линию: по одному на каждую роль, без повторов
  // Подбор советует игроков своего уровня: сильнее команды максимум на 3 (ветераны на 4). Дешёвый алмаз попадает в совет редко, найти его можно поиском.
  function fitTip(s, L, w) { const P = power(s).all, F = L.filter((x) => { const v = nowR(s, x.p), a = ageOf(s, x.p); return v <= P + (a > 31 ? 4 : 3) && (valW(s, x.p) >= fair(v, a) * 0.45 || v < 66 || rnd(s.seed, w, 'gem', x.p.k) < 0.12); }); return F.length > 5 ? F : L; }
  // подсказка на место: сильные и молодые за любые деньги и отдельно те, на кого хватает. Судим по видимой вилке, а не по правде, поэтому ошибиться можно
  function picks9(s, c, my = 0) {
    const wf = wbud(s), L = search(s, { c, net: 1, fg: 1, rich: 1 }, 1e5).map((x) => { const a = ageOf(s, x.p), r = seeR(s, x.p), m = (r[0] + r[1]) / 2; return { ...x, a, m, v: m - off(x.p, c) - Math.max(0, a - 29) * 0.7 }; }), out = [], add9 = (A, n, t) => A.filter((x) => !out.some((y) => y.p === x.p)).slice(0, n).forEach((x) => out.push({ p: x.p, $: x.$, t })), best = (a, b) => b.v - a.v;
    const can = L.filter((x) => x.$ <= s.bud && needC(s, x.p) <= wf); add9(L.filter((x) => x.a > 20 && x.m >= my - 1).sort(best), 3, 'now'); add9(L.filter((x) => x.a <= 21 && x.m >= my - 9).sort((a, b) => hopeP(s, b.p) + b.m - hopeP(s, a.p) - a.m), 2, 'kid'); add9(can.filter((x) => x.m >= my - 3).sort(best), 3, 'low'); return out;
  }
  let sl0 = '', sl1 = {}; function shortlist(s, l, cd = '') {
    const key = [s.seed, s.season, s.step, s.bud, s.fm, s.sq.length, Object.keys(s.mv).length, s.club].join(); if (key !== sl0) { sl0 = key; sl1 = {}; } const id = cd || l; if (sl1[id]) return sl1[id];
    const a = s.sq.filter((p) => p.p === l && !p.lo).map((p) => p.r).sort((x, y) => y - x), n = l === 'GK' ? 1 : FORMS[s.fm][ORDER.indexOf(l) - 1], c = cd ? Math.min(...spotsV(s).filter((x) => x.c === cd).map((x) => x.v), 99) : a[n - 1] || 45, w = wid(s), out_ = [], L = fitTip(s, search(s, { p: l, c: cd }, 900), w).map((x) => ({ ...x, v: Math.round(seeR(s, x.p).reduce((q, y) => q + y, 0) / 2), a: ageOf(s, x.p), z: rnd(s.seed, w, 'sl', x.p.k) })), add_ = (tag, F, f, N = 1) => F.filter((x) => !out_.some((y) => y.p.k === x.p.k)).sort((x, y) => f(y) - f(x)).slice(0, N).forEach((x) => out_.push({ ...x, tag })), cl_ = L.filter((x) => clubOf(s, x.p.k));
    add_('up', cl_.filter((x) => x.v > c && x.a < 30), (x) => x.v + x.z * 5 - 2 * x.$ / Math.max(1, s.bud), 2); add_('old', cl_.filter((x) => x.a >= 29 && x.v > c), (x) => x.v + x.z * 4 - 3 * x.$ / Math.max(1, s.bud)); add_('tal', cl_.filter((x) => x.a <= 21 && x.v > c - 9), (x) => x.v + x.z * 5); add_('fa', L.filter((x) => !clubOf(s, x.p.k)), (x) => x.v);
    add_('ln', fitTip(s, search(s, { p: l, c: cd, ln: 1 }, 200), w).map((x) => ({ ...x, v: Math.round(seeR(s, x.p).reduce((q, y) => q + y, 0) / 2), a: ageOf(s, x.p), z: rnd(s.seed, w, 'sl', x.p.k) })).filter((x) => x.v >= c), (x) => x.v + x.z * 3); if (!out_.length) add_('up', cl_.filter((x) => x.a < 30), (x) => x.v, 2); s.ka = s.ka || {}; if (out_.length && s.ka[l] !== w) { s.ka[l] = w; learnt(s, out_[0].p.k); } return (sl1[id] = out_);
  }
  // каждое место схемы: кто его закрывает, когда все здоровы и свежи, и насколько он силён на нём
  function spotsV(s) { const t = { ...s, xi: [], sq: s.sq.filter((p) => !p.lo).map((p) => ({ ...p, f: 100, h: 60, inj: 0, ban: 0 })) }, cd = codes(s); auto(t); return t.xi.map((id, i) => { const p = by(t, id); return { c: cd[i], i: id, v: p ? p.r - off(p, cd[i]) : 40 }; }); }
  // слабейший из основы на линии относительно общей силы: где усиление нужнее
  const needs = (s) => { const P = power(s).all; return ORDER.map((l) => { const a = s.sq.filter((p) => p.p === l && !p.lo).map((p) => p.r).sort((x, y) => y - x), n = l === 'GK' ? 1 : FORMS[s.fm][ORDER.indexOf(l) - 1], x = a.slice(0, n), v = Math.round(x.reduce((q, y) => q + y, 0) / Math.max(1, x.length)); return { l, v, d: v - P }; }); };
  // аренда до лета: молодые и запасные чужих клубов; не больше четырёх
  const loanFee = (s, p) => nice(valW(s, p) * 0.14 + 5), LOANS = 3, /* едущие к нам тоже занимают место: иначе до приезда можно набрать сколько угодно */ loaned = (s) => s.sq.filter((p) => p.ln && p.from).length + (s.tg || []).filter((x) => x.p && x.p.ln).length;
  function canLoan(s, p, rc = reach(s)) { const c = clubOf(s, p.k); if (!c || !free(s, p) || nowR(s, p) > rc - (ageOf(s, p) <= 21 ? 0 : 2) || !dream(s, p, rc + 3) || snub(s, p) > GAP - 0.6) return false; if (ageOf(s, p) <= 21) return true; const rs = tops(s, c); return p.r < rs[Math.min(10, rs.length - 1)]; }
  let tpK = '', tp = {}; const tops = (s, c) => { const k = `${s.seed}|${s.season}|${s.step}|${(s.mm || '').length}|${s.sq.length}`; if (k !== tpK) { tpK = k; tp = {}; } return tp[c] || (tp[c] = keysOf(s, c).map((x) => W.P.get(x).r).sort((a, b) => b - a)); };
  // право выкупа: аренда в полтора раза дороже, зато цена выкупа твёрдая до лета. Самых перспективных с правом выкупа не отдают
  const optNo = (s, p) => (ageOf(s, p) <= 21 && potO(p) >= nowR(s, p) + 11) || rnd(s.seed, s.season, p.k, 'opt') < 0.18, optFee = (s, p) => nice(loanFee(s, p) * 1.5), optCost = (s, p) => nice(Math.max(valW(s, p) * 1.05, ask(s, p.k) * 0.85));
  function loan(s, k, opt) { const p = W.P.get(k); if (!p || !(open(s) || (pre && shut(s) === 1)) || held(s, k) || !room(s) || !canLoan(s, p) || loaned(s) >= LOANS) return null; const lw = loanPay(s, p); if (opt && optNo(s, p)) return null; const $ = opt ? optFee(s, p) : loanFee(s, p), op = opt ? optCost(s, p) : 0, from = clubOf(s, k), ct = lw; if (s.bud < $ || wbud(s) < ct || spots(s) < 1) return null; sign(s); s.bud -= $; s.mv[k] = s.club; const R0 = nowR(s, p), q = add(s, { k, t: p.t, p: p.p, r: R0, pt: Math.max(R0, potS(s, p)), y: p.y || 2001, c: s.season, ln: 1, from }); q.wg = lw; if (op) q.op = op; q.h = 80; s.fav = s.fav.filter((x) => x !== k); say(s, 'market', `${p.t} в аренде до лета. Клуб: ${from}.${op ? ` Право выкупа: ${mon(op)}.` : ''}`, q.i); if (s.au) auto(s); return { p: q, $, ct }; }
  const buyoutCost = (s, p) => p.op || nice(valM(s, p) * 1.45);
  function buyout(s, id) { const p = by(s, id), $ = p && p.ln && buyoutCost(s, p); if (!$ || buyoutNo(s, p)) return null; s.bud -= $; p.wg = buyoutW(s, p); hallAdd(s, 'hb', p, p.from, $); log9(s, p, p.from, s.club, $, 'b'); p.ln = 0; delete p.from; delete p.op; p.c = s.season + 3; p.nw = wid0(s); p.h = cl(p.h + 10, 0, 100); if (p.k) s.mv[p.k] = s.club; say(s, 'market', `${sn(p.t)} остаётся насовсем: выкуплен за ${mon($)}.`, p.i); return $; }
  // ---------- история переходов: [ключ, имя, откуда, куда, сумма, сезон, вид, наш ли]. Вид: b — покупка, l — аренда, r — вернулся раньше срока, f — ушёл свободным ----------
  // в сохранении строка занимает мало места: «ключ|имя|откуда|куда|сумма|сезон|вид|наш»; имя пишем, только если его нет в базе
  // сделки пишем коротко: вместо клуба три знака от его имени. Так помним вдвое больше переходов, а сохранение почти не растёт
  let c3M = null, c3N = 0; const c3 = (c) => (c ? '~' + m3(c) : ''), c3of = (q) => { if (q[0] !== '~') return q; if (!c3M || c3N !== W.C.size) { c3M = new Map([...W.C.keys()].reverse().map((c) => [c3(c), c])); c3N = W.C.size; } return c3M.get(q) || ''; };
  const thIn = (x) => { const w = W.P.get(x[0]), s3 = (c) => (c3of(c3(c)) === c ? c3(c) : c); return [x[0], w && w.t === x[1] ? '' : x[1], s3(x[2]), s3(x[3]), ...x.slice(4)].join('|'); };
  const thOut = (q) => { const x = q.split('|'), w = W.P.get(x[0]); return [x[0], x[1] || (w && w.t) || x[0].replace('~', ''), c3of(x[2]), c3of(x[3]), +x[4], +x[5], x[6], +x[7]]; };
  // Чужие переходы — отдельным журналом: s.wt[сезон] = «ключ,откуда,куда,сумма;…». Нынешний сезон целиком, прошлые два — наша лига и тридцать самых дорогих. Пятое поле — день
  // имя игрока в журнале — четыре знака, иначе сохранение пухнет; у редких двойников остаётся полный ключ
  let k4M = null, k4I = ''; const c4 = (k) => '^' + (hash('k4' + k) % 1679616).toString(36).padStart(4, '0'), k4of = (q) => { if (q[0] !== '^') return q; const id = [W.ks, W.kn, W.P.size].join(); if (id !== k4I) { k4I = id; k4M = new Map(); for (const k of W.P.keys()) { const c = c4(k); if (!k4M.has(c)) k4M.set(c, k); } } return k4M.get(q) || q; }, k4in = (k) => (k.length > 5 && k4of(c4(k)) === k ? c4(k) : k);
  let wtK = '', wtL = []; function wtOf(s) { const T = s.wt; if (!T) return []; const id = [s.seed, ...Object.keys(T).map((n) => n + ':' + T[n].length)].join(); if (id !== wtK) { wtK = id; wtL = []; Object.keys(T).sort((a, b) => b - a).forEach((n) => T[n].split(';').reverse().forEach((q) => { if (!q) return; const [k4, a, b, $, d, kd] = q.split(','), k = k4of(k4), w = W.P.get(k); wtL.push([k, (w && w.t) || '', a, b, parseInt($, 36) || 0, +n, kd || 'b', 0, d ? parseInt(d, 36) * DAY : 0]); })); wtL = wtL.map((x) => [x[0], x[1], c3of(x[2]), c3of(x[3]), ...x.slice(4)]).filter((x) => x[1]); } return wtL; }
  // летний рынок считается разом, поэтому дни разносим по лету: ближе к старту сезона сделок больше
  let mkOn = 0; const dayM = (s, k) => { const d = day(s), a = windows(s)[0][0]; return (mkOn || (!s.step && !s.d)) && d > a ? a + (Math.min(d, a + 45 * DAY) - (s.step ? 0 : 11 * DAY) /* сборы начинаются за десять дней до первого тура */ - a) * Math.sqrt(rnd(s.seed, s.season, 'дт', k)) : d; };
  // Прошлые сезоны не стираем никогда: s.th9[сезон] — пять знаков на сделку (игрок, откуда, куда, сумма, аренда ли), поэтому двадцать лет занимают меньше, чем один сезон журнала.
  // Что в пять знаков не влезло (двойники, редкие клубы), дописано словами после черты
  const WB = 20000, W0 = 0x4e00, WQ = WB * WB, c3n = (q) => (!q ? 46656 : q[0] === '~' && q.length === 4 ? parseInt(q.slice(1), 36) : -1), n3c = (n) => (n === 46656 ? '' : c3of('~' + n.toString(36).padStart(3, '0')));
  function waIn(str) {
    let a = ''; const rest = []; str.split(';').forEach((q) => { if (!q) return; const x = q.split(','), k = x[0][0] === '^' ? parseInt(x[0].slice(1), 36) : -1, f = c3n(x[1]), t = c3n(x[2]), $ = parseInt(x[3], 36) || 0, kd = x[5] || 'b'; if (k < 0 || f < 0 || t < 0 || $ > 436000 || (kd !== 'b' && kd !== 'l')) { x[4] = ''; rest.push(x.join(',')); return; }
      const A = k * 46657 + f, B = t * 874000 + $ * 2 + (kd === 'l' ? 1 : 0), a1 = A % WQ, b1 = B % WQ; a += String.fromCharCode(W0 + Math.floor(A / WQ) * 102 + Math.floor(B / WQ), W0 + Math.floor(a1 / WB), W0 + a1 % WB, W0 + Math.floor(b1 / WB), W0 + b1 % WB); });
    return a + (rest.length ? '|' + rest.join(';') : '');
  }
  function waOut(str, n) {
    const [a, t = ''] = str.split('|'), L = [], add = (k, f, to, $, kd) => { const w = W.P.get(k); if (w) L.push([k, w.t, f, to, $, n, kd, 0, 0]); }, c = (i) => a.charCodeAt(i) - W0;
    for (let i = 0; i + 4 < a.length; i += 5) { const h = c(i), A = Math.floor(h / 102) * WQ + c(i + 1) * WB + c(i + 2), B = (h % 102) * WQ + c(i + 3) * WB + c(i + 4), v = B % 874000; add(k4of('^' + Math.floor(A / 46657).toString(36).padStart(4, '0')), n3c(A % 46657), n3c(Math.floor(B / 874000)), v >> 1, v & 1 ? 'l' : 'b'); }
    t.split(';').forEach((q) => { if (!q) return; const x = q.split(','); add(k4of(x[0]), c3of(x[1]), c3of(x[2]), parseInt(x[3], 36) || 0, x[5] || 'b'); }); return L.reverse();
  }
  // весь архив, разложенный по игрокам, клубам и сезонам; считается один раз, пока не кончился сезон
  let waK = '', waV = null; function arcW(s) {
    const T = s.th9 || {}, Y = Object.keys(T).sort((a, b) => b - a), id = [s.seed, W.P.size, ...Y.map((n) => n + ':' + T[n].length)].join(); if (id === waK) return waV;
    const P = new Map(), C = new Map(), S9 = {}, put = (m, k, x) => { if (!k) return; const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); }; Y.forEach((n) => { S9[n] = waOut(T[n], +n); S9[n].forEach((x) => { put(P, x[0], x); put(C, x[2], x); if (x[3] !== x[2]) put(C, x[3], x); }); }); waK = id; return waV = { P, C, S: S9 };
  }
  // прошедшие сезоны журнала убираем в архив целиком
  function wtPack(s, n = s.season) { const T = s.wt; if (!T) return; Object.keys(T).forEach((y) => { if (+y >= n) return; const A = s.th9 = s.th9 || {}; if (T[y]) A[y] = A[y] || waIn(T[y]); delete T[y]; }); }
  let dSet = 0; function wtRow(s, k, from, to, $, kd) { const q3 = (c) => (c3of(c3(c)) === c ? c3(c) : c); return [k4in(k), from ? q3(from) : '', q3(to), Math.round($).toString(36), Math.floor((dSet || dayM(s, k)) / DAY).toString(36), ...(kd ? [kd] : [])].join(','); }
  function wtAdd(s, k, from, to, $, kd) { const T = s.wt = s.wt || {}, n = s.season; if (T[n] === undefined) { wtPack(s); T[n] = ''; } T[n] += (T[n] ? ';' : '') + wtRow(s, k, from, to, $, kd); }
  function thOf(s) { // у карьер до этого обновления собираем то, что сохранилось: дорогие сделки из зала славы и последние чужие
    if (s.th) { const L = s.th.map(thOut), O = wtOf(s); return O.length ? L.concat(O).sort((a, b) => b[5] - a[5]) : L; } const K = (x) => x.k || '~' + x.t, own_ = (s.hb || []).map((x) => [K(x), x.t, x.c, x.me, x.$, x.s, 'b', 1]).concat((s.hs || []).map((x) => [K(x), x.t, x.me, x.c, x.$, x.s, 'b', 1])), oth = (s.tf || []).map(([k, a, b, $, n]) => [k, (W.P.get(k) || {}).t || '', a, b, $, n || s.season, 'b', 0]).filter((x) => x[1] && !(s.wt && s.wt[x[5]] !== undefined)); /* эти уже в журнале */
    const T = own_.concat(oth).sort((a, b) => b[5] - a[5]); s.th = T.map(thIn); return s.wt ? thOf(s) : T;
  }
  // ---------- окно идёт постепенно ----------
  // Сделки чужих клубов на окно намечаются сразу, а случаются по дням: s.qm = { a первый день, e последний, n сезон, L «доля окна.строка журнала;…» }. В последние дни их больше
  let planOn = 0; function plan9(s) {
    if (s.nat) return; const n = s.season, w = s.wt && s.wt[n], keep = { mv: { ...s.mv }, mm: s.mm, sp: { ...(s.sp || {}) }, tf: (s.tf || []).slice(), msg: (s.msg || []).slice() }; planOn = 1; try { moves(s); } finally { planOn = 0; }
    const raw = ((s.wt || {})[n] || '').slice(w ? w.length + 1 : 0); Object.assign(s, keep); if (s.wt) s.wt[n] = w || ''; [strCache, topCache].forEach((o) => Object.keys(o).forEach((k) => delete o[k]));
    const L = raw.split(';').filter(Boolean).map((q) => { const u = R(), x = u < 0.8 ? u / 0.8 * 0.88 : 0.88 + (u - 0.8) / 0.2 * 0.12, z = q.split(','); z[4] = ''; return [Math.floor(x * 1295), z.join(',')]; }).sort((a, b) => a[0] - b[0]);
    const W9 = windows(s)[s.step ? 1 : 0]; s.qm = { n, a: 0, b: W9[0], e: W9[1], L: L.map(([x, q]) => x.toString(36).padStart(2, '0') + q).join(';') };
  }
  // всё, что намечено до сегодняшнего дня, происходит. all — закрыть окно целиком
  function flow9(s, all) {
    const Q = s.qm; if (!Q || s.nat) return; if (Q.n !== s.season) { delete s.qm; return; } const d = day(s); if (!Q.a) Q.a = Math.min(Math.max(d, Q.b), Q.e - DAY); const len = Q.e - Q.a, x9 = all ? 1e4 : (d - Q.a + DAY) / len * 1295; if (!Q.L) { delete s.qm; return; }
    const L = Q.L.split(';'); let i = 0, top = null; const went = new Set((s.mm = typeof s.mm === 'string' ? s.mm : '').match(/.{3}/g) || []);
    for (; i < L.length; i++) {
      const x = parseInt(L[i].slice(0, 2), 36); if (x > x9) break; const z = L[i].slice(2).split(','), k = k4of(z[0]), p = W.P.get(k), from = c3of(z[1]), to = c3of(z[2]), $ = parseInt(z[3], 36) || 0, h = m3(k);
      // пока сделка ждала своего дня, игрока могли купить или он попал в избранное — тогда она срывается
      if (!p || !to || to === s.club || (clubOf(s, k) || '') !== from || from === s.club || went.has(h) || held(s, k) || (s.sg && sgOf(s, k)) || s.fav.includes(k) || (s.dl && s.dl[k])) continue;
      went.add(h); s.mm += h; delete s.mv[k]; if (p.c !== to) s.mv[k] = to; dSet = all ? Q.a + x / 1295 * (len - DAY) : Math.min(d, Q.a + x / 1295 * len); try { log9(s, p, from, to, $, z[5] === 'l' ? 'l' : 'b'); } finally { dSet = 0; }
      if ($ > W.C.get(to).w * 0.06) paid(s, to, $); if ($ && (!top || $ > top[3])) top = [k, from, to, $, p.t];
    }
    Q.L = L.slice(i).join(';'); if (!Q.L) delete s.qm; if (top && top[3] >= 7e4) { const t = `Громкий переход! ${top[4]} перешёл из ${top[1]} в ${top[2]} за ${mon(top[3])}.`; if (s.d) note(s, s.d, 'market', t, 0, top.slice(0, 4)); else say(s, 'market', t, 0, top.slice(0, 4)); }
  }
  function log9(s, p, from, to, $, kind) {
    if (s.nat) return; if (from !== s.club && to !== s.club && p.k && kind === 'b' && !planOn) pkCut(s, p.k, from, $); if (from !== s.club && to !== s.club && p.k && (kind === 'b' || kind === 'l')) return wtAdd(s, p.k, from, to, $, kind === 'l' ? 'l' : 0); const had = !!s.th, me = from === s.club || to === s.club ? 1 : 0, x = [p.k || '~' + p.t, p.t, from || '', to || '', Math.round($) || 0, s.season, kind, me]; thOf(s);
    if (!had) { const i = s.th.findIndex((q) => { const y = q.split('|'); return y[0] === x[0] && c3of(y[2]) === x[2] && c3of(y[3]) === x[3] && +y[5] === s.season; }); if (i >= 0) s.th.splice(i, 1); } // пересобранная запись о той же сделке
    if (from === s.club && kind !== 'l' && p.k && W.P.has(p.k)) { const X = s.xr = s.xr || {}; delete X[p.k]; X[p.k] = [p.r, p.tm || 0, p.tg || 0]; const K = Object.keys(X); if (K.length > 60) delete X[K[0]]; } /* с каким рейтингом ушёл и сколько у нас сыграл */
    s.th.unshift(thIn(x)); if (me) s.od = { ...Object.fromEntries(Object.entries(s.od || {}).slice(-40)), [`${s.season}|${x[0]}|${x[3]}`]: Math.floor(day(s) / DAY) }; const cap = me ? 1e4 : 200 /* свои сделки помним всегда */, end = '|' + me; if (s.th.filter((q) => q.endsWith(end)).length > cap) s.th.splice(s.th.map((q) => q.endsWith(end)).lastIndexOf(true), 1); if (s.th.filter((q) => q.endsWith(end)).length > cap) s.th.splice(s.th.map((q) => q.endsWith(end)).lastIndexOf(true), 1);
  }
  // последняя наша продажа этого игрока: [сумма, сезон]. В том же сезоне новый клуб его не перепродаёт, а цена ещё два года держится за уплаченное
  let soK = '', soM = new Map(); function was9(s, k) { if (!k || !s.th) return null; const id = s.seed + '.' + s.th.length + '.' + s.th[0]; if (id !== soK) { soK = id; soM = new Map(); s.th.forEach((q) => { if (!q.endsWith('|b|1')) return; const x = thOut(q); if (soM.has(x[0])) return; soM.set(x[0], x[2] && x[2] === s.club ? [x[4], x[5]] : 0); }); } return soM.get(k) || null; }
  // все переходы мира одной лентой. m = 0 — последние (этот сезон, свежие сверху), 1 — самые дорогие за сезон y; lg — только эта лига
  function world9(s, m, lg, y) {
    const in_ = (c) => !lg || (W.C.get(c) || {}).lg === lg, Y9 = y || s.season, L = thOf(s).concat(Y9 < s.season ? arcW(s).S[Y9] || [] : []).filter((x) => x[6] !== 'r' && x[6] !== 'f' && x[5] === Y9 && (in_(x[2]) || in_(x[3]))).map((x, i) => { const z = x.slice(); z[8] = x[8] || ((s.od || {})[`${x[5]}|${x[0]}|${x[3]}`] || 0) * DAY; z[9] = i; return z; });
    return L.sort((a, b) => (m ? b[4] - a[4] : b[8] - a[8] || b[4] - a[4]) || a[9] - b[9]);
  }
  const worldY = (s) => [...new Set(thOf(s).map((x) => x[5]).concat(Object.keys(s.th9 || {}).map(Number)))].filter((n) => n <= s.season).sort((a, b) => b - a);
  const join9 = (L, A) => (A && A.length ? L.concat(A).sort((a, b) => b[5] - a[5]) : L), moveOf = (s, p) => join9(thOf(s).filter((x) => x[0] === (p.k || '~' + p.t)), p.k && arcW(s).P.get(p.k)), clubMoves = (s, c) => join9(thOf(s).filter((x) => x[2] === c || x[3] === c), arcW(s).C.get(c));
  // ---------- наш игрок в аренде: играет в настоящих матчах того клуба. lx: клуб, сколько туров учтено, матчи, в старте, минуты, голы, пасы, сумма оценок, жёлтые, лучший матча, туров клуба, последние матчи ----------
  const lendR = (s, c) => { const w = W.C.get(c); if (!w || !w.lg) return []; const d = dvOf(s, c); return w.lg === lgOf(s) && d === dv(s) ? { own: 1, n: s.step, m: s.res || [] } : { n: 0, r: wleague(s, w.lg, d).r }; };
  function lendNew(s, p) { const R9 = lendR(s, p.lo); p.lx = { c: p.lo, n: R9.own ? R9.n : (R9.r || []).length, gm: 0, st: 0, mn: 0, g: 0, a: 0, rs: 0, y: 0, b: 0, t: 0, l: [] }; return p.lx; }
  function lendWeek(s) {
    s.sq.forEach((p) => {
      if (!p.lo) return; const x = p.lx && p.lx.c === p.lo ? p.lx : lendNew(s, p), R9 = lendR(s, p.lo), L = R9.own ? (R9.n > x.n ? [R9.m] : []) : (R9.r || []).slice(x.n); x.n = R9.own ? R9.n : (R9.r || []).length;
      L.forEach((round, i) => {
        const m = round.find((q) => q[0] === p.lo || q[1] === p.lo); if (!m) return; x.t++; const home = m[0] === p.lo, op = home ? m[1] : m[0], [f, a] = home ? [m[2], m[3]] : [m[3], m[2]], r = sim(s.seed, s.season, p.t, 'ln', x.n, i), fit = p.r - strength(s, p.lo), st = r() < cl(0.6 + fit * 0.08, 0.1, 0.94), mn = st ? (r() < 0.62 ? 90 : 58 + Math.floor(r() * 30)) : r() < 0.62 ? 8 + Math.floor(r() * 30) : 0;
        const row = [op, home ? 1 : 0, f, a, mn, 0, 0, 0]; if (mn) {
          const q = mn / 90 * Math.exp(fit * 0.05), pg = Math.min(0.6, { GK: 0, DF: 0.05, MF: 0.13, FW: 0.3 }[p.p] * q), pa = Math.min(0.5, { GK: 0.01, DF: 0.08, MF: 0.18, FW: 0.13 }[p.p] * q); let g = 0, as = 0; for (let n = 0; n < f; n++) { const u = r(); if (u < pg) g++; else if (u < pg + pa) as++; }
          const back = p.p === 'GK' || p.p === 'DF', v = cl(6.45 + (f > a ? 0.3 : f < a ? -0.3 : 0) + g * 0.95 + as * 0.55 + (back && mn > 55 ? (a ? -0.16 * Math.max(0, a - 1) : 0.45) : 0) + cl(fit, -8, 8) * 0.03 + (r() - 0.5) * 1.1, 4.6, 10);
          x.gm++; if (st) x.st++; x.mn += mn; x.g += g; x.a += as; x.rs = Math.round((x.rs + v) * 10) / 10; if (r() < 0.11) x.y++; if (v >= 8.2) x.b++; row[5] = g; row[6] = as; row[7] = Math.round(v * 10); }
        x.l.unshift(row); if (x.l.length > 6) x.l.length = 6;
      });
    });
  }
  // аренда кончилась: строка остаётся в прошлых сезонах игрока
  function lendEnd(s, p) { const x = p.lx; if (x && x.gm) p.sh = (p.sh || []).concat([[s.season, x.c, x.gm, x.g, x.a, Math.round(x.rs / x.gm * 100) / 100, 1]]).slice(-12); delete p.lx; }
  // отдать своего молодого в аренду: растёт там быстрее, вернуть можно в любое окно
  const canLend = (s, p) => open(s) && !leaving(s, p.i) && !p.ln && !p.lo && ageOf(s, p) <= 23 && s.sq.filter((q) => !q.lo).length > 18 && s.sq.filter((q) => q.p === p.p && !q.lo).length > minL[p.p];
  function lend(s, id, to) { const p = by(s, id); if (!p || !canLend(s, p)) return null; const L = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c)).sort((a, b) => Math.abs(W.C.get(a).s0 - p.r - 1) - Math.abs(W.C.get(b).s0 - p.r - 1)); p.lo = to || L[Math.floor(R() * 5)]; delete p.ol; setBids(s, bids(s).filter((b) => b.i !== p.i)); p.lf = p.r; log9(s, p, s.club, p.lo, 0, 'l'); lendNew(s, p); if (s.foc) s.foc = s.foc.filter((i) => i !== p.i); if (s.duo) s.duo = s.duo.filter((i) => i !== p.i); if (s.au) auto(s); else heal(s); say(s, 'market', `${sn(p.t)} уходит в аренду за практикой. Клуб: ${p.lo}.`, p.i); return p.lo; }
  function recall(s, id) { const p = by(s, id); if (!p || !p.lo || !open(s)) return false; const $ = recallCost(s, p); if (s.bud < $) return false; s.bud -= $; log9(s, p, p.lo, s.club, 0, 'r'); lendEnd(s, p); p.lo = 0; if (s.au) auto(s); return true; }
  // свободные игроки: каждое лето десять опытных без клуба, подписать можно в любой день
  function agents(s) { (s.fa || []).forEach((k) => { if (s.mv[k] !== '') return; const p = W.P.get(k); if (p && p.c === s.club) { const L = W.A.filter((c) => c !== s.club && c !== BASQ && Math.abs(W.C.get(c).s0 - nowR(s, p)) < 6); s.mv[k] = L[hash(k + s.season) % L.length] || W.A.find((c) => c !== s.club); } else delete s.mv[k]; }); const S0 = W.C.get(s.club).s0, L = []; W.P.forEach((p) => { if (p.sn || p.ln || s.mv[p.k] !== undefined || p.c === s.club) return; const a = ageOf(s, p); if (a < 28 || a > 36) return; const v = nowR(s, p); if (v < S0 - 6 || v > S0 + (a > 33 ? 1 : a > 31 ? 0 : -2)) return; /* сильных в расцвете без клуба не бывает */ L.push([rnd(s.seed, s.season, 'fa', p.k), p.k]); }); s.fa = L.sort((a, b) => a[0] - b[0]).slice(0, 10).map((x) => x[1]); s.fa.forEach((k) => { s.mv[k] = ''; }); }
  // Кто сменил клуб, остаётся в нём: два сезона его никто не перекупает. s.mq9 = [прошлый сезон, позапрошлый], по три знака на игрока
  const set3 = (t) => new Set((t || '').match(/.{3}/g) || []); let rsK = '', rsV = null; const rest9 = (s) => { const Q = s.mq9 || [], id = s.seed + '.' + s.season + '.' + (Q[0] || '').length + '.' + (Q[1] || '').length; if (id !== rsK) { rsK = id; rsV = [set3(Q[0]), set3(Q[1])]; } return rsV; };
  // звезду отпускают редко: в этом сезоне продаётся примерно каждая шестая, игрок покрепче — через раз
  const stay9 = (s, p, v, h) => { const [A, B] = rest9(s); if (A.has(h) || (B.has(h) && (v > 69 || ageOf(s, p) < 30))) return true; return v > 77 && rnd(s.seed, s.season, p.k, 'уйдёт') > (v > 84 ? 0.14 : v > 81 ? 0.24 : 0.5); };
  // чужие аренды этого сезона: игрок → клуб-хозяин
  let rnK = '', rnV = null; const rents = (s) => { const T = s.wt, id = T ? [s.seed, s.season, (T[s.season] || '').length].join() : ''; if (id !== rnK || !rnV) { rnK = id; rnV = new Map(wtOf(s).filter((x) => x[6] === 'l' && x[5] === s.season).map((x) => [x[0], x[2]])); } return rnV; }, rentOf = (s, k) => (!s.nat && s.wt && rents(s).has(k) && s.mv[k] !== s.club ? rents(s).get(k) : '');
  function yrEnd9(s) { const n = s.season - 1, Q = s.mq9 || [], L = s.wt && s.wt[n] !== undefined ? wtOf(s).filter((x) => x[5] === n) : arcW(s).S[n] || []; L.forEach((x) => { if (x[6] !== 'l' || s.mv[x[0]] !== x[3]) return; const p = W.P.get(x[0]); if (!p || p.c === x[2]) delete s.mv[x[0]]; else s.mv[x[0]] = x[2]; }); s.mq9 = [L.filter((x) => x[6] === 'b').map((x) => m3(x[0])).join('') + (s.th ? s.th.map(thOut).filter((x) => x[5] === n && x[6] === 'b' && x[3] !== s.club).map((x) => m3(x[0])).join('') : ''), Q[0] || '']; }
  // память о переездах не бесконечна: самых незаметных игроков чужих лиг, которые давно не двигались, забываем
  function slim9(s) { const K = Object.keys(s.mv); if (K.length <= MVN) return; const my = lgOf(s), [A, B] = rest9(s), L = []; K.forEach((k) => { const p = W.P.get(k), c = s.mv[k], h = m3(k); if (!p || !c || c === s.club || p.c === s.club || (s.fav || []).includes(k) || W.C.has(c) && W.C.get(c).lg === my || W.C.has(p.c) && W.C.get(p.c).lg === my) return; L.push([nowR(s, p) + (A.has(h) ? 9 : B.has(h) ? 5 : 0) - (ageOf(s, p) > 32 ? 20 : 0), k]); }); L.sort((a, b) => a[0] - b[0]).slice(0, K.length - MVN).forEach((x) => { const k = x[1], c = s.mv[k], h = W.P.get(k).c, n = s.season - 1; if (h && s.wt && s.wt[n]) s.wt[n] += ';' + wtRow(s, k, c, h, 0, 0); delete s.mv[k]; }); } /* вернулся в прежний клуб — это тоже переход, и в истории он есть */
  // чужие переходы: в начале окна двадцать сделок, потом по восемь за тур. Первые — у богатых клубов: они тратят настоящие деньги.
  // Игрок может менять клуб хоть каждый сезон, но не чаще раза за сезон (s.mm). В сохранении помним до MVN переехавших
  const MVN = 1800, CLOSE9 = new Set(['ukr', 'epl', 'lal', 'ser', 'bun', 'li1', 'por', 'ned', 'bel', 'tur']), m3C = new Map(), m3 = (k) => { let x = m3C.get(k); if (!x) m3C.set(k, x = (hash('mm' + k) % 46656).toString(36).padStart(3, '0')); return x; }; /* s.mm — кто уже переходил в этом сезоне, по три знака на игрока */ let richC = null; function moves(s, N = 20) { let top = null; s.tf = s.tf || []; s.mm = typeof s.mm === 'string' ? s.mm : ''; const all = W.A, K = [...W.P.values()], win = N > 9, cnt = {}, gk = {}, went = new Set(s.mm.match(/.{3}/g) || []); kids(s); W.P.forEach((p) => { const m = s.mv[p.k], c = m !== undefined ? m : p.c; if (c && ageOf(s, p) < 35) { cnt[c] = (cnt[c] || 0) + 1; if (p.p === 'GK') gk[c] = (gk[c] || 0) + 1; } }); const thin = (c, p) => c && (cnt[c] < Math.min(17, W.C.has(c) ? W.C.get(c).ks0.length - 2 : 17) || (p.p === 'GK' && gk[c] < 3)), put = (p, from, to) => { cnt[from]--; cnt[to] = (cnt[to] || 0) + 1; if (p.p === 'GK') { gk[from]--; gk[to] = (gk[to] || 0) + 1; } s.mm += m3(p.k); went.add(m3(p.k)); delete s.mv[p.k]; if (p.c !== to) s.mv[p.k] = to; }; // игрока из избранного могут увести
    const fv = !win && R() < 0.12 && s.fav.map((k) => W.P.get(k)).find((p) => p && !held(s, p.k) && s.mv[p.k] === undefined && !p.ln && !stay9(s, p, nowR(s, p), m3(p.k))); if (fv) { const v = nowR(s, fv), L = all.filter((c) => c !== s.club && c !== fv.c && !noGo(s, fv, fv.c, c) && Math.abs(W.C.get(c).s0 - v) < 5); if (L.length) { const to = L[Math.floor(R() * L.length)]; s.tf.unshift([fv.k, fv.c, to, valW(s, fv), s.season]); log9(s, fv, fv.c, to, valW(s, fv), 'b'); put(fv, fv.c, to); say(s, 'market', `Опередили! ${fv.t} из твоего избранного перешёл в ${to}.`, 0, [fv.k, fv.c, to, valW(s, fv)]); } }
    for (let n = 0; n < N; n++) { const big = n < (win ? 6 : 2), rich = big ? (richC = richC || all.slice().sort((a, b) => W.C.get(b).w - W.C.get(a).w).slice(0, 24)) : 0, to = big ? rich[Math.floor(R() * R() * rich.length)] : n < (win ? 11 : 5) ? clubs(s)[Math.floor(R() * clubs(s).length)] : all[Math.floor(R() * all.length)]; if (to === s.club) continue; const S0 = W.C.get(to).s0, cash = purse(s, to), want = cash * (0.2 + R() * 0.8); let best = null, was = ''; const ln9 = big ? line9(R()) : ''; for (let q = 0; q < 700; q++) { const p = K[Math.floor(R() * K.length)]; const c0 = clubOf(s, p.k); if (p.ln || c0 === '' || went.has(m3(p.k)) || (s.sg && sgOf(s, p.k)) || held(s, p.k) || c0 === to || c0 === s.club || (p.c === s.club && s.mv[p.k] === undefined) || ageOf(s, p) > 33 || thin(c0, p) || (c0 === BASQ && R() < 0.8) || noGo(s, p, c0, to)) continue; /* сначала дешёвая проверка силы, цену считаем только подходящим */ const d = Math.abs(nowR(s, p) - S0 - 1); if (big ? d > 4 || !c0 || W.C.get(c0) && W.C.get(c0).s0 > S0 + (q % 4 ? -1.5 : 3) : d >= 3 || best && d >= best[0]) continue; if (stay9(s, p, nowR(s, p), m3(p.k)) || (ln9 && p.p !== ln9)) continue; const v9 = valW(s, p); if (v9 > Math.max(400, cash)) continue; const g = big ? Math.abs(v9 - want) / want : d; if (!best || g < best[0]) { best = [g, p]; was = c0; if (g < 0.03) break; /* лучше уже не найти */ } } if (!best) continue; const p = best[1]; s.tf.unshift([p.k, was, to, valW(s, p), s.season]); log9(s, p, was, to, valW(s, p), 'b'); if (valW(s, p) > W.C.get(to).w * 0.06) paid(s, to, valW(s, p)); /* мелкие траты не помним: сохранение должно оставаться лёгким */ put(p, was, to); const v = valW(s, p); if (!top || v > top[3]) top = [p.k, was, to, v, p.t]; }
    if (top && top[3] > (win ? 0 : 3e4)) say(s, 'market', `${top[3] >= 6e4 ? 'Громкий переход! ' : ''}${top[4]} перешёл из ${top[1]} в ${top[2]} за ${mon(top[3])}.`, 0, top.slice(0, 4)); s.tf.length = Math.min(s.tf.length, 12); if (win) market(s, s.step ? 1 : 0.75); }
  // Рынок остальных клубов: у каждого свои приходы и уходы. В нашей лиге 6–8 в каждую сторону за сезон, у богатых 5–6, в ведущих лигах 3, у прочих 1–2. part — какая часть годовой нормы должна набраться: после лета 0,75, после зимы вся
  function market(s, part) { mkOn = part < 1 ? 1 : 0; try { market_(s, part); } finally { mkOn = 0; } }
  // кого искать: вратарь реже, защита и середина чаще; кого в составе не хватает, того берут охотнее
  const LW9 = [['GK', 0.09, 3], ['DF', 0.35, 8], ['MF', 0.33, 9], ['FW', 0.23, 5]], line9 = (u, have) => { const L = LW9.map(([k, w, n]) => [k, have ? w * ((have[k] || 0) < n ? 2.2 : (have[k] || 0) > n + 1 ? 0.5 : 1) : w]); let z = u * L.reduce((a, x) => a + x[1], 0); for (const [k, w] of L) if ((z -= w) < 0) return k; return 'DF'; };
  function market_(s, part) {
    if (s.nat) return; s.mk9 = s.season; /* рынок этого сезона уже прошёл */ kids(s); const lg = lgOf(s), went = new Set((s.mm || '').match(/.{3}/g) || []), nmv = Object.keys(s.mv).length, over = nmv > MVN + 700, B = {}, SQ = {}, size = {}, gk = {}, out = {}, inn = {}, LN = {}, YN = [], rout = {}; richC = richC || W.A.slice().sort((a, b) => W.C.get(b).w - W.C.get(a).w).slice(0, 24);
    W.P.forEach((p) => { const c = clubOf(s, p.k), a = ageOf(s, p); if (!c || c === s.club || !W.C.has(c) || a > 36 || p.ln) return; size[c] = (size[c] || 0) + 1; if (p.p === 'GK') gk[c] = (gk[c] || 0) + 1; (LN[c] = LN[c] || {})[p.p] = (LN[c][p.p] || 0) + 1; if (a > 33 || p.sn === s.season && a > 18 || (over && s.mv[p.k] === undefined && W.C.get(c).lg !== lg) || went.has(m3(p.k)) || held(s, p.k) || (s.sg && sgOf(s, p.k)) || s.fav.includes(p.k) || (p.c === s.club && s.mv[p.k] === undefined)) return; const x = [p, nowR(s, p), c, a, m3(p.k)]; if (stay9(s, p, x[1], x[4])) return; if (a < 22) YN.push(x); if (a < 18) return; (B[x[1]] = B[x[1]] || []).push(x); (SQ[c] = SQ[c] || []).push(x); });
    wtOf(s).forEach((x) => { if (x[5] === s.season) { out[x[2]] = (out[x[2]] || 0) + 1; inn[x[3]] = (inn[x[3]] || 0) + 1; if (x[6] === 'l') rout[x[2]] = (rout[x[2]] || 0) + 1; } });
    const n9 = (c, d) => { if (c === BASQ) return Math.round(2 * part); /* «Атлетик» меняется мало */ const w = W.C.get(c), u = hash([s.seed, s.season, c, d].join('|')) % 3, v = (w.lg === lg ? 6 + u : richC.includes(c) ? 5 + u / 2 : CLOSE9.has(w.lg) && w.dv === 1 ? 2.6 + u / 3 : 1.2 + u / 4) * part; return Math.floor(v) + (R() < v % 1 ? 1 : 0); }, thin = (x) => size[x[2]] < 19 || (x[0].p === 'GK' && gk[x[2]] < 3), ok = (x, to) => x[2] !== to && !went.has(x[4]) && !thin(x) && !(x[2] === BASQ && (out[BASQ] || 0) > 2) && !noGo(s, x[0], x[2], to);
    const go = (x, to, rent) => { const [p, , was, a] = x, v = valW(s, p), $ = rent ? 0 : R() < (a > 29 ? 0.4 : v < 200 ? 0.45 : 0.06) ? 0 : nice(v * (0.75 + R() * 0.5)); size[was]--; size[to] = (size[to] || 0) + 1; if (LN[was]) LN[was][p.p]--; (LN[to] = LN[to] || {})[p.p] = (LN[to][p.p] || 0) + 1; if (p.p === 'GK') { gk[was]--; gk[to] = (gk[to] || 0) + 1; } out[was] = (out[was] || 0) + 1; inn[to] = (inn[to] || 0) + 1; s.mm += x[4]; went.add(x[4]); delete s.mv[p.k]; if (p.c !== to) s.mv[p.k] = to; log9(s, p, was, to, $, rent ? 'l' : 'b'); if ($ > W.C.get(to).w * 0.06) paid(s, to, $); x[2] = to; };
    const buy = (c) => { const S0 = W.C.get(c).s0, cash = purse(s, c), near = R() < 0.45 && W.C.get(c).lg === lg; let best = null; const ln = line9(R(), LN[c]); for (let q = 0; q < 60; q++) { const L = B[Math.round(S0 - 3.5 + R() * 5)]; if (!L) continue; const x = L[Math.floor(R() * L.length)]; if ((q < 45 && x[0].p !== ln) || !ok(x, c)) continue; const v = (near && W.C.get(x[2]).lg !== lg ? 5 : 0) + (out[x[2]] || 0) * 0.8 - (size[x[2]] - 25) * 0.12 + Math.abs(x[1] - S0 + 0.5) * 0.4 + R(); if ((!best || v < best[0]) && valW(s, x[0]) <= cash) best = [v, x]; /* цену считаем только у подходящих */ } if (best) go(best[1], c); };
    const sell = (c) => { const L = (SQ[c] || []).filter((x) => x[2] === c && ok(x, '')); if (!L.length) return; const x = L[Math.floor(R() * L.length)], v = valW(s, x[0]); let best = null; for (let q = 0; q < 40; q++) { const to = W.A[Math.floor(R() * W.A.length)], d = Math.abs(W.C.get(to).s0 - x[1] - 0.5); if (to === s.club || to === c || d > 5 || noGo(s, x[0], c, to)) continue; const w = d * 0.4 + (inn[to] || 0) * 0.6 + (size[to] - 25) * 0.12 + R(); if ((!best || w < best[0]) && v <= purse(s, to)) best = [w, to]; } if (best) go(x, best[1]); };
    const A = W.A.filter((c) => c !== s.club).map((c) => [R(), c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), has = (T, c) => T[c] || 0;
    // молодёжь: богатые забирают таланты на вырост, а своих, кому рано в основу, отдают в аренду клубу послабее
    const rk = W.A.slice().sort((a, b) => W.C.get(b).s0 - W.C.get(a).s0).slice(0, 64); rk.forEach((c, i) => {
      if (c === s.club || c === BASQ) return; const S0 = W.C.get(c).s0, cash = purse(s, c); for (let n = (part < 1 ? (i < 24 ? 1 : 0) + (R() < 0.6 ? 1 : 0) : R() < 0.3 ? 1 : 0); n > 0; n--) { const ln = line9(R()); let best = null; for (let q = 0; q < 90; q++) { const x = YN[Math.floor(R() * YN.length)]; if (!x || (q < 70 && x[0].p !== ln) || !ok(x, c) || !W.C.has(x[2]) || W.C.get(x[2]).s0 > S0 - 2 || x[1] > S0 + 1) continue; const z = potO(x[0]) + x[1] * 0.35 + R() * 6; if ((!best || z > best[0]) && potO(x[0]) >= S0 - 3 && valW(s, x[0]) <= cash) best = [z, x]; } if (best) go(best[1], c); }
      const Y = YN.filter((x) => x[2] === c && !went.has(x[4]) && x[1] < S0 - 4 && x[3] > 17 && !(x[0].p === 'GK' && gk[c] < 4)).sort((a, b) => b[1] - a[1]); for (let n = (i < 24 ? 4 : i < 44 ? 2 : 1) - (rout[c] || 0) - (part < 1 && R() < 0.5 ? 1 : 0); n > 0 && Y.length; n--) { const x = Y.shift(); if (size[c] < 20) break; let best = null; for (let q = 0; q < 60; q++) { const to = W.A[Math.floor(R() * W.A.length)], w = W.C.get(to), d = w.s0 - x[1]; if (to === s.club || to === c || to === BASQ || w.s0 > S0 - 3 || d > 4 || d < -4 || noGo(s, x[0], c, to)) continue; const v = Math.abs(d) * 0.5 + (w.lg === W.C.get(c).lg ? 0 : 1.5) + (inn[to] || 0) * 0.3 + (size[to] - 25) * 0.1 + R() * 2; if (!best || v < best[0]) best = [v, to]; } if (best) go(x, best[1], 1); } });
    const A1 = A.filter((c) => W.C.get(c).lg === lg || richC.includes(c)); A.forEach((c) => { for (let n = n9(c, 'in') - has(inn, c); n > 0; n--) buy(c); }); A1.forEach((c) => { for (let n = n9(c, 'out') - has(out, c); n > 0; n--) sell(c); });
  }
  // ---------- охота за талантами: топ-клубы видят потенциал заранее, продавец торгуется, игрок просится, его пробуют удержать ----------
  // s.sg = [{ k игрок, c продавец, b покупатель, $ предложение, a сколько просят, n раунд, w просит отпустить, h зарплатой не удержали, e конец: s продан, h удержан, n покупатель ушёл, rp ищут замену, z замена, y сезон }]
  const sgOf = (s, k) => (s.sg || []).find((x) => x && x.k === k && (!x.e || x.e === 'h')), sgK = (s, k) => { const x = s.sg && s.sg.length ? sgOf(s, k) : 0; return !x ? 1 : x.e === 'h' ? 1.25 : x.w ? 0.9 : 1.05; };
  function sagaNew(s, r) {
    const A = s.sg.filter((x) => !x.e); if (A.length > 3 || Object.keys(s.mv).length > MVN + 50) return 0; const L = [], my = lgOf(s), went = new Set((typeof s.mm === 'string' ? s.mm : '').match(/.{3}/g) || []);
    W.P.forEach((p) => { if (p.ln || p.p === 'GK' || (p.pt || 99) < 80) return; const a = ageOf(s, p); if (a > 23 || a < 17) return; const v = nowR(s, p); if (v < 68) return; const pt = potS(s, p); if (pt < 80) return; const c = clubOf(s, p.k); if (!c || c === s.club || held(s, p.k) || went.has(m3(p.k)) || rest9(s).some((q) => q.has(m3(p.k))) || s.sg.some((x) => x.k === p.k || (x.c === c && (!x.e || x.e === 's'))) /* у одного клуба — одна большая история за раз */ || !W.C.has(c) || W.C.get(c).s0 > 79) return; L.push([(pt - 77) * 0.6 + boo(s, p.k) * 1.5 + ((p.na || p.nt) === 'Бразилия' ? 2 : 0) + (W.C.get(c).lg === my ? 4 : 0) + r() * 9, p, c, v, pt]); });
    const x = L.sort((a, b) => b[0] - a[0])[0]; if (!x) return 0; const [, p, c, v, pt] = x, S0 = W.C.get(c).s0, $ = sgA(s, p.k), B = W.A.filter((b) => b !== s.club && b !== c && !noGo(s, p, c, b) && W.C.get(b).s0 >= Math.max(S0 + 4, v) && W.C.get(b).s0 <= pt + 4 && purse(s, b) >= $ * 0.8); if (!B.length) return 0; // берут на вырост: сейчас он слабее их основы
    const b = B[Math.floor(r() * B.length)], q = { k: p.k, c, b, $: 0, a: nice(sgX(s, p.k, b) > 1.5 ? Math.max($, sgT(s, p.k, b) * 1.05) : $ * (0.9 + r() * 0.2)), n: 0, y: s.season }; s.sg.unshift(q); sgSay(s, q, `${b} следит за игроком: ${p.t} (${c}). Сейчас ${v}, в клубе верят, что вырастет до ${sgSee(s, p.k, b)}.`); return 1;
  }
  // Топ-клуб за того, в ком видит большой талант (потолок 86+), иногда переплачивает: в каждой второй такой истории вдвое, изредка втрое и больше. За остальных — не дороже полутора рыночных цен
  // потенциал покупатель видит с погрешностью, у каждого клуба своя: может поверить не в того и сильно переплатить
  const sgSee = (s, k, b) => { const p = W.P.get(k), q = (x) => rnd(s.seed, s.season, 'вера' + x, k, b); return Math.round(cl(potS(s, p) + (q(1) + q(2) - 1) * 8, nowR(s, p) + 1, 95)); };
  const sgX = (s, k, b) => { const u = rnd(s.seed, s.season, 'переплата', k); return W.C.get(b).s0 < 81 || sgSee(s, k, b) < 86 ? 1.5 : u < 0.45 ? 1.5 : u < 0.8 ? 2.2 : u < 0.95 ? 3 : 3.6; };
  const sgA = (s, k) => Math.min(ask(s, k), valW(s, W.P.get(k)) * 1.35), sgT = (s, k, b) => capL(clubOf(s, k), valW(s, W.P.get(k)) * sgX(s, k, b), 9.5e4);
  const sgSay = (s, x, t) => { const p = W.P.get(x.k); if (!(W.C.get(x.c) && W.C.get(x.c).lg === lgOf(s)) && nowR(s, p) < 78 && !(s.fav || []).includes(x.k)) return; const d = [x.k, x.c, x.b, x.$ || x.a]; if (s.d) note(s, s.d, 'market', t, 0, d); else say(s, 'market', t, 0, d); };
  function sgMove(s, p, from, to, $) { delete s.mv[p.k]; if (p.c !== to) s.mv[p.k] = to; s.mm = (typeof s.mm === 'string' ? s.mm : '') + m3(p.k); (s.tf = s.tf || []).unshift([p.k, from, to, $, s.season]); s.tf.length = Math.min(s.tf.length, 12); log9(s, p, from, to, $, 'b'); paid(s, to, $); if (s.sp[from]) s.sp[from] = Math.max(0, Math.round(s.sp[from] - $)); }
  function sagaRep(s, x, r) { // продали звезду — ищут нового, помоложе и подешевле
    delete x.rp; const o = W.P.get(x.k), S = nowR(s, o), S0 = W.C.get(x.c).s0, went = new Set(s.mm.match(/.{3}/g) || []); let best = null; W.P.forEach((p) => { if (p.p !== o.p || p.ln || p.k === x.k || ageOf(s, p) > 24) return; const v = nowR(s, p); if (v < S - 8 || v > S + 1) return; const c = clubOf(s, p.k); if (!c || noGo(s, p, c, x.c) || c === x.c || c === s.club || c === x.b || !W.C.has(c) || W.C.get(c).s0 > S0 + 1 || (W.C.get(c).lg === W.C.get(x.c).lg && W.C.get(c).s0 > S0 - 4) || held(s, p.k) || went.has(m3(p.k)) || rest9(s).some((q) => q.has(m3(p.k))) || sgOf(s, p.k)) return; const $ = nice(sgA(s, p.k)); if ($ > x.$ * 0.7) return; const z = potS(s, p) + v * 0.5 + r() * 7 + ((p.na || p.nt) === 'Бразилия' && x.c === 'Шахтёр' ? 8 : 0); if (!best || z > best[0]) best = [z, p, c, $]; });
    if (!best) return; const [, p, c, $] = best; sgMove(s, p, c, x.c, $); x.z = p.k; if (W.C.get(x.c).lg === lgOf(s)) say(s, 'market', `${x.c} нашёл замену. ${p.t} (${c}) приходит за ${mon($)}, раньше на этом месте играл ${sn(o.t)}.`, 0, [p.k, c, x.c, $]);
  }
  function saga(s, r) {
    if (s.nat) return 0; s.sg = (s.sg || []).filter((x) => x && W.P.has(x.k) && (x.e ? x.y === s.season : clubOf(s, x.k) === x.c && x.b !== s.club && x.c !== s.club)); const op = open(s); let ch = 0;
    s.sg.forEach((x) => {
      if (!op) { if (x.n && !x.e) x.o = 1; return; } if (x.rp) { if (r() < 0.6) { sagaRep(s, x, r); ch = 1; } return; } if (x.e || r() < 0.2) return; ch = 1; if (x.y !== s.season) { x.y = s.season; delete x.h; }
      const p = W.P.get(x.k), nm = sn(p.t), cap = Math.min(purse(s, x.b), nice(sgT(s, x.k, x.b))); x.a = Math.min(x.a, nice(sgT(s, x.k, x.b) * 1.05)); if (x.o) { delete x.o; x.a = nice(Math.min(x.a * 1.05, Math.max(sgA(s, x.k) * 1.1, sgX(s, x.k, x.b) > 1.5 ? sgT(s, x.k, x.b) : 0))); } x.n++;
      if (!x.$) { x.$ = nice(Math.min(cap, x.a * (0.55 + r() * 0.18))); return sgSay(s, x, `${x.b} предложил ${mon(x.$)}, ${x.c} отказал: ${nm} стоит ${mon(x.a)}.`); }
      if (!x.w && r() < 0.45 && W.C.get(x.b).s0 >= W.C.get(x.c).s0 + 5) { x.w = 1; x.a = nice(x.a * 0.92); return sgSay(s, x, `${nm} хочет в клуб ${x.b} и просит ${x.c} отпустить его.`); }
      if (x.w && !x.h) { // удержать можно только большой зарплатой и большим футболом, и то не всегда
        const lc = euOf(s, x.c) === 'lch', sk9 = statKeys(s, x.c)[0], st = sk9 && stat(s, sk9).find((q) => q.k === x.k), hot = st && st.gm > 4 && st.v >= 7.2, ok = r() < 0.17 + (lc ? 0.25 : 0) + (hot ? 0.08 : 0) - (W.C.get(x.b).s0 > 83 ? 0.08 : 0);
        if (ok) { x.e = 'h'; return sgSay(s, x, `${x.c} удержал: ${nm} остаётся. Зарплату подняли втрое${lc ? ', и он играет в Лиге чемпионов' : ''}.`); } x.h = 1; return sgSay(s, x, `${nm} отказался от зарплаты втрое больше. Ждёт, когда договорятся ${x.c} и ${x.b}.`);
      }
      if (r() < 0.14) { const B = W.A.filter((b) => b !== s.club && b !== x.c && b !== x.b && !noGo(s, W.P.get(x.k), x.c, b) && W.C.get(b).s0 >= W.C.get(x.b).s0 - 1 && purse(s, b) >= x.$ * 1.15); if (B.length) { const was = x.b; x.b = B[Math.floor(r() * B.length)]; x.$ = nice(x.$ * 1.12); return sgSay(s, x, `${x.b} перебил ${was}: ${mon(x.$)}. На кону ${nm}, ${x.c} ждёт ${mon(x.a)}.`); } }
      x.$ = nice(Math.min(cap, x.$ * (1.14 + r() * 0.2))); x.a = nice(x.a * (x.w ? 0.92 : 0.97));
      if (x.$ >= x.a * 0.96) { x.$ = Math.max(x.$, Math.min(cap, x.a)); const $ = x.$; sgMove(s, p, x.c, x.b, $); x.e = 's'; x.rp = 1; if (s.dl) delete s.dl[x.k]; return sgSay(s, x, `Сделка! ${p.t} переходит: ${x.c} → ${x.b}, ${mon($)}.`); }
      if (x.n > 7 || (x.$ >= cap * 0.99 && x.$ < x.a * 0.85)) { x.e = 'n'; return sgSay(s, x, `${x.b} отступил: ${x.c} просит за него ${mon(x.a)}. ${nm} остаётся.`); }
      return sgSay(s, x, `${x.b} поднял предложение до ${mon(x.$)}. ${x.c} ждёт ${mon(x.a)}, ${nm} ждёт решения.`);
    });
    if (r() < (op ? 0.3 : 0.12)) ch = sagaNew(s, r) || ch; if (s.sg.length > 7) { const i = s.sg.map((x) => !!x.e && !x.rp).lastIndexOf(true); if (i >= 0) s.sg.splice(i, 1); } return ch;
  }
  const minL = { GK: 1, DF: 5, MF: 5, FW: 3 };
  const leaving = (s, i) => (s.tg || []).some((x) => x.o && x.i === i), mayGo = (s, p) => !p.ln && !p.lo && p.nw !== wid(s) && !leaving(s, p.i) && s.sq.filter((q) => !leaving(s, q.i)).length > 17 && s.sq.filter((q) => q.p === p.p && !leaving(s, q.i)).length > minL[p.p], canSell = (s, p) => open(s) && mayGo(s, p), canDeal = (s, p) => !s.nat && mayGo(s, p);
  // кто готов купить прямо сейчас: три клуба с разной ценой
  // за сезон клуб тратит до 30% стоимости состава, на одного игрока — до 21%: у грандов это 200 млн и больше. s.sp помнит траты за сезон, продажи их возвращают
  // деньги под сделки, которые ждут своего дня в этом окне, клуб уже отложил: второй раз он их не потратит
  let qmL = '', qmC = {}; const saved9 = (s, c) => { const L = (s.qm && s.qm.n === s.season && s.qm.L) || ''; if (!L) return 0; if (L !== qmL) { qmL = L; qmC = {}; L.split(';').forEach((q) => { const z = q.slice(2).split(','), to = c3of(z[2]), $ = parseInt(z[3], 36) || 0; if (to && $ > W.C.get(to).w * 0.06) qmC[to] = (qmC[to] || 0) + $; }); } return qmC[c] || 0; };
  const purse = (s, c) => { const w = W.C.get(c).w; return Math.max(60, Math.min(w * 0.21, w * 0.3 - ((s.sp && s.sp[c]) || 0) - saved9(s, c))); }, starR = (p) => Math.min(p.r - 4, 81), /* сверхзвезду зовут все гранды, а не только клубы её уровня */
    payers = (s, p) => { const v = valM(s, p) * oldK(s, p) * endK(s, p) * 0.85; return W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c) && W.C.get(c).s0 >= starR(p) && W.C.get(c).s0 <= Math.max(p.r, p.pt - 4) + 7 && purse(s, c) >= v).sort((a, b) => Math.abs(W.C.get(a).s0 - p.r) - Math.abs(W.C.get(b).s0 - p.r)); }, paid = (s, c, $) => { s.sp = s.sp || {}; s.sp[c] = Math.round((s.sp[c] || 0) + $); };
  const oldK = (s, p) => { const a = ageOf(s, p) - (p.p === 'GK' ? 3 : 0); return a > 32 ? 0.75 : a > 30 ? 0.85 : a > 28 ? 0.95 : 1; }; // за тридцать платят осторожно: перепродать уже не выйдет
  const sellTo = (s, p) => { const v9 = valM(s, p) * oldK(s, p) * 0.62, L = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c)).map((c) => [c, Math.abs(W.C.get(c).s0 - p.r) + (purse(s, c) < v9 ? 30 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, 9).map((x) => x[0]), q = (x) => rnd(s.seed, s.season, s.step, p.i, x); return L.sort((a, b) => q(a) - q(b)).slice(0, 3).map((c) => [c, nice(Math.min(purse(s, c), valM(s, p) * oldK(s, p) * (0.62 + q(c + 1) * 0.14 + sk(s, 'ne') * 0.02)))]).sort((a, b) => b[1] - a[1]); }, sellPrice = (s, p) => sellTo(s, p)[0][1];
  function gone(s, p, to) { arch(s, p); keep9(s, p); if (p.k && !p.ln) { (s.kn = s.kn || {})[p.k] = s.season; (s.kl = s.kl || {})[p.k] = LOOK; } /* своего бывшего знаем и так */ s.sq = s.sq.filter((q) => q !== p); setBids(s, bids(s).filter((b) => b.i !== p.i)); if (p.k) s.mv[p.k] = to || ''; if (s.duo) s.duo = s.duo.filter((i) => i !== p.i); if (s.foc) s.foc = s.foc.filter((i) => i !== p.i); if (s.cap === p.i) s.cap = (s.sq.slice().sort((a, b) => b.r - a.r)[0] || {}).i || 0; if (s.au) auto(s); else heal(s); }
  function sell(s, id, n = 0) { const p = by(s, id); if (!p || !canSell(s, p)) return null; const [to, v] = sellTo(s, p)[n]; saleTo(s, v); cutSo(s, p, v); paid(s, to, v); hallAdd(s, 'hs', p, to, v); log9(s, p, s.club, to, v, 'b'); gone(s, p, to); earn(s, v); return { $: v, to }; }
  // заявки на наших игроков: s.bid — первая, s.bq — остальные (всего до четырёх); живут пять туров
  const bids = (s) => (s.bid ? [s.bid, ...(s.bq || [])] : []), setBids = (s, L) => { s.bid = L[0] || null; s.bq = L.slice(1); }, tidy = (s) => setBids(s, bids(s).filter((b) => by(s, b.i) && !(s.step - b.n >= (b.sp ? 2 : 5))));
  const front = (s, n) => { const L = bids(s); if (L[n]) setBids(s, [L[n], ...L.filter((_, i) => i !== n)]); };
  // Сначала ищем первого покупателя каждому выставленному игроку.
  // Учитываем ещё не доставленные письма и даём паузу после отказа.
  // аренда через предложения: выставили (p.ol), и клубы, которым он нужен, пишут сами. Чем он сильнее их состава, тем больше сыграет
  const lnChance = (s, p, c) => cl(0.6 + (p.r - strength(s, c)) * 0.08, 0.1, 0.94), lnRole = (s, p, c) => { const f = lnChance(s, p, c); return f > 0.7 ? 3 : f > 0.45 ? 2 : f > 0.25 ? 1 : 0; };
  function loanList(s, id, on) { const p = by(s, id); if (!p) return false; if (!on) { delete p.ol; setBids(s, bids(s).filter((b) => !(b.i === p.i && b.lnl))); return true; } if (!canLend(s, p)) return false; p.ol = 1; return true; }
  function loanBids(s, r) {
    if (!open(s) || s.nat) return false; let new9 = false; for (const p of s.sq) {
      if (!p.ol) continue; if (p.lo || !canLend(s, p)) { if (p.lo) delete p.ol; continue; } const all = bids(s), my = all.filter((b) => b.i === p.i && b.lnl); if (my.length >= 3 || all.length >= 6 || (my.length && r() < 0.45)) continue;
      const L = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c) && !my.some((b) => b.c === c) && Math.abs(W.C.get(c).s0 - p.r + 1) < 7 && W.C.get(c).s0 < Math.max(W.C.get(s.club).s0, p.r + 2)); if (!L.length) continue;
      const c = L[Math.floor(r() * L.length)]; setBids(s, [...all, { i: p.i, c, $: nice(Math.min(purse(s, c) * 0.5, valM(s, p) * (0.02 + r() * 0.06))), n: s.step, sp: 'rent', lnl: 1 }]); say(s, 'market', `${c} хочет взять в аренду: ${sn(p.t)}.`, p.i); new9 = true; } return new9;
  }
  function listedBids(s, r) { const a = loanBids(s, r), b = listed9(s, r); return a || b; }
  function listed9(s, r) {
    if (!s.sq.some(p => p.tl)) return false;
    const pending = (s.dq || []).filter(x => x.b).map(x => x.b);
    const active = bids(s), before = active.length, turn = s.season * 100 + s.step;
    const waiting = s.sq.filter(p => p.tl && p.listTurn !== turn && mayGo(s, p))
      .sort((a,b) => (a.listTurn || 0) - (b.listTurn || 0));
    for (const p of waiting) {
      if (active.length + pending.length >= 4) break;
      if (active.some(b => b.i === p.i) || pending.some(b => b.i === p.i)) continue;
      const price = valM(s, p) * oldK(s, p) * endK(s, p);
      const clubs = W.A.filter(c => c !== s.club && !noGo(s, p, s.club, c) && purse(s, c) >= price * 0.8);
      const near = clubs.filter(c => Math.abs(W.C.get(c).s0 - p.r) <= 6);
      const pool = near.length ? near : clubs.filter(c => Math.abs(W.C.get(c).s0 - p.r) <= 13);
      if (!pool.length) continue;
      const c = pool[Math.floor(r() * pool.length)];
      const fee = Math.min(Math.floor(purse(s, c)), nice(price * (0.85 + r() * 0.25)));
      if (fee <= 0) continue;
      active.push({ i:p.i, c, $:fee, n:s.step, listed:1, ...(endK(s, p) < 0.95 ? { y: 'c' } : {}) });
      p.listTurn = turn;
    }
    if (active.length === before) return false;
    setBids(s, active);
    return true;
  }
  // в цене игрока последний год контракта уже учтён (0,85), здесь только остаток скидки: 0,9 за год до конца и 0,7 за полгода
  const endK = (s, p) => (p.ln || !p.c || p.c > s.season ? 1 : s.step >= mid(s) ? 0.7 : 0.9);
  // насколько клубу нужен игрок: сравниваем со слабейшим из основы на его линии
  function needOf(s, c, p) { const n = { GK: 1, DF: 4, MF: 4, FW: 2 }[p.p] || 3, L = keysOf(s, c).map((k) => W.P.get(k)).filter((q) => q && q.p === p.p).map((q) => nowR(s, q)).sort((a, b) => b - a); return cl(0.5 + (p.r - (L[n - 1] || 50)) / 12, 0, 1); }
  // зачем он им: слабейший в их основе на этой линии. Число — рейтинг того, кого он заменит
  function whyBid(s, c, p) { const n = { GK: 1, DF: 4, MF: 4, FW: 2 }[p.p] || 3, L = keysOf(s, c).map((k) => W.P.get(k)).filter((q) => q && q.p === p.p).map((q) => nowR(s, q)).sort((a, b) => b - a); return { low: L[n - 1] || 0, top: L[0] || 0, first: p.r > (L[n - 1] || 0) }; }
  // s.iq — клубы, которые присматриваются: { i игрок, c клуб, n тур }. Обычно сначала смотрят, потом приходят с деньгами
  const eyesOn = (s) => (s.iq || []).filter((x) => { const p = by(s, x.i); return p && mayGo(s, p) && s.step >= x.n && s.step - x.n < 6; });
  // статус игрока: 0 обычный, 1 продаётся, 2 не продаётся. Неприкосновенного зовут редко и только за большие деньги
  const statT = (p) => (p.tl ? 1 : p.ns ? 2 : 0); function setT(s, i, v) { const p = by(s, i); if (!p || p.ln) return null; p.tl = v === 1 ? 1 : 0; if (v === 2) { p.ns = 1; s.iq = (s.iq || []).filter((x) => x.i !== i); } else delete p.ns; return statT(p); }
  function newBid(s, r) {
    const L0 = bids(s); if (L0.length >= 4) return; s.iq = eyesOn(s); const rip = s.iq.find((x) => x.n < s.step && !L0.some((b) => b.i === x.i && b.c === x.c)), I0 = rip && r() < 0.6 ? rip : null; const P = power(s).all, hot = r() < 0.08, ok = s.sq.filter((p) => mayGo(s, p) && (!p.ns || hot) && L0.filter((b) => b.i === p.i).length < 2), T = ok.filter((p) => p.tl), L = T.length && r() < 0.8 ? T : ok.filter((p) => p.r >= P - 4 || p.pt >= P + 5 || p.g > 5); if (!L.length && !I0) return; const p = I0 ? by(s, I0.i) : L[Math.floor(r() * L.length)]; if (!I0 && r() > oldK(s, p) * (oldK(s, p) < 0.9 ? 0.75 : 1)) return;
    // Модель ChatGPT (JacksonAnalytics/Pro, bid): клуб зовёт того, кто ему нужен на этой линии; контракт к концу — дешевле, есть соперник — дороже
    const K0 = endK(s, p), m = valM(s, p) * oldK(s, p) * K0, A = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c) && W.C.get(c).s0 >= starR(p) && W.C.get(c).s0 <= Math.max(p.r, p.pt - 4) + 7 && !L0.some((b) => b.i === p.i && b.c === c)), C = A.filter((c) => purse(s, c) > m * 0.85);
    if (!C.length) { const B = s.step >= mid(s) && canLend(s, p) ? A.filter((c) => purse(s, c) > m * 0.04) : []; if (B.length) { const c = B[Math.floor(r() * B.length)]; setBids(s, [...L0, { i: p.i, c, $: nice(m * 0.04), n: s.step, sp: 'rent' }]); } return; }
    let c = '', nd = -1; for (let q = 0; q < Math.min(6, C.length); q++) { const x = C[Math.floor(r() * C.length)], v = needOf(s, x, p); if (v > nd) { nd = v; c = x; } }
    if (I0) { s.iq = s.iq.filter((x) => x !== I0); if (C.includes(I0.c)) { c = I0.c; nd = needOf(s, c, p); } } else if (!p.tl && s.iq.length < 4 && !s.iq.some((x) => x.i === p.i && x.c === c) && r() < 0.6) { s.iq.push({ i: p.i, c, n: s.step }); return; }
    const riv = L0.filter((b) => b.i === p.i && !b.sp).length; setBids(s, [...L0, { i: p.i, c, $: nice(Math.min(purse(s, c), m * (0.78 + 0.2 * nd) * (1 + Math.min(2, riv) * 0.07) * (p.tl ? 0.92 : p.ns ? 1.3 : 1) * (0.78 + r() * 0.36))), n: s.step, ...(K0 < 0.95 ? { y: 'c' } : riv ? { y: 'r' } : nd > 0.85 ? { y: 'n' } : {}) }]);
  }
  // необычные предложения: now — срочно и без торга, swap — свой игрок и доплата, rent — наш молодой в аренду за деньги. Живут два тура
  function spec(s, r) {
    const L0 = bids(s); if (L0.length >= 4) return; const P = power(s).all, k = r(), free9 = (p) => !p.ns && !L0.some((b) => b.i === p.i), pick = (L) => L[Math.floor(r() * L.length)];
    if (k < 0.3 && open(s)) { const p = pick(s.sq.filter((q) => free9(q) && !s.xi.includes(q.i) && canLend(s, q))); if (!p) return; const c = pick(W.A.filter((x) => x !== s.club && !noGo(s, p, s.club, x) && Math.abs(W.C.get(x).s0 - p.r) < 5)); if (c) add9({ i: p.i, c, $: nice(valM(s, p) * (0.06 + r() * 0.06)), sp: 'rent' }); return; }
    const p = pick(s.sq.filter((q) => free9(q) && mayGo(s, q) && q.r >= P - 3)); if (!p) return; const m = valM(s, p) * oldK(s, p), C = W.A.filter((c) => c !== s.club && !noGo(s, p, s.club, c) && W.C.get(c).s0 >= starR(p) && W.C.get(c).s0 <= p.r + 7);
    if (k < 0.62) { const c = pick(C.filter((x) => purse(s, x) > m)); if (c) add9({ i: p.i, c, $: nice(Math.min(purse(s, c), m * (0.95 + r() * 0.25))), sp: 'now' }); return; }
    for (let n = 0; n < 8 && C.length; n++) { const c = pick(C), X = keysOf(s, c).map((q) => W.P.get(q)).filter((q) => q && !q.ln && free(s, q) && wants(s, q) && nowR(s, q) >= P - 4 && nowR(s, q) <= p.r + 2 && ageOf(s, q) < 32 && valW(s, q) * 1.12 < m && valW(s, q) > m * 0.25), x = X.length && pick(X); if (x && purse(s, c) > m - valW(s, x)) { add9({ i: p.i, c, $: nice(Math.max(20, (m - valW(s, x) * 1.12) * (0.85 + r() * 0.2))), x: x.k, sp: 'swap' }); return; } }
    function add9(b) { b.n = s.step; setBids(s, [...L0, b]); const q = sn(by(s, b.i).t); say(s, 'market', b.sp === 'now' ? `${b.c} спешит: ${mon(b.$)} за игрока ${q}, ответ нужен сейчас.` : b.sp === 'rent' ? `${b.c} просит ${q} в аренду до лета и платит ${mon(b.$)}.` : `${b.c} предлагает обмен: ${sn(W.P.get(b.x).t)} и ${mon(b.$)} за игрока ${q}.`, b.i); }
  }
  // согласились на необычное предложение: 'rent', сделка о продаже или null
  function take(s, b) {
    const p = by(s, b.i); if (!p) return null; if (b.sp === 'rent') { if (!canLend(s, p) || !lend(s, p.i, b.c)) return null; s.bud += b.$; setBids(s, bids(s).filter((x) => x.i !== b.i)); return 'rent'; } if (b.sp === 'rc') return rcGo(s, b);
    if (b.sp === 'swap') { const x = W.P.get(b.x); if (!x || !mayGo(s, p) || clubOf(s, b.x) !== b.c || spots(s) < 1 || !free(s, x)) return null; const y = sign9(s, b.x, () => buy(s, b.x, 1)); if (!y || !y.way) return null; }
    return sold9(s, p.i, b.c, b.$);
  }
  // торг за своего: у покупателя скрытый потолок и терпение на три просьбы; понемногу прибавляет сам
  function haggle(s, $) { const b = s.bid, p = b && by(s, b.i); if (!p || b.ok || b.sp || $ <= b.$) return null; const top = b.top || haggleTop(s, b, p); if (b.h === undefined) b.h = 3; if ($ <= top) { /* просьба у самого потолка: сначала торгуются, потом соглашаются */ if ($ > top * 0.93 && $ > b.$ * 1.12 && b.h > 1 && !b.nr) { b.nr = 1; b.h--; b.$ = nice(b.$ + ($ - b.$) * 0.65); return 'more'; } b.$ = $; b.ok = 1; return 'ok'; } const rude = $ > top * 1.6; b.h -= rude ? 2 : 1; if (b.h < 1) { if (b.fin || rude) { setBids(s, bids(s).slice(1)); return 'gone'; } lastB(b); return 'last'; } if (!rude) b.$ = Math.max(b.$, nice(b.$ + (top - b.$) * cl(0.62 - ($ / top - 1) * 0.7, 0.2, 0.6))); return rude ? 'rude' : 'more'; }
  function reply(s, yes) { const b = s.bid, p = b && by(s, b.i); if (b && b.sp === 'rc') return yes ? rcGo(s, b) : rcKeep(s, b); if (yes && p && !mayGo(s, p)) return 'few'; setBids(s, bids(s).slice(1)); if (!p) return null; if (!yes) { s.mor = cl(s.mor + 2, 10, 100); if (p.r >= power(s).all && R() < 0.3) { p.h = cl(p.h - 10, 0, 100); say(s, 'mood', `${sn(p.t)} хотел перейти в ${b.c} и расстроен отказом.`, p.i); } return null; } saleTo(s, b.$); cutSo(s, p, b.$); paid(s, b.c, b.$); s.cnt.sold = Math.max(s.cnt.sold || 0, b.$); gone(s, p, b.c); earn(s, b.$); return b; }

  // ---------- клуб ----------
  const UP = { st: ['Стадион', 'Доход клуба +15%'], ba: ['База', 'Быстрее отдыхают и растут'], me: ['Медцентр', 'Меньше травм, короче лечение'], ac: ['Академия', 'Сильнее воспитанники'], sc: ['Скауты', 'Больше ребят на просмотре, цены ниже'], fa: ['Болельщики', 'Дома играем сильнее, больше с билетов'] }, UPK = [0.08, 0.14, 0.23, 0.36, 0.52, 0.7, 0.9, 1.15, 1.45, 1.8], UPM = 10;
  // что даёт уровень, обычными словами: [подпись, сейчас, потом, 'm' деньги | 'n' число]
  function upTell(s, k) {
    const n = s.up[k], tr = (n2) => { const o = s.up[k]; s.up[k] = n2; try { return f(); } finally { s.up[k] = o; } }, T = tours(s), per = () => rev(s) / T, f = {
      st: () => rev(s), fa: () => nice(per() * 0.4 * (1 + bLv(s, 'fa') * 0.1)), ba: () => Math.ceil(UPX / (3.1 * 1.2 * (1 + bLv(s, 'ba') * 0.0375) * Math.min(1, 14 / T))), me: () => Math.round(T * 11 * 0.0085 * (1 - bLv(s, 'me') * 0.11) * 10) / 10, ac: () => kidsAt(s, s.up.ac)[1], sc: () => eyes(s) * 10 + (6 - Math.floor(s.up.sc / 4)) }[k];
    const a = tr(n), b = n < UPM ? tr(n + 1) : null, c = upCost(s, k), gain = b === null ? 0 : k === 'st' ? b - a : k === 'fa' ? (b - a) * T / 2 : 0; return { a, b, c, back: gain > 0 ? Math.max(0.1, c / gain) : 0 };
  }
  const upCost = (s, k) => (s.up[k] < UPM ? nice(baseRev(s) * clubX(s) * 1.15 * UPK[s.up[k]] * (k === 'st' ? 1.2 : 0.8)) : 0);
  function upgrade(s, k) { const c = upCost(s, k); if (!c || kassa(s) < c) return false; fin(s, 'bl', -c); s.up[k]++; return true; }

  // набор в академию за деньги: раз за окно, чем дальше ищем, тем талантливее ребята
  const TRY = [['По городу', 0.03, 0, 0], ['По стране', 0.1, 1, 2], ['По всему миру', 0.25, 2, 4]], tryCost = (s, n) => nice(income(s.club, 0, s) * TRY[n][1]), canTry = (s) => s.tn !== wid(s);
  function tryout(s, n) { const T = TRY[n], $ = T && tryCost(s, n); if (!T || !canTry(s) || s.bud < $) return null; s.bud -= $; s.tn = wid(s); const L = [], y0 = s.yt || []; for (let k = 0; k < 3; k++) { const p = youth(s, ORDER[1 + Math.floor(R() * 3)]); s.sq.pop(); s.nid--; const r = Math.max(45, p.r + T[2] + Math.floor(R() * 3)); L.push({ t: p.t, p: p.p, r, pt: Math.min(94, Math.max(r + 3, p.pt + Math.round(T[3] * (p.pt > 76 ? 0.5 : 1)) + Math.floor(R() * 2))), y: p.y, w: n + 1 }); s.yt = L.concat(y0); } s.yt = s.yt.slice(0, 12); return L; }
  // ребята на выпуске: каких ждать при таком уровне академии
  const kidsAt = (s, n) => { const S0 = kid0(s); return [Math.max(48, softR(S0 - 9 + pw(n) * 1.2)), Math.min(93, softP(S0 + 6 + pw(n) * 1.2, 1))]; };
  // личный курс: тренер занимается с молодым один на один. Три курса за сезон, с хорошей академией четыре и пять
  const CRS = (s) => 3 + (s.up.ac > 3 ? 1 : 0) + (s.up.ac > 7 ? 1 : 0), crsLeft = (s) => CRS(s) - (s.cs || 0), crsNo = (s, p) => (p.ln ? 'арендован' : p.lo ? 'в аренде' : p.cr === s.season ? 'уже был в этом сезоне' : p.pt >= 95 ? 'расти некуда' : crsLeft(s) < 1 ? 'курсы кончились до лета' : ''), canCrs = (s, p) => !p.ln && !p.lo && p.cr !== s.season && p.pt < 95, crsUp = (s, p) => { const a = ageOf(s, p); return (a <= 22 ? 0.35 : a <= 26 ? 0.28 : a <= 30 ? 0.2 : 0.12) + pw(s.up.ac) * 0.05; }, crsCost = (s, p) => nice(Math.max(inc(s) * 0.012, valM(s, p) * 0.09));
  function course(s, id, r = R) { const p = by(s, id); if (!p || !canCrs(s, p) || crsLeft(s) < 1) return null; const $ = crsCost(s, p); if (s.bud < $) return false; s.bud -= $; s.cs = (s.cs || 0) + 1; p.cr = s.season; const r0 = p.r, t0 = p.pt; if (r() < crsUp(s, p)) p.pt = Math.min(95, p.pt + 1 + (r() < 0.3 ? 1 : 0)); p.x += 14; grow(p); /* раньше тут стоял цикл, который зависал, если опыта почти хватало */ p.h = cl(p.h + 5, 0, 100); return { r: p.r - r0, pt: p.pt - t0 }; }

  // ---------- достижения: премия — доля дохода клуба за сезон, плюс репутация ----------
  const ACH = [
    ['w1', 'Первая победа', 'Выиграй матч', 0.02, (s) => s.cnt.w > 0], ['run', 'Не остановить', '5 побед подряд', 0.05, (s) => s.cnt.run >= 5], ['up', 'Гроза фаворитов', 'Обыграй соперника сильнее на 5', 0.05, (s, c) => c.res === 'w' && c.o && c.o.r - c.my >= 5],
    ['big', 'Разгром', 'Выиграй с разницей в 4 гола', 0.03, (s, c) => c.sc && c.sc[0] - c.sc[1] >= 4], ['kid', 'Свой парень', 'Воспитанник академии забил', 0.04, (s, c) => (c.goals || []).some((i) => (by(s, i) || { k: 1 }).k === undefined)], ['w50', 'Полсотни', '50 побед', 0.1, (s) => s.cnt.w >= 50],
    ['buy', 'Рекорд клуба', 'Купи игрока за десятую часть состава', 0.03, (s) => (s.cnt.max || 0) >= W.C.get(s.club).w * 0.1], ['sold', 'Выгодная сделка', 'Продай игрока по заявке другого клуба', 0.03, (s) => s.cnt.sold > 0], ['eu', 'Привет, Европа', 'Выиграй матч еврокубка', 0.05, (s, c) => c.eu && c.res === 'w'],
    ['base', 'Большая стройка', 'Прокачай любое здание до 5 уровня', 0.08, (s) => Object.values(s.up).some((x) => x > 4)], ['ch', 'Чемпион', 'Выиграй чемпионат', 0.15, (s) => s.cups.some((c) => c[0] === 'ch')], ['ec', 'Еврокубок', 'Выиграй любой еврокубок', 0.15, (s) => s.cups.some((c) => EURO[c[0]])],
    ['cu', 'Кубок страны', 'Выиграй кубок страны', 0.08, (s) => s.cups.some((c) => c[0] === 'cu')], ['tre', 'Требл', 'Чемпионат, кубок и еврокубок за один сезон', 0.3, (s) => s.cups.some((c) => c[0] === 'ch' && s.cups.some((x) => x[0] === 'cu' && x[1] === c[1]) && s.cups.some((x) => EURO[x[0]] && x[1] === c[1]))],
    ['lc', 'Кубок лиги', 'Выиграй Кубок лиги', 0.05, (s) => s.cups.some((c) => c[0] === 'lc')], ['grp', 'Из группы', 'Выйди из группы любого кубка', 0.03, (s) => !!s.cnt.grp], ['br', 'Выше потолка', 'Игрок преодолел свой потенциал', 0.05, (s) => s.cnt.br > 0], ['co', 'Мастер', 'Стань тренером 10 уровня', 0.1, (s) => s.co && s.co.l >= 10],
    ['pr', 'Повышение', 'Выведи клуб в высшую лигу', 0.15, (s) => s.cnt.pr > 0], ['max', 'Клуб мечты', 'Прокачай любое здание до 10 уровня', 0.2, (s) => Object.values(s.up).some((x) => x > 9)],
    ['db', 'Хозяин города', 'Выиграй пять дерби', 0.06, (s) => s.cnt.db >= 5], ['bet', 'Хозяин слова', 'Выиграй пять пари', 0.05, (s) => s.cnt.bet >= 5], ['unb', 'Без поражений', '12 матчей подряд без поражений', 0.08, (s) => s.cnt.unb >= 12], ['mp', 'Звезда месяца', 'Твой игрок — лучший в месяце', 0.04, (s) => (s.aw || []).some((a) => a[0] === 'mp')],
    ['lch', 'Король Европы', 'Выиграй Лигу чемпионов', 0.25, (s) => s.cups.some((c) => c[0] === 'lch')], ['two', 'Две страны', 'Стань чемпионом в двух лигах', 0.2, (s) => new Set(s.cups.filter((c) => c[0] === 'ch').map((c) => (W.C.get(c[2]) || {}).lg)).size > 1], ['ten', 'Старожил', 'Проведи 10 сезонов', 0.1, (s) => s.season > 10],
  ];
  function check(s, c = {}) { const out = []; ACH.forEach(([id, , , k, f]) => { if (!s.ach[id] && f(s, c)) { const $ = nice(inc(s) * k); s.ach[id] = s.season; s.bud += $; s.rep += 0.5; out.push([id, $]); } }); return out; }

  // ---------- конец сезона ----------
  const done = (s) => !next(s);
  function summary(s) {
    const n = clubs(s).length, p = place(s), g = s.goal, d1 = dv(s) === 1, M = league(s).mv, down = d1 && p > n - M, up = !d1 && p <= M, first = !d1 && p === 1, champ = d1 && p === 1, d = champ || up ? 30 : p <= g ? 20 : -8 * (p - g), tru = cl(s.tru + Math.max(-45, d) + (down ? -30 : 0), 0, 100), I = rev(s) * 0.22, raise = seasonRaise(s, { p, champ, up, down, ok: p <= g, fired: tru <= 0 && !s.nf });
    return { p, g, raise, ok: p <= g, eu: euroFor(lgOf(s), p, dv(s)), down, up, first, champ, tru, fired: tru <= 0 && !s.nf, prize: nice((I * 0.16 * (n + 1 - p) / n + (p <= g ? I * 0.07 : 0) + (up ? league(s).tv * 0.2 : 0)) * (1 + (backing(s) + raise) / 100)), top: s.sq.slice().sort((a, b) => b.g - a.g)[0], loans: s.sq.filter((q) => q.ln), exp: s.sq.filter((q) => !q.ln && q.c <= s.season && !retire(s, q)), old: s.sq.filter((q) => retire(s, q)), rep: s.rep + cl((rank(s.club, s) - p) * 0.35, -3, 3) + (champ || up ? 2 : 0) };
  }
  const retire = (s, q) => year(s) + 1 - q.y > (q.p === 'GK' ? 40 : 37);
  // предложения работы: клубы под репутацию тренера; уволенному — послабее
  function offers(s) { const m = summary(s), rep = m.rep - (m.fired ? 5 : 0), cur = W.C.get(s.club).s0, L = W.A.filter((c) => c !== s.club && W.C.get(c).s0 <= rep + 2 && (m.fired || W.C.get(c).s0 >= cur - 1)), F = m.fired && L.length < 3 ? W.A.filter((c) => c !== s.club).sort((a, b) => W.C.get(a).s0 - W.C.get(b).s0).slice(0, 8) : L; if (chOn(s) || (!m.fired && !m.ok && (m.down || m.p > m.g + 1))) return []; return F.map((c) => [Math.abs(W.C.get(c).s0 - rep) + rnd(s.seed, s.season, 'job', c) * 5, c]).sort((a, b) => a[0] - b[0]).slice(0, m.champ || m.up ? 5 : m.ok || m.fired ? 3 : 1).map((x) => x[1]); }
  // лиги меняются клубами по своим таблицам
  function shuffle(s) {
    const mineD = dv(s), my = lgOf(s), T = table(s).map((x) => x[0]), ch = []; s.sh = null;
    Object.keys(D.LEAGUES).forEach((l) => { const k = D.LEAGUES[l].mv, ord = (d) => (l === my && d === mineD ? T : wtable(s, l, d).map((x) => x[0])), down = k ? ord(1).slice(-k) : [], up = ord(2).slice(0, k); if (up.length < k) return; if (l === my) s.sh = { up, down }; ch.push(...down, ...up); });
    s.sw = { ...(s.sw || {}) }; ch.forEach((c) => { if (s.sw[c]) delete s.sw[c]; else s.sw[c] = 1; });
  }
  function nextSeason(s, job) {
    arrive(s, R, 1); delete s.d0;
    const m = summary(s); if (m.champ) s.cups.push(['ch', s.season, s.club]); if (m.first) s.cups.push(['c2', s.season, s.club]); if (m.up) s.cnt.pr = (s.cnt.pr || 0) + 1; s.rep = Math.round(m.rep * 10) / 10; s.tru = Math.max(m.tru, m.fired ? 60 : 1); const G = gala(s), BD = HX ? HX(s) : [], ar9 = AR9 && !s.nat ? AR9.year(s) : 0, ach = check(s), born = []; if (BD[0] && BD[0][7]) award(s, 'bd', 0, BD[0][1]); if (G.top[0] && G.top[0][5]) award(s, 'ps', 0, G.top[0][3]); if (G.sc && G.sc.me) { award(s, 'gb', G.sc.g, G.sc.t); } G.xi.flat().forEach((x) => { if (x[5]) { award(s, 'ts', 0, x[3]); const p = by(s, x[5]); if (p) p.h = cl(p.h + 8, 0, 100); } }); s.rec = s.rec || {}; if (m.top && m.top.g > ((s.rec.top || [0, 0])[1])) s.rec.top = [m.top.t, m.top.g, s.season];
    s.hist.push([s.season, m.p, s.club, s.euro ? s.euro.cup : 0, s.euro ? (s.euro.won ? 5 : (s.euro.v === 2 ? !s.euro.ko : s.euro.g && !s.euro.stage) ? 8 : s.euro.stage) : 0, dv(s), m.up ? 1 : m.down ? -1 : 0]); if (s.hist.length > 15) s.hist.shift();
    if (m.raise) s.clubBacking = { ...s.clubBacking, [s.club]: backing(s) + m.raise };
    const gw = s.nat || m.fired ? 0 : growYear(s, m);
    bloom(s, 1); psPut(s); Object.keys(s.bo || {}).forEach((k) => { const x = s.bo[k]; s.bo[k] = [x[0] + x[1], 0]; }); s.p9 = job ? 0 : m.p; if (!job) seasonDo(s); fin(s, 'pz', m.prize); const left = [], ren = [];
    // контракты: помощник сам продлевает нужных, если хватает денег и игрок не против; остальные уходят бесплатно
    if (!job) m.exp.sort((a, b) => b.r - a.r).forEach((p) => { if (s.ac !== 0 && renew(s, p.i) > 0) ren.push(p.t); else { left.push(p.t); log9(s, p, s.club, '', 0, 'f'); arch(s, p); keep9(s, p); if (p.k) s.mv[p.k] = ''; s.sq = s.sq.filter((q) => q !== p); } });
    if (HT) { if (job) delete s.oh; else HT.year(s, m); } if (LH && !job) LH.year(s, 'before'); const SU = suPair(s), TB = yearEnd(s); shuffle(s); if (job) delete s.tw; else twDn(s, 6); s.season++; if (job) { delete s.gx; delete s.s1; s.tz = []; } const byeS = job ? [] : spYear(s, m, m.champ || m.first ? 1 : 0); s.eq = euBuild(s, TB); s.sack = {}; s.wp = null; s.nt = null; s.sp = {}; if (job) s.foc = []; kids(s);
    if (job) s.tg = []; (s.tg || []).forEach((x) => { x.hold = 1; x.md = 0; });
    if (job) { s.sq.forEach((p) => arch(s, p)); hire(s, s.club, 0); if (s.coN) delete s.coN[job]; enter(s, job); draw(s); check(s); aims(s); if (LH) LH.year(s, 'job'); delete s.pch; delete s.fs; s.msg = []; suSet(s, SU && lgOf(s) === (W.C.get(SU[0]) || {}).lg ? SU : null); say(s, 'board', `Добро пожаловать в ${job}! Цель на сезон: ${s.goal}-е место или выше.`); return { born, ach, prize: 0, left: [], ren: [] }; }
    s.sq.filter((p) => p.ln).forEach((p) => { if (p.k) { if (p.from && (W.P.get(p.k) || {}).c === p.from) delete s.mv[p.k]; else s.mv[p.k] = p.from || ''; } }); s.sq.filter((p) => p.lo).forEach((p) => { s.season--; lendEnd(s, p); s.season++; /* сезон уже новый, а играл он в прошлом */ p.lo = 0; say(s, 'kid', `${sn(p.t)} вернулся из аренды${p.r > p.lf ? ` и вырос с ${p.lf} до ${p.r}` : ''}.`, p.i); }); s.sq = s.sq.filter((p) => { const off = p.ln || year(s) - p.y > (p.p === 'GK' ? 40 : 37); if (off) arch(s, p); return !off; });
    s.sq.forEach((p) => { const a = year(s) - p.y - (p.p === 'GK' ? 3 : 0), top9 = p.gm > 11 && p.rs / p.gm >= 7.45, av9 = p.gm > 5 ? p.rs / p.gm : 0; delete p.l5; delete p.pq; p.vf = Math.round((1 + (shine(p) - 1) * 0.6) * 100) / 100; if (p.gm) p.sh = (p.sh || []).concat([[s.season - 1, s.club, p.gm, p.g, p.a, Math.round(p.rs / p.gm * 100) / 100, 0, p.r, p.r - (p.r0 || p.r)]]).slice(-25); delete p.st; p.f = 100; p.g = 0; p.a = 0; p.gm = 0; p.rs = 0; p.lr = 0; p.h = cl(Math.round((p.h + 70) / 2), 0, 100); const lg9 = LH && LH.old(s, p, a) && rnd(s.seed, s.season, p.i, 'old') < 0.6; const pa9 = year(s) - p.y - ({ GK: 4, DF: 1, MF: 0, FW: -1 }[p.p] || 0), fm9 = av9 ? cl((av9 - 6) / 1.5, 0, 1) : 0.35; if (pa9 > 29 && !lg9) { p.od = (p.od || 0) + cl((pa9 - 29) / 6, 0, 1) * (0.9 + 1.15 * (1 - fm9)) * 1.25 * (top9 ? 0.5 : 1); const n9 = Math.floor(p.od); p.od = Math.round((p.od - n9) * 100) / 100; p.r -= n9; } if (a > 24 && !top9) p.pt = Math.min(p.pt, Math.max(p.r, p.pt - 1)); p.p0 = p.pt; /* кто провёл сильный сезон, тот не стареет так быстро */ });
    trimPt(s); born.push(...akYear(s)); ORDER.forEach((l) => { while (s.sq.filter((q) => q.p === l).length < need[l]) youth(s, l); });
    const goal = m.up || m.down ? goalOf(s.club, s) : cl(Math.min(goalOf(s.club, s), m.p + 1), 1, 99); fresh(s); if (m.down) s.sq.forEach((p) => { if (p.r > power(s).all + 1) p.h = cl(p.h - 18, 0, 100); }); /* звёзды не хотят играть в низшей лиге */ s.mor = 62; s.goal = chGoal(s) || goal; s.fP = s.fL; s.fL = {}; draw(s); if (!s.euro && !s.nat) fin(s, 'tv', nice(rev(s) * 0.1)); /* кто не в еврокубках, получает солидарные выплаты лиги */ board(s, 1); suSet(s, SU); if (byeS.length) say(s, 'board', `Кончились договоры со спонсорами: ${byeS.join(', ')}. Есть новые предложения.`); auto(s); aims(s); s.sq.some((p) => p.i === s.cap) || (s.cap = s.xi[1]); say(s, 'board', `Сезон ${s.season}. Правление ждёт ${s.goal}-е место или выше.${m.raise ? " За результаты клуба надбавка к фонду зарплат и сезонным призовым выросла до " + backing(s) + "%." : ""}`); if (s.sh) say(s, 'news', `В высшую лигу поднялись: ${s.sh.up.join(', ')}. Вылетели: ${s.sh.down.join(', ')}.`); if (Math.abs(gw) >= 0.03) say(s, 'board', gw > 0 ? `Клуб растёт: доходы и лимит зарплат выше на ${Math.round(gw * 100)}%${clubX(s) >= 1.5 ? `, с твоего прихода клуб стал больше в ${String(Math.round(clubX(s) * 10) / 10).replace('.', ',')} раза` : ''}.` : `Сезон вышел слабым, доходы клуба просели на ${Math.round(-gw * 100)}%.`); if (m.up) say(s, 'cup', `Мы в высшей лиге! Денег и внимания теперь больше.`); if (m.down) say(s, 'board', `Мы во второй лиге. Доходы меньше, задача одна: вернуться.`); if (left.length) say(s, 'contract', `Ушли по окончании контракта: ${left.map(sn).join(', ')}.`); if (ren.length) say(s, 'contract', `Помощник продлил контракты: ${ren.map(sn).join(', ')}.`); if (born.length) say(s, 'kid', `В молодёжку пришли: ${born.map(sn).join(', ')}.`); if (LH) LH.year(s, 'after'); return { born, ach, prize: m.prize, left, ren };
  }

  // ---------- испытания: готовый клуб, условия и цель ----------
  // s.ch: { id, st 0 идёт, 1 пройдено, -1 провалено, m продано игроков на сумму, s сезон, когда решилось }
  const chOf = (s) => (s.ch && D.CHAL.find((c) => c.id === s.ch.id)) || null, chOn = (s) => (s.ch && !s.ch.st ? chOf(s) : null), earn = (s, $) => { aimSell(s, $); if (chOn(s)) { s.ch.m = (s.ch.m || 0) + $; chCheck(s); } };
  // почему этого игрока нельзя взять по условиям испытания
  function barred(s, p) { const c = chOn(s), g = s.nat ? '' : noGo(s, p, clubOf(s, p.k), s.club); const rn = rentOf(s, p.k); return rn ? `В аренде до лета. Принадлежит клубу ${rn}` : g === 'a' ? 'В «Атлетике» играют только свои: воспитанники клуба и соседи из Страны Басков' : g ? `${clubOf(s, p.k)}: заклятый соперник. К врагам не переходят` : !c ? '' : c.nobuy ? 'Условие испытания: без покупок и аренды' : c.young && ageOf(s, p) > c.young ? `Условие испытания: только игроки до ${c.young} лет` : ''; }
  // цели испытания: [что сделать, как сейчас, доля 0–100, 1 уже есть / -1 сорвано / 0 ещё решается]
  function chGoals(s) {
    const c = chOf(s); if (!c) return []; const end = !next(s), last = s.season >= c.n, pl = place(s), n = clubs(s).length, pc = s.step ? `${pl}-е` : '–', T = s.tbl[s.club], ko = (x, F) => (!x || x.out ? ['вылет', 0, last ? -1 : 0] : x.won ? ['наш', 100, 1] : [F, 50, end && last ? -1 : 0]);
    return c.g.map(([k, v]) => {
      if (k === 'pl') { const ok = dv(s) === 1 && pl <= v; return [v === 1 ? 'Стать чемпионом' : `Место не ниже ${v}-го`, pc, !s.step ? 0 : ok ? 100 : (n - pl) / (n - v) * 100, end ? (ok ? 1 : last ? -1 : 0) : 0]; }
      if (k === 'up') { const ok = dv(s) === 2 && pl <= league(s).mv; return ['Выйти в высшую лигу', pc, !s.step ? 0 : ok ? 100 : (n - pl) / (n - league(s).mv) * 100, end ? (ok ? 1 : last ? -1 : 0) : 0]; }
      if (k === 'nl') return [v ? `Не больше ${v} поражений в лиге` : 'Ни одного поражения в лиге', `${T[3]}`, T[3] > v ? 0 : 100, T[3] > v ? (last ? -1 : 0) : end ? 1 : 0];
      if (k === 'cu') return ['Взять кубок страны', ...ko(s.cup, 'в игре')];
      if (k === 'eu') return [`Выиграть турнир: ${EURO[v].t}`, ...ko(s.euro && s.euro.cup === v ? s.euro : null, 'в игре')];
      return [`Продать игроков на ${mon(v).replace(/ /g, '\u00a0')}`, s.ch.m ? mon(s.ch.m) : '0 €', (s.ch.m || 0) / v * 100, (s.ch.m || 0) >= v ? 1 : end && last ? -1 : 0];
    });
  }
  function chCheck(s) { const c = chOn(s); if (!c) return 0; const G = chGoals(s), st = G.some((g) => g[3] < 0) ? -1 : !next(s) && G.every((g) => g[3] > 0) ? 1 : 0; if (st) { s.ch.st = st; s.ch.s = s.season; say(s, 'board', st > 0 ? `Испытание пройдено: ${c.t}.` : `Испытание не удалось: ${c.t}. Карьера продолжается без условий.`); } return st; }
  const chGoal = (s) => { const c = chOn(s), g = c && c.g.find((x) => x[0] === 'pl'); return g ? g[1] : 0; };
  function challenge(id) {
    const c = D.CHAL.find((x) => x.id === id), s = create(c.club); s.nf = 1; s.ch = { id, st: 0, m: 0 }; s.goal = chGoal(s) || s.goal; if (c.minus) s.tbl[s.club][6] = c.minus;
    // клуб в беде: первый круг команда проваливает по-настоящему, результаты остаются в календаре
    if (c.late) { s.ch.st = 9; s.hx = 9; const to = mid(s); while (next(s) && s.step < to) { fast(s); s.ev = null; s.pv = null; } delete s.hx; s.ch.st = 0; s.ch.m = 0; setBids(s, []); s.last.seen = 1; s.mor = 45; s.cer0 = s.cups.length; s.sq.forEach((p) => { p.f = 100; p.h = Math.max(p.h, 45); }); s.msg = []; auto(s); }
    say(s, 'board', `Испытание «${c.t}». ${c.x}`); return s;
  }

  // ---------- сборные: летом между сезонами ----------
  // s.nt — маленькая отдельная карьера (nat: 1) на один турнир: свой состав, те же правила матча. Клуб в это время не трогаем
  const NK = { wc: { t: 'Чемпионат мира', s: 'ЧМ', w: 'Чемпионы мира!', n: 32 }, eu: { t: 'Чемпионат Европы', s: 'Евро', w: 'Чемпионы Европы!', n: 24 }, nl: { t: 'Лига наций', s: 'Лига наций', w: 'Лига наций наша!', n: 8 } };
  const natKind = (s) => (s.season % 4 === 0 ? 'wc' : s.season % 4 === 2 ? 'eu' : 'nl'), RND = { 16: '1/8 финала', 8: 'Четвертьфинал', 4: 'Полуфинал', 2: 'Финал' };
  // кто может играть за страну: настоящие игроки по гражданству и выросшие в её лиге молодые
  function natKeys(s, id) { kids(s); const n = W.N.get(id); if (!n) return []; const l = Object.keys(D.LEAGUES).find((x) => D.LEAGUES[x].t === id); if (!l) return n.ks; return n.ks.concat(W.A.filter((c) => W.C.get(c).lg === l).flatMap((c) => W.C.get(c).ks.filter((k) => k.startsWith('Y:') && !k.startsWith('Y:0:')))); }
  // заявка: 23 человека; свои клубные игроки приезжают с тем рейтингом, до которого ты их вырастил
  function natPick(s, id) {
    const my = new Map(s.sq.filter((p) => p.k).map((p) => [p.k, p])), L = natKeys(s, id).map((k) => W.P.get(k)).filter((p) => ageOf(s, p) < 39).map((p) => { const q = my.get(p.k); return { k: p.k, t: p.t, p: p.p, r: q ? q.r : nowR(s, p), pt: q ? q.pt : potW(p), sk: q && q.sk, y: p.y || 2001, w: p.w }; }).sort((a, b) => b.r - a.r);
    let fw = L.filter((p) => p.p === 'FW').length; L.forEach((p) => { if (fw < 5 && p.p === 'MF' && p.w) { p.p = 'FW'; fw++; } });
    const out_ = [['GK', 3, 1], ['DF', 8, 5], ['MF', 7, 4], ['FW', 5, 3]].map(([l, n, min]) => { const A = L.filter((p) => p.p === l).slice(0, n); return A.length < min ? null : A; }); return out_.includes(null) ? null : out_.flat();
  }
  const natPow = (L) => avg(natXI(L.map((p) => [p.r, p])).map((x) => x[0]));
  // кто зовёт: прежняя сборная, если ей понравилось; страна клуба, если правление довольно; и две по репутации тренера
  let noK = '', noL = [];
  function natOffers(s) {
    if (s.nt || s.ntd === s.season) return []; const key = [s.seed, s.season, s.club, s.rep].join(); if (key === noK) return noL; const m = summary(s), all = [...W.N.values()].filter((n) => n.eu || natKind(s) === 'wc').sort((a, b) => a.s0 - b.s0), home = W.N.get(league(s).t), L = [], push = (n) => { if (!n || L.length > 2 || L.some((x) => x[0] === n.id)) return; const q = natPick(s, n.id); if (!q) return; const v = natPow(q); if (v >= n.s0 - 5) L.push([n.id, Math.round(v)]); };
    noK = key; noL = L; if (m.fired) return L; if (s.ntl && all.some((n) => n.id === s.ntl)) push(W.N.get(s.ntl)); if (home && m.ok && home.s0 <= s.rep + 15) push(home);
    all.filter((n) => n.s0 <= s.rep + 5).map((n) => [Math.abs(n.s0 - s.rep - 3) + rnd(s.seed, s.season, 'nto', n.id) * 4, n]).sort((a, b) => a[0] - b[0]).forEach((x) => push(x[1])); all.forEach(push); return L;
  }
  const mix = (A, ...k) => A.map((x) => [rnd(...k, x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  function natDraw(s, id) {
    const k = natKind(s), n = NK[k].n, me = W.N.get(id), st = (x) => W.N.get(x).s0, ord = (f, salt) => [...W.N.values()].filter((x) => x.id !== id && f(x)).map((x) => [x.s0 + rnd(s.seed, s.season, salt, x.id) * 7, x.id]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    let F; if (k === 'nl') F = ord((x) => x.eu, 'f').sort((a, b) => Math.abs(st(a) - me.s0) - Math.abs(st(b) - me.s0)).slice(0, 7); else if (k === 'eu') F = ord((x) => x.eu, 'f').slice(0, 23); else F = ord((x) => x.eu, 'f').slice(0, me.eu ? 13 : 14).concat(ord((x) => !x.eu, 'f').slice(0, me.eu ? 18 : 17));
    F = F.concat(id).sort((a, b) => st(b) - st(a)); const T = { k, y: year(s) + 1, tb: {}, rd: 0, best: 99, res: [], hs: [] }, rk = F.indexOf(id) + 1; T.goal = k === 'nl' ? (rk < 3 ? 2 : 4) : rk < 5 ? 4 : rk < 9 ? 8 : rk < 17 ? 16 : 0;
    if (k === 'nl') { T.br = mix(F, s.seed, s.season, 'br'); T.best = 8; return T; }
    const G = n / 4; for (let z = 0; z < 400; z++) { T.g = Array.from({ length: G }, () => []); for (let p = 0; p < 4; p++) mix(F.slice(p * G, p * G + G), s.seed, s.season, 'pot', p, z).forEach((x, i) => T.g[i].push(x)); if (k === 'eu' || T.g.every((g) => g.filter((x) => W.N.get(x).eu).length < 3)) break; }
    F.forEach((x) => { T.tb[x] = [0, 0, 0, 0, 0, 0]; }); return T;
  }
  function natStart(s, id) {
    const L = natPick(s, id); if (!L || s.nt || s.ntd === s.season || !done(s)) return null; const n = { v: 2, x: 4, nat: 1, dr: 0, club: id, season: s.season, seed: s.seed, step: 0, co: JSON.parse(JSON.stringify(s.co)), up: { ...up0(), st: 9, ba: 5 }, nid: 1, sq: [], xi: [], mv: {}, tbl: {}, ls: {}, cnt: {}, form: [], cal: [], msg: [], no: {}, bud: 0, mor: 65, tru: 60, rep: s.rep, tr: 'fit', tac: s.tac, fm: '4-3-3', au: 1, last: null, lv: null, ev: null };
    L.forEach((p) => { const q = add(n, p); if (p.sk) q.sk = { ...p.sk }; }); n.cap = n.sq.slice().sort((a, b) => b.r - b.y * 0.3 - a.r + a.y * 0.3)[0].i; n.T = natDraw(s, id); auto(n); s.nt = n; return n;
  }
  const NP = [[[0, 1], [2, 3]], [[0, 2], [3, 1]], [[0, 3], [1, 2]]], natG = (T, g) => g.slice().sort((a, b) => { const x = T.tb[a], y = T.tb[b]; return pts(y) - pts(x) || y[4] - y[5] - x[4] + x[5] || y[4] - x[4] || W.N.get(b).s0 - W.N.get(a).s0; });
  function natNext(s) {
    const T = s.T; if (T.over) return null; const at = { k: 'nt', home: 2, final: 1 }; if (T.br) { const i = T.br.indexOf(s.club); return { ...at, e: T.br.length, id: T.br[i ^ 1] }; }
    const g = T.g.find((x) => x.includes(s.club)), i = g.indexOf(s.club), p = NP[T.rd].find((x) => x.includes(i)); return { ...at, gr: T.rd, id: g[p[0] === i ? p[1] : p[0]] };
  }
  // раунд плей-офф: пары подряд; ничья — пенальти. mine — уже сыгранный наш матч
  function natKO(s, mine, r) { const T = s.T, nx = [], R0 = []; for (let i = 0; i < T.br.length; i += 2) { const [a, b] = [T.br[i], T.br[i + 1]]; let x, y, w; if (mine && (a === s.club || b === s.club)) { [x, y] = a === s.club ? mine.sc : [mine.sc[1], mine.sc[0]]; w = mine.win ? s.club : a === s.club ? b : a; } else { [x, y] = duel(strength(s, a) - strength(s, b), r); w = x > y ? a : x < y ? b : r() < 0.5 ? a : b; } R0.push([a, b, x, y, w]); nx.push(w); } T.hs.push([T.br.length, R0]); T.br = nx; if (nx.length === 1) { T.champ = nx[0]; T.over = 1; } }
  function natBr(T) { // из групп в плей-офф: на Евро выходят и четыре лучших третьих места
    const R0 = T.g.map((g) => natG(T, g)), col = (i) => natG(T, R0.map((g) => g[i])), of = (x) => T.g.findIndex((g) => g.includes(x)); if (T.k === 'wc') { const o = [[0, 1], [2, 3], [4, 5], [6, 7], [1, 0], [3, 2], [5, 4], [7, 6]]; T.br = o.flatMap(([a, b]) => [R0[a][0], R0[b][1]]); return; }
    const S1 = [...col(0), ...col(1), ...col(2).slice(0, 4)]; T.br = [1, 16, 8, 9, 5, 12, 4, 13, 3, 14, 6, 11, 7, 10, 2, 15].map((n) => S1[n - 1]); const B = T.br;
    for (let i = 0; i < 16; i += 2) if (of(B[i]) === of(B[i + 1])) for (let j = 1; j < 16; j += 2) if (j !== i + 1 && of(B[j]) !== of(B[i]) && of(B[i + 1]) !== of(B[j - 1])) { [B[i + 1], B[j]] = [B[j], B[i + 1]]; break; }
  }
  function natFin(s, m, o, sc, goals, r, L0) {
    if (L0 && L0.tk0) setTk(s, L0.tk0);
    const T = s.T; let res = sc[0] > sc[1] ? 'w' : sc[0] === sc[1] ? 'd' : 'l', pen = null; const played = new Set(s.xi.concat((L0 && L0.off) || [])), XI = s.xi.slice(); if (L0 && L0.xi0) s.xi = L0.xi0.slice(); const my = power(s).all;
    if (T.br && res === 'd') { pen = pkSc(L0, my - o.r, r); res = pen[0] > pen[1] ? 'w' : 'l'; }
    s.mor = cl(Math.round(s.mor + (res === 'w' ? 6 : res === 'd' ? 0 : -6)), 10, 100); if (res === 'w') s.cnt.w = (s.cnt.w || 0) + 1; const asT = ((L0 && L0.ev) || []).filter((x) => x.k === 'goal' && x.as).map((x) => x.as); goals.forEach((id) => { const p = by(s, id); if (p) p.g++; }); asT.forEach((id) => { const p = by(s, id); if (p) p.a++; });
    const st = stats(L0, sc, my - o.r, s.tac, r), rt = marks(s, played, XI, sc, goals, asT, res, r, L0, st), op = foes(s, o, sc, res, r, L0); s.mkr = 0; s.form.push(res); if (s.form.length > 5) s.form.shift(); s.cal.push({ k: 'nt', gr: m.gr, e: m.e, id: o.id, sc: sc.slice(), res, pen });
    s.sq.forEach((p) => { p.f = cl(Math.round(played.has(p.i) ? tire(s, p.f, ageOf(s, p), share(L0, p.i)) : p.f + relax(s, p.f)), 30, 100); if (p.ban) p.ban--; }); ((L0 && L0.bn) || []).forEach((i) => { const p = by(s, i); if (p) p.ban = 1; });
    if (T.br) { natKO(s, { sc, win: res === 'w' }, r); if (res === 'w') T.best = T.br.length; else T.out = 1; }
    else {
      const put = (id, x, y) => { const t = T.tb[id]; t[0]++; t[x > y ? 1 : x === y ? 2 : 3]++; t[4] += x; t[5] += y; }; T.res = [];
      T.g.forEach((g) => NP[T.rd].forEach(([i, j]) => { const a = g[i], b = g[j], [x, y] = a === s.club ? sc : b === s.club ? [sc[1], sc[0]] : duel(strength(s, a) - strength(s, b), r); put(a, x, y); put(b, y, x); if (g.includes(s.club)) T.res.push([a, b, x, y]); }));
      if (++T.rd > 2) { natBr(T); if (T.br.includes(s.club)) T.best = 16; else T.out = 1; }
    }
    if (T.out) while (!T.over) natKO(s, null, r);
    s.step++; s.last = { k: 'nt', gr: m.gr, e: m.e, id: o.id, home: 1, sc: sc.slice(), res, pen, inc: 0, L: [], grew: [], how: 'sim', goals: goals.slice(0, 8), rt, op, fx: { x: XI, f: s.fm, o: fmOf(s, o.id) }, st, mins: goalMins(L0, op), dm: (L0 && L0.dm) || null, obj: [], ach: [], up: T.best === 16 && T.rd === 3 && m.gr === 2 ? 1 : 0 };
    s.live = 0; s.lv = null; if (s.au) auto(s); else heal(s); return s.last;
  }
  const natOk = (n) => (n.T.goal ? n.T.best <= n.T.goal : (n.cnt.w || 0) > 0);
  // турнир закончен: репутация и опыт тренера, кубок в коллекцию, клубные игроки возвращаются довольными. quit — ушёл сам
  function natEnd(s, quit) {
    const n = s.nt; if (!n) return null; const T = n.T, won = T.champ === n.club, ok = !quit && natOk(n), nl = T.k === 'nl'; s.nt = null; s.ntd = s.season; s.ntl = ok ? n.club : ''; s.rep = Math.round((s.rep + (won ? (nl ? 1.5 : 4) : ok ? 1.2 : quit ? -1 : -0.6)) * 10) / 10; if (n.step) coachXp(s, n.step * 2 + (won ? (nl ? 12 : 30) : ok ? 8 : 0));
    if (won) s.cups.push(['n' + T.k, s.season, n.club]); s.nth = [[s.season, T.k, n.club, won ? 1 : T.best, ok ? 1 : 0]].concat(s.nth || []).slice(0, 10); const ks = new Set(n.sq.map((p) => p.k)); if (n.step) s.sq.forEach((p) => { if (p.k && ks.has(p.k)) p.h = cl(p.h + (won ? 15 : 6), 0, 100); }); return { won, ok };
  }
  const life = (f) => { LH = f({ say, note, nice, inc, sn, grow, coachXp, lgOf, wid }); };
  let HX = null; const chron = (f) => { HX = f; }; let RC = null, HT = null, AR9 = null; const AL9 = [], arcs9 = (o) => { AL9.push(o); AR9 = { match: (s, L) => AL9.forEach((x) => x.match(s, L)), year: (s) => AL9.forEach((x) => x.year(s)) }; }, recaps = (f) => { RC = f; }, hunts = (o) => { HT = o; }; // итоги сезона (js/careerrecap.js) и погоня за нашими (js/careerhunt.js)
  // архив сезонов (js/careerhist.js)
  return { roSet, roFor, roAdd, setRole, foeRo, euUp, fitK, fitMe, fitOf, fitFoe, twOf, twK, isSum, picks9, ptx, whyNo, daring, dareW, kids9, loanTip, loanList, loanBids, lnRole, lnChance, zones, zoneOf, zoneBase, zoneN, inNet, hint9, rentOf, rents, noGo, basq, keen, scLv, canSpy, sure, world9, worldY, gemTip, gemHid, gemLow, gemC, one9, coachXp, week9: (s, xi) => week(s, R, xi), mayUp, leap, hotN, arcs9, wAsk, rTry, rAsk, PKM, pkV, pkWant, pkLow, buyTalk, sellTalk, sellMove, pkSold, pkDay, wNeed, wageTalk, renewNeed, renewTalk, scBest, eyesAll, task, taskCash, taskDays, taskPick, finds, seen9, lvl9, seeAsk, was9, log9, moves, heal9, demand, AGF, over9, looks, LOOK, seeR, seeP, starP, buzz, recaps, hunts, tell: say, setBids, mon, saga, sgOf, bloom, boo, potS, fear, rise9, lgM, moSum, MOI, retDays, retLeft, spMail, tzFill, spSeek, spFind, spNo, spHag, SPG, stepK, spStep, dealOf, chats, chron, peak, own9, myBad, TK: TKS, tkOf, setTk, way, LOANS, backCost, recallCost, moveOf, clubMoves, thOf, rounds, autoFresh, natOf, nations, devOf, lendWeek, life, FM9, purse, wleft: left_, rates, brand, spOf, spOffers, spLv, spLock, spSign, spFree, GEAR, GIT, GMAX, gLv, gCost, gOff, gVal, gUp, gOf, gCan, gGive, gearFit, arena, rcAsk, rcAt, rcI, rcW, rcX, rcRisk, RCN, bnSum, wantO, renewO, rcOf, rcPay, rcNo, rcDay, rcStay, rcKeep, rcWage, stP, cupView, stat, statKeys, statOf, past, potW, hallTop, fair, fairV, base, SKP, aims3, endOf, koNeed, phase, goET, pkEnd, optNo, optFee, optCost, ak, akBy, akCap, akFocN, akPot, akReady, akTab, akFoc, akUp, akOut, akWeek, akPow, noYouth, form9, whyK, clubK, posK, ctrOf, patch9, noSub, traitOf, talkOpen, talkSay, TALK: TK, fixY, wageOf, wageR, wageK, kassa, fin, rev, revK, board, stash, cashAsk, cashSum, cashMore, OPX, wageCap, wageFree, wageAsk, wageMore, wbud, wageAl, moveSum, moveW, wantW, nowW, renewW, bill, weeksL, dropCost, dropNo, drop, chance, clubMove, bidMove, bossOf, MVK, endure, cover, coverSub, holeTip, INJ, dsl, dslCost, dslBuy, crsNo, crsUp, take, spec, contract, baseW, loanPay, renewSum, renewYears, buyoutNo, buyoutW, moveUp, fansP, fansC, fansUp, numT, fanK, shirtY, adsY, spFan, shirts, payers, repP, snub, snubK, GAP, fitW, rcUp, potV, potT, potD, pot0, moodK, clubX, growBy, newBid, whyBid, eyesOn, statT, setT, clubLow, rnd, morK, scouts, scMarket, scHire, scFire, scFind, SCM, coachOf, hire, fmOf, formFit, gone, rows9, codesF: (f) => FM9[f].split(' '), trend, movers, seasonR, day, daysLeft, mark9, spread, camp, dayOn, arrive, scene, scene9, sign9, sold9, shut, wayAt, canDeal, held, medic, leaving, dayKind, dayWorld, bench, reserve, bnL, bSwap, bMate, BN, offL, book, minT, barred, chOf, chOn, chGoals, chCheck, challenge, foeMiss, isW, foeAt, moved, repS, repV, wtable, wleague, clubLife, euView, euIds, euOf, euPlan, EN, KF, LF, prog, spotsV, det, off, codes, L9, foeXI, star, foeGoal, DRL, DMAX, DSL, drillOf, drill, drillAuto, NK, RND, natKind, natOffers, natPick, natPow, natStart, natNext, natG, natOk, natEnd, BET, betOpen, bet, betOf, gala, legends, tip, monOf, helper, fast, fore, derby, duel, mark, share, restIn, sub1, tired, rest, FRESH, TIRED, NEWS, UPX, signs, spots, eyes, known, spying, fork, spy, deal, deals, busy, clubAsk, clubTalk, WISH, wish, extra, words, persuade, shortlist, needs, upTell, date, windows, now, agenda, pieceK, takers, scorer, bLv, dvOf, dv, tier, league, own, pw, TRY, tryCost, canTry, tryout, kidsAt, CRS, crsLeft, canCrs, crsCost, course, dream, shine, bids, front, mayGo, kids, potW, fits, lcDraw, gTable, gPlace, LCST, BRK, LINE, answerP, SK, sk, coachNeed, learn, train2, left: left_, agent, offer, loan, loanFee, canLoan, loaned, buyout, buyoutCost, canLend, lend, recall, sellTo, haggle, UPM, room, wid, fix, say, sub, talk, TALKS, chat, renew, renewCost, renewYears, takeYouth, youthCost, scorers, calendar, AIMS, AIMSH, CUPST, fav, out, sn, potOf, usual, W, setWorld, create, next, opp, live, tick, finish, power, auto, heal, swap, setForm, slots, by, eff, table, place, pts, open, mid, tours, clubs, lgOf, rank, search, scout, ask, wants, reach, buy, sell, sellPrice, canSell, valM, valW, nowR, ageOf, clubOf, keysOf, reply, UP, upCost, upgrade, answer, evMoney, done, summary, offers, nextSeason, tacK, BEATS, TAC, FORMS, EURO, STAGES, euroFor, goalOf, startBud, income, inc, strength, pairs, ACH, nice, model, MAX, hash };
})(typeof CAREER !== 'undefined' ? CAREER : require('./careerdata.js'));
if (typeof module !== 'undefined') module.exports = CareerEng;
