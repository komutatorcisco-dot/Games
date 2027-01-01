// Приказы в дивизионах: только правила, без экрана (экран — js/match11.js и js/orders.js, тест — tests/orders.test.js).
// У каждого 8 приказов, 4 в руке, энергия копится. Приказ растит «опасность»; полная шкала — голевой момент (дуэль из js/m11eng.js).
// Три цвета по кругу: давление сбивает контроль, контроль сбивает скорость, скорость сбивает давление.
// Сила состава ни на что не влияет: шансы зависят только от приказов и от того, угадал ли соперник. Всё считается из зерна и
// приказов по минутам, поэтому у обоих телефонов матч один и тот же.
'use strict';
const Ord = (() => {
  const V = 3, DECK = 8, MAX = 30, MIN = 90, GOLD = 105, LATE = 75, FAST = 12, WIN1 = 30; // энергия в третях: 30 — это десять делений
  const COL = ['Давление', 'Скорость', 'Контроль'], BEATS = [2, 0, 1]; // кого сбивает цвет
  // c — цвет, e — цена, d — сколько минут действует, p — опасность за минуту, x — особенность, t — что делает, r — кто на карточке
  const L = [
    { n: 'Прессинг', c: 0, e: 3, d: 8, p: 4.4, t: 'Ровно давит 8 минут', r: 'CM CDM' },
    { n: 'Штурм', c: 0, e: 5, d: 8, p: 8.2, x: 'risk', t: 'Самый опасный, но если собьют, соперник получит вдвойне', r: 'ST' },
    { n: 'Отбор', c: 0, e: 2, d: 4, p: 5, x: 'steal', t: 'Забирает у соперника 1 энергию', r: 'CDM CB' },
    { n: 'Перегруз', c: 0, e: 4, d: 9, p: 4.9, x: 'aim', t: 'Твои моменты точнее на 10%', r: 'LW RW LM RM' },
    { n: 'Контратака', c: 1, e: 3, d: 6, p: 5.9, t: 'Быстро набирает опасность', r: 'LW LM RW' },
    { n: 'Заброс', c: 1, e: 2, d: 3, p: 8, t: 'Короткий и дешёвый рывок', r: 'GK CB' },
    { n: 'На звезду', c: 1, e: 5, d: 8, p: 6.5, x: 'star', t: 'Твои моменты точнее на 18%', r: '*' },
    { n: 'Забегания', c: 1, e: 4, d: 10, p: 5.3, t: 'Долгая атака крайними', r: 'RB LB RW' },
    { n: 'Владение', c: 2, e: 3, d: 11, p: 3.3, t: 'Долго и надёжно, 11 минут', r: 'CM CAM' },
    { n: 'Автобус', c: 2, e: 4, d: 9, p: 1.4, x: 'bus', t: 'Соперник набирает вдвое меньше и бьёт хуже', r: 'CB' },
    { n: 'Тики-така', c: 2, e: 5, d: 13, p: 5.2, t: 'Самая долгая атака, 13 минут', r: 'CAM CM' },
    { n: 'Сбить темп', c: 2, e: 2, d: 5, p: 2.4, x: 'slow', t: 'Сразу снимает сопернику 14 опасности', r: 'CDM CM' },
  ];
  const BASE = [0, 1, 2, 4, 5, 6, 8, 9], HIT = 12, SELF = 1.6, FULL = 100;
  const deck = (d) => { const a = [...new Set((Array.isArray(d) ? d : []).map((x) => x | 0).filter((x) => x >= 0 && x < L.length))].slice(0, DECK); return a.length === DECK ? a : BASE.slice(); };
  const beats = (a, b) => BEATS[L[a].c] === L[b].c;
  function create(A, B, seed) {
    const M = M11.create(A, B, seed), r = M11.R9(M, 31); M.duel = []; M.rec = { tac: [], ord: [], pk: [] };
    const hand = [A, B].map((t) => { const d = deck(t.dk); for (let i = DECK - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; });
    M.O = { e: [15, 15], bar: [30, 30], h: hand.map((d) => d.slice(0, 4)), q: hand.map((d) => d.slice(4)), a: [null, null], n: [0, 0], cut: [0, 0], gold: false, pre: true }; return M;
  }
  const can = (M, s, id) => M.O.h[s].includes(id) && M.O.e[s] >= L[id].e * 3;
  const hand = (M, s) => M.O.h[s], energy = (M, s) => M.O.e[s] / 3;
  const rate = (M) => (M.min >= LATE || M.min <= FAST ? 2 : 1);
  // момент: шанс одинаков для всех, меняют его только приказы
  function moment(M, s) {
    const O = M.O, r = M11.R9(M, 700 + M.dn), q = M11.make(M, [M.min, s, r() < 0.1 ? 'pen' : 'atk']), a = O.a[s] && L[O.a[s].id].x, b = O.a[1 - s] && L[O.a[1 - s].id].x, k = (a === 'star' ? 0.18 : a === 'aim' ? 0.1 : 0) - (b === 'bus' ? 0.15 : 0);
    if (q.t === 'pen') { q.g = 0.94; q.rd = 0.3; } else q.a.forEach((c, i) => { c.g = Math.round(([0.66, 0.62, 0.55][i] + k) * 100) / 100; c.rd = Math.round(([0.12, 0.1, 0.2][i] + k / 3) * 100) / 100; });
    O.bar[s] = Math.max(0, O.bar[s] - FULL); M.q = q;
  }
  function end(M) { const O = M.O; if (M.q) return; if (O.gold) { if (M.sc[0] !== M.sc[1] || M.min >= GOLD) M.over = true; } else if (M.min >= MIN) { if (M.sc[0] === M.sc[1]) O.gold = true; else M.over = true; } }
  // старт: оба тайно и бесплатно выбирают первый приказ; выигравший цвет сразу набирает опасность. Кто не выбрал, играет первой карточкой
  function first(M, c) {
    const O = M.O, out = []; O.pre = false; c = [0, 1].map((s) => (O.h[s].includes(c[s]) ? c[s] : O.h[s][0])); M.rec.f = c.slice();
    for (const s of [0, 1]) { const id = c[s]; O.h[s][O.h[s].indexOf(id)] = O.q[s].shift(); O.q[s].push(id); O.a[s] = { id, t: L[id].d }; O.n[s]++; out.push({ k: 'play', s, id }); }
    for (const s of [0, 1]) if (beats(c[s], c[1 - s])) { O.a[1 - s] = null; O.cut[s]++; O.bar[s] += WIN1; out.push({ k: 'cut', s, id: c[s], by: c[1 - s] }); break; } return out;
  }
  // минута матча. c — что приказали стороны (номер или −1). Вернёт, что произошло: play, cut (кто кого сбил)
  function step(M, c) {
    if (M.over || M.q) return []; if (M.O.pre) return first(M, c); const O = M.O, out = []; c = [0, 1].map((s) => (c[s] !== undefined && c[s] !== null && c[s] >= 0 && L[c[s] | 0] && can(M, s, c[s] | 0) ? c[s] | 0 : -1)); M.min++; M.rec.ord.push((c[0] + 1) * 13 + c[1] + 1);
    for (const s of [0, 1]) { const id = c[s]; if (id < 0) continue; const o = L[id]; O.e[s] -= o.e * 3; O.h[s][O.h[s].indexOf(id)] = O.q[s].shift(); O.q[s].push(id); O.a[s] = { id, t: o.d }; O.n[s]++; out.push({ k: 'play', s, id }); }
    for (const s of [0, 1]) { const id = c[s]; if (id < 0) continue; const x = L[id].x; if (x === 'steal') { O.e[1 - s] = Math.max(0, O.e[1 - s] - 3); O.e[s] = Math.min(MAX, O.e[s] + 3); } else if (x === 'slow') O.bar[1 - s] = Math.max(0, O.bar[1 - s] - 14); }
    // сбивает тот, кто приказал сейчас; одновременно — по цвету
    const A = O.a.map((x) => x && x.id);
    for (const s of [0, 1]) { const o = 1 - s; if (A[s] === null || A[o] === null || !beats(A[s], A[o])) continue; if (c[s] < 0 && c[o] < 0) continue; out.push({ k: 'cut', s, id: A[s], by: A[o] }); const h = HIT * (0.5 + O.a[o].t / L[A[o]].d * 0.6); O.a[o] = null; O.cut[s]++; O.bar[s] += L[A[o]].x === 'risk' ? h * 2 : h; /* сбить свежий приказ выгоднее, чем тот, что и так заканчивается */ }
    for (const s of [0, 1]) { const a = O.a[s], b = O.a[1 - s]; O.bar[s] += (SELF + (a ? L[a.id].p : 0)) * (b && L[b.id].x === 'bus' ? 0.5 : 1); O.e[s] = Math.min(MAX, O.e[s] + rate(M)); }
    for (const s of [0, 1]) { const a = O.a[s]; if (a && --a.t <= 0) O.a[s] = null; }
    const f = O.bar[0] >= FULL && (O.bar[1] < O.bar[0] || (O.bar[1] === O.bar[0] && M.dn % 2)) ? 0 : O.bar[1] >= FULL ? 1 : O.bar[0] >= FULL ? 0 : -1; if (f >= 0) moment(M, f); end(M); return out;
  }
  function resolve(M, a, d) { const e = M11.resolve(M, a, d); end(M); return e; }
  // компьютер доигрывает за ушедшего соперника и помогает учиться. lv: 0 слабый, 1 обычный, 2 сильный
  function bot(M, s, lv = 1, r = Math.random) {
    const O = M.O, me = O.a[s], op = O.a[1 - s], can9 = O.h[s].filter((id) => can(M, s, id)); if (!can9.length) return -1; const val = (id) => L[id].p * L[id].d;
    if (op && op.t > 1) { const k = can9.filter((id) => beats(id, op.id)); if (k.length && r() < [0.06, 0.25, 0.6][lv]) return k.sort((a, b) => (lv > 1 ? L[a].e - L[b].e || val(b) - val(a) : r() - 0.5))[0]; }
    if (me && me.t > 1) return -1; const e = energy(M, s), ok = lv ? can9.filter((id) => !op || !beats(op.id, id)) : can9; if (!ok.length) return -1;
    if (e < [5, 5.5, 7][lv] && r() > [0.25, 0.12, 0.04][lv]) return -1; return lv > 1 ? ok.sort((a, b) => val(b) / L[b].e - val(a) / L[a].e)[Math.floor(r() * Math.min(2, ok.length))] : ok[Math.floor(r() * ok.length)];
  }
  return { V, L, COL, BEATS, DECK, MIN, GOLD, LATE, FAST, FULL, BASE, deck, beats, create, can, hand, energy, step, resolve, bot };
})();
if (typeof module !== 'undefined') module.exports = Ord;
