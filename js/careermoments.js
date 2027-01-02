// Решающие моменты матча карьеры: тренер выбирает, кому бить и куда вести атаку. Здесь только правила, без экрана.
// Момент лежит в L.now и целиком переживает сохранение. Средний итог матча от моментов не растёт: движок на них снижает обычные шансы (L.mo).
'use strict';
const CareerMoments = ((E) => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random; let real = null;
  // ---------- навыки: скорость, удар, пас, дриблинг, защита, физика; у вратаря прыжок, руки, ввод, реакция, скорость, позиция ----------
  const SH = { GK: [2, 0, 2, 2, -2, 3], DF: [0, -18, -6, -8, 4, 6], MF: [0, -4, 4, 3, -3, 0], FW: [6, 4, -5, 3, -28, 1] };
  const base = (p) => SH[p.p].map((d, i) => cl(p.r + d + (E.hash(`${p.k || p.t || p.i}|${i}`) % 11) - 5, 30, 95)), st = (p) => (real ? real(p) : base(p));
  const K = { run: ['Рывок', (a) => a[0] * 0.7 + a[1] * 0.3], drib: ['Обводка', (a) => a[3] * 0.7 + a[0] * 0.3], far: ['Дальний удар', (a) => a[1]], head: ['Игра головой', (a, p) => a[5] * 0.55 + p.r * 0.45 + (p.p === 'DF' ? 2 : p.p === 'FW' ? 1 : -3)], pass: ['Передача', (a) => a[2]], tack: ['Отбор', (a) => a[4] * 0.75 + a[0] * 0.25], pen: ['Пенальти', (a, p) => a[1] * 0.6 + p.r * 0.4 + (E.hash(String(p.k || p.t)) % 7) - 2], fk: ['Штрафные', (a, p) => a[1] * 0.35 + a[2] * 0.4 + p.r * 0.25 + (E.hash(String(p.k || p.t)) % 9) - 3], gk: ['Отбивает пенальти', (a) => a[0] * 0.5 + a[3] * 0.5] };
  const val = (p, k) => Math.round(cl(K[k][1](st(p), p) + ((p.sk || {})[k] || 0) + (p.gb || 0), 20, 99));
  // роль: чем игрок выделяется среди своей позиции
  const ROLE = { GK: ['Прыгучий вратарь', 'Надёжные руки', 'Играющий вратарь', 'Мастер реакции', 'Вратарь-чистильщик', 'Хозяин штрафной'], DF: ['Быстрый защитник', 'Защитник с ударом', 'Начинает атаки', 'Фланговый защитник', 'Мастер отбора', 'Силовой защитник'], MF: ['Скоростной полузащитник', 'Бьёт издали', 'Плеймейкер', 'Дриблёр', 'Разрушитель', 'Боец'], FW: ['Скоростной форвард', 'Бомбардир', 'Нападающий-созидатель', 'Дриблёр', 'Прессингующий форвард', 'Силовой форвард'] };
  const role = (p) => { const a = st(p), m = SH[p.p]; let b = 0; a.forEach((v, i) => { if (v - m[i] > a[b] - m[b]) b = i; }); return ROLE[p.p][b]; };
  const KEYS = { GK: ['gk'], DF: ['tack', 'head', 'run', 'fk', 'far', 'drib'], MF: ['drib', 'far', 'fk', 'pen', 'tack', 'run', 'head'], FW: ['run', 'drib', 'pen', 'far', 'head', 'fk'] };
  // сильные стороны для профиля: [ключ, имя, значение, лучший ли в команде]
  function best(s, p, n = 3) { const T = s.sq.filter((q) => q !== p && !q.lo && !(p.k && q.k === p.k)); return KEYS[p.p].map((k) => { const v = val(p, k), top = !T.some((q) => (k === 'gk') === (q.p === 'GK') && val(q, k) >= v); return [k, K[k][0], v, top]; }).sort((a, b) => b[3] - a[3] || b[2] - a[2]).slice(0, n); }

  // ---------- кто нужен тактике ----------
  // Сильные стороны считаем относительно уровня самого игрока: слабый, но очень быстрый для контратаки подходит лучше, чем медленная звезда. Сама сила решает отдельно
  const NEED = {
    wall: [['DF', 'tack', 2], ['DF', 'head', 1.5], ['GK', 'gk', 1], ['MF', 'tack', 1]], def: [['DF', 'tack', 2], ['MF', 'tack', 1.5], ['FW', 'run', 1.5]], cnt: [['FW', 'run', 3], ['MF', 'run', 1.5], ['DF', 'tack', 1]], long: [['FW', 'run', 2], ['FW', 'head', 1.5], ['DF', 'pass', 1.5]],
    ctrl: [['MF', 'pass', 3], ['DF', 'pass', 2], ['FW', 'pass', 1]], mid: [['MF', 'pass', 2], ['MF', 'drib', 2], ['FW', 'drib', 1.5]], wing: [['FW', 'run', 1.5], ['FW', 'head', 1.5], ['MF', 'run', 1], ['DF', 'run', 1.5]],
    far: [['MF', 'far', 3], ['FW', 'far', 2], ['DF', 'far', 0.5]], press: [['FW', 'sta', 1.5], ['MF', 'sta', 2], ['DF', 'sta', 1.5]], storm: [['FW', 'far', 2], ['FW', 'drib', 1.5], ['MF', 'drib', 1.5], ['DF', 'run', 1]],
  }, WANT = { wall: 'цепкие защитники', def: 'крепкий центр поля', cnt: 'быстрые впереди', long: 'быстрые и высокие впереди', ctrl: 'хороший пас', mid: 'техничные игроки', wing: 'быстрые края и игра головой', far: 'сильный удар', press: 'сильные и выносливые', storm: 'удар и обводка' };
  // ---------- роли на поле ----------
  // роль: имя, что важно (скорость, удар, пас, обводка, защита, физика; у вратаря прыжок, руки, ввод, реакция, скорость, позиция), что делает, какие качества нужны, поведение: [ширина, вперёд, тянется к удару, отдаёт]
  const RD = {
    kp: ['Вратарь', [2, 2, 0, 2, 0, 2], 'Стоит на линии и отбивает', 'реакция и прыжок', [1, 0, 0, 0]], sw: ['Чистильщик', [0, 0, 3, 1, 2, 0], 'Выходит из ворот и начинает атаки пасом', 'ввод мяча и скорость', [1, 2, 0, 0]],
    fb: ['Защитник', [1, 0, 0, 0, 3, 1], 'Закрывает свой фланг, вперёд не бегает', 'отбор и физика', [1, -3, 0, 0]], wb: ['Латераль', [3, 0, 2, 2, 0, 0], 'Бегает по всему флангу и подаёт', 'скорость, пас и обводка', [1.06, 5, 0, 1]], ib: ['Ложный', [0, 0, 3, 1, 2, 0], 'Уходит в центр и помогает вести мяч', 'пас и отбор', [0.5, 2, 0, 1]],
    cd: ['Стена', [0, 0, 0, 0, 3, 2], 'Отбирает и выигрывает верх', 'отбор и физика', [1, 0, 0, 0]], bp: ['С пасом', [0, 0, 3, 1, 2, 0], 'Первым начинает атаки', 'пас и отбор', [1, 1, 0, 1]], cv: ['Страховка', [3, 0, 0, 0, 2, 0], 'Догоняет тех, кто убежал за спину', 'скорость и отбор', [1, -1, 0, 0]],
    dm: ['Опорник', [1, 0, 0, 0, 3, 2], 'Прикрывает защиту и отбирает', 'отбор и физика', [1, -3, 0, 0]], rg: ['Дирижёр', [0, 0, 3, 2, 0, 0], 'Раздаёт передачи из глубины', 'пас и обводка', [1, -1, 0, 1]], bx: ['Мотор', [2, 1, 1, 0, 1, 2], 'Бегает от штрафной до штрафной', 'скорость, физика и всего понемногу', [1, 2, 0.5, 0]],
    mz: ['Меццала', [1, 1, 1, 3, 0, 0], 'Идёт в обводку между центром и флангом', 'обводка', [1.2, 4, 0.5, 0.5]], pm: ['Диспетчер', [0, 0, 3, 2, 0, 0], 'Через него идут все атаки', 'пас и обводка', [0.9, 0, 0, 1]], ss: ['Тень', [2, 3, 0, 1, 0, 0], 'Врывается в штрафную и бьёт', 'удар и скорость', [0.9, 5, 1, 0]], fr: ['Художник', [1, 0, 1, 3, 0, 0], 'Берёт мяч и обыгрывает', 'обводка', [1.1, 1, 0.3, 0.5]],
    wg: ['Вингер', [3, 0, 2, 1, 0, 0], 'Держится у бровки, обгоняет и подаёт', 'скорость и пас', [1.06, 1, -0.5, 1]], is: ['Инсайд', [2, 3, 0, 2, 0, 0], 'Смещается с края в центр и бьёт', 'удар, скорость и обводка', [0.62, 2, 1, 0]], wp: ['Ассистент', [0, 0, 3, 2, 0, 0], 'Уходит с края в центр и отдаёт', 'пас и обводка', [0.7, -2, -0.5, 1]], dw: ['Трудяга', [1, 0, 0, 0, 2, 3], 'Помогает защите на своём краю', 'физика и отбор', [1, -5, -1, 0]],
    pf: ['Бомбардир', [1, 3, 0, 0, 0, 1], 'Ждёт мяч в штрафной и бьёт', 'удар', [0.7, 2, 1, -0.5]], af: ['Рывок', [3, 1, 0, 1, 0, 0], 'Бежит за спину защитникам', 'скорость', [1, 4, 0.5, 0]], tm: ['Столб', [0, 1, 0, 0, 0, 3], 'Цепляется за мяч и бьёт головой', 'физика и удар', [0.7, 0, 0.3, 0.3]], f9: ['Обманка', [0, 0, 3, 2, 0, 0], 'Отходит назад и раздаёт', 'пас и обводка', [0.8, -7, -1, 1]], pr: ['Прессинг', [1, 0, 0, 0, 1, 3], 'Первым бросается отбирать', 'физика и скорость', [1, 1, 0, 0]],
  };
  const RO = { ВРТ: 'kp sw', ЛЗ: 'fb wb ib', ПЗ: 'fb wb ib', ЦЗ: 'cd bp cv', ЦОП: 'dm rg bx', ЦП: 'pm bx mz dm', ЦАП: 'pm ss fr', ЛП: 'wg is wp dw', ПП: 'wg is wp dw', ЛФА: 'wg is wp dw', ПФА: 'wg is wp dw', ФРВ: 'pf af tm f9 pr' };
  Object.keys(RO).forEach((c) => { RO[c] = RO[c].split(' '); });
  const fv = (p, k) => { if (RD[k]) { const a = st(p), w = RD[k][1]; let v = 0, n = 0; w.forEach((x, i) => { v += a[i] * x; n += x; }); return v / n; } if (k !== 'sta') return K[k][1](st(p), p) + ((p.sk || {})[k] || 0); const a = st(p); return a[5] * 0.65 + a[0] * 0.35; };
  // обычное значение навыка на позиции при таком рейтинге и его разброс: прямая по всем игрокам игры
  let NRM = {}, nrmW = null, nrmF = null; const nrm = (l, k) => {
    if (nrmW !== E.W.P || nrmF !== real) { NRM = {}; nrmW = E.W.P; nrmF = real; } const x = NRM[l + k]; if (x) return x; let n = 0, i = 0, a = 0, b = 0, c = 0, d = 0, e = 0;
    for (const p of E.W.P.values()) { if (p.p !== l || i++ % 5) continue; const u = p.r - 75, v = fv(p, k); n++; a += u; b += v; c += u * u; d += u * v; e += v * v; if (n > 500) break; }
    if (n < 8) return (NRM[l + k] = [75, 1, 4]); const sx = c / n - (a / n) ** 2, m = sx > 1 ? cl((d / n - a * b / n / n) / sx, 0.3, 1.1) : 1, q = (b - m * a) / n; return (NRM[l + k] = [q, m, Math.max(2.5, Math.sqrt(Math.max(0, e / n + m * m * c / n + q * q - 2 * m * d / n - 2 * q * b / n + 2 * m * q * a / n)))]);
  };
  const one = (p, l, k) => { const [q, m, d] = nrm(l, k); return cl((fv(p, k) - q - m * (p.r - 75)) / d, -2.2, 2.2); };
  // насколько игрок подходит роли; все роли позиции от лучшей к худшей; сколько очков рейтинга роль даёт или забирает
  // У каждого есть своё: половину общего перекоса игрока убираем, чтобы сильный универсал не выглядел чужим во всех ролях. Считаем один раз на игрока
  const RL = { GK: 'kp sw', DF: 'fb wb ib cd bp cv', MF: 'dm rg bx mz pm ss', FW: 'wg is wp dw pf af tm f9' }; Object.keys(RL).forEach((l) => { RL[l] = RL[l].split(' '); }); let roC = new WeakMap(), roN = null;
  const roM = (p) => { nrm(p.p, RL[p.p][0]); if (roN !== NRM) { roN = NRM; roC = new WeakMap(); } const c = roC.get(p), q = p.r + '|' + p.k; if (c && c.q === q) return c; const n = { q, m: RL[p.p].reduce((a, k) => a + one(p, p.p, k), 0) / RL[p.p].length * 0.6, z: {} }; roC.set(p, n); return n; };
  const roZ = (p, k) => { const c = roM(p); return c.z[k] === undefined ? (c.z[k] = one(p, p.p, k) - c.m) : c.z[k]; }, roAll = (p, c) => (p.p === 'GK') === (c === 'ВРТ') ? (RO[c] || []).map((k) => [k, roZ(p, k)]).sort((a, b) => b[1] - a[1]) : [], roB = (z) => cl((z - 0.2) * 3.2, -6, 0); /* подходит: свой рейтинг; чужая роль отнимает до шести */
  // игрок и тактика: от −2 до 2; null — этой тактике его позиция не важна
  const fitP = (p, tk) => { let a = 0, w = 0; (NEED[tk] || []).forEach(([l, k, x]) => { if (l === p.p) { a += one(p, l, k) * x; w += x; } }); return w ? a / w : null; };
  // состав и тактика: [игрок, линия на поле]
  const fitT = (X, tk) => { let a = 0, w = 0; (NEED[tk] || []).forEach(([l, k, x]) => { const A = X.filter((v) => v[1] === l); if (A.length) { a += A.reduce((q, [p]) => q + (p.p === l ? one(p, l, k) : -1), 0) / A.length * x; w += x; } }); return w ? a / w : 0; };
  const fitPct = (z) => Math.round(cl(60 + z * 38, 15, 99)), fitR = (z) => cl(z * 2.6, -2, 2.6); // очки силы команды

  // ---------- когда ----------
  const W = [['atk', 3], ['cnt', 1.7], ['one', 0.9], ['reb', 1.1], ['def', 1.9], ['dfk', 1.1], ['dcn', 1.3], ['cnr', 1.4], ['fk', 1.3], ['pen', 0.55], ['opn', 0.45]];
  // вид момента: чьи ворота и как его показывает поле
  const DEFS = ['def', 'dfk', 'dcn'], WAY = { cut: 'pass', one2: 'run', swi: 'head', place: 'far', chip: 'far', round: 'drib', slam: 'far', lay: 'pass', keep: 'drib', short: 'pass', six: 'head', roll: 'pass' };
  function plan(L, r = R) { // четыре-пять моментов: по одному на отрезок, виды в матче не повторяются
    const T = [[6, 17], [21, 32], [35, 43], [50, 60], [65, 75], [79, 87]], n = r() < 0.5 ? 1 : 2, skip = new Set(); while (skip.size < n) skip.add(Math.floor(r() * 6)); const was = (L.mw = L.mw || []); L.mo = [];
    T.forEach(([a, b], i) => { if (skip.has(i)) return; const A = W.filter((w) => !was.includes(w[0])); let x = r() * A.reduce((q, w) => q + w[1], 0); const t = (A.find((w) => (x -= w[1]) < 0) || A[0])[0]; was.push(t); L.mo.push([a + Math.floor(r() * (b - a)), t]); });
    L.mo = L.mo.filter((m) => m[0] > L.min); return L.mo;
  }
  const due = (L) => !!(L.now || (L.mo && L.mo.length && L.min >= L.mo[0][0]));

  // ---------- что выбрать ----------
  function make(s, L, o, r = R) {
    if (L.now) return L.now; const m = L.mo && L.mo[0]; if (!m || L.min < m[0]) return null; L.mo.shift(); const t = m[1];
    const F = s.xi.map((i) => E.by(s, i)).filter((p) => p && p.p !== 'GK' && !E.offL(L).includes(p.i)), tired = (p) => E.eff(p) - p.r, d = (p, k) => cl(val(p, k) + tired(p) - o.r, -16, 16) * 0.009;
    const top = (k, not = [], ln = '') => F.filter((p) => !not.includes(p.i) && (!ln || ln.includes(p.p))).sort((a, b) => val(b, k) + tired(b) - val(a, k) - tired(a))[0] || F.find((p) => !not.includes(p.i)) || F[0];
    const op = (m2, p, n, k, g, x) => ({ m: m2, i: p ? p.i : 0, n, k, v: p && k ? val(p, k) : 0, g: Math.round(cl(g, 0.03, 0.9) * 100) / 100, x: Math.round(cl(x, 0, 0.6) * 100) / 100 }), q = { t, min: L.min };
    // из набора берём три разных варианта: пара «кто и что» не повторяется
    const three = (A) => { const S0 = A.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), T = []; S0.forEach((x) => { if (T.length < 3 && !T.some((y) => y.m === x.m)) T.push(x); }); return A.filter((x) => T.includes(x)); }, g0 = E.by(s, s.xi[0]);
    if (['atk', 'cnt', 'one', 'reb'].includes(t)) {
      const c = F.filter((p) => p.p !== 'DF').sort((a, b) => E.eff(b) + r() * 12 - E.eff(a) - r() * 0)[0] || F[0], a = top('run', [c.i], 'FWMF'), h = top('head', [c.i, a.i], 'FWMF'), w = top('pass', [c.i, a.i], 'FWMF'), ps = d(c, 'pass') * 0.4; q.from = c.i;
      q.o = three(t === 'atk' ? [op('run', a, 'Пас вразрез', 'run', 0.29 + d(a, 'run') + ps, 0.08), op('drib', c, 'Пройти самому', 'drib', 0.24 + d(c, 'drib') * 1.2, 0.05), op('far', c, 'Ударить издали', 'far', 0.14 + d(c, 'far'), 0), op('head', h, 'Навес', 'head', 0.21 + d(h, 'head') + ps, 0.03), op('cut', h, 'Прострел', 'run', 0.24 + d(h, 'run') + ps, 0.06), op('one2', w, 'Сыграть в стенку', 'pass', 0.25 + d(w, 'pass') + ps, 0.07), op('swi', w, 'Сменить фланг', 'pass', 0.17 + d(w, 'pass') + ps, 0.01)]
        : t === 'cnt' ? [op('run', a, 'Пас на ход', 'run', 0.33 + d(a, 'run') + ps, 0.07), op('drib', c, 'Бежать самому', 'drib', 0.28 + d(c, 'drib') * 1.2, 0.05), op('swi', w, 'Отдать на фланг', 'pass', 0.25 + d(w, 'pass') + ps, 0.02), op('far', c, 'Удар с ходу', 'far', 0.18 + d(c, 'far'), 0)]
        : t === 'one' ? [op('place', c, 'Низом в угол', 'far', 0.42 + d(c, 'far'), 0), op('chip', c, 'Перебросить вратаря', 'drib', 0.36 + d(c, 'drib') * 1.4, 0), op('round', c, 'Обыграть вратаря', 'drib', 0.4 + d(c, 'drib') * 1.2, 0.03), op('lay', a, 'Отдать партнёру', 'pass', 0.43 + d(a, 'pass') + ps, 0.05)]
        : [op('slam', c, 'Бить сразу', 'far', 0.25 + d(c, 'far'), 0.02), op('lay', a, 'Скинуть под удар', 'far', 0.24 + d(a, 'far') + ps, 0.04), op('head', h, 'Подать на голову', 'head', 0.22 + d(h, 'head'), 0.02), op('keep', c, 'Убрать под себя', 'drib', 0.23 + d(c, 'drib') * 1.2, 0.04)]);
    } else if (t === 'cnr') {
      const c = top('pass'), a = top('head', [c.i]), b = top('head', [c.i, a.i]), e = top('far', [c.i, a.i, b.i]), u = top('drib', [c.i, a.i, b.i, e.i]); q.from = c.i; const w = r() < 0.5 ? 0.03 : -0.02;
      q.o = three([op('near', a, 'На ближнюю', 'head', 0.16 + w + d(a, 'head'), 0.03), op('deep', b, 'На дальнюю', 'head', 0.17 - w + d(b, 'head'), 0.02), op('six', a, 'Во вратарскую', 'head', 0.19 + d(a, 'head'), 0.07), op('edge', e, 'Под удар', 'far', 0.14 + d(e, 'far'), 0.05), op('short', u, 'Разыграть коротко', 'drib', 0.13 + d(u, 'drib'), 0.01)]);
    } else if (t === 'fk' || t === 'pen') {
      const T = E.takers(s, { pen: t === 'pen', bn: E.offL(L) }, o).filter((p) => F.includes(p)), kk = (p) => E.pieceK({ pen: t === 'pen' }, o, p);
      if (t === 'pen') { q.o = T.map((p) => op('pen', p, p.h < 50 ? 'Нужен гол' : 'Бьёт', 'pen', kk(p), 0)); hab(q, s, r); } else { const no = T.slice(0, 2).map((p) => p.i), h = top('head', no), w = top('far', [T[0].i, h.i]); q.from = T[0].i; q.o = three([op('fk', T[0], 'Прямой удар', 'fk', kk(T[0]), 0), op('curl', T[1], 'Закрутить', 'fk', kk(T[1]), 0), op('low', T[0], 'Низом под стенку', 'fk', kk(T[0]) * 0.75 + 0.05, 0), op('head', h, 'Навес', 'head', 0.2 + d(h, 'head') + d(T[0], 'pass') * 0.3, 0.03), op('roll', w, 'Откатить под удар', 'far', 0.17 + d(w, 'far'), 0.03)]); }
    } else if (t === 'def') {
      const a = top('tack', [], 'DF'), b = top('tack', [a.i], 'MFDF'), win = cl(0.62 + d(a, 'tack') * 1.3, 0.35, 0.85), k = cl(0.13 - (E.power(s).def - o.r) * 0.005, 0.06, 0.24); q.win = win;
      q.o = three([op('tack', a, 'Пойти в отбор', 'tack', win * 0.24, (1 - win) * 0.42), op('back', null, 'Отойти назад', '', 0, k), Object.assign(op('foul', b, 'Сфолить', '', 0, 0.05), { ban: 0.6 }), op('two', b, 'Накрыть вдвоём', 'tack', 0.06, 0.12 - d(b, 'tack') * 0.4), op('trap', a, 'Офсайдная ловушка', 'tack', 0, 0.17 - d(a, 'tack')), op('out', g0, 'Вратарь выходит', 'gk', 0, g0 ? 0.16 - d(g0, 'gk') : 0.2)]);
      q.o.forEach((c) => { if (!['tack', 'two'].includes(c.m)) c.g = 0; });
    } else if (t === 'dfk' || t === 'dcn') { // чужой стандарт: подсказка говорит, чего ждать, — читай и отвечай
      const a = top('head', [], 'DF'), b = top('tack', [a.i], 'DFMF'), h = Math.floor(r() * 3), k = cl(0.14 - (E.power(s).def - o.r) * 0.004, 0.08, 0.22), x = (n) => k + (n === h ? -0.07 : 0.03), st9 = E.star(s, o), who = st9 ? st9.n : 'их лучший игрок'; q.h = h; 
      q.tip = t === 'dfk' ? [`${who} разбегается для прямого удара`, 'Они выстроились под навес', 'Двое шепчутся: будет розыгрыш'][h] : ['Все смотрят на ближнюю штангу', 'К воротам идут их высокие защитники', 'Они ушли вперёд почти всей командой'][h];
      q.o = t === 'dfk' ? [op('wall', g0, 'Стенка и вратарь в угол', 'gk', 0, x(0)), op('man', a, 'Разобрать игроков', 'head', 0, x(1)), op('jump', b, 'Выскочить на мяч', 'tack', 0, x(2))] : [op('near', b, 'Закрыть ближнюю', 'tack', 0, x(0)), op('man', a, 'Опекать высоких', 'head', 0, x(1)), op('cntr', top('run', [a.i, b.i]), 'Оставить троих впереди', 'run', h === 2 ? 0.17 : 0.05, k + (h === 2 ? 0 : 0.04))];
      q.o.forEach((c) => { if (c.m !== 'cntr') c.g = 0; });
    } else { q.gk = g0 ? g0.i : 0; q.o = []; q.dg = g0 ? cl(val(g0, 'gk') + tired(g0) - o.r, -16, 16) * 0.009 : 0; hab(q, s, r); }
    return (L.now = q);
  }
  // привычка вратаря или бьющего видна всегда: пенальти решает не угадайка, а выбор. С аналитиком она ещё вернее
  function hab(q, s, r) { q.hb = r() < 0.5 ? 0 : 2; q.hk = 1; q.an = E.sk(s, 'an') * 0.03; }
  const side3 = (hb, r, k = 0.5, c = 0.24) => { const x = r(); return x < k ? hb : x < k + c ? 1 : 2 - hb; };
  // куда бить: 0–2 низом (влево, центр, вправо), 3–5 верхом. Низом вратарь достаёт, если угадал; верхом почти нет, но можно и перебить
  const PEN = { low: [0.4, 0.95], high: [0.72, 0.85], mid: [0.15, 0.95], top: [0.45, 0.87] };
  const penK = (aim, kp, b) => { const c = aim % 3, [x, y] = PEN[c === 1 ? (aim > 2 ? 'top' : 'mid') : aim > 2 ? 'high' : 'low']; return cl(kp === c ? x + b : y + b * 0.5, 0.05, 0.98); };

  // удар с точки: наш (kick) и по нашим воротам (stop). Общие для игры и серии
  const kick = (q, aim, b, r) => { const kp = side3(q.hb, r, 0.5 + (q.an || 0)); return { aim, kp, k: r() < penK(aim, kp, b) ? 'goal' : kp === aim % 3 && !(aim > 2 && r() < 0.5) ? 'save' : 'miss' }; };
  // aim 3 — ждать удара и прыгать следом: дотянется реже, зато не гадает
  const stop = (q, aim, r) => { const e = { aim: side3(q.hb, r, 0.54 + (q.an || 0), 0.2) }; if (aim === 3) { e.kp = r() < 0.6 ? e.aim : 2 - e.aim; e.wt = 1; } else e.kp = aim; const k = aim === 3 ? 0.27 + q.dg : e.kp === e.aim ? (aim === 1 ? 0.75 : 0.6) + q.dg : 0.07; if (r() < k) { e.k = 'save'; if (e.kp !== e.aim) { if (aim === 3) e.kp = e.aim; else e.k = 'miss'; } } else { e.k = 'goal'; if (aim === 3 && e.kp === e.aim && e.aim === 1) e.kp = 0; } return e; };

  // ---------- серия пенальти: бьющего и угол выбирает тренер, чужие удары отбиваем тоже сами ----------
  // L.pk: { a, b — удары [кто, забил], q — чей удар сейчас }. Второй раз один и тот же бьёт, только когда пробили все
  function pkNext(s, L, o, r = R) {
    const K = L.pk = L.pk || { a: [], b: [] }; if (E.pkEnd(K) !== undefined) return (K.q = null); if (K.q) return K.q; const q = { so: 1, o: [] }; hab(q, s, r);
    if (K.a.length <= K.b.length) {
      const F = s.xi.map((i) => E.by(s, i)).filter((p) => p && !E.offL(L).includes(p.i)), n = Math.floor(K.a.length / Math.max(1, F.length)), did = K.a.slice(n * F.length).map((x) => x[0]);
      q.t = 'pen'; q.o = F.filter((p) => !did.includes(p.i)).map((p) => ({ i: p.i, m: 'pen', g: cl(E.pieceK({ pen: 1 }, o, p) - (p.p === 'GK' ? 0.12 : p.p === 'DF' ? 0.03 : 0), 0.4, 0.93) })).sort((x, y) => y.g - x.g).slice(0, 6);
    } else { const g0 = E.by(s, s.xi[0]), X = E.foeXI(s, o.id, o.r).map((x, i) => [i, x[5] + ({ FW: 6, MF: 3 }[x[2]] || (x[2] === 'GK' ? -30 : 0))]).filter(([i]) => !(L.fb || []).includes(i)).sort((x, y) => y[1] - x[1]); q.t = 'opn'; q.f = X[K.b.length % X.length][0]; q.gk = g0 ? g0.i : 0; q.dg = g0 ? cl(val(g0, 'gk') + E.eff(g0) - g0.r - o.r, -16, 16) * 0.009 : 0; }
    return (K.q = q);
  }
  function pkAct(s, L, o, n, aim, r = R) {
    const K = L.pk, q = K && K.q; if (!q) return null; const our = q.t === 'pen', c = our && q.o[n], p = c && E.by(s, c.i); if (our && !p) return null; const e = { min: L.min, side: our ? 0 : 1, mt: q.t, so: 1, st: 2, by: our ? p.i : q.gk, ...(our ? kick(q, aim, c.g - 0.74, r) : stop(q, aim, r)) };
    const ok = e.k === 'goal'; if (our) { K.a.push([p.i, ok ? 1 : 0]); p.h = cl(p.h + (ok ? 4 : -6), 0, 100); } else { e.f = q.f; K.b.push([q.f, ok ? 1 : 0]); } K.q = null; E.pkEnd(K); return e;
  }

  // ---------- что вышло ----------
  function act(s, L, o, n, aim = 1, r = R) {
    const q = L.now; if (!q) return null; const c = q.o[n], p = c && c.i ? E.by(s, c.i) : null, e = { min: L.min, side: 0, mt: q.t, m: c ? c.m : 'opn', by: c ? c.i : q.gk }; L.now = null; let ok = false; const hit = () => (r() < 0.6 ? 'save' : 'miss');
    const ours = (who, as) => { e.k = 'goal'; e.who = who; if (as && as !== who) e.as = as; L.sc[0]++; ok = true; }, their = () => { e.k = 'goal'; e.side = 1; e.who = null; const x9 = ['opn', 'dfk'].includes(q.t) && E.star(s, o); e.f = x9 && !(L.fb || []).includes(x9.i) ? x9.i : E.foeGoal(s, o, r, L.fb); L.sc[1]++; };
    if (q.t === 'pen') { e.st = 2; Object.assign(e, kick(q, aim, c.g - 0.74, r)); if (e.k === 'goal') ours(p.i); else e.who = p.i; }
    else if (q.t === 'opn') { e.st = 2; e.side = 1; e.who = null; Object.assign(e, stop(q, aim, r)); if (e.k === 'goal') their(); else ok = true; }
    else if (DEFS.includes(q.t)) {
      const x = r(); if (x < c.x) their(); else if (x < c.x + c.g) { const w = c.m === 'cntr' ? p.i : E.scorer(s, r, 0, E.offL(L)); ours(w, c.m === 'cntr' ? 0 : p.i); } else if (c.m === 'back' || q.t !== 'def') { e.side = 1; e.who = null; e.k = hit(); ok = true; } else { e.k = 'safe'; ok = true; }
      if (c.ban && r() < c.ban) e.ban = E.book(s, L, p.i, r() < 0.2); if (q.t === 'dfk' && e.k !== 'goal') e.st = 1; if (q.t === 'dfk' && e.k === 'goal') e.st = 1;
    } else {
      const x = r(), way = WAY[c.m] || c.m; if (x < c.g) ours(p.i, q.from); else if (x < c.g + c.x) their(); else if (['run', 'drib', 'pass'].includes(way) ? r() < 0.4 : ['head', 'near', 'deep', 'edge'].includes(way) && r() < 0.3) { e.k = 'lost'; e.who = p.i; } else { e.k = hit(); e.who = p.i; } if (['fk', 'curl', 'low'].includes(c.m)) e.st = 1;
    }
    if (p && !DEFS.includes(q.t)) p.h = cl(p.h + (e.k === 'goal' && !e.side ? (p.h < 50 ? 16 : 5) : -3), 0, 100);
    const w9 = e.by && E.by(s, e.by); if (w9) { L.pm = L.pm || {}; L.pm[w9.i] = cl(Math.round(((L.pm[w9.i] || 0) + (ok ? (DEFS.includes(q.t) || q.t === 'opn' ? 0.4 : 0.1) : e.side ? -0.4 : -0.15)) * 10) / 10, -0.8, 0.8); } // решение тренера видно в оценке игрока
    L.dl = L.dl || []; L.dl.push([L.min, `${c && q.t !== 'pen' ? c.n : q.t === 'pen' ? `Пенальти: ${E.sn(p.t)}` : 'Пенальти в наши ворота'}: ${e.k === 'goal' ? (e.side ? 'пропустили' : 'гол!') : ok ? 'отбились' : e.k === 'lost' ? 'потеряли мяч' : e.k === 'save' ? 'вратарь спас' : 'мимо'}`, ok ? 1 : e.side ? -1 : 0]);
    L.dm = L.dm || [0, 0]; L.dm[1]++; if (ok) L.dm[0]++; e.ok = ok ? 1 : 0; if (L.sim11 && e.st === 2) Object.assign(e, { xg: 0.76, at: [34, 94], distance: 11, build: [] }, e.k === 'goal' && !e.side ? { tr: [[34, 94], [32 + Math.round(r() * 4), 105]] } : {}); L.ev.push(e); return e;
  }
  const auto = (s, L, o, r = R) => (make(s, L, o, r) ? act(s, L, o, 0, Math.floor(r() * 3), r) : null);
  return { RD, RO, roZ, roAll, roB, NEED, WANT, fitP, fitT, fitPct, fitR, pkNext, pkAct, K, DEFS, WAY, penK, base, st, val, role, best, plan, due, make, act, auto, use: (f) => { real = f; }, shot: (e) => ['goal', 'save', 'miss'].includes(e.k) };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerMoments;
