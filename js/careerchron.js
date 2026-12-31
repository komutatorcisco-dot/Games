// Летопись карьеры и архив матчей. Правила сверху (tests/career-chron.test.js), экран ниже.
// s.ma = { s, n: {номер: [имя, ключ, амплуа]}, L: [матчи строками] } — этот сезон, s.mb — прошлый; s.ch9 — сезоны целиком, до 15 штук.
'use strict';
const CareerChron = ((E, R) => {
  const KEEP = 15, b36 = (v) => Math.max(0, Math.round(v)).toString(36), n36 = (x) => parseInt(x, 36) || 0, q1 = (v) => b36(Math.min(35, v)), num = (v) => (v === undefined || v === null ? '' : v);
  // удар: 1 знак — чей и чем кончился, 2 — минута, по знаку — откуда (клетка 2 м, атака всегда вправо) и опасность
  const KD = ['goal', 'save', 'miss'], shot = (e) => q1((e.side ? 3 : 0) + KD.indexOf(e.k)) + b36(e.min).padStart(2, '0') + q1((105 - e.at[1]) / 2) + q1(e.at[0] / 2) + q1((e.xg || 0) * 35);
  const unshot = (t) => { const k = n36(t[0]); return { side: k > 2 ? 1 : 0, k: KD[k % 3], min: n36(t.slice(1, 3)), d: n36(t[3]) * 2, x: n36(t[4]) * 2, xg: n36(t[5]) / 35 }; };
  const book = (s) => (s.ma && s.ma.s === s.season ? s.ma : (s.ma = { s: s.season, n: {}, L: [] }));
  // записать сыгранный матч
  function match(s, L0) {
    const l = s.last; if (s.nat || !l || l.k === 'nt') return; const A = book(s), st = l.st || {}, clean = (t) => String(t || '').replace(/[|;,.]/g, ' ');
    (l.rt || []).forEach(([i]) => { const p = E.by(s, i); if (p) A.n[i] = [p.t, p.k || '', p.p, ...(p.fc ? [p.fc] : [])]; });
    const as = {}; ((L0 && L0.ev) || []).filter((e) => e.k === 'goal' && !e.side && e.as).forEach((e) => { as[e.min + ':' + e.who] = e.as; });
    const G = (l.mins || []).map(([m, sd, w]) => [clean(m).replace(/ /g, '+'), sd, sd ? clean(w) : w, (!sd && as[parseInt(m, 10) + ':' + w]) || ''].join(',')).join(';');
    let S = ((L0 && L0.ev) || []).filter((e) => e.at && KD.includes(e.k)).map(shot).join('');
    // в цифрах матча есть и дальние удары мимо, их поле не разыгрывает: ставим на карту издалека, без опасности
    if (S && st.sh) { const have = [0, 0], q = E.day(s) / 864e5; S.match(/.{6}/g).forEach((t) => { have[n36(t[0]) > 2 ? 1 : 0]++; }); [0, 1].forEach((sd) => { for (let i = have[sd]; i < Math.min(30, st.sh[sd]); i++) S += shot({ side: sd, k: 'miss', min: 2 + Math.floor(E.rnd(s.seed, q, 'ум', sd, i) * 88), at: [12 + E.rnd(s.seed, q, 'ух', sd, i) * 44, 84 - E.rnd(s.seed, q, 'уд', sd, i) * 11], xg: 0 }); }); }
    A.L.push([l.k, num(l.e), num(l.gr), num(l.leg), num(l.r), l.cup || '', l.id, l.home ? 1 : 0, l.sc.join('-'), l.pen ? l.pen.join('-') : '', l.et ? 1 : 0, l.res, b36(E.day(s) / 864e5),
      [...(st.xg || ['', '']).map((x) => (x === '' ? '' : Math.round(x * 100))), ...(st.sh || []), ...(st.on || []), st.ps || '', ...(st.cn || [])].join(','), (l.rt || []).map(([i, v, g, a]) => `${b36(i)}.${Math.round(v * 10)}${g || a ? `.${g || ''}${a ? '.' + a : ''}` : ''}`).join(','), G, S].join('|'));
  }
  // строка → матч
  function read(t, N = {}) {
    const [k, e, gr, leg, r, c, id, h, sc, pen, et, res, day, st, rt, G, S] = t.split('|'), o = (v) => (v === '' ? undefined : +v), q = st.split(',').map((v) => (v === '' ? null : +v)), nm = (i) => N[i] || ['Игрок', '', 'MF'];
    return { k, e: o(e), gr: o(gr), leg: o(leg), r: o(r), c, id, home: +h, sc: sc.split('-').map(Number), pen: pen ? pen.split('-').map(Number) : null, et: +et, res, t: n36(day) * 864e5,
      st: q.length > 5 ? { xg: q[0] === null ? null : [q[0] / 100, q[1] / 100], sh: [q[2], q[3]], on: [q[4], q[5]], ps: q[6], cn: q[8] !== undefined ? [q[7], q[8]] : null } : null,
      rt: rt ? rt.split(',').map((x) => { const [i, v, g, a] = x.split('.'), n = nm(n36(i)); return { i: n36(i), t: n[0], k: n[1], p: n[2], fc: n[3], v: v / 10, g: +g || 0, a: +a || 0 }; }) : [],
      goals: G ? G.split(';').map((x) => { const [m, sd, w, a] = x.split(','); return { m, side: +sd, t: +sd ? w : w ? nm(w)[0] : '', a: a ? nm(a)[0] : '' }; }) : [], shots: (S.match(/.{6}/g) || []).map(unshot) };
  }
  const raw = (s, n) => [s.ma, s.mb].find((A) => A && A.s === n), list = (s, n) => { const A = raw(s, n); return A ? A.L.map((t) => read(t, A.n)) : []; };
  // состав сезона: кто сейчас в клубе, и те, кто ушёл по ходу, — их цифры собираем из матчей
  function squad(s) {
    const L = s.sq.filter((p) => !p.lo && (p.gm || !p.ln)).map((p) => [p.t, p.k || '', p.p, p.r, p.gm || 0, p.g || 0, p.a || 0, p.gm ? Math.round(p.rs / p.gm * 100) / 100 : 0, p.fc || 0]), have = new Set(s.sq.map((p) => p.i)), O = {};
    list(s, s.season).forEach((m) => m.rt.forEach((x) => { if (have.has(x.i)) return; const q = O[x.i] = O[x.i] || [x.t, x.k, x.p, 0, 0, 0, 0, 0, x.fc || 0]; q[4]++; q[5] += x.g; q[6] += x.a; q[7] += x.v; })); Object.values(O).forEach((q) => { q[7] = Math.round(q[7] / q[4] * 100) / 100; });
    return L.concat(Object.values(O)).sort((a, b) => b[4] - a[4] || b[3] - a[3]).slice(0, 30).map((q) => { while (!q[q.length - 1]) q.pop(); return q; });
  }
  const table = (s) => E.table(s).map(([c, t]) => [c, t[1], t[2], t[3], t[4], t[5]]);
  const trans = (s, n) => E.thOf(s).filter((x) => x[5] === n && x[7]).map((x) => [x[1], x[0][0] === '~' ? '' : x[0], x[2], x[3], x[4], x[6]]).slice(0, 24);
  // страница сезона, который ещё идёт или только что закончился
  function now(s) {
    const q = R.build(s), B = raw(s, s.season), hit = q.m && B && B.L.find((t) => { const m = read(t); return m.id === q.m.id && m.k === q.m.k && m.home === q.m.h && m.sc.join() === q.m.sc.join(); }), N = {}; if (hit) { const m = hit.split('|'), ids = new Set(m[14].split(',').map((x) => n36(x.split('.')[0]))); (m[15] || '').split(';').forEach((g) => g.split(',').slice(2).forEach((x) => +x && ids.add(+x))); ids.forEach((i) => { if (B.n[i]) N[i] = B.n[i]; }); }
    return { s: s.season, c: s.club, p: q.p, goal: q.goal, d: [q.w, q.d, q.l, q.gf, q.ga], n: q.n, mv: q.up ? 1 : q.down ? -1 : 0, cu: q.cups, T: table(s), Q: squad(s), M: trans(s, s.season), B: q.star ? [q.star.t, q.star.k || '', q.star.p, q.star.gm, q.star.g, q.star.a, Math.round(q.star.rs / q.star.gm * 100) / 100, q.star.fc || 0] : 0, m: hit ? [hit, N] : 0, x: q.x ? q.x.d : 0, Z: ((s.az && s.az.done) || []).filter((x) => x[3] === s.season).map((x) => [x[1], x[2]]) };
  }
  // конец сезона: страница уходит в летопись, подробные матчи — в «прошлый сезон»
  function year(s) { const L = s.ch9 = s.ch9 || []; if (L.some((x) => x.s === s.season)) return; if (s.tbl && s.tbl[s.club] && s.tbl[s.club][0]) L.push(now(s)); while (L.length > KEEP) L.shift(); if (s.ma && s.ma.s === s.season) s.mb = s.ma; delete s.ma; }
  const get = (s, n) => (n === s.season ? now(s) : (s.ch9 || []).find((x) => x.s === n) || null), seasons = (s) => (s.ch9 || []).map((x) => x.s);
  E.arcs9({ match, year });
  return { match, read, list, now, year, get, seasons, shot, unshot };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'), typeof CareerRecap !== 'undefined' ? CareerRecap : require('./careerrecap.js'));
if (typeof module !== 'undefined') module.exports = CareerChron;

const CareerChronUI = (C) => {
  const { S, esc, sur, pl, money, face, shirt, crest, I, h3, cupI, statV, what, dt, mark, sheet } = C, E = CareerEng, H = CareerChron, yr = (n) => `${2025 + n}/${String(2026 + n).slice(2)}`;
  const who = (t, k, p, fc) => ({ t, k, p, fc: fc || '' }), pic = (x, c, z = 44) => face(x, z, shirt(x, z - 4, c)), empty = (t) => `<p class="ck-em">${t}</p>`, cv = (v) => String(v.toFixed(2)).replace('.', ',');
  const live = (s) => s.tbl && s.tbl[s.club] && s.tbl[s.club][0] > 0;
  const plc = (q) => (q.cu.includes('ch') ? 'Чемпионы' : q.mv > 0 ? 'Повышение' : q.mv < 0 ? 'Вылет' : `${q.p}-е место`);
  const card = (q, on) => `<button class="yr38 ${q.cu.length ? 'w' : ''}" data-a="sheet:year:${q.s}">${crest(q.c, 48)}<span><small>${on ? 'Идёт сейчас' : yr(q.s)}</small><b>${on ? `${q.p}-е место` : plc(q)}</b><small>${esc(q.c)}, ${q.d[0]} ${pl(q.d[0], 'победа', 'победы', 'побед')}</small></span>${q.cu.length ? `<i>${q.cu.slice(0, 3).map((c) => cupI(c)).join('')}</i>` : I('back')}</button>`;
  // все сезоны, новые сверху; из старых карьер известно только место
  function view(s) {
    const L = (s.ch9 || []).slice().reverse(), old = s.hist.filter((h) => !L.some((q) => q.s === h[0])).slice().reverse(); if (!L.length && !old.length && !live(s)) return empty('Сыграй первый матч, и летопись начнётся');
    return `<div class="yrs38">${live(s) ? card(H.now(s), 1) : ''}${L.map((q) => card(q)).join('')}${old.map(([n, p, c]) => `<div class="yr38">${crest(c, 48)}<span><small>${yr(n)}</small><b>${p}-е место</b><small>${esc(c)}</small></span></div>`).join('')}</div>`;
  }
  const mRow = (s, m, act) => `<button class="mr38 ${m.res}" data-a="${act}">${crest(m.id, 34)}<span><b>${esc(m.id)}</b><small>${what(s, m)}${m.k === 'sc' ? '' : m.home ? ', дома' : ', в гостях'}</small></span><em>${m.sc.join(':')}${m.pen ? `<small>пен. ${m.pen.join(':')}</small>` : ''}</em></button>`;
  const TB = [['', 'Главное'], ['m', 'Матчи'], ['q', 'Состав'], ['t', 'Таблица'], ['r', 'Сделки']];
  const P = {
    '': (s, q) => { const m = q.m && H.read(q.m[0], q.m[1]), b = q.B; return `<section class="nm38">${[[q.d[0], 'победы', 'g'], [q.d[1], 'ничьи', ''], [q.d[2], 'поражения', 'r'], [`${q.d[3]}:${q.d[4]}`, 'голы', '']].map(([v, t, c]) => `<span><b class="${c}">${v}</b><small>${t}</small></span>`).join('')}</section>${q.cu.length ? `${h3('Трофеи')}<section class="cu38">${q.cu.map((c) => `<span>${cupI(c)}<small>${{ ch: 'Чемпионат', c2: 'Вторая лига', cu: 'Кубок', lc: 'Кубок лиги', sc: 'Суперкубок' }[c] || (E.EURO[c] ? E.EURO[c].t : 'Кубок')}</small></span>`).join('')}</section>` : ''}
      ${b ? `${h3('Лучший игрок')}<section class="bp38">${pic(who(b[0], b[1], b[2], b[7]), q.c, 84)}<span><b>${esc(b[0])}</b><small>${b[3]} ${pl(b[3], 'матч', 'матча', 'матчей')}, ${b[4]} ${pl(b[4], 'гол', 'гола', 'голов')}, ${b[5]} ${pl(b[5], 'пас', 'паса', 'пасов')}</small></span>${mark(b[6])}</section>` : ''}
      ${m ? `${h3('Главный матч')}<div class="ml38">${mRow(s, m, `sheet:mch:${q.s}.x`)}</div>` : ''}${(q.Z || []).length ? `${h3('Истории сезона')}<section class="zs42">${q.Z.map(([t, e]) => `<div><b>${esc(t)}</b><p>${esc(e)}</p></div>`).join('')}</section>` : ''}${Math.abs(q.x) > 2 ? `<p class="lk38">${q.x > 0 ? `Повезло: взяли на ${q.x} ${pl(q.x, 'очко', 'очка', 'очков')} больше, чем наиграли` : `Не везло: наиграли на ${-q.x} ${pl(-q.x, 'очко', 'очка', 'очков')} больше, чем взяли`}</p>` : ''}`; },
    m: (s, q) => { const L = H.list(s, q.s), f = sheet().f || '', K = [...new Set(L.map((m) => m.k))], N = { lg: 'Лига', eu: 'Европа', cu: 'Кубок', lc: 'Кубок лиги', sc: 'Суперкубок' }; return L.length ? `${K.length > 1 ? `<nav class="ck-a29">${['', ...K].map((k) => `<button data-a="yf:${k}" class="${f === k ? 'on' : ''}"><b>${N[k] || 'Все'}</b></button>`).join('')}</nav>` : ''}<div class="ml38">${L.map((m, i) => [m, i]).filter(([m]) => !f || m.k === f).reverse().map(([m, i]) => mRow(s, m, `sheet:mch:${q.s}.${i}`)).join('')}</div>` : empty(q.m ? 'Разборы всех матчей хранятся два сезона. Главный матч остался на первой вкладке' : 'Эти матчи сыграны до появления архива'); },
    q: (s, q) => `<section class="ck-hl10 sq38"><div class="hd"><span>Игрок</span><i>М</i><i>Г</i><i>П</i><i>Оц.</i></div>${q.Q.map(([t, k, p, , gm = 0, g = 0, a = 0, v = 0, fc]) => `<${k && E.W.P.has(k) ? `button data-a="sheet:mk:${esc(k)}"` : 'div'} class="rw">${pic(who(t, k, p, fc), q.c, 38)}<b>${esc(sur(t))}</b><i>${gm}</i><i>${g}</i><i>${a}</i>${v ? mark(v) : '<em>–</em>'}</${k && E.W.P.has(k) ? 'button' : 'div'}>`).join('')}</section>`,
    t: (s, q) => `<section class="ck-hl10 sq38 tb38"><div class="hd"><span>Клуб</span><i>В</i><i>Н</i><i>П</i><i>О</i></div>${q.T.map(([c, w, d, l], i) => `<${E.W.C.has(c) ? `button data-a="sheet:club:${esc(c)}"` : 'div'} class="rw ${c === q.c ? 'me' : ''}"><u>${i + 1}</u>${crest(c, 26)}<b>${esc(c)}</b><i>${w}</i><i>${d}</i><i>${l}</i><i class="p">${w * 3 + d}</i></${E.W.C.has(c) ? 'button' : 'div'}>`).join('')}</section>`,
    r: (s, q) => { const row = ([t, k, a, b, $, kd]) => { const inn = b === q.c, o = inn ? a : b; return `<${k && E.W.P.has(k) ? `button data-a="sheet:mk:${esc(k)}"` : 'div'} class="tr38">${pic(who(t, k, (E.W.P.get(k) || {}).p || 'MF'), q.c, 42)}<span><b>${esc(t)}</b><small>${o ? `${crest(o, 18)}${esc(o)}` : inn ? 'без клуба' : 'контракт кончился'}</small></span><em>${kd === 'l' ? 'аренда' : $ ? money($) : 'бесплатно'}</em></${k && E.W.P.has(k) ? 'button' : 'div'}>`; }, A = q.M.filter((x) => x[3] === q.c), B = q.M.filter((x) => x[3] !== q.c), sum = (L) => L.reduce((n, x) => n + (x[5] === 'l' ? 0 : x[4]), 0); return A.length + B.length ? `${A.length ? `${h3('Пришли', sum(A) ? `<small class="s38">${money(sum(A))}</small>` : '')}<section class="ck-hl10">${A.map(row).join('')}</section>` : ''}${B.length ? `${h3('Ушли', sum(B) ? `<small class="s38">${money(sum(B))}</small>` : '')}<section class="ck-hl10">${B.map(row).join('')}</section>` : ''}` : empty('Сделок в этом сезоне не было'); }
  };
  function year(n) { const s = S(), q = H.get(s, +n); if (!q) return ''; const T = sheet().tab || ''; return `<header class="yh38">${crest(q.c, 64)}<span><small>${esc(q.c)}, сезон ${yr(q.s)}</small><h2>${q.s === s.season && s.step < E.tours(s) ? `${q.p}-е место` : plc(q)}</h2></span></header><nav class="ck-a29 yt38">${TB.map(([k, t]) => `<button data-a="plt:${k}" class="${T === k ? 'on' : ''}"><b>${t}</b></button>`).join('')}</nav>${(P[T] || P[''])(s, q)}`; }
  // ---------- матч ----------
  // удары на поле: мы бьём вправо, соперник влево. Чем больше круг, тем опаснее момент
  function shots(s, m, c) {
    if (!m.shots.length) return ''; const X = (e) => (e.side ? e.d : 105 - e.d) * 4, Y = (e) => (e.side ? 68 - e.x : e.x) * 4, L = m.shots.slice().sort((a, b) => b.xg - a.xg);
    return `${h3('Удары')}<section class="sh38"><div class="lg38"><span>${crest(m.id, 22)}${esc(m.id)}</span><span>${esc(c)}${crest(c, 22)}</span></div><svg viewBox="-4 -4 428 280" role="img" aria-label="Карта ударов"><rect width="420" height="272" rx="4" fill="#1f3f39"/><g fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2"><rect width="420" height="272" rx="4"/><path d="M210 0V272M0 55H66V217H0M420 55H354V217H420M0 99H22V173H0M420 99H398V173H420"/><circle cx="210" cy="136" r="36"/></g>${L.map((e) => { const r = (5 + Math.sqrt(e.xg) * 15).toFixed(1), g = e.k === 'goal'; return `<circle cx="${Math.max(6, Math.min(414, X(e)))}" cy="${Y(e)}" r="${r}" class="${e.side ? 'op' : 'us'} ${g ? 'g' : ''}"/>`; }).join('')}</svg><p><span><i class="g"></i>гол</span><span><i></i>не забили</span><span>крупнее круг, опаснее момент</span></p></section>`;
  }
  function mch(v) {
    const s = S(), [n, i] = v.split('.'), q = H.get(s, +n); if (!q) return ''; const m = i === 'x' ? q.m && H.read(q.m[0], q.m[1]) : H.list(s, +n)[+i]; if (!m) return ''; const [A, B] = m.home ? [q.c, m.id] : [m.id, q.c], sc = m.home ? m.sc : m.sc.slice().reverse(), hs = (x) => x.side === (m.home ? 0 : 1);
    const R = m.rt.slice().sort((a, b) => b.v - a.v);
    return `<section class="ck-mh38 ${m.res}"><small>${what(s, m)}, ${dt(m.t)}</small><div><span>${crest(A, 58)}<b>${esc(A)}</b></span><strong>${sc.join(':')}</strong><span>${crest(B, 58)}<b>${esc(B)}</b></span></div>${m.pen ? `<p>Пенальти ${(m.home ? m.pen : m.pen.slice().reverse()).join(':')}</p>` : m.et ? '<p>После дополнительного времени</p>' : ''}
      ${m.goals.length ? `<section class="gl38">${m.goals.map((g) => `<div class="${hs(g) ? 'h' : 'a'} ${g.side ? '' : 'me'}"><i>${esc(g.m)}′</i><span><b>${esc(g.t ? sur(g.t) : g.side ? m.id : q.c)}</b>${g.a ? `<small>пас ${esc(sur(g.a))}</small>` : ''}</span></div>`).join('')}</section>` : ''}</section>
      ${m.st ? statV({ home: m.home, sc: m.sc, st: { ...m.st, xg: m.st.xg || undefined } }) : ''}${shots(s, m, q.c)}
      ${R.length ? `${h3('Оценки')}<section class="ck-hl10 rt38">${R.map((x) => `<${x.k && E.W.P.has(x.k) ? `button data-a="sheet:mk:${esc(x.k)}"` : 'div'} class="rw">${pic(who(x.t, x.k, x.p, x.fc), q.c, 40)}<span><b>${esc(x.t)}</b>${x.g || x.a ? `<small>${[x.g && `${x.g} ${pl(x.g, 'гол', 'гола', 'голов')}`, x.a && `${x.a} ${pl(x.a, 'пас', 'паса', 'пасов')}`].filter(Boolean).join(', ')}</small>` : ''}</span>${mark(x.v)}</${x.k && E.W.P.has(x.k) ? 'button' : 'div'}>`).join('')}</section>` : ''}`;
  }
  // матч из календаря: [сезон.номер] или пусто, если разбора нет
  const find = (s, m) => { if (!m || !m.done || m.k === 'nt') return ''; const L = H.list(s, s.season), i = L.findIndex((x) => x.k === m.k && x.id === m.id && x.home === (m.home ? 1 : 0) && x.sc.join() === m.sc.join() && (m.k !== 'lg' || x.r === m.r)); return i < 0 ? '' : `${s.season}.${i}`; };
  return { view, find, SH: { year, mch } };
};
