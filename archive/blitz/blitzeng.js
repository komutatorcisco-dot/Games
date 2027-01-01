// «Блиц»: правила. Состав — это колода: вратарь стоит в воротах, десять полевых приходят в руку по очереди.
// Поле: три дорожки, мяч один. Каждый ход оба игрока втёмную выпускают карточку и (у кого мяч) выбирают дорожку для мяча; всё открывается одновременно.
// Кто сильнее на дорожке с мячом, тот прав: атака больше защиты — мяч идёт вперёд, меньше — мяч теряют. Дошёл до штрафной — удар.
// Прожекторы: у каждого по вышке на левом и правом краю, прочность HP. Выиграл стычку на краю рядом с вышкой — мяч снимает столько прочности,
// на сколько атака сильнее (не больше K.MAX); удар издали мимо ворот тоже бьёт по вышке. Упала — вратарь хуже видит до конца матча: шанс удара выше.
// Только целые числа и общий номер матча: у обоих телефонов ход получается одинаковым, пересылаются лишь решения.
'use strict';
const BlitzEng = (() => {
  const N = 24, FAST = 17, XTRA = 6, LANE = 2, MAXE = 10, HAND = 4, V = 2, LEN = 8, HP = 16, K = { HP, MAX: 10, MIN: 3, Z: 3, LT: 10, SH: 60 };
  // доля атаки по позиции и особенность: g голеадор, r рывок, p дирижёр, i перехват, w стена, f подключение
  const POS = { 'ФРВ': [70, 'g'], 'НАП': [70, 'g'], 'ЛФА': [66, 'r'], 'ПФА': [66, 'r'], 'ЛВ': [66, 'r'], 'ПВ': [66, 'r'], 'ЛП': [58, 'r'], 'ПП': [58, 'r'], 'ЦАП': [60, 'p'], 'ЦП': [50, 'p'], 'ЦОП': [36, 'i'], 'ЛЗ': [42, 'f'], 'ПЗ': [42, 'f'], 'ЦЗ': [26, 'w'] };
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  // Цена решает, а не рейтинг: звезда атаки дорогая и мощная, защитник и опорник дешёвые и стойкие. За единицу сил все карточки равны,
  // поэтому состав 90 и состав 70 выигрывают поровну: рейтинг меняет только то, как составом играть.
  const BASE = { g: 5, r: 4, p: 3, i: 3, w: 3, f: 2 }, SUM = [0, 0, 9, 12, 15, 18, 21, 25, 30];
  const cost = (r, t) => { const up = r >= 90 ? 3 : r >= 86 ? 2 : r >= 81 ? 1 : 0; return BASE[t] + (t === 'g' ? up : t === 'r' ? Math.min(up, 2) : t === 'p' ? Math.min(up, 1) : 0); };
  const air = (t) => (t === 'w' || t === 'i' ? 4 : 3); // сколько ходов с мячом держится: стена и опорник дольше
  function card(p) { const r = cl(p.r | 0, 40, 99), [k, t] = POS[p.pos] || POS['ЦП'], c = cost(r, t), sum = SUM[c], a = cl(Math.round(sum * k / 100 - 0.6), 1, sum - 1); return { c, a, d: sum - a, t, r, b: air(t), pos: p.pos, n: p.n, cl: p.cl, na: p.na }; }
  const rnd = (seed, n) => { let x = (seed ^ Math.imul(n + 1, 0x9E3779B1)) >>> 0; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) % 1000; };
  const mix = (seed, side) => { const L = [...Array(10).keys()]; for (let i = 9; i > 0; i--) { const j = rnd(seed, 500 + side * 50 + i) % (i + 1); [L[i], L[j]] = [L[j], L[i]]; } return L; };
  // T = [{ xi: [10 полевых {n, r, pos, cl, na}] }, ...]
  function create(T, seed) {
    const s = { seed: seed >>> 0, n: 0, sc: [0, 0], sh: [0, 0], own: rnd(seed >>> 0, 900) % 2, ln: 1, x: LEN / 2, w: [[K.HP, K.HP], [K.HP, K.HP]], over: false, T: T.map((t) => ({ C: t.xi.map(card) })), P: [] };
    s.P = [0, 1].map((i) => { const q = mix(s.seed, i); return { e: 5, hand: q.slice(0, HAND), q: q.slice(HAND), f: [[], [], []], tr: 1, al: 1 }; }); return s; // f — дорожки: [{i карточка, b дыхалка, w вышел только что}]
  }
  const link = (a, b) => a.cl === b.cl || a.na === b.na;
  // сила стороны на дорожке: k = 'a' атака или 'd' защита; fx — что действует в этот ход
  function force(s, side, lane, k, fx = {}) {
    const C = s.T[side].C, L = s.P[side].f[lane]; if (!L.length) return 0; let v = 0;
    L.forEach((u) => { const c = C[u.i]; v += c[k]; if (c.t === 'r' && k === 'a' && u.w) v += 2; if (c.t === 'f' && lane !== 1) v += 1; if (c.t === 'i' && k === 'd' && fx.moved) v += 3; if (c.t === 'p' && k === 'a' && fx.moved) v += 2; });
    if (L.length === 2 && link(C[L[0].i], C[L[1].i])) v += 2; return v + (k === 'a' ? fx.a | 0 : fx.d | 0);
  }
  const has = (s, side, lane, t) => s.P[side].f[lane].some((u) => s.T[side].C[u.i].t === t);
  const dist = (s, side) => (side ? s.x : LEN - s.x); // сколько линий до чужой штрафной
  const tow = (l) => (l === 0 ? 0 : l === 2 ? 1 : -1), up = (s, side) => (s.w[side][0] > 0) + (s.w[side][1] > 0); // вышка на дорожке и сколько вышек ещё светит
  // шанс удара в процентах: перевес на дорожке, голеадор, расстояние; вратари у всех одинаковые
  const chance = (s, side, a, d, far) => cl(Math.round((K.SH + (a - d) * 3 - up(s, 1 - side) * K.LT + (has(s, side, s.ln, 'g') ? 12 : 0)) * (far ? 55 : 100) / 100), 8, 85);
  // решение: { c: карточка из руки или -1, l: куда, b: дорожка для мяча или -1, s: удар издали, t: 1 ловушка | 2 все вперёд }
  function legal(s, side, m) {
    const P = s.P[side], o = { c: -1, l: 1, b: -1, s: 0, t: 0 }; if (!m) return o; const c = m.c | 0;
    if (P.hand.includes(c) && m.c !== undefined && m.c !== null && m.c >= 0 && s.T[side].C[c].c <= P.e && m.l >= 0 && m.l <= 2) { o.c = c; o.l = m.l | 0; }
    if (s.own === side) { if (m.b >= 0 && m.b <= 2) o.b = m.b | 0; if (m.s && dist(s, side) === 1) o.s = 1; if (m.t === 2 && P.al) o.t = 2; } else if (m.t === 1 && P.tr) o.t = 1; return o;
  }
  // один ход; возвращает события для показа
  function step(s, m0, m1) {
    if (s.over) return []; const M = [legal(s, 0, m0), legal(s, 1, m1)], ev = []; s.n++;
    [0, 1].forEach((i) => { const P = s.P[i], m = M[i]; if (m.t === 1) P.tr = 0; if (m.t === 2) P.al = 0; if (m.c < 0) return; const L = P.f[m.l]; P.e -= s.T[i].C[m.c].c; P.hand.splice(P.hand.indexOf(m.c), 1);
      let out = -1; if (L.length >= LANE) { const k = L[0].b <= L[1].b ? 0 : 1; out = L[k].i; P.q.push(out); L.splice(k, 1); } L.push({ i: m.c, b: s.T[i].C[m.c].b, w: 1 }); ev.push({ k: 'in', s: i, c: m.c, l: m.l, out }); });
    const A = s.own, D = 1 - A, m = M[A], from = s.ln, to = m.s ? from : m.b < 0 ? from : m.b, moved = to !== from; s.ln = to; if (moved) ev.push({ k: 'pass', s: A, from, to });
    const fx = { moved }, a = force(s, A, to, 'a', { ...fx, a: m.t === 2 ? 4 : 0 }), trap = M[D].t === 1, d = force(s, D, to, 'd', { ...fx, d: trap && !moved ? -2 : 0 });
    const hitT = (n) => { const q = tow(to); if (q < 0 || s.w[D][q] <= 0) return; n = Math.min(cl(n, K.MIN, K.MAX), s.w[D][q]); s.w[D][q] -= n; ev.push({ k: 'tower', s: D, l: to, n, left: s.w[D][q] }); };
    const shoot = (far) => { const p = chance(s, A, a, d, far), g = rnd(s.seed, 1000 + s.n) < p * 10; s.sh[A]++; ev.push({ k: 'shot', s: A, l: to, p, g, far: far ? 1 : 0, c: (s.P[A].f[to].slice().sort((x, y) => s.T[A].C[y.i].a - s.T[A].C[x.i].a)[0] || { i: -1 }).i }); if (g) { s.sc[A]++; s.own = D; s.ln = 1; s.x = LEN / 2; } else { s.own = D; s.x = D ? LEN - 1 : 1; } return g; };
    let goal = false; const lose = () => { s.own = D; };
    if (trap && moved) { ev.push({ k: 'off', s: A }); lose(); }
    else if (m.s) { ev.push({ k: 'duel', s: A, a, d, l: to, r: 0 }); goal = shoot(true); if (!goal) hitT(Math.floor(a / 2)); }
    else if (a > d) { let go = d === 0 || a >= d * 2 ? 2 : 1; if (has(s, D, to, 'w')) go = 1; go = Math.min(go, dist(s, A)); const by = dist(s, A) <= K.Z; s.x += A ? -go : go; ev.push({ k: 'duel', s: A, a, d, l: to, r: go }); if (by) hitT(a - d); if (dist(s, A) <= 0) goal = shoot(false); }
    else if (a === d) { ev.push({ k: 'duel', s: A, a, d, l: to, r: 0 }); } else { ev.push({ k: 'duel', s: A, a, d, l: to, r: -1 }); lose(); }
    // дыхалка тратится у тех, кто играл на дорожке с мячом; кончилась — игрок уходит и карточка возвращается в очередь
    [0, 1].forEach((i) => { const P = s.P[i]; P.f.forEach((L, l) => { L.forEach((u) => { u.w = 0; if (l === to) u.b--; }); for (let k = L.length - 1; k >= 0; k--) if (L[k].b <= 0) { ev.push({ k: 'out', s: i, c: L[k].i, l }); P.q.push(L[k].i); L.splice(k, 1); } });
      if (goal) { P.f.forEach((L) => { L.forEach((u) => P.q.push(u.i)); L.length = 0; }); } while (P.hand.length < HAND && P.q.length) P.hand.push(P.q.shift()); P.e = Math.min(MAXE, P.e + (s.n >= FAST ? 4 : 3)); });
    if (goal) ev.push({ k: 'goal', s: A });
    const tie = s.sc[0] === s.sc[1]; if ((s.n >= N && !tie) || s.n >= N + XTRA) { s.over = true; ev.push({ k: 'end' }); } else if (s.n === N) ev.push({ k: 'gold' }); else if (s.n === FAST - 1) ev.push({ k: 'fast' }); return ev;
  }
  const hp = (s, i) => s.w[i][0] + s.w[i][1], winner = (s) => (s.sc[0] !== s.sc[1] ? (s.sc[0] > s.sc[1] ? 0 : 1) : hp(s, 0) !== hp(s, 1) ? (hp(s, 0) > hp(s, 1) ? 0 : 1) : s.sh[0] !== s.sh[1] ? (s.sh[0] > s.sh[1] ? 0 : 1) : -1);
  // соперник-компьютер: пробует свои ходы против нескольких вероятных чужих и смотрит, чья позиция станет лучше; lv 0 новичок, 1 обычный, 2 сильный
  const copy = (s) => ({ ...s, sc: s.sc.slice(), sh: s.sh.slice(), w: s.w.map((q) => q.slice()), P: s.P.map((p) => ({ ...p, hand: p.hand.slice(), q: p.q.slice(), f: p.f.map((L) => L.map((u) => ({ ...u }))) })) });
  function moves(s, side) {
    const P = s.P[side], C = s.T[side].C, me = s.own === side, L = [[-1, 1]], out = []; P.hand.forEach((c) => { if (C[c].c <= P.e) for (let l = 0; l < 3; l++) L.push([c, l]); });
    L.forEach(([c, l]) => { if (me) { for (let b = 0; b < 3; b++) out.push({ c, l, b, s: 0, t: 0 }); if (dist(s, side) === 1) out.push({ c, l, b: -1, s: 1, t: 0 }); } else out.push({ c, l, b: -1, s: 0, t: 0 }); });
    if (me && P.al) for (let b = 0; b < 3; b++) out.push({ c: -1, l: 1, b, s: 0, t: 2 }); if (!me && P.tr) out.push({ c: -1, l: 1, b: -1, s: 0, t: 1 }); return out;
  }
  // насколько хороша позиция для стороны: счёт, где мяч, сила на дорожках, запас сил
  function value(s, side, ev) {
    const o = 1 - side, own = s.own === side, near = (own ? LEN - dist(s, side) : -(LEN - dist(s, o))) * 0.8, W = (k) => s.w[k][0] + s.w[k][1] + up(s, k) * 8, X = (k) => { const p = s.P[k]; let v = p.e * 0.5; p.f.forEach((L) => L.forEach((u) => { const c = s.T[k].C[u.i]; v += c.c * 0.5 * u.b / c.b; })); return v; };
    let v = (own ? 2 : -2) + near * 1.3 + X(side) - X(o) + (W(side) - W(o)) * 0.16; ev.forEach((e) => { if (e.k === 'shot') v += (e.s === side ? 1 : -1) * e.p * 0.16; }); return v;
  }
  function bot(s, side, lv = 1, R = Math.random) {
    const A = moves(s, side), pick = (L) => L[Math.floor(R() * L.length)]; if (lv === 0 && R() < 0.45) return pick(A);
    const O = moves(s, 1 - side), foe = []; for (let k = 0; k < (lv === 2 ? 14 : 5); k++) { let b = null, bv = -1e9; for (let j = 0; j < 5; j++) { const m = pick(O), q = copy(s), v = value(q, 1 - side, step(q, side ? m : null, side ? null : m)) + R() * 2; if (v > bv) { bv = v; b = m; } } foe.push(b); }
    let best = null, bv = -1e9; A.forEach((m) => { let v = 0; foe.forEach((f) => { const q = copy(s); v += value(q, side, step(q, side ? f : m, side ? m : f)); }); v = v / foe.length + R() * (lv === 2 ? 0.8 : lv ? 2.5 : 5) - (m.t ? 1.5 : 0); if (v > bv) { bv = v; best = m; } }); return best;
  }
  return { SUM, V, N, LEN, K, tow, up, FAST, XTRA, MAXE, HAND, LANE, POS, card, cost, create, step, legal, force, chance, dist, has, link, winner, bot };
})();
if (typeof module !== 'undefined') module.exports = BlitzEng;
