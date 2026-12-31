// Карьера: топ-клуб приходит за нашим талантом. Игрок просится уйти, тренер решает: удержать зарплатой, пообещать, торговаться или отказать.
// s.oh = { i игрок, c клуб, st 'eye' | 'ask', $ предложение, n круг, u что уже пробовали, w игрок упёрся, t когда, s сезон }. Обещание лежит у игрока: p.hvw = { k, s }.
'use strict';
const CareerHunt = ((E) => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), sn = (p) => E.sn(p.t), now = (s) => s.cnt.gm || 0, s0 = (c) => (E.W.C.get(c) || { s0: 60 }).s0;
  const cur = (s) => { const x = s.oh, p = x && !s.nat && E.by(s, x.i); return p && !p.ln && !p.lo && !E.leaving(s, p.i) && x.s === s.season ? x : null; }, live = (s) => { const x = cur(s); return x && x.st === 'ask' ? x : null; };
  const mine = (s) => E.bids(s).find((b) => b.hu), drop = (s) => E.setBids(s, E.bids(s).filter((b) => !b.hu)), end = (s) => { drop(s); delete s.oh; s.ohn = { ...(s.ohn || {}), l: now(s) }; };
  // за кем пойдут: молодой с большим потолком или тот, кто уже перерос нашу лигу
  function pick(s, r) {
    const B = E.W.C.get(s.club).s0, L = s.sq.filter((p) => !p.ln && !p.lo && E.mayGo(s, p) && E.ageOf(s, p) <= 26 && p.pt >= 66 && (p.pt >= B + 6 || p.r >= B + 2) && !(s.ohn && s.ohn.s === s.season && s.ohn.i === p.i) && (p.gm > 3 || s.season > 1)).map((p) => [(p.pt - B) * 0.5 + (p.r - B) * 0.4 + (p.g + p.a * 0.6) * 0.25 + (p.lr || 6.5) + (p.ns ? -3 : 0) + r() * 4, p]).sort((a, b) => b[0] - a[0]);
    for (const [, p] of L.slice(0, 4)) { const v = E.valM(s, p), C = E.W.A.filter((c) => c !== s.club && !E.noGo(s, p, s.club, c) && s0(c) >= Math.max(B + 4, p.r - 3) && s0(c) <= Math.max(p.pt + 3, p.r + 8) && E.purse(s, c) >= v * 0.95); if (C.length) return { p, c: C[Math.floor(r() * C.length)] }; } return null;
  }
  // деньги под него клуб отложил, когда начал следить: даже если потратился на других, меньше 90% цены не предложит
  const price = (s, p, c, k) => E.nice(Math.max(Math.min(E.purse(s, c), E.valM(s, p) * k), E.valM(s, p) * 0.9)), heal = (s, x) => { const p = x && x.st === 'ask' && E.by(s, x.i), b = p && mine(s); if (b && x.$ < E.valM(s, p) * 0.6) { x.$ = b.$ = price(s, p, x.c, 1); delete b.top; } };
  function put(s, x) { drop(s); E.setBids(s, [...E.bids(s), { i: x.i, c: x.c, $: x.$, n: s.step, hu: 1 }]); }
  function ask(s, x, r) { const p = E.by(s, x.i); x.st = 'ask'; x.n = (x.n || 0) + 1; x.t = now(s); x.$ = x.$ ? E.nice(Math.max(x.$ * 1.05, price(s, p, x.c, 1), Math.min(E.purse(s, x.c), x.$ * (1.12 + r() * 0.12)))) : price(s, p, x.c, 0.98 + r() * 0.16); delete x.seen; put(s, x); if (x.n < 2) p.h = cl(p.h - 6, 0, 100); E.tell(s, 'market', x.n > 1 ? `${x.c} вернулся с новой суммой: ${E.mon(x.$)}. Нужен всё тот же ${sn(p)}.` : `${x.c} предлагает ${E.mon(x.$)}. ${sn(p)} просит отпустить его.`, p.i); }
  function start(s, p, c, w) { s.oh = { i: p.i, c, st: 'eye', $: 0, n: 0, u: [], t: now(s), s: s.season, ...(w ? { w: 1, bad: 1 } : {}) }; const n = s.ohn && s.ohn.s === s.season ? s.ohn.n : 0; s.ohn = { s: s.season, n: n + 1, l: now(s), i: p.i }; E.tell(s, 'market', w ? `${sn(p)} помнит невыполненное обещание. За ним уже следит ${c}.` : `${c} следит за твоим игроком: ${sn(p)}. Скауты были на последнем матче.`, p.i); }
  // после каждого матча
  function day(s, r = Math.random) {
    if (s.nat) return; if (s.oh && !cur(s)) { drop(s); delete s.oh; } const x = s.oh, left = E.tours(s) - s.step;
    if (x) {
      const p = E.by(s, x.i), b = mine(s); if (x.st === 'eye') { if (now(s) - x.t >= 1 && r() < 0.65) ask(s, x, r); return; }
      if (x.no) { if (now(s) - x.t < 2) return; if (x.no > 1 || r() < 0.35) { E.tell(s, 'market', `${x.c} больше не ждёт и ищет другого. ${sn(p)} остаётся, но обиделся.`, p.i); return end(s); } delete x.keep; x.u = x.u.filter((k) => k !== 'pay'); return ask(s, x, r); }
      if (!b) return refuse(s, 1); b.n = s.step; if (now(s) - x.t >= 5 || left < 1) { p.h = cl(p.h - 10, 0, 100); E.tell(s, 'market', `Ты так и не ответил. ${x.c} ушёл ни с чем, ${sn(p)} расстроен.`, p.i); end(s); } return;
    }
    if (left < 4 || E.chOn(s)) return; const N = s.ohn && s.ohn.s === s.season ? s.ohn : { n: 0, l: -99 }, bad = s.sq.find((p) => p.hbr && p.hbr <= s.season && E.mayGo(s, p) && !p.ln && !p.lo);
    if (bad) { const v = E.valM(s, bad), C = E.W.A.filter((c) => c !== s.club && !E.noGo(s, bad, s.club, c) && s0(c) >= s0(s.club) && s0(c) <= Math.max(bad.pt, bad.r) + 8 && E.purse(s, c) >= v * 0.8); delete bad.ob; if (C.length) return start(s, bad, C[Math.floor(r() * C.length)], 1); }
    if (N.n > 1 || (N.n && now(s) - N.l < 8) || s.step < 3 || r() > (E.open(s) ? 0.16 : 0.09)) return; const q = pick(s, r); if (q) start(s, q.p, q.c);
  }
  // ---------- чем удержать ----------
  const wage = (s, p) => { const x = s.oh, w = E.wageOf(s, p), g = cl(s0(x.c) - s0(s.club), 0, 20); return Math.round(Math.max(E.renewW(s, p) * (1.7 + g * 0.05), w * 1.2) * 10) / 10; };
  function vows(s) { const nx = s.step > E.tours(s) * 0.7 ? 1 : 0, y = s.season + nx; return [E.dv(s) === 2 ? ['up', 'Выйти в высшую лигу', 0.24] : ['eu', 'Попасть в еврокубок', E.euOf(s, s.club) ? 0.1 : 0.17], ['cup', 'Выиграть трофей', 0.27]].map(([k, t, v]) => ({ k, t: t, w: nx ? 'в следующем сезоне' : 'в этом сезоне', v, y })); }
  // насколько он готов остаться: разрыв в силе клубов, настроение, Лига чемпионов у нас и всё, что ты уже предложил
  function odds(s, k) {
    const x = s.oh, p = E.by(s, x.i), g = cl(s0(x.c) - s0(s.club), 0, 22), V = Object.fromEntries(vows(s).map((v) => [v.k, v.v])), add = (q) => (q === 'pay' ? 0.27 : V[q] || 0);
    return cl(0.24 + (p.h - 55) * 0.005 - g * 0.021 + (E.euOf(s, s.club) === 'lch' ? 0.12 : 0) + (E.place(s) <= 2 ? 0.05 : 0) - (x.n - 1) * 0.06 - (x.bad ? 0.25 : 0) + add(k) + x.u.filter((q) => q !== k).reduce((a, q) => a + add(q) * 0.5, 0), 0.04, 0.92);
  }
  const word = (v) => (v > 0.66 ? ['Скорее да', 'g'] : v > 0.42 ? ['Может быть', 'y'] : v > 0.2 ? ['Вряд ли', 'o'] : ['Почти нет', 'r']);
  const can = (s, k) => { const x = live(s), p = x && E.by(s, x.i); return !x || x.no || x.u.includes(k) ? 'уже пробовал' : k === 'pay' ? (E.fitW(s, p, wage(s, p)) ? '' : 'нет бюджета') : x.u.some((q) => q !== 'pay') ? 'уже обещал' : x.bad ? 'не поверит' : ''; };
  function keep(s, k, r = Math.random) {
    const x = live(s); if (!x || can(s, k)) return null; const p = E.by(s, x.i), ok = r() < odds(s, k), v = vows(s).find((q) => q.k === k); x.u.push(k); if (!ok) { x.w = x.u.length; return { ok: 0, k }; }
    const all = x.u.slice(), res = { ok: 1, k, p, c: x.c }; if (all.includes('pay') && E.fitW(s, p, wage(s, p))) { p.wg = wage(s, p); res.w = p.wg; } const o = v || vows(s).find((q) => all.includes(q.k)); if (o) { p.hvw = { k: o.k, s: o.y }; res.o = o; } p.c = Math.max(p.c, s.season) + 1; p.h = cl(p.h + 14, 0, 100);
    E.tell(s, 'mood', `${sn(p)} остаётся с нами! ${x.c} получил отказ.${o ? ` Ты обещал ему: ${o.t.toLowerCase()} ${o.w}.` : ''}`, p.i); end(s); return res;
  }
  function refuse(s, quiet) { const x = live(s); if (!x || x.no) return null; const p = E.by(s, x.i); x.r9 = (x.r9 || 0) + 1; x.no = x.r9; x.t = now(s); drop(s); p.h = cl(p.h - 18, 0, 100); if (!quiet) E.tell(s, 'mood', `Ты отказал клубу ${x.c}. ${sn(p)} расстроен и молчит на тренировках.`, p.i); return { p, c: x.c }; }
  const OW = { cup: 'выиграть трофей', eu: 'попасть в еврокубок', up: 'выйти в высшую лигу' };
  // лето: слово держим или нет. m — итоги сезона, номер сезона ещё старый
  function year(s, m) {
    s.sq.forEach((p) => { const o = p.hvw; if (!o || o.s > s.season) return; delete p.hvw; const ok = o.k === 'cup' ? s.cups.some((c) => c[1] === s.season && c[2] === s.club) : o.k === 'up' ? m.up : !!m.eu; p.h = cl(p.h + (ok ? 18 : -35), 0, 100); if (!ok) p.hbr = s.season + 1; E.tell(s, 'mood', ok ? `Обещание выполнено: ${OW[o.k]}. ${sn(p)} верит тебе и никуда не собирается.` : `Обещание не выполнено: ${OW[o.k]}. ${sn(p)} не забудет и захочет уйти.`, p.i); }); drop(s); delete s.oh;
  }
  E.hunts({ day, year });
  return { heal, cur, live, day, year, start, ask, keep, refuse, can, odds, word, wage, vows, mine, pick, end, OW };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerHunt;

const CareerHuntUI = (C) => {
  const E = CareerEng, H = CareerHunt, { S, esc, sur, money, wm, face, ph28, crest, btn, I, cols, pos, yrs } = C;
  const SAY = [(c) => `Тренер, такой клуб может больше не позвать. ${c} ждёт меня. Отпустите?`, (c) => `Я благодарен за всё. Но ${c}, это моя мечта с детства.`, (c) => `Поймите меня правильно. ${c}, это другой уровень, и я готов.`, (c) => `Агент говорит, что в клубе ${c} мне уже готовят место. Что скажете?`];
  const NO = ['Спасибо, но я всё ещё хочу уйти.', 'Дело не только в этом. Я хочу расти.', 'Приятно слышать. Но решение я почти принял.'], BAD = 'Вы уже обещали. Я больше не верю словам.';
  const q9 = (s, x, L) => L[(E.hash(`${s.seed}.${x.i}.${x.c}`) >>> 3) % L.length];
  function view(sh) {
    const s = S(), x = H.live(s), r = sh.r;
    if (r && r.ok) { const p = r.p; return `<div class="hn37 ok" style="--a:${cols(s.club)[0]}">${top(p, s.club, 'Он остаётся')}<p class="q">«Ладно, тренер. Убедили. Остаюсь.»</p><section class="gv">${r.w ? `<span><small>Новая зарплата</small><b>${wm(r.w)} в неделю</b></span>` : ''}${r.o ? `<span><small>Ты обещал ${r.o.w}</small><b>${r.o.t}</b></span>` : ''}</section>${r.o ? '<p class="nt">Не выполнишь, он вспомнит это летом</p>' : ''}${btn('close', 'Отлично', 'go big')}</div>`; }
    if (!x) return ''; H.heal(s, x); const p = E.by(s, x.i), idx = E.bids(s).findIndex((b) => b.hu), b = E.bids(s)[idx]; if (!p) return '';
    if (x.no) return `<div class="hn37" style="--a:${cols(x.c)[0]}">${top(p, x.c, 'Ты отказал')}<p class="q">«Понял вас, тренер.»</p><p class="nt">Настроение упало. ${esc(x.c)} может вернуться с новой суммой</p>${btn('close', 'Понятно', 'go big')}</div>`;
    const V = H.vows(s), row = (k, ic, t, d) => { const no = H.can(s, k), [w, c] = H.word(H.odds(s, k)), us = x.u.includes(k); return `<button data-a="hnk:${k}" ${no ? 'disabled' : ''} class="${us ? 'us' : ''}">${I(ic)}<span><b>${t}</b><small>${d}</small></span><em class="${no ? '' : c}">${us ? 'Не помогло' : no ? no.replace(/^./, (q) => q.toUpperCase()) : w}</em></button>`; }, wv = H.wage(s, p);
    return `<div class="hn37" style="--a:${cols(x.c)[0]}">${top(p, x.c, `Хочет в клуб ${esc(x.c)}`)}<p class="q ${sh.r ? 'pop' : ''}">«${x.u.length ? q9(s, { ...x, i: x.i + x.u.length }, NO) : x.bad ? BAD : q9(s, x, SAY)(esc(x.c))}»</p>
      <section class="of"><span><small>Клуб заплатит нам</small><b>${money(b ? b.$ : x.$)}</b></span><span><small>Рынок</small><b>${money(E.valM(s, p))}</b></span><span><small>Настроение</small><b class="${p.h < 40 ? 'r' : ''}">${Math.round(p.h)}%</b></span></section>
      <h3>Уговорить остаться</h3><section class="op">${row('pay', 'bag', `Зарплата ${wm(wv)}`, `в неделю, сейчас ${wm(E.wageOf(s, p))}`)}${V.map((v) => row(v.k, v.k === 'cup' ? 'league' : 'star', v.t, `обещание ${v.w}`)).join('')}</section>
      <div class="two">${idx >= 0 ? btn(`sheet:bid:${idx}`, 'Торговаться', 'go') : ''}${btn('hnn', 'Отказать клубу', 'dim')}</div><p class="nt">Откажешь без уговоров, и он сильно расстроится</p></div>`;
  }
  const top = (p, c, t) => `<header><i>${crest(c, 220)}</i>${ph28(p) ? `<img src="${ph28(p)}" alt="">` : face(p, 180, '')}<span><b class="rt">${p.r}</b><small>${pos(p)}${E.ageOf(S(), p)} ${yrs(E.ageOf(S(), p))}</small><h2>${esc(sur(p.t))}</h2><strong>${t}</strong></span></header>`;
  // строка на главной и во входящих
  function row(s) { const x = H.live(s), p = x && !x.no && E.by(s, x.i); return p ? `<button class="hr37" data-a="sheet:hunt" style="--a:${cols(x.c)[0]}">${face(p, 54, '')}<span><b>${esc(sur(p.t))} просится уйти</b><small>${esc(x.c)} даёт ${money((H.mine(s) || x).$)}</small></span>${crest(x.c, 38)}</button>` : ''; }
  return { view, row, wait: (s) => { const x = H.live(s); return !!x && !x.no; } };
};
