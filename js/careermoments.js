// Решающие моменты матча карьеры: тренер выбирает, кому бить и куда вести атаку. Здесь только правила, без экрана.
// Момент лежит в L.now и целиком переживает сохранение. Средний итог матча от моментов не растёт: движок на них снижает обычные шансы (L.mo).
'use strict';
const CareerMoments = ((E) => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random; let real = null;
  // ---------- навыки: скорость, удар, пас, дриблинг, защита, физика; у вратаря прыжок, руки, ввод, реакция, скорость, позиция ----------
  const SH = { GK: [2, 0, 2, 2, -2, 3], DF: [0, -18, -6, -8, 4, 6], MF: [0, -4, 4, 3, -3, 0], FW: [6, 4, -5, 3, -28, 1] };
  const base = (p) => SH[p.p].map((d, i) => cl(p.r + d + (E.hash(`${p.k || p.t || p.i}|${i}`) % 11) - 5, 30, 95)), st = (p) => (real ? real(p) : base(p));
  const K = { run: ['Рывок', (a) => a[0] * 0.7 + a[1] * 0.3], drib: ['Обводка', (a) => a[3] * 0.7 + a[0] * 0.3], far: ['Дальний удар', (a) => a[1]], head: ['Игра головой', (a, p) => a[5] * 0.55 + p.r * 0.45 + (p.p === 'DF' ? 2 : p.p === 'FW' ? 1 : -3)], pass: ['Передача', (a) => a[2]], tack: ['Отбор', (a) => a[4] * 0.75 + a[0] * 0.25], pen: ['Пенальти', (a, p) => a[1] * 0.6 + p.r * 0.4 + (E.hash(String(p.k || p.t)) % 7) - 2], fk: ['Штрафные', (a, p) => a[1] * 0.35 + a[2] * 0.4 + p.r * 0.25 + (E.hash(String(p.k || p.t)) % 9) - 3], gk: ['Отбивает пенальти', (a) => a[0] * 0.5 + a[3] * 0.5] };
  const val = (p, k) => Math.round(cl(K[k][1](st(p), p) + ((p.sk || {})[k] || 0), 20, 99));
  // роль: чем игрок выделяется среди своей позиции
  const ROLE = { GK: ['Прыгучий вратарь', 'Надёжные руки', 'Играющий вратарь', 'Мастер реакции', 'Вратарь-чистильщик', 'Хозяин штрафной'], DF: ['Быстрый защитник', 'Защитник с ударом', 'Начинает атаки', 'Фланговый защитник', 'Мастер отбора', 'Силовой защитник'], MF: ['Скоростной полузащитник', 'Бьёт издали', 'Плеймейкер', 'Дриблёр', 'Разрушитель', 'Боец'], FW: ['Скоростной форвард', 'Бомбардир', 'Нападающий-созидатель', 'Дриблёр', 'Прессингующий форвард', 'Силовой форвард'] };
  const role = (p) => { const a = st(p), m = SH[p.p]; let b = 0; a.forEach((v, i) => { if (v - m[i] > a[b] - m[b]) b = i; }); return ROLE[p.p][b]; };
  const KEYS = { GK: ['gk'], DF: ['tack', 'head', 'run', 'fk', 'far', 'drib'], MF: ['drib', 'far', 'fk', 'pen', 'tack', 'run', 'head'], FW: ['run', 'drib', 'pen', 'far', 'head', 'fk'] };
  // сильные стороны для профиля: [ключ, имя, значение, лучший ли в команде]
  function best(s, p, n = 3) { const T = s.sq.filter((q) => q !== p && !q.lo && !(p.k && q.k === p.k)); return KEYS[p.p].map((k) => { const v = val(p, k), top = !T.some((q) => (k === 'gk') === (q.p === 'GK') && val(q, k) >= v); return [k, K[k][0], v, top]; }).sort((a, b) => b[3] - a[3] || b[2] - a[2]).slice(0, n); }

  // ---------- когда ----------
  const W = [['atk', 3], ['def', 2.4], ['cnr', 1.6], ['fk', 1.6], ['pen', 0.6], ['opn', 0.5]];
  function plan(L, r = R) { // три-четыре момента: по одному на отрезок, не подряд одинаковые
    const T = [[7, 24], [29, 42], [51, 66], [71, 86]], skip = r() < 0.55 ? Math.floor(r() * 4) : -1; let last = ''; L.mo = [];
    T.forEach(([a, b], i) => { if (i === skip) return; let t; do { let x = r() * W.reduce((q, w) => q + w[1], 0); t = W.find((w) => (x -= w[1]) < 0) || W[0]; t = t[0]; } while (t === last || (t === 'pen' && L.mo.some((m) => m[1] === 'pen'))); last = t; L.mo.push([a + Math.floor(r() * (b - a)), t]); });
    L.mo = L.mo.filter((m) => m[0] > L.min); return L.mo;
  }
  const due = (L) => !!(L.now || (L.mo && L.mo.length && L.min >= L.mo[0][0]));

  // ---------- что выбрать ----------
  function make(s, L, o, r = R) {
    if (L.now) return L.now; const m = L.mo && L.mo[0]; if (!m || L.min < m[0]) return null; L.mo.shift(); const t = m[1];
    const F = s.xi.map((i) => E.by(s, i)).filter((p) => p && p.p !== 'GK' && !E.offL(L).includes(p.i)), tired = (p) => E.eff(p) - p.r, d = (p, k) => cl(val(p, k) + tired(p) - o.r, -16, 16) * 0.009;
    const top = (k, not = [], ln = '') => F.filter((p) => !not.includes(p.i) && (!ln || ln.includes(p.p))).sort((a, b) => val(b, k) + tired(b) - val(a, k) - tired(a))[0] || F.find((p) => !not.includes(p.i)) || F[0];
    const op = (m2, p, n, k, g, x) => ({ m: m2, i: p ? p.i : 0, n, k, v: p && k ? val(p, k) : 0, g: Math.round(cl(g, 0.03, 0.9) * 100) / 100, x: Math.round(cl(x, 0, 0.6) * 100) / 100 }), q = { t, min: L.min };
    if (t === 'atk') {
      const c = F.filter((p) => p.p !== 'DF').sort((a, b) => E.eff(b) + r() * 12 - E.eff(a) - r() * 0)[0] || F[0], a = top('run', [c.i], 'FWMF'), h = top('head', [c.i, a.i], 'FWMF'); q.from = c.i;
      q.o = [op('run', a, 'Пас вразрез', 'run', 0.29 + d(a, 'run') + d(c, 'pass') * 0.4, 0.08), op('drib', c, 'Пройти самому', 'drib', 0.24 + d(c, 'drib') * 1.2, 0.05), r() < 0.5 ? op('far', c, 'Ударить издали', 'far', 0.14 + d(c, 'far'), 0) : op('head', h, 'Навес', 'head', 0.21 + d(h, 'head') + d(c, 'pass') * 0.3, 0.03)];
    } else if (t === 'cnr') {
      const c = top('pass'), a = top('head', [c.i]), b = top('head', [c.i, a.i]), e = top('far', [c.i, a.i, b.i]); q.from = c.i; const w = r() < 0.5 ? 0.03 : -0.02;
      q.o = [op('near', a, 'На ближнюю', 'head', 0.16 + w + d(a, 'head'), 0.03), op('deep', b, 'На дальнюю', 'head', 0.17 - w + d(b, 'head'), 0.02), op('edge', e, 'Под удар', 'far', 0.14 + d(e, 'far'), 0.05)];
    } else if (t === 'fk' || t === 'pen') {
      const T = E.takers(s, { pen: t === 'pen', bn: E.offL(L) }, o).filter((p) => F.includes(p)), kk = (p) => E.pieceK({ pen: t === 'pen' }, o, p);
      if (t === 'pen') { q.o = T.map((p) => op('pen', p, p.h < 50 ? 'Нужен гол' : 'Бьёт', 'pen', kk(p), 0)); hab(q, s, r); } else { const h = top('head', T.slice(0, 2).map((p) => p.i)); q.from = T[0].i; q.o = [op('fk', T[0], 'Прямой удар', 'fk', kk(T[0]), 0), op('fk', T[1], 'Закрутить', 'fk', kk(T[1]), 0), op('head', h, 'Навес', 'head', 0.2 + d(h, 'head') + d(T[0], 'pass') * 0.3, 0.03)]; }
    } else if (t === 'def') {
      const a = top('tack', [], 'DF'), b = top('tack', [a.i], 'MFDF'), win = cl(0.62 + d(a, 'tack') * 1.3, 0.35, 0.85); q.win = win;
      q.o = [op('tack', a, 'Пойти в отбор', 'tack', win * 0.24, (1 - win) * 0.42), op('back', null, 'Отойти назад', '', 0, cl(0.13 - (E.power(s).def - o.r) * 0.005, 0.06, 0.24)), Object.assign(op('foul', b, 'Сфолить', '', 0, 0.05), { ban: 0.6 })];
      q.o[1].g = q.o[2].g = 0;
    } else { const g = E.by(s, s.xi[0]); q.gk = g ? g.i : 0; q.o = []; q.dg = g ? cl(val(g, 'gk') + tired(g) - o.r, -16, 16) * 0.009 : 0; hab(q, s, r); }
    return (L.now = q);
  }
  // привычка: куда чаще прыгает чужой вратарь или бьёт чужой пенальтист; известна не всегда, аналитик помогает
  function hab(q, s, r) { q.hb = r() < 0.5 ? 0 : 2; q.hk = r() < 0.5 + E.sk(s, 'an') * 0.12 ? 1 : 0; }
  const side3 = (hb, r) => { const x = r(); return x < 0.58 ? hb : x < 0.78 ? 1 : 2 - hb; };

  // ---------- что вышло ----------
  function act(s, L, o, n, aim = 1, r = R) {
    const q = L.now; if (!q) return null; const c = q.o[n], p = c && c.i ? E.by(s, c.i) : null, e = { min: L.min, side: 0, mt: q.t, m: c ? c.m : 'opn', by: c ? c.i : q.gk }; L.now = null; let ok = false; const hit = () => (r() < 0.6 ? 'save' : 'miss');
    const ours = (who, as) => { e.k = 'goal'; e.who = who; if (as && as !== who) e.as = as; L.sc[0]++; ok = true; }, their = () => { e.k = 'goal'; e.side = 1; e.who = null; const x9 = q.t === 'opn' && E.star(s, o); e.f = x9 ? x9.i : E.foeGoal(s, o, r, L.fb); L.sc[1]++; };
    if (q.t === 'pen') { e.st = 2; e.aim = aim; e.kp = side3(q.hb, r); const b = c.g - 0.74, k = e.kp === aim ? (aim === 1 ? 0.15 : 0.38) + b : 0.94 + b * 0.5; if (r() < k) ours(p.i); else { e.k = e.kp === aim ? 'save' : 'miss'; e.who = p.i; } }
    else if (q.t === 'opn') { e.st = 2; e.side = 1; e.who = null; e.kp = aim; e.aim = side3(q.hb, r); const k = e.kp === e.aim ? (aim === 1 ? 0.75 : 0.58) + q.dg : 0.07; if (r() < k) { e.k = e.kp === e.aim ? 'save' : 'miss'; ok = true; } else their(); }
    else if (q.t === 'def') {
      const x = r(); if (x < c.x) their(); else if (x < c.x + c.g) { const w = E.scorer(s, r, 0, E.offL(L)); ours(w, p.i); } else if (c.m === 'back') { e.side = 1; e.who = null; e.k = hit(); ok = true; } else { e.k = 'safe'; ok = true; }
      if (c.ban && r() < c.ban) e.ban = E.book(s, L, p.i, r() < 0.2);
    } else {
      const x = r(); if (x < c.g) ours(p.i, q.from); else if (x < c.g + c.x) their(); else if (['run', 'drib'].includes(c.m) ? r() < 0.4 : ['head', 'near', 'deep', 'edge'].includes(c.m) && r() < 0.3) { e.k = 'lost'; e.who = p.i; } else { e.k = hit(); e.who = p.i; } if (c.m === 'fk') e.st = 1;
    }
    if (p && q.t !== 'def') p.h = cl(p.h + (e.k === 'goal' && !e.side ? (p.h < 50 ? 16 : 5) : -3), 0, 100);
    L.dm = L.dm || [0, 0]; L.dm[1]++; if (ok) L.dm[0]++; e.ok = ok ? 1 : 0; L.ev.push(e); return e;
  }
  const auto = (s, L, o, r = R) => (make(s, L, o, r) ? act(s, L, o, 0, Math.floor(r() * 3), r) : null);
  return { K, base, st, val, role, best, plan, due, make, act, auto, use: (f) => { real = f; }, shot: (e) => ['goal', 'save', 'miss'].includes(e.k) };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerMoments;
