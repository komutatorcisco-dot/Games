// «Испытание недели» и ежедневное обновление: условия выполнимы, соперники у всех одни, матчи можно и выиграть, и проиграть; ИПК и задания меняются каждый день и не повторяются подряд; награды паками растут.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), ctx = { console, Intl }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/players.js', 'js/data/fcstats.js', 'js/data/fcpos.js', 'js/m11eng.js']) vm.runInContext(fs.readFileSync(f, 'utf8').replace(/^const (\w+)/gm, 'var $1'), ctx);
for (const f of ['js/xdraft/engine.js', 'js/xdraft/run.js', 'js/xdraft/weekrules.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx);
const { XD, M11, WeekRules: W } = ctx, pool = ctx.PLAYERS.filter((p) => ctx.FC_STATS[p.name] && ctx.FC_POS[p.name]).map((p) => ({ name: p.name, r: ctx.FC_STATS[p.name][0], st: ctx.FC_STATS[p.name].slice(1, 7), pos: ctx.FC_POS[p.name].split(' '), club: p.club, lg: p.lg, nat: p.nat }));
const clubTeam = (club, pl) => { let best = null; Object.keys(XD.FORMATIONS).forEach((form) => { const t = new Set(), xi = XD.FORMATIONS[form].slots.map((s) => { const g = (L) => L.filter((p) => !t.has(p.name) && p.pos.includes(s.pos)).sort((a, b) => b.r - a.r)[0], p = g(pl.filter((q) => q.club === club)) || g(pl.filter((q) => q.r <= 84)); t.add(p.name); return p; }), r = XD.teamRating(xi); if (!best || r > best.r) best = { form, xi, r }; }); return best; };
const rnd = XD.rng(5); let prev = '';
for (let w = 0; w < 10; w++) {
  const week = new Date(Date.parse('2026-12-28') + w * 7 * 864e5).toISOString().slice(0, 10), T = W.task(week), F = W.foes(T, pool, clubTeam); assert.notEqual(T.t, prev); prev = T.t;
  assert.equal(F.length, 5); assert.deepEqual(F.map((f) => f.xi.map((p) => p.name)), W.foes(T, pool, clubTeam).map((f) => f.xi.map((p) => p.name)), 'соперники одинаковы у всех');
  assert.equal(new Set(F.map((f) => f.name)).size, 5); const R = F.map((f) => XD.teamRating(f.xi)); assert(R[4] - R[0] >= 4, `от слабого к сильному ${R}`);
  let ok = 0, r0 = 0, tm = null; for (const form of Object.keys(XD.FORMATIONS)) { const xi = W.auto(T, pool, form); if (!W.check(T, xi).length) { ok++; const r = XD.teamRating(xi); if (r > r0) { r0 = r; tm = { form, sys: 'new', xi }; } } } assert(ok >= 4, `${T.t}: готовых составов ${ok}`);
  let win = 0, n = 0; F.forEach((f, i) => { for (let k = 0; k < 24; k++) { const M = M11.create(tm, { form: f.form, sys: 'new', xi: f.xi }, 1000 * w + 50 * i + k); while (!M.over) { if (M.q) { const q = M.q, me = Math.floor(rnd() * 3), bot = M11.bot(M, 1, rnd); M11.resolve(M, q.s ? bot : me, q.s ? me : bot); } else M11.step(M, [2, 2]); } n++; if (M.sc[0] > M.sc[1]) win++; } });
  console.log(`${week} ${T.t} (${T.d}): состав ${r0}, соперники ${R.join('/')}, побед наугад ${Math.round(100 * win / n)}%`); assert(win / n > 0.12 && win / n < 0.75, T.t);
}
// счёт таблицы: больше очков всегда выше любой разницы мячей
assert(W.score([[1, 0], [1, 0], [0, 9], [0, 9], [0, 9]]) > W.score([[9, 0], [2, 2], [2, 2], [0, 1], [0, 1]])); const s = W.read(W.score([[2, 0], [1, 1], [0, 1], [3, 1], [0, 0]])); assert.equal(s.p, 8); assert.equal(s.d, 3); assert(W.score(Array(5).fill([20, 0])) <= 1599);

// день с 10:00 до 10:00 по Европе, зимой и летом
vm.runInContext(`var Store={d:{}};${fs.readFileSync('js/release.js', 'utf8').replace('const Release', 'var Release')}`, ctx); const { Release } = ctx, D = (x) => Date.parse(x);
assert.equal(Release.dayKey(D('2027-01-05T08:59:00Z')), '2027-01-04'); assert.equal(Release.dayKey(D('2027-01-05T09:00:00Z')), '2027-01-05'); assert.equal(Release.dayKey(D('2027-07-05T07:59:00Z')), '2027-07-04'); assert.equal(Release.dayKey(D('2027-07-05T08:00:00Z')), '2027-07-05');
for (const x of ['2027-01-05T08:59:00Z', '2027-03-28T05:00:00Z', '2027-07-05T12:00:00Z', '2027-10-31T03:00:00Z']) { const e = Release.dayEnd(D(x)); assert(e > D(x) && e - D(x) <= 25 * 36e5); assert.notEqual(Release.dayKey(e), Release.dayKey(e - 1000)); }

// задания: четыре разных, вчерашние сегодня не повторяются, за месяц видно почти все
vm.runInContext(`var document={addEventListener(){}},window={},Eco=undefined;${fs.readFileSync('js/rewards.js', 'utf8').replace('const Rewards', 'var Rewards')}`, ctx);
{ const Rw = ctx.Rewards, seen = new Set(); let y = []; for (let k = 0; k < 40; k++) { const d = new Date(D('2027-01-01') + k * 864e5).toISOString().slice(0, 10), L = Rw.dayPick(d, Rw.DAILY); assert.equal(new Set(L).size, 4, d); L.forEach((id) => { assert(Rw.qdef(id), id); assert(!y.includes(id), `${id} два дня подряд`); seen.add(id); }); y = L; } assert(seen.size >= 18, `разных заданий ${seen.size}`);
  // мини-игр в заданиях нет ни в дне, ни в неделе, ни в сезоне
  const src = fs.readFileSync('js/rewards.js', 'utf8'), live = src.slice(src.indexOf('const DAILY'), src.indexOf('const GONE')); assert(!/Wordle|Козыр|Игрок[ао]? дня|дуэл|ng:|act:dly/i.test(live), 'мини-игра в заданиях'); }
// паки за дивизионы: чем выше, тем дороже
vm.runInContext(fs.readFileSync('js/economy.js', 'utf8').replace(/^const (\w+)/gm, 'var $1'), ctx); { const v = (L) => L.reduce((a, lv) => a + ctx.ECON.packs[lv].price, 0), src = fs.readFileSync('js/division.js', 'utf8'), WEEK = JSON.parse(/const WEEK = (\[.*\]);/.exec(src)[1]), P = WEEK.map((x) => v(x[0])); assert(P.every((x, i) => !i || x > P[i - 1]), String(P)); const L = ctx.ECON.league.places.map((x) => v(x[2].packs || [])); assert(L.every((x, i) => !i || x < L[i - 1]), String(L)); console.log('дивизионы', P.join(' '), '· лига', L.join(' ')); }
console.log('weekch ok');
