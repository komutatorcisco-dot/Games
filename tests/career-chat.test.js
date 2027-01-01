// Чат с игроками и пресс-конференция: поводы, ответы, обещания проверяются матчами.
require('./seed.js');
const assert = require('assert'), fs = require('fs'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'); require('../js/careerlife.js'); const C = require('../js/careerchat.js'), T = require('../js/data/careerchats.js'), P = require('../js/data/careerpress.js');
const LOW = new Function(fs.readFileSync(__dirname + '/../js/data/cards-low.js', 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
const mk = () => { const s = E.create('Динамо Киев'); E.camp && E.camp(s); return s; }, play = (s) => { s.ev = null; s.pv = null; return E.fast(s); };
// тексты: на каждую тему четыре ответа, у вопроса прессы три
Object.entries(T.T).forEach(([k, x]) => { assert.ok(x.say.length > 1 && x.r.length === 4, k); x.r.forEach((o) => { assert.ok(o[1].length < 46 && o[2].length && o[3].length, o[1]); if (o[4] && o[4].vow) assert.ok(T.KEPT[o[4].vow[0]] && T.BROKE[o[4].vow[0]]); }); });
Object.entries(P).forEach(([k, L]) => L.forEach((x) => { assert.strictEqual(x.length, 4, k); x.slice(1).forEach((y) => assert.ok(y[0].length < 43 && y[1] && y[4], y[0])); }));
// на каждое письмо игрока можно ответить: и на вопрос, и на то, что он написал сам
{
  const N = []; Object.values(P).forEach((L) => L.forEach((x) => x.slice(1).forEach((y) => y[5] && y[5].ch && N.push(y[5].ch)))); assert.deepStrictEqual(Object.keys(T.SOFT.PRESS).filter((t) => !N.includes(t)), [], 'лишний ответ');
  ['KEPT', 'BROKE'].forEach((g) => Object.values(T[g]).forEach((L) => N.push(...L))); N.push(...T.LATE); const s = mk(), p = s.sq.find((x) => x.p === 'FW');
  N.forEach((t) => { s.pch = { L: [{ i: p.i, u: 1, m: [[0, t, 1, 1100]] }], n: 3, w: 1 }; const o = C.soft(s, p.i); assert.ok(o.length > 1, t); o.forEach((x) => assert.ok(x.length === 4 && x[1].length < 46 && x[2] && x[3], x[1])); });
  const h0 = p.h = 50, tk = p.tk, x = C.sayS(s, p.i, 0, () => 0), c = C.get(s, p.i); assert.ok(x.ok && p.h === h0 + 3 && c.m.length === 3 && c.m[1][0] === 1 && !c.u && p.tk === tk); assert.strictEqual(C.soft(s, p.i).length, 0, 'второй раз не ответить'); assert.strictEqual(C.sayS(s, p.i, 0), null);
}
// обещание стартов: выполнено и нарушено
{ const s = mk(); s.au = 0; for (let i = 0; i < 5; i++) play(s); const p = s.sq.find((q) => !s.xi.includes(q.i) && q.p !== 'GK' && !E.out(q) && !q.vw && !q.lo && q.h < 90 && !C.get(s, q.i)); /* с ним ещё не переписывались сами */ C.start(s, p, 'play', () => 0); const c = C.get(s, p.i); assert.ok(c.u && c.m.length === 3 && !/[{}]/.test(c.m.map((m) => m[1]).join())); assert.strictEqual(C.options(s, p.i).length, 4);
  const h = p.h; let x = C.say(s, p.i, 0, () => 0); assert.ok(x.ok && p.vw && p.vw.k === 'st' && p.h > h); assert.ok(!C.get(s, p.i).q); assert.strictEqual(C.vowT(p.vw), '3 старта за 6 матчей');
  let n = 0; while (p.vw && n++ < 12) { p.inj = 0; p.ban = 0; p.f = 95; const k = s.xi.findIndex((i) => E.by(s, i).p === p.p); if (!s.xi.includes(p.i)) s.xi[k] = p.i; play(s); } assert.ok(!p.vw && !p.bw && n < 7, 'обещание выполнено'); assert.ok(C.get(s, p.i).m.some((m) => T.KEPT.st.includes(m[1])));
  p.vw = { k: 'st', n: 3, m: 6, t: 6, g: 0, s: s.season }; n = 0; while (p.vw && n++ < 9) { p.inj = 0; p.ban = 0; if (s.xi.includes(p.i)) { const q = s.sq.find((z) => z.p === p.p && !s.xi.includes(z.i) && !E.out(z)); s.xi[s.xi.indexOf(p.i)] = q.i; } play(s); } assert.ok(!p.vw && p.bw === 1 && n < 6, 'нарушено раньше срока: уже не успеть'); { const lo = C.chance(p, 'promise'); p.bw = 0; assert.ok(C.chance(p, 'promise') > lo, 'второй раз верит хуже'); } }
// второй вопрос, отдых, контракт
{ const s = mk(), p = s.sq.find((q) => !q.ln); C.start(s, p, 'play', () => 0); const x = C.say(s, p.i, 1, () => 0); assert.ok(x.next && C.options(s, p.i).length === 3); C.say(s, p.i, 0, () => 0); assert.ok(!C.get(s, p.i).q); p.vw = { k: 'rn', n: 1, m: 5, t: 5, g: 0, s: s.season }; p.c = s.season; p.h = 70; s.bud = 1e9; assert.ok(E.renew(s, p.i) > 0 && !p.vw); }
// тренер пишет первым, разговор сохраняется
{ const s = mk(), p = s.sq[4]; assert.ok(C.ask(s, p.i, 'life')); assert.strictEqual(C.ask(s, p.i, 'form'), null); JSON.parse(JSON.stringify(s)); assert.ok(C.reply(s, p.i, 0) && p.tk === 2); assert.strictEqual(C.fresh(s).length, 0); }
// несколько сезонов: пишут не слишком часто, все тексты заполнены, пресса после ярких матчей, старые сохранения живут
{ let ask = 0, conf = 0, n = 0; const seen = {}, top = {}; for (let k = 0; k < 4; k++) { const s = E.create(['Динамо Киев', 'Черноморец', 'Реал Мадрид', 'Шахтёр'][k]); for (let i = 0; i < 90; i++) { if (!E.next(s)) { E.nextSeason(s); s.aw = 0; continue; } if (!play(s)) break; n++;
    C.fresh(s).forEach((c) => { c.m.forEach((m) => assert.ok(m[1] && !/[{}]|undefined|NaN/.test(m[1]), m[1])); if (c.q) { const L = C.options(s, c.i); assert.ok(L.length >= 3, c.q.k); if (c.q.k) { top[c.q.k] = (top[c.q.k] || 0) + 1; ask++; } while (C.get(s, c.i).q) assert.ok(C.say(s, c.i, C.options(s, c.i)[i % C.options(s, c.i).length][0])); } C.read(s, c.i); });
    if (C.press(s)) { conf++; const c = C.press(s); assert.ok(c.Q.length > 1); while (C.pq(s)) { const v = C.pView(s, C.pq(s)); assert.ok(v.man && v.a.length === 3 && !/[{}]|undefined|NaN/.test(v.q + v.a.join()), v.q); seen[C.pq(s).k] = (seen[C.pq(s).k] || 0) + 1; const a = C.answer(s, i % 3); assert.ok(a && !/[{}]|undefined/.test(a.s + a.e)); C.next(s); } C.leave(s); }
    s.sq.forEach((p) => assert.ok(p.h >= 0 && p.h <= 100)); assert.ok(JSON.stringify(s.pch).length < 60000); } }
  console.log(`матчей ${n}, писем ${ask}, пресс ${conf}`, JSON.stringify(top), Object.keys(seen).length, JSON.stringify(seen)); assert.ok(ask / n > 0.12 && ask / n < 0.6 && conf / n > 0.15 && conf / n < 0.75); assert.ok(Object.keys(seen).length > 18 && Object.keys(top).length > 6); }
// у вопроса свои ответы: на стрижку не отвечают про самокат
{ const T = require('../js/data/careerchats.js'), all = Object.entries(T.T).flatMap(([k, t]) => t.say.map((q) => [k, q])); let n = 0; Object.entries(T.OWN).forEach(([q, O]) => { const at = all.find((x) => x[1] === q); assert.ok(at, 'нет такой фразы: ' + q); const k = at[0], tt = T.T[k], i = tt.say.indexOf(q); O.forEach((o) => { assert.ok(o.length >= 4 && o[1] && o[2][0] && o[3][0], q); assert.ok(tt.r.concat(tt.m || []).some((b) => b[0] === o[0]), q + ' тон ' + o[0]); });
    const s = mk(), p = s.sq[3], say = tt.say; tt.say = [q]; C.start(s, p, k, () => 0.9); tt.say = say; const r = C.get(s, p.i).q.r; assert.strictEqual(r.length, 4, q); O.forEach((o) => assert.ok(r.some((x) => x[1] === o[1]), q + ' → ' + o[1])); assert.strictEqual(new Set(r.map((x) => x[0])).size, 4, q); n++; });
  const s = mk(), p = s.sq[3], say = T.T.fun.say; T.T.fun.say = [say.find((x) => x.includes('подстригся'))]; C.start(s, p, 'fun', () => 0.9); T.T.fun.say = say; assert.ok(!C.get(s, p.i).q.r.some((x) => /прокатишь|два круга/i.test(x[1]))); console.log('своих ответов', n); }
console.log('career-chat ok');
