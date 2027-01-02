// «Испытание недели»: экран. Собери состав по общему для всех условию, сыграй пять матчей, лучший из трёх заходов идёт в таблицу канала.
// Монет за него нет: только место в таблице и чемпион прошлой недели. Правила — js/xdraft/weekrules.js, матчи — js/match11.js.
// Сохранение: Store.d.wch = { week, form, xi: [имена], n: заходов сыграно, run: { log, rec } | null, best: число, seen: неделя }.
'use strict';
const WeekCh = (() => {
  const W = () => WeekRules; let el = null, view = '', arg = null, top = null, prev = null, q = '';
  const wk = () => Release.weekKey(), T = () => W().task(wk()), P = (n) => XDraft.P(n), pl = (n, a, b, c) => `${n} ${plural(n, a, b, c)}`;
  function S() { const d = Store.d, w = wk(); if (!d.wch || d.wch.week !== w) { d.wch = { week: w, form: '4-3-3', xi: Array(11).fill(''), n: 0, run: null, best: 0 }; if (!XD.FORMATIONS['4-3-3']) d.wch.form = Object.keys(XD.FORMATIONS)[0]; } return d.wch; }
  const xi = () => S().xi.map((n) => (n && P(n)) || null), sur = (p) => { const w = String(typeof ruName === 'function' ? ruName(p.name) : p.name).split(' '); return w.length > 1 ? w.slice(1).join(' ') : w[0]; };
  const b = (a, t, c = '') => `<button class="x9-b ${c}" data-wc="${a}">${t}</button>`, crest = (c, w) => (CRESTS[c] ? `<img src="img/clubs/${CRESTS[c]}" alt="" style="width:${w}px;height:${w}px;object-fit:contain">` : `<i class="x9-em" style="font-size:${Math.round(w * 0.8)}px">🌍</i>`);
  const sign = (n) => (n > 0 ? `+${n}` : String(n)), res = (v) => { const r = W().read(v); return `${pl(r.p, 'очко', 'очка', 'очков')}, мячи ${sign(r.d)}`; };
  const left = () => { const e = Release.at(new Date(Date.parse(wk()) + 7 * 864e5).toISOString().slice(0, 10)) - Date.now(), d = Math.floor(e / 864e5), h = Math.floor(e / 36e5) % 24; return d ? `ещё ${pl(d, 'день', 'дня', 'дней')} ${h} ч` : `ещё ${h} ч ${Math.floor(e / 6e4) % 60} мин`; };
  // ---------- экран ----------
  function open() {
    if (el) return; el = document.createElement('div'); el.className = 'xm9 wc9'; document.body.appendChild(el); document.body.classList.add('xm9-on'); el.addEventListener('click', click); el.addEventListener('input', (e) => { if (e.target.matches('[data-wcq]')) { q = e.target.value; const L = el.querySelector('.wc-l'); if (L) L.innerHTML = rows(); } });
    try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ }
    el.innerHTML = '<main><p class="x9-p">Загружаем игроков</p></main>'; view = 'load';
    Squad.loadPos().then(() => { if (!el) return; XDraft.pool(); go('home'); load(); if (typeof Track !== 'undefined' && Track.mark) Track.mark('xm:wch', 'Испытание недели'); }).catch(() => { if (el) el.innerHTML = `<main><p class="x9-p">Не получилось загрузить игроков. Проверь интернет.</p>${b('close', 'Закрыть')}</main>`; });
  }
  function close() { if (!el) return; el.remove(); el = null; document.body.classList.remove('xm9-on'); try { if (typeof TG !== 'undefined' && TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } if (typeof FCM !== 'undefined' && Screens.current === 'hub' && FCM.render) FCM.render(); }
  function back() { if (!el || el.hidden) return false; if (view === 'home' || view === 'load') close(); else go(view === 'pick' ? 'team' : 'home'); return true; }
  function go(v, a = null) { view = v; arg = a; q = ''; draw(); if (el) el.querySelector('main').scrollTop = 0; }
  function frame(t, s, main, foot = '') { const o = el.querySelector('main'), y = o ? o.scrollTop : 0; el.innerHTML = `<header><button data-wc="back" aria-label="Назад">←</button><div><h2>${t}</h2>${s ? `<small>${s}</small>` : ''}</div></header><main>${main}</main>${foot ? `<footer>${foot}</footer>` : ''}`; el.querySelector('main').scrollTop = y; }
  const draw = () => { if (el) el.classList.toggle('tm9', view === 'team'); if (el) ({ home, team, pick, over, load: () => {} })[view](); };
  // ---------- таблица ----------
  function load() {
    if (typeof Board === 'undefined' || !Board.ready()) return; const w = wk(), p = new Date(Date.parse(w) - 7 * 864e5).toISOString().slice(0, 10), ask = (k) => Board.post('/top', { scope: 'game', game: 'wch:' + k }).then((r) => (r && r.ok ? r : null)).catch(() => null);
    ask(w).then((r) => { top = r; if (el && view === 'home') draw(); }); if (!prev || prev.w !== p) ask(p).then((r) => { prev = { w: p, r }; if (el && view === 'home') draw(); });
  }
  const send = (v) => { if (typeof Board === 'undefined' || !Board.ready() || !v) return Promise.resolve(); const u = Store.d.user || {}; return Board.post('/score', { xp: Store.d.stats.xp, nick: u.nick, emoji: u.emoji, gw: { ['wch:' + wk()]: v } }).catch(() => { S().late = 1; Store.save(); }); };
  function table() {
    if (typeof Board === 'undefined' || !Board.ready()) return '<p class="x9-p">Таблица видна в Telegram</p>'; if (!top) return '<p class="x9-p">Загружаем таблицу</p>'; if (!top.rows.length) return '<p class="x9-p">Пока никто не сыграл. Будь первым!</p>';
    const L = top.rows.slice(0, 10), row = (n, r) => `<div class="${r.me ? 'me' : ''}"><i>${n}</i><b>${esc(r.nick)}</b><span>${W().read(r.score).p}<small>${sign(W().read(r.score).d)}</small></span></div>`;
    return `<section class="wc-t">${L.map((r, i) => row(i + 1, r)).join('')}${top.me && !L.some((r) => r.me) ? row(top.me.place, { me: 1, nick: Store.d.user.nick || 'Ты', score: top.me.score }) : ''}</section>`;
  }
  // ---------- главный экран испытания ----------
  function home() {
    const s = S(), t = T(), R = s.run, tries = W().TRIES - s.n, champ = prev && prev.r && prev.r.rows[0], F = foes();
    const logV = F.map((f, i) => { const x = R && R.log[i]; return `<div class="${x ? (x[0] > x[1] ? 'w' : x[0] === x[1] ? 'd' : 'l') : R && i === R.log.length ? 'n' : ''}">${crest(f.club, 40)}<b>${esc(f.name)}</b><span>${x ? x.join(':') : XD.teamRating(f.xi)}</span></div>`; }).join('');
    const foot = R ? b('play', R.rec ? 'Продолжить матч' : `Играть матч ${R.log.length + 1} из ${W().MATCHES}`, 'go') : tries > 0 ? b('team', s.n ? 'Новый заход' : 'Собрать состав', 'go') : '<p class="x9-p c">Все заходы сыграны. Новое испытание в понедельник</p>';
    const rest = Math.max(0, tries - (R ? 1 : 0)), lim = t.one || t.lg || t.max || t.star || t.small;
    frame('Испытание недели', left(), `<section class="wc-h n3"><div class="t"><h3>${esc(t.t)}</h3><p>${esc(t.d)}${lim ? `. Бюджет ${t.money} млн` : ''}</p></div><img src="img/i3/week.webp?v=1" alt=""><div class="s"><span><small>Лучший</small><b>${s.best ? W().read(s.best).p : '–'}</b></span><span><small>Место</small><b>${top && top.me ? top.me.place : '–'}</b></span><span><small>Заходы</small><b>${rest} из ${W().TRIES}</b></span></div></section>
      <h3>${R ? 'Этот заход' : 'Пять матчей'}</h3><section class="wc-5">${logV}</section><h3>Таблица${top && top.total ? ` <small>${top.total}</small>` : ''}</h3>${champ ? `<section class="wc-c"><img src="img/i3/wl.webp?v=1" alt=""><span><small>Чемпион прошлой недели</small><b>${esc(champ.nick)}</b></span><em>${pl(W().read(champ.score).p, 'очко', 'очка', 'очков')}</em></section>` : ''}${table()}<p class="x9-p">Победа 3 очка, ничья 1. Считается лучший заход. Твои карточки не влияют.</p>`, foot);
    if (s.late) { delete s.late; Store.save(); send(s.best); }
  }
  let fc = null; const foes = () => { if (!fc || fc.w !== wk()) fc = { w: wk(), L: W().foes(T(), XDraft.pool(), XMatch.clubTeam) }; return fc.L; };
  // ---------- состав ----------
  const nm9 = (p) => { const s = sur(p); if (!/^(Жуниор|Младший|Джуниор)$/.test(s)) return s; return String(typeof ruName === 'function' ? ruName(p.name) : p.name).split(' ')[0]; };
  const PT9 = '<svg class="wc-ln" viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true"><path d="M4 4H96V126H4ZM4 65H96M25 4V23H75V4M25 126V107H75V126M38 4V11H62V4M38 126V119H62V126" /></svg><i class="wc-ci"></i>';
  function team() {
    const s = S(), t = T(), X = xi(), bad = W().check(t, X), c = W().cost(X), n = X.filter(Boolean).length, rest = t.money - c;
    const Y = XD.FORMATIONS[s.form].slots.map((z) => z.y), y0 = Math.min(...Y), y1 = Math.max(...Y), yy = (y) => (11 + (y - y0) / (y1 - y0 || 1) * 79).toFixed(1); // линии растянуты на всё поле, чтобы плашки не налезали
    frame('Твой состав', esc(t.d), `<div class="wc-m ${rest < 0 ? 'bad' : ''}"><span><small>${rest < 0 ? 'Перебор' : 'Осталось'}</small><b>${Math.abs(rest)} млн</b></span><i><u style="width:${Math.min(100, Math.round(100 * c / t.money))}%"></u></i><span><small>Рейтинг</small><b>${n ? XD.teamRating(X.filter(Boolean)) : '—'}</b></span>${n === 11 ? `<span><small>Химия</small><b>${XD.chem('new', s.form, X).total}</b></span>` : ''}</div>
      <div class="wc-fm">${Object.keys(XD.FORMATIONS).map((f) => `<button class="${f === s.form ? 'on' : ''}" data-wc="form:${f}">${f}</button>`).join('')}</div>
      <div class="wc-pt">${PT9}${XD.FORMATIONS[s.form].slots.map((z, i) => { const p = X[i]; return `<button data-wc="slot:${i}" class="${p ? 'p' : 'e'}" style="left:${Math.max(12, Math.min(88, z.x))}%;top:${yy(z.y)}%">${p ? `${XModes.kit.faceOf(p) || '<i></i>'}<span><em>${esc(nm9(p))}</em><b>${p.r}</b><u>${W().price(p)} млн</u></span>` : `<i>+</i><span><em>${XD.RU[z.pos]}</em></span>`}</button>`; }).join('')}</div>
      ${n === 11 && bad.length ? `<p class="x9-p c">${bad[0]}</p>` : ''}`, `${b('auto', n === 11 ? 'Заново' : 'Собрать быстро', 'dim')}${b('start', n < 11 ? `Ещё ${pl(11 - n, 'игрок', 'игрока', 'игроков')}` : 'Начать', bad.length ? 'go off' : 'go')}`);
    const f9 = el.querySelector('.wc-fm .on'); if (f9) f9.parentNode.scrollLeft = f9.offsetLeft - f9.parentNode.clientWidth / 2 + f9.clientWidth / 2;
  }
  function list() { const s = S(), n = normName(q); return W().choices(T(), XDraft.pool(), s.form, xi(), +arg).filter((x) => !n || normName(x.p.name).includes(n) || normName(typeof ruName === 'function' ? ruName(x.p.name) : '').includes(n) || normName(x.p.club).includes(n)).sort((x, y) => y.ok - x.ok); }
  const rows = () => { const L = list().slice(0, 60); return L.length ? L.map((x) => `<button data-wc="take:${esc(x.p.name)}" class="${x.ok ? '' : 'no'}">${XModes.kit.faceOf(x.p) || '<i></i>'}<b>${esc(sur(x.p))}<small>${x.p.flag || ''} ${esc(x.p.club)}</small></b><strong>${x.p.r}</strong><em>${x.c} млн</em></button>`).join('') : '<p class="x9-p c">Никого не нашли</p>'; };
  function pick() { const s = S(), z = XD.FORMATIONS[s.form].slots[+arg], has = s.xi[+arg], rest = T().money - W().cost(xi().filter((_, i) => i !== +arg)); frame(XD.RU[z.pos], `Осталось ${rest} млн`, `<input class="wc-q" data-wcq placeholder="Имя или клуб" autocomplete="off" value="${esc(q)}"><section class="wc-l">${rows()}</section>`, has ? b(`drop:${arg}`, 'Освободить место', 'dim') : ''); }
  function setForm(f) { // новая схема: кто подходит, остаётся
    const s = S(), old = xi().filter(Boolean), out = Array(11).fill(''), used = new Set(); [0, 1].forEach((k) => XD.FORMATIONS[f].slots.forEach((z, i) => { if (out[i]) return; const p = old.find((x) => !used.has(x.name) && (k ? x.pos.includes(z.pos) : x.pos[0] === z.pos)); if (p) { out[i] = p.name; used.add(p.name); } })); s.form = f; s.xi = out; Store.save();
  }
  // ---------- матч ----------
  function play() {
    const s = S(), R = s.run; if (!R) return go('home'); const i = R.log.length, f = foes()[i], X = xi(); if (!f || X.some((p) => !p)) { s.run = null; Store.save(); return go('home'); }
    const U = Store.d.user || {}, week = s.week, show = () => { if (el) el.hidden = false; try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } }; el.hidden = true;
    const ok = Match11.open({ me: 0, T: [{ form: s.form, sys: 'new', xi: X, name: U.nick || 'Ты', emo: U.emoji || '⚽' }, { form: f.form, sys: 'new', xi: f.xi, name: f.name, club: f.club, emo: '🌍' }], seed: W().hash(week + s.n + ':' + i), level: i < 2 ? 'normal' : 'hard', title: `Матч ${i + 1} из ${W().MATCHES}`, rec: R.rec || null,
      save: (r) => { R.rec = r; Store.save(true); }, leave: () => { show(); go('home'); },
      end: (r) => { show(); if (Store.d.wch !== s) return go('home'); R.rec = null; R.log.push(r.score.slice(0, 2)); const w = r.score[0] > r.score[1]; if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(w, 'xm:wch')); if (w && typeof confetti === 'function') confetti(); if (R.log.length >= W().MATCHES) finish(); else { Store.save(true); go('home'); } } });
    if (!ok) { show(); draw(); }
  }
  function finish() { const s = S(), log = s.run.log, v = W().score(log), rec = v > s.best; s.n++; s.run = null; if (rec) s.best = v; Store.save(true); go('over', { log, v, rec }); if (rec) send(v).then(() => setTimeout(load, 600)); }
  function over() { const x = arg, F = foes(); frame('Заход сыгран', T().t, `<div class="x9-res ${x.rec ? 'w' : ''}"><strong>${W().read(x.v).p}</strong><b>${plural(W().read(x.v).p, 'очко', 'очка', 'очков')} из ${W().MATCHES * 3}</b><small>Мячи ${sign(W().read(x.v).d)}${x.rec ? '. Это твой лучший результат' : `. Лучший: ${res(S().best)}`}</small></div><section class="wc-f">${x.log.map((r, i) => `<div class="${r[0] > r[1] ? 'w' : r[0] === r[1] ? 'd' : 'l'}">${crest(F[i].club, 34)}<b>${esc(F[i].name)}</b><span>${r.join(':')}</span></div>`).join('')}</section>`, `${b('share', 'Поделиться', 'dim')}${b('go:home', 'К таблице', 'go')}`); }
  function share() { const x = arg, t = `🏆 Испытание недели «${T().t}»: ${res(x.v)}\n${x.log.map(([a, c]) => (a > c ? '🟩' : a === c ? '🟨' : '🟥')).join('')}\nСможешь лучше?`, url = appLink('week'); try { if (TG && TG.openTelegramLink) return TG.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(t)}`); } catch (e) { /* не в Telegram */ } if (navigator.clipboard) navigator.clipboard.writeText(`${t}\n${url}`).then(() => toast('Скопировано'), () => {}); }
  function click(e) {
    const t = e.target.closest('[data-wc]'); if (!t || t.classList.contains('off')) return; const k = t.dataset.wc, a = k.split(':')[0], v = k.slice(a.length + 1), s = S(); Sound.play('tap');
    if (a === 'back') back(); else if (a === 'close') close(); else if (a === 'go') go(v); else if (a === 'team') go('team'); else if (a === 'play') play(); else if (a === 'share') share(); else if (a === 'slot') go('pick', v);
    else if (a === 'form') { setForm(v); draw(); } else if (a === 'auto') { s.xi = W().auto(T(), XDraft.pool(), s.form).map((p) => (p ? p.name : '')); Store.save(); draw(); }
    else if (a === 'take') { if (t.classList.contains('no')) return toast('На него не хватит денег'); s.xi[+arg] = v; Store.save(); go('team'); } else if (a === 'drop') { s.xi[+v] = ''; Store.save(); go('team'); }
    else if (a === 'start') { if (W().check(T(), xi()).length || s.run || s.n >= W().TRIES) return; s.run = { log: [], rec: null }; Store.save(true); play(); }
  }
  // подпись для плитки в меню
  const sub = () => { try { const s = S(), t = T(); return s.run ? `Матч ${s.run.log.length + 1} из ${W().MATCHES}` : s.best ? `${t.t}. Твой результат: ${pl(W().read(s.best).p, 'очко', 'очка', 'очков')}` : t.t; } catch (e) { return 'Одно условие на всех'; } };
  return { open, close, back, sub, get isOpen() { return !!el; }, get fresh() { try { const s = S(); return !s.best && !s.run; } catch (e) { return false; } } };
})();
