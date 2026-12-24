// Карьера тренера, правила без экранов (tests/career-mode.test.js). Вторая версия (24.12): шесть лиг, настоящие составы
// из базы карточек, цены Transfermarkt, репутация, правление, предложения работы, трофеи и достижения.
// Третья версия (24.12): травмы и удаления, контракты, настроение игроков, кубок страны, задачи правления, новости, календарь,
// настоящие замены и разговор в перерыве, просмотр академии, избранное, бомбардиры лиги.
// Сезон — каждый с каждым один раз, между турами еврокубок и кубок страны на вылет. Деньги — тысячи € карьеры: с монетами игры не связаны,
// в основную игру карьера ничего не даёт (решение пользователя 24.12).
'use strict';
const CareerEng = ((D) => {
  const ORDER = ['GK', 'DF', 'MF', 'FW'], FORMS = { '4-3-3': [4, 3, 3], '4-4-2': [4, 4, 2], '3-5-2': [3, 5, 2], '5-3-2': [5, 3, 2] };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random, avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const hash = (t) => { let h = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
  const rnd = (...a) => hash(a.join('|')) / 4294967296; // постоянная случайность: одно и то же для одного зерна
  const nice = (k) => { if (k < 1) return 0; const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(k)) - 1)); return Math.round(k / p) * p; };

  // ---------- мир ----------
  // игрок: { k, t имя, r рейтинг, p линия, c клуб, fl флаг, y год рождения, v цена Transfermarkt в тыс. € (0 — нет) }
  const W = { P: new Map(), C: new Map(), L: {} };
  const best11 = (rs) => { const g = rs.filter((x) => x[1] === 'GK').map((x) => x[0]).sort((a, b) => b - a)[0] || 45, f = rs.filter((x) => x[1] !== 'GK').map((x) => x[0]).sort((a, b) => b - a).slice(0, 10); while (f.length < 10) f.push(48); return (g + f.reduce((a, b) => a + b, 0)) / 11; };
  function setWorld(players, leagueOf) { // leagueOf: клуб → id лиги из D.LEAGUES (остальные клубы — только рынок)
    W.P = new Map(); W.C = new Map(); W.L = {}; Object.keys(D.LEAGUES).forEach((l) => { W.L[l] = []; });
    players.forEach((p) => { W.P.set(p.k, p); let c = W.C.get(p.c); if (!c) { const lg = leagueOf[p.c] || ''; W.C.set(p.c, c = { id: p.c, lg, ks: [] }); if (lg) W.L[lg].push(p.c); } c.ks.push(p.k); });
    W.C.forEach((c) => { c.s0 = best11(c.ks.map((k) => { const p = W.P.get(k); return [p.r, p.p]; })); c.w = c.ks.reduce((a, k) => { const p = W.P.get(k); return a + (p.v || model(p.r, 2026 - (p.y || 2001))); }, 0); });
    Object.values(W.L).forEach((a) => a.sort((x, y) => W.C.get(y).s0 - W.C.get(x).s0));
  }
  // цена по рейтингу и возрасту, тыс. €: кривая подобрана по 8590 игрокам с ценой Transfermarkt
  const model = (r, a) => { a = cl(a, 16, 40); return 1000 * Math.exp(-10.55027 + 0.05564 * r + 0.0011831 * r * r + 0.23251 * a - 0.00672 * a * a); };
  const year = (s) => 2025 + s.season, ageOf = (s, p) => year(s) - (p.y || 2001);
  const potOf = (k, r, a) => { const b = a <= 18 ? 10 : a <= 20 ? 8 : a === 21 ? 6 : a <= 23 ? 4 : a === 24 ? 2 : 0; return b ? Math.min(95, r + Math.max(1, b + Math.floor(rnd('pot', k) * 5) - 2)) : r; };
  function nowR(s, p) { let r = p.r; const a0 = 2026 - (p.y || 2001), pt = potOf(p.k, p.r, a0); for (let n = 1; n < s.season; n++) { const a = a0 + n; if (a <= 21) r = Math.min(pt, r + 2); else if (a <= 24) r = Math.min(pt, r + 1); else if (a > 33) r -= 2; else if (a > 30) r -= 1; } return Math.max(45, r); } // мир стареет и растёт сам
  function cost(s, r, k, a) { const p = k && W.P.get(k), m = model(r, a); return Math.max(20, nice(p && p.v ? p.v * m / model(p.r, 2026 - (p.y || 2001)) : m)); }
  const valW = (s, p) => cost(s, nowR(s, p), p.k, ageOf(s, p)), valM = (s, p) => cost(s, p.r, p.k, ageOf(s, p));
  const clubOf = (s, k) => (s.mv[k] !== undefined ? s.mv[k] : (W.P.get(k) || {}).c);
  function keysOf(s, club) { const c = W.C.get(club), a = c ? c.ks.filter((k) => s.mv[k] === undefined || s.mv[k] === club) : []; Object.keys(s.mv).forEach((k) => { if (s.mv[k] === club && W.P.has(k) && !a.includes(k)) a.push(k); }); return a; }
  const strCache = {};
  function strength(s, club) {
    if (club === s.club) return power(s).all;
    const c = W.C.get(club); if (!c) return 65; let b = c.s0; const mv = Object.keys(s.mv);
    if (mv.some((k) => s.mv[k] === club || (W.P.get(k) || {}).c === club)) { const id = club + mv.length + (s.mv[mv[mv.length - 1]] || ''); b = strCache[id] !== undefined ? strCache[id] : (strCache[id] = best11(keysOf(s, club).map((k) => { const p = W.P.get(k); return [p.r, p.p]; }))); }
    return Math.round(b + (rnd(s.seed, club, s.season) - 0.5) * (s.season > 1 ? 4 : 1.5) + (c.lg === lgOf(s) ? Math.min(2.5, (s.season - 1) * 0.6) : 0)); // соперники по лиге тоже покупают
  }

  // ---------- состав ----------
  const slots = (s) => ['GK', ...FORMS[s.fm].flatMap((n, i) => Array(n).fill(ORDER[i + 1]))];
  const by = (s, id) => s.sq.find((p) => p.i === id), eff = (p) => p.r - (p.f < 80 ? (80 - p.f) * 0.12 : 0) + (p.h < 35 ? -1.5 : p.h > 85 ? 0.5 : 0), out = (p) => p.inj > 0 || p.ban > 0;
  const freeNum = (s, p) => { const pref = { GK: [1, 12, 13], DF: [2, 3, 4, 5, 6, 15], MF: [8, 10, 14, 16, 18, 20], FW: [9, 7, 11, 17, 19, 21] }[p]; for (const n of pref) if (!s.sq.some((q) => q.n === n)) return n; for (let n = 22; n < 100; n++) if (!s.sq.some((q) => q.n === n)) return n; return 99; };
  const add = (s, o) => { const p = { i: s.nid++, n: o.n && !s.sq.some((q) => q.n === o.n) ? o.n : freeNum(s, o.p), t: o.t, p: o.p, r: o.r, pt: o.pt, y: o.y, f: 100, x: 0, g: 0, a: 0, gm: 0, rs: 0, h: 70, c: o.c || s.season + hash(o.t + s.seed) % 4 }; if (o.k) p.k = o.k; if (o.ln) p.ln = 1; s.sq.push(p); return p; };
  const need = { GK: 2, DF: 7, MF: 6, FW: 4 };
  function squadFrom(s, club) {
    s.sq = []; const L = keysOf(s, club).map((k) => W.P.get(k)).filter((p) => ageOf(s, p) < 38).map((p) => ({ k: p.k, t: p.t, p: p.p, r: nowR(s, p), y: p.y || 2001, n: p.n, ln: p.ln && s.season === 1, w: p.w })).sort((a, b) => b.r - a.r);
    // мало нападающих — вперёд идут вингеры из полузащиты
    let fw = L.filter((p) => p.p === 'FW').length; L.forEach((p) => { if (fw < need.FW && p.p === 'MF' && p.w) { p.p = 'FW'; fw++; } });
    const used = new Set(); ORDER.forEach((l) => L.filter((p) => p.p === l).slice(0, need[l]).forEach((p) => used.add(p))); L.forEach((p) => { if (used.size < 26 && !(p.p === 'GK' && [...used].filter((q) => q.p === 'GK').length > 2)) used.add(p); });
    L.filter((p) => used.has(p)).forEach((p) => add(s, { ...p, pt: potOf(p.k, W.P.get(p.k).r, 2026 - p.y) }));
    s.sq.forEach((p) => { p.pt = Math.max(p.pt, p.r); }); s.cap = (s.sq.slice().sort((a, b) => b.r + (a.y - b.y) * -0.3 - a.r)[0] || {}).i || 0;
    ORDER.forEach((l) => { while (s.sq.filter((p) => p.p === l).length < need[l]) youth(s, l); }); auto(s);
  }
  function youth(s, l, r = R) { const [a, b] = D.YOUTH; let t, n = 0; do { t = `${a[Math.floor(r() * a.length)]} ${b[Math.floor(r() * b.length)]}`; } while (s.sq.some((q) => q.t === t) && ++n < 40); const S0 = W.C.get(s.club).s0, r0 = Math.round(S0 - 13 + s.up.ac * 2 + r() * 4); return add(s, { t, p: l, r: Math.max(48, r0), pt: Math.min(93, Math.round(S0 + 1 + s.up.ac * 2.5 + r() * 6)), y: year(s) - 17 }); }
  function auto(s) { const used = new Set(); s.xi = slots(s).map((l) => { const p = s.sq.filter((q) => q.p === l && !used.has(q.i) && !out(q)).sort((a, b) => eff(b) - eff(a))[0] || s.sq.filter((q) => !used.has(q.i) && q.p !== 'GK' && !out(q)).sort((a, b) => eff(b) - eff(a))[0] || s.sq.find((q) => !used.has(q.i) && !out(q)) || s.sq.find((q) => !used.has(q.i)); if (p) used.add(p.i); return p ? p.i : 0; }); return s.xi; }
  // продали, травма, удаление: меняем только выбывших, остальную расстановку тренера не трогаем
  function heal(s) {
    if (s.xi.length !== 11) return auto(s); const sl = slots(s), ch = []; s.xi = s.xi.map((id) => { const p = by(s, id); return p && !out(p) ? id : 0; });
    s.xi.forEach((id, i) => { if (id) return; const free_ = s.sq.filter((q) => !s.xi.includes(q.i)).sort((a, b) => (out(a) - out(b)) || (a.p === sl[i] ? 0 : 1) - (b.p === sl[i] ? 0 : 1) || eff(b) - eff(a)).filter((q) => sl[i] === 'GK' || q.p !== 'GK'), p = free_[0]; if (p) { s.xi[i] = p.i; ch.push(p.i); } }); if (s.xi.includes(0)) auto(s); return ch;
  }
  function swap(s, i, id) { const j = s.xi.indexOf(id); if (j >= 0) s.xi[j] = s.xi[i]; s.xi[i] = id; }
  function setForm(s, f) { if (FORMS[f]) { s.fm = f; auto(s); } }
  function power(s) {
    const g = { GK: [], DF: [], MF: [], FW: [] }, sl = slots(s), F = FORMS[s.fm]; s.xi.forEach((id, i) => { const p = by(s, id); if (p) g[sl[i]].push(eff(p) - (p.p === sl[i] ? 0 : 6)); });
    const a = (l) => (g[l].length ? avg(g[l]) : 45), k = (s.mor - 60) * 0.03 + (s.cap && s.xi.includes(s.cap) ? 0.4 : 0);
    return { att: a('FW') * 0.5 + a('MF') * 0.5 + k + (F[2] - 3) * 0.9 + (F[1] - 3) * 0.6, def: a('DF') * 0.5 + a('GK') * 0.25 + a('MF') * 0.25 + k + (F[0] - 4) * 1 + (F[1] - 3) * 0.4,
      all: Math.round(avg(s.xi.map((id) => (by(s, id) || { r: 45 }).r))), fit: Math.round(avg(s.xi.map((id) => (by(s, id) || { f: 0 }).f))) };
  }

  // ---------- начало ----------
  const lgOf = (s) => W.C.get(s.club).lg, clubs = (s) => W.L[lgOf(s)], tours = (s) => clubs(s).length - 1, mid = (s) => Math.floor(tours(s) / 2);
  const rank = (club) => W.L[W.C.get(club).lg].indexOf(club) + 1;
  function income(club, st = 0) { const c = W.C.get(club), top = Math.max(...W.L[c.lg].map((x) => W.C.get(x).w)); return Math.round((D.LEAGUES[c.lg].tv * (0.6 + 0.8 * c.w / top) + 0.06 * c.w) * (1 + 0.15 * st)); } // за сезон, тыс. €
  const inc = (s) => income(s.club, s.up.st), startBud = (club) => nice(W.C.get(club).w * 0.06 + income(club) * 0.25);
  function goalOf(club) { const r = rank(club), n = W.L[W.C.get(club).lg].length; return r === 1 ? 1 : r === 2 ? 2 : r <= 4 ? 4 : Math.min(n - 3, r + 1); }
  const euroFor = (lg, place) => { const [a, b, c] = D.LEAGUES[lg].euro; return place <= a ? 'lch' : place <= a + b ? 'le' : place <= a + b + c ? 'lk' : null; };
  function create(club) {
    const s = { v: 2, x: 3, club, season: 1, step: 0, seed: Math.floor(R() * 1e9), bud: 0, mor: 60, tru: 60, rep: Math.round(W.C.get(club).s0), tr: 'fit', tac: 'c', fm: '4-3-3', au: 1, up: { st: 0, ba: 0, ac: 0 }, nid: 1, sq: [], xi: [], mv: {}, tbl: {}, form: [], euro: null, ev: null, evs: [], bid: null, no: {}, last: null, live: 0, hist: [], cups: [], ach: {}, cnt: {} };
    enter(s, club); draw(s, euroFor(lgOf(s), rank(club))); aims(s); say(s, 'board', `Добро пожаловать в ${club}! Цель на сезон: ${s.goal}-е место или выше.`); return s;
  }
  // сохранение второй версии → третья: недостающее дописываем, ничего не теряем
  function fix(s) {
    if (!s || s.x === 3) return s; s.x = 3; s.sq.forEach((p) => { if (p.h === undefined) Object.assign(p, { a: 0, gm: 0, rs: 0, h: 70, c: s.season + 1 + hash(p.t + s.seed) % 3 }); }); s.cal = []; s.msg = []; s.ls = {}; s.obj = []; s.fav = s.fav || []; s.yt = []; s.cup = s.step ? null : s.cup || null; if (!s.step) cupDraw(s); s.nm = 1; scoutYouth(s); aims(s); heal(s); say(s, 'board', 'Карьера обновилась: теперь здесь травмы, контракты, кубок страны и новости.'); return s;
  }
  // ---------- новости: { t вид, s сезон, n тур, x текст, i игрок } ----------
  function say(s, t, x, i) { s.msg = s.msg || []; s.msg.unshift(Object.assign({ t, s: s.season, n: s.step, x, u: 1 }, i ? { i } : {})); if (s.msg.length > 24) s.msg.length = 24; }
  function enter(s, club) { s.club = club; s.up = { st: 0, ba: 0, ac: 0 }; s.bud = startBud(club); s.tru = 60; s.mor = 62; squadFrom(s, club); fresh(s); s.goal = goalOf(club); }
  function fresh(s) { s.step = 0; s.form = []; s.ev = null; s.bid = null; s.no = {}; s.last = null; s.res = null; s.euro = null; s.cup = null; s.lv = null; s.cal = []; s.ls = {}; s.obj = []; s.fav = s.fav || []; s.msg = s.msg || []; s.nm = 0; s.sq.forEach((p) => { p.inj = 0; p.ban = 0; }); scoutYouth(s); cupDraw(s); s.tbl = {}; clubs(s).forEach((id) => { s.tbl[id] = [0, 0, 0, 0, 0, 0]; }); } // игры, В, Н, П, забито, пропущено

  // ---------- календарь ----------
  // кубок страны: четыре матча на вылет, соперники по нарастающей
  const CUP_AFTER = [2, 5, 9, 12], CUPST = ['1/8 финала', 'Четвертьфинал', 'Полуфинал', 'Финал'];
  function cupDraw(s) { const L = clubs(s).filter((c) => c !== s.club).sort((a, b) => W.C.get(a).s0 - W.C.get(b).s0), n = L.length, used = new Set(), ids = [[0, 0.6], [0.2, 0.75], [0.45, 0.95], [0.72, 1]].map(([a, b], k) => { let i = Math.floor((a + (b - a) * rnd(s.seed, s.season, 'cup', k)) * n); i = Math.min(n - 1, i); while (used.has(i)) i = (i + 1) % n; used.add(i); return L[i]; }); s.cup = { stage: 0, out: 0, won: 0, ids }; }
  const EURO_AFTER = [1, 4, 7, 10, 13], STAGES = ['1/16 финала', '1/8 финала', 'Четвертьфинал', 'Полуфинал', 'Финал'];
  const EURO = { lch: { t: 'Лига чемпионов', s: 'ЛЧ', from: 74, to: 87, win: 3000, cup: 20000, in: 6000 }, le: { t: 'Лига Европы', s: 'ЛЕ', from: 70, to: 81, win: 1000, cup: 8000, in: 1500 }, lk: { t: 'Лига конференций', s: 'ЛК', from: 66, to: 77, win: 500, cup: 4000, in: 600 } };
  function draw(s, cup) {
    if (!cup) return; const E = EURO[cup], used = new Set([s.club]), ids = [], pool = Object.keys(W.L).flatMap((l) => W.L[l]).concat([...W.C.values()].filter((c) => !c.lg && c.s0 >= 68 && D.EURO_CLUBS.includes(c.id)).map((c) => c.id));
    for (let k = 0; k < 5; k++) { const want = E.from + (E.to - E.from) * (k / 4), L = pool.filter((c) => !used.has(c)).sort((a, b) => Math.abs(W.C.get(a).s0 - want) - Math.abs(W.C.get(b).s0 - want)).slice(0, 7), c = L[Math.floor(rnd(s.seed, s.season, 'eu', k) * L.length)]; used.add(c); ids.push(c); }
    s.euro = { cup, stage: 0, out: 0, won: 0, ids }; s.bud += E.in;
  }
  function pairs(s, round) { // круговая таблица
    const ids = clubs(s).slice().sort((a, b) => rnd(s.seed, s.season, a) - rnd(s.seed, s.season, b)), n = ids.length, rot = ids.slice(1), k = round % (n - 1), a = [ids[0], ...rot.slice(k), ...rot.slice(0, k)], out = [];
    for (let i = 0; i < n / 2; i++) out.push((round + i) % 2 ? [a[i], a[n - 1 - i]] : [a[n - 1 - i], a[i]]); return out;
  }
  function next(s) {
    const r = s.step; if (s.euro && !s.euro.out && !s.euro.won) { const e = s.euro.stage; if (r > EURO_AFTER[e]) return { k: 'eu', e, id: s.euro.ids[e], home: e === 4 || rnd(s.seed, s.season, 'h', e) < 0.5, final: e === 4 }; }
    if (s.cup && !s.cup.out && !s.cup.won) { const e = s.cup.stage; if (r > CUP_AFTER[e]) return { k: 'cu', e, id: s.cup.ids[e], home: e === 3 || rnd(s.seed, s.season, 'ch', e) < 0.5, final: e === 3 }; }
    if (r >= tours(s)) return null; const m = pairs(s, r).find((p) => p.includes(s.club)), home = m[0] === s.club; return { k: 'lg', r, id: home ? m[1] : m[0], home };
  }
  // весь сезон списком: сыгранное (s.cal) и то, что впереди
  function calendar(s) { const out = (s.cal || []).map((m) => ({ ...m, done: 1 })); for (let r = s.step; r < tours(s); r++) { const m = pairs(s, r).find((p) => p.includes(s.club)), home = m[0] === s.club; out.push({ k: 'lg', r, id: home ? m[1] : m[0], home }); } return out; }
  const usual = (id) => (D.INFO[id] && D.INFO[id].st) || 'pkc'[hash(id) % 3];
  function opp(s, m) { const u = usual(m.id), x = rnd(s.seed, s.season, s.step, m.k, m.e || 0); return { id: m.id, t: m.id, eu: m.k === 'eu' ? 1 : 0, ko: m.k === 'lg' ? 0 : 1, r: strength(s, m.id), usual: u, real: x < 0.7 ? u : 'pkc'[Math.floor(x * 1000) % 3] }; }

  // ---------- матч: контратака бьёт прессинг, прессинг — контроль, контроль — контратаку ----------
  const BEATS = { c: 'p', p: 'k', k: 'c' }, TAC = { p: 'Прессинг', k: 'Контроль', c: 'Контратака' }, tacK = (me, he) => (BEATS[me] === he ? 1.12 : BEATS[he] === me ? 0.89 : 1);
  function rates(s, o, home, tac) { const p = power(s), sq = (d) => (d > 4 ? 4 + (d - 4) * 0.6 : d < -4 ? -4 + (d + 4) * 0.8 : d), k = tacK(tac, o.real), tr = s.tr === 'att' ? 1.08 : 1, td = s.tr === 'def' ? 0.92 : 1; return [cl(1.3 * Math.exp(sq(p.att - o.r) / 10) * k * tr * (home ? 1.12 : 0.95), 0.15, 5), cl(1.3 * Math.exp(-sq(p.def - o.r) / 10) / k * td * (home ? 0.92 : 1.08), 0.15, 5)]; }
  const live = (s, m) => ({ min: 0, sc: [0, 0], tac: s.tac, subs: 0, call: null, left: 0, calls: 2, ev: [], home: m.home });
  function tick(s, L, o, r = R) { // 5 минут; go — вперёд, hold — держим счёт
    if (L.min >= 90) return []; const [a, b] = rates(s, o, L.home, L.tac), go = L.left > 0 ? L.call : null, late = (L.min >= 60 && L.subs ? 1 + Math.min(3, L.subs) * 0.035 : 1) * (L.bo > 0 ? 1 + L.bk : 1), out = [];
    const ka = (go === 'go' ? 1.7 : go === 'hold' ? 0.5 : 1) * late, kb = (go === 'go' ? 1.35 : go === 'hold' ? 0.45 : 1) / late; L.min += 5; if (L.left > 0) L.left--; if (L.bo > 0) L.bo--;
    const mn = () => cl(L.min - Math.floor(r() * 5), 1, 90), one = (side, l) => { const x = r(); if (x < l * 0.95) { L.sc[side]++; const who = side ? null : scorer(s, r), g = { k: 'goal', side, min: mn(), who }; if (!side && r() < 0.72) { const as = scorer(s, r, 1); if (as !== who) g.as = as; } out.push(g); } else if (x < l * 2.6) out.push({ k: r() < 0.5 ? 'save' : 'miss', side, min: mn(), who: side ? null : scorer(s, r) }); };
    one(0, a * ka / 18); one(1, b * kb / 18); out.sort((x, y) => x.min - y.min); L.ev.push(...out); return out;
  }
  // замена во время матча: до пяти; вышедший играет до конца, после матча состав возвращается
  function sub(s, L, from, to) { const i = s.xi.indexOf(from), p = by(s, to); if (i < 0 || !p || out(p) || s.xi.includes(to) || (L.subs | 0) >= 5 || (L.off || []).includes(to)) return false; L.xi0 = L.xi0 || s.xi.slice(); L.off = L.off || []; L.off.push(from); s.xi[i] = to; L.subs = (L.subs | 0) + 1; return true; }
  // перерыв: слова работают, только если подходят к счёту. d — сила соперника минус наша
  const TALKS = { cheer: 'Подбодрить', push: 'Потребовать больше', calm: 'Спокойно, всё идёт хорошо' };
  function talk(s, L, o, w) { const x = L.sc[0] - L.sc[1], d = o.r - power(s).all, ok = w === 'cheer' ? x < 0 || (x === 0 && d > 1) : w === 'push' ? x <= 0 && d <= 1 : x > 0; L.tk = 1; L.bk = ok ? 0.14 : -0.07; L.bo = 5; return ok; }
  function scorer(s, r, pass) { const w = [], sl = slots(s); s.xi.forEach((id, i) => { const p = by(s, id), k = (pass ? { GK: 0, DF: 2, MF: 6, FW: 4 } : { GK: 0, DF: 1, MF: 3, FW: 7 })[sl[i]]; if (p) for (let q = 0; q < k * (p.r > power(s).all + 2 ? 1.5 : 1); q++) w.push(id); }); return w[Math.floor(r() * w.length)] || 0; }
  const pois = (l, r) => { let k = 0, p = Math.exp(-l), q = p; const u = r(); while (u > q && k < 8) { k++; p *= l / k; q += p; } return k; };

  function finish(s, m, o, sc, goals = [], how = 'sim', r = R, L0 = null) {
    let res = sc[0] > sc[1] ? 'w' : sc[0] === sc[1] ? 'd' : 'l', pen = null; const eu = m.k === 'eu', cu = m.k === 'cu', E = eu && EURO[s.euro.cup], played = new Set(s.xi.concat((L0 && L0.off) || [])), XI = s.xi.slice(); if (L0 && L0.xi0) s.xi = L0.xi0.slice(); const my = power(s).all;
    if ((eu || cu) && res === 'd') { const win = r() < cl(0.5 + (my - o.r) * 0.01, 0.35, 0.65); pen = win ? [5, 4] : [4, 5]; res = win ? 'w' : 'l'; }
    const p0 = place(s), per = inc(s) / tours(s), L = []; let sum = 0; const pay = (t, n) => { n = nice(n); if (n > 0) { sum += n; L.push([t, n]); } };
    if (m.home) pay('Билеты', per * 0.55); pay('ТВ и спонсоры', per * 0.55); if (res === 'w') pay('Премия за победу', eu ? E.win : per * (cu ? 0.5 : 0.35)); else if (res === 'd') pay('Премия за ничью', per * 0.1);
    if (eu) { if (res === 'w') { if (m.e === 4) { s.euro.won = 1; pay('Победа в турнире', E.cup); s.cups.push([s.euro.cup, s.season, s.club]); s.rep += 3; s.tru = cl(s.tru + 30, 0, 100); } else s.euro.stage++; } else s.euro.out = 1; }
    if (cu) { if (res === 'w') { if (m.e === 3) { s.cup.won = 1; pay('Кубок страны', inc(s) * 0.12); s.cups.push(['cu', s.season, s.club]); s.rep += 1; s.tru = cl(s.tru + 15, 0, 100); say(s, 'cup', 'Кубок страны наш! Вся команда празднует.'); } else s.cup.stage++; } else s.cup.out = 1; }
    s.bud += sum; s.mor = cl(Math.round(s.mor + (res === 'w' ? 7 : res === 'd' ? 0 : -6) + (60 - s.mor) * 0.06), 10, 100); s.tru = cl(s.tru + (res === 'w' ? 2 : res === 'l' && my >= o.r ? -3 : res === 'l' ? -1 : 0), 1, 100);
    const asT = ((L0 && L0.ev) || []).filter((x) => x.k === 'goal' && x.as).map((x) => x.as); goals.forEach((id) => { const p = by(s, id); if (p) p.g++; }); asT.forEach((id) => { const p = by(s, id); if (p) p.a++; });
    const rt = marks(s, played, XI, sc, goals, asT, res, r); s.cnt.gm = (s.cnt.gm || 0) + 1; if (res === 'w') { s.cnt.w = (s.cnt.w || 0) + 1; s.cnt.run = (s.cnt.run || 0) + 1; } else s.cnt.run = 0;
    const grew = week(s, r, played); s.cal.push({ k: m.k, e: m.e, r: m.r, id: o.id, home: m.home ? 1 : 0, sc: sc.slice(), res, pen, c: eu ? s.euro.cup : undefined });
    if (!eu && !cu) {
      s.form.push(res); if (s.form.length > 5) s.form.shift(); const put = (id, x, y) => { const t = s.tbl[id]; t[0]++; t[x > y ? 1 : x === y ? 2 : 3]++; t[4] += x; t[5] += y; }, all = [];
      pairs(s, m.r).forEach(([h, a]) => { let x, y; if (h === s.club || a === s.club) [x, y] = h === s.club ? sc : [sc[1], sc[0]]; else { const d = strength(s, h) - strength(s, a); x = pois(1.45 * Math.exp(d / 10), r); y = pois(1.15 * Math.exp(-d / 10), r); } if (h !== s.club) lgGoals(s, h, x, r); if (a !== s.club) lgGoals(s, a, y, r); put(h, x, y); put(a, y, x); all.push([h, a, x, y]); });
      s.res = all; s.step++; if (s.step === mid(s)) { s.no = {}; scoutYouth(s); say(s, 'market', 'Открылось зимнее окно переходов: два тура.'); const e = s.sq.filter((p) => !p.ln && p.c <= s.season && p.r >= power(s).all - 4); if (e.length) say(s, 'contract', `Контракты кончаются летом: ${e.slice(0, 4).map((p) => sn(p.t)).join(', ')}${e.length > 4 ? ' и другие' : ''}.`); } roundNews(s, all, r); if (s.step < tours(s)) { if (open(s) && r() < 0.6) newBid(s, r); if (!s.bid && s.step % 2 === 0) newEvent(s, r); }
    }
    s.last = { k: m.k, e: m.e, r: m.r, id: o.id, home: m.home, sc: sc.slice(), res, pen, inc: sum, L, p0, p1: place(s), grew, how, goals: goals.slice(0, 8), rt, cup: eu ? s.euro.cup : null, obj: aimsCheck(s, { res, goals, m }), ach: check(s, { res, sc, my, o, goals, eu }) };
    s.live = 0; s.lv = null; hurt(s, played, r); if (s.au) auto(s); else { const ch = heal(s); if (ch && ch.length) say(s, 'team', `Состав поменялся: вместо выбывших вышли ${ch.map((i) => sn(by(s, i).t)).join(', ')}.`); } return s.last;
  }
  const sn = (t) => { const a = String(t).split(' '); return a.length > 1 ? a.slice(1).join(' ') : a[0]; };
  // оценки за матч и настроение: играет — доволен, сильный сидит — обижается; обещание места проверяется
  function marks(s, played, XI, sc, goals, asT, res, r) {
    const out_ = [], P = power(s).all; s.sq.forEach((p) => { p.tk = Math.max(0, (p.tk || 0) - 1);
      if (played.has(p.i)) { const g = goals.filter((i) => i === p.i).length, a = asT.filter((i) => i === p.i).length, v = cl(6.3 + (r() - 0.45) * 1.3 + (p.r - P) * 0.05 + g * 1.05 + a * 0.6 + (res === 'w' ? 0.45 : res === 'l' ? -0.4 : 0) + (sc[1] === 0 && 'GKDF'.includes(p.p) ? 0.5 : 0) - ('GKDF'.includes(p.p) ? Math.max(0, sc[1] - 1) * 0.2 : 0), 4, 10); p.lr = Math.round(v * 10) / 10; p.gm++; p.rs = Math.round((p.rs + p.lr) * 10) / 10; p.h = cl(p.h + (p.h < 85 ? 3 : 0) + (p.lr >= 8 ? 2 : 0), 0, 100); p.pr = 0; out_.push([p.i, p.lr, g, a]); }
      else { p.h = cl(p.h - (out(p) ? 0 : p.r >= P + 1 ? 4 : p.r >= P - 2 ? 2 : p.h > 55 ? 1 : 0), 0, 100); if (p.pr) { p.pr--; if (!p.pr) { p.h = cl(p.h - 22, 0, 100); say(s, 'mood', `${sn(p.t)} обижен: место в составе ты обещал, а он не играл.`, p.i); } } if (p.h < 30 && !p.sad) { p.sad = 1; say(s, 'mood', `${sn(p.t)} недоволен, что мало играет. Поговори с ним.`, p.i); } }
      if (p.h > 50) p.sad = 0; });
    return out_.sort((a, b) => b[1] - a[1]);
  }
  // травмы и удаления; уставших ломает чаще, база бережёт
  function hurt(s, played, r) {
    s.sq.forEach((p) => { if (p.inj > 0) { p.inj--; if (!p.inj) say(s, 'fit', `${sn(p.t)} вылечился и снова готов играть.`, p.i); } if (p.ban > 0) p.ban--; }); let n = s.sq.filter((p) => p.inj > 0).length;
    s.sq.forEach((p) => { if (!played.has(p.i)) return; if (n < 4 && r() < 0.011 * (p.f < 60 ? 2.6 : p.f < 72 ? 1.5 : 1) * (1 - s.up.ba * 0.18)) { n++; p.inj = 1 + Math.floor(r() * r() * 6); say(s, 'inj', `${sn(p.t)} травмирован: пропустит ${p.inj} ${p.inj === 1 ? 'матч' : p.inj < 5 ? 'матча' : 'матчей'}.`, p.i); } else if (p.p !== 'GK' && r() < 0.005) { p.ban = 1; say(s, 'ban', `${sn(p.t)} удалён и пропустит следующий матч.`, p.i); } });
  }
  // голы других клубов — настоящим игрокам: таблица бомбардиров лиги
  const topCache = {};
  function lgGoals(s, club, n, r) { if (!n) return; const id = club + Object.keys(s.mv).length; const L = topCache[id] || (topCache[id] = keysOf(s, club).map((k) => W.P.get(k)).filter((p) => p.p !== 'GK').sort((a, b) => b.r - a.r).slice(0, 11).map((p) => [p.k, { DF: 1, MF: 3, FW: 8 }[p.p] * (1 + Math.max(0, p.r - 70) * 0.03)])); const sum = L.reduce((a, x) => a + x[1], 0); for (let q = 0; q < n && L.length; q++) { let u = r() * sum, k = L[0][0]; for (const [kk, w] of L) { u -= w; if (u <= 0) { k = kk; break; } } s.ls[k] = (s.ls[k] || 0) + 1; } const K = Object.keys(s.ls); if (K.length > 140) K.filter((k) => s.ls[k] < 2).slice(0, 40).forEach((k) => delete s.ls[k]); }
  function scorers(s, n = 15) { return Object.entries(s.ls || {}).map(([k, g]) => { const p = W.P.get(k); return p && { k, t: p.t, c: clubOf(s, k) || p.c, g }; }).filter(Boolean).concat(s.sq.filter((p) => p.g).map((p) => ({ k: p.k, i: p.i, t: p.t, c: s.club, g: p.g, me: 1 }))).sort((a, b) => b.g - a.g).slice(0, n); }
  function roundNews(s, all, r) { const up = all.filter(([h, a, x, y]) => h !== s.club && a !== s.club && x !== y).map(([h, a, x, y]) => [strength(s, x > y ? a : h) - strength(s, x > y ? h : a), x > y ? h : a, x > y ? a : h, `${Math.max(x, y)}:${Math.min(x, y)}`]).sort((a, b) => b[0] - a[0])[0]; if (up && up[0] >= 5) say(s, 'news', `Сенсация тура: ${up[1]} обыграл ${up[2]}, ${up[3]}.`); else if (s.step % 4 === 0) { const T = table(s); say(s, 'news', `Лидер чемпионата: ${T[0][0]}, ${pts(T[0][1])} очк. Второй: ${T[1][0]}, ${pts(T[1][1])}.`); } }
  // ---------- задачи правления: две на сезон, премия и доверие ----------
  const AIMS = {
    kid: ['Дай шанс молодым', (n) => `${n} выходов в основе игрокам до 21 года`, (s) => 14, (s, c) => s.xi.filter((i) => { const p = by(s, i); return p && year(s) - p.y <= 21; }).length],
    gf: ['Забивай больше', (n) => `${n} голов за сезон`, (s) => Math.round(tours(s) * 1.5), (s, c) => c.goals.length], cup: ['Удиви в кубке', (n) => 'Дойди до полуфинала кубка страны', () => 2, (s, c) => (c.m.k === 'cu' && c.res === 'w' ? 1 : 0)],
    win: ['Радуй своих', (n) => `${n} побед дома`, (s) => Math.max(3, Math.round(tours(s) * 0.24)), (s, c) => (c.m.home && c.res === 'w' ? 1 : 0)], dry: ['Сухая оборона', (n) => `${n} матчей без пропущенных`, (s) => Math.round(tours(s) * 0.25), (s, c) => (s.cal[s.cal.length - 1].sc[1] === 0 ? 1 : 0)],
  };
  function aims(s) { const K = Object.keys(AIMS).sort((a, b) => rnd(s.seed, s.season, a) - rnd(s.seed, s.season, b)).filter((k) => k !== 'cup' || s.cup).slice(0, 2); s.obj = K.map((k) => ({ k, n: 0, of: AIMS[k][2](s) })); }
  function aimsCheck(s, c) { const out_ = []; (s.obj || []).forEach((o) => { if (o.ok) return; o.n = Math.min(o.of, o.n + AIMS[o.k][3](s, c)); if (o.n >= o.of) { o.ok = 1; const $ = nice(inc(s) * 0.06); s.bud += $; s.tru = cl(s.tru + 8, 0, 100); out_.push([o.k, $]); say(s, 'board', `Задача правления выполнена: ${AIMS[o.k][0].toLowerCase()}.`); } }); return out_; }
  // ---------- разговор с игроком: раз в три матча ----------
  function chat(s, id, w) {
    const p = by(s, id); if (!p || p.tk) return null; p.tk = 3; const m = p.lr || 0;
    if (w === 'praise') { if (m >= 7) { p.h = cl(p.h + 12, 0, 100); return [1, 'Приятно, что ты заметил. Буду стараться ещё.']; } p.h = cl(p.h - 4, 0, 100); return [0, 'Да ладно, тренер, я же сам видел, как сыграл.']; }
    if (w === 'push') { if (m && m < 6.7) { p.h = cl(p.h + 4, 0, 100); if (p.r < p.pt) { p.x += 3; grow(p); } return [1, 'Понял. На тренировке отработаю вдвойне.']; } p.h = cl(p.h - 9, 0, 100); return [0, 'Я и так выкладываюсь. Обидно слышать.']; }
    if (w === 'promise') { p.h = cl(p.h + 14, 0, 100); p.pr = 3; return [1, 'Спасибо! Жду своего шанса в ближайших трёх матчах.']; } return null;
  }
  // ---------- контракты: c — последний сезон по контракту ----------
  const renewYears = (s, p) => (ageOf(s, p) > 32 ? 1 : 3), renewCost = (s, p) => nice(valM(s, p) * 0.06 * (p.h < 45 ? 1.6 : p.h > 80 ? 0.8 : 1));
  function renew(s, id) { const p = by(s, id); if (!p || p.ln || p.c > s.season + 1) return null; if (p.h < 25) return 'no'; const $ = renewCost(s, p); if (s.bud < $) return false; s.bud -= $; p.c = Math.max(p.c, s.season) + renewYears(s, p); p.h = cl(p.h + 6, 0, 100); return $; }
  // ---------- просмотр академии: трое летом и трое зимой ----------
  function scoutYouth(s) { const L = []; for (let k = 0; k < 3; k++) { const p = youth(s, ORDER[1 + Math.floor(R() * 3)]); s.sq.pop(); s.nid--; p.r = Math.max(45, p.r + Math.floor(R() * 5) - 1); p.pt = Math.max(p.r + 2, p.pt); L.push({ t: p.t, p: p.p, r: p.r, pt: p.pt, y: p.y - (R() < 0.4 ? 1 : 0) }); } s.yt = L; }
  const youthCost = (s, y) => nice(cost(s, y.r, null, year(s) - y.y) * 0.6 + 10);
  function takeYouth(s, i) { const y = s.yt[i], $ = y && youthCost(s, y); if (!y || s.bud < $ || s.sq.length >= MAX) return null; s.bud -= $; s.yt.splice(i, 1); const p = add(s, { ...y, c: s.season + 3 }); return p; }
  function week(s, r, xi = new Set(s.xi)) { const foc = new Set(s.foc || []), rest = 13 + s.up.ba * 3 + (s.tr === 'fit' ? 6 : 0), out = []; s.sq.forEach((p) => { p.f = cl(Math.round(p.f + (xi.has(p.i) ? rest - 21 - r() * 4 : rest + 6)), 35, 100); if (p.r < p.pt) { p.x += (foc.has(p.i) ? 1.2 : 0) + (xi.has(p.i) ? 1.6 : 0.5) * (s.tr === 'grow' ? 1.7 : 1) * (1 + s.up.ba * 0.2); grow(p, out); } }); return out; }
  function grow(p, out) { if (p.x >= 9 && p.r < p.pt) { p.x -= 9; p.r++; if (out) out.push([p.i, p.r]); } p.x = Math.round(p.x * 10) / 10; }
  function newEvent(s, r) { if (s.evs.length >= D.EVENTS.length) s.evs = []; const L = D.EVENTS.map((_, i) => i).filter((i) => !s.evs.includes(i)); s.ev = L[Math.floor(r() * L.length)]; s.evs.push(s.ev); }
  const evMoney = (s, b) => (b ? Math.sign(b) * nice(Math.abs(b) * inc(s) / tours(s)) : 0); // в данных — доля дохода за тур
  function answer(s, i) { const e = D.EVENTS[s.ev]; if (!e) return null; const x = e[1 + i][1], b = evMoney(s, x.b); if (b < 0 && s.bud + b < 0) return false; s.bud += b; s.mor = cl(s.mor + (x.m || 0), 10, 100); if (x.f) s.sq.forEach((p) => { p.f = cl(p.f + x.f, 35, 100); }); if (x.x) s.sq.forEach((p) => { if (p.r < p.pt) { p.x += x.x; grow(p); } }); s.ev = null; return x; }

  // ---------- таблица ----------
  const pts = (t) => t[1] * 3 + t[2], table = (s) => Object.entries(s.tbl).sort(([a, x], [b, y]) => pts(y) - pts(x) || (y[4] - y[5]) - (x[4] - x[5]) || y[4] - x[4] || W.C.get(b).s0 - W.C.get(a).s0), place = (s) => table(s).findIndex(([id]) => id === s.club) + 1;

  // ---------- переходы ----------
  const open = (s) => s.step <= 2 || s.step === mid(s) || s.step === mid(s) + 1;
  const MAX = 32;
  function ask(s, k) { const p = W.P.get(k), c = clubOf(s, k), top = keysOf(s, c).map((x) => W.P.get(x).r).sort((a, b) => b - a), key = p.r >= (top[2] || 0) ? 1.35 : p.r >= (top[10] || 0) ? 1.12 : 1; return nice(valW(s, p) * key); }
  const reach = (s) => power(s).all + 5 + cl(Math.round((s.rep - W.C.get(s.club).s0) / 3), 0, 3) + (s.euro ? 1 : 0);
  const wants = (s, p) => nowR(s, p) <= reach(s) + (ageOf(s, p) > 31 ? 2 : 0); // слишком сильный в слабый клуб не пойдёт
  const fav = (s, k) => { const i = s.fav.indexOf(k); if (i >= 0) s.fav.splice(i, 1); else { s.fav.unshift(k); s.fav.length = Math.min(s.fav.length, 40); } return i < 0; };
  const free = (s, p) => clubOf(s, p.k) && clubOf(s, p.k) !== s.club && ageOf(s, p) < 38 && !p.ln;
  function search(s, q = {}, n = 40) { const t = (q.t || '').toLowerCase(), out = []; W.P.forEach((p) => { if (q.p && p.p !== q.p) return; if (t && !p.t.toLowerCase().includes(t) && !String(clubOf(s, p.k)).toLowerCase().includes(t)) return; if (q.lg && (W.C.get(clubOf(s, p.k)) || {}).lg !== q.lg) return; if (!free(s, p)) return; if (q.a) { const a = ageOf(s, p); if (q.a === 'y' ? a > 21 : q.a === 'm' ? a < 22 || a > 29 : a < 30) return; } if (!t && !wants(s, p)) return; out.push([nowR(s, p), p]); }); out.sort(q.s === 'y' ? (a, b) => (b[1].y || 0) - (a[1].y || 0) || b[0] - a[0] : q.s === 'p' ? (a, b) => potOf(b[1].k, b[1].r, 2026 - (b[1].y || 2001)) - potOf(a[1].k, a[1].r, 2026 - (a[1].y || 2001)) || b[0] - a[0] : (a, b) => b[0] - a[0]); const L = []; for (const [, p] of out) { if (L.length >= n) break; const $ = ask(s, p.k); if (!t && q.can !== false && $ > s.bud) continue; L.push({ p, $ }); } return L; }
  let sc0 = '', sc1 = []; // советы пересчитываем только когда что-то изменилось
  function scout(s) { const key = [s.seed, s.season, s.step, s.bud, s.fm, s.sq.length, Object.keys(s.no).length, s.club].join(); if (key !== sc0) { sc1 = advise(s); sc0 = key; } return sc1; }
  function advise(s) { const cur = (l) => { const a = s.sq.filter((p) => p.p === l).map((p) => p.r).sort((x, y) => y - x), n = l === 'GK' ? 1 : FORMS[s.fm][ORDER.indexOf(l) - 1]; return a[n - 1] || 45; }, w = `${s.season}.${s.step > 4 ? 2 : 1}`, out = []; ORDER.map((l) => [l, cur(l)]).sort((a, b) => a[1] - b[1]).forEach(([l, c], i) => { const L = search(s, { p: l }, 250).filter((x) => nowR(s, x.p) > c - 1).map((x) => [nowR(s, x.p) + (ageOf(s, x.p) < 24 ? 2.5 : -Math.max(0, ageOf(s, x.p) - 29) * 0.8) - 3 * x.$ / Math.max(1, s.bud) + rnd(s.seed, w, x.p.k) * 3, x]).sort((a, b) => b[0] - a[0]); out.push(...L.slice(0, i < 2 ? 3 : 2).map((x) => x[1])); }); return out; }
  // haggle: просим скидку 15% — клуб либо согласится, либо до конца окна больше не уступит
  function buy(s, k, haggle, r = R) { const p = W.P.get(k); if (!p || !open(s) || s.sq.length >= MAX || !free(s, p) || !wants(s, p)) return null; let $ = ask(s, k); if (haggle) { if (s.no[k]) return 'no'; if (r() > 0.42) { s.no[k] = 1; return 'no'; } $ = nice($ * 0.85); } if (s.bud < $) return null; s.bud -= $; s.mv[k] = s.club; s.cnt.max = Math.max(s.cnt.max || 0, $); s.cnt.buy = (s.cnt.buy || 0) + 1; const R0 = nowR(s, p), q = add(s, { k, t: p.t, p: p.p, r: R0, pt: Math.max(R0, potOf(k, p.r, 2026 - (p.y || 2001))), y: p.y || 2001, c: s.season + 3 }); q.h = 80; s.fav = s.fav.filter((x) => x !== k); say(s, 'market', `${p.t} теперь у нас. Цена: ${$ >= 1000 ? (Math.round($ / 100) / 10 + ' млн €').replace('.', ',') : $ + ' тыс. €'}.`, q.i); if (s.au) auto(s); return { p: q, $ }; }
  const minL = { GK: 1, DF: 5, MF: 5, FW: 3 };
  const canSell = (s, p) => open(s) && !p.ln && s.sq.length > 17 && s.sq.filter((q) => q.p === p.p).length > minL[p.p];
  const sellPrice = (s, p) => nice(valM(s, p) * 0.85);
  function gone(s, p, to) { s.sq = s.sq.filter((q) => q !== p); if (p.k) s.mv[p.k] = to || ''; if (s.duo) s.duo = s.duo.filter((i) => i !== p.i); if (s.foc) s.foc = s.foc.filter((i) => i !== p.i); if (s.cap === p.i) s.cap = (s.sq.slice().sort((a, b) => b.r - a.r)[0] || {}).i || 0; if (s.au) auto(s); else heal(s); }
  function sell(s, id) { const p = by(s, id); if (!p || !canSell(s, p)) return null; const v = sellPrice(s, p), L = Object.values(W.L).flat().filter((c) => c !== s.club).sort((a, b) => Math.abs(W.C.get(a).s0 - p.r) - Math.abs(W.C.get(b).s0 - p.r)), to = L[Math.floor(R() * 5)]; s.bud += v; gone(s, p, to); return { $: v, to }; }
  function newBid(s, r) { const T = s.sq.filter((p) => p.tl && canSell(s, p)), L = T.length ? T : s.sq.filter((p) => canSell(s, p) && p.r >= power(s).all - 3); if (!L.length) return; const p = L[Math.floor(r() * L.length)], C = Object.values(W.L).flat().filter((c) => c !== s.club && W.C.get(c).s0 >= p.r - 3 && W.C.get(c).s0 <= p.r + 6); if (!C.length) return; s.bid = { i: p.i, c: C[Math.floor(r() * C.length)], $: nice(valM(s, p) * (0.95 + r() * 0.45)) }; }
  function reply(s, yes) { const b = s.bid, p = b && by(s, b.i); s.bid = null; if (!p) return null; if (!yes) { s.mor = cl(s.mor + 2, 10, 100); if (p.r >= power(s).all && R() < 0.3) { p.h = cl(p.h - 10, 0, 100); say(s, 'mood', `${sn(p.t)} хотел перейти в ${b.c} и расстроен отказом.`, p.i); } return null; } s.bud += b.$; s.cnt.sold = Math.max(s.cnt.sold || 0, b.$); gone(s, p, b.c); return b; }

  // ---------- клуб ----------
  const UP = { st: ['Стадион', 'Доход клуба +15%'], ba: ['База', 'Быстрее отдыхают и растут'], ac: ['Академия', 'Сильнее воспитанники'] }, UPK = [0.35, 0.8, 1.6];
  const upCost = (s, k) => (s.up[k] < 3 ? nice(income(s.club) * UPK[s.up[k]]) : 0);
  function upgrade(s, k) { const c = upCost(s, k); if (!c || s.bud < c) return false; s.bud -= c; s.up[k]++; return true; }

  // ---------- достижения: премия — доля дохода клуба за сезон, плюс репутация ----------
  const ACH = [
    ['w1', 'Первая победа', 'Выиграй матч', 0.02, (s) => s.cnt.w > 0], ['run', 'Не остановить', '5 побед подряд', 0.05, (s) => s.cnt.run >= 5], ['up', 'Гроза фаворитов', 'Обыграй соперника сильнее на 5', 0.05, (s, c) => c.res === 'w' && c.o && c.o.r - c.my >= 5],
    ['big', 'Разгром', 'Выиграй с разницей в 4 гола', 0.03, (s, c) => c.sc && c.sc[0] - c.sc[1] >= 4], ['kid', 'Свой парень', 'Воспитанник академии забил', 0.04, (s, c) => (c.goals || []).some((i) => (by(s, i) || { k: 1 }).k === undefined)], ['w50', 'Полсотни', '50 побед', 0.1, (s) => s.cnt.w >= 50],
    ['buy', 'Рекорд клуба', 'Купи игрока за десятую часть состава', 0.03, (s) => (s.cnt.max || 0) >= W.C.get(s.club).w * 0.1], ['sold', 'Выгодная сделка', 'Продай игрока по заявке другого клуба', 0.03, (s) => s.cnt.sold > 0], ['eu', 'Привет, Европа', 'Выиграй матч еврокубка', 0.05, (s, c) => c.eu && c.res === 'w'],
    ['base', 'Большая стройка', 'Прокачай стадион, базу или академию до конца', 0.08, (s) => Object.values(s.up).some((x) => x > 2)], ['ch', 'Чемпион', 'Выиграй чемпионат', 0.15, (s) => s.cups.some((c) => c[0] === 'ch')], ['ec', 'Еврокубок', 'Выиграй любой еврокубок', 0.15, (s) => s.cups.some((c) => EURO[c[0]])],
    ['cu', 'Кубок страны', 'Выиграй кубок страны', 0.08, (s) => s.cups.some((c) => c[0] === 'cu')], ['tre', 'Требл', 'Чемпионат, кубок и еврокубок за один сезон', 0.3, (s) => s.cups.some((c) => c[0] === 'ch' && s.cups.some((x) => x[0] === 'cu' && x[1] === c[1]) && s.cups.some((x) => EURO[x[0]] && x[1] === c[1]))],
    ['lch', 'Король Европы', 'Выиграй Лигу чемпионов', 0.25, (s) => s.cups.some((c) => c[0] === 'lch')], ['two', 'Две страны', 'Стань чемпионом в двух лигах', 0.2, (s) => new Set(s.cups.filter((c) => c[0] === 'ch').map((c) => (W.C.get(c[2]) || {}).lg)).size > 1], ['ten', 'Старожил', 'Проведи 10 сезонов', 0.1, (s) => s.season > 10],
  ];
  function check(s, c = {}) { const out = []; ACH.forEach(([id, , , k, f]) => { if (!s.ach[id] && f(s, c)) { const $ = nice(inc(s) * k); s.ach[id] = s.season; s.bud += $; s.rep += 0.5; out.push([id, $]); } }); return out; }

  // ---------- конец сезона ----------
  const done = (s) => !next(s);
  function summary(s) {
    const n = clubs(s).length, p = place(s), g = s.goal, down = p > n - 2, champ = p === 1, d = champ ? 30 : p <= g ? 20 : -8 * (p - g), tru = cl(s.tru + Math.max(-45, d) + (down ? -30 : 0), 0, 100), I = inc(s);
    return { p, g, ok: p <= g, eu: euroFor(lgOf(s), p), down, champ, tru, fired: tru <= 0, prize: nice(I * 0.45 * (n + 1 - p) / n + (p <= g ? I * 0.25 : 0)), top: s.sq.slice().sort((a, b) => b.g - a.g)[0], loans: s.sq.filter((q) => q.ln), exp: s.sq.filter((q) => !q.ln && q.c <= s.season && !retire(s, q)), old: s.sq.filter((q) => retire(s, q)), rep: s.rep + cl((rank(s.club) - p) * 0.35, -3, 3) + (champ ? 2 : 0) };
  }
  const retire = (s, q) => year(s) + 1 - q.y > (q.p === 'GK' ? 40 : 37);
  // предложения работы: клубы под репутацию тренера; уволенному — послабее
  function offers(s) { const m = summary(s), rep = m.rep - (m.fired ? 5 : 0), cur = W.C.get(s.club).s0, L = Object.values(W.L).flat().filter((c) => c !== s.club && W.C.get(c).s0 <= rep + 2 && (m.fired || W.C.get(c).s0 > cur + 1)), F = m.fired && L.length < 3 ? Object.values(W.L).flat().filter((c) => c !== s.club).sort((a, b) => W.C.get(a).s0 - W.C.get(b).s0).slice(0, 8) : L; if (!m.fired && !m.ok) return []; return F.map((c) => [Math.abs(W.C.get(c).s0 - rep) + rnd(s.seed, s.season, 'job', c) * 5, c]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]); }
  function nextSeason(s, job) {
    const m = summary(s); if (m.champ) s.cups.push(['ch', s.season, s.club]); s.rep = Math.round(m.rep * 10) / 10; s.tru = Math.max(m.tru, m.fired ? 60 : 1); const ach = check(s), born = [];
    s.hist.push([s.season, m.p, s.club, s.euro ? s.euro.cup : 0, s.euro ? (s.euro.won ? 5 : s.euro.stage) : 0]); if (s.hist.length > 15) s.hist.shift();
    s.bud += m.prize; if (m.down) s.bud = nice(s.bud * 0.6); const left = [], ren = [];
    // контракты: помощник сам продлевает нужных, если хватает денег и игрок не против; остальные уходят бесплатно
    if (!job) m.exp.sort((a, b) => b.r - a.r).forEach((p) => { if (s.ac !== 0 && s.bud * 0.7 > renewCost(s, p) && renew(s, p.i) > 0) ren.push(p.t); else { left.push(p.t); if (p.k) s.mv[p.k] = ''; s.sq = s.sq.filter((q) => q !== p); } });
    s.season++; s.foc = [];
    if (job) { enter(s, job); draw(s, euroFor(lgOf(s), Math.max(1, rank(job)))); check(s); aims(s); s.msg = []; say(s, 'board', `Добро пожаловать в ${job}! Цель на сезон: ${s.goal}-е место или выше.`); return { born, ach, prize: 0, left: [], ren: [] }; }
    s.sq.filter((p) => p.ln).forEach((p) => { if (p.k) s.mv[p.k] = ''; }); s.sq = s.sq.filter((p) => !p.ln && !(year(s) - p.y > (p.p === 'GK' ? 40 : 37)));
    s.sq.forEach((p) => { const a = year(s) - p.y - (p.p === 'GK' ? 3 : 0); p.f = 100; p.g = 0; p.a = 0; p.gm = 0; p.rs = 0; p.lr = 0; p.h = cl(Math.round((p.h + 70) / 2), 0, 100); if (a > 33) p.r -= 2; else if (a > 30) p.r -= 1; if (a > 24) p.pt = Math.min(p.pt, Math.max(p.r, p.pt - 1)); });
    const weak = () => ORDER.map((l) => [l, s.sq.filter((q) => q.p === l).length / need[l]]).sort((x, y) => x[1] - y[1])[0][0];
    for (let k = 0; k < 2; k++) born.push(youth(s, weak()).t); ORDER.forEach((l) => { while (s.sq.filter((q) => q.p === l).length < need[l]) youth(s, l); });
    const goal = cl(Math.min(goalOf(s.club), m.p + 1), 1, 99); fresh(s); s.mor = 62; s.goal = goal; draw(s, m.eu); auto(s); aims(s); s.sq.some((p) => p.i === s.cap) || (s.cap = s.xi[1]); say(s, 'board', `Сезон ${s.season}. Правление ждёт ${s.goal}-е место или выше.`); if (left.length) say(s, 'contract', `Ушли по окончании контракта: ${left.map(sn).join(', ')}.`); if (ren.length) say(s, 'contract', `Помощник продлил контракты: ${ren.map(sn).join(', ')}.`); say(s, 'kid', `Из академии поднялись: ${born.map(sn).join(', ')}.`); return { born, ach, prize: m.prize, left, ren };
  }
  return { fix, say, sub, talk, TALKS, chat, renew, renewCost, renewYears, takeYouth, youthCost, scorers, calendar, AIMS, CUPST, fav, out, sn, potOf, usual, W, setWorld, create, next, opp, live, tick, finish, power, auto, heal, swap, setForm, slots, by, eff, table, place, pts, open, mid, tours, clubs, lgOf, rank, search, scout, ask, wants, reach, buy, sell, sellPrice, canSell, valM, valW, nowR, ageOf, clubOf, keysOf, reply, UP, upCost, upgrade, answer, evMoney, done, summary, offers, nextSeason, tacK, BEATS, TAC, FORMS, EURO, STAGES, euroFor, goalOf, startBud, income, inc, strength, pairs, ACH, nice, model, MAX, hash };
})(typeof CAREER !== 'undefined' ? CAREER : require('./careerdata.js'));
if (typeof module !== 'undefined') module.exports = CareerEng;
