// «Моменты» — серия коротких атак: экран перед игрой и состав. Матчи 3 на 3 и 4 на 4 убраны 25.12 (вместо них js/match11.js).
// Играют свои из «Моего состава» (Store.d.squad) по ролям; нет карточки — «Игрок клуба» (рейтинг 65). Карточки не тратятся.
'use strict';

const Football = (() => {
  const S = () => { const d = Store.d; if (!d.fb || typeof d.fb !== 'object') d.fb = {}; const s = d.fb; s.fmt = 'mom'; if (![0, 1, 2].includes(s.diff)) s.diff = 1; return s; };
  const SQ = () => (typeof Squad !== 'undefined' && Squad.S ? Squad.S() : (Store.d.squad || { form: '4-3-3', xi: Array(11).fill(null) }));
  const posOf = (c) => (typeof PlayerPositions !== 'undefined' ? PlayerPositions.get(c.name, c.pos) : [c.pos === 'ВРТ' ? 'GK' : 'CM']);
  const mine = () => Cards.all().filter((c) => Cards.spare(c.key) > 0);
  const DIFF = ['Лёгкие', 'Средние', 'Сильные'];
  // шесть характеристик карточки: полевой — скорость, удар, пас, дриблинг, защита, физика; вратарь — свои шесть
  function stats(c) {
    if (c.st) return c.st.slice();
    const f = typeof FC_STATS !== 'undefined' && FC_STATS[c.name];
    if (f) return f.slice(1, 7).map((v) => Math.min(99, v + (c.rar === 'jack' ? 4 : 0)));
    return Array(6).fill(c.r);
  }

  // ---------- 11 на 11: схема и места из «Моего состава» ----------
  const FORM = () => XD.FORMATIONS[SQ().form] || XD.FORMATIONS['4-3-3'];
  const fitPos = (c, pos) => { const p = posOf(c); return p.includes(pos) ? 2 : ((p[0] === 'GK') !== (pos === 'GK') ? -1 : 0); };
  // своя карточка на месте или (если места пусты) лучшая подходящая из коллекции — «авто»
  function lineup11() {
    const sq = SQ(), F = FORM(), xi = (sq.xi || []).slice(0, 11).map((k) => (k && Cards.spare(k) > 0 ? Cards.get(k) : null));
    const used = new Set(xi.filter(Boolean).map((c) => c.key)), pool = mine().sort((a, b) => b.r - a.r), auto = [];
    F.slots.forEach((sl, i) => {
      if (xi[i]) return;
      let best = null, bv = -1e9;
      for (const c of pool) { if (used.has(c.key)) continue; const f = fitPos(c, sl.pos); if (f < 0) continue; const v = f * 100 + c.r; if (v > bv) { bv = v; best = c; } }
      if (best) { xi[i] = best; used.add(best.key); auto[i] = true; }
    });
    return { F, xi, auto };
  }

  // ---------- Моменты: короткие атаки; играют свои из «Моего состава» по ролям ----------
  // нападающий завершает атаки, фланговый (крайний или атакующий полузащитник) начинает атаку с фланга, вратарь — свой
  const MOM_EPS = [['1v1', 'Выход один на один'], ['2v1', 'Двое против одного'], ['flank', 'Атака с фланга'], ['back', 'Спиной к воротам'], ['2v2', 'Двое на двое у штрафной'], ['2v1', 'Двое против одного']];
  function momTeam() {
    const { F, xi } = lineup11(), at = (list) => F.slots.findIndex((sl, i) => list.includes(sl.pos) && xi[i]);
    let st = at(['ST', 'CF']); if (st < 0) st = F.slots.reduce((a, sl, i) => (sl.pos !== 'GK' && xi[i] && (a < 0 || sl.y < F.slots[a].y) ? i : a), -1);
    let wg = F.slots.findIndex((sl, i) => i !== st && ['LW', 'RW', 'LM', 'RM', 'CAM', 'LF', 'RF'].includes(sl.pos) && xi[i]);
    if (wg < 0) wg = F.slots.reduce((a, sl, i) => (i !== st && sl.pos !== 'GK' && xi[i] && (a < 0 || sl.y < F.slots[a].y) ? i : a), -1);
    const gk = F.slots.findIndex((sl) => sl.pos === 'GK');
    return { st: st >= 0 ? xi[st] : null, wg: wg >= 0 ? xi[wg] : null, gk: gk >= 0 ? xi[gk] : null, F, si: st, wi: wg };
  }
  function open() { S(); render(); Screens.show('fbpick'); }
  const head = (s) => `<div class="fbp-seg sm"><span>Соперники</span>${DIFF.map((t, i) => `<button data-fbdiff="${i}" class="${s.diff === i ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  function render() {
    const s = S(), el = $('#fbp'); if (!el) return;
    {
      const t = momTeam(), one = (c, lbl) => `<div class="fbp-slot">${c ? Cards.html(c, { w: 96 }) : '<span class="fbp-empty">Игрок клуба<small>65</small></span>'}<b>${lbl}</b></div>`;
      el.innerHTML = `${head(s)}<div class="fbp-slots">${one(t.st, 'Завершает')}${one(t.wg, 'Фланг')}</div>
        <p class="fbp-h">6 атак по 14 секунд <small>играют твои из «Моего состава»</small></p>
        <div class="fbp-les">${MOM_EPS.map(([, n], i) => `<div class="fbp-l"><i>${i + 1}</i><b>${n}</b></div>`).join('')}</div>
        <p class="fbp-none">Атака идёт, пока мяч в игре: после сейва можно добить, штанга — не конец. Кончается голом, если вратарь забрал мяч, мяч ушёл за линию, соперник отобрал или вышло время.</p>
        <div class="fbp-go"><button class="btn" data-act="football-go">Играть моменты</button></div>`;
      return;
    }
  }
  function bind() {
    const el = $('#fbp'); if (!el) return;
    el.addEventListener('click', (e) => {
      const df = e.target.closest('[data-fbdiff]'); if (df) { S().diff = +df.dataset.fbdiff; Store.save(); Sound.play('tap'); return render(); }
    }, true);
  }
  // игрок для игры: «имя|рейтинг|6 характеристик|позиция|x%|y%» (x, y — место на схеме; без карточки — игрок клуба)
  // рост (см) — из базы карточек (Transfermarkt), если нашёлся; иначе игра возьмёт рост по позиции
  const heightOf = (c) => { const f = c && typeof FC_STATS !== 'undefined' && FC_STATS[c.name]; return f && f[9] ? f[9] : ''; };
  // игровой номер — из базы игроков (js/players.js), если есть
  let NUMS = null;
  const numOf = (c) => { if (!NUMS) { NUMS = new Map(); if (typeof PLAYERS !== 'undefined') PLAYERS.forEach((p) => { if (p.num) NUMS.set(p.name, p.num); }); } return (c && NUMS.get(c.name)) || ''; };
  // строка игрока для игры: имя|рейтинг|6 характеристик|позиция|x|y|рост|номер
  function row(c, sl, pos) {
    const tail = sl ? [sl.pos, sl.x, sl.y] : [pos || '', '', ''];
    if (!c) return sl ? ['Игрок клуба', 65, ...Array(6).fill(65), ...tail, '', ''].join('|') : '';
    const up = typeof Lime !== 'undefined' ? Lime.up(c.key) : 0; // прокачка (js/lime.js) играет и в матче
    return [Cards.surname ? Cards.surname(c.name) : c.name, Math.min(99, c.r + up), ...stats(c).map((v) => Math.min(99, v + up)), ...tail, heightOf(c), numOf(c)].join('|');
  }
  // параметры игры: состав (p0…, вратарь последний), размер команды, сложность
  function params() {
    const s = S(), t = momTeam(), q = { mode: 'moments', n: '3', diff: String(s.diff) }, sl = (i) => (i >= 0 ? t.F.slots[i] : null); // p0 — нападающий, p1 — фланговый, p2 — вратарь
    [row(t.st, sl(t.si)), row(t.wg, sl(t.wi)), row(t.gk, t.F.slots.find((x) => x.pos === 'GK'))].forEach((r, i) => { if (r) q['p' + i] = r; });
    return q;
  }
  return { open, render, bind, params, keys: () => { const t = momTeam(); return [t.st, t.wg, t.gk].map((c) => c && c.key); } };
})();
document.addEventListener('DOMContentLoaded', () => Football.bind());
