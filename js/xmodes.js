// Режимы на матче 11 на 11 (29.12): новые виды драфта, «Перепиши историю», серия пенальти, матчи глав истории.
// Один экран поверх игры; правила — js/xdraft/run.js, матчи — js/match11.js, данные — js/data/greatgames.js.
// Сохранение: Store.d.xm9 = { run, best: {вид: побед подряд}, duel: [победы, поражения], gg: {матч: звёзды}, pen: {n, best}, st: {глава: 1} }. wl — викенд-лига. Награды — js/modepay.js.
'use strict';
const XModes = (() => {
  let el = null, view = null, arg = null, pick = -1, lgTmp = '', busy = 0;
  const S = () => { const d = Store.d; if (!d.xm9 || typeof d.xm9 !== 'object') d.xm9 = {}; const s = d.xm9; ['best', 'gg', 'st'].forEach((k) => { s[k] = s[k] || {}; }); s.duel = s.duel || [0, 0]; s.pen = s.pen || { n: 0, best: 0 }; return s; };
  const R = () => S().run, V = XRun.VARS, rnd = Math.random, seed = () => (Math.random() * 1e9) >>> 0, P = (n) => XDraft.P(n), F = (f) => XD.FORMATIONS[f].slots;
  const pl = (n, a, b, c) => { const x = n % 100, y = x % 10; return `${n} ${x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c}`; }, wins = (n) => pl(n, 'победа', 'победы', 'побед');
  const sur = (p) => { const w = String(typeof ruName === 'function' ? ruName(p.name) : p.name).split(' '); return w.length > 1 ? w.slice(1).join(' ') : w[0]; };
  const crest = (c, w = 40) => (CRESTS[c] ? `<img src="img/clubs/${CRESTS[c]}" alt="" style="width:${w}px;height:${w}px;object-fit:contain">` : ''), badge = (t, w = 44) => (t.club ? crest(t.club, w) : `<i class="x9-em" style="font-size:${Math.round(w * 0.8)}px">${t.emo || '⭐'}</i>`);
  const card = (p, w, pos) => Cards.html({ ...(Cards.get(p.name) || {}), key: p.name, name: p.name, r: p.r, st: p.st, pos: XD.RU[pos || p.pos[0]], club: p.club, lg: p.lg, nat: p.nat, flag: p.flag, face: p.face, icon: !!p.icon, rar: p.icon ? 'legend' : p.r >= 78 ? 'gold' : p.r >= 73 ? 'silver' : 'bronze' }, { w });
  const faceOf = (p) => (p.face ? `<img src="${FreshFaces.on() ? FreshFaces.url(p.face, 120) : faceSrc(p.face)}" alt="" loading="lazy">` : '');
  const b = (a, t, c = '') => `<button class="x9-b ${c}" data-x9="${a}">${t}</button>`, stars = (n) => `<span class="x9-st" aria-label="${n} из 3">${[1, 2, 3].map((k) => `<i class="${k <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  const mini = (f) => `<span class="x9-mini">${F(f).map((s) => `<i style="left:${s.x}%;top:${s.y}%"></i>`).join('')}</span>`;

  // ---------- экран ----------
  function open(v, a) {
    if (!el) { el = document.createElement('div'); el.className = 'xm9'; document.body.appendChild(el); el.addEventListener('click', click); document.body.classList.add('xm9-on'); }
    el.hidden = false; try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ }
    el.innerHTML = '<main><p class="x9-p">Загружаем игроков</p></main>'; view = 'load';
    return Squad.loadPos().then(() => { if (!el) return; XDraft.pool(); go(v, a); if (typeof Track !== 'undefined' && Track.mark) { const T = { draft: a && V[a] ? `Драфт: ${V[a].t}` : 'Драфт', hist: 'Перепиши историю', pen: 'Серия пенальти', story: 'Матч главы', week: 'Викенд-лига' }[v]; if (T) Track.mark(`xm:${v === 'draft' && V[a] ? a : v}`, T); } })
      .catch(() => { if (el) el.innerHTML = `<main><p class="x9-p">Не получилось загрузить игроков. Проверь интернет.</p>${b('close', 'Закрыть')}</main>`; });
  }
  function close() { if (!el) return; if (typeof Online !== 'undefined' && Online.setActivity) Online.setActivity('hub'); el.remove(); el = null; view = null; document.body.classList.remove('xm9-on'); try { if (typeof TG !== 'undefined' && TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } if (typeof FCM !== 'undefined' && Screens.current === 'hub' && FCM.render) FCM.render(); else if (Screens.current === 'xdraft') XDraft.render(true); }
  function back() { if (!el || el.hidden) return false; if (view === 'game' || (view === 'res' && arg.to === 'hist')) go('hist'); else if (view === 'res' && arg.to === 'week') go('week'); else close(); return true; }
  function go(v, a) { view = v; arg = a; pick = -1; draw(); const m = el && el.querySelector('main'); if (m) m.scrollTop = 0; }
  const frame = (title, sub, main, foot = '', cls = '') => { el.className = `xm9 ${cls}`; const o = el.querySelector('main'), y = o ? o.scrollTop : 0; el.innerHTML = `<header><button data-x9="back" aria-label="Назад">←</button><div><h2>${title}</h2>${sub ? `<small>${sub}</small>` : ''}</div></header><main>${main}</main>${foot ? `<footer>${foot}</footer>` : ''}`; el.querySelector('main').scrollTop = y; };
  function draw() { if (!el) return; (view === 'draft' ? drDraft : view === 'hist' ? drHist : view === 'game' ? drGame : view === 'pen' ? drPen : view === 'story' ? drStory : view === 'week' ? drWeek : view === 'res' ? drRes : () => {})(); }

  // ---------- драфт ----------
  function fresh(v) { S().run = { v, st: v === 'lg' ? 'lg' : 'form', lg: '', form: '', xi: Array(11).fill(''), foe: Array(11).fill(''), i: 0, offer: null, n: 0, base: 0, log: [], used: [], m: null }; if (v !== 'lg') forms(); Store.save(); }
  function forms() { R().forms = Object.keys(XD.FORMATIONS).sort(() => rnd() - 0.5).slice(0, 3); }
  const slotAt = (k) => 10 - k; // от нападения к воротам
  function offer() {
    const r = R(); if (r.offer) return; const s = slotAt(r.i), team = r.xi.concat(r.foe).filter(Boolean).map(P);
    r.offer = XRun.five(r.v, XDraft.pool(), team, F(r.form)[s].pos, rnd, r.lg).sort((a, c) => (r.v === 'blind' ? rnd() - 0.5 : a.r - c.r)).map((p) => p.name); r.gone = '';
    if (r.v === 'duel' && r.i % 2) { const x = XRun.rival(r.offer.map(P), rnd); r.foe[s] = r.gone = x.name; } Store.save(); r.anim = 1;
  }
  const rate = (xi) => XD.teamRating(xi.map((n) => n && P(n)).filter(Boolean)), chem = (r) => XD.chem('new', r.form, r.xi.map((n) => (n ? P(n) : null)));
  function pitch(r, xi, cur = -1, cls = '') {
    return `<div class="x9-pt ${cls}">${F(r.form).map((s, i) => { const p = xi[i] && P(xi[i]); return `<div class="${p ? 'p' : 'e'} ${i === cur ? 'cur' : ''}" style="left:${8 + s.x * 0.84}%;top:${5 + s.y * 0.89}%">${p ? `<span>${faceOf(p)}<b>${p.r}</b></span><em>${esc(sur(p))}</em>` : `<span>${XD.RU[s.pos]}</span>`}</div>`; }).join('')}</div>`;
  }
  const hid = (p, w) => `<span class="x9-hd" style="width:${w}px;height:${Math.round(w * 1.42)}px"><i>${p.flag || ''}</i>${crest(p.club, Math.round(w * 0.5)) || `<small>${esc(p.club)}</small>`}</span>`;
  function drDraft() {
    const v = arg || (R() && R().v); if (!R() || (arg && R().v !== arg)) fresh(v); const r = R(), T = V[r.v].t; arg = r.v;
    if (r.st === 'lg') return frame(T, 'Выбери лигу', `<div class="x9-lg">${XRun.LGS.map((l) => { const c = { 'АПЛ': 'Манчестер Сити', 'Ла Лига': 'Реал Мадрид', 'Серия А': 'Интер', 'Бундеслига': 'Бавария', 'Лига 1': 'ПСЖ' }[l]; return `<button data-x9="lg:${l}">${crest(c, 46)}<b>${l}</b></button>`; }).join('')}</div>`);
    if (r.st === 'form') return frame(T, 'Выбери схему', `<p class="x9-p">${V[r.v].d}.</p><div class="x9-fm">${r.forms.map((f) => `<button data-x9="form:${f}">${mini(f)}<b>${f}</b></button>`).join('')}</div>`);
    if (r.st === 'draft') return drPick(r, T);
    if (r.st === 'steal') return drSteal(r);
    if (r.st === 'over') return drOver(r);
    const fo = r.m, me = rate(r.xi), ch = chem(r).total, fr = XD.teamRating(fo.xi.map(P));
    frame(T, r.v === 'duel' ? 'Матч против соперника' : r.n ? `${wins(r.n)} подряд` : 'Первый матч', `<div class="x9-vs"><div><i class="x9-em">${Store.d.user.emoji || '⚽'}</i><b>${esc(Store.d.user.nick || 'Ты')}</b><strong>${me}</strong></div><s>против</s><div>${badge(fo)}<b>${esc(fo.name)}</b><strong>${fr}</strong></div></div>
      ${pitch(r, r.xi)}<p class="x9-p c">Схема ${r.form}, химия ${ch} из 33</p>${r.said && r.n ? ModePay.html(r.pay) : ''}${r.bst ? '<p class="x9-p c"><b>Команда на подъёме: +2 всем</b></p>' : ''}${r.v !== 'duel' && goalN(r.n) ? `<section class="x9-goal"><small>${goalN(r.n) - r.n === 1 ? 'Награда за следующую победу' : `Награда за ${wins(goalN(r.n))} подряд`}</small><b>${ModePay.label(MODE_PAY.draft.streak[goalN(r.n)])}</b></section>` : ''}${r.said && r.n ? `<p class="x9-p c">${esc(r.said)}</p>` : ''}${r.v === 'duel' ? '' : logV(r)}`, `${ModePay.btn()}${b('play', fo.rec ? 'Продолжить матч' : 'Играть', 'go')}${b('new', 'Новый драфт', 'dim')}`);
  }
  const logV = (r) => (r.log.length ? `<section class="x9-log">${r.log.slice().reverse().map((x) => `<div>${badge(x, 28)}<b>${esc(x.name)}</b><span>${x.s[0]}:${x.s[1]}${x.p ? `<small>пен. ${x.p[0]}:${x.p[1]}</small>` : ''}</span></div>`).join('')}</section>` : `<p class="x9-p c">Играешь до первого поражения. После победы забираешь одного игрока у соперника.${S().best[r.v] ? ` Рекорд: ${wins(S().best[r.v])}.` : ''}</p>`);
  function drPick(r, T) {
    offer(); const s = slotAt(r.i), pos = F(r.form)[s].pos, L = r.offer.map(P), blind = r.v === 'blind' && !r.rev, w = Math.floor((Math.min(el.clientWidth || 390, 560) - 28 - 32) / 5) - 4, sel = r.rev ? r.offer.indexOf(r.rev) : pick, p = sel >= 0 ? L[sel] : null;
    const c0 = chem(r).total, c1 = p && !r.rev && !blind ? XD.chem('new', r.form, r.xi.map((n, i) => (i === s ? p : n ? P(n) : null))).total : c0;
    const best = L.slice().sort((a, c) => c.r - a.r)[0];
    const info = r.rev ? `<b>${esc(p.name)}, ${p.r}</b><span>${best.name === p.name ? 'Лучший в пятёрке' : `Лучший был ${esc(best.name)}, ${best.r}`}</span>` : !p ? `<b>${XD.RU[pos]}: выбери игрока</b><span>${r.gone ? `Соперник первым взял: ${esc(P(r.gone).name)}` : r.said || (blind ? 'Угадай звезду по клубу и стране' : '')}</span>`
      : blind ? `<b>${esc(p.club)}</b><span>${esc(p.nat)}, ${esc(p.lg)}</span>` : `<b>${esc(p.name)}</b><span>${esc(p.club)}${c1 - c0 ? `, химия ${c1 > c0 ? '+' : ''}${c1 - c0}` : ''}</span>`;
    frame(T, r.v === 'duel' ? `Ты ${rate(r.xi) || '—'}, соперник ${rate(r.foe) || '—'}` : `Рейтинг ${rate(r.xi) || '—'}, химия ${c0}`, `${pitch(r, r.xi, s)}`,
      `<div class="x9-in">${info}<em>${Math.min(11, r.i + 1)} из 11</em></div><div class="x9-r5">${L.map((q, k) => { const t = q.name === r.gone; return `<button class="${k === sel ? 'on' : ''} ${t ? 'gn9' : ''} ${r.anim ? 'an' : ''} ${!blind && q.r >= 88 ? 'hot' : ''}" style="--i:${k}" data-x9="c:${k}" ${t || r.rev ? 'disabled' : ''} aria-label="${blind ? `${esc(q.club)}, ${esc(q.nat)}` : esc(q.name)}">${blind ? hid(q, w) : card(q, w, pos)}${t ? '<u>Занят</u>' : ''}</button>`; }).join('')}</div>${b(r.rev ? 'next' : 'take', r.rev ? (r.i > 9 ? 'Готово' : 'Дальше') : p ? (blind ? 'Взять и открыть' : `Взять: ${esc(sur(p))}`) : 'Выбери карточку', `go ${p ? '' : 'off'}`)}`, 'dr');
    r.anim = 0;
  }
  function take() {
    const r = R(); if (pick < 0 || r.rev) return; const s = slotAt(r.i), n = r.offer[pick]; if (!n || n === r.gone) return; r.xi[s] = n; r.said = ''; Sound.play('token'); haptic('pop');
    if (r.v === 'duel' && !r.gone) { const x = XRun.rival(r.offer.filter((q) => q !== n).map(P), rnd); r.foe[s] = x.name; r.said = `Соперник забрал: ${esc(x.name)}, ${x.r}`; } else if (r.v === 'duel') r.said = 'Теперь ты выбираешь первым';
    if (r.v === 'blind') { r.rev = n; r.anim = 1; Store.save(); return draw(); } next();
  }
  function next() {
    const r = R(); r.rev = ''; r.offer = null; r.gone = ''; pick = -1; r.i++;
    if (r.i > 10) { r.st = 'ready'; r.base = rate(r.xi); r.said = ''; newFoe(); Sound.play('whistle'); } Store.save(); draw();
  }
  function newFoe() {
    const r = R(); if (r.v === 'duel') { r.m = { name: 'Соперник', emo: '🧤', club: '', form: r.form, xi: r.foe.slice(), seed: seed(), rec: null }; return; }
    const f = XRun.foe(r.n, r.base, XDraft.pool(), rnd, r.used, XMatch.clubTeam); r.used.push(f.name); r.m = { name: f.name, club: f.club, emo: '🌍', form: f.form, xi: f.xi.map((p) => p.name), seed: seed(), rec: null };
  }
  const packed = (n) => { const p = P(n); return p; };
  const mine = (t) => ({ ...t, sys: 'new', name: Store.d.user.nick || 'Ты', emo: Store.d.user.emoji });
  // общий запуск матча: свой экран прячем, после матча возвращаем
  function match(o, end, leave) { el.hidden = true; const show = () => { if (el) el.hidden = false; try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } }; if (!Match11.open({ me: 0, knock: true, seed: seed(), level: 'normal', ...o, leave: () => { show(); (leave || draw)(); }, end: (r) => { show(); end(r); } })) { show(); draw(); } }
  const won = (r) => { const n = (a) => a.filter(Boolean).length; return r.score[0] > r.score[1] || (r.pens && r.score[0] === r.score[1] && n(r.pens.a) > n(r.pens.b)); }, pens = (r) => (r.pens ? [r.pens.a, r.pens.b].map((a) => a.filter(Boolean).length) : null);
  const up = (p) => ({ ...p, r: Math.min(99, p.r + 2), st: p.st.map((v) => Math.min(99, v + 2)) }), goalN = (n) => Object.keys(MODE_PAY.draft.streak).map(Number).find((k) => k > n && !ModePay.S().w['dr' + k]);
  const earn = (w, L, g = '') => { if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(w, g)); return ModePay.sum(...L); };
  function playRun() {
    const r = R(), m = r.m; match({ T: [mine({ form: r.form, xi: r.xi.map(packed) }), { form: m.form, sys: 'new', xi: m.xi.map(packed), name: m.name, club: m.club, emo: m.emo }], seed: m.seed, rec: m.rec, level: r.v === 'duel' ? 'normal' : XRun.level(r.n), ...(r.bst ? { T: [mine({ form: r.form, xi: r.xi.map((n) => up(P(n))) }), { form: m.form, sys: 'new', xi: m.xi.map(packed), name: m.name, club: m.club, emo: m.emo }] } : {}), title: r.v === 'duel' ? 'Дуэль' : `Матч ${r.n + 1}`, save: (x) => { m.rec = x; Store.save(true); } }, (res) => {
      const w = won(res); r.log.push({ name: m.name, club: m.club, emo: m.emo, s: res.score, p: pens(res) }); r.last = w ? 1 : 0; const s = S(), old = s.best[r.v] || 0, D9 = MODE_PAY.draft, k9 = r.v !== 'duel' && w && D9.streak[r.n + 1]; r.bst = 0; r.pay = earn(w, [ModePay.play(w ? D9.win : D9.lose), k9 ? ModePay.week('dr' + (r.n + 1), k9) : null], 'act:xdraft');
      if (r.v === 'duel') { s.duel[w ? 0 : 1]++; r.st = 'over'; } else if (w) { r.n++; r.rec = r.n > old; if (r.rec) s.best[r.v] = r.n; r.can = XRun.steal(r.form, r.xi.map(P), m.xi.map(P)).map((x) => [x.p.name, x.i]); r.said = ''; if (r.can.length) r.st = 'steal'; else { r.said = `Сильнее твоих в команде «${m.name}» никого не нашлось`; newFoe(); } } else r.st = 'over';
      if (w && typeof confetti === 'function') confetti(); Sound.play(w ? 'goal' : 'lose'); Store.save(true); pick = -1; draw(); });
  }
  function drSteal(r) {
    const L = r.can, s = r.log[r.log.length - 1], w = Math.floor((Math.min(el.clientWidth || 390, 560) - 28 - 24) / 3) - 6, x = pick >= 0 ? L[pick] : null;
    frame('Победа!', `${esc(s.name)}, ${s.s.join(':')}${s.p ? `, по пенальти ${s.p.join(':')}` : ''}`, `${ModePay.html(r.pay)}<h3>Забери одного игрока</h3><div class="x9-r3">${L.map(([n, i], k) => `<button class="${k === pick ? 'on' : ''}" data-x9="c:${k}">${card(P(n), w, F(r.form)[i].pos)}<span>вместо: ${esc(sur(P(r.xi[i])))}, ${P(r.xi[i]).r}</span></button>`).join('')}</div>${pitch(r, r.xi, x ? x[1] : -1)}`, `${b('steal', x ? `Забрать: ${esc(sur(P(x[0])))}` : 'Выбери игрока', `go ${x ? '' : 'off'}`)}${b('boost', 'Не брать: +2 всем на матч', 'dim')}`);
  }
  function drOver(r) {
    const s = r.log[r.log.length - 1], d = S().duel, du = r.v === 'duel', w = r.last;
    frame(w ? 'Победа!' : du ? 'Поражение' : 'Серия закончилась', V[r.v].t, `${ModePay.html(r.pay)}<div class="x9-res ${w ? 'w' : ''}"><small>${esc(s.name)}</small><strong>${s.s[0]}:${s.s[1]}</strong>${s.p ? `<small>по пенальти ${s.p[0]}:${s.p[1]}</small>` : ''}<b>${du ? `Дуэли: ${wins(d[0])}, ${pl(d[1], 'поражение', 'поражения', 'поражений')}` : `${wins(r.n)} подряд`}</b>${du ? '' : `<small>Рекорд: ${wins(S().best[r.v] || 0)}</small>`}</div>${pitch(r, r.xi)}${du ? `<h3>Состав соперника</h3>${pitch(r, r.foe)}` : logV(r)}`, `${ModePay.btn()}${b('new', 'Новый драфт', 'go')}${b('close', 'Закрыть', 'dim')}`);
  }

  // ---------- «Перепиши историю» ----------
  const kitOf = (t) => ({ form: t.form, sys: 'new', name: t.name, club: t.club || '', emo: t.emo, kit: t.kit, xi: t.xi.map((x, i) => { const [name, r] = x.split('|'); return man(name, +r, F(t.form)[i].pos, t.club || t.nat); }) });
  // характеристики по месту: игроков прошлых лет в базе нет, поэтому считаем из рейтинга
  const SH = { GK: [0, 0, 0, 0, 0, 0], CB: [-12, -34, -16, -18, 2, 1], LB: [2, -22, -6, -5, -3, -6], RB: [2, -22, -6, -5, -3, -6], CDM: [-10, -14, -2, -4, 0, 0], CM: [-8, -8, 1, 0, -10, -6], CAM: [-3, -3, 2, 3, -34, -16], LM: [3, -5, 0, 2, -30, -14], RM: [3, -5, 0, 2, -30, -14], LW: [4, -1, -3, 3, -42, -16], RW: [4, -1, -3, 3, -42, -16], ST: [0, 3, -10, 0, -44, -4] };
  function man(name, r, pos, club) { const c = Cards.all().find((x) => x.name === name || x.n0 === name); return { name, r, pos: [pos], st: SH[pos].map((d) => Math.max(25, Math.min(97, r + d))), club, lg: club, nat: club, key: c ? c.key : '', face: c ? c.face || '' : '' }; }
  const G = () => GREAT_GAMES;
  // у каждого матча две стороны: отыграться за одних (id) и удержать за других (id + 'b'). Правила победы — XRun.stars и XRun.hold
  const sideOf = (a) => { const f = /b$/.test(a), x = G().find((q) => q.id === (f ? a.slice(0, -1) : a)); return { f, x, me: f ? x.b : x.a, op: f ? x.a : x.b, sc: f ? x.from.sc.slice().reverse() : x.from.sc.slice(), goal: f ? (x.need > 1 ? `Не проиграй в ${x.need} мяча` : x.win ? 'Устоять: ничьей хватит' : 'Удержи счёт') : x.goal }; };
  const setN = (n) => Object.keys(MODE_PAY.hist.sets).map(Number).find((k) => k > n);
  function drHist() {
    const g = S().gg, sum = (x) => (g[x.id] || 0) + (g[x.id + 'b'] || 0), all = G().reduce((s, x) => s + sum(x), 0), nx = setN(all);
    frame('Перепиши историю', `${all} из ${G().length * 6} звёзд`, `${nx ? `<section class="x9-goal"><small>За ${nx} звёзд, осталось ${nx - all}</small><b>${ModePay.label(MODE_PAY.hist.sets[nx])}</b></section>` : ''}<div class="x9-hs">${G().map((x) => `<button data-x9="game:${x.id}"><span class="bd">${badge(x.a, 40)}<strong>${x.from.sc.join(':')}</strong>${badge(x.b, 40)}</span><span class="tx"><small>${x.y}, ${x.from.min}-я минута</small><b>${esc(x.q)}</b><span class="x9-2s">${stars(g[x.id] || 0)}${stars(g[x.id + 'b'] || 0)}</span></span></button>`).join('')}</div>`, ModePay.btn());
  }
  function drGame() {
    const { f, x, me, op, sc, goal } = sideOf(arg), n = S().gg[arg] || 0, L = (t) => t.xi.slice().reverse().map((q) => esc(q.split('|')[0])).join(', '), pr = MODE_PAY.hist.star, K9 = ModePay.K(), rest = pr.slice(n).reduce((p, q) => p + q, 0);
    const rule = f ? `${x.win ? '★★ устоять' : '★ по пенальти, ★★ удержать победу'}, ★★★ не пропустить ни одного` : `${x.win ? `★★ ${x.need ? 'нужный счёт' : 'победа'}` : '★ по пенальти, ★★ победа'}, ★★★ победа с запасом`;
    frame(esc(x.q), `${esc(x.t)}, ${x.y}`, `<div class="au-seg"><button class="${f ? '' : 'on'}" data-x9="side:${x.id}">Отыграться</button><button class="${f ? 'on' : ''}" data-x9="side:${x.id}b">Удержать</button></div><div class="x9-big"><div>${badge(me, 72)}<b>${esc(me.name)}</b></div><div><strong>${sc.join(':')}</strong><small>${x.from.min}-я минута</small></div><div>${badge(op, 72)}<b>${esc(op.name)}</b></div></div><p class="x9-l">${f ? `Теперь ты за тех, кого тогда догоняли. «${esc(op.name)}» пойдёт вперёд всеми силами.` : esc(x.d)}</p><section class="x9-goal"><b>${esc(goal)}</b><span>${rule}</span>${rest ? `<small>Осталось за звёзды: ${ModePay.nf(rest * K9)} монет</small>` : ''}</section>${n ? `<section class="x9-goal"><small>Как было</small><span>${esc(x.real)}</span></section>` : ''}<h3>Твой состав</h3><p class="x9-p">${L(me)}</p><h3>Соперник</h3><p class="x9-p">${L(op)}</p>`, b(`hist:${arg}`, n ? 'Сыграть ещё раз' : 'Играть', 'go'));
  }
  function playHist(id) {
    const { f, x, me, op, sc } = sideOf(id); match({ T: [kitOf(me), kitOf(op)], from: { ...x.from, sc, duel: x.from.duel.map((d) => (f ? [d[0], 1 - d[1], d[2]] : d.slice())) }, knock: !x.win, nosave: 1, title: String(x.y) }, (r) => {
      const H = MODE_PAY.hist, s = S(), n = f ? XRun.hold(r.score, r.pens, x.need || 1, sc[1], x.win) : XRun.stars(r.score, r.pens, x.need || 1), was = s.gg[id] || 0, sum = () => Object.values(s.gg).reduce((p, q) => p + q, 0), s0 = sum(); if (n > was) s.gg[id] = n; const s1 = sum(), L = [];
      if (n > was) for (let i = was; i < n; i++) L.push(ModePay.once(`hs${id}${i}`, { c: H.star[i] })); else if (n) L.push(ModePay.play(H.again)); Object.keys(H.sets).map(Number).forEach((k) => { if (s0 < k && s1 >= k) L.push(ModePay.once('hset' + k, H.sets[k])); }); const pay = earn(n > 0, L);
      Store.save(true); if (n && typeof confetti === 'function') confetti(); go('res', { t: n ? (f ? 'Удержали!' : 'История переписана') : 'Не вышло', r, a: me, b: op, n, st: 1, txt: x.real, pay, again: `hist:${id}`, to: 'hist' }); });
  }
  function drRes() {
    const x = arg, p = pens(x.r); frame(x.t, '', `<div class="x9-big"><div>${badge(x.a, 72)}<b>${esc(x.a.name)}</b></div><div><strong>${x.r.score.join(':')}</strong>${p ? `<small>пенальти ${p.join(':')}</small>` : ''}</div><div>${badge(x.b, 72)}<b>${esc(x.b.name)}</b></div></div>${x.st ? `<div class="x9-c">${stars(x.n)}</div><section class="x9-goal"><small>Как было</small><span>${esc(x.txt)}</span></section>` : ''}${ModePay.html(x.pay)}${x.sty ? stV(x.sty, 1, x.pn, null, 'Это был') : ''}${x.say ? talk(x.say) : ''}`, `${ModePay.btn()}${b(x.again, x.at || 'Сыграть ещё раз', x.n && !x.at ? 'dim' : 'go')}${b(x.to === 'close' ? 'close' : `go:${x.to}`, x.to === 'close' ? (x.pn ? 'Закрыть' : 'К истории') : x.to === 'week' ? 'К лиге' : 'К матчам', x.n && !x.at ? 'go' : 'dim')}`);
  }

  // ---------- серия пенальти ----------
  function penFoe() { const s = S().pen; if (!s.foe) { const f = XRun.foe(Math.min(12, s.n + 2), 84, XDraft.pool().filter((p) => !p.icon), rnd, s.used || [], XMatch.clubTeam); s.used = (s.used || []).concat(f.name).slice(-20); s.foe = { name: f.name, club: f.club, emo: '🌍', form: f.form, xi: f.xi.map((p) => p.name) }; Store.save(); } return s.foe; }
  function penTeam() { const q = Squad.S().xi.map(Squad.obj); if (q.every(Boolean)) return { form: Squad.S().form, xi: q, own: 1 }; const s = S().pen; if (!s.my) { const t = XD.botTeam('hard', XDraft.pool(), 'new', rnd); s.my = { form: t.form, xi: t.xi.map((p) => p.name) }; } return { form: s.my.form, xi: s.my.xi.map(P) }; }
  function drPen() {
    const s = S().pen, f = penFoe(), t = penTeam(), k = t.xi.slice(1).sort((a, c) => c.st[1] * 0.7 + c.st[2] * 0.3 - a.st[1] * 0.7 - a.st[2] * 0.3).slice(0, 5), gk = P(f.xi[0]);
    const q9 = penSt(), pn = Object.keys(MODE_PAY.pen.streak).map(Number).find((x) => x > s.n && !ModePay.S().w['pn' + x]); frame('Серия пенальти', s.best ? `Рекорд: ${wins(s.best)} подряд` : 'Бей, пока не проиграешь', `<div class="x9-big"><div><i class="x9-em" style="font-size:56px">${Store.d.user.emoji || '⚽'}</i><b>${esc(Store.d.user.nick || 'Ты')}</b></div><div><strong>${s.n}</strong><small>${pl(s.n, 'победа', 'победы', 'побед').replace(/^\d+ /, '')} подряд</small></div><div>${badge(f, 72)}<b>${esc(f.name)}</b></div></div>
      <h3>${t.own ? 'Твои бьющие' : 'Бьющие'}</h3><section class="x9-ls">${k.map((p, i) => `<div>${faceOf(p)}<b>${esc(p.name)}</b><span>удар ${p.st[1]}</span></div>`).join('')}</section><h3>Против вратаря</h3><section class="x9-ls"><div>${faceOf(gk)}<b>${esc(gk.name)}</b><span>${gk.r}</span></div></section>${stV(q9.st, s.n < 3 ? 1 : 0, 1, [q9.st, q9.alt])}${pn ? `<section class="x9-goal"><small>${pn - s.n === 1 ? 'Награда за следующую победу' : `Награда за ${wins(pn)} подряд`}</small><b>${ModePay.label(MODE_PAY.pen.streak[pn])}</b></section>` : ''}<p class="x9-p">Проиграл серию, и счёт побед начинается заново.${t.own ? '' : ' Собери «Мой состав», и бить будут твои игроки.'}</p>`, ModePay.btn() + b('pen', 'Пробить серию', 'go'));
  }
  function playPen() {
    const s = S().pen, f = penFoe(), t = penTeam(); match({ T: [mine({ form: t.form, xi: t.xi }), { form: f.form, sys: 'new', xi: f.xi.map(P), name: f.name, club: f.club, emo: f.emo }], from: { min: 90, sc: [0, 0], duel: [], over: 1 }, nosave: 1, title: 'Серия', ...minds({ ...penSt(), noise: Math.min(0.2, 0.08 + s.n * 0.01), k: s.n % 3 }, s.n < 3) }, (r) => {
      const w = won(r), p = pens(r); if (w) { s.n++; s.best = Math.max(s.best, s.n); if (typeof confetti === 'function') confetti(); } else s.n = 0; const k9 = w && MODE_PAY.pen.streak[s.n], g9 = earn(w, [ModePay.play(w ? MODE_PAY.pen.win : MODE_PAY.pen.lose), k9 ? ModePay.week('pn' + s.n, k9) : null], 'xm:pen'), q0 = penSt(); s.foe = null; s.sty = null; s.my = w ? s.my : null; Store.save(true); go('res', { t: w ? 'Победа!' : 'Соперник сильнее', r, a: { emo: Store.d.user.emoji || '⚽', name: Store.d.user.nick || 'Ты' }, b: f, n: w ? 1 : 0, sty: q0.st, pn: 1, pay: g9, again: 'go:pen', at: w ? 'Следующая серия' : 'Начать заново', to: 'close' }); }, () => { s.n = 0; s.foe = null; Store.save(true); draw(); });
  }

  // ---------- почерк соперника: серия пенальти и викенд-лига (js/xdraft/week.js) ----------
  const stV = (k, known, pen, two, pre) => { const q = XWeek.ST[k]; return known ? `<section class="wl-st"><i>${q.e}</i><span><small>${pre || 'Почерк соперника'}</small><b>${q.n}</b><em>${pen ? q.p : q.d}</em></span></section>` : `<section class="wl-st"><i>❔</i><span><small>Почерк скрыт. Это один из двух</small>${two.map((z) => `<em><b>${XWeek.ST[z].e} ${XWeek.ST[z].n}</b> ${pen ? XWeek.ST[z].p : XWeek.ST[z].d}</em>`).join('')}</span></section>`; };
  const PST = ['parrot', 'loop', 'math', 'anti'], W3 = [['пас', 'обводка', 'удар'], ['влево', 'центр', 'вправо']];
  function penSt() { const s = S().pen; if (!s.sty) { const L = PST.slice().sort(() => rnd() - 0.5); s.sty = { st: L[0], alt: L[1] }; Store.save(); } return s.sty; }
  // что передать матчу: как выбирает соперник, подсказка и табличка прошлых выборов
  function minds(p, known) {
    const hist = (x) => XWeek.past(x.ev, 0).concat(XWeek.kicks(x.sk));
    return { brain: (x) => { const k = XWeek.kicks(x.sk), sc = x.first ? [k.filter((z, i) => !(i % 2) && z.lost).length, k.filter((z, i) => i % 2 && !z.lost).length] : x.sc; return XWeek.choose(p, x.first ? k : hist(x), sc, x.half && !x.first, rnd); }, say: (q) => (known ? `${XWeek.ST[p.st].n}` : q.mine ? 'Чего он ждёт?' : 'Что он выберет?'),
      log9: (x) => { const k = XWeek.kicks(x.sk), L = (x.pen && k.length ? k : hist(x)).slice(-4), w = W3[x.pen && (k.length || !x.ev.some((e) => e.a !== undefined)) ? 1 : 0]; return `${known ? `<p class="wl-k">${XWeek.ST[p.st].e} ${x.pen ? XWeek.ST[p.st].p : XWeek.ST[p.st].d}</p>` : ''}${L.length ? `<div class="wl-h" style="--n:${L.length}"><span>Ты</span>${L.map((z) => `<i class="${z.lost ? 'y' : 'n'}">${w[z.my]}</i>`).join('')}<span>Он</span>${L.map((z) => `<i>${w[z.his]}</i>`).join('')}</div>` : ''}`; } };
  }

  // ---------- викенд-лига: 10 матчей с пятницы по воскресенье, силы равны ----------
  const stage = () => typeof CONFIG !== 'undefined' && !!CONFIG.stage, T9 = 82; let foes = null;
  function wl() {
    const w = XWeek.when(Date.now()), on = w.on || stage(), key = w.on ? w.key : stage() ? 'test' + new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10) : w.key, s = S(); if (!s.wl || (on && s.wl.key !== key)) { if (s.wl && s.wl.n && !s.wl.paid) wlPay(s.wl); s.wl = { key, n: 0, w: 0, log: [], rec: null, paid: 0, old: s.wl && s.wl.n ? { w: s.wl.w, n: s.wl.n } : null }; Store.save(); }
    if (!on && s.wl.n && !s.wl.paid) wlPay(s.wl); return { ...w, on, s: s.wl, P: XWeek.plan(s.wl.key) };
  }
  function wlPay(z) { z.paid = 1; z.pay = ModePay.once('wl:' + z.key, MODE_PAY.week[z.w]); Store.save(true); return z.pay; }
  // соперники одни и те же у всех: собираются из зерна выходных
  function foeAt(z, i) { if (!foes || foes.key !== z.s.key) { const used = [], p = XDraft.pool().filter((q) => !q.icon); foes = { key: z.s.key, L: z.P.map((x) => { const f = XRun.foe(3 + x.i, 80, p, XD.rng(x.seed), used, XMatch.clubTeam); used.push(f.name); return f; }) }; } return foes.L[i]; }
  function drWeek() {
    const z = wl(), s = z.s, over = s.n >= XWeek.N, p = z.P[s.n], dots = Array.from({ length: XWeek.N }, (_, i) => `<i class="${s.log[i] ? (s.log[i].w ? 'y' : 'n') : i === s.n && z.on ? 'c' : ''}">${i + 1}</i>`).join(''), pr = MODE_PAY.week, days = Math.max(0, z.next - Date.now()), dd = Math.floor(days / 864e5), hh = Math.floor(days / 36e5) % 24;
    const lad = `<h3>Награда за победы</h3><section class="wl-l">${pr.map((x, i) => (i ? `<div class="${s.w === i ? 'on' : s.w > i ? 'ok' : ''}"><b>${i}</b><span>${ModePay.label(x)}</span></div>` : '')).reverse().join('')}</section>`;
    const head = `<section class="wl-t"><strong>${s.w}</strong><span>${pl(s.w, 'победа', 'победы', 'побед').replace(/^\d+ /, '')} из ${s.n}</span><div>${dots}</div></section>`;
    if (!z.on) return frame('Викенд-лига', 'С пятницы по воскресенье', `<section class="wl-c"><small>До начала</small><strong>${dd ? `${pl(dd, 'день', 'дня', 'дней')} ` : ''}${hh} ч</strong></section><p class="x9-l">10 матчей за выходные. Силы составов равны, поэтому решает не цена карточек, а умение читать соперника.</p>${s.n ? `${head}${ModePay.html(s.pay)}` : ''}${lad}`, ModePay.btn());
    if (over) return frame('Викенд-лига', 'Все матчи сыграны', `${head}${ModePay.html(s.pay)}${lad}`, `${ModePay.btn()}${stage() ? b('wlnew', 'Пройти ещё раз (только тест)', 'dim') : ''}${b('close', 'Готово', 'go')}`);
    const f = foeAt(z, s.n); frame('Викенд-лига', stage() && !XWeek.when(Date.now()).on ? 'На тестовой открыта всегда' : 'До конца воскресенья', `${head}<div class="x9-vs"><div><i class="x9-em">${Store.d.user.emoji || '⚽'}</i><b>${esc(Store.d.user.nick || 'Ты')}</b><strong>${T9}</strong></div><s>матч ${s.n + 1}</s><div>${badge(f)}<b>${esc(f.name)}</b><strong>${T9}</strong></div></div>${stV(p.st, p.known, 0, p.swap ? [p.st, p.alt] : [p.alt, p.st])}${p.two ? '<p class="x9-p c">После перерыва он меняет почерк</p>' : ''}<p class="x9-p">Силы равны у всех. Угадал его выбор: в атаке бей туда, где не ждёт, в защите закрой то, что он выберет.</p>${lad}`, `${ModePay.btn()}${b('week', s.rec ? 'Продолжить матч' : 'Играть', 'go')}`);
  }
  function playWeek() {
    const z = wl(), s = z.s, p = z.P[s.n]; if (!z.on || !p) return draw(); const f = foeAt(z, s.n), t = s.my || penTeam(), eq = (xi) => XWeek.level(xi.map((q) => ({ ...q, st: (q.st && q.st.length > 5 ? q.st : Array(6).fill(q.r)).slice(0, 6) })), T9, XD.teamRating);
    if (!s.my) s.my = { form: t.form, xi: Match11.pack(eq(t.xi)) }; match({ T: [mine(s.my), { form: f.form, sys: 'new', xi: eq(f.xi), name: f.name, club: f.club, emo: '🌍' }], seed: p.seed, plan: { duel: p.duel, bg: 0.3 }, rec: s.rec, level: 'normal', title: `Матч ${s.n + 1} из ${XWeek.N}`, save: (x) => { s.rec = x; Store.save(true); }, ...minds(p, p.known) }, (r) => {
      const w = won(r); CStat.add(r, { k: 'Викенд-лига', n: f.name, win: w }); s.log.push({ w: w ? 1 : 0, s: r.score }); s.n++; if (w) s.w++; s.rec = null; s.my = null; const pay = s.n >= XWeek.N ? earn(w, [wlPay(s)]) : earn(w, []); Store.save(true); if (w && typeof confetti === 'function') confetti(); go('res', { t: w ? 'Победа!' : 'Поражение', r, a: { emo: Store.d.user.emoji || '⚽', name: Store.d.user.nick || 'Ты' }, b: f, n: w ? 1 : 0, sty: p.st, pay, again: 'go:week', at: s.n >= XWeek.N ? 'Итог выходных' : 'Следующий матч', to: 'week' }); });
  }
  const weekSub = () => { const w = XWeek.when(Date.now()), s = S().wl; return w.on || stage() ? (s && s.n && s.n < XWeek.N && (s.key === w.key || stage()) ? `${wins(s.w)} из ${s.n}` : 'Открыта. 10 матчей, силы равны') : 'Откроется в пятницу'; };

  // ---------- матч главы ----------
  const SG = (id) => STORY_GAMES[id], talk = (L) => `<div class="x9-tk">${L.map(([k, t]) => `<div>${STORY.face(k)}<p><b>${STORY.CAST[k].n}</b>${esc(t)}</p></div>`).join('')}</div>`;
  function storyT(id) {
    const g = SG(id), own = (n) => P(n) || Squad.obj((Cards.all().find((c) => c.name === n) || {}).key), us = STORY_GAMES.us, xi = us.xi.map((n, i) => own(n) || man(n, 86, F(us.form)[i].pos, '')), cap = own(g.cap), got = new Set(us.xi.concat(g.cap)), pool = XDraft.pool().filter((p) => !p.icon), q = XD.rng(id * 977); let used = 0;
    const foe = F(g.form).map((s) => { if (!used && s.pos === g.pos) { used = 1; return cap; } const L = pool.filter((p) => p.pos[0] === s.pos && !got.has(p.name)).sort((a, c) => Math.abs(a.r - g.T) - Math.abs(c.r - g.T)).slice(0, 5), p = L[Math.floor(q() * L.length)]; got.add(p.name); return p; });
    return [{ form: us.form, sys: 'new', xi, name: 'Джексоны', emo: '⚽', kit: ['#c6ff3d', '#101c38'] }, { form: g.form, sys: 'new', xi: foe, name: g.name, emo: g.emo, kit: g.kit }];
  }
  function drStory() {
    const g = SG(arg), c = STORY.CHAPTERS[arg - 1], T = storyT(arg); frame('Матч главы', `Глава ${arg}. ${esc(c.t)}`, `<div class="x9-big"><div>${STORY.face('jac')}<b>Джексоны</b><small>${XD.teamRating(T[0].xi)}</small></div><div><strong class="v">11 на 11</strong></div><div>${STORY.face(c.team.find((k) => STORY.CAST[k].side) || 'zla')}<b>${esc(g.name)}</b><small>${XD.teamRating(T[1].xi)}</small></div></div>${talk(g.pre)}`, b(`story:${arg}`, 'Выйти на поле', 'go'));
  }
  function playStory(id) { const T = storyT(+id), g = SG(id); match({ T, nosave: 1, level: +id > 2 ? 'hard' : 'normal', title: `Глава ${id}` }, (r) => { const w = won(r); if (w) { S().st[id] = 1; if (typeof confetti === 'function') confetti(); } const y9 = earn(w, w ? [ModePay.once('st' + id, MODE_PAY.story.first) || ModePay.play(MODE_PAY.story.again)] : []); Store.save(true); go('res', { t: w ? 'Победа!' : 'Поражение', pay: y9, r, a: T[0], b: T[1], n: w ? 1 : 0, say: w ? g.win : g.lose, again: `story:${id}`, to: 'close' }); }); }

  function click(e) {
    const t = e.target.closest('[data-x9]'); if (!t || t.disabled || busy) return; const [a, v] = t.dataset.x9.split(':'), r = R(); if (t.classList.contains('off')) return; Sound.play('tap');
    if (a === 'back') back(); else if (a === 'close') close(); else if (a === 'go') go(v); else if (a === 'game') go('game', v); else if (a === 'hist') playHist(v); else if (a === 'story') playStory(v); else if (a === 'pen') playPen(); else if (a === 'week') playWeek(); else if (a === 'wlnew') { S().wl = null; Store.save(); draw(); } else if (a === 'side') { arg = v; draw(); }
    else if (a === 'lg') { r.lg = v; r.st = 'form'; forms(); Store.save(); draw(); } else if (a === 'form') { r.form = v; r.st = 'draft'; Store.save(); draw(); }
    else if (a === 'c') { if (+v === pick && r.st === 'draft') return take(); pick = +v; haptic('tap'); draw(); } else if (a === 'take') take(); else if (a === 'next') next(); else if (a === 'play') playRun();
    else if (a === 'steal') { r.pay = null; const [n, i] = r.can[pick]; r.xi[i] = n; r.st = 'ready'; newFoe(); Store.save(); Sound.play('token'); pick = -1; draw(); } else if (a === 'boost') { r.pay = null; r.bst = 1; r.st = 'ready'; newFoe(); Store.save(); pick = -1; draw(); }
    else if (a === 'new') { const f = () => { fresh(r.v); pick = -1; draw(); }; if (r.st === 'over' || !r.n) f(); else if (t.dataset.sure) f(); else { t.dataset.sure = 1; t.textContent = 'Точно? Серия закончится'; } }
  }
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-xm9]'); if (!t) return; e.preventDefault(); Sound.play('tap'); const [v, a] = t.dataset.xm9.split(':'); open(v, v === 'story' ? +a : a); });

  // ---------- витрина видов драфта (первый экран «Драфта») и карточка матча в «Истории» ----------
  const ART = { blind: () => '<span class="x9-qs"><i>?</i><i>?</i><i>?</i></span>', duel: () => faces(['Лионель Месси', 'Криштиану Роналду']), stars: () => faces(['Килиан Мбаппе', 'Эрлинг Холанд']), old: () => faces(['Зинедин Зидан', 'Роналдиньо']), lg: () => `<span class="x9-cr">${crest('Реал Мадрид', 40)}${crest('Ливерпуль', 40)}${crest('Интер', 40)}</span>` };
  const faces = (L) => `<span class="x9-fs">${L.map((n) => { const p = P(n) || Cards.all().find((c) => c.name === n); return p ? faceOf(p) : ''; }).join('')}</span>`;
  const shelf = () => { const s = S(), r = s.run; return `<div class="x9-sh">${Object.keys(V).map((k) => { const on = r && r.v === k && r.st !== 'over' && (r.i > 0 || r.n > 0), rec = k === 'duel' ? (s.duel[0] ? `Выиграно дуэлей: ${s.duel[0]}` : '') : s.best[k] ? `Рекорд: ${wins(s.best[k])}` : ''; return `<button data-xm9="draft:${k}" class="v-${k}">${ART[k]()}<span><b>${V[k].t}</b><small>${on ? (r.st === 'draft' ? `Продолжить: ${r.i} из 11` : `Продолжить, ${wins(r.n)}`) : rec || V[k].d}</small></span></button>`; }).join('')}</div>`; };
  const storyCard = (id, lock) => `<button class="x9-sc" data-xm9="story:${id}" ${lock ? 'disabled' : ''}><b>Матч главы 11 на 11</b><small>${lock ? 'Откроется вместе с главой' : S().st[id] ? 'Выигран. Можно сыграть ещё' : `Джексоны против команды «${SG(id).name}»`}</small></button>`;
  return { kit: { card, faceOf, hid, pitch }, open, close, back, shelf, storyCard, weekSub, get isOpen() { return !!el; }, get dbg() { return { view, arg, R }; }, kitOf };
})();
