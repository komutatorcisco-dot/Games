// «Аукцион» (29.12): правила без экрана (экран — js/auction.js, тест — tests/bids.test.js).
// Виды: open — ставки по кругу, dark — то же, но лот скрыт, seal — закрытые ставки, dutch — цена падает, team — 11 позиций по парам и потом матч.
// Игрок лота: { name, q: сила (форма или рейтинг), club, nat }. Участник: { name, hum, ch: характер бота }.
'use strict';
(function (root) {
  const RULES = { open: { slots: 5, money: 50 }, dark: { slots: 5, money: 50 }, seal: { slots: 5, money: 50 }, dutch: { slots: 5, money: 50 }, team: { slots: 11, money: 100 } };
  const CH = { calm: { t: 'Скряга', d: 'бережёт монеты', k: 0.82, s: 0.12 }, hot: { t: 'Азартный', d: 'часто переплачивает', k: 1.22, s: 0.2 }, sly: { t: 'Хитрец', d: 'то молчит, то рискует', k: 1, s: 0.42 } };
  const PAIR = 2, DUTCH = 25;
  const pairsWith = (team, p) => team.filter((x) => x.p.club === p.club || x.p.nat === p.nat).length;
  const pairs = (team) => team.reduce((s, x, i) => s + pairsWith(team.slice(0, i), x.p), 0);
  const score = (team) => team.reduce((s, x) => s + x.p.q, 0) + pairs(team) * PAIR;
  function create({ rule, who, pool, lots, rnd }) {
    const R = RULES[rule], deck = pool ? pool.slice() : []; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const qs = deck.map((p) => p.q).sort((a, b) => a - b), rank = (q) => { let n = 0; while (n < qs.length && qs[n] < q) n++; return qs.length > 1 ? n / (qs.length - 1) : 0.5; };
    const G = { rule, slots: R.slots, P: who.map((w) => ({ ...w, money: R.money, team: [] })), deck, lots: lots || null, rnd, rank, k: -1, start: 0, phase: 'new', lot: null, pair: null, price: 0, lead: -1, turn: -1, out: [], want: [], last: null }; return G;
  }
  const full = (G, i) => G.P[i].team.length >= G.slots, act = (G) => G.P.map((_, i) => i).filter((i) => !full(G, i));
  // сколько бот готов отдать: доля бюджета на место, сила лота, пара с уже купленными, характер
  function value(G, i, p) {
    const w = G.P[i], left = G.slots - w.team.length, per = w.money / left, c = CH[w.ch] || CH.sly, z = c.k * (1 - c.s + 2 * c.s * G.rnd());
    if (G.rule === 'team') return Math.max(0, Math.min(w.money, Math.round(per * (G.pair[0].q - G.pair[1].q) / 9 * z)));
    const q = G.rule === 'dark' ? 0.55 + (G.rank(p.q) - 0.55) * 0.6 : G.rank(p.q); // скрытый лот бот тоже оценивает грубо
    return Math.max(w.money > 0 ? 1 : 0, Math.min(w.money - (left - 1), Math.round(per * (0.25 + 1.55 * q * q + 0.2 * pairsWith(w.team, p)) * z)));
  }
  function weak(G) { let k = G.deck.findIndex((p) => G.rank(p.q) < 0.35); if (k < 0) k = 0; return G.deck.splice(k, 1)[0]; }
  // следующий лот. Фаза: bid — ходит G.turn, seal — ждём ставки всех, dutch — цена падает, free — достался даром, end — конец
  function next(G) {
    const A = act(G); G.last = null; G.price = 0; G.lead = -1; G.bids = G.P.map(() => -1); if (!A.length) { G.phase = 'end'; return G; } G.k++;
    if (G.rule === 'team') { G.pair = G.lots[G.k]; G.lot = G.pair[0]; } else {
      const rich = A.filter((i) => G.P[i].money > 0); if (A.length === 1 || !rich.length || !G.deck.length) { G.lot = weak(G); G.phase = 'free'; sell(G, A[G.k % A.length], 0); G.phase = 'free'; return G; }
      G.lot = G.deck.pop(); }
    G.out = G.P.map((w, i) => full(G, i) || w.money < 1); G.want = G.P.map((w, i) => (w.hum || G.out[i] ? 0 : value(G, i, G.lot)));
    if (G.rule === 'seal') { G.phase = 'seal'; G.P.forEach((w, i) => { if (G.out[i]) G.bids[i] = 0; else if (!w.hum) G.bids[i] = Math.min(w.money, Math.max(0, G.want[i])); }); settle(G); return G; }
    if (G.rule === 'dutch') { G.phase = 'dutch'; G.price = DUTCH; return G; }
    G.phase = 'bid'; const n = G.P.length; let t = G.start; for (let k = 0; k < n && G.out[t]; k++) t = (t + 1) % n; G.start = (G.start + 1) % n; G.turn = t; if (G.out[t]) unsold(G); return G;
  }
  function sell(G, i, price) {
    const w = G.P[i]; w.money -= price; w.team.push({ p: G.lot, c: price }); G.last = { i, price, p: G.lot };
    if (G.rule === 'team') { const j = 1 - i; G.P[j].team.push({ p: G.pair[1], c: 0 }); G.last.other = G.pair[1]; } G.phase = 'sold';
  }
  // лот никому не нужен: уходит; в паре — достаётся по жребию
  function unsold(G) { if (G.rule === 'team') { sell(G, G.rnd() < 0.5 ? 0 : 1, 0); G.last.luck = 1; } else { G.last = { i: -1, price: 0, p: G.lot }; G.phase = 'sold'; } }
  function pass9(G, from) {
    const n = G.P.length, L = [...Array(n).keys()].filter((i) => !G.out[i]);
    if (G.lead >= 0 && L.every((i) => i === G.lead)) return sell(G, G.lead, G.price); if (!L.length) return unsold(G);
    let t = (from + 1) % n; while (G.out[t] || t === G.lead) t = (t + 1) % n; G.turn = t;
  }
  function bid(G, i, step) { const w = G.P[i]; if (G.phase !== 'bid' || G.turn !== i || !(step > 0) || G.price + step > w.money) return false; G.price += step; G.lead = i; G.P.forEach((x, k) => { if (k !== i && x.money < G.price + 1) G.out[k] = true; }); pass9(G, i); return true; }
  function pass(G, i) { if (G.phase !== 'bid' || G.turn !== i) return false; G.out[i] = true; pass9(G, i); return true; }
  // ход бота: шаг побольше, если до его цены далеко
  function botMove(G) { const i = G.turn, room = Math.min(G.want[i], G.P[i].money) - G.price; if (room < 1) return pass(G, i), 0; const st = room >= 7 && G.rnd() < 0.4 ? 3 : room >= 4 && G.rnd() < 0.5 ? 2 : 1; bid(G, i, st); return st; }
  function seal(G, i, v) { if (G.phase !== 'seal' || G.bids[i] >= 0) return false; G.bids[i] = Math.max(0, Math.min(G.P[i].money, Math.round(v) || 0)); settle(G); return true; }
  function settle(G) { if (G.bids.every((x) => x >= 0)) { const m = Math.max(...G.bids); if (m < 1) unsold(G); else { const n = G.P.length; let best = -1; for (let k = 0; k < n; k++) { const j = (G.k + k) % n; if (G.bids[j] === m) { best = j; break; } } sell(G, best, m); } } }
  // цена упала на 1: кто из ботов готов — забирает
  function tick(G) { if (G.phase !== 'dutch') return; G.price--; if (G.price < 1) return unsold(G); const L = act(G).filter((i) => !G.P[i].hum && !G.out[i] && G.want[i] >= G.price && G.P[i].money >= G.price); if (L.length) sell(G, L[Math.floor(G.rnd() * L.length)], G.price); }
  function take(G, i) { if (G.phase !== 'dutch' || G.out[i] || G.P[i].money < G.price) return false; sell(G, i, G.price); return true; }
  // места: очки, при равенстве — у кого осталось больше монет
  const table = (G) => G.P.map((w, i) => ({ i, s: G.rule === 'team' ? 0 : score(w.team), pairs: pairs(w.team), m: w.money })).sort((a, b) => b.s - a.s || b.m - a.m);
  root.BidEng = { RULES, CH, PAIR, DUTCH, create, next, bid, pass, botMove, seal, tick, take, value, pairsWith, pairs, score, table, act, full };
})(typeof window !== 'undefined' ? window : globalThis);
