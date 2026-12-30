// Разнообразие карьеры: новости разными словами, ситуации на поле, внезапные случаи, вопросы перед матчем.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'), N = require('../js/careernews.js'), F = require('../js/careerlife.js'), S = require('../js/careerside.js'), T = E.TALK();
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const bad = /[{}$]|undefined|NaN|null/;
// каждая новость сохраняет имена и числа, вариант не прыгает
const hit = new Set(), sur = new Set(), pr = new Set(), words = {}; let n = 0, small = 0;
const news = (x) => { const t = N.text(x); assert.strictEqual(t, N.text(x)); assert.ok(t && !bad.test(t), t); const i = N.RULES.findIndex(([k]) => k.test(x.x)); if (i < 0) return; hit.add(i); const m = N.RULES[i][0].exec(x.x); m.slice(1).forEach((v) => assert.ok(t.includes(v), `${x.x} → ${t}`)); (words[i] = words[i] || new Set()).add(t.replace(new RegExp(m.slice(1).map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'), '#')); };
N.RULES.forEach(([k, a]) => { const c = (k.source.match(/\((?!\?)/g) || []).length; a.forEach((t) => { for (let i = 1; i <= c; i++) assert.ok(t.includes('$' + i), `нет $${i}: ${t}`); assert.ok(!t.includes('$' + (c + 1)), t); }); });
['Черноморец', 'Динамо Киев', 'Ливерпуль'].forEach((c) => { const s = E.create(c); for (let i = 0; i < 75; i++) { if (!E.next(s)) { E.nextSeason(s); s.aw = 0; continue; } const L0 = new Set(s.msg); s.ev = null; s.pv = null; if (!E.fast(s)) break; n++; s.msg.filter((x) => !L0.has(x)).forEach(news); if (s.sp9 && s.sp9[0] !== s.z9) { small++; s.z9 = s.sp9[0]; sur.add(s.z9); } assert.ok(s.bud >= 0 && s.mor <= 100); } });
assert.ok(hit.size > 14, `сработало правил ${hit.size}`); assert.ok(Object.values(words).filter((w) => w.size > 2).length > 6); assert.ok(small / n > 0.06 /* случайная доля: обычно 0,12–0,23, изредка 0,095 */ && small / n < 0.4 && sur.size > 10, `${small}/${n} ${sur.size}`);
D.SURP.forEach(([t, k, x]) => assert.ok(!!k === x.includes('{n}'), x));
// все ситуации у скамейки: у каждого ответа есть итог при удаче и неудаче
{ const s = E.create('Динамо Киев'), m = E.next(s), o = E.opp(s, m); assert.ok(Object.keys(S.EP).length > 45); Object.entries(S.EP).forEach(([id, e]) => { assert.ok(e.o.length > 1 && e.o.length < 4, id); e.o.forEach((x, k) => [0, 0.99].forEach((u) => { const L = E.live(s, m); L.min = 70; const F9 = s.xi.map((i) => E.by(s, i)), p = e.p ? e.p(F9.slice(), s, L) || F9[3] : null; L.q9 = { id, i: p ? p.i : 0 }; const a = S.act(s, L, o, k, () => u); assert.ok(x[0].length < 44 && a.t.length < 70 && [-1, 0, 1].includes(a.v) && !bad.test(a.t), `${id} ${x[0]}`); })); }); }
// вопросы перед матчем: пять на каждый повод, ответы в том же порядке
['derby', 'big', 'bad', 'rival'].forEach((w) => { for (let v = 0; v < 5; v++) { const q = F.prQ({ k: 'press', w, v }); assert.strictEqual(q.length, 4); assert.deepStrictEqual(q.slice(1).map((x) => x[1]), ['calm', 'bold', 'fire']); q.slice(1).forEach((x) => assert.ok(x[0].length < 43, x[0])); pr.add(q[0]); } }); assert.strictEqual(pr.size, 20); assert.ok(F.prQ({ w: 'bad' })[0]);
// разговоры: повторов в списках нет
Object.values(T.T).forEach((t) => Object.values(t.s).forEach((q) => { assert.strictEqual(new Set(q.say).size, q.say.length); assert.ok(q.r.length >= 4); q.r.forEach((x) => assert.ok(T.OK[x[0]] && x[1].length < 52, x[1])); }));
{ const s = E.create('Динамо Киев'); ['team', 'foe'].forEach((t) => { const q = E.talkOpen(s, s.sq[3].i, t); assert.ok(q && q.say && q.r.length === 4); }); }
console.log(`career-words ok: матчей ${n}, правил ${hit.size}, случаев ${small}`);
