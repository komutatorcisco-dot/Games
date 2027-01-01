// Приказы в дивизионах: карточки, экран набора, правила и учебный матч без наград. Правила матча — js/ordeng.js, сам матч — js/match11.js.
// Набор лежит в Store.d.ord = [8 номеров], Store.d.ordSeen = 1 — правила уже показаны.
'use strict';
const Orders = (() => {
  const L = Ord.L; let el = null, pick = [], sel = -1, go = null, how = false;
  // значок цвета: огонь, молния, щит
  const GL = ['<path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.6 1 2.4 1.8 2.6C10.400 8 10.500 5 12 2z"/>', '<path d="M13.500 2 5 13.500h5L8.500 22 19 9.500h-5.500z"/>', '<path d="M12 2.500 20 5v6c0 5.500-3.500 8.800-8 10.500C7.500 19.800 4 16.500 4 11V5z"/>'];
  const glyph = (c) => `<svg class="od-g" viewBox="0 0 24 24" aria-hidden="true">${GL[c]}</svg>`;
  // рисунок приказа на доске тренера: o — свои, x — чужие, линии — движение, пунктир — мяч
  const AR = (d, c = '') => `<path class="a ${c}" d="${d}" marker-end="url(#odA)"/>`, O = (...P) => P.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.600"/>`).join(''), X = (...P) => P.map(([x, y]) => `<path class="x" d="M${x - 2} ${y - 2}l4 4m0-4l-4 4"/>`).join('');
  const ART = [
    O([12, 34], [30, 38], [48, 34]) + X([20, 15], [32, 12], [44, 17]) + AR('M13 31 19 19') + AR('M30 35 32 17') + AR('M47 31 44 21'),
    O([10, 36], [22, 40], [38, 40], [50, 36]) + AR('M11 32 24 10') + AR('M23 36 28 8') + AR('M37 36 32 8') + AR('M49 32 36 10'),
    O([18, 30]) + X([40, 18]) + AR('M21 29 36 20') + AR('M40 22C40 32 32 37 20 36', 'b'),
    O([46, 40], [52, 30], [42, 28]) + X([20, 16], [30, 14]) + AR('M52 27 52 9') + AR('M43 25 48 11') + AR('M48 38 54 17', 'b'),
    O([16, 40], [30, 32]) + X([14, 28], [44, 30]) + AR('M17 37C24 24 34 20 46 7') + AR('M31 29 30 9', 'b'),
    O([30, 42], [42, 24]) + X([22, 24], [32, 20]) + AR('M30 39C12 26 20 10 40 8', 'b') + AR('M43 21 46 9'),
    O([12, 30], [48, 30], [30, 38]) + '<path class="s" d="M30 8l2.800 5.800 6.300.8-4.600 4.400 1.200 6.300L30 22.200l-5.700 3.100 1.200-6.300-4.600-4.400 6.300-.8z"/>' + AR('M14 28 21 22', 'b') + AR('M46 28 39 22', 'b'),
    O([8, 38], [52, 38], [30, 32]) + X([20, 18], [40, 18]) + AR('M8 35C6 22 8 14 18 7') + AR('M52 35C54 22 52 14 42 7'),
    O([12, 34], [30, 14], [48, 34]) + X([30, 28]) + AR('M14 31 27 17', 'b') + AR('M33 16 46 31', 'b') + AR('M45 36 16 36', 'b'),
    O([8, 30], [19, 30], [30, 30], [41, 30], [52, 30], [14, 39], [30, 39], [46, 39]) + X([22, 12], [38, 12]) + AR('M22 15 22 23') + AR('M38 15 38 23'),
    O([10, 38], [24, 30], [14, 18], [36, 20], [46, 32], [40, 9]) + AR('M12 36 21 31', 'b') + AR('M23 27 17 20', 'b') + AR('M17 18 33 20', 'b') + AR('M38 22 44 30', 'b') + AR('M46 29 41 12', 'b'),
    O([30, 36], [14, 30], [46, 30]) + X([30, 14]) + '<circle class="r" cx="30" cy="25" r="5.500"/><path class="a" d="M30 21.800v3.400l2.400 1.600"/>' + AR('M17 31 26 35', 'b') + AR('M34 35 43 31', 'b'),
  ];
  const art = (id) => `<svg class="od-ar" viewBox="0 0 60 48" aria-hidden="true"><defs><marker id="odA" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="4.500" markerHeight="4.500" orient="auto"><path d="M0 0 6 3 0 6z" fill="#fff"/></marker></defs><path class="f" d="M3 46V4h54v42M17 4v9h26V4M24 4v4h12V4M25 13a5.500 4 0 0 0 10 0M3 44h54"/>${ART[id]}</svg>`;
  // кто из состава стоит на карточке: подходит по месту, по возможности без повторов
  function faces(xi, pos) {
    const used = {}, out = [], by = (i) => (used[i] ? -60 : 0) + (xi[i].r || 0); [6, 1, 10, 9, 4, 0, 3, 7, 8, 2, 11, 5].forEach((id) => { const W = L[id].r.split(' '), A = [...Array(11).keys()], f = A.filter((i) => xi[i] && (L[id].r === '*' ? i : W.includes(pos[i]))), i = (f.length ? f : A.slice(1)).sort((a, b) => by(b) - by(a) || a - b)[0]; used[i] = 1; out[id] = i; }); return out;
  }
  const card = (id, o = {}) => `<button class="od-c c${L[id].c} ${o.c || ''}" ${o.a || ''} data-id="${id}" aria-label="${L[id].n}, цена ${L[id].e}"><span class="im">${art(id)}${o.u ? `<img src="${esc(o.u)}" alt="">` : ''}</span><i class="e">${L[id].e}</i>${glyph(L[id].c)}<b>${L[id].n}</b></button>`;
  const deck = () => Ord.deck(Store.d.ord);
  const photo = (p) => { const c = p && Cards.all().find((k) => k.name === p.name || k.n0 === p.name), id = (c && c.face) || (p && p.face); return c && c.faceUrl ? c.faceUrl : id && /^[\w-]+$/.test(String(id)) ? faceSrc(id) : ''; };
  let us = null; // фото своих игроков для карточек
  async function mine() { try { const t = await Squad.team(), F = faces(t.xi, XD.FORMATIONS[t.form].slots.map((s) => s.pos)); us = F.map((i) => photo(t.xi[i])); if (el) draw(); } catch (e) { us = null; } }

  function open(next) { if (el) return; go = next || null; how = !Store.d.ordSeen; pick = deck(); sel = -1; el = document.createElement('div'); el.className = 'od-s'; document.body.appendChild(el); el.addEventListener('click', click); draw(); mine(); try { if (TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } }
  function close() { if (!el) return; el.remove(); el = null; go = null; try { if (TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } }
  function back() { if (!el) return false; if (how && Store.d.ordSeen) { how = false; draw(); } else close(); return true; }
  const tri = `<div class="od-t">${[0, 2, 1].map((c) => `<span class="c${c}">${glyph(c)}<b>${Ord.COL[c]}</b></span>`).join('<em>бьёт</em>')}</div>`;
  const rules = () => `<div class="od-h"><h2>Как играть</h2>
    <p><i>1</i><span><b>Отдавай приказы</b>В руке 4 карточки. Первую оба выбирают тайно и бесплатно, дальше платишь энергией, она копится сама.</span></p>
    <p><i>2</i><span><b>Копи опасность</b>Приказ заполняет твою шкалу. Полная шкала даёт голевой момент.</span></p>
    <p><i>3</i><span><b>Сбивай соперника</b>Смотри, что он приказал, и отвечай нужным цветом:</span></p>${tri}<small class="tl">Скорость, в свою очередь, бьёт давление. Подходящая карточка в матче сама загорится.</small>
    <p><i>4</i><span><b>Шансы равные</b>Рейтинг состава на матч не влияет. Решает, как ты играешь.</span></p>
    <div class="od-f"><button class="k" data-od="try">Учебный матч</button><button class="k go" data-od="${go ? 'go' : 'ok'}">${go ? 'Искать соперника' : 'Понятно'}</button></div></div>`;
  const avg = () => (pick.reduce((a, id) => a + L[id].e, 0) / Math.max(1, pick.length)).toFixed(1).replace('.', ',');
  const facts = (o) => `<div class="od-i">${[['Действует', `${o.d} ${plural(o.d, 'минуту', 'минуты', 'минут')}`], ['Опасность', `<i class="od-p">${[1, 2, 3, 4, 5].map((n) => `<s class="${o.p * o.d >= n * 13 - 6 ? 'on' : ''}"></s>`).join('')}</i>`], ['Бьёт', `<em class="c${Ord.BEATS[o.c]}">${glyph(Ord.BEATS[o.c])}${Ord.COL[Ord.BEATS[o.c]]}</em>`]].map(([a, b]) => `<span><small>${a}</small><b>${b}</b></span>`).join('')}</div>`;
  const info = () => { const x = sel >= 0 && L[sel]; return x ? `<b>${x.n}</b><span>${x.t}</span>${facts(x)}` : `<b>Собери 8 приказов</b><span>Нажми на карточку, чтобы взять её или убрать. Бери разные цвета, иначе будет нечем ответить.</span>`; };
  function draw() {
    const T = el.scrollTop; el.innerHTML = `<div class="od-in"><header><button data-od="x" aria-label="Назад">${CMode.icon('back') || '‹'}</button><b>${how ? 'Дивизионы' : 'Приказы'}</b>${how ? '' : '<button data-od="how">Правила</button>'}</header>${how ? rules() : `${tri}
      <div class="od-gr">${[0, 2, 1].map((c) => L.map((o, id) => (o.c === c ? card(id, { a: 'data-od="c"', u: us && us[id] }) : '')).join('')).join('')}</div>
      <div class="od-d"></div><div class="od-f"><button class="k" data-od="try">Учебный матч</button><button class="k go" data-od="ok"></button></div></div>`}`; el.scrollTop = T; if (!how) sync();
  }
  // нажатие меняет только карточку, описание и кнопку: экран не мигает
  function sync() {
    const n = pick.length; el.querySelectorAll('.od-gr .od-c').forEach((b) => { const id = +b.dataset.id; b.classList.toggle('on', pick.includes(id)); b.classList.toggle('off', !pick.includes(id)); b.classList.toggle('sel', sel === id); }); el.querySelector('.od-d').innerHTML = info();
    const g = el.querySelector('[data-od=ok]'), t = el.querySelector('[data-od=try]'); g.textContent = n === 8 ? `Готово · цена ${avg()}` : `Выбрано ${n} из 8`; g.disabled = t.disabled = n !== 8;
  }
  const save = () => { if (pick.length === 8) Store.d.ord = pick.slice(); Store.d.ordSeen = 1; Store.save(); };
  function click(e) {
    const b = e.target.closest('[data-od]'); if (!b || b.disabled) return; const k = b.dataset.od; Sound.play('tap');
    if (k === 'x') back(); else if (k === 'how') { how = true; draw(); } else if (k === 'c') { const id = +b.dataset.id; if (pick.includes(id)) pick = pick.filter((q) => q !== id); else if (pick.length < 8) pick.push(id); else { toast('Сначала убери один приказ'); sel = id; sync(); return; } sel = id; haptic('pop'); sync(); }
    else if (k === 'ok') { save(); if (how) { how = false; draw(); } else close(); } else if (k === 'go') { const f = go; save(); close(); if (f) f(); } else if (k === 'try') { save(); train(); }
  }
  // учебный матч: компьютер, без очков, монет и записи в статистику
  async function train() {
    const next = go; let t; try { t = await Squad.team(); await Squad.loadPos(); } catch (e) { return toast('Нет связи, попробуй ещё раз'); } const U = Store.d.user || {}, R = XD.rng((Math.random() * 1e9) >>> 0), B = XD.botTeam('normal', XDraft.pool(), 'new', R), d = [...L.keys()].sort(() => R() - 0.5).slice(0, 8), n = Store.d.ordT | 0, again = () => open(next), won = (r) => { Store.d.ordC = 1; if (r.score[0] > r.score[1]) Store.d.ordT = n + 1; Store.save(); }; close();
    const ok = Match11.open({ ord: 1, me: 0, nosave: 1, title: 'Учебный', level: n < 1 ? 'easy' : n < 3 ? 'normal' : 'hard', seed: (Math.random() * 1e9) >>> 0, note: () => 'Учебный матч, очки не меняются', T: [{ form: t.form, sys: t.sys, xi: t.xi, dk: deck(), name: U.nick || 'Ты', emo: U.emoji || '⚽' }, { ...B, sys: 'new', dk: d, name: 'Компьютер', emo: '🤖' }], coach: !Store.d.ordC, leave: again, again: (r) => { won(r); open(next); train(); }, end: (r) => { won(r); again(); } }); if (!ok) again();
  }
  // вход из дивизионов: в первый раз сначала правила
  const gate = (f) => { if (Store.d.ordSeen) return f(); open(f); };
  return { open, back, deck, gate, card, faces, glyph, art, get isOpen() { return !!el; } };
})();
