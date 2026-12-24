// Карьера тренера (24.12) — экраны: клуб, состав, таблица, рынок, развитие, матч с бровки, итоги. Правила — js/careereng.js.
// Матч можно сыграть самому (3 на 3, prototypes/shot) или вести с бровки. Сохранение — Store.d.cc.
// Монеты и трофеи основной игры карьера НЕ даёт (решение пользователя 24.12): кубки, премии и достижения — внутри карьеры.
'use strict';
const CMode = (() => {
  const E = CareerEng, D = CAREER, S = () => (Store.d.cc && Store.d.cc.v === 2 ? Store.d.cc : null), save = () => Store.save();
  let view = 'hub', pick = -1, seg = 'scout', LV = null, ready = 0, lg = 'ukr', chosen = '', Q = { p: '', lg: '', t: '' }, open1 = '';
  const LN = { GK: 'Вратари', DF: 'Защита', MF: 'Полузащита', FW: 'Атака' }, L1 = { GK: 'ВР', DF: 'ЗЩ', MF: 'ПЗ', FW: 'НП' };
  const money = (k) => { const a = Math.abs(k), s = k < 0 ? '−' : ''; return a >= 1e6 ? `${s}${(a / 1e6).toFixed(2).replace('.', ',').replace(/,?0+$/, '')} млрд €` : a >= 1000 ? `${s}${(a / 1000).toFixed(a >= 20000 ? 0 : 1).replace('.', ',').replace(',0', '')} млн €` : `${s}${a} тыс. €`; };
  const sur = (t) => { const a = String(t).split(' '); return a.length > 1 ? a.slice(1).join(' ') : a[0]; };
  const plus = (n) => (n > 0 ? '+' + n : '' + n);
  const I = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${p}"/></svg>`;
  const IC = { squad: 'M8.2 3 3 6.1l2.1 5 2-1V21h9.8V10.1l2 1L21 6.1 15.8 3c-.6 1.6-2 2.6-3.8 2.6S8.800 4.600 8.200 3z', table: 'M3 13h5v8H3zm6.500-9h5v17h-5zM16 9h5v12h-5z', market: 'M7 4 2 9l5 5v-3.500h9v-3H7zm10 6v3.500H8v3h9V20l5-5z', up: 'M12 3 4 11h5v4h6v-4h5zM9 17h6v3H9z' };

  // эмблема клуба: из базы игры или своя (CAREER.INFO); нет картинки — щит в цветах
  let sid = 0;
  const cols = (t) => (D.INFO[t] && D.INFO[t].col) || D.KIT[t] || (typeof CLUB_COL !== 'undefined' && CLUB_COL[t]) || ['#3b4f8f', '#141a3a'];
  const crUrl = (t) => (D.INFO[t] && D.INFO[t].cr) || (typeof CRESTS !== 'undefined' && CRESTS[t]) || '';
  function crest(t, w = 44) {
    const u = crUrl(t); if (u) return `<img class="cm-cr" src="img/clubs/${u}" alt="" loading="lazy" style="width:${w}px;height:${Math.round(w * 1.12)}px">`;
    const id = 'cmc' + (++sid), P = 'M20 2c6 3 11 4 16 4v17c0 10-7 17-16 21C11 40 4 33 4 23V6c5 0 10-1 16-4z', [a, b] = cols(t);
    return `<svg class="cm-cr" viewBox="0 0 40 46" style="width:${w}px;height:${Math.round(w * 1.12)}px" aria-hidden="true"><defs><clipPath id="${id}"><path d="${P}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="40" height="46" fill="${a}"/><path d="M0 33h40v13H0z" fill="${b}"/></g><path d="${P}" fill="none" stroke="#fff" stroke-width="1.8"/><text x="20" y="28" text-anchor="middle" font-family="Inter Tight, sans-serif" font-weight="900" font-size="18" fill="#fff" stroke="#0008" stroke-width=".6">${esc(String(t).slice(0, 1))}</text></svg>`;
  }
  const me = () => S().club, LG = () => D.LEAGUES[E.lgOf(S())];
  // игрок: футболка с номером вместо фото (фото этих футболистов в игре нет)
  const shirt = (p, w = 40) => { const [c1, c2] = cols(me()), gk = p.p === 'GK', dark = lum(c1) < 0.55; return `<svg class="cm-sh" viewBox="0 0 24 24" style="width:${w}px;height:${w}px" aria-hidden="true"><path d="${IC.squad}" fill="${gk ? '#2fbf71' : c1}" stroke="#fff" stroke-opacity=".6" stroke-width=".7"/><text x="12" y="16.500" text-anchor="middle" font-family="Inter Tight, sans-serif" font-weight="900" font-size="7" fill="${gk || dark ? '#fff' : lum(c2) < 0.55 ? c2 : '#17181c'}">${p.n}</text></svg>`; };
  // лицо: у украинской лиги — img/career, у остальных — фото карточки; без фото (воспитанники и редкие игроки) остаётся футболка
  const photo = (k) => { const w = k && E.W.P.get(k); if (!w) return ''; if (w.ph) return `img/career/${w.ph}.webp`; if (String(k).startsWith('U:')) return ''; const c = Cards.get(k); return c ? c.faceUrl || (c.face ? (FreshFaces.on() ? FreshFaces.url(c.face, 120) : faceSrc(c.face)) : '') : ''; };
  const face = (p, w, base) => { const u = photo(p.k); return `<span class="cm-fc" style="width:${w}px;height:${w}px">${base}${u ? `<img src="${esc(u)}" alt="" loading="lazy">` : ''}</span>`; };
  document.addEventListener('load', (e) => { const t = e.target; if (t.tagName === 'IMG' && t.parentNode && t.parentNode.classList.contains('cm-fc')) t.parentNode.classList.toggle('on', t.naturalWidth > 2); }, true);
  const lum = (h) => { const n = parseInt(h.slice(1, 7), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
  const fit = (f) => `<i class="cm-fit ${f < 60 ? 'bad' : f < 78 ? 'mid' : ''}"><u style="width:${f}%"></u></i>`;

  // база карьеры (цены, украинская лига) грузится один раз при входе, чтобы не тормозить запуск игры
  function boot() {
    if (ready === 2) return true; if (ready === 1) return false;
    const go = () => { try { const cards = Cards.all().filter((c) => ['gold', 'silver', 'bronze'].includes(c.rar) && !c.sbcOnly); E.setWorld(...D.world(cards, CAREER_DB)); ready = 2; } catch (e) { ready = 3; console.error(e); } if (typeof FCM !== 'undefined' && FCM.tab === 'career') FCM.refresh(); };
    if (typeof CAREER_DB !== 'undefined') { go(); return ready === 2; }
    ready = 1; const n = document.createElement('script'); n.src = 'js/data/careerdb.js?v=20261224-d2'; n.onload = go; n.onerror = () => { ready = 3; n.remove(); FCM.refresh(); }; document.head.appendChild(n); return false;
  }

  // ---------- экраны ----------
  const back = (t) => `<div class="cm-bk"><b>${t}</b><em>${money(S().bud)}</em></div>`;
  const stars = (club) => { const r = E.rank(club), n = E.W.L[E.W.C.get(club).lg].length; return r <= 3 ? 'Борьба за титул' : r <= n * 0.4 ? 'Борьба за Европу' : r <= n * 0.75 ? 'Середина таблицы' : 'Борьба за выживание'; };
  function start() {
    const L = E.W.L[lg]; if (!chosen || !L.includes(chosen)) chosen = lg === 'ukr' ? 'Черноморец' : ''; const c = chosen && E.W.C.get(chosen);
    return `<div class="cm cm-new"><h2>Выбери клуб</h2><div class="cm-lgs">${Object.entries(D.LEAGUES).map(([id, l]) => `<button class="${id === lg ? 'on' : ''}" data-cm="lg:${id}">${l.t}</button>`).join('')}</div>
      <div class="cm-clubs">${L.map((t) => `<button class="${t === chosen ? 'on' : ''}" data-cm="club:${esc(t)}">${crest(t, 46)}<b class="${Math.max(...t.split(' ').map((x) => x.length)) > 9 ? 'sm' : ''}">${esc(t)}</b><em>${Math.round(E.W.C.get(t).s0)}</em></button>`).join('')}</div>
      ${c ? `<section class="cm-pick">${crest(chosen, 58)}<div><b>${esc(chosen)}</b><small>${stars(chosen)} · цель: ${E.goalOf(chosen)}-е место<br>Бюджет ${money(E.startBud(chosen))}</small></div><button class="fm-btn gold cm-big" data-cm="new">Принять команду</button></section>` : ''}</div>`;
  }
  const chip = (f) => ({ w: '<i class="w">В</i>', d: '<i class="d">Н</i>', l: '<i class="l">П</i>' }[f]);
  function hub() {
    const s = S(), c = me(), m = E.next(s); if (!m) return ending();
    const o = E.opp(s, m), P = E.power(s), pl = E.place(s), op = E.open(s), T = E.tours(s), tpl = E.table(s).findIndex(([id]) => id === o.id) + 1, wait = E.mid(s) - s.step, up = Object.keys(E.UP).some((k) => E.upCost(s, k) && s.bud >= E.upCost(s, k));
    const TR = [['fit', 'Отдых'], ['att', 'Атака'], ['def', 'Защита'], ['grow', 'Молодёжь']], what = m.k === 'eu' ? `${E.EURO[s.euro.cup].t} · ${E.STAGES[m.e]}` : `${LG().full} · тур ${m.r + 1} из ${T}`;
    let ask = ''; const bp = s.bid && E.by(s, s.bid.i);
    if (bp) ask = `<section class="cm-ev bid"><small>Предложение о переходе</small><div class="cm-bid">${crest(s.bid.c, 46)}<p>${esc(s.bid.c)} даёт ${money(s.bid.$)} за игрока ${esc(bp.t)} (${bp.r})</p></div><small>Цена по рынку: ${money(E.valM(s, bp))}</small><div><button data-cm="bid:1"><b>Продать</b></button><button data-cm="bid:0"><b>Отказать</b><span>настрой +2</span></button></div></section>`;
    else if (s.ev !== null) { const ev = D.EVENTS[s.ev]; ask = `<section class="cm-ev"><small>Решай, тренер</small><p>${esc(ev[0])}</p><div>${[1, 2].map((i) => `<button data-cm="ev:${i - 1}"><b>${esc(ev[i][0])}</b><span>${fx(ev[i][1])}</span></button>`).join('')}</div></section>`; }
    return `<div class="cm"><section class="cm-top">${crest(c, 50)}<div><b>${esc(c)}</b><small>Сезон ${s.season} · ${money(s.bud)}</small></div><span class="cm-pl"><b>${s.step ? pl : '–'}</b><small>место</small></span></section>
      ${ask || `<section class="cm-next ${m.k}"><small>${what}</small><div class="cm-vs"><span>${crest(c, 62)}<b>${esc(c)}</b><em>${P.all}</em></span><i>${m.final ? 'финал' : m.home ? 'дома' : 'в гостях'}</i><span>${crest(o.t, 62)}<b>${esc(o.t)}</b><em>${o.r}${tpl && s.step ? ` · ${tpl}-е` : ''}</em></span></div><button class="fm-btn gold cm-big" data-cm="v:pre">К матчу</button></section>`}
      <section class="cm-grid">${[['squad', 'Состав', P.fit < 72 ? 'Команда устала' : `Сила ${P.all}`, P.fit < 72], ['table', 'Таблица', `Цель: ${s.goal}-е место`, 0], ['market', 'Переходы', op ? 'Окно открыто' : wait > 0 ? `Через ${wait} ${tours(wait)}` : 'Летом', op], ['up', 'Клуб', up ? 'Можно улучшить' : 'Стадион и база', 0]].map(([v, t, d, h]) => `<button data-cm="v:${v}" class="${h ? 'hot' : ''}">${I(IC[v])}<b>${t}</b><small>${d}</small></button>`).join('')}</section>
      <section class="cm-tr"><b>Тренировка недели</b><div>${TR.map(([k, t]) => `<button class="${s.tr === k ? 'on' : ''}" data-cm="tr:${k}">${t}</button>`).join('')}</div><small>${{ fit: 'Игроки быстрее восстанавливаются', att: 'В матче создаём больше моментов', def: 'В матче пропускаем реже', grow: 'Молодые растут быстрее' }[s.tr]}</small></section>
      <section class="cm-st">${[['Настрой', s.mor, 40, 58], ['Свежесть', P.fit, 60, 78], ['Доверие', s.tru, 25, 50]].map(([t, v, a, b]) => `<div><b>${t}</b><i class="cm-fit ${v < a ? 'bad' : v < b ? 'mid' : ''}"><u style="width:${v}%"></u></i></div>`).join('')}<span class="cm-fm">${s.form.map(chip).join('')}</span></section>
      <button class="cm-tro" data-cm="v:me"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 3h12v2h3v3c0 3-2 5-4.500 5.300A6 6 0 0 1 13 16v2h4v3H7v-3h4v-2a6 6 0 0 1-3.500-2.700C5 13 3 11 3 8V5h3zm0 4H5v1c0 1.500.6 2.500 1.500 3z"/></svg><span><b>Кубки и достижения</b><small>${s.cups.length ? `Кубков: ${s.cups.length} · ` : ''}достижений ${Object.keys(s.ach).length} из ${E.ACH.length}</small></span></button></div>`;
  }
  const tours = (n) => (n === 1 ? 'тур' : n < 5 ? 'тура' : 'туров');
  const fx = (x) => { const o = []; if (x.b) { const b = E.evMoney(S(), x.b); o.push(`${b > 0 ? '+' : ''}${money(b)}`); }; if (x.m) o.push(`настрой ${plus(x.m)}`); if (x.f) o.push(`свежесть ${plus(x.f)}`); if (x.x) o.push('молодые растут'); return o.join(', ') || 'без последствий'; };

  function squad() {
    const s = S(), P = E.power(s), xi = new Set(s.xi);
    const F = E.FORMS[s.fm], SL = E.slots(s), rows = [F[2], F[1], F[0], 1].map((n, k) => { const from = [1 + F[0] + F[1], 1 + F[0], 1, 0][k]; return Array.from({ length: n }, (_, i) => from + i); });
    const pt = (i) => { const p = E.by(s, s.xi[i]); return `<button class="${pick === i ? 'on' : ''}" data-cm="pos:${i}">${face(p, 46, shirt(p, 44))}<em>${p.r}</em><b>${esc(sur(p.t))}</b>${fit(p.f)}</button>`; };
    let low = '';
    if (pick >= 0) { const l = SL[pick], cur = E.by(s, s.xi[pick]), L = s.sq.filter((p) => !xi.has(p.i) && (p.p === l || (l !== 'GK' && p.p !== 'GK'))).sort((a, b) => (a.p === l ? 0 : 1) - (b.p === l ? 0 : 1) || E.eff(b) - E.eff(a)).slice(0, 8);
      low = `<h3>Кто вместо: ${esc(sur(cur.t))}</h3><div class="cm-ls">${L.map((p) => row(p, `put:${p.i}`, p.p === l ? '' : 'не своя позиция')).join('')}</div>`; }
    else low = `<h3>Запасные</h3><div class="cm-ls">${s.sq.filter((p) => !xi.has(p.i)).sort((a, b) => 'GKDFMFFW'.indexOf(a.p) - 'GKDFMFFW'.indexOf(b.p) || b.r - a.r).map((p) => row(p)).join('')}</div>`;
    return `<div class="cm">${back('Состав')}<div class="cm-seg">${Object.keys(E.FORMS).map((f) => `<button class="${s.fm === f ? 'on' : ''}" data-cm="form:${f}">${f}</button>`).join('')}</div><section class="cm-field f${Math.max(...F)}">${rows.map((r) => `<div>${r.map(pt).join('')}</div>`).join('')}</section>
      <div class="cm-two"><span><b>${P.all}</b>сила</span><span><b>${P.fit}%</b>свежесть</span><button class="${s.au ? 'on' : ''}" data-cm="auto">${s.au ? 'Помощник ставит сам' : 'Поставить лучших'}</button></div>${low}</div>`;
  }
  function row(p, act, note) { const tag = p.ln ? 'аренда' : p.k ? '' : 'воспитанник', a = E.ageOf(S(), p); return `<${act ? `button data-cm="${act}"` : 'div'} class="cm-r">${face(p, 42, shirt(p, 36))}<span><b>${esc(p.t)}</b><small>${[LN[p.p] === 'Атака' ? 'Нападающий' : { GK: 'Вратарь', DF: 'Защитник', MF: 'Полузащитник' }[p.p], note || tag, `${a} ${yrs(a)}`, p.pt > p.r + 1 ? `до ${p.pt}` : ''].filter(Boolean).join(' · ')}</small></span>${fit(p.f)}<em>${p.r}</em></${act ? 'button' : 'div'}>`; }
  function table() {
    const s = S(), T = E.table(s), lgid = E.lgOf(s), n = T.length, z = (i) => (i >= n - 2 ? 'z4' : { lch: 'z1', le: 'z2', lk: 'z3' }[E.euroFor(lgid, i + 1)] || '');
    return `<div class="cm">${back(LG().full)}<section class="cm-tb"><div class="h"><i>#</i><b>Клуб</b><u>И</u><u>±</u><u>О</u></div>${T.map(([id, t], i) => `<div class="${id === s.club ? 'me' : ''} ${z(i)}"><i>${i + 1}</i>${crest(id, 22)}<b>${esc(id)}</b><u>${t[0]}</u><u>${plus(t[4] - t[5])}</u><u><strong>${E.pts(t)}</strong></u></div>`).join('')}</section>
      <div class="cm-lg"><span class="z1">Лига чемпионов</span><span class="z2">Лига Европы</span><span class="z3">Лига конференций</span><span class="z4">Вылет</span></div>
      ${s.euro ? `<h3>${E.EURO[s.euro.cup].t}</h3><section class="cm-res one">${E.STAGES.slice(0, Math.min(5, s.euro.stage + 1)).map((t, i) => `<div><span>${t}</span><b></b><span>${i < s.euro.stage || s.euro.won ? 'прошли' : s.euro.out ? 'вылетели' : 'впереди'}: ${esc(s.euro.ids[i])}</span></div>`).join('')}</section>` : ''}
      ${s.res ? `<h3>Последний тур</h3><section class="cm-res">${s.res.map(([a, b, x, y]) => `<div><span>${esc(a)}</span><b>${x}:${y}</b><span>${esc(b)}</span></div>`).join('')}</section>` : ''}</div>`;
  }
  const POS = { GK: 'Вратарь', DF: 'Защитник', MF: 'Полузащитник', FW: 'Нападающий' };
  function deal({ p, $ }) { // строка рынка; тап раскрывает две кнопки: купить и поторговаться
    const s = S(), r = E.nowR(s, p), a = E.ageOf(s, p), c = E.clubOf(s, p.k), w = E.wants(s, p), val = E.valW(s, p), on = open1 === p.k;
    return `<div class="cm-dl ${on ? 'on' : ''}"><button class="cm-r mk" data-cm="see:${esc(p.k)}">${face(p, 42, `<span class="cm-pos">${L1[p.p]}</span>`)}<span><b>${esc(p.t)}</b><small>${crest(c, 16)}<span>${p.fl || ''} ${L1[p.p]}, ${a} ${yrs(a)}, ${esc(c)}</span></small></span><em>${r}</em><strong class="${$ > s.bud ? 'no' : ''}">${money($)}</strong></button>
      ${on ? (!w ? `<p>Не пойдёт: клуб для него пока слабоват. Сейчас к нам согласны игроки до ${E.reach(s)}.</p>` : !E.open(s) ? '<p>Окно переходов закрыто.</p>' : `<p>Цена на Transfermarkt: ${money(val)}${$ > val ? '. Просят больше: важный игрок клуба' : ''}</p><div><button class="cm-buy" data-cm="buy:${esc(p.k)}" ${s.bud < $ || s.sq.length >= E.MAX ? 'disabled' : ''}>Купить за ${money($)}</button><button class="cm-buy s" data-cm="hag:${esc(p.k)}" ${s.no[p.k] || s.bud < E.nice($ * 0.85) || s.sq.length >= E.MAX ? 'disabled' : ''}>${s.no[p.k] ? 'Скидки не будет' : `Дать ${money(E.nice($ * 0.85))}`}</button></div>`) : ''}</div>`;
  }
  const found = () => { const L = E.search(S(), { p: Q.p, lg: Q.lg, t: Q.t.trim() }, 30); return L.map(deal).join('') || '<p class="cm-em">Никого не нашли. Попробуй другую линию или лигу.</p>'; };
  function market() {
    const s = S(), op = E.open(s), wait = E.mid(s) - s.step;
    const sell = () => s.sq.slice().sort((a, b) => b.r - a.r).map((p) => { const ok = E.canSell(s, p); return `<div class="cm-r mk">${face(p, 40, shirt(p, 34))}<span><b>${esc(p.t)}</b><small>${p.ln ? 'в аренде, продать нельзя' : ok ? `Рынок ${money(E.valM(s, p))}` : op ? 'некем заменить' : 'окно закрыто'}</small></span><em>${p.r}</em>${ok ? `<button class="cm-buy s" data-cm="sell:${p.i}">${money(E.sellPrice(s, p))}</button>` : '<i></i>'}</div>`; }).join('');
    const scout = () => { const L = E.scout(s); return `<p class="cm-hint">Помощник подобрал усиление под бюджет</p>${L.map(deal).join('') || '<p class="cm-em">На эти деньги усиления нет. Продай кого-нибудь или подкопи.</p>'}`; };
    const find = () => `<input class="cm-in" data-cm-in placeholder="Имя или клуб" value="${esc(Q.t)}" autocomplete="off"><div class="cm-seg">${[['', 'Все'], ...Object.entries(L1)].map(([k, t]) => `<button class="${Q.p === k ? 'on' : ''}" data-cm="qp:${k}">${t}</button>`).join('')}</div><div class="cm-lgs">${[['', 'Весь мир'], ...Object.entries(D.LEAGUES).map(([id, l]) => [id, l.t])].map(([k, t]) => `<button class="${Q.lg === k ? 'on' : ''}" data-cm="ql:${k}">${t}</button>`).join('')}</div><div class="cm-ls" id="cm-found">${found()}</div>`;
    return `<div class="cm">${back('Переходы')}${op ? '' : `<p class="cm-hint">Окно закрыто. ${wait > 0 ? `Откроется зимой, через ${wait} ${tours(wait)}` : 'Откроется летом'}, а пока можно присмотреться.</p>`}<div class="cm-seg">${[['scout', 'Советы'], ['find', 'Поиск'], ['sell', 'Продать']].map(([k, t]) => `<button class="${seg === k ? 'on' : ''}" data-cm="seg:${k}">${t}</button>`).join('')}</div><div class="cm-ls">${seg === 'sell' ? sell() : seg === 'find' ? find() : scout()}</div></div>`;
  }
  const yrs = (n) => (n % 10 === 1 && n !== 11 ? 'год' : n % 10 > 1 && n % 10 < 5 && (n < 10 || n > 20) ? 'года' : 'лет');
  function upv() {
    const s = S();
    return `<div class="cm">${back('Клуб')}${Object.entries(E.UP).map(([k, [t, d]]) => { const c = E.upCost(s, k); return `<section class="cm-up"><div><b>${t}</b><small>${d}</small><i>${[0, 1, 2].map((i) => `<u class="${i < s.up[k] ? 'on' : ''}"></u>`).join('')}</i></div>${c ? `<button class="fm-btn ${s.bud >= c ? 'gold' : 'off'}" data-cm="up:${k}" ${s.bud < c ? 'disabled' : ''}>${money(c)}</button>` : '<em>Максимум</em>'}</section>`; }).join('')}
      <h3>Лучшие бомбардиры</h3><div class="cm-ls">${s.sq.filter((p) => p.g).sort((a, b) => b.g - a.g).slice(0, 5).map((p) => `<div class="cm-r">${face(p, 42, shirt(p, 36))}<span><b>${esc(p.t)}</b></span><i></i><em>${p.g}</em></div>`).join('') || '<p class="cm-em">Голов пока нет</p>'}</div>
      <button class="cm-rst" data-cm="reset">Начать карьеру заново</button></div>`;
  }
  const cupT = ([k, n, c]) => [k === 'ch' ? D.LEAGUES[(E.W.C.get(c) || {}).lg || 'ukr'].full : E.EURO[k].t, n, c];
  function mine() {
    const s = S();
    return `<div class="cm">${back('Тренер')}${s.cups.length ? `<div class="cm-cups">${s.cups.map(cupT).map(([t, n, c]) => `<div><svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 3h12v2h3v3c0 3-2 5-4.500 5.300A6 6 0 0 1 13 16v2h4v3H7v-3h4v-2a6 6 0 0 1-3.500-2.700C5 13 3 11 3 8V5h3zm0 4H5v1c0 1.500.6 2.500 1.500 3z"/></svg><b>${t}</b><small>${esc(c)}, сезон ${n}</small></div>`).join('')}</div>` : '<section class="cm-shut"><b>Полка для кубков пуста</b><p>Выиграй чемпионат или еврокубок</p></section>'}
      <div class="cm-two w"><span><b>${s.cnt.gm || 0}</b>матчей</span><span><b>${s.cnt.w || 0}</b>побед</span><span><b>${Math.round(s.rep)}</b>репутация</span></div>
      <h3>Достижения</h3><div class="cm-ls">${E.ACH.map(([id, t, d, k]) => `<div class="cm-ac ${s.ach[id] ? 'on' : ''}"><i>${s.ach[id] ? '✓' : ''}</i><span><b>${t}</b><small>${d}</small></span><em>${s.ach[id] ? '' : '+' + money(E.nice(E.inc(s) * k))}</em></div>`).join('')}</div>
      ${s.hist.length ? `<h3>Прошлые сезоны</h3><div class="cm-ls">${s.hist.slice().reverse().map(([n, p, c, eu, st]) => `<div class="cm-r hs">${crest(c, 32)}<span><b>${esc(c)}</b><small>Сезон ${n}${eu ? ` · ${E.EURO[eu].s}: ${st > 4 ? 'победа' : E.STAGES[st].toLowerCase()}` : ''}</small></span><i></i><em>${p}</em></div>`).join('')}</div>` : ''}</div>`;
  }
  // двое в поле на матч 3 на 3: по умолчанию лучшие из атаки и полузащиты, тап — следующий из основы
  function trio(s) { const xi = s.xi.map((i) => E.by(s, i)), f = xi.slice(1), d = (s.duo || []).filter((i) => f.some((p) => p.i === i)); f.slice().sort((a, b) => (/F|M/.test(b.p[0]) && b.p !== 'DF' ? 1 : 0) - (/F|M/.test(a.p[0]) && a.p !== 'DF' ? 1 : 0) || E.eff(b) - E.eff(a)).forEach((p) => { if (d.length < 2 && !d.includes(p.i)) d.push(p.i); }); s.duo = d; return [E.by(s, d[0]), E.by(s, d[1]), xi[0]]; }
  function pre() {
    const s = S(), m = E.next(s); if (!m) { view = 'hub'; return hub(); } const o = E.opp(s, m), T = trio(s), beat = Object.keys(E.BEATS).find((k) => E.BEATS[k] === o.usual);
    return `<div class="cm">${back(m.home ? 'Матч дома' : 'Матч в гостях')}<section class="cm-vs2">${crest(me(), 54)}<b>${E.power(s).all}</b><i>VS</i><b>${o.r}</b>${crest(o.t, 54)}</section>
      <section class="cm-box"><b>Любимая игра соперника: ${{ p: 'прессинг', k: 'контроль мяча', c: 'контратаки' }[o.usual]}</b><small>Но может и удивить. Выбери свою игру:</small>
        <div class="cm-tac">${['p', 'k', 'c'].map((k) => `<button class="${s.tac === k ? 'on' : ''}" data-cm="tac:${k}"><b>${E.TAC[k]}</b><small>бьёт ${{ p: 'прессинг', k: 'контроль', c: 'контратаку' }[E.BEATS[k]]}</small>${k === beat ? '<em>совет помощника</em>' : ''}</button>`).join('')}</div>
        <button class="fm-btn gold cm-big" data-cm="sim">Руководить с бровки</button></section>
      <section class="cm-box"><b>Или сыграй сам, 3 на 3</b><small>Нажми на игрока, чтобы заменить</small><div class="cm-trio">${T.map((p, i) => `<button ${i < 2 ? `data-cm="duo:${i}"` : 'disabled'}>${face(p, 50, shirt(p, 48))}<em>${p.r}</em><b>${esc(sur(p.t))}</b></button>`).join('')}</div><button class="fm-btn cm-big" data-cm="own">Выйти на поле</button></section></div>`;
  }
  const achH = (a) => (a && a.length ? a.map(([id, $]) => { const x = E.ACH.find((y) => y[0] === id); return `<div class="cm-ac on"><i>✓</i><span><b>${x[1]}</b><small>${x[2]}</small></span><em>+${money($)}</em></div>`; }).join('') : '');
  function result() {
    const s = S(), l = s.last, o = l.id, w = l.res, sc = l.home ? l.sc : [l.sc[1], l.sc[0]], A = l.home ? me() : o, B = l.home ? o : me();
    const cnt = {}; l.goals.forEach((i) => { cnt[i] = (cnt[i] || 0) + 1; });
    return `<div class="cm cm-end ${w}"><h2>${w === 'w' ? (l.k === 'eu' ? (l.e === 4 ? 'Кубок наш!' : 'Идём дальше!') : 'Победа!') : w === 'd' ? 'Ничья' : l.k === 'eu' ? 'Вылетели' : 'Поражение'}</h2>
      <section class="cm-sc"><span>${crest(A, 64)}<b>${esc(A)}</b></span><strong>${sc[0]}:${sc[1]}</strong><span>${crest(B, 64)}<b>${esc(B)}</b></span></section>${l.pen ? `<p class="cm-pen">Пенальти ${l.pen[0]}:${l.pen[1]}</p>` : ''}
      ${l.goals.length ? `<p class="cm-gl">${Object.entries(cnt).map(([i, n]) => { const p = E.by(s, +i); return p ? esc(sur(p.t)) + (n > 1 ? ` ×${n}` : '') : ''; }).filter(Boolean).join(', ')}</p>` : ''}
      <section class="cm-box ln">${l.k === 'lg' ? `<div><span>Место в таблице</span><b>${l.p1}${s.step > 1 && l.p0 !== l.p1 ? ` <i class="${l.p1 < l.p0 ? 'up' : 'dn'}">${l.p1 < l.p0 ? '▲' : '▼'}${Math.abs(l.p1 - l.p0)}</i>` : ''}</b></div>` : ''}${l.L.map(([t, n]) => `<div><span>${t}</span><b>+${money(n)}</b></div>`).join('')}${l.grew.map(([i, r]) => { const p = E.by(s, i); return p ? `<div><span>${esc(p.t)}</span><b class="g">вырос до ${r}</b></div>` : ''; }).join('')}</section>
      ${achH(l.ach)}<button class="fm-btn gold cm-big" data-cm="ok">Дальше</button></div>`;
  }
  function ending() {
    const s = S(), m = E.summary(s), J = E.offers(s), name = LG().full;
    return `<div class="cm cm-end ${m.ok ? 'w' : 'l'}"><h2>${m.champ ? 'Чемпионы!' : `${m.p}-е место`}</h2><section class="cm-sc">${crest(me(), 96)}</section>
      <p class="cm-gl">${m.champ ? `${esc(me())} выигрывает: ${name}.` : m.fired ? 'Правление уволило тебя. Но без работы ты не останешься.' : m.down ? 'Клуб вылетел. Правление даёт последний шанс: год в низшей лиге пролетел, вы вернулись, но бюджет урезан.' : m.ok ? 'Цель выполнена, правление довольно.' : `Правление ждало ${m.g}-е место. Доверие падает.`}</p>
      <section class="cm-box ln">${m.eu && !m.fired ? `<div><span>Еврокубок</span><b class="g">${E.EURO[m.eu].t}</b></div>` : ''}<div><span>Призовые</span><b>+${money(m.prize)}</b></div><div><span>Доверие правления</span><b class="${m.tru < 30 ? 'dn' : ''}">${m.tru}%</b></div>${m.top && m.top.g ? `<div><span>Лучший бомбардир</span><b>${esc(sur(m.top.t))}, ${m.top.g}</b></div>` : ''}${m.loans.length ? `<div><span>Уходят из аренды</span><b>${m.loans.length} игр.</b></div>` : ''}${m.old.length ? `<div><span>Завершают карьеру</span><b>${m.old.map((p) => esc(sur(p.t))).join(', ')}</b></div>` : ''}</section>
      ${J.length ? `<h3>${m.fired ? 'Выбери новый клуб' : 'Тебя зовут'}</h3><div class="cm-jobs">${J.map((c) => `<button data-cm="job:${esc(c)}">${crest(c, 46)}<b>${esc(c)}</b><small>${D.LEAGUES[E.W.C.get(c).lg].t}, сила ${Math.round(E.W.C.get(c).s0)}</small></button>`).join('')}</div>` : ''}
      ${m.fired ? '' : `<button class="fm-btn gold cm-big" data-cm="season">Остаться: сезон ${s.season + 1}</button>`}</div>`;
  }
  function render() {
    if (!boot()) return ready === 3 ? '<div class="cm"><section class="cm-shut"><b>Не загрузилось</b><p>Проверь интернет и попробуй ещё раз</p><button class="fm-btn gold" data-cm="retry">Повторить</button></section></div>' : '<div class="cm"><section class="cm-shut"><b>Собираем клубы…</b><p>Шесть лиг, настоящие составы и цены</p></section></div>';
    const s = S(); if (!s) return start(); if (s.last && !s.last.seen) return result(); return ({ hub, squad, table, market, up: upv, pre, me: mine }[view] || hub)();
  }
  // плитка на других экранах: «Клуб → Матчи» и главная
  function tile() { const s = S(); return `<button class="cm-tile" data-fm-tab="career"><img src="img/fcm/poster-mgr.webp?v=1" alt="">${crest(s ? s.club : 'Черноморец', 52)}<span><b>Карьера тренера</b><small>${s ? `${esc(s.club)} · сезон ${s.season}` : 'Любой клуб из шести лиг'}</small></span><i>${s ? 'Играть' : 'Начать'}</i></button>`; }

  // ---------- матч с бровки ----------
  function openLive() {
    const s = S(), m = E.next(s), o = E.opp(s, m), L = E.live(s, m, o), box = document.createElement('div'); box.className = 'cm-live'; document.body.appendChild(box);
    LV = { s, m, o, L, box, sp: 1, t: 0, half: false, feed: [[0, `${o.t}: сегодня это ${E.TAC[o.real].toLowerCase()}`, 'i']], ball: 50 }; if (o.real === o.usual) LV.feed[0][1] = `Разведка не ошиблась: ${E.TAC[o.real].toLowerCase()}`; Sound.play('whistle'); draw(); loop();
    box.addEventListener('click', onLive);
  }
  const TX = { save: ['Вратарь соперника спасает после удара', 'Наш вратарь тащит!'], miss: ['Мимо! Бил', 'Соперник бьёт мимо'] };
  function step() {
    const { s, L, o } = LV, was = L.min, ev = E.tick(s, L, o);
    ev.forEach((e) => { const p = e.who && E.by(s, e.who); LV.ball = e.side ? 8 : 92; if (e.k === 'goal') { LV.feed.unshift([e.min, e.side ? `Гол. ${o.t} забивает` : `ГОЛ! ${p ? p.t : s.club}`, e.side ? 'bad' : 'gl']); LV.flash = e.side ? 'bad' : 'goal'; Sound.play(e.side ? 'bad' : 'goal'); if (!e.side) haptic('ok'); } else LV.feed.unshift([e.min, e.side ? TX[e.k][1] : `${TX[e.k][0]} ${p ? sur(p.t) : ''}`, e.side ? 'opp' : 'our']); });
    if (!ev.length) LV.ball = 30 + Math.random() * 40;
    if (was < 45 && L.min >= 45) { LV.half = true; LV.feed.unshift([45, 'Перерыв', 'i']); }
    if (L.min >= 90) { LV.over = true; LV.feed.unshift([90, 'Матч окончен', 'i']); Sound.play('whistle'); }
  }
  function loop() { clearTimeout(LV.t); if (LV.half || LV.over) return; LV.t = setTimeout(() => { if (!LV) return; step(); draw(); loop(); }, LV.flash ? 1500 / LV.sp : 950 / LV.sp); LV.flash = ''; }
  function draw() {
    const { s, L, o, box, m } = LV, k = E.tacK(L.tac, o.real), A = m.home ? me() : o.t, B = m.home ? o.t : me(), sc = m.home ? L.sc : [L.sc[1], L.sc[0]], bx = m.home ? LV.ball : 100 - LV.ball;
    const goal = LV.feed[0] && LV.feed[0][2] === 'gl' && LV.flash;
    box.innerHTML = `<div class="cm-lv ${LV.flash || ''}"><header><span>${crest(A, 50)}<b>${esc(A)}</b></span><div><strong>${sc[0]}:${sc[1]}</strong><em>${LV.over ? 'Конец' : LV.half ? 'Перерыв' : L.min + '′'}</em></div><span>${crest(B, 50)}<b>${esc(B)}</b></span></header>
      <div class="cm-pitch"><i class="ln"></i><i class="cr"></i><i class="bx a"></i><i class="bx b"></i><u style="left:${bx}%;top:${LV.ball > 90 || LV.ball < 10 ? 50 : 20 + (L.min * 37) % 60}%"></u>${goal ? '<h2>ГОЛ!</h2>' : ''}</div>
      <div class="cm-feed">${LV.feed.slice(0, 7).map(([n, t, c]) => `<p class="${c}"><b>${n}′</b>${esc(t)}</p>`).join('')}</div>
      ${LV.over ? '<button class="fm-btn gold cm-big" data-lv="end">К итогам</button>' : `<div class="cm-cmd"><small>Тактика ${k > 1 ? '· <b class="g">работает</b>' : k < 1 ? '· <b class="r">соперник её читает</b>' : ''}</small><div>${['p', 'k', 'c'].map((t) => `<button class="${L.tac === t ? 'on' : ''}" data-lv="tac:${t}">${E.TAC[t]}</button>`).join('')}</div>
        <small>Команды · осталось ${L.calls}</small><div><button data-lv="go" class="${L.left && L.call === 'go' ? 'on' : ''}" ${L.calls ? '' : 'disabled'}>Все вперёд!</button><button data-lv="hold" class="${L.left && L.call === 'hold' ? 'on' : ''}" ${L.calls ? '' : 'disabled'}>Держим счёт</button><button data-lv="subs" ${L.subs || L.min < 45 ? 'disabled' : ''}>${L.subs ? 'Замены сделаны' : L.min < 45 ? 'Замены с 45′' : 'Свежие силы'}</button></div></div>
        ${LV.half ? '<button class="fm-btn gold cm-big" data-lv="second">Второй тайм</button>' : `<div class="cm-sp"><button data-lv="fast">Скорость ×${LV.sp}</button><button data-lv="skip">До конца</button></div>`}`}</div>`;
  }
  function onLive(e) {
    const b = e.target.closest('[data-lv]'); if (!b || !LV) return; const [a, v] = b.dataset.lv.split(':'), L = LV.L; Sound.play('tap');
    if (a === 'tac') L.tac = v;
    else if ((a === 'go' || a === 'hold') && L.calls) { L.calls--; L.call = a; L.left = 4; LV.feed.unshift([L.min, a === 'go' ? 'Тренер гонит всех вперёд' : 'Садимся в оборону', 'i']); }
    else if (a === 'subs') { L.subs = 1; LV.feed.unshift([L.min, 'Свежие силы на поле', 'i']); }
    else if (a === 'second') { LV.half = false; draw(); return loop(); }
    else if (a === 'fast') { LV.sp = LV.sp === 1 ? 2 : LV.sp === 2 ? 4 : 1; }
    else if (a === 'skip') { clearTimeout(LV.t); while (L.min < 90) step(); LV.half = false; LV.flash = ''; }
    else if (a === 'end') { const { s, m, o, box } = LV; clearTimeout(LV.t); E.finish(s, m, o, L.sc, L.ev.filter((x) => x.k === 'goal' && !x.side).map((x) => x.who)); s.last.seen = 0; save(); box.remove(); LV = null; view = 'hub'; return FCM.refresh(); }
    draw();
  }

  // ---------- матч 3 на 3 ----------
  // шесть характеристик по позиции вокруг рейтинга; у купленных из базы — настоящие
  function stats(p) { const c = p.k && !String(p.k).startsWith('U:') && Cards.get(p.k), st = c && (Cards.stats ? Cards.stats(c) : c.st); if (st && st.length >= 6) return st.slice(0, 6).map((v) => Math.min(99, v + (p.r - c.r))); const k = { GK: [2, 0, 2, 2, -2, 3], DF: [0, -18, -6, -8, 4, 6], MF: [0, -4, 4, 3, -3, 0], FW: [6, 4, -5, 3, -28, 1] }[p.p]; return k.map((d, i) => Math.max(30, Math.min(95, p.r + d + ((p.i * 7 + i * 5) % 7) - 3))); }
  const rowOf = (t, r, st, pos) => [String(t).replace(/\|/g, ' '), r, ...st, pos].join('|');
  function own() {
    const s = S(), m = E.next(s), o = E.opp(s, m), T = trio(s), [c1, c2] = cols(me()), [o1, o2] = cols(o.t), dr = o.r - E.power(s).all, q = {};
    T.forEach((p, i) => { q['p' + i] = rowOf(sur(p.t), Math.round(E.eff(p)), stats(p), i === 2 ? 'GK' : p.p === 'FW' ? 'ST' : p.p === 'MF' ? 'CM' : 'CB'); });
    const L = E.keysOf(s, o.id).map((k) => E.W.P.get(k)).sort((a, b) => b.r - a.r), f = L.filter((x) => x.p === 'FW').slice(0, 1).concat(L.filter((x) => x.p === 'MF').slice(0, 1)), g = L.find((x) => x.p === 'GK');
    [f[0], f[1], g].forEach((x, i) => { const pp = { p: i === 2 ? 'GK' : i ? 'MF' : 'FW', r: x ? x.r : o.r, i: i + 3, k: x && x.k }; q['q' + i] = rowOf(x ? sur(x.t) : ['Нападающий', 'Полузащитник', 'Вратарь'][i], pp.r, stats(pp), i === 2 ? 'GK' : 'ST'); });
    const rgb = (h) => [1, 3, 5].map((i) => parseInt((h.length < 7 ? '#ffffff' : h).slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) > 130, green = (h) => { const [r, g2, b] = rgb(h); return g2 > r + 25 && g2 > b + 15; }, ok = (h) => far(h, c1) && !green(h), kt = [o1, o2, '#f4f4f2', '#17181c'].find(ok);
    s.live = Date.now(); if (typeof Division !== 'undefined') Division.S().live = 0; save();
    App.openFootball('match', null, Object.assign(q, { n: '3', diff: String(dr < -1 ? 0 : dr <= 4 ? 1 : 2), uname: s.club.slice(0, 18), oname: o.t.slice(0, 18), ku: c1.slice(1, 7) + '-' + c2.slice(1, 7), kt: kt.slice(1, 7) + '-' + (kt === o1 ? o2 : '#1c1d22').slice(1, 7) }));
  }
  // счёт из футбола (app.js): true — это был матч карьеры
  // чем ответить экрану итогов: лица, эмблемы; в основную игру карьера ничего не даёт — вторая попытка тоже невозможна
  function endInfo(s, o, T) {
    const src = (h) => { const d = document.createElement('div'); d.innerHTML = h; const i = d.querySelector('img'); return i ? i.getAttribute('src') : ''; };
    return { faces: T.map((p) => (p ? photo(p.k) : '')), crests: [src(crest(s.club, 54)), src(crest(o.t, 54))], rows: ['Матч записан в карьеру'], main: 'К клубу', next: false, exit: true, one: true };
  }
  function footballResult(score, who) { const s = S(); if (!s || !s.live) return false; if (Date.now() - s.live > 45 * 60e3) { s.live = 0; return false; } const m = E.next(s); if (!m) return false; const d = s.duo || []; const o = E.opp(s, m), T = trio(s), info = endInfo(s, o, T); E.finish(s, m, o, score, (Array.isArray(who) ? who.slice(0, 8).map((i) => T[i] && T[i].i) : Array.from({ length: Math.min(8, score[0]) }, () => d[Math.random() < 0.6 ? 0 : 1])).filter((x) => x !== undefined && x !== null), '3x3'); s.live = 0; view = 'hub'; save(); return info; }

  const footballExit = () => { const s = S(); if (s && s.live) { s.live = 0; save(); } }; // вышел без счёта — матч ждёт, а следующий чужой матч сюда не засчитается
  function click(e, re) {
    if (e.target.closest('.fm-back') && S() && view !== 'hub' && !(S().last && !S().last.seen)) { Sound.play('tap'); view = 'hub'; pick = -1; re(); const n = document.querySelector('.fm-main'); if (n) n.scrollTop = 0; return true; } // стрелка вверху: сначала в клуб, потом из карьеры
    const b = e.target.closest('[data-cm]'); if (!b || b.disabled) return false; const [a, ...vv] = b.dataset.cm.split(':'), v = vv.join(':'), s = S(); Sound.play('tap'); let top = false;
    if (a === 'retry') ready = 0;
    else if (a === 'lg') { lg = v; chosen = ''; }
    else if (a === 'club') { chosen = v; setTimeout(() => { const n = document.querySelector('.cm-pick'); if (n) n.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, 30); }
    else if (a === 'new') { Store.d.cc = E.create(chosen); view = 'hub'; top = true; }
    else if (a === 'v') { view = v; pick = -1; open1 = ''; top = true; }
    else if (a === 'bid') { const p = E.by(s, s.bid.i), r = E.reply(s, +v); if (r) toast(`${p.t} уходит: +${money(r.$)}`); }
    else if (a === 'form') { E.setForm(s, v); pick = -1; }
    else if (a === 'see') open1 = open1 === v ? '' : v;
    else if (a === 'qp') Q.p = v; else if (a === 'ql') Q.lg = v;
    else if (a === 'ev') { const r = E.answer(s, +v); if (r === false) toast('Не хватает денег'); else toast(fx(r).replace(/^./, (x) => x.toUpperCase())); }
    else if (a === 'tr') s.tr = v; else if (a === 'tac') s.tac = v; else if (a === 'seg') seg = v;
    else if (a === 'pos') pick = pick === +v ? -1 : +v;
    else if (a === 'put') { E.swap(s, pick, +v); s.au = 0; pick = -1; top = true; }
    else if (a === 'auto') { E.auto(s); s.au = 1; pick = -1; }
    else if (a === 'duo') { const f = s.xi.slice(1), i = +v; let k = f.indexOf(s.duo[i]); do { k = (k + f.length - 1) % f.length; } while (s.duo.includes(f[k])); s.duo[i] = f[k]; }
    else if (a === 'buy' || a === 'hag') { const p = E.buy(s, v, a === 'hag'); if (p === 'no') toast('Клуб отказал: только полная цена'); else if (p) { open1 = ''; Sound.play('goal'); haptic('ok'); toast(`${p.p.t} в команде`); } }
    else if (a === 'sell') { const p = E.by(s, +v); if (b.dataset.sure) { const n = E.sell(s, +v); if (n) toast(`${p.t} уходит в клуб ${n.to}: +${money(n.$)}`); } else { b.dataset.sure = 1; b.textContent = 'Точно?'; return true; } }
    else if (a === 'up') { if (E.upgrade(s, v)) { Sound.play('goal'); toast(`${E.UP[v][0]}: уровень ${s.up[v]}`); } }
    else if (a === 'reset') { if (b.dataset.sure) { Store.d.cc = null; view = 'hub'; } else { b.dataset.sure = 1; b.textContent = 'Точно? Всё пропадёт'; return true; } }
    else if (a === 'sim') { save(); openLive(); return true; }
    else if (a === 'own') { own(); return true; }
    else if (a === 'ok') { s.last.seen = 1; view = 'hub'; top = true; }
    else if (a === 'season' || a === 'job') { const r = E.nextSeason(s, a === 'job' ? v : null); view = 'hub'; top = true; toast(a === 'job' ? `Новый клуб: ${v}` : `Из академии: ${r.born.map(sur).join(', ')}`); }
    save(); const y = document.querySelector('.fm-main'), sc = y ? y.scrollTop : 0; re(); const n = document.querySelector('.fm-main'); if (n) { n.scrollTop = top ? 0 : sc; const h = a === 'pos' && pick >= 0 && n.querySelector('.cm-two'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); } return true; // выбрал место — сразу видно, кем заменить
  }
  let typing = 0; // поиск: обновляем только список, чтобы клавиатура не закрывалась
  document.addEventListener('input', (e) => { if (!e.target.matches || !e.target.matches('[data-cm-in]')) return; Q.t = e.target.value; clearTimeout(typing); typing = setTimeout(() => { const n = document.getElementById('cm-found'); if (n && S()) n.innerHTML = found(); }, 220); });
  return { render, click, tile, footballResult, footballExit, crest, get view() { return view; }, set view(v) { view = v; } };
})();
