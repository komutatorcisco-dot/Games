// Экраны чата с игроками и пресс-конференции. C — помощники из careermode.js. Правила в careerchat.js.
'use strict';
const CareerChatUI = (C) => {
  const E = CareerEng, F = CareerChat, { S, esc, sur, pl, face, shirt, crest, btn, I, h3, dt, pos, moodT, hue } = C, plus = (v) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
  const TI = { promise: ['doc', '#c6e76a'], help: ['sc', '#8cc4ff'], honest: ['shld', '#c4b1ff'], push: ['bolt', '#ffb067'], praise: ['star', '#ffd970'], calm: ['fa', '#ff9fb0'], joke: ['chat', '#7fe0c4'] };
  const time = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, yrs = (n) => pl(n, 'год', 'года', 'лет'), last = (c) => c.m[c.m.length - 1];
  const mood = (p) => `<em style="color:${hue(p.h, 28, 60)}">${moodT(p.h)}</em>`;

  // ---------- список ----------
  const row = (s, c) => { const p = E.by(s, c.i), l = last(c), w = c.u || (c.q && !c.q.mine); return `<button class="cr9 ${w ? 'on' : ''}" data-a="sheet:talk:${p.i}">${face(p, 58, shirt(p, 52, s.club))}<span><b>${esc(sur(p.t))}</b><small>${l[0] ? 'Ты: ' : ''}${esc(l[1])}</small></span><i><time>${l[2] === E.day(s) ? time(l[3]) : dt(l[2]).replace(/ \d{4}$/, '')}</time>${w ? '<u></u>' : ''}</i></button>`; };
  const vowRow = (s, p) => { const v = p.vw, n = F.vowN(v), left = v.m; return `<button class="vw9" data-a="sheet:talk:${p.i}">${face(p, 48, shirt(p, 44, s.club))}<span><b>${esc(sur(p.t))}</b><small>${F.vowT(v)}</small>${n ? `<i style="--v:${Math.round(Math.min(1, v.g / v.n) * 100)}%"></i>` : ''}</span><em>${n ? `<b>${n}</b>` : ''}<small>${left < 2 ? 'последний матч' : `ещё ${left} ${pl(left, 'матч', 'матча', 'матчей')}`}</small></em></button>`; };
  // кабинет: входящие, вся команда, обещания
  let tb = 'in';
  const wait = (n) => `${n} ${pl(n, 'игрок ждёт', 'игрока ждут', 'игроков ждут')} ответа`;
  const LN = [['GK', 'Вратари'], ['DF', 'Защита'], ['MF', 'Полузащита'], ['FW', 'Атака']];
  const man9 = (s, p) => { const c = F.get(s, p.i), w = c && (c.u || (c.q && !c.q.mine)), why = p.lo ? 'в аренде' : p.vw ? 'ждёт обещанного' : p.tk && !w ? 'думает' : ''; return `<button class="cr9 ${w ? 'on' : ''}" data-a="sheet:talk:${p.i}">${face(p, 58, shirt(p, 52, s.club))}<span><b>${esc(sur(p.t))}</b><small>${mood(p)}${why ? `, ${why}` : ''}</small></span><i>${w ? '<u></u>' : `<s>${I('chat')}</s>`}</i></button>`; };
  function page() {
    const s = S(), L = F.list(s), V = F.vows(s), W = F.fresh(s), n = W.length, on = tb, old = L.filter((c) => !W.includes(c));
    const list = (t, M) => (M.length ? `${h3(t)}<section class="ch-l">${M.map((c) => row(s, c)).join('')}</section>` : '');
    const seg = [['in', 'Входящие', n], ['all', 'Команда', 0], ['v', 'Обещания', V.length]].map(([k, t, x]) => `<button role="tab" aria-selected="${on === k}" class="${on === k ? 'on' : ''}" data-a="cab:${k}">${t}${x ? `<u>${x}</u>` : ''}</button>`).join('');
    const b = on === 'v' ? (V.length ? `<section class="ch-v">${V.map((p) => vowRow(s, p)).join('')}</section>` : '<p class="ck-em">Ты пока никому ничего не обещал</p>') : on === 'all' ? LN.map(([k, t]) => { const M = s.sq.filter((p) => p.p === k).sort((x, y) => x.h - y.h); return M.length ? `${h3(t)}<section class="ch-l">${M.map((p) => man9(s, p)).join('')}</section>` : ''; }).join('')
      : L.length ? list('Ждут ответа', W) + list('Прочитанные', old) : `<p class="ck-em">Писем пока нет. Можешь написать первым</p>${btn('cab:all', 'Выбрать игрока', 'go')}`;
    return `<section class="ck-room">${C.scene('office', s.club)}<h2>Кабинет<small>${n ? wait(n) : 'Все ответы даны'}</small></h2></section><div class="ck-seg cb9s" role="tablist">${seg}</div>${b}`;
  }
  // плитка на главной: кто-то ждёт ответа или просто вход в кабинет
  const home = (s) => { const W = F.fresh(s), c = W[0], p = c && E.by(s, c.i), n = W.length; return `<button class="cb9h" data-a="page:chats">${p ? face(p, 62, shirt(p, 56, s.club)) : `<i>${I('chat')}</i>`}<span><b>Кабинет</b><small class="${p ? 'on' : ''}">${p ? `${esc(sur(p.t))}: ${esc(last(c)[1])}` : 'Поговорить с игроками'}</small></span>${n ? `<u>${n}</u>` : I('play')}</button>`; };

  // ---------- чат ----------
  function fxT(fx) { const o = []; (fx || []).forEach(([k, v]) => { o.push({ h: () => [`настроение ${plus(v)}`, v > 0], m: () => [`команда ${plus(v)}`, v > 0], f: () => [`свежесть ${plus(v)}`, true], x: () => ['подрос на тренировке', true], v: () => [`ждёт: ${v}`, true], pr: () => ['ждёт место в составе 3 матча', true] }[k]()); }); return o.map(([t, g]) => `<span class="${g ? 'g' : 'r'}">${t}</span>`).join(''); }
  function stat(s, p) {
    const M = p.m5 || [], sum = F.mins(p), av = p.gm && p.rs ? (p.rs / p.gm).toFixed(1).replace('.', ',') : '–', f = (h, v) => `<span><b>${v}</b><small>${h}</small></span>`;
    return `<div class="cs9"><section><h4>Последние матчи<b>${sum} ${pl(sum, 'минута', 'минуты', 'минут')}</b></h4><div class="mb9">${M.length ? M.map((m) => `<i style="--h:${Math.max(3, Math.min(100, Math.round(m / 90 * 100)))}px" class="${m ? '' : 'z'}"><b>${m}</b></i>`).join('') : '<p>Матчей ещё не было</p>'}</div></section><section class="n4">${f('матчей', p.gm || 0)}${f('голов', p.g || 0)}${f('передач', p.a || 0)}${f('оценка', av)}</section><section class="ln9"><p><span>Место</span><b>${s.xi.includes(p.i) ? 'в основе' : 'запасной'}</b></p><p><span>Контракт</span><b>${p.ln ? 'аренда' : p.c <= s.season ? 'кончается летом' : `ещё ${p.c - s.season + 1} ${pl(p.c - s.season + 1, 'сезон', 'сезона', 'сезонов')}`}</b></p>${p.bw ? `<p><span>Не верит обещаниям</span><b class="r">помнит ${p.bw}</b></p>` : ''}</section>${btn(`sheet:pl:${p.i}`, 'Карточка игрока', 'dim')}</div>`;
  }
  function talk(i) {
    const s = S(), sh = C.sheet(), p = E.by(s, +i); if (!p) return ''; const c = F.get(s, p.i), T = E.TALK(), tab = sh.tab === 's'; F.read(s, p.i); const n9 = sh.pop || 0; let day = 0;
    const log = !c ? '' : c.m.map(([w, t, d, m], n) => { const h = d !== day ? `<h5><span>${d === E.day(s) ? 'Сегодня' : dt(day = d)}</span></h5>` : ''; day = d; const k = n - (c.m.length - n9); return `${h}<p class="${w ? 'me' : ''} ${k >= 0 ? 'pop' : ''}" style="--d:${Math.max(0, k)}">${esc(t)}<time>${time(m)}${w ? '<svg viewBox="0 0 22 12" aria-hidden="true"><path d="M1 6.500l3.800 3.800L12 2M8.500 8.800l1.700 1.500L18 2" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</time></p>`; }).join('');
    const ans = (a, tone, t, k) => `<button data-a="${a}" style="--c:${TI[tone][1]};--i:${k}"><i>${I(TI[tone][0])}</i><b>${esc(t)}</b><s></s></button>`, q = c && c.q, W9 = !q && !sh.ot ? F.soft(s, p.i) : [];
    const foot = q && q.tk ? `<h6>Твой ответ</h6>${q.tk.r.map(([tone, t], n) => ans(`ch9r:${p.i}:${n}`, tone, t, n)).join('')}` : q ? `<h6>Твой ответ</h6>${F.options(s, p.i).map(([n, o], k) => ans(`ch9s:${p.i}:${n}`, o[0], o[1], k)).join('')}`
      : W9.length ? `<h6>Твой ответ</h6>${W9.map(([tone, t], n) => ans(`ch9w:${p.i}:${n}`, tone, t, n)).join('')}${T && !p.tk && !p.lo ? '<button class="ot9" data-a="ch9o">Написать о другом</button>' : ''}`
      : `${sh.fx && sh.fx.length ? `<div class="fx9">${fxT(sh.fx)}</div>` : ''}${p.vw && p.vw.k === 'rn' ? btn(`ch9c:${p.i}`, 'К контракту', 'go') : ''}${p.tk || p.lo ? `<p class="w9">${p.lo ? 'Он в аренде' : `Дай ему подумать. Написать снова можно через ${p.tk} ${pl(p.tk, 'матч', 'матча', 'матчей')}`}</p>` : T ? `<h6>О чём написать</h6><div class="tp9">${Object.entries(T.T).map(([k, x]) => `<button data-a="ch9t:${p.i}:${k}">${x.t}</button>`).join('')}</div>` : ''}`;
    return `<div class="ch9"><header>${face(p, 84, shirt(p, 76, s.club))}<span><b>${esc(p.t)}</b><small>${pos(p)}${E.ageOf(s, p)} ${yrs(E.ageOf(s, p))}</small>${mood(p)}</span>${crest(s.club, 44)}</header><nav><button class="${tab ? '' : 'on'}" data-a="plt:">Чат</button><button class="${tab ? 'on' : ''}" data-a="plt:s">Статистика</button></nav>${tab ? stat(s, p) : `${p.vw ? `<div class="vt9"><span><small>Ты обещал</small><b>${F.vowT(p.vw)}</b></span><em>${F.vowN(p.vw) || (p.vw.m < 2 ? 'ждёт' : `ещё ${p.vw.m} ${pl(p.vw.m, 'матч', 'матча', 'матчей')}`)}</em></div>` : ''}<div class="lg9">${log || `<p class="ck-em">Вы ещё не переписывались</p>`}</div><footer class="${n9 ? 'an' : ''}" style="--w:${n9}">${foot}</footer>`}</div>`;
  }

  // ---------- пресс-конференция: сцена из готовых кадров ----------
  const SC = { W: 780, H: 912, x: 216, y: 128, w: 368, h: 304, c: 4 }, IM = {}; let cv = null, ly = null, hd = null, key = '', raf = 0, st = null;
  const img = (n) => IM[n] || (IM[n] = new Promise((y) => { const i = new Image(); i.onload = () => y(i); i.onerror = () => { delete IM[n]; y(null); }; i.src = n.includes('/') ? n : `img/career/press/${n}.webp?v=2`; }));
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }, can = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function dye(im, col) { const c = can(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }
  const add = (im, m) => { const c = can(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'lighter'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over'; return c; };
  async function build(s) {
    const col = C.hex(s.club), name = (s.co && s.co.me && s.co.me.t) || 'Тренер', k = `${s.club}|${col}|${name}`; if (k === key && ly) return true; const t = lum(col[0]) > 0.72 ? (lum(col[1]) > 0.72 ? '#8d9ab8' : col[1]) : lum(col[0]) < 0.07 ? (lum(col[1]) < 0.07 || lum(col[1]) > 0.72 ? '#59657e' : col[1]) : col[0];
    const u = C.crestUrl(s.club), [b, m, h, hm, cr] = await Promise.all([img('base'), img('mask'), img('heads'), img('headm'), u ? img(u) : null]); if (!b || !m || !h || !hm) return false; ly = add(b, dye(m, t)); hd = add(h, dye(hm, t)); const x = ly.getContext('2d');
    if (cr) { const put = (cx, cy, w, a) => { const r = Math.min(w / cr.width, w * 1.12 / cr.height); x.save(); x.translate(cx, cy); x.rotate(a); x.drawImage(cr, -cr.width * r / 2, -cr.height * r / 2, cr.width * r, cr.height * r); x.restore(); }; put(500, 562, 72, 0.03); x.shadowColor = 'rgba(255,255,255,.95)'; x.shadowBlur = 9; put(179, 550, 80, 0); put(179, 550, 80, 0); x.shadowBlur = 0; x.shadowColor = 'transparent'; }
    x.fillStyle = '#eef2fa'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 46; const nm = name.toUpperCase(); do { x.font = `800 ${--fs}px "Inter T",Arial,sans-serif`; } while (fs > 18 && x.measureText(nm).width > 372); x.fillText(nm, 466, 782); key = k; return true;
  }
  // кадры: 0–4 повороты головы слева направо; дальше по четыре на сторону: моргнул, рот приоткрыт, открыт, кивок
  const side = [0, 2, 4];
  function frame(t) {
    raf = 0; if (!st || !cv || !cv.isConnected || document.hidden) return; if (t - (st.l || 0) > 66) { st.l = t; const e = t - st.t0, sd = st.side; let f;
      const talk = st.say && t - st.say < 2300; if (st.pos !== side[sd]) { if (t - (st.m || 0) > 95) { st.pos += Math.sign(side[sd] - st.pos); st.m = t; } f = st.pos; } else if (talk) f = 5 + sd * 4 + [1, 2, 1, 3, 2, 1, 2, 3, 1][Math.floor(t / 110) % 9]; else f = e % 3700 < 130 ? 5 + sd * 4 : side[sd];
      if (f !== st.f) { st.f = f; const x = cv.getContext('2d'); if (!st.d) { x.drawImage(ly, 0, 0); st.d = 1; } x.drawImage(hd, f % SC.c * SC.w, Math.floor(f / SC.c) * SC.h, SC.w, SC.h, SC.x, SC.y, SC.w, SC.h); } }
    raf = requestAnimationFrame(frame);
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
  // после каждой перерисовки листа: сцена живёт в одном canvas, чат прокручен вниз
  function mount(n) {
    const lg = n && n.querySelector('.lg9'); if (lg) lg.scrollTop = lg.scrollHeight; const b = n && n.querySelector('.pr9 .st9'); if (!b) { st = null; return; } const s = S(), q = F.press(s);
    if (!cv) { cv = can(SC.W, SC.H); cv.setAttribute('aria-hidden', 'true'); } b.prepend(cv); const sd = q ? [0, 2, 1][q.at % 3] : 1; if (!st) st = { t0: performance.now(), pos: 2 }; st.side = sd; const cur = q && q.Q[q.at], said = cur && cur.r ? `${q.at}` : ''; if (said && st.sk !== said) { st.sk = said; st.say = performance.now(); } else if (!said) { st.sk = ''; st.say = 0; }
    build(s).then((ok) => { if (ok && st) { b.classList.add('ok'); st.d = 0; st.f = -1; go(); } });
  }
  const man = (m, w) => `<img class="jr9" src="img/career/press/${m[0]}.webp?v=1" width="${w}" height="${Math.round(w * 15 / 13)}" alt="">`;
  const card = (s) => { const q = F.press(s); return !q ? '' : `<button class="pc9" data-a="sheet:press"><span class="fs">${q.Q.map((x) => man(F.MEN[x.m], 64)).join('')}</span><span class="tx"><b>Журналисты ждут</b><small>${q.Q.length} ${pl(q.Q.length, 'вопрос', 'вопроса', 'вопросов')} о матче</small></span>${I('play')}</button>`; };
  const imp = (h, v, k) => `<span class="${v > 0 ? 'g' : v < 0 ? 'r' : ''}">${I(k)}<small>${h}</small><b>${v ? plus(v) : '0'}</b></span>`;
  function press() {
    const s = S(), c = F.press(s), l = s.last; if (!c) return ''; const q = F.pq(s), v = q && F.pView(s, q), r = q && q.r, sc = l ? (l.home ? [s.club, l.sc[0], l.sc[1], l.id] : [l.id, l.sc[1], l.sc[0], s.club]) : null;
    const top = `<div class="st9">${sc ? `<div class="sc9">${crest(sc[0], 26)}<b>${sc[1]}:${sc[2]}</b>${crest(sc[3], 26)}</div>` : ''}<div class="dt9">${c.Q.map((_, i) => `<i class="${i < c.at ? 'ok' : i === c.at ? 'on' : ''}"></i>`).join('')}</div></div>`;
    if (!q) return `<div class="pr9">${top}<section class="end"><h2>${c.t + c.f > 4 ? 'Зал аплодирует' : c.t + c.f < 0 ? 'Завтра будет громко' : 'Спасибо, вопросов больше нет'}</h2><div class="im9">${imp('Команда', c.t, 'team')}${imp('Болельщики', c.f, 'fa')}</div>${c.w && E.by(s, c.w) ? `<button class="cr9 on" data-a="sheet:talk:${c.w}">${face(E.by(s, c.w), 58, shirt(E.by(s, c.w), 52, s.club))}<span><b>${esc(sur(E.by(s, c.w).t))}</b><small>написал после твоих слов</small></span><i><u></u></i></button>` : ''}${btn('prx', 'Готово', 'go')}</section></div>`;
    const who = `<div class="wh9">${man(v.man, 92)}<span><b>${esc(v.man[1])}</b><small>${esc(v.man[2])}</small></span>${v.p ? `<em>${face(v.p, 58, shirt(v.p, 52, s.club))}</em>` : ''}</div>`;
    return `<div class="pr9 ${r ? 'rp' : ''}">${top}<section>${r ? `<article class="np9"><header><b>${esc(v.man[2])}</b><small>${esc(v.man[1])}</small></header><h2>«${esc(r.s)}»</h2><p>${esc(r.e)}</p></article><div class="im9">${imp('Команда', r.t, 'team')}${imp('Болельщики', r.f, 'fa')}</div>${btn('prn', c.at + 1 < c.Q.length ? 'Следующий вопрос' : 'Завершить', 'go')}` : `${who}<h2 class="q9">${esc(v.q)}</h2><div class="an9">${v.a.map((t, i) => `<button data-a="pra:${i}" style="--i:${i}">${esc(t)}<s></s></button>`).join('')}</div>`}</section></div>`;
  }
  // нажатия; вернёт true, если это наше
  function act(a, vv) {
    const s = S(), sh = C.sheet(), snd = (ok) => { Sound.play(ok ? 'good' : 'bad'); if (ok) C.haptic('ok'); };
    if (a === 'cab') { tb = vv[0]; Sound.play('tap'); return true; }
    if (a === 'ch9o') { sh.ot = 1; sh.pop = 0; return true; }
    if (a === 'ch9s' || a === 'ch9r' || a === 'ch9w') { const c = F.get(s, +vv[0]), n = c ? c.m.length : 0, x = ({ ch9s: F.say, ch9r: F.reply, ch9w: F.sayS }[a])(s, +vv[0], +vv[1]); if (x) { sh.fx = [...(sh.fx || []), ...x.fx]; sh.pop = Math.max(1, F.get(s, +vv[0]).m.length - n); if (n > 21) sh.pop = x.next ? 3 : 2; if (typeof CSnd !== 'undefined') { CSnd.fx('msg'); if (x.ok) C.haptic('ok'); } else snd(x.ok); } return true; }
    if (a === 'ch9t') { if (F.ask(s, +vv[0], vv[1])) { sh.fx = []; sh.pop = 2; } return true; }
    if (a === 'ch9c') { C.go({ k: 'pl', v: vv[0], tab: 'c', fresh: 1 }); return true; }
    if (a === 'pra') { const x = F.answer(s, +vv[0]); if (x) { if (x.w) F.press(s).w = x.w; snd(x.t + x.f >= 0); if (typeof CSnd !== 'undefined') CSnd.fx('camera'); } sh.fresh = 1; return true; }
    if (a === 'prn') { F.next(s); sh.fresh = 1; Sound.play('tap'); return true; } if (a === 'prx') { F.leave(s); C.go(null); return true; } return false;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st) go(); });
  return { SH: { talk, press }, page, home, card, act, mount, tab: () => tb, nums: (s) => ({ laptop: F.fresh(s).length, notes: F.vows(s).length }) };
};
