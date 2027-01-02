// Статистика карточек и «Мой клуб»: матчи, голы, передачи каждого игрока и всей команды.
// Копится в Store.d.cst из матчей своим составом: дивизионы, Викенд-лига, товарищеские (учебный матч и драфт не считаются).
// Голы и передачи берутся из событий движка (js/m11eng.js), поэтому совпадают с тем, что было на экране.
'use strict';
const CStat = (() => {
  const KEEP = 12, ZERO = () => ({ m: 0, w: 0, g: 0, a: 0, cs: 0, b: 0 });
  const S = () => { const c = Store.d.cst || (Store.d.cst = {}); if (!c.p) c.p = {}; if (!c.last) c.last = []; if (!c.t) { const d = Store.d.div || {}; c.t = { w: d.w | 0, d: d.dr | 0, l: d.l | 0, n: 0, gf: 0, ga: 0, cs: 0, st: 0, bs: 0 }; } return c; };
  const of = (key) => Object.assign(ZERO(), (Store.d.cst && Store.d.cst.p && Store.d.cst.p[key]) || {});
  const row = (c, k) => c.p[k] || (c.p[k] = ZERO());
  function team(c, sc, o) {
    const t = c.t, x = sc[0] - sc[1], win = o.win === undefined ? x > 0 : o.win, lose = o.win === undefined ? x < 0 : !o.win;
    t.n++; t.gf += sc[0]; t.ga += sc[1]; if (!sc[1]) t.cs++; if (win) { t.w++; t.st++; t.bs = Math.max(t.bs, t.st); } else { t.st = 0; if (lose) t.l++; else t.d++; }
    if (win && (!t.big || x > t.big[0] - t.big[1])) t.big = [sc[0], sc[1], o.n || '']; return win;
  }
  // r — то, что отдал Match11: { score, M, me, pens }. o: { k — режим, n — соперник, win — если решили пенальти }
  function add(r, o = {}) {
    try {
      if (!r || !r.M || !r.score) return null; const own = (Store.d.cards && Store.d.cards.own) || {}, xi = r.M.T[r.me].xi; if (!xi.some((p) => p && p.key && own[p.key])) return null;
      const c = S(), sc = r.score, win = team(c, sc, o), pt = xi.map((p) => (p ? p.r / 200 : 0)), goals = [];
      r.M.ev.forEach((e) => { if (e.s !== r.me || e.k !== 'goal') return; const p = xi[e.i], q = e.as >= 0 && e.as !== e.i ? xi[e.as] : null; if (p && p.key) { row(c, p.key).g++; pt[e.i] += 3; goals.push([p.name, e.min]); } if (q && q.key) { row(c, q.key).a++; pt[e.as] += 2; } });
      if (!sc[1]) pt[0] += 2.5; const top = pt.indexOf(Math.max(...pt));
      xi.forEach((p, i) => { if (!p || !p.key) return; const x = row(c, p.key); x.m++; if (win) x.w++; if (!sc[1]) x.cs++; if (i === top) x.b++; });
      c.last.unshift({ s: sc.slice(0, 2), n: String(o.n || 'Соперник').slice(0, 24), k: o.k || '', w: win ? 1 : sc[0] === sc[1] && o.win === undefined ? 0 : -1, g: goals.slice(0, 8), b: (xi[top] || {}).key || '', at: Date.now() }); c.last.length = Math.min(c.last.length, KEEP); Store.save(); return c.last[0];
    } catch (e) { console.warn('CStat', e); return null; }
  }
  // вышел из матча сам: поражение команде, игрокам не считаем
  function quit(o = {}) { const c = S(); team(c, [0, 3], {}); c.last.unshift({ s: [0, 3], n: String(o.n || 'Соперник').slice(0, 24), k: o.k || '', w: -1, g: [], b: '', at: Date.now() }); c.last.length = Math.min(c.last.length, KEEP); Store.save(); }

  // ---------- экран ----------
  const gk = (c) => c.pos === 'ВРТ', n9 = (v) => Number(v || 0).toLocaleString('ru-RU');
  const line = (c) => { const x = of(c.key), L = gk(c) ? [['Матчи', x.m], ['Сухие', x.cs], ['Передачи', x.a], ['Лучший', x.b]] : [['Матчи', x.m], ['Голы', x.g], ['Передачи', x.a], ['Лучший', x.b]]; return `<div class="cs-l">${L.map(([t, v]) => `<span><b>${v}</b><small>${t}</small></span>`).join('')}</div>`; };
  const SORT = { g: 'Голы', a: 'Передачи', m: 'Матчи', b: 'Лучший' }; let by = 'g', all = false;
  function view(o) { // o: { badge, div, ovr, xi: [карточки], owned }
    const c = S(), t = c.t, m = t.w + t.d + t.l, P = Object.keys(c.p).map((k) => ({ c: Cards.get(k), x: of(k) })).filter((q) => q.c && q.x.m), best = (k) => P.slice().sort((a, b) => b.x[k] - a.x[k] || a.x.m - b.x.m)[0];
    const hero = [['g', 'Бомбардир', 'гол', 'гола', 'голов'], ['a', 'Ассистент', 'передача', 'передачи', 'передач'], ['b', 'Лучший в матчах', 'раз', 'раза', 'раз']].map(([k, ti, ...w]) => { const q = best(k); return q && q.x[k] ? `<button data-cs-p="${esc(q.c.key)}">${Cards.html(q.c, { w: 92 })}<small>${ti}</small><b>${q.x[k]} ${plural(q.x[k], ...w)}</b></button>` : ''; }).join('');
    const rest = o.xi.filter((q) => q && !P.some((z) => z.c.key === q.key)).map((q) => ({ c: q, x: of(q.key) })), L = P.sort((a, b) => b.x[by] - a.x[by] || b.x.g + b.x.a - a.x.g - a.x.a || b.x.m - a.x.m).concat(rest), cut = all ? L : L.slice(0, 11), R = (q) => (typeof Lime !== 'undefined' ? Lime.r(q) : q.r);
    const day = (at) => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5); return d < 1 ? 'сегодня' : d === 1 ? 'вчера' : new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }); };
    return `<div class="cs">
      <section class="cs-h">${o.badge}<span><b>${esc((Store.d.user || {}).nick || 'Мой клуб')}</b><small>${esc(o.div)}</small></span><em><b>${o.ovr || '–'}</b><small>состав</small></em></section>
      <section class="cs-t"><div class="cs-wdl"><span><b>${n9(t.w)}</b><small>${plural(t.w, 'победа', 'победы', 'побед')}</small></span><span><b>${n9(t.d)}</b><small>${plural(t.d, 'ничья', 'ничьи', 'ничьих')}</small></span><span><b>${n9(t.l)}</b><small>${plural(t.l, 'поражение', 'поражения', 'поражений')}</small></span><span><b>${m ? Math.round(t.w / m * 100) : 0}%</b><small>побед</small></span></div>${m ? `<i class="cs-bar"><u style="flex:${t.w}"></u><s style="flex:${t.d}"></s><em style="flex:${t.l}"></em></i>` : ''}
        ${c.last.length ? `<div class="cs-f"><small>Форма</small>${c.last.slice(0, 5).reverse().map((x) => `<i class="${x.w > 0 ? 'w' : x.w < 0 ? 'l' : ''}">${x.w > 0 ? 'В' : x.w < 0 ? 'П' : 'Н'}</i>`).join('')}</div>` : ''}</section>
      ${hero ? `<section class="cs-b">${hero}</section>` : ''}
      ${t.n ? `<section class="cs-r">${[['Забито', t.gf], ['Пропущено', t.ga], ['Голов за матч', (t.gf / t.n).toFixed(1).replace('.', ',')], ['Матчей без пропущенных', t.cs], ['Лучшая серия побед', t.bs], t.big ? ['Самая крупная победа', `${t.big[0]}:${t.big[1]}`] : null, ['Карточек в клубе', o.owned]].filter(Boolean).map(([k, v]) => `<p><span>${k}</span><b>${v}</b></p>`).join('')}</section>` : ''}
      <section class="cs-p"><h3>Игроки</h3><nav>${Object.entries(SORT).map(([k, v]) => `<button class="${by === k ? 'on' : ''}" data-cs-s="${k}">${v}</button>`).join('')}</nav>
        ${P.length ? '' : '<p class="cs-e">Сыграй матч дивизиона, и здесь появятся голы и передачи каждого.</p>'}
        ${cut.map((q, i) => `<button class="cs-i" data-cs-p="${esc(q.c.key)}"><u>${i + 1}</u>${Cards.html(q.c, { w: 38 })}<span><b>${esc(q.c.name)}</b><small>${esc(q.c.pos)} · ${R(q.c)}</small></span><em><b>${q.x[by]}</b><small>${by === 'm' ? `${q.x.w} ${plural(q.x.w, 'победа', 'победы', 'побед')}` : `за ${q.x.m} ${plural(q.x.m, 'матч', 'матча', 'матчей')}`}</small></em></button>`).join('')}
        ${L.length > cut.length ? `<button class="fm-btn cs-m" data-cs-all>Показать всех: ${L.length}</button>` : ''}</section>
      ${c.last.length ? `<section class="cs-g"><h3>Последние матчи</h3>${c.last.map((x) => `<div><i class="${x.w > 0 ? 'w' : x.w < 0 ? 'l' : ''}">${x.s[0]}:${x.s[1]}</i><span><b>${esc(x.n)}</b><small>${x.g.length ? x.g.map(([n, mn]) => `${esc(n.split(' ').pop())} ${mn}'`).join(', ') : esc(x.k)}</small></span><small>${day(x.at)}</small></div>`).join('')}</section>` : ''}</div>`;
  }
  function click(e, redraw, open) {
    const s = e.target.closest('[data-cs-s]'); if (s) { Sound.play('tap'); by = s.dataset.csS; redraw(); return true; }
    if (e.target.closest('[data-cs-all]')) { Sound.play('tap'); all = true; redraw(); return true; }
    const p = e.target.closest('[data-cs-p]'); if (p) { Sound.play('tap'); open(p.dataset.csP); return true; } return false;
  }
  return { add, quit, of, line, view, click, S };
})();
if (typeof module !== 'undefined') module.exports = CStat;
