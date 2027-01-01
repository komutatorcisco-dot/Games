// «Блиц»: экран живого матча, где состав — это колода. Правила и счёт — js/blitzeng.js, эмодзи — js/emotes.js, вид — css/blitz.css.
// Ход: думаешь (THINK мс), решения уходят сопернику, у обоих открываются вместе. Пересылаются только решения: { t:'mv', n: ход, m: решение }.
// Наград нет: это проба режима. Сохранение: Store.d.bz = { w, l, d, seen }.
'use strict';
const Blitz = (() => {
  const E = () => BlitzEng, THINK = 6500, SHOW = 1900, LOST = 14000;
  const TR = { g: ['Голеадор', 'удар чаще залетает'], r: ['Рывок', '+2 атаки, когда только вышел'], p: ['Дирижёр', '+2 атаки, если мяч пришёл с другой дорожки'], i: ['Перехват', '+3 защиты, если мяч перевели к нему'], w: ['Стена', 'мимо него не пробежать две линии сразу'], f: ['Подключение', '+1 на краю'] };
  const LN = ['левый край', 'центр', 'правый край'], cl = (x, a, b) => Math.max(a, Math.min(b, x));
  let V = null, el = null, lob = null;
  const S = () => { const d = Store.d; if (!d.bz) d.bz = { w: 0, l: 0, d: 0, seen: 0 }; return d.bz; };
  const sur = (n) => { const w = String(typeof ruName === 'function' ? ruName(n) : n).split(' '); return w.length > 1 ? w.slice(1).join(' ') : w[0]; };
  const ic = (k) => ({ e: '<svg viewBox="0 0 24 24"><path d="M14 2 4 14h6l-1 8 11-13h-7z" fill="currentColor"/></svg>', a: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9h-5v9H9v-9H4z" fill="currentColor"/></svg>', d: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="currentColor"/></svg>', s: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 5v-5H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor"/></svg>' }[k]);

  // ---------- состав → колода ----------
  const posOf = (t, i) => XD.RU[XD.FORMATIONS[t.form].slots[i].pos] || XD.FORMATIONS[t.form].slots[i].pos;
  function deck(t) { const xi = t.xi.map((p, i) => ({ n: String(p.name || '').slice(0, 40), r: cl(p.r | 0, 40, 99), pos: String(posOf(t, i)).slice(0, 4), cl: String(p.club || p.name).slice(0, 40), na: String(p.nat || p.name).slice(0, 30), f: /^[\w-]+$/.test(String(p.face || '')) ? String(p.face) : '', k: String(p.key || '').slice(0, 60) })); const g = xi.findIndex((p) => p.pos === 'ВРТ'), G = xi.splice(g < 0 ? 0 : g, 1)[0]; return { gk: G, xi }; }
  const good = (d) => !!(d && Array.isArray(d.xi) && d.xi.length === 10 && d.xi.every((p) => p && typeof p.n === 'string' && Number.isFinite(p.r) && typeof p.pos === 'string'));
  const clean = (d) => ({ gk: d.gk || {}, xi: d.xi.map((p) => ({ n: p.n.slice(0, 40), r: cl(p.r | 0, 40, 99), pos: p.pos.slice(0, 4), cl: String(p.cl).slice(0, 40), na: String(p.na).slice(0, 30), f: /^[\w-]+$/.test(String(p.f || '')) ? String(p.f) : '', k: String(p.k || '').slice(0, 60) })) });
  const cardOf = (p) => (p.k && Cards.get(p.k)) || Cards.all().find((c) => c.name === p.n) || null;
  const face = (p) => { if (p.u === undefined) { const c = cardOf(p); p.u = c && c.faceUrl ? c.faceUrl : (c && c.face) || p.f ? faceSrc((c && c.face) || p.f) : ''; } return p.u ? `<img src="${esc(p.u)}" alt="">` : `<i>${esc(sur(p.n).slice(0, 1))}</i>`; };

  // ---------- вход ----------
  function home() {
    if (lob || V) return; lob = document.createElement('div'); lob.className = 'bz bz-lob'; document.body.appendChild(lob); document.body.classList.add('bz-on'); lob.addEventListener('click', tapLob); B3.warm();
    try { if (TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } menu();
  }
  function menu() {
    const s = S(), n = s.w + s.l + s.d;
    lob.innerHTML = `<header><button data-bz="x" aria-label="Назад">←</button><h2>Блиц</h2><button data-bz="how" class="q">Правила</button></header><main><section class="bz-hero"><div class="bz-em">${[5, 0, 3].map((i) => `<span>${Emotes.html(i, 'go')}</span>`).join('')}</div><h3>Твой состав и есть колода</h3><p>Оба ходите втёмную. Решает голова, а не рейтинг.</p></section>
      <button class="bz-b go" data-bz="rnd">Найти соперника</button><button class="bz-b" data-bz="fr">Играть с другом</button><button class="bz-b" data-bz="bot">Тренировка с ботом</button>
      ${n ? `<div class="bz-st"><span><b>${s.w}</b>побед</span><span><b>${s.d}</b>ничьих</span><span><b>${s.l}</b>поражений</span></div>` : ''}<p class="bz-note">Режим на пробу, наград пока нет</p></main>`;
    if (!s.seen) { s.seen = 1; Store.save(); how(); }
  }
  const RULE = [['Цель', 'Загони мяч в чужую штрафную. Дошёл до неё, и игрок бьёт по воротам. 24 хода, при ничьей ещё до шести.'],
    ['Прожекторы', 'У каждого две вышки по краям. Проходишь по краю рядом с вышкой, и мяч бьёт в неё. Упала, на поле темно, вратарь видит хуже, и забивать легче до конца матча. При ничьей выигрывает тот, у кого вышки целее.'],
    ['Ход', 'Кинь карточку на одну из трёх дорожек, и она встанет на поле. Если мяч твой, нажми дорожку, куда его отдать. Соперник ходит одновременно и тоже втёмную.'],
    ['Кто сильнее', 'На дорожке с мячом сравнивают атаку того, у кого мяч, и защиту другого. Атака больше, мяч идёт вперёд. Меньше, мяч потерян. Вдвое больше или никого нет, сразу две линии.'],
    ['Силы', 'Каждый ход приходит 3 молнии. Звезда атаки стоит до 8, но сметает всех. Защитник и опорник стоят 2–3 и держатся дольше.'],
    ['Хитрости', 'Двое из одного клуба или сборной рядом дают +2. «Ловушка» отнимает мяч, если соперник переводит его на другую дорожку. «Все вперёд» даёт +4 к атаке. Каждая по разу за матч.']];
  const how = () => { const m = document.createElement('div'); m.className = 'bz-how'; m.innerHTML = `<div><h3>Как играть</h3>${RULE.map(([a, b]) => `<p><b>${a}</b>${b}</p>`).join('')}<button class="bz-b go">Понятно</button></div>`; m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('button')) m.remove(); }); (lob || el).appendChild(m); };
  function shut() { if (!lob) return; if (typeof Online !== 'undefined') Online.stop(); lob.remove(); lob = null; if (!V) { document.body.classList.remove('bz-on'); try { if (TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } } }
  async function mine() { try { return deck(await Squad.team()); } catch (e) { toast('Нет связи, попробуй ещё раз'); return null; } }
  function tapLob(e) {
    const b = e.target.closest('[data-bz]'); if (!b) return; const a = b.dataset.bz; Sound.play('tap');
    if (a === 'x') shut(); else if (a === 'how') how(); else if (a === 'bot') bot(); else if (a === 'rnd' || a === 'fr') net(a === 'rnd');
  }
  async function bot() {
    const me = await mine(); if (!me || !lob) return; const pool = Cards.all().filter((c) => c.r >= 78 && c.r <= 88 && c.face), pick = (P) => { const L = pool.filter((c) => P.includes(c.pos)); return L[Math.floor(Math.random() * L.length)] || pool[0]; };
    const foe = { gk: {}, xi: [['ЛЗ'], ['ЦЗ'], ['ЦЗ'], ['ПЗ'], ['ЦП'], ['ЦОП'], ['ЦАП', 'ЦП'], ['ЛВ', 'ЛП'], ['ФРВ'], ['ПВ', 'ПП']].map((P) => { const c = pick(P); return { n: c.name, r: c.r, pos: P[0], cl: c.club, na: c.nat || c.name, f: c.face, k: c.key }; }) };
    shut(); start({ T: [me, foe], me: 0, seed: (Math.random() * 4e9) >>> 0, names: [nick(), 'Бот'], lv: S().w >= 3 ? 2 : 1 });
  }
  const nick = () => String((Store.d.user || {}).nick || 'Ты').slice(0, 16);
  async function net(rnd, code) {
    if (typeof Board === 'undefined' || !Board.ready()) return toast('Онлайн работает в Telegram: открой игру через бота @JacksonGamesbot');
    const me = await mine(); if (!me || !lob) return; const box = document.createElement('main'); box.className = 'bz-net'; lob.querySelector('main').replaceWith(box);
    Online.open(box, { game: 'blitz', title: 'Блиц', lead: 'Твой состав против состава живого соперника. Оба ходите втёмную.', back: () => { if (lob) menu(); }, auto: rnd ? 'rnd' : '', join: code || '', bot: () => { if (lob) { menu(); bot(); } }, hello: () => ({ v: E().V, d: me }),
      onReady: (L) => { const o = L.op.data || {}; if (o.v !== E().V || !good(o.d)) { L.close(); toast('У соперника другая версия игры. Обновите оба'); if (lob) menu(); return; }
        const op = clean(o.d); lob.remove(); lob = null; start({ T: L.host ? [me, op] : [op, me], me: L.host ? 0 : 1, seed: L.seed, names: L.host ? [nick(), L.op.nick] : [L.op.nick, nick()], link: L, k: 0 }); } });
  }

  // ---------- матч ----------
  function start(o) {
    const s = E().create(o.T, o.seed); V = { o, s, T: o.T, me: o.me, op: 1 - o.me, link: o.link || null, solo: !o.link, sel: -1, mv: fresh(), sent: null, got: {}, ph: 'wait', t0: 0, note: '', em: [0, 0], f0: {} };
    el = document.createElement('div'); el.className = 'bz bz-g'; el.innerHTML = '<header></header><div class="bz-f"><div class="bz-pt"></div><div class="bz-ls"></div><div class="bz-hs"></div><div class="bz-ts"></div><img class="bz-ball" src="img/ui3d/ball.webp" alt=""><div class="bz-msg"></div></div><div class="bz-bar"></div><div class="bz-hand"></div><div class="bz-foot"></div><div class="bz-e0"></div><div class="bz-e1"></div>';
    document.body.appendChild(el); document.body.classList.add('bz-on'); el.addEventListener('click', tap); drag();
    try { if (TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ }
    if (V.link) wire(); const K = V; draw(); if (!Store.d.bz3) B3.mount(el.querySelector('.bz-f')).then((g) => { if (!g) return; if (V !== K) return g.stop(); K.g3 = g; g.again = () => { K.bl = undefined; draw(); }; g.lost = () => { K.g3 = null; if (V === K) { el.classList.remove('g3'); draw(); } }; el.classList.add('g3'); draw(); }); say(mineBall() ? 'Твой мяч' : 'Мяч у соперника'); Sound.play('whistle'); setTimeout(() => { if (V === K) think(); }, 1400); K.tk = setInterval(() => { if (V === K) tick(); }, 200);
  }
  const fresh = () => ({ c: -1, l: 1, b: -1, s: 0, t: 0 }), mineBall = () => V.s.own === V.me;
  function wire() {
    const K = V, L = K.link; L.onMsg = (m) => { if (V !== K || !m) return; K.seen = Date.now(); if (m.t === 'mv' && Number.isInteger(m.n) && m.n < 60) { if (!K.got[m.n]) K.got[m.n] = m.m && typeof m.m === 'object' ? m.m : fresh(); go(); } else if (m.t === 'em') emote(1, m.n); else if (m.t === 're') { K.re1 = 1; if (K.s.over) { over(); again(); } } else if (m.t === 'bye') gone(); };
    L.onClose = () => { if (V === K) gone(); };
  }
  function gone() { if (V.solo) return; V.solo = true; if (V.s.over) return over(); toast('Соперник вышел, дальше играет бот'); V.o.lv = 1; if (V.ph === 'sent') go(); }
  function think() { if (!V || V.s.over) return; V.ph = 'think'; V.t0 = Date.now(); V.sel = -1; V.mv = fresh(); V.sent = null; draw(); }
  function tick() {
    if (V.ph === 'think') { const TH = V.link ? THINK : THINK * 2.5, left = TH - (Date.now() - V.t0), b = el.querySelector('.bz-bar i'); if (b) b.style.transform = `scaleX(${cl(left / TH, 0, 1)})`; if (left <= 0 && !(V.solo && !V.link && document.hidden)) send(); }
    else if (V.ph === 'sent' && !V.solo && Date.now() - V.t1 > 2500) { V.note = 'Ждём ход соперника'; bar(); if (Date.now() - V.t1 > LOST) { V.link.send({ t: 'bye' }); gone(); } }
  }
  function send() { if (V.ph !== 'think') return; V.ph = 'sent'; V.t1 = Date.now(); V.sent = { ...V.mv }; if (V.link && !V.solo) V.link.send({ t: 'mv', n: V.s.n, m: V.sent }); Sound.play('kick'); haptic('ok'); V.sel = -1; draw(); go(); }
  function go() {
    if (!V || V.ph !== 'sent') return; let op = V.got[V.s.n]; if (!op) { if (!V.solo) return; op = E().bot(V.s, V.op, V.o.lv === undefined ? 1 : V.o.lv); }
    V.ph = 'show'; V.note = ''; const M = V.me ? [op, V.sent] : [V.sent, op], s = V.s, w = { f: s.P.map((p) => p.f.map((L) => L.map((u) => ({ ...u })))), x: s.x, ln: s.ln, own: s.own, sc: s.sc.slice(), w: s.w.map((q) => q.slice()) }, ev = E().step(s, M[0], M[1]);
    ev.forEach((e) => { if (e.k === 'in') { const L = w.f[e.s][e.l], k = L.findIndex((u) => u.i === e.out); if (k >= 0) L.splice(k, 1); L.push({ i: e.c, b: s.T[e.s].C[e.c].b, w: 1 }); } if (e.k === 'pass') w.ln = e.to; }); V.vw = w; show(ev);
  }
  // показ хода: вышли → передача → стычка → мяч двинулся → удар
  function show(ev) {
    const K = V, at = (ms, f) => setTimeout(() => { if (V === K) f(); }, ms), g = (k) => ev.find((e) => e.k === k), d = g('duel'), sh = g('shot'), tw = g('tower'), off = g('off'), ps = g('pass'), trap = g('trap'), all = g('all'), mn = (e) => e.s === K.me;
    K.ev = ev; K.vf = null; draw(); if (ev.some((e) => e.k === 'in')) Sound.play('token'); let t = 350;
    if (ps) { ball(ps.to); moveA(ps.s, ps.from, 'pass'); Sound.play('kick'); }
    if (trap) { t += 250; say(trap.ok ? (mn(trap) ? 'Офсайд! Мяч твой' : 'Попался в ловушку') : mn(trap) ? 'Ловушка мимо' : 'Он ждал перевод'); } else if (all) say(mn(all) ? 'Все вперёд!' : 'Соперник пошёл всеми');
    if (d && !off) at(t, () => { const me = d.s === K.me, v = d.r > 1 ? (me ? 'Прорыв!' : 'Прорыв соперника') : d.r === 1 ? (me ? 'Проходим' : 'Он проходит') : d.r === 0 ? 'Борьба' : me ? 'Потеря' : 'Отбор!'; clash(d); if (d.r > 0) K.vw.x += d.s ? -d.r : d.r; if (d.r < 0) K.vw.own = 1 - d.s; at(260, () => draw()); if (!sh || !sh.far) say(v, `${me ? d.a : d.d} : ${me ? d.d : d.a}`); Sound.play(d.r > 0 === me ? 'kick' : 'bad'); });
    const hitT = (T) => { at(T, () => { if (K.g3) K.g3.atTower(mn(tw) ? 0 : 1, vis(tw.l) ? 1 : 0); }); at(T + 300, () => { const S9 = mn(tw) ? 0 : 1, q = vis(tw.l) ? 1 : 0; K.vw = K.vw || { f: K.s.P.map((p) => p.f), x: K.s.x, ln: K.s.ln, own: K.s.own, sc: K.s.sc.slice() }; K.vw.w = K.s.w; if (K.g3) K.g3.smash(S9, q); draw(); const h = el.querySelector(`.bz-hp[data-s="${S9}"][data-q="${q}"]`); if (h) { const u = document.createElement('u'); u.textContent = `−${tw.n}`; h.appendChild(u); } haptic('pop'); if (!tw.left) { say(S9 ? 'Прожектор упал!' : 'Твой прожектор сбит', S9 ? 'вратарю хуже видно' : 'твоему вратарю хуже видно'); Sound.play(S9 ? 'coin' : 'lose'); } else Sound.play('kick'); }); };
    if (tw && !(sh && sh.far)) { hitT(t + 550); t += tw.left ? 650 : 1350; }
    if (sh) { at(t + 650, () => { say(sh.far ? 'Удар издали' : 'Удар!', `шанс ${sh.p}%`); el.querySelector('.bz-ball').classList.add('sh'); moveA(sh.s, sh.l, 'strike'); setTimeout(() => { if (V === K) goalBall(sh); }, K.g3 ? 260 : 0); }); t += 1400; at(t, () => { if (sh.g) { Sound.play(mn(sh) ? 'goal' : 'lose'); haptic('ok'); say(mn(sh) ? 'ГОЛ!' : 'Пропустили', '', 'big'); if (mn(sh) && typeof confetti === 'function') confetti(); } else { say(mn(sh) ? 'Вратарь взял' : 'Твой вратарь спас'); Sound.play('bad'); } el.querySelector('.bz-ball').classList.remove('sh'); if (sh.g) { K.vw.sc = K.s.sc.slice(); draw(); if (K.g3) K.g3.cheer(mn(sh) ? 0 : 1); } else { K.ev = K.vw = null; draw(); } }); t += sh.g ? 1300 : 900; if (tw && sh.far) { hitT(t - 500); t += tw.left ? 300 : 1100; } } else t = Math.max(t + 950, SHOW - 500);
    if (g('fast')) at(t, () => say('Финиш', 'теперь 4 молнии за ход')); if (g('gold')) at(t, () => say('Ничья', 'играем до гола')); if (g('fast') || g('gold')) t += 1100;
    at(t, () => { K.ev = K.vw = null; if (K.s.over) { K.ph = 'over'; finish(); } else think(); });
  }
  function finish() { const w = E().winner(V.s), s = S(); if (!V.done) { V.done = 1; if (w < 0) s.d++; else if (w === V.me) s.w++; else s.l++; Store.save(); if (typeof Track !== 'undefined' && Track.mark) Track.mark('xm:blitz', 'Блиц'); } Sound.play(w === V.me ? 'goal' : 'whistle'); draw(); over(); }
  function over() {
    if (!el) return; const s = V.s, w = E().winner(s), A = V.me, B = V.op; let o = el.querySelector('.bz-end'); if (!o) { o = document.createElement('div'); o.className = 'bz-end'; el.appendChild(o); }
    const HP = (i) => s.w[i][0] + s.w[i][1], tie = s.sc[0] === s.sc[1] && w >= 0; o.innerHTML = `<div><span class="bz-big">${Emotes.html(w < 0 ? 3 : w === A ? 5 : 1, 'go')}</span><h3>${w < 0 ? 'Ничья' : w === A ? 'Победа!' : 'Поражение'}</h3><strong>${s.sc[A]} : ${s.sc[B]}</strong><p>${tie ? (HP(A) !== HP(B) ? 'По голам ничья, решили прожекторы' : `По голам ничья, решили удары: ${s.sh[A]} и ${s.sh[B]}`) : `Удары ${s.sh[A]} и ${s.sh[B]}`}</p>${V.link && !V.solo ? `<button class="bz-b go" data-bz="re">${V.re0 ? 'Ждём ответа' : V.re1 ? 'Принять реванш' : 'Реванш'}</button>` : V.link ? '<p>Соперник вышел</p>' : '<button class="bz-b go" data-bz="more">Ещё раз</button>'}<button class="bz-b" data-bz="end">В меню</button></div>`;
  }
  function again() { const K = V; if (!K.re0 || !K.re1 || K.solo) return; const L = K.link; K.link = null; kill(); start({ ...K.o, link: L, seed: (Math.imul(K.o.seed, 1664525) + 1013904223) >>> 0 }); }
  function kill() { if (!V) return; clearInterval(V.tk); if (V.g3) V.g3.stop(); if (V.link) { const L = V.link; L.onMsg = L.onClose = null; setTimeout(() => { try { L.close(); } catch (e) { /* уже закрыто */ } }, 1200); } V = null; el.remove(); el = null; document.body.classList.remove('bz-on'); try { if (TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } }
  function leave() { if (V.link && !V.solo) V.link.send({ t: 'bye' }); if (!V.done) { S().l++; Store.save(); } kill(); home(); }
  function back() { if (V) { if (V.s.over) { kill(); home(); } else { V.ask = !V.ask; ask(); } return true; } if (lob) { const h = lob.querySelector('.bz-how'); if (h) h.remove(); else shut(); return true; } return false; }
  function ask() { let a = el.querySelector('.bz-ask'); if (!V.ask) { if (a) a.remove(); return; } a = document.createElement('div'); a.className = 'bz-end bz-ask'; a.innerHTML = `<div><h3>Выйти из матча?</h3><p>${V.link && !V.solo ? 'Засчитается поражение' : 'Матч не сохранится'}</p><button class="bz-b go" data-bz="stay">Играть дальше</button><button class="bz-b" data-bz="leave">Выйти</button></div>`; el.appendChild(a); }

  // ---------- эмодзи ----------
  function emote(s, n) { n |= 0; if (!Emotes.ok(n) || (s && Store.d.noEm)) return false; const now = Date.now(); if (now - V.em[s] < (s ? 900 : 1800)) return false; V.em[s] = now; const b = el.querySelector(`.bz-e${s}`); b.innerHTML = Emotes.html(n, 'go'); Sound.pop(s ? 0.8 : 1.15); haptic('pop'); const K = V; clearTimeout(b.t); b.t = setTimeout(() => { if (V === K) b.innerHTML = ''; }, 2600); return true; }

  // ---------- рисунок ----------
  const prog = () => (V.me ? E().LEN - V.s.x : V.s.x); // мяч для меня: 0 у моих ворот, 8 у чужих
  const LX = [17, 50, 83], BY = (p) => (V.g3 ? 80 - p * 5.4 : 84 - p * 8.5);
  function ball(l, p) { p = p === undefined ? prog() : p; if (V.g3) V.g3.ball(LX[vis(l)], BY(p), Math.abs((V.bl === undefined ? l : V.bl) - l) * 0.55, 0.5); V.bl = l; const b = el.querySelector('.bz-ball'); b.style.left = `${LX[V.me ? 2 - l : l]}%`; b.style.top = `${BY(p)}%`; }
  const goalBall = (e) => { const up = e.s === V.me, side = V.s.n % 2 ? 1 : -1; if (V.g3) { V.g3.ball(50 + side * 13, up ? 'far' : 'near', 0.55, 0.42); V.g3.keeper(up ? 1 : 0, side, e.g); } const b = el.querySelector('.bz-ball'); b.style.left = `${e.g ? 44 : 50}%`; b.style.top = e.s === V.me ? '3%' : '97%'; };
  const say = (t, s = '', c = '') => { const m = el.querySelector('.bz-msg'); m.className = 'bz-msg ' + c; m.style.top = c ? '50%' : prog() > 3 ? '74%' : '26%'; m.innerHTML = `<b>${t}</b>${s ? `<small>${s}</small>` : ''}`; m.style.animation = 'none'; void m.offsetWidth; m.style.animation = ''; };
  // запись движения у игроков стороны sd на дорожке l (только 3D)
  const moveA = (sd, l, n, q) => { if (V.g3 && V.vw) V.vw.f[sd][l].forEach((u, i) => { if (!i || n !== 'pass') V.g3.act(`${sd}-${u.i}`, n, n === 'strike' ? 1 : 0.75, q); }); };
  const clash = (d) => { if (V.g3) { moveA(1 - d.s, d.l, 'tackle', { speed: 1.5 }); moveA(d.s, d.l, d.r > 0 ? 'spin' : 'receive', { speed: 1.5 }); return; } el.querySelectorAll(`.bz-tk[data-l="${d.l}"]`).forEach((t) => { const me = t.dataset.s === '0'; if (t.animate) t.animate([{ translate: '0 0' }, { translate: `0 ${me ? -16 : 16}px` }, { translate: '0 0' }], { duration: 420, easing: 'ease-in-out' }); }); };
  const vis = (l) => (V.me ? 2 - l : l); // у гостя края зеркально: его левый край — правый край хозяина
  function bar() { const b = el.querySelector('.bz-bar'), P = V.s.P[V.me], use = V.mv.c >= 0 && V.ph === 'think' ? V.s.T[V.me].C[V.mv.c].c : 0, e = P.e - use; b.innerHTML = `<i class="${V.ph}"></i><div>${Array.from({ length: E().MAXE }, (_, k) => `<u class="${k < e ? 'on' : k < P.e ? 'use' : ''}"></u>`).join('')}</div><b>${ic('e')}${e}</b>${V.note ? `<em>${V.note}</em>` : ''}`; }
  function draw() {
    if (!V) return; const s = V.vw ? { ...V.s, ...V.vw, P: V.s.P.map((p, i) => ({ ...p, f: V.vw.f[i] })) } : V.s, me = V.me, op = V.op, own = s.own === me, pr = me ? E().LEN - s.x : s.x, P = s.P[me], think9 = V.ph === 'think', left = Math.max(0, E().N - s.n);
    el.querySelector('header').innerHTML = `<button data-bz="ask" aria-label="Пауза">${typeof CMode !== 'undefined' ? CMode.icon('pause') : 'II'}</button><span>${esc(V.o.names[me])}</span><strong>${s.sc[me]}<i>:</i>${s.sc[op]}</strong><span>${esc(V.o.names[op])}</span><small>${s.n >= E().N ? 'до гола' : left}<em>${s.n >= E().N ? '' : plural(left, 'ход', 'хода', 'ходов')}</em></small>`;
    // дорожки: мой край слева направо
    const ghost = think9 || V.ph === 'sent' ? V.mv : null, tgt = ghost && own ? (ghost.b < 0 ? s.ln : ghost.b) : s.ln;
    el.querySelector('.bz-ls').innerHTML = [0, 1, 2].map((v) => { const l = vis(v), mv = l !== s.ln, k = own ? 'a' : 'd', q = ghost && ghost.c >= 0 && ghost.l === l ? sim(l, ghost.c, k, mv) : E().force(s, me, l, k, { moved: mv }) + (own && ghost && ghost.t === 2 ? 4 : 0), f = E().force(s, op, l, own ? 'd' : 'a', { moved: mv }), pick = think9 && V.sel >= 0;
      return `<button data-ln="${l}" class="${l === tgt ? 'bl' : ''} ${pick ? 'aim' : ''} ${own ? 'own' : ''}"><em class="t" title="соперник">${ic(own ? 'd' : 'a')}${f}</em>${own && think9 && !pick && l !== tgt ? '<span>пас сюда</span>' : ''}<em class="m ${q > f ? 'up' : ''}">${ic(own ? 'a' : 'd')}${q}</em></button>`; }).join('');
    // игроки на поле
    const T = [], G3 = [], by = BY(pr); [me, op].forEach((sd, w) => { s.P[sd].f.forEach((L, l) => { const on = l === s.ln, N = L.slice(); if (!w && ghost && ghost.c >= 0 && ghost.l === l) { if (N.length >= 2) N.splice(N[0].b <= N[1].b ? 0 : 1, 1); N.push({ i: ghost.c, b: V.s.T[sd].C[ghost.c].b, gh: 1 }); }
      N.forEach((u, j) => { const g = V.g3, two = N.length > 1, far = g && two && j ? 5 : 0, y = g ? (w ? (on ? by - 8 : 39) - far * 0.7 : (on ? by + 9 : 70) + far) : w ? (on ? Math.max(14, by - 14) : 27) : (on ? Math.min(87, by + 14) : 70), x = LX[vis(l)] + (two ? (j ? 1 : -1) * (g ? 9.5 : 8.5) : 0), C = s.T[sd].C[u.i], p = V.T[sd].xi[u.i], id = `${sd}-${u.i}`; G3.push({ id, s: w, x, y: Math.max(28, Math.min(89, y)), gh: u.gh, key: p.k, name: p.n, pos: p.pos, card: V.g3 && face(p) && p.u ? { faceUrl: p.u } : null }); T.push(`<div class="bz-tk ${w ? 'op' : 'me'} ${u.gh ? 'gh' : ''} ${V.f0[id] ? '' : 'nw'}" data-s="${w}" data-l="${l}" data-id="${id}" style="left:${x}%;top:${y}%">${face(p)}<span><b>${C[(sd === s.own) ? 'a' : 'd']}</b><i>${'<u></u>'.repeat(u.b)}</i></span></div>`); }); }); });
    el.querySelector('.bz-hs').innerHTML = [me, op].map((sd, w) => [0, 1].map((q) => { const hp = s.w[sd][me ? 1 - q : q]; return `<div class="bz-hp s${w} q${q} ${hp ? '' : 'off'}" data-s="${w}" data-q="${q}">${hp ? `<b>${hp}</b><i><em style="width:${100 * hp / E().K.HP}%"></em></i>` : 'темно'}</div>`; }).join('')).join('');
    if (V.g3) { const bx = el.querySelector('.bz-ts'); bx.innerHTML = T.join(''); V.g3.towers([me, op].map((sd) => [0, 1].map((q) => s.w[sd][me ? 1 - q : q]))); V.g3.sync(G3, bx); V.g3.lanes(vis(tgt), own, think9 && V.sel >= 0); } else {
    const box = el.querySelector('.bz-ts'), old = {}; box.querySelectorAll('.bz-tk').forEach((t) => { old[t.dataset.id] = [t.style.left, t.style.top]; }); box.innerHTML = T.join(''); V.f0 = {};
    box.querySelectorAll('.bz-tk').forEach((t) => { const o = old[t.dataset.id], to = [t.style.left, t.style.top]; V.f0[t.dataset.id] = 1; if (o && (o[0] !== to[0] || o[1] !== to[1])) { t.style.transition = 'none'; t.style.left = o[0]; t.style.top = o[1]; void t.offsetWidth; t.style.transition = ''; t.style.left = to[0]; t.style.top = to[1]; } }); }
    el.classList.toggle('own', own); if (!el.querySelector('.bz-ball.sh')) ball(tgt, pr); bar(); hand();
    el.querySelector('.bz-foot').innerHTML = V.sy ? `<div class="bz-em9">${Emotes.LIST.map((n, i) => `<button data-bz="em:${i}" aria-label="${n}">${Emotes.html(i)}</button>`).join('')}<button class="t" data-bz="mute">${Store.d.noEm ? 'Показывать эмодзи соперника' : 'Скрыть эмодзи соперника'}</button></div>`
      : `<button class="e" data-bz="sy" aria-label="Эмодзи">${Emotes.html(0)}</button>${own ? (E().dist(s, me) === 1 ? `<button class="x ${V.mv.s ? 'on' : ''}" data-bz="shot" ${think9 ? '' : 'disabled'}>Удар издали</button>` : `<button class="x ${V.mv.t === 2 ? 'on' : ''}" data-bz="all" ${think9 && P.al ? '' : 'disabled'}>Все вперёд</button>`) : `<button class="x ${V.mv.t === 1 ? 'on' : ''}" data-bz="trap" ${think9 && P.tr ? '' : 'disabled'}>Ловушка</button>`}<button class="bz-b go" data-bz="ok" ${think9 ? '' : 'disabled'}>${think9 ? 'Готово' : V.ph === 'sent' ? 'Ждём' : 'Смотрим'}</button>`;
  }
  // сила на дорожке, если карточка уже стоит там
  function sim(l, c, k, mv) { const P = V.s.P[V.me], L = P.f[l], q = L.slice(); if (L.length >= 2) L.splice(L[0].b <= L[1].b ? 0 : 1, 1); L.push({ i: c, b: 3, w: 1 }); const v = E().force(V.s, V.me, l, k, { moved: mv }) + (k === 'a' && V.mv.t === 2 ? 4 : 0); P.f[l] = q; return v; }
  function hand() {
    const P = V.s.P[V.me], C = V.s.T[V.me].C; el.querySelector('.bz-hand').innerHTML = P.hand.map((i) => { const c = C[i], p = V.T[V.me].xi[i], k = cardOf(p), can = c.c <= P.e; return `<button data-cd="${i}" class="${V.sel === i ? 'sel' : ''} ${V.mv.c === i && V.ph !== 'show' ? 'put' : ''} ${can ? '' : 'no'}"><span class="c">${k ? Cards.html(k, { w: 74 }) : `<span class="bz-cub">${esc(p.n)}</span>`}</span><em>${c.c}</em><small><b class="a">${ic('a')}${c.a}</b><b class="d">${ic('d')}${c.d}</b></small></button>`; }).join('');
    const t = V.sel >= 0 ? C[V.sel] : null, h = el.querySelector('.bz-hand'); if (t) { const q = document.createElement('p'); q.innerHTML = `<b>${esc(sur(V.T[V.me].xi[V.sel].n))}</b> ${TR[t.t][0]}: ${TR[t.t][1]}`; h.appendChild(q); }
  }
  function put(c, l) { V.mv.c = c; V.mv.l = l; V.sel = -1; Sound.play('token'); haptic('pop'); draw(); }
  function tap(e) {
    if (!V || Date.now() - (V.dt || 0) < 90) return; const b = e.target.closest('[data-bz]'), ca = e.target.closest('[data-cd]'), la = e.target.closest('[data-ln]');
    if (b) { const [a, v] = b.dataset.bz.split(':'); if (a === 'ask' || a === 'stay') { V.ask = a === 'ask'; ask(); } else if (a === 'leave') leave(); else if (a === 'end') { kill(); home(); } else if (a === 'more') { kill(); home(); bot(); } else if (a === 're') { V.re0 = 1; V.link.send({ t: 're' }); over(); again(); } else if (a === 'sy') { V.sy = 1; draw(); } else if (a === 'em') { V.sy = 0; if (emote(0, +v) && V.link && !V.solo) V.link.send({ t: 'em', n: +v }); draw(); } else if (a === 'mute') { Store.d.noEm = !Store.d.noEm; Store.save(); V.sy = 0; draw(); }
      else if (V.ph === 'think') { if (a === 'ok') send(); else if (a === 'shot') { V.mv.s = V.mv.s ? 0 : 1; Sound.play('tap'); draw(); } else if (a === 'all') { V.mv.t = V.mv.t ? 0 : 2; Sound.play('tap'); draw(); } else if (a === 'trap') { V.mv.t = V.mv.t ? 0 : 1; Sound.play('tap'); draw(); } } return; }
    if (V.sy) { V.sy = 0; draw(); return; } if (V.ph !== 'think') return;
    if (ca) { const i = +ca.dataset.cd, c = V.s.T[V.me].C[i]; Sound.play('tap'); if (V.mv.c === i) { V.mv.c = -1; V.sel = -1; } else if (c.c > V.s.P[V.me].e) { toast(`Нужно ${c.c} молний`); return; } else V.sel = V.sel === i ? -1 : i; draw(); return; }
    if (la) { const l = +la.dataset.ln; if (V.sel >= 0) put(V.sel, l); else if (mineBall()) { V.mv.b = l; V.mv.s = 0; Sound.play('kick'); draw(); } }
  }
  // карточку можно и перетащить на дорожку
  function drag() {
    let d = null; el.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-cd]'); if (!b || !V || V.ph !== 'think' || b.classList.contains('no')) return; d = { i: +b.dataset.cd, x: e.clientX, y: e.clientY, g: null, src: b }; });
    el.addEventListener('pointermove', (e) => { if (!d || !V) return; if (!d.g) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) return; d.g = d.src.querySelector('.c').cloneNode(true); d.g.className = 'bz-dr'; el.appendChild(d.g); } d.g.style.transform = `translate(${e.clientX - 37}px, ${e.clientY - 70}px)`; el.querySelectorAll('[data-ln]').forEach((n) => { const r = n.getBoundingClientRect(); n.classList.toggle('ov', e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom); }); });
    const end = (e) => { if (!d) return; const q = d; d = null; if (!q.g) return; q.g.remove(); if (!V || V.ph !== 'think') return; const n = [...el.querySelectorAll('[data-ln]')].find((x) => { const r = x.getBoundingClientRect(); return e.type === 'pointerup' && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; }); V.dt = Date.now(); if (n) put(q.i, +n.dataset.ln); else draw(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  return { open: home, back, join: (code) => { home(); net(false, code); }, get isOpen() { return !!(V || lob); }, get V() { return V; } };
})();
