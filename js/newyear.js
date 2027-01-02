// Новый год (02.01): серия из 20 карточек (ECON.ny в js/economy.js): 15 из паков, 3 за ИПК, 2 за задания. До 20 января.
// Пока только на тестовой (CONFIG.stage). Сохранение: Store.d.ny9 = { q: { задание: сколько }, t: { t1, t2 — забрана } }.
'use strict';
const NewYear = (() => {
  const END = '2027-01-20'; let el = null;
  const Q = [['play', 'Сыграй 5 матчей', 'end', 5, 'match'], ['div', 'Выиграй 3 матча в дивизионе', 'win:div:match', 3, 'match'], ['sbc', 'Сдай 2 состава в ИПК', 'sbc', 2, 'sbc'], ['pack', 'Открой 5 паков', 'pack', 5, 'store'], ['draft', 'Сыграй матч в драфте', 'end:act:xdraft', 1, 'draft']];
  const end = () => Release.at(END), on = () => { try { return typeof CONFIG !== 'undefined' && !!CONFIG.stage && Date.now() < end(); } catch (e) { return false; } };
  const S = () => { const d = Store.d; if (!d.ny9 || typeof d.ny9 !== 'object') d.ny9 = {}; d.ny9.q = d.ny9.q || {}; return d.ny9; };
  const list = () => Cards.all().filter((c) => c.rar === 'ny').sort((a, b) => b.r - a.r), from = (s) => list().filter((c) => c.nySrc[0] === s).sort((a, b) => (s === 'p' ? 0 : a.r - b.r)), done = (q) => (S().q[q[0]] || 0) >= q[3], n = () => Q.filter(done).length;
  // две карты за задания: первая за три любых, вторая за все пять
  const T = [['t1', 3], ['t2', 5]], got = (k) => !!(S().t && S().t[k]), ready = () => T.filter(([k, need]) => n() >= need && !got(k)), hot = () => on() && ready().length > 0;
  function ev(e, game) { if (!on()) return; const s = S(); let ch = 0; Q.forEach((q) => { if (q[2] === e || (game && q[2] === `${e}:${game}`)) if (!done(q)) { s.q[q[0]] = (s.q[q[0]] || 0) + 1; ch = 1; if (done(q)) setTimeout(() => toast(ready().length ? 'Новый год: забери карту' : `Новый год: ${q[1]} ✓`), 1600); } }); if (ch) Store.save(); }
  const card = (s) => (list().find((c) => c.nySrc === s) || {}).key;
  const sbc = () => [['s1', 'Зимняя пятёрка', 'Пятеро с рейтингом 82.', 5, [{ t: 'rating', v: 82 }], 2], ['s2', 'Праздничный состав', 'Одиннадцать игроков из шести стран, рейтинг 83.', 11, [{ t: 'rating', v: 83 }, { t: 'diff', k: 'nat', min: 6 }], 3], ['s3', 'Бой курантов', 'Одиннадцать игроков, рейтинг 85.', 11, [{ t: 'rating', v: 85 }], 4]]
    .map(([s, title, desc, k, req, diff], i) => ({ id: 'ny:' + (i + 1), cat: 'ny', ico: String(i + 1), diff, title, desc, n: k, req, reward: { card: card(s) }, limit: 1, ends: end() })).filter((x) => x.reward.card);
  // ---------- экран ----------
  const snow = '<i class="ny-sn a"></i><i class="ny-sn b"></i>';
  const left = () => { const m = Math.max(0, end() - Date.now()), d = Math.floor(m / 864e5); return d ? `Ещё ${d} ${plural(d, 'день', 'дня', 'дней')}` : `Ещё ${Math.max(1, Math.floor(m / 36e5))} ч`; };
  // связки: сколько карт серии из одной лиги или сборной; нажатие подсвечивает их
  const links = (L) => { const m = {}; L.forEach((c) => ['lg', 'nat'].forEach((k) => { const v = `${k}:${c[k]}`; (m[v] = m[v] || []).push(c); })); return Object.entries(m).filter(([, a]) => a.length > 1).sort((a, b) => b[1].length - a[1].length); };
  let lit = '';
  function draw9() {
    if (!el) return; const s = S(), L = list(), m0 = el.querySelector('main'), y = m0 ? m0.scrollTop : 0, k = n(), have = L.filter((c) => Cards.owned(c.key)).length, sb = sbc(), X = links(L), D = (Store.d.sbc && Store.d.sbc.done) || {};
    const is = (c) => !lit || `lg:${c.lg}` === lit || `nat:${c.nat}` === lit, cd = (c, tag, a = '') => `<button class="${Cards.owned(c.key) ? '' : 'no'} ${is(c) ? '' : 'off'}" data-ny="${a || 'c:' + esc(c.key)}">${Cards.html(c, { w: 104, base: true })}${tag ? `<em class="${tag[1] || ''}">${tag[0]}</em>` : ''}</button>`;
    el.innerHTML = `<header><button data-ny="back" aria-label="Назад">←</button><h2>Новый год</h2><span class="wz-t">${left()}</span></header><main>
      <section class="ny-h">${snow}<div class="ny-f">${[L[1], L[0], L[2]].map((c) => `<span>${Cards.html(c, { w: 130 })}</span>`).join('')}</div><b class="ny-n">${have}/${L.length}</b></section>
      <section class="ny-l">${X.map(([v, a]) => { const [t, q] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)]; return `<button class="${lit === v ? 'on' : ''}" data-ny="l:${esc(v)}" aria-label="${esc(q)}">${t === 'lg' ? `<img src="img/leagues/${Cards.LEAGUE_ICO[q]}.webp?v=2" alt="">` : `<u>${a[0].flag}</u>`}<b>${a.length}</b></button>`; }).join('')}</section>
      <h3>Задания</h3><section class="ny-t">${from('t').map((c, i) => { const [t, need] = T[i], ok = k >= need; return cd(c, got(t) ? ['✓', 'ok'] : ok ? ['Забрать', 'go'] : [`${k}/${need}`], got(t) || !ok ? '' : 'take:' + t); }).join('')}</section>
      <section class="ny-q">${Q.map((q) => { const v = Math.min(q[3], s.q[q[0]] || 0), ok = v >= q[3]; return `<button data-ny="go:${q[4]}" class="${ok ? 'ok' : ''}"><b>${q[1]}</b><em>${ok ? '✓' : `${v}/${q[3]}`}</em><i><u style="width:${v / q[3] * 100}%"></u></i></button>`; }).join('')}</section>
      <h3>ИПК</h3><section class="ny-g">${from('s').map((c, i) => cd(c, D[sb[i].id] ? ['✓', 'ok'] : ['Собрать', 'go'], D[sb[i].id] ? '' : 'go:sbc')).join('')}</section>
      <h3>В паках</h3><section class="ny-g">${from('p').map((c) => cd(c)).join('')}</section>
      <section class="ny-o">${[2, 3, 4].map((lv) => `<div>${PackOpen.art(lv, 'sm')}<b>${ECON.ny.chance[lv]}%</b></div>`).join('')}</section></main>`;
    el.querySelector('main').scrollTop = y;
  }
  function open() { if (el || !on()) return; lit = ''; el = document.createElement('div'); el.className = 'xm9 ny9'; document.body.appendChild(el); document.body.classList.add('xm9-on'); el.addEventListener('click', click); try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } draw9(); }
  function close() { if (!el) return; el.remove(); el = null; document.body.classList.remove('xm9-on'); try { if (typeof TG !== 'undefined' && TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } if (typeof FCM !== 'undefined' && Screens.current === 'hub' && FCM.render) FCM.render(); }
  const back = () => { if (!el) return false; close(); return true; };
  function take(t) { const s = S(); if (!ready().some(([k]) => k === t)) return; s.t = s.t || {}; s.t[t] = 1; const res = Cards.add([card(t)]); Store.save(true); draw9(); Cards.reveal(res, () => draw9()); }
  function click(e) {
    const t = e.target.closest('[data-ny]'); if (!t) return; e.stopPropagation(); const a = t.dataset.ny, v = a.slice(a.indexOf(':') + 1); Sound.play('tap');
    if (a === 'back') back(); else if (a.startsWith('l:')) { lit = lit === v ? '' : v; draw9(); } else if (a.startsWith('take:')) take(v); else if (a.startsWith('c:')) Cards.details(v);
    else if (a.startsWith('go:')) { close(); if (v === 'sbc') SBC.open('ny'); else if (v === 'draft') XDraft.open(); else FCM.open(v); }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-ny9]')) { e.preventDefault(); Sound.play('tap'); open(); } });
  return { on, ev, hot, sbc, links, list, open, close, back, Q, get isOpen() { return !!el; } };
})();
