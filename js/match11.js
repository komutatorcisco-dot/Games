// Матч 11 на 11 как в карьере: стоячее поле с номерами, в опасный момент обе стороны выбирают, что делать.
// Правила — js/m11eng.js, поле — js/careerpitch.js, вид — классы .ck из css/career.css. Этот файл ничего не начисляет.
// Match11.open({ me: 0|1, T: [команда хозяина, команда гостя], seed, level, link, rec, title, knock, save(rec), leave(), end({ score, pens, M }) })
// команда: { form, sys, xi: [11 игроков], name, club, emo }. score и pens — «я : соперник».
'use strict';
const Match11 = (() => {
  // ord: 1 — матч на приказах (дивизионы): правила js/ordeng.js, карточки js/orders.js. Тогда вместо тактики в руке 4 приказа, team.dk — набор
  let V = null, root = null;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), TAC = [['wall', 'Оборона'], ['def', 'От обороны'], ['ctrl', 'Баланс'], ['wing', 'Атака'], ['storm', 'Штурм']], SIDE3 = ['Влево', 'По центру', 'Вправо'], LVL = { easy: 1, normal: 1, hard: 1 };
  const NM = { GK: [1, 12], RB: [2, 22], LB: [3, 23], CB: [4, 5, 15], CDM: [6, 16], CM: [8, 14, 18], CAM: [10, 20], RM: [7, 17], LM: [11, 21], RW: [7, 17], LW: [11, 21], ST: [9, 19, 29] };
  const sur = (n) => { const w = String(n || '').split(' '); return w.length > 1 ? w.slice(1).join(' ') : String(n || ''); };
  // только то, что нужно матчу: у обоих телефонов должны быть одинаковые данные, иначе разойдётся счёт
  const pack = (xi) => xi.map((p) => p && ({ name: String(p.name || '').slice(0, 40), r: cl(Math.round(p.r) || 55, 30, 99), st: (p.st && p.st.length > 5 ? p.st : Array(6).fill(p.r)).slice(0, 6).map((v) => cl(Math.round(v) || 50, 1, 99)), pos: [].concat(p.pos || []).slice(0, 6).map(String), club: p.club || '', lg: p.lg || '', nat: p.nat || '', icon: !!p.icon, rar: p.rar || '', key: p.key || '', face: p.face || '' }));
  const valid = (t) => !!(t && XD.FORMATIONS[t.form] && Array.isArray(t.xi) && t.xi.length === 11 && t.xi.every((p) => p && typeof p.name === 'string'));
  // места схемы драфта → места поля: строки от своих ворот вперёд, в строке слева направо
  function order(form) { const L = XD.FORMATIONS[form].slots.map((s, i) => ({ i, x: s.x, y: s.y })), f = L.slice(1).sort((a, b) => b.y - a.y || a.x - b.x), r = [0]; form.split('-').map(Number).forEach((n) => f.splice(0, n).sort((a, b) => a.x - b.x).forEach((s) => r.push(s.i))); return r; }
  function nums(form) { const u = new Set(); return XD.FORMATIONS[form].slots.map((s) => { let n = (NM[s.pos] || [30]).find((k) => !u.has(k)) || 30; while (u.has(n)) n++; u.add(n); return n; }); }
  const card = (p) => { try { return (p.key && Cards.get(p.key)) || Cards.all().find((c) => c.name === p.name || c.n0 === p.name) || null; } catch (e) { return null; } };
  const photo = (p) => { const c = card(p); if (c && c.faceUrl) return c.faceUrl; const id = (c && c.face) || p.face; return id && /^[\w-]+$/.test(String(id)) ? faceSrc(id) : ''; };
  const face = (s, i, w) => { const p = V.T[s].xi[i]; if (p.u === undefined) p.u = photo(p); return `<span class="cm-fc" style="width:${w}px;height:${w}px">${p.u ? '' : CMode.shirt({ n: V.nm[s][i], t: p.name, p: i ? '' : 'GK' }, w - 6, V.T[s].club || p.club || '—')}${p.u ? `<img src="${esc(p.u)}" alt="">` : ''}</span>`; };
  const btn = (a, t, c = '') => `<button class="ck-b ${c}" data-m="${a}">${t}</button>`;
  const v = (s) => (s === V.me ? 0 : 1), nm = (s, i) => sur((V.T[s].xi[i] || {}).name);
  // цвета формы: клуб, из которого больше всего игроков
  function kits() {
    const hx = (h) => (/^#[0-9a-f]{6}/i.test(h) ? h.slice(0, 7) : '#3b4f8f'), n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), far = (p, q) => Math.hypot(...n(p).map((x, i) => x - n(q)[i])) > 120;
    const of = (t, d) => { const c = {}; t.xi.forEach((p) => { c[p.club] = (c[p.club] || 0) + 1; }); const top = t.club || Object.keys(c).sort((a, b) => c[b] - c[a])[0]; return ((typeof CLUB_COL !== 'undefined' && CLUB_COL[top]) || d).map(hx); };
    const a = V.T[V.me].kit || of(V.T[V.me], ['#ffc21f', '#1a1446']), b = V.T[1 - V.me].kit || of(V.T[1 - V.me], ['#e3243f', '#ffffff']), B = [b[0], b[1], '#f4f4f4', '#2a3048'].find((h) => far(h, a[0])) || '#2a3048'; return [a, [B, B === b[0] ? b[1] : '#22282e']];
  }
  const badge = (t) => (t.club ? CMode.crest(t.club, 44) : `<i class="em9">${esc(t.emo || '⚽')}</i>`);
  const SAY = ['Красиво!', 'Ну и вратарь!', 'Повезло', 'Как так?!', 'Ещё отыграюсь', 'Хорошая игра']; // быстрые фразы сопернику
  const online = () => !!(V.link && !V.solo), host = () => V.me === 0;

  // ---------- вход и выход ----------
  function open(o) {
    close(); const T = o.T.map((t) => ({ ...t, xi: pack(t.xi) })); if (!T.every(valid)) { toast('Не получилось собрать составы'); return false; }
    const M = o.ord ? Ord.create(T[0], T[1], o.seed) : o.rec ? M11.replay(T[0], T[1], o.seed, o.rec, o.plan) : M11.plan(M11.create(T[0], T[1], o.seed), o.plan); if (o.from) { M.min = o.from.min; M.sc = o.from.sc.slice(); M.duel = o.from.duel; M.dn = 0; if (o.from.over) M.over = true; }
    V = { o, M, T, me: o.me | 0, link: o.link || null, solo: false, nm: T.map((t) => nums(t.form)), or: T.map((t) => order(t.form)), tac: 2, op: 2, sp: online0(o) ? 1 : [1, 2, 4].includes(Store.d.m11sp) ? Store.d.m11sp : 1, queue: [], opk: {}, my: {}, feed: [], q: null, say: [], half: false, hf: M.min >= 45 ? 1 : 0, over: M.over, S: null, t: 0, go: !o.link };
    const lt = M.rec.tac[M.rec.tac.length - 1]; if (lt !== undefined) { const p = [Math.floor(lt / 5), lt % 5]; V.tac = p[V.me]; V.op = p[1 - V.me]; }
    if (o.ord) { V.ord = 1; V.pend = []; V.opQ = []; V.tick = 0; V.lv = { easy: 0, normal: 1, hard: 2 }[o.level] === undefined || o.link ? 1 : { easy: 0, normal: 1, hard: 2 }[o.level]; V.fc = Orders.faces(T[V.me].xi, M.T[V.me].pos).map((i) => photo(T[V.me].xi[i])); V.slot = {}; V.fo = Orders.faces(T[1 - V.me].xi, M.T[1 - V.me].pos).map((i) => photo(T[1 - V.me].xi[i])); } V.shown = [M.sc[V.me], M.sc[1 - V.me]]; V.sh = [M.ch[V.me], M.ch[1 - V.me]]; V.kits = kits(); M.ev.slice(-3).forEach((e) => V.feed.unshift(told(e).slice(0, 2)));
    root = document.createElement('div'); root.className = 'ck m11 livem'; root.innerHTML = `<div class="ck-m"><div class="ck-lv"><header></header><div class="ck-pitch"><canvas></canvas><h2>ГОЛ!</h2><div class="gl"></div><div class="pg"></div>${o.ord ? `<div class="od-v s0"></div><div class="od-v s1"></div><div class="od-1"></div><div class="od-n"></div>${o.coach ? '<div class="od-tip"></div>' : ''}` : ''}</div><div class="ck-feed"></div><div class="ck-cmd"></div></div></div>`;
    document.body.appendChild(root); document.body.classList.add('m11-on'); root.addEventListener('click', click);
    const avg = M.T.map((t) => t.rating), K = V;
    V.pitch = CareerPitch(root.querySelector('canvas'), { both: 1, form: () => T[K.me].form, foe: () => T[1 - K.me].form, kits: V.kits, num: (sd, i) => K.nm[sd ? 1 - K.me : K.me][K.or[sd ? 1 - K.me : K.me][i]], name: (sd, i) => { const s = sd ? 1 - K.me : K.me; return nm(s, K.or[s][i]); }, photo: (sd, i) => { const s = sd ? 1 - K.me : K.me, p = T[s].xi[K.or[s][i]]; if (p.u === undefined) p.u = photo(p); return p.u; }, rest: () => K.half,
      top: () => { const c = K.pitch && root && root.querySelector('canvas'), n = root && root.querySelector('header > span'); return c && n ? Math.max(0, Math.round(n.getBoundingClientRect().bottom - c.getBoundingClientRect().top)) + 20 : 80; }, idx: (id, sd = 0) => K.or[sd ? 1 - K.me : K.me].indexOf(id - 1),
      hold: () => (V !== K ? 2 : K.q || K.half || K.over || !K.go ? 1 : 0), sp: () => K.sp, tac: (sd) => { if (K.ord) { const a = K.M.O.a[sd ? 1 - K.me : K.me]; return a ? 'pck'[Ord.L[a.id].c] : ''; } const t = sd ? K.op : K.tac; return t > 2 ? 'p' : t < 2 ? 'c' : ''; }, push: () => (K.ord ? cl(K.M.O.bar[K.me] - K.M.O.bar[1 - K.me], -90, 90) / 10 : (K.tac - 2) * 4), get edge() { return K.ord ? cl(0.5 + (K.M.O.bar[K.me] - K.M.O.bar[1 - K.me]) * 0.003, 0.25, 0.75) : this.edge0; }, edge0: cl(0.5 + (avg[V.me] - avg[1 - V.me]) * 0.02, 0.25, 0.75) });
    if (V.link) { wire(); watch9(); } else Sound.play('whistle');
    try { if (TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ }
    draw(); if (M.over && M.sc[0] === M.sc[1] && o.knock) shootout(); loop(); return true;
  }
  const online0 = (o) => !!o.link;
  function close() { if (!V) return; const K = V; V = null; clearTimeout(K.t); clearTimeout(K.pt); clearInterval(K.rt); clearInterval(K.wt9); if (K.pitch) K.pitch.stop(); if (K.link) { const L = K.link; L.onMsg = L.onClose = null; setTimeout(() => { try { L.close(); } catch (e) { /* уже закрыто */ } }, 1500); } root.remove(); root = null; document.body.classList.remove('m11-on'); try { if (TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } }
  const save = () => { if (V.o.save && !V.link) V.o.save(V.M.rec); };
  function finish() { const K = V, sc = [K.M.sc[K.me], K.M.sc[1 - K.me]], S = K.S; close(); K.o.end({ score: sc, pens: S ? { a: S.k[K.me].slice(), b: S.k[1 - K.me].slice() } : null, M: K.M, me: K.me }); }
  function leave() { const K = V, on = online(); if (on) K.link.send({ t: 'bye' }); close(); if (K.o.leave) K.o.leave(on); }
  function back() { if (!V) return false; if (V.over && !V.S) { finish(); return true; } V.ask = !V.ask; draw(); return true; }

  // ---------- онлайн: хозяин ведёт часы и шлёт минуты с тактиками, в дуэли каждый шлёт свой выбор ----------
  function wire() {
    const K = V, L = K.link;
    L.onMsg = (m) => { if (V === K && m && K.ord && (m.t === 'go' || m.t === 'f1' || (m.t === 'st' && m.f))) { K.seen = Date.now(); if (m.t === 'go') { if (!host()) start(); return; } if (m.t === 'f1') { K.opF = host() ? cl(m.v | 0, 0, 11) : 99; } else if (!host()) { K.f9 = [cl(m.f[0] | 0, -1, 11), cl(m.f[1] | 0, -1, 11)]; start(); } firstUi(); first8(); return; } if (V !== K || !m) return; K.seen = Date.now(); const t3 = (x) => cl(x | 0, 0, 4);
      if (m.t === 'ready') { if (host()) start(); } else if (m.t === 'st' && !host()) { K.queue.push(K.ord ? [cl(m.h | 0, -1, 11), cl(m.g | 0, -1, 11)] : [t3(m.h), t3(m.g)]); start(); } else if (m.t === 'ord' && K.ord && host()) { if (K.opQ.length < 4) K.opQ.push(cl(m.v | 0, 0, 11)); } else if (m.t === 'tac' && host()) K.op = t3(m.v);
      else if (m.t === 'pick') { K.opk[String(m.n).slice(0, 5)] = cl(m.v | 0, 0, 2); settle(); } else if (m.t === 'em') said(1, m.n); else if (m.t === 're') { K.re1 = 1; draw(); again(); } else if (m.t === 'bye') gone('Соперник сдался — доигрываем с компьютером'); };
    L.onClose = () => { if (V === K) gone('Соперник отключился — доигрываем с компьютером'); };
    if (host()) K.rt = setTimeout(start, 9000); else { L.send({ t: 'ready' }); K.rt = setInterval(() => { if (V === K && !K.go) L.send({ t: 'ready' }); else clearInterval(K.rt); }, 3000); }
  }
  function start() { if (V.go) return; V.go = true; if (V.ord && online() && host()) V.link.send({ t: 'go' }); Sound.play('whistle'); draw(); loop(); }
  // фраза над именем того, кто сказал: сам — не чаще раза в 3 секунды
  function said(s, n) { n |= 0; if (s && n >= 20 && Store.d.noEm) return false; const t = n >= 20 ? (Emotes.ok(n - 20) ? Emotes.html(n - 20, 'go') : '') : SAY[n], now = Date.now(); if (!t || (V.say[s] && now - V.say[s].at < (s ? 1200 : 3000))) return false; const K = V, x = V.say[s] = { t, at: now, em: n >= 20 }; if (s) Sound.play('tap'); draw(); setTimeout(() => { if (V === K && K.say[s] === x) { K.say[s] = null; draw(); } }, 3000); return true; }
  // реванш: нажали оба — новый матч по той же связи, номер матча оба считают одинаково
  function again() { const K = V; if (!K || !K.over || !K.re0 || !K.re1 || K.solo || !K.o.rematch) return; const sc = [K.M.sc[K.me], K.M.sc[1 - K.me]], L = K.link, seed = (Math.imul(K.o.seed, 1664525) + 1013904223) >>> 0; K.link = null; L.onMsg = null; L.onClose = null; close(); K.o.rematch({ score: sc, seed, link: L, M: K.M, me: K.me }); }
  function gone(text) { if (V.solo) return; if (V.over && !V.S) { V.solo = true; if (V.re0) toast('Соперник вышел'); return draw(); } V.solo = true; V.go = true; if (V.ord) { V.opQ = []; if (V.M.O.pre && !(V.opF < 12)) V.opF = Ord.hand(V.M, 1 - V.me)[Math.floor(Math.random() * 4)]; first8(); } toast(text); V.o.level = V.o.level || 'normal'; if (V.q && V.my[V.q.key] !== undefined && V.opk[V.q.key] === undefined) V.opk[V.q.key] = botPick(); settle(); draw(); loop(); }

  // ---------- ход матча ----------
  function loop() {
    if (!V) return; clearTimeout(V.t); if (!V.go || V.half || V.over || V.q || V.busy || (V.ask && !online())) return; if (document.hidden && !online()) { V.t = setTimeout(loop, 400); return; }
    const M = V.M, late = online() && !host() && V.queue.length > (V.ord ? 4 : 14); if (V.ord && M.O.pre) { first9(); return; } if (!late && !(V.ord && document.hidden) && !V.pitch.ready && (V.w = (V.w | 0) + 1) < 150) { V.t = setTimeout(loop, 100); return; } V.w = 0;
    if (M.q) { duel(); return; }
    let T; if (online() && !host()) { if (!V.queue.length) { V.t = setTimeout(loop, 120); return; } T = V.queue.shift(); if (!V.ord) V.op = T[0]; } else {
      if (V.queue.length && !host()) T = V.queue.shift(); else if (V.ord) { const a = mineOrd(), b = online() ? foeOrd() : Ord.bot(M, 1 - V.me, V.lv); T = V.me ? [b, a] : [a, b]; if (online()) V.link.send({ t: 'st', h: T[0], g: T[1] }, T[0] < 0 && T[1] < 0); } else { if (!online()) V.op = XD.botTactic(LVL[V.o.level] ? V.o.level : 'normal', { min: M.min, score: M.sc }, 1 - V.me, V.op); T = V.me ? [V.op, V.tac] : [V.tac, V.op]; if (online()) V.link.send({ t: 'st', h: T[0], g: T[1] }, true); } }
    const was = M.min, ev = V.ord ? Ord.step(M, T) : M11.step(M, T); if (V.ord) { V.tick++; told9(ev.splice(0), T); } save();
    if (M.q) { V.busy = 1; const q = view(M.q); V.nq = q; V.pitch.approach(q.sc); V.w = 0; V.t = setTimeout(function wait() { if (!V) return; if (!(V.ord && document.hidden) && !V.pitch.ready && (V.w = (V.w | 0) + 1) < 150) { V.t = setTimeout(wait, 100); return; } V.busy = 0; V.w = 0; duel(); }, 100); clock(); return; }
    if (ev.length) { V.busy = 1; const gap = Math.abs(V.shown[0] - V.shown[1]), D = !ev.some((e) => e.k === 'goal') && gap > 2 ? 2600 : 3800; V.pitch.play(ev.map(forPitch), D / V.sp, once(() => { reveal(ev); after(was, V.flash ? 1700 : 300); }, 15000)); clock(); return; }
    clock(); after(was, V.ord ? (late ? 220 : 850) : late ? 40 : (was >= 80 && Math.abs(V.shown[0] - V.shown[1]) < 2 ? 480 : 320) / V.sp);
  }
  // исход показывает поле; таймер — только на крайний случай
  function once(fn, ms) { const K = V; let d = 0; const f = () => { if (d || V !== K) return; d = 1; clearTimeout(t); fn(); }, t = setTimeout(f, ms); return f; }
  function after(was, ms) {
    const M = V.M; V.busy = 0; if (V.shot) { const K = V, x = V.shot; setTimeout(() => { if (V === K && K.shot === x) { K.shot = null; draw(); } }, ms); } /* сцена пенальти закрывается сама, а не ждёт следующего момента */ if (was < 45 && M.min >= 45 && !V.hf) { V.hf = 1; V.pitch.kick(1); V.feed.unshift(['45′ Перерыв', 'i']); calm(); if (!V.link && !V.ord) V.half = true; draw(); }
    if (M.over && !V.over) { V.t = setTimeout(() => { V.flash = ''; V.over = true; Sound.play('whistle'); V.feed.unshift([`${M.min}′ Матч окончен`, 'i']); if (V.o.knock && M.sc[0] === M.sc[1]) shootout(); else draw(); }, V.flash ? ms : 300); return; }
    V.t = setTimeout(() => { if (!V) return; if (V.flash) { V.flash = ''; draw(); } loop(); }, V.flash ? ms / V.sp : ms);
  }
  const forPitch = (e) => ({ k: e.k, side: v(e.s), who: e.i + 1, as: e.as >= 0 ? e.as + 1 : 0, cn: e.cn, min: e.min });

  // ---------- дуэль ----------
  // вопрос глазами игрока: три варианта в цветах стрелок на поле. key — общий номер для обмена выбором
  function view(q) {
    const mine = v(q.s) === 0, pen = q.t === 'pen', w = { raw: q, mine, pen, key: q.kick ? 'k' + q.n : 'd' + q.n, at: q.s, o: [] };
    if (!pen) w.o = mine ? q.a.map((c, n) => ({ n, k: c.k, i: c.i, v: c.v, t: M11.NA[n], g: c.g, p: Math.round((c.g * 2 + c.rd) / 3 * 100) })) : [1, 0, 2].map((n) => ({ n, k: q.d[n].k, i: q.d[n].i, v: V.ord ? 0 : q.d[n].v, t: M11.ND[n], vs: ['против паса', 'против обводки', 'против удара'][n] }));
    w.sc = { t: pen ? (mine ? 'pen' : 'opn') : mine ? 'atk' : 'def', from: mine && !pen ? q.from + 1 : 0, o: pen ? [{ m: 'pen', i: q.i + 1 }] : w.o.map((c) => ({ m: c.k, i: c.i >= 0 ? c.i + 1 : 0 })) }; return w;
  }
  // «К моменту»: до ближайшего решения или перерыва быстро, дальше прежний темп
  const calm = () => { if (V.burst) { V.sp = V.burst; V.burst = 0; } };
  function duel() { if (!V.M.q || V.q) return; calm(); ask(V.nq && V.nq.raw === V.M.q ? V.nq : view(V.M.q)); }
  function ask(q) {
    V.nq = null; V.q = q; V.shot = null; if (!q.raw.kick) V.pitch.scene(q.sc); Sound.play(q.raw.kick ? 'tap' : 'whistle'); haptic('ok'); clearTimeout(V.pt);
    if (online()) V.pt = setTimeout(() => { if (V && V.q === q && V.my[q.key] === undefined) pick(Math.floor(Math.random() * 3)); }, 12000); draw(); settle();
  }
  // o.brain — почерк соперника (викенд-лига, серия пенальти): решает по прошлым моментам
  const botPick = () => (V.o.brain ? V.o.brain({ ev: V.M.ev, me: V.me, sk: V.M.rec.sk || [], first: V.S ? 1 : 0, sc: [V.M.sc[V.me], V.M.sc[1 - V.me]], half: V.M.min > 45, pen: !!(V.q && V.q.pen) }) : M11.bot(V.M, 1 - V.me, Math.random, V.q && V.q.pen));
  function pick(n) { const q = V.q; if (!q || V.my[q.key] !== undefined) return; V.my[q.key] = n; clearTimeout(V.pt); Sound.play('tap'); haptic('pop'); if (online()) V.link.send({ t: 'pick', n: q.key, v: n }); else if (V.opk[q.key] === undefined) V.opk[q.key] = botPick(); draw(); settle(); }
  function settle() {
    const q = V && V.q; if (!q) return; const m = V.my[q.key], p = V.opk[q.key]; if (m === undefined || p === undefined) return; const a = q.mine ? m : p, d = q.mine ? p : m; clearTimeout(V.pt); V.q = null; V.busy = 1;
    if (q.raw.kick) { const e = M11.kick(V.M, V.S, a, d); (V.M.rec.sk = V.M.rec.sk || []).push(a * 3 + d); save(); V.shot = { aim: a, kp: d, k: e.k }; V.sd = 1500; draw(); V.t = setTimeout(() => { flash(e, q); V.t = setTimeout(() => { V.flash = ''; V.busy = 0; V.shot = null; nextKick(); }, 1500); }, 1350); return; }
    const was = V.M.min, e = (V.ord ? Ord : M11).resolve(V.M, a, d); save(); const st = q.pen ? 2 : 0, D = (st ? 2400 : q.mine ? 3200 : 4300) / V.sp, hit = () => { reveal([e], q); after(was - 1, 1900); };
    V.sd = D; if (st) { V.shot = { aim: a, kp: d, k: e.k }; const K = V; setTimeout(() => { if (V === K) hit(); }, D * 0.86); }
    const by = q.mine ? e.i + 1 : (e.by >= 0 ? e.by : V.or[V.me][2]) + 1, lost = e.k === 'lost', dk = M11.DEF[d];
    const pe = q.mine ? { k: e.k, side: 0, who: e.i + 1, as: e.as >= 0 ? e.as + 1 : 0, m: M11.ATK[a], mt: 'atk', by } : lost ? { k: 'safe', side: 0, m: 'tack', mt: 'def', by } : { k: e.k, side: 1, who: e.i + 1, as: e.as >= 0 ? e.as + 1 : 0, m: dk === 'back' ? 'back' : 'tack', mt: 'def', by };
    if (st) { pe.st = 2; pe.mt = q.mine ? 'pen' : 'opn'; pe.aim = a; pe.kp = d; } V.pitch.run(pe, D, st ? null : once(hit, 15000)); draw();
  }
  // ---------- рассказ ----------
  function told(e) {
    const m = v(e.s) === 0, n = nm(e.s, e.i), as = e.as >= 0 ? nm(e.s, e.as) : '', t = e.min + '′ ';
    if (e.k === 'goal') return [`${t}ГОЛ! ${m ? '' : 'Забил '}${n}${e.q === 'pen' ? ', пенальти' : e.a === 2 ? ', издали' : as ? `, пас: ${as}` : ''}`, m ? 'gl' : 'bad'];
    if (e.k === 'lost') return [t + (m ? `${n}: соперник угадал и отобрал` : 'Угадали и отобрали мяч!'), m ? 'opp' : 'our'];
    return [t + (e.k === 'save' ? (m ? `Вратарь спас, бил ${n}` : `Наш вратарь тащит! Бил ${n}`) : `${n} бьёт мимо`), m ? 'our' : 'opp'];
  }
  // подпись после решения: угадал ли защитник
  function flash(e, q) {
    const m = q ? q.mine : v(e.s) === 0, goal = e.k === 'goal', ok = m ? goal : !goal; if (q && q.raw.kick) V.shown9 = 1;
    V.flash = goal ? (m ? 'goal' : 'bad') : ok ? 'ok' : 'no'; const x = !q ? (goal && e.as >= 0 ? `пас: ${nm(e.s, e.as)}` : '') : e.read ? (m ? 'соперник угадал' : 'ты угадал!') : m ? 'соперник ждал другого' : 'ты ждал другого';
    V.gl = [e.s, e.i, goal || !q ? x : `${e.k === 'lost' ? 'мяч отобрали' : e.k === 'save' ? 'вратарь отбил' : 'мимо'}, ${x}`]; Sound.play(goal ? (m ? 'goal' : 'bad') : ok ? 'good' : 'bad'); if (ok) haptic('ok'); draw(); if (goal) fx9('goal', m);
  }
  function reveal(ev, q) { ev.forEach((e) => { V.feed.unshift(told(e)); if (e.k !== 'lost') V.sh[v(e.s)]++; if (e.k === 'goal') V.shown[v(e.s)]++; if (e.k === 'goal' || q) flash(e, q); }); V.feed.length = Math.min(V.feed.length, 12); draw(); }

  // ---------- серия пенальти ----------
  function shootout() { V.over = true; V.S = M11.shoot(V.M); (V.M.rec.sk || []).forEach((x) => M11.kick(V.M, V.S, Math.floor(x / 3), x % 3)); V.feed.unshift(['Ничья: серия пенальти', 'i']); nextKick(); }
  function nextKick() { const S = V.S; if (S.over) { draw(); return; } const s = S.s, n = S.k[0].length + S.k[1].length; ask(view({ kick: 1, t: 'pen', n, s, i: S.by[s][S.k[s].length % 10] })); }

  // ---------- приказы ----------
  // свой приказ хозяина комнаты ждёт три минуты матча: столько же идёт по сети приказ гостя, и никто не быстрее
  const waits = () => V.pend.reduce((a, x) => a + Ord.L[x.id].e, 0), free = () => Ord.energy(V.M, V.me) - waits();
  function mineOrd() { const x = V.pend[0]; if (!x || x.at > V.tick) return -1; V.pend.shift(); return Ord.can(V.M, V.me, x.id) ? x.id : -1; }
  function foeOrd() { const s = 1 - V.me; while (V.opQ.length && !Ord.hand(V.M, s).includes(V.opQ[0])) V.opQ.shift(); return V.opQ.length && Ord.can(V.M, s, V.opQ[0]) ? V.opQ.shift() : -1; }
  function playOrd(id, b) {
    if (V.ord && V.M.O.pre) return pick1(id);
    if (!V.ord || V.over || V.q || V.half || !V.go || !Ord.hand(V.M, V.me).includes(id) || V.pend.some((x) => x.id === id)) return; if (free() < Ord.L[id].e) { haptic('bad'); b.classList.remove('sk'); void b.offsetWidth; b.classList.add('sk'); return; }
    const R9 = b.getBoundingClientRect(); V.slot[id] = { left: R9.left, top: R9.top }; V.pend.push({ id, at: V.tick + (online() && host() ? 3 : 0), t: Date.now() }); haptic('pop'); if (online() && !host()) V.link.send({ t: 'ord', v: id }); ordUi();
  }
  // ---------- первый приказ: оба выбирают тайно, потом карточки вскрываются ----------
  function first9() {
    if (V.f1) return; const K = V, T1 = 7000; V.f1 = { at: Date.now() }; Sound.play('whistle'); haptic('ok'); if (!online()) setTimeout(() => { if (V === K && K.M.O.pre) { K.opF = Ord.hand(K.M, 1 - K.me)[Math.floor(Math.random() * 4)]; firstUi(); first8(); } }, 900 + Math.random() * 1400);
    if (!K.o.coach) setTimeout(() => { if (V === K && K.M.O.pre && K.f1.me === undefined) pick1(Ord.hand(K.M, K.me)[Math.floor(Math.random() * 4)]); }, T1); if (online() && host()) setTimeout(() => { if (V === K && K.M.O.pre && K.opF === undefined) { K.opF = -1; first8(); } }, T1 + 9000); firstUi(); ordUi(); first8();
  }
  function pick1(id) { if (!V.f1 || V.f1.me !== undefined || !Ord.hand(V.M, V.me).includes(id)) return; V.f1.me = id; Sound.play('tap'); haptic('pop'); if (online()) V.link.send({ t: 'f1', v: host() ? 99 : id }); firstUi(); ordUi(); first8(); }
  function firstUi() {
    const n = root && root.querySelector('.od-1'); if (!n || !V.f1) return; if (!V.M.O.pre) { n.className = 'od-1'; return; } const f = V.f1, k = `${f.me}:${V.opF === undefined ? 0 : 1}`; if (n.dataset.k === k) return; n.dataset.k = k;
    n.innerHTML = `<h3>Первый приказ</h3><p>${f.me === undefined ? 'Выбери тайно, он бесплатный' : V.opF === undefined ? 'Соперник выбирает…' : 'Вскрываемся!'}</p><div>${f.me === undefined ? '<span class="bk me">?</span>' : oCard(0, f.me)}<em>VS</em><span class="bk ${V.opF === undefined ? '' : 'rd'}">?</span></div>${f.me === undefined && !V.o.coach ? '<i class="tm"></i>' : ''}`; n.className = 'od-1 on';
  }
  function first8() {
    const K = V; if (!K || !K.f1 || !K.M.O.pre || K.f1.go) return; let c; if (online() && !host()) { if (!K.f9) return; c = K.f9; } else { if (K.f1.me === undefined || K.opF === undefined) return; c = K.me ? [K.opF, K.f1.me] : [K.f1.me, K.opF]; if (online()) K.link.send({ t: 'st', f: c }); }
    K.f1.go = 1; K.opF = 1; firstUi(); setTimeout(() => { if (V !== K) return; const ev = Ord.step(K.M, c), P = ev.find((e) => e.k === 'cut'); firstUi(); K.busy = 1; if (P) clash9(!v(P.s), P.id, P.by, 1); else { ev.forEach((e) => fly9(v(e.s), e.id)); note9('<b>Одинаковый цвет</b><small>Оба приказа в силе</small>', 'g lo', 1300); } ordUi(); clearTimeout(K.t); K.t = setTimeout(() => { if (V !== K) return; K.busy = 0; loop(); }, 1300); }, 500);
  }
  const fx9 = (k, ...a) => { const b = root && root.querySelector('.ck-pitch'); if (b && V && V.ord) OrdFx[k](b, ...a); }, big9 = (t, c) => note9(`<b>${t}</b>`, `${c} big`, 1250); // OrdFx — искры и волны, big9 — надпись лентой через всё поле
  const calm9 = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function note9(h, c, ms = 1700) { const n = root.querySelector('.od-n'), K = V; if (!n) return; n.innerHTML = h; n.className = 'od-n'; void n.offsetWidth; n.className = `od-n on ${c}`; clearTimeout(V.n9); V.n9 = setTimeout(() => { if (V === K) n.className = 'od-n'; }, ms); }
  // карточка на поле: своя вылетает из руки, чужая сверху; обе уходят в строку «что сейчас действует»
  const oCard = (i, id) => Orders.card(id, { u: (i ? V.fo : V.fc)[id], c: 'fly' });
  function put9(i, id) { const P = root.querySelector('.ck-pitch'), d = document.createElement('div'); d.className = 'od-fl'; d.innerHTML = oCard(i, id); P.appendChild(d); return d; }
  function fly9(i, id) {
    setTimeout(() => fx9('order', Ord.L[id].c, !i), i ? 250 : 120);
    if (calm9() || document.hidden) return; const P = root.querySelector('.ck-pitch').getBoundingClientRect(), d = put9(i, id), w = d.offsetWidth, h = d.offsetHeight, x = i ? P.width - w - 12 : 12, y = i ? Math.max(104, P.height * 0.2) : P.height - h - 16, r = !i && V.slot && V.slot[id], a = r ? `translate(${r.left - P.left}px, ${r.top - P.top}px)` : i ? `translate(${x}px, ${-h}px)` : `translate(${x}px, ${P.height}px)`, z = `translate(${i ? P.width * 0.75 - w / 2 : P.width * 0.25 - w / 2}px, ${P.height - h * 0.5}px) scale(.35)`;
    d.animate([{ transform: a, opacity: i ? 0 : 1, easing: 'cubic-bezier(.2,1.1,.4,1)' }, { transform: `translate(${x}px, ${y}px) scale(1.06)`, opacity: 1, offset: 0.28 }, { transform: `translate(${x}px, ${y}px)`, opacity: 1, offset: 0.76, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: z, opacity: 0 }], { duration: i ? 1500 : 1000, fill: 'both' }).onfinish = () => d.remove();
  }
  // столкновение: победившая карточка бьёт, проигравшая отлетает
  function clash9(me, win, lose, f) {
    const h = f ? `<b>${me ? 'Первый удар твой!' : 'Соперник начал лучше'}</b>` : `<b>${me ? 'Сбито!' : 'Тебя сбили'}</b>`; if (calm9() || document.hidden) return note9(h + `<small>${Ord.L[win].n} против «${Ord.L[lose].n}»</small>`, me ? 'y' : 'n'); const P = root.querySelector('.ck-pitch').getBoundingClientRect(), y = Math.max(104, P.height * 0.3), c = P.width / 2;
    [0, 1].forEach((i) => { const w9 = (i === 0) === me, d = put9(i, w9 ? win : lose), w = d.offsetWidth, q = i ? 1 : -1, rest = i ? c + 4 : c - w - 4, T = (x, r = 0, s = 1, dy = 0) => `translate(${x}px, ${y + dy}px) rotate(${r}deg) scale(${s})`; if (w9) d.style.zIndex = 8;
      d.animate(w9 ? [{ transform: T(rest + q * P.width * 0.6), opacity: 0 }, { transform: T(rest + q * 34, q * 7, 1.05), opacity: 1, offset: 0.16, easing: 'cubic-bezier(.6,0,1,.6)' }, { transform: T(rest - q * 14, -q * 5, 1.12), opacity: 1, offset: 0.27, easing: 'cubic-bezier(.2,1.6,.4,1)' }, { transform: T(c - w / 2, 0, 1.16), opacity: 1, offset: 0.42 }, { transform: T(c - w / 2, 0, 1.16), opacity: 1, offset: 0.86 }, { transform: T(c - w / 2, 0, 0.9), opacity: 0 }]
        : [{ transform: T(rest + q * P.width * 0.6), opacity: 0 }, { transform: T(rest, 0, 1), opacity: 1, offset: 0.16 }, { transform: T(rest, 0, 1), opacity: 1, offset: 0.26, easing: 'cubic-bezier(.1,.7,.5,1)' }, { transform: T(rest + q * 90, q * 38, 0.86, 26), opacity: 0.9, offset: 0.44 }, { transform: T(rest + q * 120, q * 70, 0.7, 150), opacity: 0, offset: 0.66 }, { transform: T(rest + q * 120, q * 70, 0.7, 150), opacity: 0 }], { duration: 1750, fill: 'both' }).onfinish = () => d.remove(); });
    const K = V; setTimeout(() => { if (V !== K || !root) return; fx9('hit', Ord.L[win].c, c, y + 52); const B9 = root.querySelector('.ck-pitch'); B9.classList.remove('od-sh'); void B9.offsetWidth; B9.classList.add('od-sh'); note9(h, `${me ? 'y' : 'n'} lo`, 1150); Sound.play(me ? 'good' : 'bad'); haptic(me ? 'ok' : 'bad'); }, 440);
  }
  // что случилось за минуту: кто что приказал и кто кого сбил
  function told9(ev, T) {
    const M = V.M; V.pend = V.pend.filter((x) => x.id !== T[V.me] && Ord.hand(M, V.me).includes(x.id)); const cut = ev.find((e) => e.k === 'cut'), K = V; if (V.queue.length > 4) return; // догоняем соперника: без показа
    if (cut) clash9(!v(cut.s), cut.id, cut.by); else ev.filter((e) => e.k === 'play').forEach((e) => { fly9(v(e.s), e.id); if (v(e.s)) Sound.play('tap'); });
    if (M.q) { const mine = !v(M.q.s), pen = M.q.t === 'pen'; setTimeout(() => { if (V === K && root && K.M.q) { big9(pen ? 'Пенальти!' : mine ? 'Твой момент!' : 'Опасно!', mine ? 'y' : 'n'); fx9('rush', mine); } }, cut ? 1700 : 0); } else if (M.O.gold && !V.gd) { V.gd = 1; note9('<b>Золотой гол</b><small>Кто забьёт первым, тот и выиграл</small>', 'g', 2600); Sound.play('whistle'); } else if (M.min === Ord.LATE) note9('<b>Энергия ×2</b><small>Последние 15 минут</small>', 'g');
  }
  const ordBars = () => `<div class="od-b">${[0, 1].map((i) => `<div class="${i ? 'op' : 'me'}"><div class="od-a no" data-o="${i}"></div><div class="od-m"><u data-b="${i}"></u><span>${i ? 'Его опасность' : 'Твоя опасность'}</span></div></div>`).join('')}</div>`;
  const ordHand = () => `<div class="od-e"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.500 2 5 13.500h5L8.500 22 19 9.500h-5.500z"/></svg><b data-en></b><span><u class="w"></u><u class="f"></u></span><div class="od-nx" data-nx></div>${online() ? `<button class="sb9" data-m="sy" aria-label="Сказать">${CMode.icon('chat')}</button>` : ''}</div><div class="od-hd"></div>`;
  // итог: моменты и сбитые приказы обеих сторон
  function sum9() { const M = V.M, q = (s) => M.ev.filter((e) => e.q && e.s === s).length, A = V.me, B = 1 - V.me; return `<div class="od-r">${[['Моменты', q(A), q(B)], ['Сбил приказов', M.O.cut[A], M.O.cut[B]]].map(([t, a, b]) => `<p><b class="${a > b ? 'w' : ''}">${a}</b><span>${t}</span><b class="${b > a ? 'l' : ''}">${b}</b></p>`).join('')}</div>`; }
  // подсказки в первом учебном матче
  function tip9(F, O) {
    if (!V.o.coach || O.pre || V.q || V.busy || V.over) return ''; if (!O.n[V.me]) return 'Нажми на яркую карточку, это твой приказ'; if (F && !O.cut[V.me] && root.querySelector('.od-hd .hit:not(.low)')) return `Соперник приказал «${Ord.L[F.id].n}». Нажми жёлтую карточку и сбей его`;
    if (!V.M.dn && O.a[V.me]) return 'Зелёная шкала заполнится, и у тебя будет голевой момент'; if (O.e[V.me] >= 27) return 'Энергия почти полная, не держи её'; return '';
  }
  // раз в минуту матча обновляем только то, что изменилось: полоски едут сами, в руке меняется одна карточка
  const sx = (n, x) => { const y = `scaleX(${Math.max(0, Math.min(1, x)).toFixed(3)})`; if (n && n.style.transform !== y) n.style.transform = y; };
  function ordUi() {
    if (!V || !V.ord || !root) return; const M = V.M, O = M.O, f = free(), en = Ord.energy(M, V.me), F = O.a[1 - V.me], f9 = V.q && V.q.raw, H = Ord.hand(M, V.me), $9 = (q) => root.querySelector(q), cls = (n, c, on) => { if (n && n.classList.contains(c) !== !!on) n.classList.toggle(c, !!on); };
    [V.me, 1 - V.me].forEach((s, i) => {
      const a = O.a[s], c = $9(`[data-o="${i}"]`), u = $9(`[data-b="${i}"]`), x = f9 && f9.s === s ? 1 : Math.min(1, O.bar[s] / 100), k = a ? a.id + ':' + O.n[s] : 'no'; if (!c) return;
      if (c.dataset.k !== k) { c.dataset.k = k; c.className = `od-a ${a ? 'c' + Ord.L[a.id].c : 'no'}`; c.innerHTML = a ? `${Orders.glyph(Ord.L[a.id].c)}<b>${Ord.L[a.id].n}</b><i><s></s></i>` : `<b>${i ? 'Думает' : 'Отдай приказ'}</b>`; } if (a) sx(c.querySelector('s'), a.t / Ord.L[a.id].d);
      sx(u, x); cls(u && u.parentNode, 'hot', x > 0.75); const g = $9(`.od-v.s${i}`); if (g) { const op = V.over ? 0 : Math.max(0, x - 0.45) * 1.5; if (g.style.opacity !== String(op)) g.style.opacity = op; }
    });
    const e = $9('[data-en]'), B = $9('.od-hd'); if (e) { const n = String(Math.max(0, Math.floor(f))); if (e.textContent !== n) e.textContent = n; sx($9('.od-e .w'), en / 10); sx($9('.od-e .f'), f / 10); cls(e.parentNode, 'x2', M.min >= Ord.LATE || M.min <= Ord.FAST); cls(e.parentNode, 'full', f >= 10); const nx = $9('[data-nx]'), id = O.q[V.me][0]; if (nx.dataset.k !== String(id)) { nx.dataset.k = id; nx.className = `od-nx c${Ord.L[id].c}`; nx.innerHTML = `${Orders.glyph(Ord.L[id].c)}<b>${Ord.L[id].e}</b><small>след.</small>`; } }
    if (B) { const first = !B.children.length; H.forEach((id, n) => { const c = B.children[n]; if (c && +c.dataset.id === id) return; const d = document.createElement('div'); d.innerHTML = Orders.card(id, { a: `data-m="od:${id}"`, u: V.fc[id], c: 'nw' }); const b = d.firstChild; if (first) b.style.animationDelay = n * 50 + 'ms'; if (c) c.replaceWith(b); else B.appendChild(b); });
      [...B.children].forEach((b) => { const id = +b.dataset.id, w = V.pend.some((x) => x.id === id), h = !w && !!F && Ord.beats(id, F.id); cls(b, 'wt', w); cls(b, 'low', O.pre ? V.f1 && V.f1.me !== undefined && V.f1.me !== id : !w && f < Ord.L[id].e); cls(b, 'hit', h); cls(b, 'bad', !w && !!F && Ord.beats(F.id, id)); }); }
    const t = $9('.od-tip'); if (t) { const x = tip9(F, O); if (t.textContent !== x) t.textContent = x; cls(t, 'on', x); }
  }
  // соперник пропал: сначала говорим об этом, через 45 секунд доигрываем с компьютером
  function watch9() {
    const K = V; if (!K || !K.link || !K.ord) return; K.seen = Date.now(); K.wt9 = setInterval(() => { if (V !== K || K.solo || K.over) return clearInterval(K.wt9); const wait = K.q ? K.my[K.q.key] !== undefined : !host() && !K.queue.length && !K.busy && K.go; if (!wait) { K.seen = Date.now(); K.lost = 0; } const d = Date.now() - K.seen, n = d > (K.q ? 15000 : 8000) ? 1 : 0; if (n !== K.lost) { K.lost = n; draw(); } if (d > 45000) { K.link.send({ t: 'bye' }); gone('Соперник пропал — доигрываем с компьютером'); } }, 1000);
  }
  // ---------- вид ----------
  const clock = () => { if (!root) return; const u = root.querySelector('.ck-tl u'), n = root.querySelector('header em'), M = V.M; if (u) u.style.width = M.min / 0.9 + '%'; if (n) n.textContent = V.S ? 'Пенальти' : V.over ? 'Конец' : V.half ? 'Перерыв' : M.min + '′'; ordUi(); };
  function line() { const M = V.M, hid = V.busy ? 1 : 0, L = M.ev.filter((e, i) => e.k !== 'lost' && !(hid && i === M.ev.length - 1 && e.min === M.min && !V.flash)); return `<div class="ck-tl"><div class="n"><b>${V.sh[0]}</b><span>удары</span><b>${V.sh[1]}</b></div><div class="t"><u style="width:${M.min / 0.9}%"></u><s></s>${L.map((e) => `<i class="${v(e.s) ? 'dn' : ''} ${e.k}" style="left:${cl(e.min / 0.9, 1, 99)}%;--c:${V.kits[v(e.s)][0]}"></i>`).join('')}</div></div>`; }
  // что соперник делал раньше — это и есть подсказка, одна и та же для компьютера и человека
  function hint(q) {
    const op = 1 - V.me, w = q.pen ? 'pen' : 'atk', L = V.M.ev.filter((e) => e.q === w && (q.mine ? e.s === V.me : e.s === op)).slice(-3).map((e) => (q.pen ? SIDE3[q.mine ? e.d : e.a].toLowerCase() : (q.mine ? ['пас', 'обводку', 'удар'][e.d] : ['пас', 'обводка', 'удар'][e.a])));
    if (q.raw.kick && V.S) (V.M.rec.sk || []).forEach((x, i) => { const s = i % 2; if (q.mine ? s === V.me : s === op) L.push(SIDE3[q.mine ? x % 3 : Math.floor(x / 3)].toLowerCase()); });
    if (V.o.brain && V.o.say) return V.o.say(q);
    if (!L.length) return V.ord && !q.pen ? (q.mine ? 'Обмани соперника' : 'Угадай, что сделает') : q.pen ? (q.mine ? 'Обмани вратаря' : 'Угадай угол') : q.mine ? 'Выбери то, чего соперник не ждёт' : 'Угадай, что он сделает'; return `Раньше соперник ${q.pen ? (q.mine ? 'прыгал' : 'бил') : q.mine ? 'ждал' : 'выбирал'}: ${L.slice(-3).join(', ')}`;
  }
  function askV(q) {
    const m = V.my[q.key], w = m !== undefined, T = q.pen ? (q.mine ? 'Твой пенальти' : 'Пенальти сопернику') : q.mine ? 'Твоя атака' : 'Соперник атакует', tm = (online() && !w ? `<i class="tm9" data-k="${q.key}"></i>` : '') + (V.o.log9 ? V.o.log9({ ev: V.M.ev, sk: V.M.rec.sk || [], pen: q.pen }) : ''), H = `<div class="ck-mh"><b>${T}</b><span>${w ? (V.lost ? 'У соперника пропала связь…' : 'Ждём соперника…') : hint(q)}</span></div>${tm}`;
    if (q.pen) return `${H}<div class="three aim">${SIDE3.map((x, i) => `<button class="ck-b dim ${m === i ? 'on' : ''}" data-m="p:${i}" ${w ? 'disabled' : ''}>${x}</button>`).join('')}</div>`;
    return `${H}<div class="ck-mo ${w ? 'w9' : ''}">${q.o.map((c, i) => { const p = c.i >= 0 && V.T[V.me].xi[c.i], k = p && card(p); if (p && p.u === undefined) p.u = photo(p); return CMode.mo9({ a: `data-m="p:${c.n}"`, i, on: m === c.n, dis: w, ic: c.k, u: p ? p.u : '', hi: k && k.face && typeof FreshFaces !== 'undefined' && FreshFaces.on() ? FreshFaces.url(k.face, 240) : '', base: p ? CMode.shirt({ n: V.nm[V.me][c.i], t: p.name, p: '' }, 62, V.T[V.me].club || p.club || '—') : '', n: V.ord ? '' : c.v, v: c.p || c.v, t: c.t, s: p ? esc(nm(V.me, c.i)) : 'вся команда', p: q.mine ? c.p + '%' : '', x: q.mine ? null : ['g', c.vs] }); }).join('')}</div>`;
  }
  const dots = (L, n) => Array.from({ length: Math.max(5, n) }, (_, i) => `<i class="${L[i] === undefined ? '' : L[i] ? 'y' : 'n'}"></i>`).join('');
  function draw() {
    if (!V || !root) return; const box = root.querySelector('.ck-lv'), put = (q, h) => { const n = box.querySelector(q); if (n._h !== h) { n._h = h; n.innerHTML = h; } }, me = V.T[V.me], op = V.T[1 - V.me], q = V.q, e = V.shot, on = (q && q.pen) || e, g = V.flash && V.gl, S = V.S, n9 = S ? Math.max(S.k[0].length, S.k[1].length) : 0;
    box.className = `ck-lv field11 ${V.flash ? 'fl-' + V.flash : ''} ${q ? 'mom' : ''} ${V.half ? 'half rm27' : ''} ${V.S ? 'so' : ''}`; [['--us', 0], ['--ka', 0], ['--th', 1], ['--kb', 1]].forEach(([k, i]) => box.style.setProperty(k, V.kits[i][0]));
    const sh = q ? q.at : V.lastS, gs = 1 - (sh === undefined ? V.me : sh); if (q) { V.lastS = q.at; V.kk = q.raw.i; }
    put('.pg', on ? CMode.gate({ e, opn: gs === V.me, sd: V.sd, c0: V.kits[0][0], c1: V.kits[1][0], ku: photo(V.T[1 - gs].xi[q ? q.raw.i : V.kk] || {}), gu: photo(V.T[gs].xi[0]) }).replace(/data-a="aim:/g, 'data-m="p:') : '');
    put('header', `<button data-m="ask" aria-label="Пауза">${CMode.icon('pause')}</button><span>${badge(me)}<b>${esc(me.name || 'Ты')}</b></span><div><strong><i>${V.shown[0]}</i><i>${V.shown[1]}</i></strong><small>${V.lost ? 'Нет связи' : V.ord && V.M.O.gold && !V.over ? 'До гола' : esc(V.o.title || (online() ? 'Онлайн' : 'Матч'))}</small><em></em></div><span>${badge(op)}<b>${esc(op.name || 'Соперник')}</b></span>${V.say.map((x, i) => (x ? `<q class="say9 ${i ? 'op' : ''} ${x.em ? 'em' : ''}">${x.t}</q>` : '')).join('')}`);
    put('.gl', !g ? '' : `${face(g[0], g[1], 54)}<span><b>${esc(V.T[g[0]].xi[g[1]].name)}</b>${g[2] ? `<small>${esc(g[2])}</small>` : ''}</span>`);
    put('.ck-feed', S ? `<div class="pn9"><span><b>${esc(me.name || 'Ты')}</b>${dots(S.k[V.me], n9)}</span><span><b>${esc(op.name || 'Соперник')}</b>${dots(S.k[1 - V.me], n9)}</span></div>` : V.ord && !V.over ? ordBars() : `${line()}${V.feed.slice(0, 1).map(([t, c]) => { const i = t.indexOf('′ '); return `<p class="${c}"><b>${i > 0 ? t.slice(0, i + 1) : ''}</b>${esc(i > 0 ? t.slice(i + 2) : t)}</p>`; }).join('')}`);
    const x = V.shown[0] - V.shown[1], done = V.over && (!S || S.over);
    put('.ck-cmd', V.ask && !done ? `<b class="t">Выйти из матча?</b>${online() ? '<small class="c">Соперник доиграет с компьютером, тебе запишут поражение</small>' : `<small class="c">${V.o.nosave ? 'Этот матч придётся начать заново' : 'Матч сохранится, доиграешь позже'}</small>`}<div class="two">${btn('leave', online() ? 'Сдаться' : 'Выйти', 'dim')}${btn('ask', 'Играть дальше', 'go')}</div>`
      : done ? `<b class="t">${S ? (S.sc[V.me] > S.sc[1 - V.me] ? 'Победа по пенальти!' : 'Соперник сильнее по пенальти') : x > 0 ? 'Победа!' : x < 0 ? 'Поражение' : 'Ничья'}</b>${V.ord ? sum9() : ''}${V.o.note ? `<small class="c">${esc(V.o.note(V.shown))}</small>` : ''}${V.o.rematch && !S ? `<div class="two">${btn('fin', 'Закончить', 'dim')}${V.solo ? '<button class="ck-b dim" disabled>Соперник вышел</button>' : V.re0 ? '<button class="ck-b dim" disabled>Ждём ответа…</button>' : btn('re', V.re1 ? 'Принять реванш' : 'Реванш', 'go')}</div>` : V.o.again ? `<div class="two">${btn('fin', 'Закончить', 'dim')}${btn('ag', 'Ещё раз', 'go')}</div>` : btn('fin', 'Дальше', 'go big')}` : q ? askV(q) : !V.go ? '<b class="t">Ждём соперника…</b>' : V.half ? `<b class="t">Перерыв. ${x > 0 ? 'Счёт в твою пользу' : x < 0 ? 'Надо отыгрываться' : 'Счёт равный'}</b>${btn('second', 'Второй тайм', 'go')}`
        : S ? '' : V.tm ? `<div class="ck-mh"><b>Как играем</b><span>Риск растёт слева направо</span></div>${CMode.tkDef}<div class="t5">${TAC.map(([k, n], t) => `<button class="${V.tac === t ? 'on' : ''}" data-m="tac:${t}">${CMode.tkI(k)}<b>${n}</b></button>`).join('')}</div>`
        : V.sy ? `<div class="say9s"><div class="em-r">${Emotes.LIST.map((n, i) => `<button data-m="em:${i + 20}" aria-label="${n}">${Emotes.html(i)}</button>`).join('')}</div>${SAY.map((x, i) => `<button data-m="em:${i}">${x}</button>`).join('')}</div>`
        : V.ord ? ordHand() : `<div class="tc29 ${online() ? 'on9' : ''}"><button data-m="tm">${CMode.tkDef}${CMode.tkI(TAC[V.tac][0])}<span><small>Как играем</small><b>${TAC[V.tac][1]}</b></span><s>Сменить</s></button>${online() ? `<button class="sb9" data-m="sy" aria-label="Сказать">${CMode.icon('chat')}</button>` : ''}</div>${V.link ? '' : `<div class="dk27 n2">${CMode.k27('burst', V.burst ? 'pause' : 'play', V.burst ? 'Обычно' : 'К моменту', `go ${V.burst ? 'on' : ''}`)}<button class="k27" data-m="sp"><b>×${V.burst || V.sp}</b><small>Темп</small></button></div>`}`); clock();
  }
  addEventListener('keydown', (e) => { if (V && V.ord && /^[1-4]$/.test(e.key)) { const b = root.querySelectorAll('.od-hd .od-c')[e.key - 1]; if (b) b.click(); } }); // на компьютере: клавиши 1–4
  function click(ev) {
    const c = ev.target.closest('canvas'); if (c && V && V.q && !V.q.pen) { const r = c.getBoundingClientRect(), n = V.pitch.hit(ev.clientX - r.left, ev.clientY - r.top); if (n >= 0 && V.q.o[n]) pick(V.q.o[n].n); return; }
    const b = ev.target.closest('[data-m]'); if (!b || !V || b.disabled) return; const [k, a] = b.dataset.m.split(':'); if (k !== 'p') Sound.play('tap');
    if (k === 'p') pick(+a); else if (k === 'od') playOrd(+a, b); else if (k === 'tm') { V.tm = 1; draw(); } else if (k === 'sy') { V.sy = 1; draw(); } else if (k === 'em') { V.sy = 0; if (online() && said(0, +a)) V.link.send({ t: 'em', n: +a }); draw(); } else if (k === 're') { V.re0 = 1; V.link.send({ t: 're' }); draw(); again(); } else if (k === 'burst') { if (V.burst) calm(); else { V.burst = V.sp; V.sp = 6; } draw(); } else if (k === 'tac') { V.tac = +a; V.tm = 0; if (online() && !host()) V.link.send({ t: 'tac', v: V.tac }); draw(); } else if (k === 'sp') { calm(); V.sp = { 1: 2, 2: 4, 4: 1 }[V.sp]; Store.d.m11sp = V.sp; Store.save(); draw(); } else if (k === 'second') { V.half = false; draw(); loop(); } else if (k === 'ask') { if (V.over && (!V.S || V.S.over)) return finish(); V.ask = !V.ask; draw(); if (!V.ask) loop(); } else if (k === 'leave') leave(); else if (k === 'fin') finish(); else if (k === 'ag') { const K = V, sc = [K.M.sc[K.me], K.M.sc[1 - K.me]]; close(); K.o.again({ score: sc }); }
  }
  return { open, back, pack, valid, get isOpen() { return !!V; }, get dbg() { return V; } };
})();
