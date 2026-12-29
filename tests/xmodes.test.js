// Новые виды драфта, «Перепиши историю», матчи глав: составы целые, соперники нужной силы, эпизоды можно выиграть и проиграть.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/players.js', 'js/data/fcstats.js', 'js/data/fcpos.js', 'js/m11eng.js', 'js/data/greatgames.js']) vm.runInContext(fs.readFileSync(f, 'utf8').replace(/^const (\w+)/gm, 'var $1'), ctx);
for (const f of ['js/xdraft/engine.js', 'js/xdraft/run.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx);
const { XD, M11, XRun, GREAT_GAMES, STORY_GAMES } = ctx, R = XD.rng(29);
const pool = ctx.PLAYERS.filter((p) => ctx.FC_STATS[p.name] && ctx.FC_POS[p.name]).map((p) => ({ name: p.name, r: ctx.FC_STATS[p.name][0], st: ctx.FC_STATS[p.name].slice(1, 7), pos: ctx.FC_POS[p.name].split(' '), club: p.club, lg: p.lg, nat: p.nat }));
// легенды в тесте: те же места, что в игре (правых защитников мало)
const P6 = ['GK', 'CB', 'LB', 'CM', 'CAM', 'ST', 'LW', 'RM', 'LM', 'CDM', 'RW']; for (let i = 0; i < 74; i++) pool.push({ name: 'Легенда ' + i, r: 84 + i % 11, st: Array(6).fill(84 + i % 11), pos: i < 4 ? ['RB'] : [P6[i % 11]], club: 'Клуб ' + i % 20, lg: 'Легенды', nat: 'Н' + i % 9, icon: true });
const clubTeam = (club, pl) => { let best = null; Object.keys(XD.FORMATIONS).forEach((form) => { const t = new Set(), xi = XD.FORMATIONS[form].slots.map((s) => { const g = (L) => L.filter((p) => !t.has(p.name) && p.pos.includes(s.pos)).sort((a, b) => b.r - a.r)[0], p = g(pl.filter((q) => q.club === club)) || g(pl.filter((q) => q.r <= 84)); t.add(p.name); return p; }), r = XD.teamRating(xi); if (!best || r > best.r) best = { form, xi, r }; }); return best; };
for (const v of Object.keys(XRun.VARS)) for (const form of Object.keys(XD.FORMATIONS)) {
  const lg = v === 'lg' ? XRun.LGS[Math.floor(R() * 5)] : '', xi = Array(11).fill(null), foe = [];
  for (let i = 10; i >= 0; i--) { const s = XD.FORMATIONS[form].slots[i], L = XRun.five(v, pool, xi.concat(foe), s.pos, R, lg); assert.equal(L.length, 5, `${v} ${form} ${s.pos}`); assert.equal(new Set(L.map((p) => p.name)).size, 5);
    L.forEach((p) => { assert(p.pos.includes(s.pos)); assert(!xi.concat(foe).some((q) => q && q.name === p.name), 'повтор'); if (v === 'stars') assert(p.r >= 85, p.name + p.r); if (lg) assert.equal(p.lg, lg); });
    const x = v === 'duel' ? XRun.rival(L, R) : null; if (x) foe.push(x); xi[i] = L.filter((p) => p !== x)[Math.floor(R() * (x ? 4 : 5))]; }
  const base = XD.teamRating(xi), used = [];
  for (let n = 0; n < 14; n++) { const f = XRun.foe(n, base, pool, R, used, clubTeam); used.push(f.name); assert(f.xi.every(Boolean) && new Set(f.xi.map((p) => p.name)).size === 11, 'состав соперника'); const T = Math.max(66, Math.min(91, base + (XRun.STEP[n] === undefined ? 6 : XRun.STEP[n]))), r = XD.teamRating(f.xi); assert(Math.abs(r - T) <= 5, `${v} матч ${n}: нужен ${T}, вышел ${r} ${f.name}`);
    const c = XRun.steal(form, xi, f.xi); assert(c.length <= 3); c.forEach((x) => { assert(x.p.r > xi[x.i].r && x.p.pos.includes(XD.FORMATIONS[form].slots[x.i].pos)); }); }
}
assert.equal(XRun.stars([2, 1], null), 2); assert.equal(XRun.stars([3, 1], null), 3); assert.equal(XRun.stars([1, 1], { a: [1, 1], b: [1, 0] }), 1); assert.equal(XRun.stars([1, 1], { a: [1, 0], b: [1, 1] }), 0); assert.equal(XRun.stars([5, 1], null, 5), 0); assert.equal(XRun.stars([6, 1], null, 5), 2); assert.equal(XRun.stars([1, 1], null), 0);
// матчи: 11 разных имён, моменты по порядку и внутри матча; доля успеха при случайных решениях
const out = []; for (const g of GREAT_GAMES) {
  const mk = (t) => { assert.equal(t.xi.length, 11, g.id + t.name); assert.equal(new Set(t.xi).size, 11); return { form: t.form, sys: 'new', xi: t.xi.map((x, i) => { const [name, r] = x.split('|'); assert(+r > 70 && +r < 96, x); return { name, r: +r, st: Array(6).fill(+r), pos: [XD.FORMATIONS[t.form].slots[i].pos], club: t.name, lg: t.name, nat: t.name }; }) }; }, A = mk(g.a), B = mk(g.b);
  g.from.duel.forEach((d, i, L) => assert(d[0] > (i ? L[i - 1][0] : g.from.min) && d[0] <= 90, g.id)); let ok = 0; const N = 400;
  for (let i = 0; i < N; i++) { const M = M11.create(A, B, i * 31 + 5); M.min = g.from.min; M.sc = g.from.sc.slice(); M.duel = g.from.duel; M.dn = 0; const r3 = () => Math.floor(R() * 3); while (!M.over || M.q) { if (M.q) M11.resolve(M, r3(), r3()); else M11.step(M, [3, 1]); } let pens = null; if (!g.win && M.sc[0] === M.sc[1]) { const S = M11.shoot(M); while (!S.over) M11.kick(M, S, r3(), r3()); pens = { a: S.k[0], b: S.k[1] }; } if (XRun.stars(M.sc, pens, g.need || 1)) ok++; }
  out.push(`${g.id} ${Math.round(100 * ok / N)}%`); assert(ok / N > 0.06 && ok / N < 0.75, `${g.id}: ${ok / N}`); }
[1, 2, 3, 4].forEach((i) => assert(XD.FORMATIONS[STORY_GAMES[i].form].slots.some((s) => s.pos === STORY_GAMES[i].pos)));
console.log('Режимы 11 на 11: драфты, соперники, эпизоды. Успех вслепую:', out.join(', '));
