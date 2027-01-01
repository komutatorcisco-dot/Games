// Матч 11 на 11: одинаков у обоих игроков онлайн, восстанавливается, решения влияют, сила важна, пенальти заканчиваются.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/players.js', 'js/data/fcstats.js', 'js/data/fcpos.js', 'js/m11eng.js']) vm.runInContext(fs.readFileSync(f, 'utf8').replace(/^const (\w+)/gm, 'var $1'), ctx);
vm.runInContext(fs.readFileSync('js/xdraft/engine.js', 'utf8'), ctx); const { XD, M11 } = ctx, R = XD.rng(11);
const pool = ctx.PLAYERS.filter((p) => ctx.FC_STATS[p.name] && ctx.FC_POS[p.name]).map((p) => ({ name: p.name, r: ctx.FC_STATS[p.name][0], st: ctx.FC_STATS[p.name].slice(1, 7), pos: ctx.FC_POS[p.name].split(' '), club: p.club, lg: p.lg, nat: p.nat }));
const mk = (l) => ({ ...XD.botTeam(l, pool, 'new', R), sys: 'new' }), res = (M) => JSON.stringify([M.sc, M.ev, M.ch, M.on]);
function play(A, B, seed, pick) { const M = M11.create(A, B, seed); let n = 0; while (!M.over || M.q) { assert(++n < 400); if (M.q) { const s = M.q.s, p = [pick(M, 0), pick(M, 1)]; M11.resolve(M, p[s], p[1 - s]); } else M11.step(M, [Math.floor(R() * 5), Math.floor(R() * 5)]); } return M; }
const rnd = () => Math.floor(R() * 3);
for (const form of Object.keys(XD.FORMATIONS)) { const A = mk('normal'); const B = { ...mk('normal'), form }; const M = play(A, B, 5, rnd); assert.equal(M.min, 90); assert.equal(M.dn, 5); }
for (let i = 0; i < 60; i++) {
  const A = mk('normal'), B = mk('hard'), M = play(A, B, i * 7919, rnd), C = JSON.parse(JSON.stringify([A, B])); // второй телефон получает состав через JSON
  assert.equal(res(M11.replay(C[0], C[1], i * 7919, JSON.parse(JSON.stringify(M.rec)))), res(M), 'повтор из записи совпадает');
  const S = M11.shoot(M); let n = 0; while (!S.over) { assert(++n < 200); M11.kick(M, S, rnd(), rnd()); } assert.notEqual(S.sc[0], S.sc[1]); assert.equal(M.sc.join(), M.ev.reduce((x, e) => (e.k === 'goal' && x[e.s]++, x), [0, 0]).join());
}
// решения: кто читает соперника, забивает и пропускает иначе, чем кто не угадывает
const g = { read: [0, 0], miss: [0, 0] }; let hardW = 0, easyW = 0;
for (let i = 0; i < 500; i++) {
  const M = play(mk('normal'), mk('normal'), i, rnd); M.ev.filter((e) => e.q).forEach((e) => { const k = e.read ? 'read' : 'miss'; g[k][0]++; if (e.k === 'goal') g[k][1]++; });
  const H = play(mk('hard'), mk('easy'), i, rnd); if (H.sc[0] > H.sc[1]) hardW++; else if (H.sc[0] < H.sc[1]) easyW++;
}
const f = (k) => g[k][1] / g[k][0]; assert(f('miss') > f('read') * 2.5 && f('miss') > 0.35 && f('miss') < 0.65, JSON.stringify(g)); assert(hardW > 340 && easyW < 80 && easyW > 5, `${hardW}/${easyW}`);
console.log(`Матч 11: 60 повторов совпали, гол после угаданного ${Math.round(f('read') * 100)}%, после неугаданного ${Math.round(f('miss') * 100)}%, сильный выиграл ${hardW} из 500, слабый ${easyW}`);

// дивизионы: голов больше обычного, но не баскетбол; правила берём из самой игры
{ const src = fs.readFileSync('js/division.js', 'utf8'), P = Function('return ' + src.match(/const PLAN = (\{[^}]*\})/)[1])(), mean = (x) => { let g = 0; for (let i = 0; i < 400; i++) { const M = M11.plan(M11.create(mk('normal'), mk('normal'), i * 31), x); while (!M.over || M.q) { if (M.q) M11.resolve(M, rnd(), rnd()); else M11.step(M, [2, 2]); } g += M.sc[0] + M.sc[1]; } return g / 400; }, a = mean(null), b = mean(P);
  assert(b > a + 0.8 && b > 3.8 && b < 4.9, `${a} → ${b}`); assert(/plan: PLAN/.test(src)); console.log(`Дивизионы: ${b.toFixed(1)} гола за матч, обычный матч ${a.toFixed(1)}`); }
