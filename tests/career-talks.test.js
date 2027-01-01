// Переговоры: купить можно и без скаутов, кнопка всегда получает ответ или понятную причину, подсказка о шансах не врёт.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js');
let cards;
if (process.env.REAL) cards = JSON.parse(fs.readFileSync(process.env.REAL)).cards.map(([key, name, r, pos, club, lg, nat, born]) => ({ key, name, r, pos, club, lg, nat, born }));
else { const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')(); cards = LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born }));
  const cl = {}; cards.forEach((c) => { cl[c.club] = c.lg; }); Object.entries(cl).filter(([, l]) => Object.values(D.LEAGUES).some((x) => x.base === l)).forEach(([club, lg]) => { ['ВРТ', 'ЦЗ', 'ЦЗ', 'ЛЗ', 'ПЗ', 'ЦП', 'ЦП', 'ЦАП', 'ЛВ', 'ПВ', 'ФРВ', 'ФРВ'].forEach((pos, i) => cards.push({ key: `Т${club}${i}`, name: `Игрок ${club} ${i}`, r: 71 + (E.hash(club) % 13) + (i % 3), pos, club, lg, nat: '', born: 1994 + (i % 11) })); }); }
E.setWorld(...D.world(cards, DB));
const { W } = E; let sure = 0, bought = 0, tries = 0;
for (const club of ['Дженоа', 'Реал Сосьедад', 'Аякс', 'Вольфсбург']) {
  const s = E.create(club); s.bud = 9e6; s.bo = 1e6; s.fog = 1; s.kn = {};
  const L = E.search(s, {}, 3000).filter((q) => E.clubOf(s, q.p.k) && E.wants(s, q.p) && E.wantW(s, q.p) * 2.5 < E.wbud(s) && !E.known(s, q.p.k) && !E.whyNo(s, q.p.k).includes('враг')).slice(0, 12); assert.ok(L.length > 3, club + ' есть кого купить без просмотра: ' + L.length);
  L.forEach(({ p }, i) => {
    const k = p.k; if (E.deal(s, k) && E.deal(s, k).no) return; E.dealOf(s, k); const ref = E.clubAsk(s, k), v = Math.max(1, Math.round(ref * [0.5, 0.7, 0.86, 1][i % 4])), d = E.daring(s, k, v / ref); let x = E.buyTalk(s, k, { n: v, l: 0, b: 0, so: 0 }); tries++;
    if (!x) { assert.ok(E.whyNo(s, k).length > 5, 'есть причина'); return; }
    if (d === 4) { assert.strictEqual(x, 'ok'); sure++; } if (d === 0) assert.ok(x !== 'ok', 'обидное не принимают'); if (d === 1) assert.ok(x !== 'ok', '«скорее откажут» и правда отказ');
    if (x !== 'ok' && !E.deal(s, k).no) x = E.buyTalk(s, k, { n: E.clubAsk(s, k), l: 0, b: 0, so: 0 }); if (x !== 'ok') { assert.ok(E.whyNo(s, k)); return; }
    const o = { w: 0, sb: 0, y: 3 }, wx = E.wish(s, p) === '$' ? 'up' : E.wish(s, p); o.w = E.wAsk(s, k, wx, o); assert.strictEqual(E.dareW(1, 3, 0), 4); if (o.w > E.wbud(s)) s.sq.filter((q) => !s.xi.includes(q.i)).slice(0, 3).forEach((q) => { s.sq.splice(s.sq.indexOf(q), 1); }); const r = E.sign9(s, k, () => E.wageTalk(s, k, wx, o)); if (r && r.p) bought++; else if (r === 'cap') assert.ok(o.w > E.wbud(s), 'лимит зарплат'); else assert.ok(r || E.whyNo(s, k).length > 5);
  });
}
assert.ok(sure > 3 && bought > 5, `сразу ${sure}, куплено ${bought} из ${tries}`);
console.log('career-talks ok', sure, bought, tries);
