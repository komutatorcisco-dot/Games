// Статистика игры для админа: Меню → Статистика. Считает сервер (/admin/stats, раз в 5 минут), доступ проверяет он же.
'use strict';
const AStats = (() => {
  let el = null, st = null, tab = 'now', sel = -1, err = '', busy = 0, lv = null, lvE = '', tm = 0; const TABS = [['now', 'Сейчас'], ['pl', 'Игроки'], ['gm', 'Игры'], ['st', 'Звёзды'], ['bot', 'Бот'], ['err', 'Ошибки']];
  const pl = (v, a, b, c) => { const x = Math.abs(v) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
  const n = (v) => Math.round(Number(v) || 0).toLocaleString('ru-RU'), plr = (v) => pl(v, 'игрок', 'игрока', 'игроков'), dm = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' }), when = (t) => new Date(t).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const box = (L) => `<section class="as-k">${L.filter(Boolean).map(([v, t, x]) => `<div><small>${t}</small><b>${v}</b>${x ? `<small>${x}</small>` : ''}</div>`).join('')}</section>`, h = (t) => `<h3>${t}</h3>`, none = (t) => `<p class="as-p">${t}</p>`;
  const list = (L, e) => (L.length ? `<section class="as-l">${L.map(([a, v, x]) => `<div><span><b>${a}</b>${x ? `<small>${x}</small>` : ''}</span><strong>${v}</strong></div>`).join('')}</section>` : none(e));
  const mins = (ms) => (!ms ? '' : ms < 6e4 ? `${Math.round(ms / 1000)} с` : `${Math.round(ms / 6e4)} мин`), diff = (a, b, t) => (b ? `${t} ${n(b)}` : '');
  // игроки по дням: снизу те, кто уже играл, сверху новые; по нажатию — числа за день
  function days() {
    const D = st.dau30 || st.dau14 || [], max = Math.max(1, ...D.map((d) => d.n)), i = sel >= 0 && sel < D.length ? sel : D.length - 1, d = D[i]; if (!d) return '';
    return `${h('По дням')}<section class="as-ch"><p><b>${dm(d.day)}</b><span>${n(d.n)} ${plr(d.n)}, новых ${n(d.fresh)}</span></p><div class="as-b">${D.map((x, k) => `<button data-as="day:${k}" class="${k === i ? 'on' : ''}" aria-label="${dm(x.day)}: ${x.n}, новых ${x.fresh}"><i class="f" style="height:${Math.min(x.fresh, x.n) / max * 100}%"></i><i class="r" style="height:${Math.max(0, x.n - x.fresh) / max * 100}%"></i></button>`).join('')}</div><footer><span>${dm(D[0].day)}</span><span>сегодня</span></footer><div class="as-lg"><span><i class="r"></i>играли раньше</span><span><i class="f"></i>новые</span></div>
      <details><summary>Списком</summary><table><tr><th>День</th><th>Всего</th><th>Новых</th></tr>${D.slice().reverse().map((x) => `<tr><td>${dm(x.day)}</td><td>${n(x.n)}</td><td>${n(x.fresh)}</td></tr>`).join('')}</table></details></section>`;
  }
  // пик онлайна по часам (МСК): сегодня столбиками, вчера бледной чертой за ними
  function hours() {
    const T = lv.hours, Y = lv.hoursWas, max = Math.max(1, ...T, ...Y), top = T.indexOf(Math.max(...T));
    return Math.max(...T, ...Y) ? `${h('Пик онлайна по часам')}<section class="as-ch"><p><b>Сегодня максимум ${n(T[top])}</b><span>${T[top] ? `в ${top}:00 по Москве` : ''}</span></p><div class="as-b as-h">${T.map((v, i) => `<span title="${i}:00, сегодня ${v}, вчера ${Y[i]}"><i class="y" style="height:${Y[i] / max * 100}%"></i><i class="r" style="height:${v / max * 100}%"></i></span>`).join('')}</div><footer><span>0:00</span><span>12:00</span><span>23:00</span></footer><div class="as-lg"><span><i class="r"></i>сегодня</span><span><i class="y"></i>вчера</span></div></section>` : '';
  }
  const V = {
    now: () => { if (!lv) return none(lvE || 'Считаем'); const m = Math.max(1, ...lv.modes.map((g) => g.n)), sk = lv.seek.reduce((a, s) => a + s.n, 0), today = lv.played.reduce((a, g) => a + g.today, 0);
      return `<section class="as-now"><b>${n(lv.total)}</b><span>${plr(lv.total)} в игре сейчас<small>за последние 5 минут</small></span></section>
      ${box([[n(lv.visits), 'Заходили сегодня', `вчера ${n(lv.visitsWas)}`], [n(today), 'Онлайн-матчей сегодня'], [n(lv.matches), 'Матчей идёт сейчас'], [n(sk), 'Ищут соперника', lv.seek.map((s) => esc(s.title.replace(', онлайн', ''))).join(', ')]])}
      ${lv.app && lv.app.all ? `${h('Игра без интернета')}${box([[n(lv.app.all), 'Установили', `с входом из Telegram ${n(lv.app.tg)}`], [n(lv.app.today), 'Играли сегодня', `вчера ${n(lv.app.yest)}`], [n(lv.app.week), 'За 7 дней']])}${list(lv.app.games.map((g) => [esc(g.title), n(g.n)]), '')}` : ''}
      ${h('Где сейчас игроки')}${lv.modes.length ? `<section class="as-l">${lv.modes.map((g) => `<div class="g"><span><b>${esc(g.title)}</b></span><strong>${n(g.n)}</strong><i style="width:${g.n / m * 100}%"></i></div>`).join('')}</section>` : none('Сейчас никого')}
      ${lv.who.length ? `<details class="as-who"><summary>Показать по именам</summary>${list(lv.who.map((w) => [esc(w.nick), '', esc(w.title)]), '')}</details>` : ''}
      ${hours()}${lv.played.length ? `${h('Онлайн-матчи за 7 дней')}${list(lv.played.map((g) => [esc(g.title.replace(', онлайн', '')), n(g.week), `сегодня ${n(g.today)}`]), '')}` : ''}`; },
    pl: () => { const D = st.dau30 || st.dau14, t = D[D.length - 1] || { n: 0 }, y = D[D.length - 2] || { n: 0 };
      return `${box([[n(t.n), 'Сегодня', diff(t.n, y.n, 'вчера')], st.live !== undefined && [n(st.live), 'Сейчас в игре'], [n(st.newToday), 'Новых сегодня'], [n(st.wau), 'За 7 дней', diff(st.wau, st.wau0, 'до этого')], st.mau !== undefined && [n(st.mau), 'За 30 дней'], [n(st.total), 'Всего игроков', st.new7 ? `за неделю +${n(st.new7)}` : '']])}${days()}
      ${h('Возвращаются')}${list([st.ret1 !== undefined && ['На следующий день', `${st.ret1}%`], ['Через неделю и позже', `${st.ret7}%`], st.ret30 !== undefined && ['Через месяц и позже', `${st.ret30}%`], ['Дней в игре на человека', String(st.avgDays).replace('.', ',')]].filter(Boolean), '')}
      ${h('Откуда играют')}${list(st.platforms.map((p) => [esc({ ios: 'iPhone', android: 'Android', tdesktop: 'Компьютер', macos: 'Mac', web: 'Браузер', weba: 'Браузер', webk: 'Браузер' }[p.platform] || p.platform || 'Неизвестно'), n(p.n)]), 'Пока пусто')}`; },
    gm: () => { const m = Math.max(1, ...st.games.map((g) => g.players)); return `${h('Во что играют за 7 дней')}${st.games.length ? `<section class="as-l">${st.games.slice().sort((a, b) => b.players - a.players).map((g) => `<div class="g"><span><b>${esc(g.title || g.game)}</b><small>${[`открыли ${n(g.opens)}`, g.ends ? `доиграли ${n(g.ends)}` : '', g.ends && g.avgms ? `партия ${mins(g.avgms)}` : ''].filter(Boolean).join(', ')}</small></span><strong>${n(g.players)}<small>${plr(g.players)}</small></strong><i style="width:${g.players / m * 100}%"></i></div>`).join('')}</section>` : none('За неделю пока никто не играл')}
      ${box([[n(st.online), 'Матчей онлайн за 7 дней'], [n(st.clubs), 'Клубов', `в них ${n(st.inClubs)} ${plr(st.inClubs)}`]])}${st.divs ? `${h('Дивизионы')}${box([[n(st.divSum.n), 'Играли в дивизионах'], [n(st.divSum.w + st.divSum.dr + st.divSum.l), 'Матчей всего', st.divSum.w + st.divSum.dr + st.divSum.l ? `побед ${Math.round(st.divSum.w / (st.divSum.w + st.divSum.dr + st.divSum.l) * 100)}%` : ''], [n(st.wl.n), 'В викенд-лиге', `матчей ${n(st.wl.m)}`], [n(st.wl.best), 'Лучший результат', 'побед за выходные']])}${h('Кто где играет')}${list(st.divs.map((d) => [Division.name(d.i), n(d.n)]), 'Пока пусто')}${h('Лучшие в дивизионах')}${list(st.topDiv.map((u, i) => [`${i + 1}. ${esc(u.nick || 'Игрок')}`, n(u.pts), `${Division.name(Division.idx(u.pts))}. Победы ${n(u.w)}, ничьи ${n(u.dr)}, поражения ${n(u.l)}`]), 'Пока пусто')}` : ''}`; },
    st: () => { const a = st.money.reduce((x, m) => x + (m.stars || 0), 0); return `${box([[n(st.money7.stars), 'За 7 дней', `покупок ${n(st.money7.n)}`], st.money30 && [n(st.money30.stars), 'За 30 дней', `покупок ${n(st.money30.n)}`], [n(a), 'За всё время'], st.payers !== undefined && [n(st.payers), 'Купили хоть раз', st.total ? `${(st.payers / st.total * 100).toFixed(1).replace('.', ',')}% игроков` : '']])}${h('Что покупают')}${list(st.money.filter((m) => m.stars > 0).map((m) => [esc(m.title || m.item), n(m.stars), `${n(m.n)} шт.`]), 'Покупок пока нет')}<p class="as-p">Все суммы в звёздах Telegram.</p>`; },
    bot: () => `${box([[n(st.reach), 'Можно написать'], st.bot && [n(st.bot.all), 'Запускали бота'], st.bot && [n(st.bot.off), 'Недоступны боту'], [n(st.reminded), 'Напоминаний сегодня'], [n(st.remindOff), 'Отключили напоминания'], st.refs && [n(st.refs.all), 'Пришли от друзей', `за неделю ${n(st.refs.w)}`]])}<p class="as-p">В самом боте команда /stats присылает эту же сводку текстом.</p>`,
    err: () => (st.reports.length ? st.reports.map((r) => `<section class="as-e"><b>${esc(r.nick || 'Игрок')}</b><small>${when(r.ts)}</small><p>${esc(r.text)}</p><small>${esc(r.info || '')}</small></section>`).join('') : none('Никто не писал об ошибках')),
  };
  function draw() {
    if (!el) return; const y = el.querySelector('.as-s'), top = y ? y.scrollTop : 0, wo = el.querySelector('.as-who[open]'), nv = el.querySelector('nav'), nx = nv ? nv.scrollLeft : 0, at = tab === 'now' ? lv && lv.at : st && st.at;
    el.innerHTML = `<div class="as-bg" data-as="close"></div><section class="as-s" role="dialog" aria-modal="true" aria-label="Статистика"><header><div><h2>Статистика</h2><small>${at ? (tab === 'now' ? `Обновлено в ${new Date(at).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : `Посчитано ${when(at)}`) : ''}</small></div><button data-as="close" aria-label="Закрыть">✕</button></header><nav role="tablist">${TABS.map(([k, t]) => `<button role="tab" aria-selected="${tab === k}" data-as="tab:${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</nav><main>${tab === 'now' ? V.now() : st ? V[tab]() : err ? `<p class="as-p">${err}</p><button class="as-r" data-as="load">Попробовать ещё раз</button>` : '<p class="as-p">Считаем</p>'}</main></section>`;
    el.querySelector('.as-s').scrollTop = top; el.querySelector('nav').scrollLeft = nx; if (wo && el.querySelector('.as-who')) el.querySelector('.as-who').open = true;
  }
  const ask = (more) => { const W = window.Telegram && window.Telegram.WebApp; return fetch(`${CONFIG.api}/admin/stats`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: (W && W.initData) || '', ...more }) }).then((x) => x.json()); };
  // «Сейчас» обновляется сама каждые 20 секунд, пока открыта
  async function live() {
    clearTimeout(tm); if (!el) return; const me = el;
    if (tab === 'now' && !document.hidden) { try { const r = await ask({ live: 1 }); if (el !== me) return; if (r.ok && r.modes) { lv = r; lvE = ''; } else lvE = r.error === 'forbidden' ? 'Статистику видит только админ. Напиши боту /admin и код.' : 'Сервер не ответил, пробую ещё.'; } catch (e) { lvE = 'Нет связи с сервером, пробую ещё.'; } if (el !== me) return; if (tab === 'now') draw(); }
    clearTimeout(tm); tm = setTimeout(live, 20000);
  }
  async function load() {
    if (busy) return; busy = 1; err = ''; draw();
    try { const r = await ask(); if (r.ok) st = r; else err = r.error === 'forbidden' ? 'Статистику видит только админ. Напиши боту /admin и код.' : 'Сервер не ответил.'; } catch (e) { err = 'Нет связи с сервером.'; }
    busy = 0; draw();
  }
  const close = () => { clearTimeout(tm); if (el) el.remove(); el = null; }, key = (e) => { if (e.key === 'Escape') { close(); removeEventListener('keydown', key); } };
  function open() {
    if (el) return; sel = -1; st = null; lv = null; lvE = ''; tab = 'now'; el = document.createElement('div'); el.className = 'as-win'; document.body.appendChild(el); addEventListener('keydown', key);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-as]'); if (!b) return; const [a, v] = b.dataset.as.split(':'); Sound.play('tap'); if (a === 'close') return close(); if (a === 'load') return load(); if (a === 'tab') { tab = v; if (v === 'now') live(); else if (!st && !busy) load(); el.querySelector('.as-s').scrollTop = 0; } else if (a === 'day') sel = +v; draw(); });
    el.addEventListener('pointerover', (e) => { const b = e.pointerType === 'mouse' && e.target.closest('[data-as^="day:"]'); if (b && +b.dataset.as.slice(4) !== sel) { sel = +b.dataset.as.slice(4); const o = el.querySelector('.as-b .on'), D = st.dau30 || st.dau14, d = D[sel]; if (o) o.classList.remove('on'); b.classList.add('on'); el.querySelector('.as-ch p').innerHTML = `<b>${dm(d.day)}</b><span>${n(d.n)} ${plr(d.n)}, новых ${n(d.fresh)}</span>`; } });
    draw(); live();
  }
  return { open, close };
})();
