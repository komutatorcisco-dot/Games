// Карьера: чат с игроками и пресс-конференция после матча. Только правила, экраны в careerchatui.js.
// Игрок пишет сам, когда есть повод (минуты, контракт, форма, усталость). Обещания проверяются матчами. Всё лежит в s.pch:
// L — чаты { i, u — не прочитано, m — сообщения [кто, текст, день, минута], q — вопрос ждёт ответа, a — сколько матчей ждёт }, n — счётчик матчей, w — пауза, pc — пресса.
'use strict';
const CareerChat = ((E) => {
  const R = Math.random, cl = (v, a, b) => Math.max(a, Math.min(b, v)), any = (L, r = R) => L[Math.floor(r() * L.length)], node = typeof module !== 'undefined';
  const C = () => (typeof CAREER_CHATS !== 'undefined' ? CAREER_CHATS : node ? require('./data/careerchats.js') : null), P9 = () => (typeof CAREER_PRESS !== 'undefined' ? CAREER_PRESS : node ? require('./data/careerpress.js') : null);
  let X = null;
  const st = (s) => (s.pch = s.pch || { L: [], n: 0, w: 1 }), by = (s, i) => s.sq.find((p) => p.i === i), sn = (p) => X.sn(p.t);
  const pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
  const mins = (p) => (p.m5 || []).reduce((a, b) => a + b, 0), fill = (s, p, t) => t.replace('{mn}', `${mins(p)} ${pl(mins(p), 'минуту', 'минуты', 'минут')}`).replace('{age}', p ? E.ageOf(s, p) : '').replace('{club}', s.club);
  const hp = (p, v) => { p.h = cl(p.h + v, 0, 100); }, mor = (s, v) => { s.mor = cl(s.mor + v, 10, 100); };

  // ---------- чаты ----------
  const box = (s, i) => { const K = st(s); let c = K.L.find((x) => x.i === i); if (!c) { c = { i, u: 0, m: [] }; K.L.unshift(c); } return c; };
  function put(s, c, who, t, gap = 1) { const l = c.m[c.m.length - 1], d = E.day(s), m = l && l[2] === d ? Math.min(1439, l[3] + gap) : 1080 + Math.floor((E.hash(`${s.seed}.${c.i}.${d}`) % 210)); c.m.push([who, t, d, m]); if (c.m.length > 16) c.m = c.m.slice(-16); const K = st(s); K.L = [c, ...K.L.filter((x) => x !== c)].slice(0, 24); return c; }
  const list = (s) => (s.pch && !s.nat ? s.pch.L.filter((c) => c.m.length && by(s, c.i)) : []), fresh = (s) => list(s).filter((c) => c.u || (c.q && !c.q.mine)), get = (s, i) => list(s).find((c) => c.i === i) || null;
  const read = (s, i) => { const c = get(s, i); if (c) c.u = 0; };
  // вопрос хранится целиком: [тон, текст, если да, если нет, доп]
  const quest = (k, r) => ({ k, r });
  // два последних ответа иногда меняются на запасные: одна и та же тема звучит по-разному
  function mixR(x, r) { const L = x.r.slice(); (x.m || []).forEach((o, i) => { if (r() > 0.5) L[2 + i] = o; }); return L; }
  // на эту фразу есть свои ответы — берём их на место общих с тем же тоном
  function ownR(T, k, q0, r) { const O = (T.OWN || {})[q0]; if (!O) return mixR(T.T[k], r); const B = T.T[k].r, L = B.map((o) => O.find((x) => x[0] === o[0]) || o); O.filter((x) => !B.some((o) => o[0] === x[0])).forEach((x) => { for (let i = L.length - 1; i >= 0; i--) if (!O.includes(L[i]) && !(L[i][4] && L[i][4].vow)) { L[i] = x; return; } }); return L; }
  function tell(s, p, t) { const c = put(s, box(s, p.i), 0, t); c.u = 1; return c; }
  function start(s, p, k, r = R) { const T = C(); if (!T || !T.T[k] || !by(s, p.i)) return null; const c = box(s, p.i); if (c.q) return null; put(s, c, 0, any(T.HI, r)); put(s, c, 1, any(T.ME, r)); const q0 = any(T.T[k].say, r); put(s, c, 0, fill(s, p, q0)); c.u = 1; c.a = 0; c.q = quest(k, ownR(T, k, q0, r)); p.cq = st(s).n; return c; }

  const TONE = { promise: 0.92, honest: 0.62, help: 0.8, push: 0.55, praise: 0.8, calm: 0.72, joke: 0.62 }, FX = { promise: [[10, 0], [2, 0]], honest: [[3, 1], [-8, 1]], help: [[7, 0], [-3, 0]], push: [[3, 1], [-9, 0]], praise: [[9, 0], [-2, 0]], calm: [[7, 0], [-4, 0]], joke: [[8, 1], [-6, 0]] };
  function likes(p, tone) { const T = E.TALK(), q = T && T.MOOD[E.traitOf(p)]; return (q && q[1][tone]) || 0; }
  // нарушенные обещания игрок помнит: следующему верит хуже
  const chance = (p, tone) => cl(TONE[tone] + likes(p, tone) + (p.h > 75 ? 0.06 : p.h < 35 ? -0.1 : 0) - (tone === 'promise' ? (p.bw || 0) * 0.3 : 0), 0.05, 0.97);
  // кому что можно обещать прямо сейчас
  const can = (s, p, o) => { const v = o[4] && o[4].vow; if (!v) return true; if (p.vw) return false; return v[0] === 'rn' ? !p.ln && p.c <= s.season : s.step + v[2] <= E.tours(s) + (v[0] === 'rest' ? 1 : 0); };
  const options = (s, i) => { const c = get(s, i), p = by(s, i); return c && c.q && !c.q.tk && p ? c.q.r.map((o, n) => [n, o]).filter(([, o]) => can(s, p, o)) : []; };
  // игрок написал без вопроса (после прессы, про обещание, обиделся на молчание): на последнее такое сообщение тоже можно ответить.
  // Нигде не хранится, узнаётся по тексту, поэтому работает и для уже полученных писем
  let SF = null; const softs = () => { const T = C(), F = T && T.SOFT; if (SF || !F) return SF || new Map(); SF = new Map(); T.LATE.forEach((t) => SF.set(t, F.LATE)); ['KEPT', 'BROKE'].forEach((g) => Object.entries(T[g]).forEach(([k, L]) => L.forEach((t) => SF.set(t, F[g][k])))); Object.entries(F.PRESS).forEach(([t, r]) => SF.set(t, r)); return SF; };
  const soft = (s, i) => { const c = get(s, i), l = c && !c.q && c.m[c.m.length - 1]; return (l && !l[0] && by(s, i) && softs().get(l[1])) || []; };
  function sayS(s, i, n, r = R) { const o = soft(s, i)[n]; if (!o) return null; const c = get(s, i), p = by(s, i), ok = r() < chance(p, o[0]), h0 = p.h; put(s, c, 1, o[1]); put(s, c, 0, o[ok ? 2 : 3]); c.u = 0; hp(p, ok ? 3 : -2); return { ok, fx: p.h !== h0 ? [['h', p.h - h0]] : [], next: false }; }
  function vow(s, p, v) { p.vw = { k: v[0], n: v[1], m: v[2], t: v[2], g: 0, s: s.season }; }
  function say(s, i, n, r = R) {
    const c = get(s, i), p = by(s, i), o = c && c.q && !c.q.tk && c.q.r[n]; if (!p || !o || !can(s, p, o)) return null; const [tone, me, yes, no, x = {}] = o, ok = r() < chance(p, tone), f = (x.fx || FX[tone])[ok ? 0 : 1], fx = [];
    put(s, c, 1, me); put(s, c, 0, fill(s, p, any(ok ? yes : no, r))); c.u = 0; const h0 = p.h; hp(p, f[0]); if (p.h !== h0) fx.push(['h', p.h - h0]); if (f[1]) { mor(s, f[1]); fx.push(['m', f[1]]); }
    if (x.vow) { vow(s, p, x.vow); fx.push(['v', vowT(p.vw)]); } if (ok && x.f) { p.f = cl(p.f + x.f, 0, 100); fx.push(['f', x.f]); }
    if (ok && tone === 'help' && !p.ln && p.r < p.pt) { p.x += 2; X.grow(p); fx.push(['x', 1]); }
    c.q = null; c.a = 0; p.tk = Math.max(p.tk || 0, 2); p.sad = 0; if (ok && x.next) { put(s, c, 0, fill(s, p, any(x.next.say, r))); c.q = quest('', x.next.r); } return { ok, fx, next: !!c.q };
  }
  // тренер пишет первым: темы и ответы — прежние разговоры (careertalks.js)
  function ask(s, i, t, r = R) { const p = by(s, i); if (!p) return null; const c0 = get(s, i); if (c0 && c0.q) return null; const o = E.talkOpen(s, i, t, r); if (!o) return null; const T = C(), c = box(s, i); put(s, c, 1, T ? any(T.OPEN, r) : E.TALK().T[t].t); put(s, c, 0, o.say); c.q = { tk: o, mine: 1 }; c.u = 0; return c; }
  function reply(s, i, n, r = R) { const c = get(s, i), o = c && c.q && c.q.tk; if (!o) return null; const x = E.talkSay(s, i, o, n, r); if (!x) { c.q = null; return null; } put(s, c, 1, x.me); put(s, c, 0, x.say); if (x.next) { put(s, c, 0, x.next.say); c.q = { tk: x.next, mine: 1 }; } else c.q = null; return { ok: x.ok, fx: x.fx, next: !!x.next }; }

  // ---------- обещания ----------
  const VT = { st: (v) => `${v.n} ${pl(v.n, 'старт', 'старта', 'стартов')} за ${v.t} ${pl(v.t, 'матч', 'матча', 'матчей')}`, mn: (v) => `${v.n} минут за ${v.t} ${pl(v.t, 'матч', 'матча', 'матчей')}`, rest: () => 'отдых в следующем матче', win: (v) => `${v.n} победы за ${v.t} матча`, rn: (v) => `новый контракт за ${v.t} матчей` };
  const vowT = (v) => (v.k === 'st' && v.t === 1 ? 'место в старте в следующем матче' : VT[v.k](v)), vowN = (v) => (v.k === 'rest' || v.k === 'rn' || (v.k === 'st' && v.t === 1) ? '' : `${Math.min(v.g, v.n)} из ${v.n}`), vows = (s) => (s.nat ? [] : s.sq.filter((p) => p.vw));
  function done(s, p, ok) { const v = p.vw, T = C(); delete p.vw; hp(p, ok ? 12 : -18); if (ok) p.bw = Math.max(0, (p.bw || 0) - 1); else { p.bw = Math.min(3, (p.bw || 0) + 1); mor(s, -2); } if (T) tell(s, p, any(T[ok ? 'KEPT' : 'BROKE'][v.k])); return [p.i, ok ? 1 : 0, vowT(v)]; }
  function vowCheck(s, c, st0) {
    const out = []; s.sq.slice().forEach((p) => { const v = p.vw; if (!v) return; if (v.s !== s.season) { delete p.vw; return; } const on = c.played.has(p.i), was = st0.has(p.i), ready = on || !E.out(p);
      if (v.k === 'rn') { if (p.c > s.season) { out.push(done(s, p, 1)); return; } v.m--; } else if (v.k === 'rest') { out.push(done(s, p, on ? 0 : 1)); return; } else if (v.k === 'win') { if (c.res === 'w') v.g++; v.m--; } else { if (!ready) return; if (v.k === 'st' ? was : on) v.g += v.k === 'st' ? 1 : c.min(p.i); v.m--; }
      if (v.g >= v.n && v.k !== 'rn') out.push(done(s, p, 1)); else if (v.m <= 0 || ((v.k === 'st' || v.k === 'win') && v.n - v.g > v.m)) out.push(done(s, p, 0)); }); return out;
  }
  // сразу после подписи контракта игрок пишет сам
  function signed(s, p) { if (p.vw && p.vw.k === 'rn') return done(s, p, 1); return null; }

  // ---------- повод написать ----------
  function reasons(s) {
    const pw = E.power(s).all, f = s.form.slice(-3), out = [], left = E.tours(s) - s.step, K = st(s), nx = E.next(s), db = nx && E.derby(s.club, nx.id), L1 = (s.cal || [])[(s.cal || []).length - 1];
    s.sq.forEach((p) => {
      if (p.lo || p.vw || (get(s, p.i) || {}).q || K.n - (p.cq === undefined ? -99 : p.cq) < 8) return; const a = E.ageOf(s, p), m = mins(p), full = (p.m5 || []).length > 4, hurt = E.out(p), old = s.xi.includes(p.i), add = (k, w) => out.push([k, w, p]);
      if (full && !hurt && p.p !== 'GK' && left > 6) { if (a <= 20 && m < 90 && p.pt > p.r + 3 && p.r >= pw - 14) add('kid', 3); else if (m < 130 && p.r >= pw - 4) add('play', 5 + (p.r >= pw ? 3 : 0)); }
      if (!p.ln && p.c <= s.season && s.step > E.tours(s) * 0.3 && left > 6 && p.r >= pw - 5) add('cont', 4);
      if (p.lr && p.lr < 6.1 && old && p.h < 66 && m > 0) add('slump', 3); if (p.h < 32 && p.r >= pw - 2 && !p.ln && left > 4) add('leave', 6);
      if (p.f < 64 && m > 380 && old) add('tired', 3); if (p.lr >= 8 && old) add('hot', 2); if (p.nw !== undefined && p.nw === X.wid(s) && (p.tm || 0) > 0 && (p.tm || 0) < 5) add('fresh', 3);
      if (s.cap === p.i && f.length > 2 && !f.includes('w')) add('cap', 7); if (a >= 33) add('old', 0.6); if (p.r >= pw + 3) add('press', 0.5); if (old) add('family', 0.12);
      if (db && old) add('derby', 2.5); if (old && f.length > 2 && f.every((x) => x === 'w')) add('run', 2); if (a <= 21 && p.h > 60) add('dream', 0.5); if (old && p.h > 50) add('idea', 0.4); if (E.traitOf(p) === 'joker' && p.h > 55) add('fun', 0.9);
      if (p.h < 48 && !hurt) add('mate', 1.5); if (p.p === 'FW' && old && !p.g && s.step > 7) add('nogoal', 4); if (p.p === 'GK' && !hurt) { if (old && L1 && L1.sc && !L1.sc[1]) add('wall', 2); if (!old && full && !m && left > 6 && p.r >= pw - 8) add('gk2', 1.2); }
    }); return out;
  }
  function pick(s, r = R) { const K = st(s), L = reasons(s).filter((x) => !(K.t || []).includes(x[0])); if (!L.length) return null; const G = {}; L.forEach((x) => { (G[x[0]] = G[x[0]] || []).push(x); }); const T = Object.values(G).map((A) => [Math.max(...A.map((x) => x[1])), A]); let u = r() * T.reduce((a, x) => a + x[0], 0); const A = (T.find((x) => (u -= x[0]) <= 0) || T[0])[1]; return any(A, r); }

  // ---------- после матча ----------
  function after(s, c, r = R) {
    if (s.nat) return null; const K = st(s), st0 = new Set(c.xi0); K.n++; K.pc = null;
    s.sq.forEach((p) => { if (p.lo) return; if (c.played.has(p.i)) p.m5 = [...(p.m5 || []), c.min(p.i)].slice(-5); else if (!E.out(p)) p.m5 = [...(p.m5 || []), 0].slice(-5); });
    K.L = K.L.filter((x) => by(s, x.i)); const out = vowCheck(s, c, st0);
    K.L.slice().forEach((x) => { if (!x.q || x.q.mine) return; x.a = (x.a || 0) + 1; if (x.a > 4) { x.q = null; const p = by(s, x.i), T = C(); hp(p, -6); if (T) tell(s, p, any(T.LATE, r)); } });
    if (K.w > 0) K.w--; else if (K.L.filter((x) => x.q && !x.q.mine).length < 2 && r() < 0.75) { const x = pick(s, r); if (x && start(s, x[2], x[0], r)) { K.t = [...(K.t || []), x[0]].slice(-5); K.w = 1 + (r() < 0.5 ? 1 : 0); } }
    s.fs = Math.sign(s.fs || 0) * Math.max(0, Math.abs(s.fs || 0) - 0.5); if (s.step < E.tours(s)) K.pc = conf(s, c, r); return out;
  }

  // ---------- пресс-конференция ----------
  // журналист: лицо, имя, газета, что любит спрашивать
  const MEN = [
    ['j3', 'Рыжов', 'Жёлтая карточка', ['capoff', 'gkbad', 'bigloss', 'slump', 'star', 'latelose', 'rival', 'shame', 'blown']], ['j1', 'Усатов', 'Вечерний тайм', ['derbyw', 'derbyl', 'old', 'cupin', 'cupout', 'red', 'inj', 'euw', 'top']],
    ['j4', 'Цифрин', 'Сухая статистика', ['dry', 'dryrun', 'run', 'zero', 'zone', 'tired', 'giant', 'comeback']], ['j2', 'Вера Строчкина', 'Город и мяч', ['kidgoal', 'fresh', 'gkhero', 'bench', 'late', 'hat']], ['j5', 'Инна Эфирова', 'Гол в эфире', ['brace', 'bigwin', 'market']], ['j6', 'Шутов', 'Третий тайм', ['any']],
  ];
  const manOf = (k) => Math.max(0, MEN.findIndex((x) => x[3].includes(k)));
  // какие вопросы сегодня уместны: [ключ, вес, игрок, число]
  function topics(s, c) {
    const L0 = c.L0, o = c.o, d = c.sc[0] - c.sc[1], w = c.res === 'w', l = c.res === 'l', me = E.power(s).all, G = {}, out = [], add = (k, v, p, n) => out.push([k, v, p ? p.i : 0, n || 0]); c.goals.forEach((i) => { G[i] = (G[i] || 0) + 1; });
    const M = (s.last && s.last.mins) || [], F = s.form, ko = c.m.k !== 'lg' && c.m.gr === undefined && c.m.leg !== 1, up = s.last && s.last.leg === 2 ? s.last.adv > 0 : w, rt = (i) => ((s.last && s.last.rt) || []).find((x) => x[0] === i), gk = s.sq.find((p) => p.p === 'GK' && c.played.has(p.i)), tail = (f) => { let n = 0; for (let i = F.length - 1; i >= 0 && f(F[i]); i--) n++; return n; };
    if (o.db && w) add('derbyw', 9); if (o.db && l) add('derbyl', 9); if (d > 2) add('bigwin', 7, null, c.sc[0]); if (d < -2) add('bigloss', 8); if (w && c.sc[0] === 1) add('dry', 3); if (!c.sc[0] && !c.sc[1]) add('zero', 4);
    if (M.length) { const z = M[M.length - 1]; if (z[0] >= 85 && !z[1] && w && d === 1) add('late', 8); if (z[0] >= 85 && z[1] && !w && d >= -1) add('latelose', 7); if (M[0][1] && w) add('comeback', 7); if (!M[0][1] && l) add('blown', 6); }
    Object.keys(G).forEach((i) => { const p = by(s, +i); if (!p) return; const a = E.ageOf(s, p); if (G[i] > 2) add('hat', 9, p, `${G[i]} ${pl(G[i], 'гол', 'гола', 'голов')}`); else if (G[i] === 2) add('brace', 5, p); if (a <= 20) add('kidgoal', 7, p); if (a >= 33) add('old', 5, p); if (p.nw !== undefined && p.nw === X.wid(s)) add('fresh', 6, p); });
    if (gk) { const x = rt(gk.i); if (x && x[1] >= 7.8 && c.sc[1] < 2) add('gkhero', 5, gk); if (x && x[1] < 6 && c.sc[1] > 2) add('gkbad', 6, gk, `${c.sc[1]} ${pl(c.sc[1], 'мяч', 'мяча', 'мячей')}`); }
    const top = s.sq.filter((p) => c.played.has(p.i) && p.p !== 'GK').sort((a, b) => b.r - a.r)[0]; if (top && !w && !G[top.i] && (rt(top.i) || [0, 9])[1] < 6.2) add('star', 5, top);
    const cap = by(s, s.cap); if (L0 && cap && (L0.off || []).includes(cap.i) && !(L0.ih || []).some((x) => x[0] === cap.i)) add('capoff', 7, cap); ((L0 && L0.bn) || []).slice(0, 1).forEach((i) => by(s, i) && add('red', 8, by(s, i))); const hu = ((L0 && L0.ih) || []).map((x) => by(s, x[0])).find((p) => p && p.inj > 2); if (hu) add('inj', 7, hu);
    const idle = s.sq.filter((p) => !p.lo && !E.out(p) && !c.played.has(p.i) && p.p !== 'GK' && p.r >= me && !p.vw).sort((a, b) => b.r - a.r)[0]; if (idle && !w) add('bench', 5, idle);
    const W = tail((x) => x === 'w'), N = tail((x) => x !== 'w'); if (W > 2) add('run', 5, null, W); if (N > 2 && N < 5) add('slump', 6, null, N); if (c.m.k === 'lg' && s.step > 4) { const p = E.place(s), n = E.clubs(s).length; if (p === 1) add('top', 4); if (p > n - 3) add('zone', 5); }
    if (o.r - me > 3 && w) add('giant', 6); if (me - o.r > 3 && l) add('shame', 6); if (ko && !up) add('cupout', 8); if (ko && up) add('cupin', 6); if (c.m.k === 'eu' && w) add('euw', 6);
    let z = 0; for (let i = s.cal.length - 1; i >= 0 && !s.cal[i].sc[0]; i--) z++; if (z > 1 && z < 5) add('dryrun', 7, null, z); if (E.open(s)) add('market', 2); if (s.sq.filter((p) => s.xi.includes(p.i) && p.f < 60).length > 4) add('tired', 3); if (o.db || (s.lf && s.lf.rv && s.lf.rv.c === o.id)) add('rival', 4); add('any', 2.5); return out;
  }
  const loud = (L) => L.some((x) => x[1] >= 7);
  function conf(s, c, r = R) {
    const T = P9(), K = st(s); if (!T) return null; const L = topics(s, c), hot = loud(L); if (!hot && K.n - (K.pn === undefined ? -9 : K.pn) < 3) return null; if (hot && K.n - (K.pn === undefined ? -9 : K.pn) < 2 && r() < 0.5) return null;
    const used = K.pq || [], Q = [], men = new Set(), pool = L.flatMap(([k, w, i, n]) => (T[k] || []).map((_, j) => ({ k, j, w: k === 'any' ? w / T.any.length * 3 : w / T[k].length, i, n }))).filter((x) => !used.includes(`${x.k}${x.j}`)), N = hot ? 3 : 2;
    while (Q.length < N && pool.length) { const A = pool.filter((x) => !men.has(manOf(x.k)) && !Q.some((q) => q.k === x.k || (q.i && q.i === x.i))); if (!A.length) break; let u = r() * A.reduce((a, x) => a + x.w, 0); const x = A.find((y) => (u -= y.w) <= 0) || A[0]; men.add(manOf(x.k)); Q.push({ k: x.k, j: x.j, i: x.i, n: x.n, m: manOf(x.k) }); pool.splice(pool.indexOf(x), 1); }
    Q.sort((a, b) => (a.k === 'any') - (b.k === 'any')); if (Q.length < 2) return null; K.pn = K.n; K.pq = [...used, ...Q.map((q) => `${q.k}${q.j}`)].slice(-36); return { Q, at: 0, o: c.o.id, t: 0, f: 0 };
  }
  const press = (s) => (s.pch && !s.nat && s.pch.pc) || null, pq = (s) => { const c = press(s); return c && c.Q[c.at] ? c.Q[c.at] : null; };
  function text(s, q, t) { const p = by(s, q.i); return t.replace('{p}', p ? sn(p) : 'Капитан').replace('{age}', p ? E.ageOf(s, p) : '').replace('{n}', q.n).replace('{o}', press(s) ? press(s).o : '').replace('{club}', s.club); }
  const pData = (q) => P9()[q.k][q.j], pView = (s, q) => { const x = pData(q), T = (t) => text(s, q, t); return { q: T(x[0]), a: x.slice(1).map((y) => T(y[0])), man: MEN[q.m], p: by(s, q.i) || null }; };
  function answer(s, n) {
    const c = press(s), q = pq(s); if (!q || q.r) return null; const y = pData(q)[1 + n]; if (!y) return null; const x = y[5] || {}, p = by(s, q.i) || (x.ch && by(s, s.cap)) || null; mor(s, y[2]); s.fs = cl((s.fs || 0) + y[3], -10, 10); c.t += y[2]; c.f += y[3];
    if (p && x.h) hp(p, x.h); if (p && x.vow && !p.vw && s.step + x.vow[2] <= E.tours(s)) vow(s, p, x.vow); if (p && x.ch) { const b = box(s, p.i); if (!b.q) tell(s, p, x.ch); } q.r = { n, s: text(s, q, y[1]), e: text(s, q, y[4]), t: y[2], f: y[3], w: p && x.ch ? p.i : 0 }; return q.r;
  }
  function next(s) { const c = press(s); if (!c || !c.Q[c.at] || !c.Q[c.at].r) return null; c.at++; return c; }
  const leave = (s) => { if (s.pch) s.pch.pc = null; };
  // болельщики, довольные словами тренера, чуть помогают дома
  const home = (s) => (s.nat ? 1 : 1 + (s.fs || 0) * 0.003);

  E.chats((x) => { X = x; return { after, home, signed }; });
  return { list, fresh, get, read, start, options, say, soft, sayS, ask, reply, vowT, vowN, vows, reasons, pick, mins, chance, MEN, topics, conf, press, pq, pView, answer, next, leave, after, pl };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerChat;
