// Один и тот же сезон в сильной лиге поднимает рейтинг заметно больше, чем в слабой: у своих, в аренде и во всех линиях.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')(), cards = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
const cl = {}; cards.forEach((c) => { cl[c.club] = c.lg; }); Object.entries(cl).filter(([, l]) => Object.values(D.LEAGUES).some((x) => x.base === l)).forEach(([club, lg]) => { ['ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦП', 'ЦАП', 'ЛВ', 'ПВ', 'ФРВ', 'ФРВ'].forEach((pos, i) => cards.push({ key: `Т${club}${i}`, name: `Игрок ${club} ${i}`, r: 71 + (E.hash(club) % 13) + (i % 3), pos, club, lg, nat: '', born: 1994 + (i % 11) })); });
E.setWorld(...D.world(cards, DB));
// сезон игрока 70 в 20 лет: [линия, голы, пасы, оценка]
const Q = [['FW', 15, 3, 7.1], ['MF', 6, 8, 7.05], ['DF', 2, 1, 7.1], ['GK', 0, 0, 7.05]], F = (lm) => Q.map(([l, g, a, v]) => Math.round(E.rise9(l, (g + a * 0.6) / 30, v, 20, 70, lm, 1))), U = F(66.4), P = F(80.4);
console.log('ФРВ, полузащитник, защитник, вратарь: УПЛ', U.map((x) => '+' + x).join(' '), '| АПЛ', P.map((x) => '+' + x).join(' '));
assert.ok(U[0] === 4 && P[0] >= 6 && P[0] <= 8, `форвард: УПЛ +${U[0]}, АПЛ +${P[0]}`); U.forEach((u, i) => assert.ok(P[i] >= u + 2 && P[i] <= 9, `${Q[i][0]}: УПЛ +${u}, АПЛ +${P[i]}`));
// на деле: тот же сезон у своего игрока и в аренде
const go = (club, lo) => { const s = E.create(club); s.nf = 1; E.camp(s); while (E.next(s)) { E.fast(s); s.ev = null; s.pv = null; } const p = s.sq.find((x) => x.p === 'FW' && !x.ln && !x.lo); delete p.lj; Object.assign(p, { r: 70, r0: 70, pt: 84, y: 2006, x: 0 }); if (lo) { p.lo = 1; p.lx = { c: club, t: 30, gm: 30, mn: 2600, g: 15, a: 3, rs: 30 * 7.1 }; } else Object.assign(p, { gm: 30, g: 15, a: 3, rs: 30 * 7.1 }); return E.seasonR(s).filter((x) => x[0] === p).map((x) => x[2] - x[1])[0] || 0; };
const big = E.W.A.find((c) => { const w = E.W.C.get(c); return w.lg === 'epl' && w.dv === 1; }), me = [go('Черноморец'), go(big), go(big, 1)]; console.log('свой игрок: УПЛ +' + me[0], '| АПЛ +' + me[1], '| аренда в АПЛ +' + me[2]);
assert.ok(me[0] >= 3 && me[1] >= 6 && me[2] >= 6);
console.log('career-level: ok');
// летний бюджет гранда и разовая доплата тем, у кого лето уже началось по старым правилам
{ const s = E.create(big); s.nf = 1; E.camp(s); const b0 = s.bud; s.bud = 0; while (E.next(s)) { E.fast(s); s.ev = null; s.pv = null; } s.bud = 0; s.cash = 5000; E.summary(s); E.nextSeason(s); assert.ok(s.bud > b0 * 0.5, `летом выделили ${s.bud} при старте ${b0}`); const q = JSON.parse(JSON.stringify(s)); delete q.bz9; q.bud = 3000; q.fL.tb = -2000; E.fix(q); assert.ok(q.bud > b0 * 0.5, `доплата: ${q.bud}`); const v = q.bud; E.fix(q); assert.strictEqual(q.bud, v, 'доплата один раз'); console.log('бюджет гранда летом', Math.round(s.bud / 1e3), 'млн из', Math.round(b0 / 1e3)); }
