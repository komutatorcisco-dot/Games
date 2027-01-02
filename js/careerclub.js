// Профиль клуба: сведения, состав на поле, игроки, трансферы и трофеи. Открывается с любой эмблемы. Правила — в careereng.js, факты — data/clubfacts.js.
'use strict';
const CareerClubUI = (C) => {
  const { S, esc, sur, pl, face, shirt, crest, I, h3, money, rep, flag, pos, teamV, movesC, cols, fansT, lgN, rt9, bestRo, coF, $S } = C, E = CareerEng, H = CareerHist, FX = typeof CLUB_FACTS !== 'undefined' ? CLUB_FACTS : {};
  const TABS = [['', 'Обзор'], ['t', 'Состав'], ['l', 'Игроки'], ['y', 'Молодёжь'], ['h', 'Трансферы'], ['c', 'Трофеи']], num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' '), yr = (n) => `${2025 + n}/${String(2026 + n).slice(2)}`, em = (t) => `<p class="ck-em">${t}</p>`;
  const squad = (s, c) => (c === s.club ? s.sq.filter((p) => !p.ln || p.k) : E.keysOf(s, c).map((k) => E.W.P.get(k)).filter(Boolean)), r9 = (s, c, p) => (c === s.club ? p.r : E.nowR(s, p)), open = (s, c, p) => (c === s.club ? `sheet:pl:${p.i}` : `sheet:mk:${esc(p.k)}`), $9 = (s, c, p) => (c === s.club ? E.valM(s, p) : E.valW(s, p));
  const met = (s, c) => (s.cal || []).filter((m) => m.id === c && m.sc);
  function over(s, c) {
    const f = FX[c] || {}, L = squad(s, c).slice().sort((a, b) => r9(s, c, b) - r9(s, c, a)), me = c === s.club, LF = E.clubLife(s, c), M = met(s, c), w = (r) => M.filter((m) => m.res === r).length;
    const own = (s.cal || []).slice(-5).map((m) => [m.id, 1, m.sc[0], m.sc[1]]), F = me ? own : (LF && LF.f) || [], co = me ? '' : E.coachOf(s, c), cf = co && typeof COACH_FACES !== 'undefined' && COACH_FACES[co], fact = [me ? 0 : ['Тренер', cf ? `<span class="co68">${coF(co, 72)}<span>${esc(co)}</span></span>` : esc(co)], ['Играет', `${{ p: 'прессинг', k: 'контроль мяча', c: 'контратаки' }[E.usual(c)]}, ${me ? s.fm : E.fmOf(s, c)}`], f.t && ['Город', f.t], f.y && ['Основан', f.y], f.st && ['Стадион', `${esc(f.st)}${f.n ? `<small>${num(f.n)} ${pl(f.n, 'место', 'места', 'мест')}</small>` : ''}`], ['Болельщики', fansT(E.fansC(s, c))]].filter(Boolean);
    return `<section class="st33">${L.slice(0, 3).map((p) => `<button data-a="${open(s, c, p)}">${face(p, 104, shirt(p, 92, c))}<b>${esc(sur(p.t))}</b><small>${pos(p)}</small><em>${me ? p.r : rt9(s, p)}</em></button>`).join('')}</section>
      ${F.length ? `${h3('Последние матчи')}<section class="fm33">${F.map(([id, hm, x, y]) => `<button data-a="sheet:club:${esc(id)}" class="${x > y ? 'w' : x === y ? 'd' : 'l'}">${crest(id, 38)}<b>${x}:${y}</b></button>`).join('')}</section>` : ''}
      ${h3('О клубе')}<section class="fc33">${fact.map(([a, b]) => `<p><span>${a}</span><b>${b}</b></p>`).join('')}</section>
      ${!me && M.length ? `${h3('Встречи с нами')}<section class="mt33"><span class="g"><b>${w('w')}</b><small>${pl(w('w'), 'победа', 'победы', 'побед')}</small></span><span><b>${w('d')}</b><small>${pl(w('d'), 'ничья', 'ничьи', 'ничьих')}</small></span><span class="r"><b>${w('l')}</b><small>${pl(w('l'), 'поражение', 'поражения', 'поражений')}</small></span></section>` : ''}`;
  }
  function list(s, c) {
    const L = squad(s, c); return [['GK', 'Вратари'], ['DF', 'Защитники'], ['MF', 'Полузащитники'], ['FW', 'Нападающие']].map(([k, t]) => { const G = L.filter((p) => p.p === k).sort((a, b) => r9(s, c, b) - r9(s, c, a)); return !G.length ? '' : `${h3(t)}<section class="pl33">${G.map((p) => `<button data-a="${open(s, c, p)}">${face(p, 64, shirt(p, 56, c))}<span><b>${esc(sur(p.t))}</b><small>${pos(p)} · ${((a) => `${a} ${pl(a, 'год', 'года', 'лет')}`)(E.ageOf(s, p))}</small><em class="ro67">${bestRo(p)}</em></span><i><b>${c === s.club ? p.r : rt9(s, p)}</b><small>${c === s.club || E.seen9(s, p) ? money($9(s, c, p)) : $S(s, p.k)}</small></i></button>`).join('')}</section>`; }).join('');
  }
  // молодёжь клуба: кто с командой, кого отдали в аренду и кого взяли
  function kidsV(s, c) {
    const ag = (p) => { const a = E.ageOf(s, p); return `${a} ${pl(a, 'год', 'года', 'лет')}`; }, R = E.rents(s), Y = squad(s, c).filter((p) => E.ageOf(s, p) < 22), by9 = (a, b) => E.nowR(s, b) - E.nowR(s, a), out = [...R].filter(([k, o]) => o === c && E.rentOf(s, k)).map(([k]) => E.W.P.get(k)).filter(Boolean).sort(by9);
    const row = (p, to) => { const w = E.rentOf(s, p.k), sp = E.seeP(s, p); return `<button data-a="sheet:mk:${esc(p.k)}">${face(p, 64, shirt(p, 56, to || c))}<span><b>${esc(sur(p.t))}</b><small>${pos(p)} · ${ag(p)}</small>${to ? `<small class="ln45">${crest(to, 20)}<u>${esc(to)}</u></small>` : w ? `<small class="ln45">из ${crest(w, 20)}<u>${esc(w)}</u></small>` : ''}</span><i><b>${rt9(s, p)}</b><small>${sp ? `до ${sp[0] === sp[1] ? sp[1] : `${sp[0]}–${sp[1]}`}` : ''}</small></i></button>`; }, sec = (t, L, f) => (L.length ? `${h3(t, `<small>${L.length}</small>`)}<section class="pl33">${L.map(f).join('')}</section>` : '');
    const A = Y.filter((p) => E.ageOf(s, p) < 19).sort(by9), B = Y.filter((p) => E.ageOf(s, p) > 18).sort(by9); return `${sec('19–21 год', B, (p) => row(p))}${sec('Академия, до 18 лет', A, (p) => row(p))}${sec('В аренде до лета', out, (p) => row(p, E.clubOf(s, p.k)))}${Y.length || out.length ? '<p class="ck-p c">Рейтинг и потолок узнаем, если отправить скаута: нажми на игрока</p>' : em('Молодых игроков сейчас нет')}`;
  }
  const deals = (s, c) => movesC(E.clubMoves(s, c), c);
  function cups(s, c) {
    const w = E.W.C.get(c) || {}, l = w.lg, K = [['lch', 'Лига чемпионов'], ['le', 'Лига Европы'], ['lk', 'Лига конференций'], ...(l ? [['ch:' + l, 'Чемпионат'], ['cu:' + l, 'Кубок страны'], ['su:' + l, 'Суперкубок']] : [])], T = K.map(([k, t]) => [t, H.hist(s, k).filter((x) => x[1] === c).map((x) => x[0])]).filter((x) => x[1].length);
    const B = ((s.ar && s.ar.b) || []).filter((x) => x[1][0] && x[1][0][2] === c).map((x) => [2026 + x[0], x[1][0][1]]).concat(H.REAL.filter((x) => x[2] === c)).sort((a, b) => b[0] - a[0]);
    return `${T.length ? `${h3('За твою карьеру')}<section class="tr33">${T.map(([t, Y]) => `<p>${I('league')}<span><b>${t}</b><small>${Y.map(yr).join(', ')}</small></span><strong>${Y.length}</strong></p>`).join('')}</section>` : em('Первые трофеи появятся здесь в конце сезона')}${B.length ? `${h3('Золотой мяч')}<section class="tr33">${B.map(([y, t]) => `<p><i>${y}</i><span><b>${esc(t)}</b></span></p>`).join('')}</section>` : ''}`;
  }
  function view(c) {
    const s = S(), w = E.W.C.get(c); if (!w) return ''; const sh = C.sheet(), t = sh.y || '', me = c === s.club, L = squad(s, c), LF = E.clubLife(s, c), v = me ? E.power(s).all : E.strength(s, c), d = v - Math.round(w.s0), [a, b] = cols(c), sum = L.reduce((x, p) => x + $9(s, c, p), 0), age = L.length ? L.reduce((x, p) => x + E.ageOf(s, p), 0) / L.length : 0;
    const place = me ? E.table(s).findIndex((x) => x[0] === c || x.id === c) + 1 : LF ? LF.p : 0;
    return `<div class="cp33" style="--a:${a};--b:${b}"><header><span class="wm33" aria-hidden="true">${crest(c, 250)}</span>${crest(c, 92)}<div><h2 style="--l:${Math.max(...c.split(/[ -]/).map((x) => x.length))}">${esc(c)}</h2><p>${w.lg ? flag(w.lg) : ''}<span>${lgN(c)}${place ? `, ${place}-е место` : ''}</span></p>${rep(c, 19)}</div></header>
      <section class="nm33"><span><b>${v}${s.season > 1 && d ? `<i class="${d > 0 ? 'g' : 'r'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</i>` : ''}</b><small>сила</small></span><span><b>${money(sum)}</b><small>цена состава</small></span><span><b>${age.toFixed(1).replace('.', ',')}</b><small>средний возраст</small></span></section>
      <nav class="tb33">${TABS.filter((x) => !me || (x[0] !== 't' && x[0] !== 'y')).map(([k, n]) => `<button class="${t === k ? 'on' : ''}" data-a="cly:${k}">${n}</button>`).join('')}</nav><div class="bd33">${t === 't' ? teamV(s, c) : t === 'l' ? list(s, c) : t === 'y' ? kidsV(s, c) : t === 'h' ? deals(s, c) : t === 'c' ? cups(s, c) : over(s, c)}</div></div>`;
  }
  return { view };
};
