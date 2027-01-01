// Карьера: сильный сезон поднимает рейтинг в любом возрасте, лето между сезонами идёт по дням, команда учит тактику.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
let cards;
if (process.env.REAL) cards = JSON.parse(fs.readFileSync(process.env.REAL)).cards.map(([key, name, r, pos, club, lg, nat, born]) => ({ key, name, r, pos, club, lg, nat, born }));
else { const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')(); cards = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
  const cl = {}; cards.forEach((c) => { cl[c.club] = c.lg; }); Object.entries(cl).filter(([, l]) => Object.values(D.LEAGUES).some((x) => x.base === l)).forEach(([club, lg]) => { ['ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦП', 'ЦАП', 'ЛВ', 'ПВ', 'ФРВ', 'ФРВ'].forEach((pos, i) => cards.push({ key: `Т${club}${i}`, name: `Игрок ${club} ${i}`, r: 71 + (E.hash(club) % 13) + (i % 3), pos, club, lg, nat: '', born: 1994 + (i % 11) })); }); }
E.setWorld(...D.world(cards, DB));
{ // примеры пользователя: 24 года, 14+6 в Бундеслиге → 77; 25+5 → 80 и выше; 29 лет и сезон жизни → 83–85; обычный сезон не поднимает
  const s = E.create('Майнц'), up = (ln, r, pt, age, gm, g, a, v) => { const p = s.sq.find((x) => x.p === ln); Object.assign(p, { r, pt, r0: r, y: 2026 - age, gm, g, a, rs: gm * v, lj: 0, ln: 0, lo: 0 }); const q = E.seasonR(s).find((x) => x[0] === p); p.gm = 0; return q ? q[2] : r; };
  const a = up('FW', 74, 76, 24, 32, 14, 6, 7.1), b = up('FW', 74, 74, 24, 30, 25, 5, 7.7), c = up('FW', 80, 80, 29, 40, 22, 13, 7.5), d = up('FW', 74, 76, 26, 32, 8, 4, 6.8);
  assert(a >= 76 && a <= 78, `14+6: ${a}`); assert(b >= 80 && b <= 84, `25+5: ${b}`); assert(c >= 83 && c <= 85, `29 лет: ${c}`); assert(d <= 75, `обычный: ${d}`); }
{ // лето: есть отпуск и товарищеские, дни идут до первого матча, окно открыто с 1 июля
  const s = E.create('Майнц'); s.cal = []; E.nextSeason(s); assert(E.isSum(s), 'после сезона лето'); }
{ // тактика: знание растёт от матчей и даёт от −3% до +5%
  const s = E.create('Майнц'), t = 'cnt'; s.tw = { [t]: 0 }; assert(E.twK(s, t) < 0 && E.twK(s, t) >= -0.031); s.tw[t] = 100; assert(E.twK(s, t) > 0.04 && E.twK(s, t) <= 0.051); }
console.log('Лето, развитие и тактика: верно');
