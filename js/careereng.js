// Карьера тренера: правила без экранов (проверяются в tests/career-mode.test.js). Сезон — 15 туров (каждый с каждым один раз),
// между ними матчи еврокубка на вылет. Деньги — тысячи € карьеры, с монетами игры не связаны.
'use strict';
const CareerEng = ((D) => {
  const LINES = { GK: 1, DF: 4, MF: 3, FW: 3 }, ORDER = ['GK', 'DF', 'MF', 'FW'];
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
  const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mix = (a, b) => { const r = rng((a * 7919 + b * 104729) | 0); r(); return r; };
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const TOURS = 15, EURO_AFTER = [1, 4, 7, 10, 13]; // тур еврокубка — после этих туров лиги (с нуля)
  const EURO = { lch: { t: 'Лига чемпионов', s: 'ЛЧ', from: 74, to: 87 }, le: { t: 'Лига Европы', s: 'ЛЕ', from: 70, to: 81 }, lk: { t: 'Лига конференций', s: 'ЛК', from: 66, to: 77 } };
  const STAGES = ['1/16 финала', '1/8 финала', 'Четвертьфинал', 'Полуфинал', 'Финал'];
  const euroFor = (place) => (place === 1 ? 'lch' : place === 2 ? 'le' : place <= 4 ? 'lk' : null);

  function create(club) {
    const st = D.START[club];
    const s = { v: 1, club, season: 1, step: 0, seed: Math.floor(R() * 1e9), bud: st.bud, mor: 60, tr: 'fit', tac: 'c', au: 1, up: { st: 0, ba: 0, ac: 0 }, nid: 1, sq: [], xi: [], tbl: {}, form: [], euro: null, ev: null, last: null, live: 0, hist: [], mk: null, evs: [] };
    D.SQUADS[club].forEach(([n, name, p, r, pt, ln]) => s.sq.push({ i: s.nid++, n, t: name, p, r, pt, f: 100, x: 0, g: 0, ln: ln ? 1 : 0 }));
    newTable(s); auto(s); market(s); return s;
  }
  function newTable(s) { s.tbl = {}; Object.keys(D.CLUBS).forEach((id) => { s.tbl[id] = [0, 0, 0, 0, 0, 0]; }); } // игры, В, Н, П, забито, пропущено
  const by = (s, id) => s.sq.find((p) => p.i === id);
  const eff = (p) => p.r - (p.f < 80 ? (80 - p.f) * 0.12 : 0); // уставший играет хуже
  // состав: 11 мест по линиям 4-3-3
  const SLOTS = ORDER.flatMap((l) => Array(LINES[l]).fill(l));
  function auto(s) { const used = new Set(); s.xi = SLOTS.map((l) => { const p = s.sq.filter((q) => q.p === l && !used.has(q.i)).sort((a, b) => eff(b) - eff(a))[0] || s.sq.filter((q) => !used.has(q.i) && q.p !== 'GK').sort((a, b) => eff(b) - eff(a))[0]; if (p) used.add(p.i); return p ? p.i : 0; }); return s.xi; }
  function heal(s) { s.xi = s.xi.map((id) => (by(s, id) ? id : 0)); if (s.xi.length !== 11 || s.xi.includes(0)) auto(s); }
  function swap(s, i, id) { const j = s.xi.indexOf(id); if (j >= 0) s.xi[j] = s.xi[i]; s.xi[i] = id; }
  function power(s) {
    const g = { GK: [], DF: [], MF: [], FW: [] }; s.xi.forEach((id, i) => { const p = by(s, id); if (p) g[SLOTS[i]].push(eff(p) - (p.p === SLOTS[i] ? 0 : 6)); });
    const a = (l) => (g[l].length ? g[l].reduce((x, y) => x + y, 0) / g[l].length : 45), k = (s.mor - 60) * 0.03;
    const att = a('FW') * 0.55 + a('MF') * 0.45 + k, def = a('DF') * 0.5 + a('GK') * 0.25 + a('MF') * 0.25 + k;
    return { att, def, all: Math.round(s.xi.reduce((x, id) => x + (by(s, id) ? by(s, id).r : 45), 0) / 11), fit: Math.round(s.xi.reduce((x, id) => x + (by(s, id) ? by(s, id).f : 0), 0) / 11) };
  }

  // ---------- календарь ----------
  function pairs(s, round) { // круговая таблица: 16 клубов, 15 туров
    const ids = shuffle(Object.keys(D.CLUBS), mix(s.seed, s.season)), n = ids.length, rot = ids.slice(1), k = round % (n - 1), a = [ids[0], ...rot.slice(k), ...rot.slice(0, k)], out = [];
    for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; out.push((round + i) % 2 ? [x, y] : [y, x]); } return out;
  }
  // следующий матч: лига по порядку туров, еврокубок — после своих туров, пока не вылетели
  function next(s) {
    const r = s.step; // сыграно туров лиги
    if (s.euro && !s.euro.out && !s.euro.won) { const e = s.euro.stage; if (r > EURO_AFTER[e]) return { k: 'eu', e, id: s.euro.path[e], home: e < 4 ? mix(s.seed + e, s.season)() < 0.5 : true, final: e === 4 }; }
    if (r >= TOURS) return null;
    const m = pairs(s, r).find((p) => p.includes(s.club)), home = m[0] === s.club;
    return { k: 'lg', r, id: home ? m[1] : m[0], home };
  }
  // соперник: клуб лиги или еврокубка → { t, r, style, cols }
  function opp(s, m) {
    const c = D.CLUBS[m.id], r = mix(s.seed + s.step * 31 + (m.k === 'eu' ? 500 + m.e : 0), s.season);
    if (c) { const drift = Math.round((mix(s.seed + m.id.charCodeAt(0) * 9 + m.id.charCodeAt(2), s.season)() - 0.5) * 3); return { id: m.id, t: c[0], ab: c[1], r: c[3] + drift + Math.min(3, s.season - 1), usual: c[7], real: r() < 0.7 ? c[7] : 'pkc'[Math.floor(r() * 3)], c1: c[4], c2: c[5], ink: c[6] }; }
    const u = 'pkc'[Math.floor(r() * 3)]; return { id: m.id, t: s.euro.names[m.e], eu: 1, r: s.euro.rs[m.e], usual: u, real: r() < 0.7 ? u : 'pkc'[Math.floor(r() * 3)], c1: '#26334f', c2: '#8fa3c8', ink: '#fff' };
  }
  // ---------- матч ----------
  // контратака бьёт прессинг, прессинг бьёт контроль, контроль бьёт контратаку
  const BEATS = { c: 'p', p: 'k', k: 'c' }, TAC = { p: 'Прессинг', k: 'Контроль', c: 'Контратака' };
  const tacK = (me, he) => (BEATS[me] === he ? 1.28 : BEATS[he] === me ? 0.8 : 1);
  function rates(s, o, home, tac) { // ожидаемые голы за матч
    const p = power(s), k = tacK(tac, o.real), tr = s.tr === 'att' ? 1.08 : 1, td = s.tr === 'def' ? 0.92 : 1;
    return [cl(1.3 * Math.exp((p.att - o.r) / 8) * k * tr * (home ? 1.12 : 0.95), 0.15, 5), cl(1.3 * Math.exp((o.r - p.def) / 8) / k * td * (home ? 0.92 : 1.08), 0.15, 5)];
  }
  // матч идёт отрезками по 5 минут; команда тренера меняет следующие отрезки. boost: go — вперёд, hold — держим счёт
  function live(s, m, o) { return { min: 0, sc: [0, 0], tac: s.tac, subs: 0, call: null, left: 0, calls: 2, ev: [], home: m.home, cards: 0 }; }
  function tick(s, L, o, r = R) {
    if (L.min >= 90) return [];
    const [a, b] = rates(s, o, L.home, L.tac), go = L.left > 0 ? L.call : null, fresh = L.subs ? 1.1 : 1, late = L.min >= 60 ? fresh : 1;
    const ka = (go === 'go' ? 1.7 : go === 'hold' ? 0.5 : 1) * late, kb = (go === 'go' ? 1.35 : go === 'hold' ? 0.45 : 1) / late, out = [];
    L.min += 5; if (L.left > 0) L.left--;
    const mn = () => cl(L.min - Math.floor(r() * 5), 1, 90), one = (side, l) => { const x = r(); if (x < l * 0.95) { L.sc[side]++; const sco = side ? null : scorer(s, r); out.push({ k: 'goal', side, min: mn(), who: sco }); } else if (x < l * 2.6) out.push({ k: r() < 0.5 ? 'save' : 'miss', side, min: mn(), who: side ? null : scorer(s, r) }); };
    one(0, a * ka / 18); one(1, b * kb / 18); out.sort((x, y) => x.min - y.min); L.ev.push(...out); return out;
  }
  function scorer(s, r) { const w = []; s.xi.forEach((id, i) => { const p = by(s, id), k = { GK: 0, DF: 1, MF: 3, FW: 7 }[SLOTS[i]]; if (p) for (let q = 0; q < k; q++) w.push(id); }); return w[Math.floor(r() * w.length)] || 0; }
  const pois = (l, r) => { let k = 0, p = Math.exp(-l), q = p, u = r(); while (u > q && k < 8) { k++; p *= l / k; q += p; } return k; };
  // результат матча → таблица, деньги, свежесть, опыт, следующая неделя. sc = [мы, они]; goals — id наших авторов
  function finish(s, m, o, sc, goals = [], how = 'sim', r = R) {
    let res = sc[0] > sc[1] ? 'w' : sc[0] === sc[1] ? 'd' : 'l', pen = null;
    const eu = m.k === 'eu'; if (eu && res === 'd') { const win = r() < cl(0.5 + (power(s).all - o.r) * 0.01, 0.35, 0.65); pen = win ? [5, 4] : [4, 5]; res = win ? 'w' : 'l'; }
    const place0 = place(s); let inc = 0; const L = [];
    const add = (t, n) => { if (n) { inc += n; L.push([t, n]); } };
    if (m.home) add('Билеты', 80 + s.up.st * 50 + (eu ? 80 : 0)); add('ТВ и спонсоры', 60);
    if (res === 'w') add('Премия за победу', eu ? { lch: 900, le: 500, lk: 300 }[s.euro.cup] : 110); else if (res === 'd') add('Премия за ничью', 30);
    if (eu) { if (res === 'w') { if (m.e === 4) { s.euro.won = 1; add(`${EURO[s.euro.cup].t}: трофей`, { lch: 6000, le: 3000, lk: 1800 }[s.euro.cup]); } else s.euro.stage++; } else s.euro.out = 1; }
    s.bud += inc; s.mor = cl(Math.round(s.mor + (res === 'w' ? 7 : res === 'd' ? 0 : -6) + (60 - s.mor) * 0.06), 10, 100);
    goals.forEach((id) => { const p = by(s, id); if (p) p.g = (p.g || 0) + 1; });
    const grew = week(s, r);
    if (!eu) {
      s.form.push(res); if (s.form.length > 5) s.form.shift();
      const put = (id, x, y) => { const t = s.tbl[id]; t[0]++; t[x > y ? 1 : x === y ? 2 : 3]++; t[4] += x; t[5] += y; };
      const all = []; pairs(s, m.r).forEach(([h, a]) => { let x, y; if (h === s.club || a === s.club) { [x, y] = h === s.club ? sc : [sc[1], sc[0]]; } else { const d = strength(s, h) - strength(s, a); x = pois(1.45 * Math.exp(d / 13), r); y = pois(1.15 * Math.exp(-d / 13), r); } put(h, x, y); put(a, y, x); all.push([h, a, x, y]); });
      s.res = all; s.step++;
      if (s.step === 7) market(s); // зимнее окно
      if (s.step % 2 === 0 && s.step < TOURS) newEvent(s, r);
    }
    s.last = { k: m.k, e: m.e, r: m.r, id: o.id, t: o.t, home: m.home, sc: sc.slice(), res, pen, inc, L, p0: place0, p1: place(s), grew, how, goals: goals.slice(0, 8), cup: eu ? s.euro.cup : null };
    s.live = 0; if (s.au) auto(s); return s.last;
  }
  const strength = (s, id) => (id === s.club ? power(s).all : D.CLUBS[id][3] + Math.round((mix(s.seed + id.charCodeAt(0) * 9 + id.charCodeAt(2), s.season)() - 0.5) * 3) + Math.min(3, s.season - 1));
  // неделя: игравшие устали, остальные отдохнули; молодые растут
  function week(s, r) {
    const inXi = new Set(s.xi), rest = 13 + s.up.ba * 3 + (s.tr === 'fit' ? 6 : 0), grew = [];
    s.sq.forEach((p) => {
      p.f = cl(Math.round(p.f + (inXi.has(p.i) ? rest - 21 - r() * 4 : rest + 6)), 35, 100);
      if (p.r < p.pt) { p.x += (inXi.has(p.i) ? 1.6 : 0.5) * (s.tr === 'grow' ? 1.7 : 1) * (1 + s.up.ba * 0.2); grow(s, p, grew); }
    }); return grew;
  }
  function grow(s, p, out) { const need = 9; if (p.x >= need && p.r < p.pt) { p.x -= need; p.r++; out && out.push([p.i, p.r]); } }
  function newEvent(s, r) { if (s.evs.length >= D.EVENTS.length) s.evs = []; const L = D.EVENTS.map((_, i) => i).filter((i) => !s.evs.includes(i)); s.ev = L[Math.floor(r() * L.length)]; s.evs.push(s.ev); }
  function answer(s, i) { const e = D.EVENTS[s.ev]; if (!e) return null; const x = e[1 + i][1]; if (x.b && x.b < 0 && s.bud + x.b < 0) return false; s.bud += x.b || 0; s.mor = cl(s.mor + (x.m || 0), 10, 100); if (x.f) s.sq.forEach((p) => { p.f = cl(p.f + x.f, 35, 100); }); if (x.x) s.sq.forEach((p) => { if (p.r < p.pt) { p.x += x.x; grow(s, p); } }); s.ev = null; return x; }

  // ---------- таблица ----------
  const pts = (t) => t[1] * 3 + t[2];
  const table = (s) => Object.entries(s.tbl).sort(([a, x], [b, y]) => pts(y) - pts(x) || (y[4] - y[5]) - (x[4] - x[5]) || y[4] - x[4] || (a < b ? -1 : 1));
  const place = (s) => table(s).findIndex(([id]) => id === s.club) + 1;
  const goal = (s) => D.GOALS[Math.min(D.GOALS.length, s.season) - 1];

  // ---------- рынок: окно летом (до 3-го тура) и зимой (после 7-го и 8-го) ----------
  const open = (s) => s.step <= 2 || s.step === 7 || s.step === 8;
  const price = (r, pt = r) => Math.round((60 * Math.exp((r - 55) * 0.19) + Math.max(0, pt - r) * 22) / 10) * 10; // 60 → 160, 65 → 400, 70 → 1040, 75 → 2700
  let POOL = null; // [id, имя, рейтинг, линия, клуб, нация, год]
  const setPool = (p) => { POOL = p; };
  function market(s) {
    if (!POOL) { s.mk = { list: [], win: `${s.season}.${s.step > 5 ? 2 : 1}`, need: 1 }; return; }
    const r = mix(s.seed + s.step * 77, s.season), avg = power(s).all, own = new Set(s.sq.map((p) => p.src).filter(Boolean)), list = [];
    const lo = avg - 1, hi = Math.min(82, avg + 6);
    ['GK', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW'].forEach((l, k) => { const ua = k % 2 === 0, L = POOL.filter((q) => q[3] === l && q[2] >= lo && q[2] <= hi && !own.has(q[0]) && (!ua || q[5] === 'Украина')), M = L.length ? L : POOL.filter((q) => q[3] === l && q[2] >= lo && q[2] <= hi && !own.has(q[0])); if (!M.length) return; const q = M[Math.floor(r() * M.length)]; own.add(q[0]); const pt = Math.min(80, q[2] + (q[6] >= 2004 ? 7 : q[6] >= 2001 ? 4 : q[6] >= 1998 ? 2 : 0)); list.push({ s: q[0], t: q[1], r: q[2], p: q[3], c: q[4], na: q[5], y: q[6], pt, $: Math.round(price(q[2], pt) * (0.9 + r() * 0.35) / 10) * 10 }); });
    s.mk = { list, win: `${s.season}.${s.step > 5 ? 2 : 1}` };
  }
  function buy(s, i) { const q = s.mk.list[i]; if (!q || !open(s) || s.bud < q.$ || s.sq.length >= 32) return false; s.bud -= q.$; s.mk.list.splice(i, 1); const p = { i: s.nid++, n: freeNum(s), t: q.t, p: q.p, r: q.r, pt: q.pt, f: 100, x: 0, g: 0, ln: 0, src: q.s }; s.sq.push(p); return p; }
  const freeNum = (s) => { for (let n = 2; n < 100; n++) if (!s.sq.some((p) => p.n === n)) return n; return 99; };
  const sellPrice = (p) => Math.round(price(p.r, p.pt) * 0.8 / 10) * 10;
  function canSell(s, p) { return open(s) && !p.ln && s.sq.length > 18 && s.sq.filter((q) => q.p === p.p).length > LINES[p.p] + (p.p === 'GK' ? 0 : 1); }
  function sell(s, id) { const p = by(s, id); if (!p || !canSell(s, p)) return 0; const v = sellPrice(p); s.bud += v; s.sq = s.sq.filter((q) => q !== p); heal(s); return v; }

  // ---------- клуб ----------
  const UP = { st: ['Стадион', 'Больше денег с домашних матчей', [600, 1500, 3500]], ba: ['База', 'Быстрее отдыхают и растут', [500, 1300, 3000]], ac: ['Академия', 'Каждый сезон — сильнее воспитанники', [400, 1100, 2600]] };
  const upCost = (s, k) => UP[k][2][s.up[k]] || 0;
  function upgrade(s, k) { const c = upCost(s, k); if (!c || s.bud < c) return false; s.bud -= c; s.up[k]++; return true; }

  // ---------- конец сезона ----------
  const done = (s) => !next(s);
  function summary(s) { const p = place(s), g = goal(s), eu = euroFor(p); return { p, g, ok: p <= g, eu, down: p >= 15, champ: p === 1, prize: Math.round((17 - p) * 150 + (p <= g ? 700 : 0)), top: s.sq.slice().sort((a, b) => (b.g || 0) - (a.g || 0))[0], loans: s.sq.filter((q) => q.ln) }; }
  // euroClubs — [{t, r}] настоящие клубы из базы карточек, по возрастанию силы подбираются в сетку
  function nextSeason(s, euroClubs = []) {
    const m = summary(s), r = R; s.hist.push([s.season, m.p, s.euro ? [s.euro.cup, s.euro.won ? 5 : s.euro.stage] : 0]); if (s.hist.length > 12) s.hist.shift();
    s.bud += m.prize; if (m.down) s.bud = Math.round(s.bud * 0.6);
    s.sq = s.sq.filter((p) => !p.ln); s.sq.forEach((p) => { p.f = 100; p.g = 0; });
    const mk = (l, r0, pt) => { const [a, b] = D.YOUTH; let t; do { t = `${a[Math.floor(r() * a.length)]} ${b[Math.floor(r() * b.length)]}`; } while (s.sq.some((q) => q.t === t)); s.sq.push({ i: s.nid++, n: freeNum(s), t, p: l, r: r0, pt, f: 100, x: 0, g: 0, ln: 0, y: 1 }); };
    const line = () => { const c = ORDER.map((l) => [l, s.sq.filter((q) => q.p === l).length / (LINES[l] * 2)]).sort((x, y) => x[1] - y[1]); return c[0][0]; };
    const born = []; for (let k = 0; k < 2 + (s.up.ac > 1 ? 1 : 0); k++) { const l = line(); mk(l, 56 + s.up.ac * 2 + Math.floor(r() * 3), 66 + s.up.ac * 3 + Math.floor(r() * 5)); born.push(s.sq[s.sq.length - 1].t); }
    while (s.sq.length < 20 || ORDER.some((l) => s.sq.filter((q) => q.p === l).length < LINES[l] + 1)) mk(line(), 55 + s.up.ac * 2, 65 + s.up.ac * 2);
    s.season++; s.step = 0; s.form = []; s.ev = null; s.last = null; s.res = null; s.mor = 62; s.euro = null;
    if (m.eu) { const E = EURO[m.eu], used = new Set(), names = [], rs = []; for (let k = 0; k < 5; k++) { const want = E.from + (E.to - E.from) * (k / 4), L = euroClubs.filter((c) => !used.has(c.t)).sort((a, b) => Math.abs(a.r - want) - Math.abs(b.r - want)).slice(0, 6), c = L[Math.floor(r() * L.length)] || { t: `Клуб Европы ${k + 1}`, r: Math.round(want) }; used.add(c.t); names.push(c.t); rs.push(c.r); } s.euro = { cup: m.eu, stage: 0, out: 0, won: 0, names, rs, path: names.map((_, k) => 'eu' + k) }; }
    newTable(s); auto(s); market(s); return { born, prize: m.prize };
  }
  return { create, next, opp, live, tick, finish, power, auto, heal, swap, by, eff, table, place, pts, goal, open, price, setPool, market, buy, sell, sellPrice, canSell, UP, upCost, upgrade, answer, done, summary, nextSeason, tacK, BEATS, TAC, SLOTS, LINES, EURO, STAGES, TOURS, euroFor, strength, pairs, rng };
})(typeof CAREER !== 'undefined' ? CAREER : require('./careerdata.js'));
if (typeof module !== 'undefined') module.exports = CareerEng;
