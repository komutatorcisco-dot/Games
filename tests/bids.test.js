// Аукцион: монеты не уходят в минус, команды всегда полные, игра заканчивается, боты разных характеров и силы не проигрывают даром.
const FACES = new Proxy({}, { get: () => 1 });
const fs = require('fs'), vm = require('vm'), assert = require('assert'), ctx = { console, FACES }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/players.js', 'js/data/fcstats.js', 'js/form.js']) vm.runInContext(fs.readFileSync(f, 'utf8').replace(/^const (\w+)/gm, 'var $1'), ctx); vm.runInContext(fs.readFileSync('js/bids.js', 'utf8'), ctx);
const B = ctx.BidEng, rng = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const by = Object.fromEntries(ctx.PLAYERS.map((p) => [p.name, p])), pool = Object.keys(ctx.FORM).map((n) => ({ name: n, q: ctx.FORM[n][0], club: (by[n] || {}).club || n, nat: (by[n] || {}).nat || n })); assert(pool.length > 200);
// игрок в проверке: plan — как он ставит: 'bot' разумно, 'none' всегда пас, 'all' всё сразу
function game(rule, n, plan, seed) {
  const R = rng(seed), CHS = ['sly', 'calm', 'hot'], who = Array.from({ length: n }, (_, i) => (i ? { name: 'Бот' + i, ch: CHS[(i + seed) % 3] } : { name: 'Я', hum: 1 }));
  const lots = rule === 'team' ? Array.from({ length: 11 }, (_, i) => [{ name: 'A' + i, q: 84 + Math.floor(R() * 10), club: 'a', nat: 'a' }, { name: 'B' + i, q: 74 + Math.floor(R() * 9), club: 'b', nat: 'b' }]) : null, G = B.create({ rule, who, pool: lots ? null : pool, lots, rnd: R }); let g = 0, w = -1, k = -1;
  while (G.phase !== 'end') { assert(++g < 9000, rule + ' не заканчивается'); if (['new', 'sold', 'free'].includes(G.phase)) { B.next(G); continue; }
    if (k !== G.k) { k = G.k; w = plan === 'none' ? 0 : plan === 'all' ? G.P[0].money : B.value(G, 0, G.lot); }
    if (G.phase === 'bid') { if (G.turn === 0) { if (w > G.price && G.P[0].money > G.price) assert(B.bid(G, 0, 1)); else assert(B.pass(G, 0)); } else B.botMove(G); } else if (G.phase === 'seal') B.seal(G, 0, w); else if (G.phase === 'dutch') { if (w >= G.price && B.take(G, 0)) continue; B.tick(G); }
    G.P.forEach((p) => assert(p.money >= 0 && p.team.length <= G.slots)); }
  G.P.forEach((p) => { assert.equal(p.team.length, G.slots); assert.equal(p.money + p.team.reduce((s, x) => s + x.c, 0), B.RULES[rule].money); }); const all = G.P.flatMap((p) => p.team.map((x) => x.p.name)); assert.equal(new Set(all).size, all.length, 'игрок куплен дважды'); return G;
}
const out = [];
for (const rule of ['open', 'dark', 'seal', 'dutch']) for (const n of [2, 4]) { const win = { bot: 0, none: 0, all: 0 }, N = 150; for (const pl of Object.keys(win)) for (let s = 0; s < N; s++) if (B.table(game(rule, n, pl, s * 13 + n))[0].i === 0) win[pl]++;
  out.push(`${rule}/${n}: ${Math.round(100 * win.bot / N)}%`); assert(win.none / N < 0.2, `${rule}/${n} пас всегда: ${win.none / N}`); assert(win.bot / N > (n === 2 ? 0.3 : 0.12) && win.bot / N < 0.8, `${rule}/${n}: ${win.bot / N}`); }
let d = 0; for (let s = 0; s < 100; s++) { const G = game('team', 2, 'bot', s), q = G.P.map((p) => p.team.reduce((a, x) => a + x.p.q, 0)); d += q[0] - q[1]; } assert(Math.abs(d / 100) < 25, 'перекос ' + d / 100);
const T = [{ p: { q: 80, club: 'А', nat: 'х' } }, { p: { q: 81, club: 'А', nat: 'у' } }, { p: { q: 82, club: 'Б', nat: 'у' } }]; assert.equal(B.pairs(T), 2); assert.equal(B.score(T), 80 + 81 + 82 + 4);
console.log('Аукцион: победы разумного игрока', out.join(', '));
