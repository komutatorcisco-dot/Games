// Викенд-лига (02.01): с пятницы по воскресенье, только живые соперники. Сначала отбор: победа в дивизионе даёт 100 очков, нужна 1000 за неделю.
// Прошёл — десять матчей, награда по числу побед (MODE_PAY.week). Матч на приказах, сила карточек на шансы не влияет.
// Сохранение: Store.d.xm9.wl = { key, n, w, log: [{ w, s, n }], paid, live, old }, Store.d.xm9.wq = { wk, p } — отбор этой недели,
// Store.d.xm9.tk — жетоны, .off — набор для выбора одного из пяти.
'use strict';
const WLeague = (() => {
  const N = 10, NEED = 1000, WIN = 100; let el = null, top = null;
  const stage = () => typeof CONFIG !== 'undefined' && !!CONFIG.stage, pl = (n, a, b, c) => `${n} ${plural(n, a, b, c)}`, X = () => { const d = Store.d; if (!d.xm9 || typeof d.xm9 !== 'object') d.xm9 = {}; return d.xm9; };
  const quali = () => { const x = X(), w = Release.weekKey(); if (!x.wq || x.wq.wk !== w) x.wq = { wk: w, p: 0 }; return x.wq; };
  const won = () => { const q = quali(); if (q.p >= NEED) return; q.p = Math.min(NEED, q.p + WIN); Store.save(); if (q.p >= NEED) setTimeout(() => toast('Отбор пройден! Ты в Викенд-лиге'), 1800); }; // зовёт js/division.js после победы
  function state() {
    const w = XWeek.when(Date.now()), on = w.on || stage(), key = w.on ? w.key : stage() ? 'test' + new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10) : w.key, x = X();
    if (!x.wl || (on && x.wl.key !== key)) { if (x.wl && x.wl.n && !x.wl.paid) pay(x.wl); x.wl = { key, n: 0, w: 0, log: [], paid: 0, old: x.wl && x.wl.n ? { w: x.wl.w, n: x.wl.n } : null }; Store.save(); }
    const s = x.wl; if (s.live) { s.live = 0; add(0, [0, 3], s.vs || 'Соперник'); } // закрыл игру посреди матча — поражение
    if (!on && s.n && !s.paid) pay(s); return { ...w, on, s, q: quali().p, in: quali().p >= NEED || s.n > 0 };
  }
  const pay = (z) => { z.paid = 1; const P = MODE_PAY.week[z.w]; z.pay = ModePay.once('wl:' + z.key, P, 'wl'); if (z.pay && P.tk) { z.pay.tk = P.tk; X().tk = (X().tk || 0) + P.tk; setTimeout(() => toast(`Викенд-лига: +${P.tk} жетонов`), 900); } Store.save(true); return z.pay; };
  function add(w, sc, n) { const s = X().wl; if (s.n >= N) return; sel = 0; s.log.push({ w, s: sc.slice(0, 2), n: String(n || '').slice(0, 20) }); s.n++; if (w) s.w++; if (s.n >= N && !s.paid) pay(s); Store.save(true); }
  // ---------- экран ----------
  function open() { if (el) return; el = document.createElement('div'); el.className = 'xm9 wq9'; view = 'home'; sel = 0; document.body.appendChild(el); document.body.classList.add('xm9-on'); el.addEventListener('click', click); try { if (typeof TG !== 'undefined' && TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } draw(); load(); if (typeof Track !== 'undefined' && Track.mark) Track.mark('xm:week', 'Викенд-лига'); }
  function close() { if (!el) return; el.remove(); el = null; document.body.classList.remove('xm9-on'); try { if (typeof TG !== 'undefined' && TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } if (typeof FCM !== 'undefined' && Screens.current === 'hub' && FCM.render) FCM.render(); }
  const back = () => { if (!el || el.hidden) return false; if (el.querySelector('.wz-o')) return true; if (view === 'shop') { view = 'home'; draw(); } else close(); return true; };
  function load() { if (typeof Board === 'undefined' || !Board.ready()) return; Board.post('/top', { scope: 'wl' }).then((r) => { top = r && r.ok ? r : null; draw(); }).catch(() => {}); }
  const span = (ms) => { const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24; return d ? `${d} д ${h} ч` : h ? `${h} ч ${Math.floor(ms / 6e4) % 60} мин` : `${Math.max(1, Math.floor(ms / 6e4))} мин`; };
  const nf = (n) => ModePay.nf(n), im = (k, c = '') => `<img class="${c}" src="img/i3/${k}.webp?v=2" alt="" draggable="false">`, shield = (n, on) => `<span class="wz-sh ${on ? 'on' : ''} ${n > 6 ? 'lr' : ''}">${im(on ? (n > 6 ? 'rkg' : 'rk') : 'rk0')}<b>${n}</b></span>`;
  const clock = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 1h6v2H9zm3 4a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm-1 4v6h5v-2h-3V9z"/></svg>';
  let view = 'home', sel = 0;
  const bal = () => `<button class="wz-tk" data-wl="shop" aria-label="Жетоны">${im('tok')}<b>${nf(X().tk || 0)}</b></button>`;
  function put(title, chip, main, foot) {
    const m0 = el.querySelector('main'), y = m0 && el.dataset.v === view ? m0.scrollTop : 0, L0 = el.querySelector('.wz-l'), x = L0 ? L0.scrollLeft : -1;
    el.innerHTML = `<header><button data-wl="back" aria-label="Назад">←</button><h2>${title}</h2>${chip}</header><main>${main}</main><footer>${foot}</footer>`; el.querySelector('main').scrollTop = y; el.dataset.v = view;
    const L = el.querySelector('.wz-l'), c = L && L.querySelector('.cur'); if (L) L.scrollLeft = x >= 0 ? x : c ? c.offsetLeft - L.clientWidth / 2 + c.offsetWidth / 2 : 0;
  }
  const draw = () => { if (!el) return; if (view === 'shop') drShop(); else drHome(); };
  function drHome() {
    const z = state(), s = z.s, over = s.n >= N, time = `<span class="wz-t">${clock}${z.on ? (stage() && !XWeek.when(Date.now()).on ? 'Тест' : span(Math.max(0, z.end ? z.end - Date.now() : z.next - Date.now()))) : span(Math.max(0, z.next - Date.now()))}</span>`;
    const cur = Math.min(N, over ? Math.max(1, s.w) : s.w + 1), q = sel || cur, P = MODE_PAY.week[q], rw = (k, n, t) => `<div>${im(k)}<b>${nf(n)}</b><span>${t}</span></div>`;
    const top3 = z.in ? `<div class="wz-s"><span><b>${s.w}</b>Победы</span><span><b>${s.n - s.w}</b>${plural(s.n - s.w, 'Поражение', 'Поражения', 'Поражений')}</span><span><b>${N - s.n}</b>${plural(N - s.n, 'Остался', 'Осталось', 'Осталось')}</span></div>`
      : `<div class="wz-q"><strong>${z.q}<u>/${NEED}</u></strong><nav>${Array.from({ length: N }, (_, i) => `<i class="${i < z.q / WIN ? 'on' : ''}"></i>`).join('')}</nav><span>+${WIN} за победу в дивизионе</span></div>`;
    const L = top && top.rows ? top.rows.slice(0, 5) : [], row = (n, r) => `<div class="${r.me ? 'me' : ''}"><i>${n}</i><b>${esc(r.nick)}</b><span>${r.score}</span></div>`;
    const foot = over ? '' : !z.in ? '<button class="wz-go" data-wl="div">Играть в дивизионе</button>' : z.on ? '<button class="wz-go" data-wl="find">Найти соперника</button>' : '<button class="wz-go off" disabled>Ждём пятницу</button>';
    put('Викенд-лига', time + bal(), `<section class="wz-h">${im('wlm', 'm')}${top3}</section>${z.in ? `<section class="wz-d" aria-label="Матчи">${Array.from({ length: N }, (_, i) => { const m = s.log[i]; return m ? `<i class="${m.w ? 'w' : 'l'}">${m.s.join(':')}</i>` : `<i>${i + 1}</i>`; }).join('')}</section>` : ''}
      <section class="wz-l"><i style="width:${Math.max(0, s.w - .5) * 10}%"></i>${Array.from({ length: N }, (_, i) => `<button class="${i + 1 === q ? 'cur' : ''}" data-wl="r:${i + 1}" aria-label="${pl(i + 1, 'победа', 'победы', 'побед')}">${shield(i + 1, i < s.w)}</button>`).join('')}</section>
      <section class="wz-r"><h3>${pl(q, 'победа', 'победы', 'побед')}${s.w >= q ? '<em>✓</em>' : ''}</h3><div class="g">${rw('tok', P.tk, plural(P.tk, 'жетон', 'жетона', 'жетонов'))}${P.c ? rw('coin3', P.c * ModePay.K(), 'монет') : ''}</div></section>
      <button class="wz-m" data-wl="shop">${im('pick')}<b>Магазин жетонов</b><i>›</i></button>
      
      ${L.length ? `<section class="wc-t">${L.map((r, i) => row(i + 1, r)).join('')}${top.me && !L.some((r) => r.me) ? row(top.me.place, { me: 1, nick: Store.d.user.nick || 'Ты', score: top.me.score }) : ''}</section>` : ''}`,
      `${stage() && !z.in ? '<button class="x9-b dim" data-wl="skip">Пройти отбор (только тест)</button>' : ''}${stage() && over ? '<button class="x9-b dim" data-wl="again">Сыграть ещё раз (только тест)</button>' : ''}${foot}`);
  }
  // ---------- магазин жетонов: паки из n карт не ниже r и выбор одной из пяти ----------
  const SHOP = [{ id: 'a', p: 15, n: 1, r: 83, pick: 1 }, { id: 'b', p: 15, n: 5, r: 78 }, { id: 'c', p: 30, n: 5, r: 82 }, { id: 'd', p: 50, n: 1, r: 85, pick: 1 }, { id: 'e', p: 75, n: 2, r: 86 }, { id: 'f', p: 90, n: 10, r: 83 }, { id: 'g', p: 120, n: 1, r: 88, pick: 1 }, { id: 'h', p: 140, n: 5, r: 86 }, { id: 'i', p: 200, n: 3, r: 88 }];
  const nameOf = (x) => (x.pick ? `1 из 5, ${x.r}+` : `${pl(x.n, 'карта', 'карты', 'карт')} ${x.r}+`);
  // чем выше рейтинг над порогом, тем реже карта
  function roll(r, n) { const L = Cards.all().filter((c) => c.rar === 'gold' && !c.sbcOnly && !c.retired && c.r >= r).map((c) => [c.key, Math.pow(.72, c.r - r)]), out = []; while (out.length < n && L.length) { let x = Math.random() * L.reduce((a, b) => a + b[1], 0), i = 0; while (i < L.length - 1 && (x -= L[i][1]) > 0) i++; out.push(L.splice(i, 1)[0][0]); } return out; }
  function drShop() {
    const n = X().tk || 0;
    put('Жетоны', bal(), `<section class="wz-sp">${SHOP.map((x) => `<button class="${n < x.p ? 'no' : ''} g${x.r >= 88 ? 3 : x.r >= 85 ? 2 : 1}" data-wl="buy:${x.id}"><span class="a ${x.pick ? 'pk' : ''}">${im(x.pick ? 'pick' : 'tpk')}<u>${x.r}+</u></span><b>${x.pick ? '1 из 5' : pl(x.n, 'карта', 'карты', 'карт')}</b><em>${im('tok')}${x.p}</em></button>`).join('')}</section>`, stage() ? '<button class="x9-b dim" data-wl="tk">+500 жетонов (только тест)</button>' : '');
    if (X().off) offer();
  }
  function buy(id) {
    const x = SHOP.find((q) => q.id === id), s = X(); if (!x || s.off) return; if ((s.tk || 0) < x.p) return toast(`Не хватает ${x.p - (s.tk || 0)} жетонов`);
    Modal.open(`<div class="wz-b">${im(x.pick ? 'pick' : 'tpk')}<h2>${nameOf(x)}</h2></div>`, [{ label: `Купить за ${x.p}`, onClick: () => { Modal.close(); if ((s.tk || 0) < x.p || s.off) return; s.tk -= x.p; if (x.pick) { s.off = { r: x.r, k: roll(x.r, 5) }; Store.save(true); draw(); } else { const res = Cards.add(roll(x.r, x.n)); dup(res); Store.save(true); Cards.reveal(res, () => draw()); } } }, { label: 'Отмена', cls: 'ghost' }]);
  }
  const dup = (res) => { const c = res.reduce((a, q) => a + q.coins, 0); if (c) Coins.add(c); };
  // набор записан до показа: перезаход его не меняет
  function offer() { const o = X().off; if (!o || el.querySelector('.wz-o')) return; const p = document.createElement('div'); p.className = 'wz-o'; p.innerHTML = `<h2>Выбери одного</h2><div>${o.k.map((k, i) => `<button data-wl="take:${esc(k)}" style="--i:${i}">${Cards.html(Cards.get(k), { w: 112 })}</button>`).join('')}</div>`; el.appendChild(p); Sound.play('goal'); }
  function take(k) { const o = X().off; if (!o || !o.k.includes(k)) return; X().off = null; const res = Cards.add([k]); dup(res); Store.save(true); draw(); Cards.reveal(res, () => draw()); }
  function find() {
    const z = state(); if (!z.on || !z.in || z.s.n >= N) return draw(); const s = z.s, show = () => { if (el) { el.hidden = false; draw(); load(); } else open(); }, done = (w, sc, n) => { s.live = 0; add(w, sc, n); show(); };
    Live11.open({ game: 'wl', title: 'Викенд-лига', info: `<p class="on-tip">Матч ${s.n + 1} из ${N}</p>`, note: (sc) => (sc[0] > sc[1] ? 'Победа в Викенд-лиге!' : `Сыграно ${s.n + 1} из ${N}`), start: (op) => { s.live = Date.now(); s.vs = op.name; Store.save(true); if (el) el.hidden = true; }, fail: () => { s.live = 0; show(); },
      end: (r, op) => { const w = r.score[0] > r.score[1] ? 1 : 0; CStat.add(r, { k: 'Викенд-лига', n: op.name }); if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(!!w, 'xm:week')); if (w && typeof confetti === 'function') confetti(); done(w, r.score, op.name); }, quit: (op) => { CStat.quit({ k: 'Викенд-лига', n: op.name }); done(0, [0, 3], op.name); } });
  }
  function click(e) {
    const t = e.target.closest('[data-wl]'); if (!t) return; const a = t.dataset.wl, v = a.slice(a.indexOf(':') + 1); Sound.play('tap');
    if (a === 'back') back(); else if (a === 'shop') { view = 'shop'; draw(); } else if (a.startsWith('r:')) { sel = +v; draw(); } else if (a.startsWith('buy:')) buy(v); else if (a.startsWith('take:')) take(v); else if (a === 'tk' && stage()) { X().tk = (X().tk || 0) + 500; Store.save(); draw(); } else if (a === 'find') find(); else if (a === 'div') { close(); Division.play(); } else if (a === 'skip' && stage()) { quali().p = NEED; Store.save(); draw(); } else if (a === 'again' && stage()) { X().wl = null; Store.d.mpay && delete Store.d.mpay.o['wl:' + state().key]; draw(); }
  }
  const sub = () => { try { const w = XWeek.when(Date.now()), on = w.on || stage(), q = quali().p, s = X().wl; return s && s.n && on && s.n < N ? `${pl(s.w, 'победа', 'победы', 'побед')}, сыграно ${s.n}` : q >= NEED ? (on ? 'Ты прошёл отбор' : 'Отбор пройден, ждём пятницу') : `Отбор: ${q} из ${NEED}`; } catch (e) { return 'Отбор через дивизионы'; } };
  // плашка на «Матчах»: отбор, счёт или сколько осталось
  const chip = () => { try { const z = state(), s = z.s, T = (ms) => span(Math.max(0, ms)); return `<span class="wz-ch">${!z.in ? `<b>${z.q}<u>/${NEED}</u></b>` : s.n ? `<b>${s.w}:${s.n - s.w}</b>` : ''}${z.on && z.end ? `<i>${clock}${T(z.end - Date.now())}</i>` : !z.on && z.in ? `<i>${clock}${T(z.next - Date.now())}</i>` : ''}</span>`; } catch (e) { return ''; } };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-wlg]')) { e.preventDefault(); Sound.play('tap'); open(); } });
  return { open, close, back, won, sub, chip, state, N, NEED, get isOpen() { return !!el; } };
})();
