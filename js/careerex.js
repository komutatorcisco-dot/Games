// Судьбы бывших: где теперь те, кого мы продали или отпустили. Правила сверху (tests/career-ex.test.js), экран ниже.
// s.xr = { ключ: [рейтинг при уходе, матчей у нас, голов у нас, голов нам] }, s.xt — когда писали, s.xb = { k, s } — готов вернуться за меньшую зарплату.
'use strict';
const CareerEx = ((E) => {
  const sn = (t) => E.sn(t), now = (s) => s.cnt.gm || 0, pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
  const stat = (s, k) => E.statOf(s, k).reduce((q, [, x]) => [q[0] + x.gm, q[1] + x.g, q[2] + x.a, q[3] + x.v * x.gm], [0, 0, 0, 0]);
  // список: последняя сделка по каждому, кто ушёл из клуба и сейчас не у нас. Старые карьеры собираются из журнала переходов
  function list(s) {
    if (s.nat) return []; const seen = new Set(), out = [];
    E.thOf(s).forEach((x) => {
      if (!x[7] || x[6] === 'l' || seen.has(x[0])) return; seen.add(x[0]); const w = E.W.P.get(x[0]); if (!w || x[2] !== s.club || s.sq.some((p) => p.k === x[0])) return; const c = E.clubOf(s, x[0]) || ''; if (c === s.club) return;
      const z = (s.xr || {})[x[0]], r = E.nowR(s, w); out.push({ k: x[0], w, t: w.t, c, r, r0: z ? z[0] : null, gm: z ? z[1] : 0, g: z ? z[2] : 0, us: (z && z[3]) || 0, $: x[4], s: x[5], a: E.ageOf(s, w) });
    }); return out.sort((a, b) => !!b.c - !!a.c || b.r - a.r);
  }
  const by = (s, k) => list(s).find((x) => x.k === k) || null;
  // ---------- письма ----------
  const T = {
    shine: ['Тренер, у меня {st}. То, чему ты научил, работает.', '{st} за сезон! Спасибо, что тогда верил в меня.', 'Здесь меня хвалят каждый день, а я вспоминаю твои тренировки. Уже {st}.'],
    up: ['Когда я уходил, рейтинг был {r0}, теперь {r}. Без тебя этого бы не было.', 'Говорят, я сильно вырос. Я отвечаю: начинал у правильного тренера.'],
    bench: ['Сижу в запасе и жду шанса. Скучаю по нашей раздевалке.', 'Здесь почти не играю. У тебя хотя бы было понятно, что делать.'],
    meet: ['Скоро играем друг против друга. Пощады не жди, тренер!', 'Готовься: я знаю все ваши угловые. Увидимся на поле.', 'Скоро наш матч. Если забью, праздновать не буду. Почти.'],
    home: ['Смотрел ваш последний матч. Привет ребятам!', 'Как там клуб? Я до сих пор ищу ваш результат первым.', 'Нашёл дома старую футболку. Хорошее было время.'],
    top: ['Помнишь, как ты поставил меня в основу? Без этого я бы здесь не оказался.', 'Здесь совсем другой уровень. Но первый большой шаг я сделал у тебя.'],
    back: ['Если будет место, я бы вернулся. На большую зарплату не претендую.', 'Хочу домой. Позовёшь, соглашусь на меньшее.'],
  };
  const s0 = (c) => (E.W.C.get(c) || { s0: 60 }).s0;
  function topics(s, x) {
    const q = stat(s, x.k), v = q[0] ? q[3] / q[0] : 0, n = E.next(s), out = [], st = q[1] >= 5 ? `${q[1]} ${pl(q[1], 'гол', 'гола', 'голов')}` : q[2] >= 5 ? `${q[2]} ${pl(q[2], 'передача', 'передачи', 'передач')}` : '';
    if (n && n.id === x.c) out.push(['meet', 9]); if (st && v >= 7) out.push(['shine', 4, st]); if (x.r0 !== null && x.r >= x.r0 + 3) out.push(['up', 3]); if (s0(x.c) >= s0(s.club) + 5) out.push(['top', 1.5]);
    const idle = s.step > 9 && q[0] < s.step * 0.35; if (idle) out.push(['bench', 2]); if ((idle || x.a >= 30) && !(s.xb && s.season - s.xb.s < 2) && x.r <= E.power(s).all + 6 && E.mayGo) out.push(['back', 1.6]); out.push(['home', 1]); return out;
  }
  function write(s, r = Math.random) {
    const L = list(s).filter((x) => x.c && !((s.xw || []).includes(x.k))); if (!L.length) return null; const n = E.next(s), x = L.find((q) => n && n.id === q.c) || L[Math.floor(r() * Math.min(L.length, 12))], P = topics(s, x); let u = r() * P.reduce((a, q) => a + q[1], 0); const p = P.find((q) => (u -= q[1]) <= 0) || P[0], A = T[p[0]].filter((_, i) => !(s.xl || []).includes(p[0] + i)), B = A.length ? A : T[p[0]];
    const m0 = B[Math.floor(r() * B.length)]; s.xl = [...(s.xl || []), p[0] + T[p[0]].indexOf(m0)].slice(-8); /* одни и те же слова подряд не повторяем */ const m = m0.replace('{st}', p[2] || '').replace('{r0}', x.r0).replace('{r}', x.r).replace('{c}', x.c).replace(/^./, (c) => c.toUpperCase()); s.xt = now(s); s.xw = [...(s.xw || []), x.k].slice(-Math.min(6, Math.max(1, L.length - 1))); if (L.length < 2) s.xw = []; if (p[0] === 'back') s.xb = { k: x.k, s: s.season };
    E.tell(s, 'ex', `${sn(x.t)} пишет: «${m}»`, 0, [x.k, '', x.c]); return { k: x.k, m: p[0] };
  }
  // после матча: бывший забил нам — новость и счёт его голов нам; иначе раз в несколько матчей кто-то пишет
  function match(s) {
    const l = s.last; if (s.nat || !l) return; delete l.ex; const G = (l.op || []).filter((x) => x[0] && x[4]), M = G.length ? new Set(list(s).map((x) => x.k)) : 0, H = G.filter((x) => M.has(x[0])).map((x) => [x[0], x[4], x[1]]);
    if (H.length) { l.ex = H.map((x) => x.slice(0, 2)); H.forEach(([k, n]) => { const X = s.xr = s.xr || {}, z = X[k] = X[k] || [null, 0, 0]; z[3] = (z[3] || 0) + n; }); const [k, n, t] = H[0], won = l.res === 'w'; E.tell(s, 'ex', `${sn(t)} забил нам${n > 1 ? ` ${n} ${pl(n, 'гол', 'гола', 'голов')}` : ''}: ${l.sc.join(':')}. ${won ? 'После матча он подошёл и пожал тебе руку.' : z9(k, s)}`, 0, [k, '', l.id]); s.xt = now(s); return; }
    const w = now(s) - (s.xt === undefined ? -9 : s.xt), n = E.next(s); if (w < 5) return; if (Math.random() < (n && list(s).some((x) => x.c === n.id) ? 0.7 : 0.22)) write(s);
  }
  const z9 = (k, s) => (E.hash(k + now(s)) % 2 ? 'Праздновать не стал, но болельщикам от этого не легче.' : 'Трибуны проводили его свистом, а кто-то хлопал.');
  E.arcs9({ match, year: () => {} });
  return { list, by, stat, topics, write, match, T, pl };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));

const CareerExUI = (C) => {
  const F = CareerEx, { esc, sur, pl, money, face, shirt, crest, h3, bn28 } = C; let n9 = 20;
  const line = (s, x) => { const q = F.stat(s, x.k); return q[0] ? [q[1] && `${q[1]} ${pl(q[1], 'гол', 'гола', 'голов')}`, `${q[0]} ${pl(q[0], 'матч', 'матча', 'матчей')}`].filter(Boolean).join(', ') : x.a > 37 ? 'завершает карьеру' : ''; };
  const row = (s, x) => { const d = x.r0 === null ? 0 : x.r - x.r0, i = line(s, x); return `<button class="ex41" data-a="sheet:mk:${esc(x.k)}">${face(x.w, 52, shirt(x.w, 48, x.c || s.club))}<span><b>${esc(sur(x.t))}</b><small>${x.c ? `${crest(x.c, 18)}${esc(x.c)}` : 'Без клуба'}</small><small>${x.us ? `забил нам: ${x.us}` : i || `ушёл в ${2025 + x.s}/${String(2026 + x.s).slice(2)}`}</small></span><em><strong>${x.r}</strong>${d ? `<i class="${d > 0 ? 'u' : 'd'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</i>` : ''}</em></button>`; };
  function view(s) {
    const L = F.list(s); if (!L.length) return '<p class="ck-em">Здесь будут те, кто ушёл из клуба: где играют и как выросли</p>'; const up = L.filter((x) => x.c && x.r0 !== null && x.r - x.r0 > 1).sort((a, b) => b.r - b.r0 - a.r + a.r0)[0], top = up || L[0];
    return `${top.c ? bn28(top.w, { c: top.c, n: top.t, act: `sheet:mk:${esc(top.k)}`, k: up ? 'Вырос больше всех после нас' : 'Самый сильный из ушедших', v: up ? `+${up.r - up.r0}` : top.r, u: up ? `теперь ${up.r}` : 'рейтинг' }) : ''}${h3('Где они сейчас', `<small>${L.length}</small>`)}<section class="ck-hl10">${L.slice(0, n9).map((x) => row(s, x)).join('')}</section>${L.length > n9 ? C.btn('exn', 'Показать ещё', 'dim') : ''}`;
  }
  // после матча: кто из бывших забил
  const hit = (s) => { const l = s.last; return !l || !l.ex ? '' : `<section class="ck-hl10">${l.ex.map(([k, n]) => { const w = CareerEng.W.P.get(k); return w ? `<button class="ex41" data-a="sheet:mk:${esc(k)}">${face(w, 52, shirt(w, 48, l.id))}<span><b>${esc(sur(w.t))}</b><small>Наш бывший забил нам${n > 1 ? `: ${n}` : ''}</small></span>${crest(l.id, 34)}</button>` : ''; }).join('')}</section>`; };
  return { view, hit, more: () => { n9 += 30; } };
};
if (typeof module !== 'undefined') module.exports = CareerEx;
