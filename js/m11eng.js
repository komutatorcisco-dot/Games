// Матч 11 на 11 для дивизионов, драфта и игры с человеком: только правила, без экрана (экран — js/match11.js, тест — tests/m11.test.js).
// Всё считается из зерна, тактик и решений, поэтому у обоих игроков онлайн выходит один и тот же матч, а прерванный матч восстанавливается.
// Стороны общие для обоих телефонов: 0 — хозяин комнаты, 1 — гость. Кто из них «я», знает только экран.
// Дуэль: атакующий выбирает, как идти к воротам, защитник — чего ждать. Угадал — почти закрыл момент.
'use strict';
const M11 = (() => {
  const X = () => (typeof XD !== 'undefined' ? XD : globalThis.XD), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const V = 1, ATK = ['run', 'drib', 'far'], DEF = ['back', 'tack', 'blk']; // номер защиты закрывает атаку с тем же номером
  const NA = ['Пас вразрез', 'Обводка', 'Удар издали'], ND = ['Закрыть зону', 'Пойти в отбор', 'Накрыть удар'];
  const T5 = [[8, 20], [25, 41], [49, 60], [64, 75], [78, 87]], CH = 0.46, HAB = 0.5;
  const st = (p) => (p && p.st && p.st.length > 5 ? p.st : Array(6).fill((p && p.r) || 55));
  const SK = { run: (a) => a[0] * 0.7 + a[1] * 0.3, drib: (a) => a[3] * 0.7 + a[0] * 0.3, far: (a) => a[1], tack: (a) => a[4] * 0.75 + a[0] * 0.25, blk: (a) => a[4] * 0.6 + a[5] * 0.4, pen: (a) => a[1] * 0.7 + a[2] * 0.3 };
  const val = (p, k) => Math.round(cl(SK[k](st(p)), 25, 99));
  // состав → сторона матча: места схемы, сила линий, рейтинг
  function side(t) {
    const x = X(), c = x.chem(t.sys || 'new', t.form, t.xi).total, l = x.lines(t.sys || 'new', t.form, t.xi, c), L = {}; Object.keys(l).forEach((k) => { L[k] = Math.round(l[k] * 100) / 100; });
    return { form: t.form, xi: t.xi, pos: x.FORMATIONS[t.form].slots.map((s) => s.pos), lines: L, rating: x.teamRating(t.xi), chem: c };
  }
  const R9 = (M, a, b = 0) => X().rng((M.seed ^ Math.imul(a + 1, 2654435761) ^ Math.imul(b + 1, 40503)) >>> 0);
  function create(A, B, seed) {
    const M = { seed: seed >>> 0, T: [side(A), side(B)], min: 0, sc: [0, 0], ev: [], ch: [0, 0], on: [0, 0], q: null, dn: 0, rec: { tac: [], pk: [] }, over: false }, r = R9(M, 7), [a, b] = M.T.map((t) => t.rating);
    // пять дуэлей: каждый атакует хотя бы дважды, пятая чаще достаётся сильному
    const o = [0, 0, 1, 1]; for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } o.push(r() < cl(0.5 + (a - b) * 0.03, 0.2, 0.8) ? 0 : 1);
    const pen = r() < 0.34 ? Math.floor(r() * 5) : -1; M.duel = T5.map(([x, y], i) => [x + Math.floor(r() * (y - x)), o[i], i === pen ? 'pen' : 'atk']);
    M.hab = [0, 1].map(() => [Math.floor(r() * 3), Math.floor(r() * 3), Math.floor(r() * 3)]); // привычки компьютера: атака, защита, угол
    return M;
  }
  // кто: взвешенный выбор по местам
  const WG = { ST: 6, LW: 4, RW: 4, CAM: 4, LM: 2.4, RM: 2.4, CM: 1.6, CDM: 0.7, CB: 0.4, LB: 0.5, RB: 0.5, GK: 0 }, WA = { ST: 2, LW: 4, RW: 4, CAM: 5, LM: 4, RM: 4, CM: 3, CDM: 1.5, CB: 0.4, LB: 1.6, RB: 1.6, GK: 0 };
  function who(M, s, r, W = WG, not = -1) { const t = M.T[s], w = t.pos.map((p, i) => (i === not ? 0 : (W[p] || 0) * Math.pow(((t.xi[i] || {}).r || 55) / 75, 3))); let x = r() * w.reduce((p, q) => p + q, 0); for (let i = 0; i < 11; i++) { x -= w[i]; if (x <= 0 && w[i]) return i; } return 10; }
  // минута игры. tac — тактики сторон 0…4 (2 — баланс). Вернёт события; если пришло время дуэли — M.q
  function step(M, tac) {
    if (M.over || M.q) return []; const C = X().CFG.match, t = [cl(tac[0] | 0, 0, 4), cl(tac[1] | 0, 0, 4)], out = []; M.min++; M.rec.tac.push(t[0] * 5 + t[1]); const r = R9(M, 1000 + M.min), d = M.duel[M.dn];
    if (d && d[0] === M.min) { M.q = make(M, d); return out; }
    for (const s of [0, 1]) {
      const A = M.T[s], D = M.T[1 - s], sh = A.lines.mid ** 2 / (A.lines.mid ** 2 + D.lines.mid ** 2);
      const p = (M.bg || 1) * CH * C.baseChance * sh * 2 * (A.lines.att / D.lines.def) ** 2 * C.tAtt[t[s]] * C.tExp[t[1 - s]] * Math.exp(C.ratingK * cl(A.rating - D.rating, -12, 12)), x = r(), y = r(), z = r();
      if (x >= p || out.length) continue; const w = who(M, s, r), as = who(M, s, r, WA, w), e = { min: M.min, s, i: w, as, k: 'miss' }; M.ch[s]++;
      if (y < C.onTarget) { M.on[s]++; if (z < cl(C.goalBase * (A.lines.att / D.lines.gk), 0.15, 0.6) * (M.gb || 1)) { e.k = 'goal'; M.sc[s]++; } else e.k = 'save'; }
      if (r() < 0.16) e.cn = 1; M.ev.push(e); out.push(e);
    }
    if (M.min >= 90) M.over = true; return out;
  }
  function make(M, [min, s, t]) {
    const A = M.T[s], D = M.T[1 - s], r = R9(M, 200 + M.dn), idx = [...Array(11).keys()].slice(1), P = (i) => A.xi[i], Q = (i) => D.xi[i], q = { n: M.dn, min, s, t };
    const top = (k, L, f, not = []) => L.filter((i) => !not.includes(i)).sort((x, y) => val(f(y), k) - val(f(x), k) || x - y)[0], gk = (D.lines.gk + D.lines.def) / 2;
    if (t === 'pen') { const i = top('pen', idx, P), v = val(P(i), 'pen'); q.i = i; q.v = v; q.gk = 0; q.g = Math.round(cl(0.93 + (v - gk) * 0.002, 0.86, 0.97) * 100) / 100; q.rd = Math.round(cl(0.3 + (v - gk) * 0.006, 0.15, 0.45) * 100) / 100; return q; }
    const front = idx.filter((i) => !['CB', 'LB', 'RB', 'CDM'].includes(A.pos[i])), c = who(M, s, r, WA), run = top('run', front, P, [c]), g = (i, k, b) => { const v = val(P(i), k), n = cl(b + (v - gk) * 0.014, 0.16, 0.7); return { k, i, v, g: Math.round(n * 100) / 100, rd: Math.round(n * 0.15 * 100) / 100 }; };
    q.from = c; q.a = [g(run === undefined ? 10 : run, 'run', 0.44), g(c, 'drib', 0.43), g(c, 'far', 0.39)];
    const back = idx.filter((i) => ['CB', 'LB', 'RB', 'CDM'].includes(D.pos[i])), t1 = top('tack', back, Q), b1 = top('blk', back, Q, [t1]); q.d = [{ k: 'back', i: -1 }, { k: 'tack', i: t1, v: val(Q(t1), 'tack') }, { k: 'blk', i: b1, v: val(Q(b1), 'blk') }]; return q;
  }
  // решение обоих: a — выбор атакующего 0…2, d — защитника. Для пенальти это углы
  function resolve(M, a, d) {
    const q = M.q; if (!q) return null; a = cl(a | 0, 0, 2); d = cl(d | 0, 0, 2); const r = R9(M, 500 + q.n, a * 3 + d), read = a === d, s = q.s, o = q.t === 'pen' ? q : q.a[a], x = r(), y = r(), e = { min: M.min, s, q: q.t, a, d, read: read ? 1 : 0, i: o.i, as: q.t === 'pen' || o.i === q.from ? -1 : q.from, k: 'miss' };
    if (q.t === 'pen') e.k = x < (read ? (a === 1 ? 0.12 : q.rd) : q.g) ? 'goal' : read ? 'save' : 'miss'; else { e.by = q.d[d].i; e.k = x < (read ? o.rd : o.g) ? 'goal' : read ? (a === 1 || y < 0.45 ? 'lost' : y < 0.75 ? 'save' : 'miss') : y < 0.62 ? 'save' : 'miss'; }
    if (e.k !== 'lost') { M.ch[s]++; if (e.k !== 'miss') M.on[s]++; } if (e.k === 'goal') M.sc[s]++; M.ev.push(e); M.rec.pk.push(a * 3 + d); M.q = null; M.dn++; return e;
  }
  // компьютер: чаще делает привычное, поэтому его можно прочитать
  const bot = (M, s, r = Math.random, pen = false) => { const q = M.q, h = pen || (q && q.t === 'pen') ? M.hab[s][2] : M.hab[s][q && q.s === s ? 0 : 1]; return r() < HAB ? h : (h + 1 + Math.floor(r() * 2)) % 3; };
  // особые правила матча: свои моменты (duel), доля случайных ударов между ними (bg) и как часто они залетают (gb)
  const plan = (M, x) => { if (x && x.duel) M.duel = x.duel; if (x && x.bg) M.bg = x.bg; if (x && x.gb) M.gb = x.gb; return M; };
  const replay = (A, B, seed, rec, x) => { const M = plan(create(A, B, seed), x), pk = (rec.pk || []).slice(); (rec.tac || []).forEach((v) => { if (M.q) { if (!pk.length) return; const p = pk.shift(); resolve(M, Math.floor(p / 3), p % 3); } step(M, [Math.floor(v / 5), v % 5]); }); if (M.q && pk.length) { const p = pk.shift(); resolve(M, Math.floor(p / 3), p % 3); } if (rec.sk) M.rec.sk = rec.sk.slice(); return M; };
  // ---------- серия пенальти: по пять, потом до промаха ----------
  function shoot(M) { const by = [0, 1].map((s) => { const t = M.T[s]; return [...Array(11).keys()].slice(1).sort((x, y) => val(t.xi[y], 'pen') - val(t.xi[x], 'pen') || x - y); }); return { by, k: [[], []], s: 0, over: false }; }
  function kick(M, S, a, d) {
    if (S.over) return null; const s = S.s, n = S.k[s].length, i = S.by[s][n % 10], v = val(M.T[s].xi[i], 'pen'), gk = M.T[1 - s].lines.gk, r = R9(M, 900 + n * 2 + s, a * 3 + d), read = a === d, x = r(), g = read ? (a === 1 ? 0.12 : cl(0.3 + (v - gk) * 0.006, 0.15, 0.45)) : 0.93, ok = x < g; S.k[s].push(ok ? 1 : 0); S.s = 1 - s;
    const [A, B] = S.k, a1 = A.reduce((p, q) => p + q, 0), b1 = B.reduce((p, q) => p + q, 0), la = Math.max(0, 5 - A.length), lb = Math.max(0, 5 - B.length);
    if (A.length <= 5 && B.length <= 5 ? a1 > b1 + lb || b1 > a1 + la : A.length === B.length && a1 !== b1) S.over = true; S.sc = [a1, b1]; return { s, i, a, d, read: read ? 1 : 0, k: ok ? 'goal' : read ? 'save' : 'miss' };
  }
  return { R9, make, plan, V, ATK, DEF, NA, ND, val, side, create, step, resolve, bot, replay, shoot, kick };
})();
if (typeof module !== 'undefined') module.exports = M11;
