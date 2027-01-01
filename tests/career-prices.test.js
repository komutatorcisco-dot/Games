// Цены: одинаковый игрок из гранда дороже, вне пяти главных лиг дешевле и не больше 100 млн, вратарь и защитник дешевле нападающего
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path');
const E = require('../js/careereng.js'), D = require('../js/careerdata.js'), DB = require('../js/data/careerdb.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
const base = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), at = ['Барселона', 'Мальорка', 'Порту', 'Шахтёр', 'Бешикташ'], lg = ['Ла Лига', 'Ла Лига', 'Португалия', 'Украина', 'Турция'], PS = { GK: 'ВРТ', DF: 'ЦЗ', MF: 'ЦП', FW: 'ФРВ' };
const top = []; for (let i = 0; i < 14; i++) top.push({ key: 'Г' + i, name: 'Гранд ' + i, r: 88, pos: PS[['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW', 'DF', 'MF', 'FW'][i]], club: 'Барселона', lg: 'Ла Лига', nat: 'Испания', born: 1998 });
at.forEach((club, i) => Object.entries(PS).forEach(([k, pos]) => [82, 90].forEach((r) => top.push({ key: `${club}|${k}|${r}`, name: `Тест ${i}${k}${r}`, r, pos, club, lg: lg[i], nat: 'Испания', born: r > 85 ? 2003 : 2004 }))));
E.setWorld(...D.world(base.concat(top), DB)); const s = E.create('ЛНЗ'); E.camp(s); const v = (c, k, r = 82) => E.valW(s, E.W.P.get(`${c}|${k}|${r}`)), a = (c, k, r = 82) => E.ask(s, `${c}|${k}|${r}`);
for (const k of ['GK', 'DF', 'MF', 'FW']) { assert(v('Барселона', k) > v('Мальорка', k) * 1.1, 'гранд дороже: ' + k); for (const c of at.slice(2)) { assert(v(c, k) < v('Барселона', k) * 0.85, c); assert(a(c, k, 90) < 1e5, c + ': вне топ-5 сотни нет'); } }
for (const c of at.slice(0, 2)) { assert(v(c, 'GK') < v(c, 'DF') && v(c, 'DF') < v(c, 'MF') && v(c, 'MF') < v(c, 'FW'), 'линии: ' + c); }
assert(a('Барселона', 'FW', 90) > 2e5, 'суперзвезду дешевле двухсот не отдают'); assert(E.ask(s, 'Барселона|FW|90') < 3.6e5);
{ // купили дёшево в слабой лиге — сразу дорого не продать
  const q = E.create('Барселона'); E.camp(q); q.bud = 1e6; q.sq.splice(-8); const k = 'Порту|FW|82', p0 = E.ask(q, k), b = E.buy(q, k, p0, { w: 1, y: 4 }); assert(b, 'покупка прошла'); { const now = E.valM(q, b.p); assert(now < p0 * 1.1, `купили за ${p0}, стоит ${now}`); b.p.lt = 0; b.p.gm = 50; const later = E.valM(q, Object.assign(b.p, { rs: 50 * 6.7, g: 0, a: 0 })); assert(later >= now, 'сыграл сезон в гранде и подорожал'); }
}
console.log('Цены 82/22 года, нападающий, млн:', at.map((c) => `${c} ${Math.round(v(c, 'FW') / 1e3)}, просят ${Math.round(a(c, 'FW') / 1e3)}`).join('; '), '| суперзвезда', Math.round(a('Барселона', 'FW', 90) / 1e3));
