// Карьера тренера (24.12) — экраны: клуб, состав, таблица, рынок, развитие, матч с бровки, итоги. Правила — js/careereng.js.
// Матч можно сыграть самому (3 на 3, prototypes/shot) или вести с бровки. Сохранение — Store.d.cc.
// Монеты и трофеи основной игры карьера пока НЕ даёт (награды согласовать с пользователем).
'use strict';
const CMode = (() => {
  const E = CareerEng, D = CAREER, S = () => Store.d.cc || null, save = () => Store.save();
  let view = 'hub', pick = -1, poolOk = false, seg = 'xi', LV = null;
  const LN = { GK: 'Вратари', DF: 'Защита', MF: 'Полузащита', FW: 'Атака' }, L1 = { GK: 'ВР', DF: 'ЗЩ', MF: 'ПЗ', FW: 'НП' };
  const money = (k) => { const a = Math.abs(k), s = k < 0 ? '−' : ''; return a >= 1000 ? `${s}${(a / 1000).toFixed(a >= 10000 ? 0 : 1).replace('.', ',').replace(',0', '')} млн €` : `${s}${a} тыс. €`; };
  const sur = (t) => { const a = String(t).split(' '); return a.length > 1 ? a.slice(1).join(' ') : a[0]; };
  const plus = (n) => (n > 0 ? '+' + n : '' + n);
  const I = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${p}"/></svg>`;
  const IC = { squad: 'M8.2 3 3 6.1l2.1 5 2-1V21h9.8V10.1l2 1L21 6.1 15.8 3c-.6 1.6-2 2.6-3.8 2.6S8.800 4.600 8.200 3z', table: 'M3 13h5v8H3zm6.500-9h5v17h-5zM16 9h5v12h-5z', market: 'M7 4 2 9l5 5v-3.500h9v-3H7zm10 6v3.500H8v3h9V20l5-5z', up: 'M12 3 4 11h5v4h6v-4h5zM9 17h6v3H9z' };

  // щит в цветах клуба со своими буквами (официальных эмблем лиги в игре нет); у клубов Европы — картинка из базы
  let sid = 0;
  function crest(o, w = 44) {
    if (o.eu && typeof CRESTS !== 'undefined' && CRESTS[o.t]) return `<img class="cm-cr" src="img/clubs/${CRESTS[o.t]}" alt="" style="width:${w}px;height:${w}px">`;
    const id = 'cmc' + (++sid), P = 'M20 2c6 3 11 4 16 4v17c0 10-7 17-16 21C11 40 4 33 4 23V6c5 0 10-1 16-4z', ab = o.ab || String(o.t).slice(0, 1);
    return `<svg class="cm-cr" viewBox="0 0 40 46" style="width:${w}px;height:${Math.round(w * 1.15)}px" aria-hidden="true"><defs><clipPath id="${id}"><path d="${P}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="40" height="46" fill="${o.c1}"/><path d="M0 33h40v13H0z" fill="${o.c2}"/><path d="M0 0h20v46H0z" fill="#fff" opacity=".1"/></g><path d="${P}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.8"/><text x="20" y="${ab.length > 1 ? 27 : 28.5}" text-anchor="middle" font-family="Inter Tight, sans-serif" font-weight="900" font-size="${ab.length > 1 ? 15 : 20}" fill="${o.ink}">${esc(ab)}</text></svg>`;
  }
  const club = (id) => { const c = D.CLUBS[id]; return { id, t: c[0], ab: c[1], city: c[2], c1: c[4], c2: c[5], ink: c[6] }; };
  const me = () => club(S().club);
  // игрок: футболка с номером вместо фото (фото этих футболистов в игре нет)
  const shirt = (p, w = 40) => { const c = me(), gk = p.p === 'GK'; return `<svg class="cm-sh" viewBox="0 0 24 24" style="width:${w}px;height:${w}px" aria-hidden="true"><path d="${IC.squad}" fill="${gk ? '#2fbf71' : c.c1}" stroke="#fff" stroke-opacity=".6" stroke-width=".7"/><text x="12" y="16.500" text-anchor="middle" font-family="Inter Tight, sans-serif" font-weight="900" font-size="7" fill="#fff">${p.n}</text></svg>`; };
  const fit = (f) => `<i class="cm-fit ${f < 60 ? 'bad' : f < 78 ? 'mid' : ''}"><u style="width:${f}%"></u></i>`;

  function pool() { // рынок: игроки из базы карточек, 58–82
    if (poolOk || typeof Cards === 'undefined') return; poolOk = true;
    const ln = (p) => (p === 'ВРТ' ? 'GK' : /З/.test(p) && p !== 'ПЗ' && p !== 'ЛЗ' ? 'DF' : /^(ПЗ|ЛЗ)$/.test(p) ? 'DF' : /ФРВ|ПВ|ЛВ|НАП/.test(p) ? 'FW' : 'MF');
    E.setPool(Cards.all().filter((c) => ['gold', 'silver', 'bronze'].includes(c.rar) && !c.sbcOnly && c.r >= 56 && c.r <= 82 && !['Динамо Киев', 'Шахтёр'].includes(c.club)).map((c) => [c.key, c.nat === 'Украина' ? D.fixName(c.name) : c.name, c.r, ln(c.pos), c.club, c.nat, c.born || 0, c.flag]));
  }
  function euroClubs() { const m = {}; Cards.all().forEach((c) => { if (!['gold', 'silver'].includes(c.rar) || c.sbcOnly || !c.club || c.lg === 'Украина') return; (m[c.club] = m[c.club] || []).push(c.r); }); const E5 = /АПЛ|Ла Лига|Серия А|Бундеслига|Лига 1|Португал|Нидерланд|Бельги|Турци|Шотланд|Австри|Швейцар|Греци|Чехи|Хорвати|Дани|Норвеги|Польш|Швеци|Румыни|Кипр|Серби|Азербайджан/;
    const lg = {}; Cards.all().forEach((c) => { if (c.club) lg[c.club] = c.lg; });
    return Object.entries(m).filter(([t, a]) => a.length >= 9 && E5.test(lg[t] || '') && !/2$|Б$/.test(lg[t] || '')).map(([t, a]) => ({ t, r: Math.round(a.sort((x, y) => y - x).slice(0, 11).reduce((x, y) => x + y, 0) / Math.min(11, a.length)) })); }

  // ---------- экраны ----------
  const back = (t) => `<div class="cm-bk"><b>${t}</b><em>${money(S().bud)}</em></div>`;
  function start() {
    const c = club('chm');
    return `<div class="cm cm-start"><section class="cm-hero"><img src="img/fcm/poster-mgr.webp?v=1" alt=""><div>${crest(c, 92)}<h2>Черноморец</h2><p>${esc(D.START.chm.about)}</p></div></section>
      <ul class="cm-how"><li><i>1</i><span><b>Готовь команду</b>состав, тактика, тренировка</span></li><li><i>2</i><span><b>Выиграй матч</b>сыграй сам 3 на 3 или руководи с бровки</span></li><li><i>3</i><span><b>Построй клуб</b>покупай игроков, выведи Одессу в еврокубки</span></li></ul>
      <button class="fm-btn gold cm-big" data-cm="new">Принять команду</button></div>`;
  }
  const chip = (f) => ({ w: '<i class="w">В</i>', d: '<i class="d">Н</i>', l: '<i class="l">П</i>' }[f]);
  function hub() {
    const s = S(), c = me(), m = E.next(s); if (!m) return ending();
    const o = E.opp(s, m), P = E.power(s), pl = E.place(s), g = E.goal(s), ev = s.ev !== null ? D.EVENTS[s.ev] : null, op = E.open(s), tpl = o.eu ? 0 : E.table(s).findIndex(([id]) => id === o.id) + 1;
    const TR = [['fit', 'Отдых'], ['att', 'Атака'], ['def', 'Защита'], ['grow', 'Молодёжь']];
    const what = m.k === 'eu' ? `${E.EURO[s.euro.cup].t} · ${E.STAGES[m.e]}` : `Тур ${m.r + 1} из ${E.TOURS}`;
    return `<div class="cm"><section class="cm-top">${crest(c, 50)}<div><b>${c.t}</b><small>Сезон ${s.season} · ${money(s.bud)}</small></div><span class="cm-pl"><b>${s.step ? pl : '–'}</b><small>место</small></span></section>
      ${ev ? `<section class="cm-ev"><small>Решай, тренер</small><p>${esc(ev[0])}</p><div>${[1, 2].map((i) => `<button data-cm="ev:${i - 1}"><b>${esc(ev[i][0])}</b><span>${fx(ev[i][1])}</span></button>`).join('')}</div></section>`
        : `<section class="cm-next ${m.k}"><small>${what}</small><div class="cm-vs"><span>${crest(c, 62)}<b>${c.t}</b><em>${P.all}</em></span><i>${m.final ? 'финал' : m.home ? 'дома' : 'в гостях'}</i><span>${crest(o, 62)}<b>${esc(o.t)}</b><em>${o.r}${tpl && s.step ? ` · ${tpl}-е` : ''}</em></span></div><button class="fm-btn gold cm-big" data-cm="v:pre">К матчу</button></section>`}
      <section class="cm-grid">${[['squad', 'Состав', P.fit < 72 ? 'Команда устала' : `Сила ${P.all}`, P.fit < 72], ['table', 'Таблица', `Цель: ${g}-е место`, 0], ['market', 'Переходы', op ? 'Окно открыто' : s.step < 7 ? `Через ${7 - s.step} ${tours(7 - s.step)}` : 'Летом', op], ['up', 'Клуб', Object.keys(E.UP).some((k) => E.upCost(s, k) && s.bud >= E.upCost(s, k)) ? 'Можно улучшить' : 'Стадион и база', 0]].map(([v, t, d, h]) => `<button data-cm="v:${v}" class="${h ? 'hot' : ''}">${I(IC[v])}<b>${t}</b><small>${d}</small></button>`).join('')}</section>
      <section class="cm-tr"><b>Тренировка недели</b><div>${TR.map(([k, t]) => `<button class="${s.tr === k ? 'on' : ''}" data-cm="tr:${k}">${t}</button>`).join('')}</div><small>${{ fit: 'Игроки быстрее восстанавливаются', att: 'В матче создаём больше моментов', def: 'В матче пропускаем реже', grow: 'Молодые растут быстрее' }[s.tr]}</small></section>
      <section class="cm-st"><div><b>Настрой</b><i class="cm-fit ${s.mor < 40 ? 'bad' : s.mor < 58 ? 'mid' : ''}"><u style="width:${s.mor}%"></u></i></div><div><b>Свежесть</b>${fit(P.fit)}</div><span class="cm-fm">${s.form.map(chip).join('') || '<small>Сезон начинается</small>'}</span></section></div>`;
  }
  const tours = (n) => (n === 1 ? 'тур' : n < 5 ? 'тура' : 'туров');
  const fx = (x) => { const o = []; if (x.b) o.push(`${x.b > 0 ? '+' : ''}${money(x.b)}`); if (x.m) o.push(`настрой ${plus(x.m)}`); if (x.f) o.push(`свежесть ${plus(x.f)}`); if (x.x) o.push('молодые растут'); return o.join(', ') || 'без последствий'; };

  function squad() {
    const s = S(), P = E.power(s), xi = new Set(s.xi);
    const rows = [[8, 9, 10], [5, 6, 7], [1, 2, 3, 4], [0]];
    const pt = (i) => { const p = E.by(s, s.xi[i]); return `<button class="${pick === i ? 'on' : ''}" data-cm="pos:${i}">${shirt(p, 44)}<em>${p.r}</em><b>${esc(sur(p.t))}</b>${fit(p.f)}</button>`; };
    let low = '';
    if (pick >= 0) { const l = E.SLOTS[pick], cur = E.by(s, s.xi[pick]), L = s.sq.filter((p) => !xi.has(p.i) && (p.p === l || (l !== 'GK' && p.p !== 'GK'))).sort((a, b) => (a.p === l ? 0 : 1) - (b.p === l ? 0 : 1) || E.eff(b) - E.eff(a)).slice(0, 8);
      low = `<h3>Кто вместо: ${esc(sur(cur.t))}</h3><div class="cm-ls">${L.map((p) => row(p, `put:${p.i}`, p.p === l ? '' : 'не своя позиция')).join('')}</div>`; }
    else low = `<h3>Запасные</h3><div class="cm-ls">${s.sq.filter((p) => !xi.has(p.i)).sort((a, b) => 'GKDFMFFW'.indexOf(a.p) - 'GKDFMFFW'.indexOf(b.p) || b.r - a.r).map((p) => row(p)).join('')}</div>`;
    return `<div class="cm">${back('Состав')}<section class="cm-field">${rows.map((r) => `<div>${r.map(pt).join('')}</div>`).join('')}</section>
      <div class="cm-two"><span><b>${P.all}</b>сила</span><span><b>${P.fit}%</b>свежесть</span><button class="${s.au ? 'on' : ''}" data-cm="auto">${s.au ? 'Помощник ставит сам' : 'Поставить лучших'}</button></div>${low}</div>`;
  }
  function row(p, act, note) { const tag = p.ln ? 'аренда' : p.y ? 'воспитанник' : ''; return `<${act ? `button data-cm="${act}"` : 'div'} class="cm-r">${shirt(p, 36)}<span><b>${esc(p.t)}</b><small>${[LN[p.p] === 'Атака' ? 'Нападающий' : { GK: 'Вратарь', DF: 'Защитник', MF: 'Полузащитник' }[p.p], note || tag, p.pt > p.r + 1 ? `до ${p.pt}` : ''].filter(Boolean).join(' · ')}</small></span>${fit(p.f)}<em>${p.r}</em></${act ? 'button' : 'div'}>`; }
  function table() {
    const s = S(), T = E.table(s);
    return `<div class="cm">${back('Чемпионат Украины')}<section class="cm-tb"><div class="h"><i>#</i><b>Клуб</b><u>И</u><u>±</u><u>О</u></div>${T.map(([id, t], i) => { const c = club(id); return `<div class="${id === s.club ? 'me' : ''} ${i === 0 ? 'z1' : i === 1 ? 'z2' : i < 4 ? 'z3' : i > 13 ? 'z4' : ''}"><i>${i + 1}</i>${crest(c, 22)}<b>${c.t}</b><u>${t[0]}</u><u>${plus(t[4] - t[5])}</u><u><strong>${E.pts(t)}</strong></u></div>`; }).join('')}</section>
      <div class="cm-lg"><span class="z1">Лига чемпионов</span><span class="z2">Лига Европы</span><span class="z3">Лига конференций</span><span class="z4">Вылет</span></div>
      ${s.res ? `<h3>Последний тур</h3><section class="cm-res">${s.res.map(([a, b, x, y]) => `<div><span>${club(a).t}</span><b>${x}:${y}</b><span>${club(b).t}</span></div>`).join('')}</section>` : ''}</div>`;
  }
  function market() {
    const s = S(), op = E.open(s); if (op && (!s.mk || s.mk.need || !s.mk.list.length && s.mk.need)) { E.market(s); save(); }
    const buy = () => (s.mk.list.length ? s.mk.list.map((q, i) => `<div class="cm-r mk"><span class="cm-pos">${L1[q.p]}</span><span><b>${esc(q.t)}</b><small>${esc(q.c)}${q.y ? ` · ${2026 + s.season - 1 - q.y} ${yrs(2026 + s.season - 1 - q.y)}` : ''}${q.pt > q.r + 1 ? ` · до ${q.pt}` : ''}</small></span><em>${q.r}</em><button class="cm-buy" data-cm="buy:${i}" ${s.bud < q.$ || s.sq.length >= 32 ? 'disabled' : ''}>${money(q.$)}</button></div>`).join('') : '<p class="cm-em">Все предложения разобраны</p>');
    const sell = () => s.sq.slice().sort((a, b) => b.r - a.r).map((p) => { const ok = E.canSell(s, p); return `<div class="cm-r mk">${shirt(p, 34)}<span><b>${esc(p.t)}</b><small>${p.ln ? 'в аренде, продать нельзя' : ok ? { GK: 'Вратарь', DF: 'Защитник', MF: 'Полузащитник', FW: 'Нападающий' }[p.p] : 'некем заменить'}</small></span><em>${p.r}</em>${ok ? `<button class="cm-buy s" data-cm="sell:${p.i}">${money(E.sellPrice(p))}</button>` : ''}</div>`; }).join('');
    return `<div class="cm">${back('Переходы')}${op ? `<div class="cm-seg"><button class="${seg !== 'sell' ? 'on' : ''}" data-cm="seg:buy">Купить</button><button class="${seg === 'sell' ? 'on' : ''}" data-cm="seg:sell">Продать</button></div><div class="cm-ls">${seg === 'sell' ? sell() : buy()}</div>` : `<section class="cm-shut"><b>Окно закрыто</b><p>${s.step < 7 ? `Откроется зимой, через ${7 - s.step} ${tours(7 - s.step)}.` : 'Откроется летом, перед новым сезоном.'}</p></section>`}</div>`;
  }
  const yrs = (n) => (n % 10 === 1 && n !== 11 ? 'год' : n % 10 > 1 && n % 10 < 5 && (n < 10 || n > 20) ? 'года' : 'лет');
  function upv() {
    const s = S();
    return `<div class="cm">${back('Клуб')}${Object.entries(E.UP).map(([k, [t, d, P]]) => { const c = E.upCost(s, k); return `<section class="cm-up"><div><b>${t}</b><small>${d}</small><i>${P.map((_, i) => `<u class="${i < s.up[k] ? 'on' : ''}"></u>`).join('')}</i></div>${c ? `<button class="fm-btn ${s.bud >= c ? 'gold' : 'off'}" data-cm="up:${k}" ${s.bud < c ? 'disabled' : ''}>${money(c)}</button>` : '<em>Максимум</em>'}</section>`; }).join('')}
      <h3>Лучшие бомбардиры</h3><div class="cm-ls">${s.sq.filter((p) => p.g).sort((a, b) => b.g - a.g).slice(0, 5).map((p) => `<div class="cm-r">${shirt(p, 36)}<span><b>${esc(p.t)}</b></span><em>${p.g}</em></div>`).join('') || '<p class="cm-em">Голов пока нет</p>'}</div>
      ${s.hist.length ? `<h3>Прошлые сезоны</h3><section class="cm-res one">${s.hist.map(([n, p, e]) => `<div><span>Сезон ${n}</span><b>${p}-е место</b><span>${e ? `${E.EURO[e[0]].s}: ${e[1] > 4 ? 'победа' : E.STAGES[e[1]]}` : ''}</span></div>`).join('')}</section>` : ''}
      <button class="cm-rst" data-cm="reset">Начать карьеру заново</button></div>`;
  }
  // двое в поле на матч 3 на 3: по умолчанию лучшие из атаки и полузащиты, тап — следующий из основы
  function trio(s) { const xi = s.xi.map((i) => E.by(s, i)), f = xi.slice(1), d = (s.duo || []).filter((i) => f.some((p) => p.i === i)); f.slice().sort((a, b) => (/F|M/.test(b.p[0]) && b.p !== 'DF' ? 1 : 0) - (/F|M/.test(a.p[0]) && a.p !== 'DF' ? 1 : 0) || E.eff(b) - E.eff(a)).forEach((p) => { if (d.length < 2 && !d.includes(p.i)) d.push(p.i); }); s.duo = d; return [E.by(s, d[0]), E.by(s, d[1]), xi[0]]; }
  function pre() {
    const s = S(), m = E.next(s); if (!m) { view = 'hub'; return hub(); } const o = E.opp(s, m), T = trio(s), beat = Object.keys(E.BEATS).find((k) => E.BEATS[k] === o.usual);
    return `<div class="cm">${back(m.home ? 'Матч дома' : 'Матч в гостях')}<section class="cm-vs2">${crest(me(), 54)}<b>${E.power(s).all}</b><i>VS</i><b>${o.r}</b>${crest(o, 54)}</section>
      <section class="cm-box"><b>Любимая игра соперника: ${{ p: 'прессинг', k: 'контроль мяча', c: 'контратаки' }[o.usual]}</b><small>Но может и удивить. Выбери свою игру:</small>
        <div class="cm-tac">${['p', 'k', 'c'].map((k) => `<button class="${s.tac === k ? 'on' : ''}" data-cm="tac:${k}"><b>${E.TAC[k]}</b><small>бьёт ${{ p: 'прессинг', k: 'контроль', c: 'контратаку' }[E.BEATS[k]]}</small>${k === beat ? '<em>совет помощника</em>' : ''}</button>`).join('')}</div>
        <button class="fm-btn gold cm-big" data-cm="sim">Руководить с бровки</button></section>
      <section class="cm-box"><b>Или сыграй сам, 3 на 3</b><small>Нажми на игрока, чтобы заменить</small><div class="cm-trio">${T.map((p, i) => `<button ${i < 2 ? `data-cm="duo:${i}"` : 'disabled'}>${shirt(p, 48)}<em>${p.r}</em><b>${esc(sur(p.t))}</b></button>`).join('')}</div><button class="fm-btn cm-big" data-cm="own">Выйти на поле</button></section></div>`;
  }
  function result() {
    const s = S(), l = s.last, o = l.k === 'eu' ? { t: l.t, eu: 1, c1: '#26334f', c2: '#8fa3c8', ink: '#fff' } : club(l.id), w = l.res, sc = l.home ? l.sc : [l.sc[1], l.sc[0]], A = l.home ? me() : o, B = l.home ? o : me();
    const cnt = {}; l.goals.forEach((i) => { cnt[i] = (cnt[i] || 0) + 1; });
    return `<div class="cm cm-end ${w}"><h2>${w === 'w' ? (l.k === 'eu' ? (l.e === 4 ? 'Кубок наш!' : 'Идём дальше!') : 'Победа!') : w === 'd' ? 'Ничья' : l.k === 'eu' ? 'Вылетели' : 'Поражение'}</h2>
      <section class="cm-sc"><span>${crest(A, 64)}<b>${esc(A.t)}</b></span><strong>${sc[0]}:${sc[1]}</strong><span>${crest(B, 64)}<b>${esc(B.t)}</b></span></section>${l.pen ? `<p class="cm-pen">Пенальти ${l.pen[0]}:${l.pen[1]}</p>` : ''}
      ${l.goals.length ? `<p class="cm-gl">${Object.entries(cnt).map(([i, n]) => { const p = E.by(s, +i); return p ? esc(sur(p.t)) + (n > 1 ? ` ×${n}` : '') : ''; }).filter(Boolean).join(', ')}</p>` : ''}
      <section class="cm-box ln">${l.k === 'lg' ? `<div><span>Место в таблице</span><b>${l.p1}${s.step > 1 && l.p0 !== l.p1 ? ` <i class="${l.p1 < l.p0 ? 'up' : 'dn'}">${l.p1 < l.p0 ? '▲' : '▼'}${Math.abs(l.p1 - l.p0)}</i>` : ''}</b></div>` : ''}${l.L.map(([t, n]) => `<div><span>${t}</span><b>+${money(n)}</b></div>`).join('')}${l.grew.map(([i, r]) => { const p = E.by(s, i); return p ? `<div><span>${esc(p.t)}</span><b class="g">вырос до ${r}</b></div>` : ''; }).join('')}</section>
      <button class="fm-btn gold cm-big" data-cm="ok">Дальше</button></div>`;
  }
  function ending() {
    const s = S(), m = E.summary(s);
    return `<div class="cm cm-end ${m.ok ? 'w' : 'l'}"><h2>${m.champ ? 'Чемпионы Украины!' : `${m.p}-е место`}</h2><section class="cm-sc">${crest(me(), 104)}</section>
      <p class="cm-gl">${m.champ ? 'Одесса гуляет всю ночь.' : m.down ? 'Зона вылета. Правление даёт ещё один шанс, но режет бюджет.' : m.ok ? 'Цель выполнена, правление довольно.' : `Правление ждало ${m.g}-е место. Следующий сезон решающий.`}</p>
      <section class="cm-box ln">${m.eu ? `<div><span>Еврокубок</span><b class="g">${E.EURO[m.eu].t}</b></div>` : ''}<div><span>Призовые</span><b>+${money(m.prize)}</b></div>${m.top && m.top.g ? `<div><span>Лучший бомбардир</span><b>${esc(sur(m.top.t))}, ${m.top.g}</b></div>` : ''}${m.loans.length ? `<div><span>Уходят из аренды</span><b>${m.loans.length} игр.</b></div>` : ''}</section>
      <button class="fm-btn gold cm-big" data-cm="season">Сезон ${s.season + 1}</button></div>`;
  }
  function render() { pool(); const s = S(); if (!s) return start(); if (s.last && !s.last.seen) return result(); return ({ hub, squad, table, market, up: upv, pre }[view] || hub)(); }
  // плитка на других экранах: «Клуб → Матчи» и главная
  function tile() { const s = S(), c = club('chm'); let d = 'Прими «Черноморец» и доведи до еврокубков'; if (s) { const m = E.next(s); d = m ? (m.k === 'eu' ? `${E.EURO[s.euro.cup].t}, ${E.STAGES[m.e].toLowerCase()}` : `Тур ${m.r + 1} · ${s.step ? E.place(s) + '-е место' : 'начало сезона'}`) : 'Сезон закончен, смотри итоги'; } return `<button class="cm-tile" data-fm-tab="career"><img src="img/fcm/poster-mgr.webp?v=1" alt="">${crest(c, 52)}<span><b>Карьера тренера</b><small>${d}</small></span><i>${s ? 'Играть' : 'Начать'}</i></button>`; }

  // ---------- матч с бровки ----------
  function openLive() {
    const s = S(), m = E.next(s), o = E.opp(s, m), L = E.live(s, m, o), box = document.createElement('div'); box.className = 'cm-live'; document.body.appendChild(box);
    LV = { s, m, o, L, box, sp: 1, t: 0, half: false, feed: [[0, `${o.t}: сегодня это ${E.TAC[o.real].toLowerCase()}`, 'i']], ball: 50 }; if (o.real === o.usual) LV.feed[0][1] = `Разведка не ошиблась: ${E.TAC[o.real].toLowerCase()}`; Sound.play('whistle'); draw(); loop();
    box.addEventListener('click', onLive);
  }
  const TX = { save: ['Вратарь соперника спасает после удара', 'Наш вратарь тащит!'], miss: ['Мимо! Бил', 'Соперник бьёт мимо'] };
  function step() {
    const { s, L, o } = LV, was = L.min, ev = E.tick(s, L, o);
    ev.forEach((e) => { const p = e.who && E.by(s, e.who); LV.ball = e.side ? 8 : 92; if (e.k === 'goal') { LV.feed.unshift([e.min, e.side ? `Гол. ${o.t} забивает` : `ГОЛ! ${p ? p.t : 'Черноморец'}`, e.side ? 'bad' : 'goal']); LV.flash = e.side ? 'bad' : 'goal'; Sound.play(e.side ? 'bad' : 'goal'); if (!e.side) haptic('ok'); } else LV.feed.unshift([e.min, e.side ? TX[e.k][1] : `${TX[e.k][0]} ${p ? sur(p.t) : ''}`, e.side ? 'opp' : 'our']); });
    if (!ev.length) LV.ball = 30 + Math.random() * 40;
    if (was < 45 && L.min >= 45) { LV.half = true; LV.feed.unshift([45, 'Перерыв', 'i']); }
    if (L.min >= 90) { LV.over = true; LV.feed.unshift([90, 'Матч окончен', 'i']); Sound.play('whistle'); }
  }
  function loop() { clearTimeout(LV.t); if (LV.half || LV.over) return; LV.t = setTimeout(() => { if (!LV) return; step(); draw(); loop(); }, LV.flash ? 1500 / LV.sp : 950 / LV.sp); LV.flash = ''; }
  function draw() {
    const { s, L, o, box, m } = LV, k = E.tacK(L.tac, o.real), A = m.home ? me() : o, B = m.home ? o : me(), sc = m.home ? L.sc : [L.sc[1], L.sc[0]], bx = m.home ? LV.ball : 100 - LV.ball;
    const goal = LV.feed[0] && LV.feed[0][2] === 'goal' && LV.flash;
    box.innerHTML = `<div class="cm-lv ${LV.flash || ''}"><header><span>${crest(A, 50)}<b>${esc(A.t)}</b></span><div><strong>${sc[0]}:${sc[1]}</strong><em>${LV.over ? 'Конец' : LV.half ? 'Перерыв' : L.min + '′'}</em></div><span>${crest(B, 50)}<b>${esc(B.t)}</b></span></header>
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
  function stats(p) { const c = p.src && typeof Cards !== 'undefined' && Cards.get(p.src), st = c && (Cards.stats ? Cards.stats(c) : c.st); if (st && st.length >= 6) return st.slice(0, 6).map((v) => Math.min(99, v + (p.r - c.r))); const k = { GK: [2, 0, 2, 2, -2, 3], DF: [0, -18, -6, -8, 4, 6], MF: [0, -4, 4, 3, -3, 0], FW: [6, 4, -5, 3, -28, 1] }[p.p]; return k.map((d, i) => Math.max(30, Math.min(95, p.r + d + ((p.i * 7 + i * 5) % 7) - 3))); }
  const rowOf = (t, r, st, pos) => [String(t).replace(/\|/g, ' '), r, ...st, pos].join('|');
  function own() {
    const s = S(), m = E.next(s), o = E.opp(s, m), T = trio(s), c = me(), dr = o.r - E.power(s).all, q = {};
    T.forEach((p, i) => { q['p' + i] = rowOf(sur(p.t), Math.round(E.eff(p)), stats(p), i === 2 ? 'GK' : p.p === 'FW' ? 'ST' : p.p === 'MF' ? 'CM' : 'CB'); });
    const real = o.id === 'dyn' ? 'Динамо Киев' : o.id === 'sha' ? 'Шахтёр' : o.eu ? o.t : '', L = real ? Cards.all().filter((x) => x.club === real && ['gold', 'silver'].includes(x.rar)).sort((a, b) => b.r - a.r) : [], f = L.filter((x) => /ФРВ|ПВ|ЛВ|ЦАП|ЦП/.test(x.pos)).slice(0, 2), g = L.find((x) => x.pos === 'ВРТ');
    [f[0], f[1], g].forEach((x, i) => { const pp = { p: i === 2 ? 'GK' : i ? 'MF' : 'FW', r: o.r, i: i + 3 }; q['q' + i] = x ? rowOf(sur(D.fixName(x.name)), x.r, (Cards.stats && Cards.stats(x)) || stats(pp), i === 2 ? 'GK' : 'ST') : rowOf(['Нападающий', 'Полузащитник', 'Вратарь'][i], o.r, stats(pp), i === 2 ? 'GK' : 'ST'); });
    const rgb = (h) => [1, 3, 5].map((i) => parseInt((h.length < 7 ? '#ffffff' : h).slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) > 130, green = (h) => { const [r, g2, b] = rgb(h); return g2 > r + 25 && g2 > b + 15; }, ok = (h) => far(h, c.c1) && !green(h), kt = [o.c1, o.c2, '#f4f4f2'].find(ok);
    s.live = Date.now(); if (typeof Division !== 'undefined') Division.S().live = 0; save();
    App.openFootball('match', null, Object.assign(q, { n: '3', diff: String(dr < -1 ? 0 : dr <= 4 ? 1 : 2), uname: c.t, oname: o.t.slice(0, 18), ku: c.c1.slice(1) + '-' + c.c2.slice(1), kt: kt.slice(1) + '-' + (kt === o.c1 ? o.c2 : '1c1d22').replace('#', '') }));
  }
  // счёт из футбола (app.js): true — это был матч карьеры
  function footballResult(score) { const s = S(); if (!s || !s.live) return false; if (Date.now() - s.live > 45 * 60e3) { s.live = 0; return false; } const m = E.next(s); if (!m) return false; const d = s.duo || []; E.finish(s, m, E.opp(s, m), score, Array.from({ length: Math.min(8, score[0]) }, () => d[Math.random() < 0.6 ? 0 : 1]).filter(Boolean), '3x3'); view = 'hub'; save(); return true; }

  const footballExit = () => { const s = S(); if (s && s.live) { s.live = 0; save(); } }; // вышел без счёта — матч ждёт, а следующий чужой матч сюда не засчитается
  function click(e, re) {
    if (e.target.closest('.fm-back') && S() && view !== 'hub' && !(S().last && !S().last.seen)) { Sound.play('tap'); view = 'hub'; pick = -1; re(); const n = document.querySelector('.fm-main'); if (n) n.scrollTop = 0; return true; } // стрелка вверху: сначала в клуб, потом из карьеры
    const b = e.target.closest('[data-cm]'); if (!b || b.disabled) return false; const [a, v] = b.dataset.cm.split(':'), s = S(); Sound.play('tap'); let top = false;
    if (a === 'new') { pool(); Store.d.cc = E.create('chm'); view = 'hub'; top = true; }
    else if (a === 'v') { view = v; pick = -1; top = true; }
    else if (a === 'ev') { const r = E.answer(s, +v); if (r === false) toast('Не хватает денег'); else toast(fx(r).replace(/^./, (x) => x.toUpperCase())); }
    else if (a === 'tr') s.tr = v; else if (a === 'tac') s.tac = v; else if (a === 'seg') seg = v;
    else if (a === 'pos') pick = pick === +v ? -1 : +v;
    else if (a === 'put') { E.swap(s, pick, +v); s.au = 0; pick = -1; top = true; }
    else if (a === 'auto') { E.auto(s); s.au = 1; pick = -1; }
    else if (a === 'duo') { const f = s.xi.slice(1), i = +v; let k = f.indexOf(s.duo[i]); do { k = (k + f.length - 1) % f.length; } while (s.duo.includes(f[k])); s.duo[i] = f[k]; }
    else if (a === 'buy') { const p = E.buy(s, +v); if (p) { if (s.au) E.auto(s); Sound.play('goal'); haptic('ok'); toast(`${p.t} в команде`); } }
    else if (a === 'sell') { const p = E.by(s, +v); if (b.dataset.sure) { const n = E.sell(s, +v); toast(`${p.t} продан: +${money(n)}`); } else { b.dataset.sure = 1; b.textContent = 'Точно?'; return true; } }
    else if (a === 'up') { if (E.upgrade(s, v)) { Sound.play('goal'); toast(`${E.UP[v][0]}: уровень ${s.up[v]}`); } }
    else if (a === 'reset') { if (b.dataset.sure) { Store.d.cc = null; view = 'hub'; } else { b.dataset.sure = 1; b.textContent = 'Точно? Всё пропадёт'; return true; } }
    else if (a === 'sim') { save(); openLive(); return true; }
    else if (a === 'own') { own(); return true; }
    else if (a === 'ok') { s.last.seen = 1; view = 'hub'; top = true; }
    else if (a === 'season') { const r = E.nextSeason(s, euroClubs()); view = 'hub'; top = true; toast(`Из академии: ${r.born.map(sur).join(', ')}`); }
    save(); const y = document.querySelector('.fm-main'), sc = y ? y.scrollTop : 0; re(); const n = document.querySelector('.fm-main'); if (n) { n.scrollTop = top ? 0 : sc; const h = a === 'pos' && pick >= 0 && n.querySelector('.cm-two'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); } return true; // выбрал место — сразу видно, кем заменить
  }
  return { render, click, tile, footballResult, footballExit, crest, get view() { return view; }, set view(v) { view = v; } };
})();
