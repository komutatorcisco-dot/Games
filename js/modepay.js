// Награды новых режимов и аукциона (30.12). Все числа — здесь, в прежней шкале монет (на сервере ×10, ECON.earn.k).
//   play — за каждую игру: через Econ.play (дневной запас: дальше половина, потом 10%); once — один раз навсегда; week — раз в неделю.
// Пак не открывается сам: ждёт в mpay.pk, пока игрок не нажмёт кнопку. Сохранение: Store.d.mpay = { o: {ключ: 1}, wk, w: {ключ: 1}, pk: [уровни] }.
'use strict';
const MODE_PAY = {
  auction: { win: 40, win4: 60, second: 20, lose: 5, first: { c: 0, pack: 1 }, firstTeam: { c: 0, pack: 2 } },
  draft: { win: 30, lose: 5, streak: { 3: { c: 40, pack: 1 }, 5: { c: 80, pack: 2 }, 8: { c: 150, pack: 3 } } },
  hist: { again: 10, star: [15, 25, 40], sets: { 9: { c: 0, pack: 1 }, 24: { c: 0, pack: 2 }, 42: { c: 0, pack: 3 } } },
  pen: { win: 15, lose: 3, streak: { 3: { c: 30 }, 5: { c: 50, pack: 1 }, 10: { c: 100, pack: 2 } } },
  story: { again: 10, first: { c: 60, pack: 1 } },
// tk — жетоны Викенд-лиги, тратятся в её магазине (SHOP в js/wleague.js)
  week: [{ c: 0, tk: 0 }, { c: 0, tk: 15 }, { c: 0, tk: 25 }, { c: 0, tk: 40 }, { c: 500, tk: 55 }, { c: 1000, tk: 75 }, { c: 2000, tk: 100 }, { c: 4000, tk: 140 }, { c: 7500, tk: 190 }, { c: 13000, tk: 270 }, { c: 25000, tk: 400 }],
};
const ModePay = (() => {
  const S = () => { const d = Store.d, w = typeof Release !== 'undefined' && Release.weekKey ? Release.weekKey() : ''; const s = d.mpay && typeof d.mpay === 'object' ? d.mpay : (d.mpay = {}); s.o = s.o || {}; s.pk = Array.isArray(s.pk) ? s.pk : []; if (s.wk !== w) { s.wk = w; s.w = {}; } s.w = s.w || {}; return s; };
  const K = () => (typeof Eco !== 'undefined' && Eco.K ? Eco.K() : 1), nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const add = (n, src = 'event') => { Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(n, src); return n; };
  const give = (p, src) => { if (!p) return null; if (p.c) add(p.c, src); if (p.pack !== undefined) S().pk.push(p.pack); Store.save(true); return { c: p.c || 0, packs: p.pack !== undefined ? [p.pack] : [] }; };
  const play = (n) => { if (!n) return { c: 0, packs: [] }; Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; return { c: Econ.play(n) || 0, packs: [] }; };
  const once = (key, p, src) => { const s = S(); if (s.o[key]) return null; s.o[key] = 1; return give(p, src); }, week = (key, p) => { const s = S(); if (s.w[key]) return null; s.w[key] = 1; return give(p); };
  const sum = (...L) => L.filter(Boolean).reduce((a, x) => ({ c: a.c + x.c, packs: a.packs.concat(x.packs) }), { c: 0, packs: [] });
  const NAME = ['обычный', 'сверхредкий', 'эпический', 'легендарный', '«ДЖЕКСОН!!»'];
  const label = (p) => [p.c ? `${nf(p.c * K())} монет` : '', p.pack !== undefined ? `${NAME[p.pack]} пак` : ''].filter(Boolean).join(' и ');
  // строка «Награда» на итоговом экране; кнопка пака — отдельно, внизу экрана
  const html = (r) => (r && (r.c || r.packs.length) ? `<section class="x9-pay"><small>Награда</small>${r.c ? `<b><i class="coin"></i>+${nf(r.c * K())}</b>` : ''}${r.packs.map((l) => `<b class="pp9"><i style="--c:${['#7fe0a0', '#56d4ff', '#b98bff', '#f2cb5c', '#c6ff3d'][l]}"></i>${NAME[l]} пак</b>`).join('')}</section>` : '');
  const btn = () => { const n = S().pk.length; return n ? `<button class="x9-b gold" data-mpay="open">${n > 1 ? `Открыть паки: ${n}` : 'Открыть пак'}</button>` : ''; };
  function open(done) { const s = S(), lv = s.pk[0]; if (lv === undefined) return; const L = [...document.querySelectorAll('.xm9')].filter((e) => !e.hidden), back = () => { L.forEach((e) => { e.hidden = false; }); if (done) done(); }; L.forEach((e) => { e.hidden = true; });
    Promise.resolve(Rewards.openDrop({ title: 'НАГРАДА', minLevel: lv, onStart: () => { S().pk.shift(); Store.save(true); } })).catch(() => {}); let seen = 0, n = 0; const t = setInterval(() => { if (document.querySelector('.po')) seen = 1; else if (seen || ++n > 25) { clearInterval(t); back(); } }, 200); } // пак закрыли крестиком или досмотрели — возвращаемся
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-mpay]'); if (!b) return; e.stopPropagation(); Sound.play('tap'); open(() => { if (b.isConnected) { const n = btn(); if (n) b.outerHTML = n; else b.remove(); } }); }, true);
  return { S, play, once, week, sum, label, html, btn, open, K, nf };
})();
