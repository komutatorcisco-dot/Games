// «Мой состав» (как в MADFUT): собираешь 11 из своих карточек, видишь рейтинг и химию, играешь матч против бота.
// Химия — «новая» из драфта (клуб, лига, сборная + своя позиция), матч — тот же движок XMatch.
// Сохранение: Store.d.squad = { form, xi: [ключи карточек], match }.
'use strict';

const Squad = (() => {
  const POSMAP = { ФРВ: ['ST'], НАП: ['ST'], ПЗ: ['CM'], ЗАЩ: ['CB'], ВРТ: ['GK'], ЛЗ: ['LB'] };
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = (el, k, o) => (el && el.animate && !RM ? el.animate(k, o) : null);
  const S = () => {
    const d = Store.d;
    if (!d.squad || typeof d.squad !== 'object') d.squad = {};
    const s = d.squad;
    if (!XD.FORMATIONS[s.form]) s.form = '4-3-3';
    if (!Array.isArray(s.xi) || s.xi.length !== 11) s.xi = Array(11).fill(null);
    if (s.match === undefined) s.match = null;
    if (!s.lk9) { s.lk9 = 1; s.sys = 'classic'; } // 02.01: сыгранность по связям с соседями — для всех, один раз (потом можно выбрать другую)
    return s;
  };

  // карточка → игрок для движка драфта (у легенд нет статистики FC — берём рейтинг и позицию с карточки)
  function obj(key) {
    const o = obj0(key), u = o && typeof Lime !== 'undefined' ? Lime.up(key) : 0; // прокачка (js/lime.js): +1 к рейтингу и характеристикам за уровень
    if (o && o.rar === 'ny') o.ev = 'ny'; // новогодние связаны между собой, хотя все из разных клубов
    return u ? { ...o, r: Math.min(99, o.r + u), st: o.st.map((v) => Math.min(99, v + u)) } : o;
  }
  function obj0(key) {
    const c = key && Cards.get(key); if (!c) return null;
    const positions = PlayerPositions.get(c.name, c.pos);
    if (c.st) return { ...c, pos: positions, st: c.st.slice() };
    const b = XDraft.P(c.name), up = c.rar === 'jack' ? 4 : 0;
    if (b) return { ...b, key, icon: c.icon, nat: c.nat || b.nat, pos: positions, r: c.r, st: b.st.map((v) => Math.min(99, v + up)), rar: c.rar };
    return { name: c.name, key, icon: c.icon, r: c.r, st: Array(6).fill(c.r), pos: positions, club: c.club, lg: c.lg, nat: c.nat || 'leg:' + c.name, flag: c.flag, face: c.face, rar: c.rar };
  }
  const xi = () => S().xi.map(obj);
  const fits = (p, pos) => p.pos.includes(pos);
  // карточка могла уйти в ИПК — тогда место пустеет
  function prune() {
    const s = S(); let ch = false;
    s.xi = s.xi.map((k) => { if (k && Cards.spare(k) <= 0) { ch = true; return null; } return k; });
    if (ch) Store.save();
  }
  const mine = () => Cards.all().filter((c) => Cards.spare(c.key) > 0);
  const CTX = {
    screen: 'squad', body: '#sq-body', st: S, form: () => S().form, sys: () => (S().sys === 'classic' ? 'classic' : 'new'), xi,
    back: () => { S().match = null; Store.save(); render(); }, title: () => `Мой состав ${S().form}`, link: 'squad',
    onEnd: (w) => { if (typeof Rewards !== 'undefined') Rewards.onEnd(w === 'win', 'squad'); if (typeof Track !== 'undefined') Track.end(w === 'win', 'act:squad'); },
  };

  // ---------- экран ----------
  function render() {
    prune();
    const s = S(), F = XD.FORMATIONS[s.form], list = xi(), sys = s.sys === 'classic' ? 'classic' : 'new', c = XD.chem(sys, s.form, list), cls = sys === 'classic';
    const full = list.every(Boolean), r = XD.teamRating(list);
    const box = $('#sq-body');
    box.innerHTML = `<div class="sq-head">
        <div class="sq-k"><small>Рейтинг</small><b>${r || '—'}</b></div>
        <button class="sq-k sq-sys" data-sq="sys"><small>Химия · ${cls ? 'старая' : 'новая'}</small><b>${c.total}<i>/${cls ? 100 : 33}</i></b></button>
        <button class="sq-form" data-sq="form"><small>Схема</small><b>${s.form}</b></button></div>
      <div class="sq-pitch"><svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><rect x="3" y="3" width="94" height="134" rx="2"/><line x1="3" y1="70" x2="97" y2="70"/><circle cx="50" cy="70" r="12"/><rect x="25" y="3" width="50" height="20"/><rect x="25" y="117" width="50" height="20"/></svg>
        ${cls ? `<svg class="sq-links" viewBox="0 0 100 100" preserveAspectRatio="none">${c.links.filter((l) => l.color !== 'none').map((l) => `<line class="${l.color}" x1="${F.slots[l.i].x}" y1="${F.slots[l.i].y}" x2="${F.slots[l.j].x}" y2="${F.slots[l.j].y}"/>`).join('')}</svg>` : ''}
        ${F.slots.map((sl, i) => {
          const p = list[i], ch = c.per[i];
          return `<button class="sq-slot ${p ? 'on' : ''}" data-slot="${i}" style="left:${sl.x}%;top:${sl.y}%">
            ${p ? `${Cards.html(Cards.get(p.key), { w: 58, cls: 'sq-mini' })}${cls ? `<span class="sq-ch num ${ch.chem >= 7 ? 'g' : ch.chem >= 4 ? 'o' : 'r'}">${ch.chem}</span>` : `<span class="sq-ch ${ch && !ch.onPos ? 'off' : ''}">${ch && ch.onPos ? '<i></i>'.repeat(ch.chem) + '<u></u>'.repeat(3 - ch.chem) : esc(XD.RU[sl.pos])}</span>`}`
              : `<span class="sq-plus">+</span><small>${XD.RU[sl.pos]}</small>`}</button>`;
        }).join('')}</div>
      <div class="sq-act"><button class="btn ghost" data-sq="auto">Собрать лучших</button>
        <button class="btn gold" data-sq="play" ${full ? '' : 'disabled'}>${full ? 'Играть матч' : `Ещё ${list.filter((x) => !x).length} в состав`}</button></div>
      <p class="sq-note">${mine().length ? (cls ? 'Старая химия (FIFA 19): линии между соседями — зелёная, если общие 2 из 3 (клуб, лига, сборная), оранжевая — 1. Игрок на своей позиции получает до 10.' : 'Новая химия: за общий клуб, лигу или сборную во всём составе, только на своей позиции.') : 'У тебя пока нет карточек — открывай паки за победы.'}</p>`;
    $('#sq-sub').textContent = `${list.filter(Boolean).length}/11 · ${mine().length} ${plural(mine().length, 'карточка', 'карточки', 'карточек')}`;
  }

  function sheet(title, inner, onClick) {
    const el = document.createElement('div');
    el.className = 'sx-sheet-wrap sq-sheet';
    el.innerHTML = `<div class="sx-sheet"><div class="sx-grab"></div><div class="sx-sh"><b>${title}</b><button class="sx-x" data-sh="close" aria-label="Закрыть">✕</button></div><div class="sq-pl">${inner}</div></div>`;
    document.body.appendChild(el);
    anim($('.sx-sheet', el), [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.3,1)' });
    const close = () => { el.classList.add('out'); const a = anim($('.sx-sheet', el), [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }); if (a) a.onfinish = () => el.remove(); else el.remove(); };
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-sh="close"]')) return close(); onClick(e, close); });
    return el;
  }

  function pickFor(i) {
    const s = S(), pos = XD.FORMATIONS[s.form].slots[i].pos, here = s.xi[i];
    const names = new Set(s.xi.map((k, j) => (k && j !== i ? Cards.get(k).name : null)).filter(Boolean));
    const cand = mine().filter(c => !names.has(c.name)).map(c => ({ c, p: { pos: c.positions } }))
      .sort((a, b) => (fits(b.p, pos) - fits(a.p, pos)) || b.c.r - a.c.r);
    const cell = (x) => `<button class="sq-pc ${fits(x.p, pos) ? '' : 'off'} ${x.c.key === here ? 'sel' : ''}" data-card="${esc(x.c.key)}">${Cards.html(x.c, { w: 76 })}${fits(x.p, pos) ? '' : '<em>не своя позиция</em>'}</button>`;
    let page = 0, query = '';
    const el = sheet(`${XD.RU[pos]} · выбери карточку`, cand.length ? `<input class="card-search" type="search" placeholder="Имя или клуб" aria-label="Поиск карточек"><div class="sq-grid"></div><div class="card-pages"></div>${here ? '<button class="btn ghost sq-rm" data-rm="1">Убрать из состава</button>' : ''}`
      : '<p class="sq-note">Нет свободных карточек. Открывай паки за победы.</p>', (e, close) => {
      const pg = e.target.closest('[data-page]');
      if (pg) { page = Number(pg.dataset.page); drawPage(); return; }
      if (e.target.closest('[data-rm]')) { s.xi[i] = null; Store.save(); close(); render(); return; }
      const b = e.target.closest('[data-card]'); if (!b) return;
      const k = b.dataset.card;
      s.xi = s.xi.map((x) => (x === k ? null : x)); s.xi[i] = k; Store.save();
      Sound.play('tap'); haptic('tap'); close(); render();
      const slot = $(`#sq-body [data-slot="${i}"]`);
      anim(slot, [{ transform: 'translate(-50%,-50%) translateY(-60px) rotateY(180deg) scale(1.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotateY(-10deg) scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%)' }], { duration: 560, easing: 'cubic-bezier(.2,.9,.3,1)' });
    });
    function drawPage() {
      const list = cand.filter(x => (x.c.name + ' ' + x.c.club + ' ' + (x.c.series || '')).toLocaleLowerCase('ru').includes(query));
      const pages = Math.max(1, Math.ceil(list.length / 24));
      page = Math.min(page, pages - 1);
      $('.sq-grid', el).innerHTML = list.slice(page * 24, (page + 1) * 24).map(cell).join('') || '<p>Карточки не найдены.</p>';
      $('.card-pages', el).innerHTML = `<button data-page="${page - 1}" ${page === 0 ? 'disabled' : ''}>←</button><span>${page + 1} / ${pages} · ${list.length} карт</span><button data-page="${page + 1}" ${page + 1 === pages ? 'disabled' : ''}>→</button>`;
      $('.sq-pl', el).scrollTop = 0;
    }
    if (cand.length) {
      drawPage();
      $('.card-search', el).addEventListener('input', e => { query = e.target.value.trim().toLocaleLowerCase('ru'); page = 0; drawPage(); });
    }
    if (typeof Icons !== 'undefined') Icons.fill(el);
  }

  function chooseForm() {
    const s = S();
    sheet('Схема', `<div class="sq-forms">${Object.keys(XD.FORMATIONS).map((f) => `<button class="sq-fb ${f === s.form ? 'sel' : ''}" data-f="${f}">${f}</button>`).join('')}</div>`, (e, close) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      s.form = b.dataset.f; Store.save(); close(); render();
    });
  }

  function chooseSys() {
    const s = S();
    sheet('Система химии', `<div class="sq-sysl">
      <button class="sq-sb ${s.sys !== 'classic' ? 'sel' : ''}" data-y="new"><b>Новая</b><small>Как в FC сейчас: клубы, лиги и сборные считаются по всему составу, до 3 на игрока, максимум 33</small></button>
      <button class="sq-sb ${s.sys === 'classic' ? 'sel' : ''}" data-y="classic"><b>Старая сыгранность</b><small>Как в FIFA 19: связи с соседями по схеме (зелёные и оранжевые линии), до 10 на игрока, максимум 100</small></button></div>`, (e, close) => {
      const b = e.target.closest('[data-y]'); if (!b) return;
      s.sys = b.dataset.y; Store.save(); close(); render();
    });
  }

  // лучший состав: на каждую позицию — самая сильная своя карточка (сначала вратарь и защита)
  function auto() {
    const s = S(), F = XD.FORMATIONS[s.form], pool = mine().map((c) => ({ c, p: obj(c.key) })).sort((a, b) => b.c.r - a.c.r);
    const used = new Set(), xi = Array(11).fill(null);
    F.slots.forEach((sl, i) => { const x = pool.find((q) => !used.has(q.c.name) && fits(q.p, sl.pos)); if (x) { xi[i] = x.c.key; used.add(x.c.name); } });
    F.slots.forEach((sl, i) => { if (xi[i]) return; const x = pool.find((q) => !used.has(q.c.name) && (sl.pos === 'GK') === q.p.pos.includes('GK')); if (x) { xi[i] = x.c.key; used.add(x.c.name); } });
    if (sysOf() === 'classic' && xi.every(Boolean)) { // рейтинг важнее, но из равных берём тех, кто связан с соседями
      const O = new Map(pool.map((q) => [q.c.key, q])), cost = (X) => X.reduce((v, k) => v + O.get(k).p.r, 0) * 2 + XD.chem('classic', s.form, X.map((k) => O.get(k).p)).total;
      let v0 = cost(xi);
      for (let n = 0; n < 4; n++) { let moved = false;
        F.slots.forEach((sl, a) => {
          F.slots.forEach((z, b) => { if (b <= a || !fits(O.get(xi[a]).p, z.pos) || !fits(O.get(xi[b]).p, sl.pos)) return; const X = xi.slice(); [X[a], X[b]] = [X[b], X[a]]; const v = cost(X); if (v > v0) { v0 = v; xi.splice(0, 11, ...X); moved = true; } });
          const r0 = O.get(xi[a]).p.r; pool.filter((q) => q.p.r >= r0 - 2 && fits(q.p, sl.pos)).slice(0, 30).forEach((q) => { if (xi.some((k, m) => m !== a && O.get(k).c.name === q.c.name) || q.c.key === xi[a]) return; const X = xi.slice(); X[a] = q.c.key; const v = cost(X); if (v > v0) { v0 = v; xi[a] = q.c.key; moved = true; } });
        }); if (!moved) break; }
    }
    s.xi = xi; Store.save(); render();
    $$('#sq-body .sq-slot.on').forEach((el, k) => anim(el, [{ transform: 'translate(-50%,-50%) translateY(-30px) rotateX(70deg)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: 1 }], { duration: 480, delay: 35 * k, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'backwards' }));
    Sound.play('whistle'); haptic('ok');
  }

  const loadPos = () => new Promise((ok, bad) => {
    if (typeof FC_POS !== 'undefined') return ok();
    const sc = document.createElement('script'); sc.src = 'js/data/fcpos.js?v=1'; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc);
  });
  async function open() {
    if (typeof Release !== 'undefined' && !Release.feature('cards')) { toast('Состав откроется вместе с паками'); return; }
    Modal.close();
    Screens.show('squad');
    $('#sq-body').innerHTML = '<p class="sq-note">Загружаем карточки…</p>';
    try { await loadPos(); } catch (e) { $('#sq-body').innerHTML = '<p class="sq-note">Не получилось загрузить. Проверь интернет.</p>'; return; }
    XMatch.bind('#sq-body', CTX);
    const m = S().match;
    if (m && !m.done) return XMatch.resume(CTX);
    S().match = null; render();
  }

  function bind() {
    $('#sq-body').addEventListener('click', (e) => {
      if ($('#sq-body .xm, #sq-body .xm-intro, #sq-body .xd-res')) return; // идёт матч — кнопки матча ловит XMatch
      const sl = e.target.closest('[data-slot]'); if (sl) { Sound.play('tap'); return pickFor(+sl.dataset.slot); }
      const b = e.target.closest('[data-sq]'); if (!b) return;
      const k = b.dataset.sq;
      if (k === 'form') chooseForm();
      if (k === 'sys') chooseSys();
      if (k === 'auto') auto();
      if (k === 'play' && !b.disabled) XMatch.choose(CTX);
    });
    // перетащить карточку на другую позицию — игроки меняются местами
    if (typeof Drag !== 'undefined') Drag.swap($('#sq-body'), '.sq-slot', {
      ok: (el) => !$('#sq-body .xm, #sq-body .xm-intro, #sq-body .xd-res') && !!S().xi[+el.dataset.slot],
      drop: (f, t) => {
        const x = S().xi, i = +f.dataset.slot, j = +t.dataset.slot;
        [x[i], x[j]] = [x[j] || null, x[i]]; Store.save(); Sound.play('tap'); haptic('ok'); render();
        [i, j].forEach((k) => { const el = $(`#sq-body [data-slot="${k}"]`); if (el) anim(el, [{ transform: 'translate(-50%,-50%) scale(1.25)' }, { transform: 'translate(-50%,-50%)' }], { duration: 320, easing: 'cubic-bezier(.2,1.4,.4,1)' }); });
      },
    });
  }

  // для нового вида (js/fcm.js): кандидаты на место и установка в состав — та же логика, что в pickFor
  function candidates(i) {
    const s = S(), pos = XD.FORMATIONS[s.form].slots[i].pos;
    const names = new Set(s.xi.map((k, j) => (k && j !== i && Cards.get(k) ? Cards.get(k).name : null)).filter(Boolean));
    return mine().filter((c) => !names.has(c.name)).map((c) => ({ c, fit: fits({ pos: c.positions || PlayerPositions.get(c.name, c.pos) }, pos) }))
      .sort((a, b) => (b.fit - a.fit) || b.c.r - a.c.r);
  }
  const fit = (k, pos) => { const c = Cards.get(k); return !!c && fits({ pos: c.positions || PlayerPositions.get(c.name, c.pos) }, pos); };
  function put(i, k) { const s = S(); s.xi = s.xi.map((x) => (x === k ? null : x)); s.xi[i] = k; Store.save(); }
  // сыгранность: у каждого из 11 своё число (по связям — из 10, по всему составу — из 3) и линии между соседями
  const sysOf = () => (S().sys === 'classic' ? 'classic' : 'new');
  function chem() { const s = S(), L = xi(), c = XD.chem(sysOf(), s.form, L); return { per: c.per.map((x) => (x ? x.chem : -1)), max: sysOf() === 'classic' ? 10 : 3, links: c.links || [] }; }
  // связи одного игрока: с кем, какого цвета и что общего
  function chemWhy(i) {
    const s = S(), L = xi(), p = L[i]; if (!p || sysOf() !== 'classic') return [];
    return XD.chem('classic', s.form, L).links.filter((l) => (l.i === i || l.j === i) && l.color !== 'none').map((l) => { const j = l.i === i ? l.j : l.i; return { j, key: s.xi[j], color: l.color }; });
  }
  function info() { const s = S(), list = xi(), c = XD.chem(s.sys === 'classic' ? 'classic' : 'new', s.form, list); return { r: XD.teamRating(list), chem: c.total, max: s.sys === 'classic' ? 100 : 33 }; }
  // новый вид: «Менеджер» и задания карьеры — сразу матч (выбор соперника), без старого экрана сборки состава
  async function play() {
    const n = S().xi.filter((k) => k && Cards.get(k)).length;
    if (n < 11) { toast(`Собери 11 игроков в «Команде» — сейчас ${n}/11`); if (typeof FCM !== 'undefined') FCM.open('team'); return; }
    window.__sqPlay = true;
    try { await open(); } finally { window.__sqPlay = false; }
    if (!S().match) XMatch.choose(CTX);
  }
  // состав для матча дивизиона: пустые места занимают лучшие свободные карточки, не хватает карточек — ребята из академии
  const CUBS = ['Тёма', 'Лёха', 'Димон', 'Саня', 'Макс', 'Никитос', 'Ромка', 'Влад', 'Костян', 'Егор', 'Паша'];
  async function team() {
    await loadPos(); prune(); const s = S(), F = XD.FORMATIONS[s.form];
    if (s.xi.some((k) => !k)) { F.slots.forEach((sl, i) => { if (s.xi[i]) return; const c = candidates(i).find((x) => x.fit && !s.xi.includes(x.c.key)); if (c) s.xi[i] = c.c.key; }); Store.save(); }
    const list = xi().map((p, i) => p || { name: CUBS[i], r: 60, st: Array(6).fill(60), pos: [F.slots[i].pos], club: '', lg: '', nat: 'cub' + i });
    return { form: s.form, sys: CTX.sys(), xi: Match11.pack(list), r: XD.teamRating(list), cubs: s.xi.filter((k) => !k).length };
  }
  return { open, play, team, obj, loadPos, bind, render, S, CTX, auto, candidates, put, fit, chem, chemWhy, info };
})();
