// Новый год (02.01): серия из 12 карточек (NY_CARDS в js/cards.js), пять заданий и три испытания ИПК. До 20 января.
// Пока только на тестовой (CONFIG.stage). Из паков серия не падает: шансы ещё не согласованы.
// Сохранение: Store.d.ny9 = { q: { задание: сколько }, offer: [3 карты], got }.
'use strict';
const NewYear = (() => {
  const END = '2027-01-20'; let el = null;
  const Q = [['play', 'Сыграй 5 матчей', 'end', 5, 'match'], ['div', 'Выиграй 3 матча в дивизионе', 'win:div:match', 3, 'match'], ['sbc', 'Сдай 2 состава в ИПК', 'sbc', 2, 'sbc'], ['pack', 'Открой 5 паков', 'pack', 5, 'store'], ['draft', 'Сыграй матч в драфте', 'end:act:xdraft', 1, 'draft']];
  const end = () => Release.at(END), on = () => { try { return typeof CONFIG !== 'undefined' && !!CONFIG.stage && Date.now() < end(); } catch (e) { return false; } };
  const S = () => { const d = Store.d; if (!d.ny9 || typeof d.ny9 !== 'object') d.ny9 = {}; d.ny9.q = d.ny9.q || {}; return d.ny9; };
  const list = () => Cards.all().filter((c) => c.rar === 'ny').sort((a, b) => b.r - a.r), done = (q) => (S().q[q[0]] || 0) >= q[3], all = () => Q.every(done), hot = () => on() && all() && !S().got;
  const sub = () => { const n = Q.filter(done).length; return hot() ? 'Выбери свою карту' : S().got ? `Карты серии: ${list().filter((c) => Cards.owned(c.key)).length} из 12` : `Задания: ${n} из ${Q.length}`; };
  function ev(e, game) { if (!on()) return; const s = S(); let ch = 0; Q.forEach((q) => { if (q[2] === e || (game && q[2] === `${e}:${game}`)) if (!done(q)) { s.q[q[0]] = (s.q[q[0]] || 0) + 1; ch = 1; if (done(q)) setTimeout(() => toast(all() ? 'Новогодние задания выполнены: выбери карту' : `Новый год: ${q[1]} ✓`), 1600); } }); if (ch) Store.save(); }
  const mix = (L) => L.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const draw = () => { const L = list(), n = L.filter((c) => !Cards.owned(c.key)); return mix(n.length ? n : L)[0].key; };
  const sbc = () => [['ny:1', 'Зимняя пятёрка', 'Пятеро с рейтингом 82.', 5, [{ t: 'rating', v: 82 }], 2], ['ny:2', 'Праздничный состав', 'Одиннадцать игроков из шести стран, рейтинг 83.', 11, [{ t: 'rating', v: 83 }, { t: 'diff', k: 'nat', min: 6 }], 3], ['ny:3', 'Бой курантов', 'Одиннадцать игроков, рейтинг 85.', 11, [{ t: 'rating', v: 85 }], 4]]
    .map(([id, title, desc, n, req, diff], i) => ({ id, cat: 'ny', ico: String(i + 1), diff, title, desc, n, req, reward: { ny: 1 }, limit: 1, ends: end() }));
  const art = (w) => Cards.html(list()[0], { w });
  // ---------- экран ----------
  const snow = '<i class="ny-sn a"></i><i class="ny-sn b"></i>';
  const left = () => { const m = Math.max(0, end() - Date.now()), d = Math.floor(m / 864e5); return d ? `Ещё ${d} ${plural(d, 'день', 'дня', 'дней')}` : `Ещё ${Math.max(1, Math.floor(m / 36e5))} ч`; };
  function draw9() {
    if (!el) return; const s = S(), L = list(), m0 = el.querySelector('main'), y = m0 ? m0.scrollTop : 0, n = Q.filter(done).length, have = L.filter((c) => Cards.owned(c.key)).length;
    el.innerHTML = `<header><button data-ny="back" aria-label="Назад">←</button><h2>Новый год</h2><span class="wz-t">${left()}</span></header><main>
      <section class="ny-h">${snow}<div class="ny-f">${[L[2], L[0], L[1]].map((c) => `<span>${Cards.html(c, { w: 130 })}</span>`).join('')}</div></section>
      <h3>Задания <small>${n} из ${Q.length}</small></h3><section class="ny-q">${Q.map((q) => { const v = Math.min(q[3], s.q[q[0]] || 0), ok = v >= q[3]; return `<button data-ny="go:${q[4]}" class="${ok ? 'ok' : ''}"><b>${q[1]}</b><em>${ok ? '✓' : `${v}/${q[3]}`}</em><i><u style="width:${v / q[3] * 100}%"></u></i></button>`; }).join('')}
        <div class="ny-w">${s.got ? 'Карта за задания уже в клубе' : 'За все пять выберешь 1 карту из 3'}</div></section>
      <h3>ИПК</h3><button class="ny-s" data-ny="go:sbc"><img src="img/i3/sbc.webp?v=1" alt=""><b>Три испытания</b><em>Открыть</em></button>
      <h3>Серия <small>${have} из ${L.length}</small></h3><section class="ny-g">${L.map((c) => `<button class="${Cards.owned(c.key) ? '' : 'no'}" data-ny="c:${esc(c.key)}">${Cards.html(c, { w: 104, base: true })}</button>`).join('')}</section></main>
      ${all() && !s.got ? '<footer><button class="x9-b go" data-ny="pick">Выбрать карту</button></footer>' : ''}`;
    el.querySelector('main').scrollTop = y;
  }
  function open() { if (el || !on()) return; el = document.createElement('div'); el.className = 'xm9 ny9'; document.body.appendChild(el); document.body.classList.add('xm9-on'); el.addEventListener('click', click); try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } draw9(); }
  function close() { if (!el) return; el.remove(); el = null; document.body.classList.remove('xm9-on'); try { if (typeof TG !== 'undefined' && TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } if (typeof FCM !== 'undefined' && Screens.current === 'hub' && FCM.render) FCM.render(); }
  const back = () => { if (!el) return false; const p = el.querySelector('.ny-p'); if (p) p.remove(); else close(); return true; };
  // выбор 1 из 3: набор запоминается, перезаход его не меняет
  function pick() {
    const s = S(); if (!all() || s.got) return; if (!s.offer) { const L = list(), n = L.filter((c) => !Cards.owned(c.key)); s.offer = mix(n.length >= 3 ? n : L).slice(0, 3).map((c) => c.key); Store.save(); }
    const p = document.createElement('div'); p.className = 'ny-p'; p.innerHTML = `${snow}<h2>Выбери одну</h2><div>${s.offer.map((k, i) => `<button data-ny="take:${esc(k)}" style="--i:${i}">${Cards.html(Cards.get(k), { w: 130 })}</button>`).join('')}</div>`; el.appendChild(p); Sound.play('goal');
  }
  function take(k) { const s = S(); if (s.got || !s.offer || !s.offer.includes(k)) return; s.got = k; const res = Cards.add([k]); Store.save(true); const p = el.querySelector('.ny-p'); if (p) p.remove(); draw9(); Cards.reveal(res, () => draw9()); }
  function click(e) {
    const t = e.target.closest('[data-ny]'); if (!t) return; e.stopPropagation(); const a = t.dataset.ny, v = a.slice(a.indexOf(':') + 1); Sound.play('tap');
    if (a === 'back') back(); else if (a === 'pick') pick(); else if (a.startsWith('take:')) take(v); else if (a.startsWith('c:')) Cards.details(v);
    else if (a.startsWith('go:')) { close(); if (v === 'sbc') SBC.open('ny'); else if (v === 'draft') XDraft.open(); else FCM.open(v); }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-ny9]')) { e.preventDefault(); Sound.play('tap'); open(); } });
  return { on, ev, sub, hot, sbc, draw, art, open, close, back, Q, get isOpen() { return !!el; } };
})();
