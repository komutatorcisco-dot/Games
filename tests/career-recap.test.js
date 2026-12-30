// Итоги сезона считаются из настоящих матчей, топ-клуб приходит за талантом, обещания проверяются летом.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
let cards;
if (process.env.REAL) cards = JSON.parse(fs.readFileSync(process.env.REAL)).cards.map(([key, name, r, pos, club, lg, nat, born]) => ({ key, name, r, pos, club, lg, nat, born }));
else { const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')(); cards = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
  const cl = {}; cards.forEach((c) => { cl[c.club] = c.lg; }); Object.entries(cl).filter(([, l]) => Object.values(D.LEAGUES).some((x) => x.base === l)).forEach(([club, lg]) => { ['ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦП', 'ЦАП', 'ЛВ', 'ПВ', 'ФРВ', 'ФРВ'].forEach((pos, i) => cards.push({ key: `Т${club}${i}`, name: `Игрок ${club} ${i}`, r: 71 + (E.hash(club) % 13) + (i % 3), pos, club, lg, nat: '', born: 1994 + (i % 11) })); }); }
E.setWorld(...D.world(cards, DB));
const { W } = E;
const Q = W.C.has('Шахтёр') ? 'Шахтёр' : W.A.find((c) => W.C.get(c).lg === 'ukr' && W.C.get(c).dv === 1);
global.CareerMoments = require('../js/careermoments.js'); global.CareerField = require('../js/careerfield.js');
const R = require('../js/careerrecap.js'), H = require('../js/careerhunt.js');
const game = (s) => { E.arrive(s); E.auto(s); const m = E.next(s), o = E.opp(s, m), L = E.live(s, m); while (L.min < 90) { E.helper(s, L); E.tick(s, L, o); } E.finish(s, m, o, L.sc, L.ev.filter((e) => e.k === 'goal' && !e.side).map((e) => e.who), 'sim', Math.random, L); s.ev = null; s.pv = null; return L; };
// очки по xG: равные моменты — поровну, больше моментов — больше очков
{ const a = R.xPts([1.5, 1.5]), b = R.xPts([2.5, 0.5]), c = R.xPts([0.5, 2.5]); assert.ok(a > 1.2 && a < 1.5 && b > 2.3 && c < 0.6 && b < 3 && c > 0); }
const club = ['Шахтёр', 'Динамо Киев', 'Брага'].find((c) => W.C.has(c)) || W.A.slice().sort((a, b) => W.C.get(b).s0 - W.C.get(a).s0)[40];
{ const s = E.create(club); s.nf = 1; E.camp(s); let g = 0, ours = 0; while (E.next(s) && g++ < 90) { const L = game(s); L.ev.forEach((e) => { if (e.k !== 'goal' || e.side) return; ours++; assert.ok(e.tr && e.tr.length >= 2 && e.tr.length <= 7, 'путь мяча у гола'); assert.strictEqual(e.tr[e.tr.length - 1][1], 105); assert.ok(e.tr.every(([x, y]) => x >= 0 && x <= 68 && y >= 0 && y <= 105)); }); }
  assert.ok(ours > 5); const q = R.build(s), P = R.pages(q); ['top', 'match', 'goal', 'star', 'xg', 'end'].forEach((k) => assert.ok(P.includes(k), k)); assert.strictEqual(q.w + q.d + q.l, E.tours(s)); assert.strictEqual(q.x.p, q.w * 3 + q.d, 'очки те же, что в таблице'); assert.strictEqual(q.x.d, q.x.p - q.x.x); assert.ok(q.x.all && q.g.id && q.m.sc);
  assert.ok(JSON.stringify(s.ry).length < 1200, 'в сохранении итоги короткие');
  const old = JSON.parse(JSON.stringify(s)); delete old.ry; old.cal.forEach((c) => { delete c.xq; }); const z = R.pages(R.build(old)); assert.ok(z.includes('top') && z.includes('star') && z.includes('end') && !z.includes('xg') && !z.includes('goal'), 'старое сохранение не падает');
  E.nextSeason(s); assert.strictEqual(R.build(s).m, null, 'прошлые итоги не попадают в новый сезон'); }
// погоня за талантом
const setup = () => { const s = E.create(club); s.nf = 1; E.camp(s); for (let i = 0; i < 5; i++) game(s); if (s.oh) H.end(s); const p = s.sq.filter((x) => E.mayGo(s, x)).sort((a, b) => b.pt - a.pt)[0], c = W.A.filter((x) => x !== s.club).sort((a, b) => W.C.get(b).w - W.C.get(a).w)[0]; H.start(s, p, c); H.ask(s, s.oh, () => 0.5); return { s, p, c }; };
{ const { s, p, c } = setup(), b = H.mine(s); assert.ok(b && b.i === p.i && b.c === c && b.$ > 0 && H.live(s)); assert.strictEqual(E.bids(s).filter((x) => x.hu).length, 1); const h = p.h; assert.ok(H.refuse(s)); assert.ok(p.h < h && !H.mine(s), 'отказ расстроил игрока'); assert.strictEqual(H.keep(s, 'pay'), null); }
{ const { s, p } = setup(); s.up.wx = 0; const w = E.wageOf(s, p), can = !H.can(s, 'pay'), o0 = H.odds(s, 'cup'); assert.ok(H.wage(s, p) > w); if (can) { assert.strictEqual(H.keep(s, 'pay', () => 0.999).ok, 0); assert.ok(H.live(s), 'после неудачи разговор продолжается'); assert.ok(H.can(s, 'pay')); assert.ok(H.odds(s, 'cup') > o0, 'прибавка к зарплате помогает и обещанию'); }
  const r = H.keep(s, 'cup', () => 0); assert.ok(r.ok && p.hvw && p.hvw.k === 'cup' && !s.oh && !H.mine(s)); if (can) assert.ok(E.wageOf(s, p) > w, 'зарплата выросла');
  const kid = s.sq.find((x) => x !== p); kid.ow = 1; const kh = kid.h; s.season = p.hvw.s; const h = p.h; s.cups = []; H.year(s, { eu: null }); assert.ok(p.h < h && p.hbr && !p.hvw, 'слово не сдержал'); assert.ok(kid.ow === 1 && kid.h === kh && !kid.hbr, 'воспитанника обещание не касается'); p.hvw = { k: 'cup', s: s.season }; delete p.hbr; s.cups.push(['cu', s.season, s.club]); p.h = 50; H.year(s, { eu: null }); assert.ok(p.h > 50 && !p.hbr, 'слово сдержал'); }
{ const { s, p, c } = setup(), b = H.mine(s); assert.ok(E.sold9(s, p.i, c, b.$)); assert.strictEqual(H.cur(s), null, 'продан: погони больше нет'); game(s); assert.ok(!s.oh || s.oh.i !== p.i); }
{ let n = 0; const s = E.create(club); s.nf = 1; E.camp(s); let g = 0; while (E.next(s) && g++ < 90) { game(s); assert.ok(E.bids(s).filter((x) => x.hu).length < 2); if (H.live(s) && !s.oh.no) H.refuse(s); n = (s.ohn || {}).n || 0; } assert.ok(n <= 2, 'не больше двух за сезон'); JSON.parse(JSON.stringify(s)); }
console.log('career-recap: ok');
