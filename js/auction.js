// «Аукцион» (30.12): против бота, трёх ботов или друга рядом; пять видов торгов. Правила — js/bids.js, награды — js/modepay.js.
// Экран в стиле новых режимов (.xm9 из css/xmodes.css + css/auction.css). Сохранение: Store.d.au9 = { who, ch, rule, pool, w: {вид: побед} }.
'use strict';
const Auction = (() => {
  const RULE = {
    open: { t: 'Открытые ставки', d: 'По кругу поднимаете цену. Кто дал больше, тот забрал' },
    dark: { t: 'Тёмная лошадка', d: 'Торгуетесь, а видно только клуб, страну и позицию' },
    seal: { t: 'Закрытый конверт', d: 'Все ставят один раз и одновременно. Второго шанса нет' },
    dutch: { t: 'Цена падает', d: 'Начинаем с 25. Кто первый нажал, того и игрок' },
    team: { t: 'Команда и матч', d: 'Торги за 11 позиций, потом матч 11 на 11 этими составами', bot: 1 },
  };
  const POOL = { form: { t: 'Лучшие сейчас', s: 'форма' }, old: { t: 'Легенды', s: 'рейтинг' }, 'АПЛ': { t: 'АПЛ', s: 'рейтинг' }, 'Ла Лига': { t: 'Ла Лига', s: 'рейтинг' }, 'Серия А': { t: 'Серия А', s: 'рейтинг' } };
  let el = null, view = '', G = null, cfg = null, t = 0, ent = 0, cover = -1, val = 1, raf = 0, fin = null;
  const S = () => { const d = Store.d, s = d.au9 && typeof d.au9 === 'object' ? d.au9 : (d.au9 = {}); s.who = s.who || 'bot'; s.ch = s.ch || 'sly'; s.rule = RULE[s.rule] ? s.rule : 'open'; s.pool = POOL[s.pool] ? s.pool : 'form'; s.w = s.w || {}; return s; };
  const K = () => XModes.kit, b = (a, x, c = '', o = '') => `<button class="x9-b ${c}" data-au="${a}" ${o}>${x}</button>`, me = () => Store.d.user.nick || 'Ты', stop = () => { clearTimeout(t); t = 0; }, later9 = (f, ms) => { stop(); const g = G; t = setTimeout(() => { if (el && G === g) f(); }, ms); };
  const coin = (n) => `<span class="au-m"><i class="coin"></i>${n}</span>`, base = (p) => p.src, pos = (p) => XD.RU[p.src.pos[0]] || '';

  // ---------- вход ----------
  function start(bot) { if (bot === false) S().who = 'duo'; else if (bot === true && S().who === 'duo') S().who = 'bot'; open(); }
  function open() {
    if (!el) { el = document.createElement('div'); el.className = 'xm9 au9'; document.body.appendChild(el); el.addEventListener('click', click); el.addEventListener('input', input); document.body.classList.add('xm9-on'); }
    el.innerHTML = '<main><p class="x9-p">Выводим игроков на торги</p></main>'; try { if (TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ }
    Squad.loadPos().then(() => { if (!el) return; XDraft.pool(); go('menu'); }).catch(() => { if (el) el.innerHTML = `<main><p class="x9-p">Не получилось загрузить игроков. Проверь интернет.</p>${b('close', 'Закрыть')}</main>`; });
  }
  function close() { stop(); cancelAnimationFrame(raf); if (!el) return; el.remove(); el = null; G = null; view = ''; document.body.classList.remove('xm9-on'); try { if (TG && TG.BackButton && Screens.current === 'hub') TG.BackButton.hide(); } catch (e) { /* не в Telegram */ } if (typeof FCM !== 'undefined' && Screens.current === 'hub') FCM.render(); }
  function back() { if (!el || el.hidden) return false; if (view === 'menu') close(); else if (view === 'game' && !el.querySelector('.au-ask')) { stop(); el.insertAdjacentHTML('beforeend', `<div class="au-ask"><div><b>Уйти с торгов?</b><small>Купленные игроки пропадут</small>${b('menu', 'Уйти', 'dim')}${b('stay', 'Торговаться дальше', 'go')}</div></div>`); } else if (view === 'game') stay(); else go('menu'); return true; }
  const stay = () => { const a = el.querySelector('.au-ask'); if (a) a.remove(); step(); };
  const frame = (h, sub, main, foot = '', cls = '') => { el.className = `xm9 au9 ${cls}`; el.innerHTML = `<header><button data-au="back" aria-label="Назад">←</button><div><h2>${h}</h2>${sub ? `<small>${sub}</small>` : ''}</div></header><main>${main}</main>${foot ? `<footer>${foot}</footer>` : ''}`; };
  function go(v) { stop(); view = v; if (v === 'menu') { G = null; drMenu(); } else draw(); }

  // ---------- выбор: с кем, вид, кто на торгах ----------
  function drMenu() {
    const s = S(), duo = s.who === 'duo', B = BidEng.CH, d = Store.d.duel || (Store.d.duel = {}); if (duo && s.rule === 'team') s.rule = 'open'; const own = el.querySelector('main'), y = own ? own.scrollTop : 0, P0 = MODE_PAY.auction, K0 = ModePay.K(), got = (typeof OFFAPP !== 'undefined' && OFFAPP) || ModePay.S().o['au:' + s.rule];
    const seg = (k, L, on) => `<div class="au-seg">${L.map(([v, x]) => `<button class="${on === v ? 'on' : ''}" data-au="${k}:${v}">${x}</button>`).join('')}</div>`;
    frame('Аукцион', 'Собери команду дешевле и сильнее', `<h3>С кем</h3>${seg('who', [['bot', 'Бот'], ['four', 'Три бота'], ['duo', 'Друг рядом']], s.who)}
      ${s.who === 'bot' ? `<div class="au-ch">${Object.keys(B).map((k) => `<button class="${s.ch === k ? 'on' : ''}" data-au="ch:${k}"><i>${EMO[k]}</i><b>${B[k].t}</b><small>${B[k].d}</small></button>`).join('')}</div>` : duo ? `<div class="au-nm"><input data-nm="a" maxlength="14" placeholder="Первый" value="${esc(d.a || '')}" aria-label="Имя первого"><input data-nm="b" maxlength="14" placeholder="Второй" value="${esc(d.b || '')}" aria-label="Имя второго"></div>` : '<p class="x9-p">Скряга, Азартный и Хитрец за одним столом. Каждый торгуется по-своему.</p>'}
      <h3>Вид торгов</h3><div class="au-ru">${Object.keys(RULE).filter((k) => !duo || !RULE[k].bot).map((k) => `<button class="${s.rule === k ? 'on' : ''}" data-au="rule:${k}"><b>${RULE[k].t}</b><span>${RULE[k].d}</span>${s.w[k] ? `<small>Побед: ${s.w[k]}</small>` : ''}</button>`).join('')}</div>
      ${s.rule === 'team' ? '' : `<h3>Кто на торгах</h3><div class="au-pl">${Object.keys(POOL).map((k) => `<button class="${s.pool === k ? 'on' : ''}" data-au="pool:${k}">${POOL[k].t}</button>`).join('')}</div>`}`,
      `<p class="x9-p c">${duo ? 'С другом играете на интерес, без монет' : `Победа: ${ModePay.nf((s.who === 'four' ? P0.win4 : P0.win) * K0)} монет${got ? '' : `. Первая в этом виде ещё и ${ModePay.label(s.rule === 'team' ? P0.firstTeam : P0.first)}`}`}</p>${b('begin', 'Начать торги', 'go')}`);
    el.querySelector('main').scrollTop = y;
  }
  const EMO = { calm: '🧐', hot: '🤑', sly: '🦊' };
  const lot = (p, q) => ({ name: p.name, q, club: p.club || p.name, nat: p.nat || p.name, src: p });
  function pool(k) {
    const A = XDraft.pool(); if (k === 'form') return Object.keys(FORM).map((n) => { const p = XDraft.P(n); return p && lot(p, FORM[n][0]); }).filter(Boolean);
    const L = A.filter((p) => (k === 'old' ? p.icon : p.lg === k && !p.icon && p.r >= 74)), R = shuffle(L, Math.random), hi = R.filter((p) => p.r >= 84).slice(0, 26), lo = R.filter((p) => p.r < 84).slice(0, 34); return hi.concat(k === 'old' && lo.length < 10 ? R.filter((p) => !hi.includes(p)).slice(0, 34) : lo).map((p) => lot(p, p.r));
  }
  // «Команда и матч»: на каждую позицию звезда и запасной вариант
  function pairs() {
    const A = XDraft.pool(), got = new Set(), take = (ps, lo, hi) => { const L = A.filter((p) => p.pos[0] === ps && p.r >= lo && p.r <= hi && !got.has(p.name) && !p.icon && p.face), p = L[Math.floor(Math.random() * L.length)] || A.filter((q) => q.pos[0] === ps && !got.has(q.name)).sort((x, y) => Math.abs(x.r - (lo + hi) / 2) - Math.abs(y.r - (lo + hi) / 2))[0]; got.add(p.name); return lot(p, p.r); };
    return XD.FORMATIONS['4-3-3'].slots.map((s, i) => { const x = [take(s.pos, 85, 92), take(s.pos, 74, 80)]; x.slot = i; return x; }).reverse();
  }
  function begin() {
    const s = S(), d = Store.d.duel, who = s.who === 'duo' ? [{ name: d.a || 'Первый', hum: 1, emo: '🟡' }, { name: d.b || 'Второй', hum: 1, emo: '🔵' }] : [{ name: me(), hum: 1, emo: Store.d.user.emoji || '⚽' }].concat((s.who === 'four' && s.rule !== 'team' ? ['calm', 'hot', 'sly'] : [s.ch]).map((c) => ({ name: BidEng.CH[c].t, ch: c, emo: EMO[c] })));
    cfg = { rule: s.rule, pool: s.pool, duo: s.who === 'duo', n: who.length }; const L = s.rule === 'team' ? pairs() : null; G = BidEng.create({ rule: s.rule, who, pool: L ? null : pool(s.pool), lots: L, rnd: Math.random }); fin = null; view = 'game'; if (typeof Track !== 'undefined' && Track.mark) Track.mark(`au:${s.rule}`, `Аукцион: ${RULE[s.rule].t}`); Sound.play('whistle'); nextLot();
  }
  function nextLot() { BidEng.next(G); ent = 1; val = 1; cover = cfg.duo && G.phase === 'seal' ? 0 : -1; if (G.phase === 'end') return done(); draw(); step(); }

  // ---------- ход: что делают боты и часы ----------
  function step() {
    if (!G || view !== 'game' || el.querySelector('.au-ask')) return; const h = G.P.map((w) => !!w.hum);
    if (G.phase === 'sold' || G.phase === 'free') return later9(nextLot, G.phase === 'free' ? 1300 : G.rule === 'dark' || G.rule === 'team' ? 1900 : 1500);
    if (G.phase === 'bid' && !h[G.turn]) return later9(() => { const i = G.turn, was = G.price; BidEng.botMove(G); say(i, G.price > was ? `Даю ${G.price}` : 'Пас'); after(); }, 620 + Math.random() * 520);
    if (G.phase === 'seal') { const w = G.P.findIndex((p, i) => p.hum && G.bids[i] < 0); if (w < 0) { const f = G.P.findIndex((p, i) => G.bids[i] < 0); if (f >= 0) BidEng.seal(G, f, 0); else reveal(); } return; }
    if (G.phase === 'dutch') later9(() => { BidEng.tick(G); if (G.phase === 'dutch') { const n = el.querySelector('.au-pr b'); if (n) { n.textContent = G.price; n.style.setProperty('--u', G.price / BidEng.DUTCH); } el.querySelectorAll('[data-au^=take]').forEach((x) => { const i = +x.dataset.au.split(':')[1]; x.disabled = G.out[i] || G.P[i].money < G.price; x.querySelector('span').textContent = G.price; }); Sound.play('tick'); step(); } else after(); }, 460);
  }
  let said = [], sealed = 0; const say = (i, x) => { said[i] = x; };
  // после любого хода: лот ушёл — звук и пауза, иначе следующий
  function after() { if (G.phase === 'sold') { const w = G.last; if (w.i >= 0) { Sound.play(G.P[w.i].hum ? 'coin' : 'tap'); if (G.P[w.i].hum && !cfg.duo) haptic('ok'); } sealed = 0; } draw(); step(); }
  function reveal() { if (G.phase !== 'seal') return after(); }

  // ---------- вид ----------
  const faces = (w, i, mini) => `<div class="au-tm ${mini ? 'mini' : ''}" style="--n:${G.slots}">${Array.from({ length: G.slots }, (_, k) => { const x = w.team[k], nw = x && G.last && k === w.team.length - 1 && (G.last.i === i || (G.last.other && G.last.i >= 0)) && G.phase !== 'bid'; return x ? `<span class="${nw ? 'nw' : ''}">${K().faceOf(base(x.p))}<b>${x.p.q}</b></span>` : '<span class="e"></span>'; }).join('')}</div>`;
  function rivals() { return `<div class="au-rv n${G.P.length - 1}">${G.P.map((w, i) => (i ? `<div class="${G.phase === 'bid' && G.turn === i ? 'on' : ''} ${G.lead === i && G.phase === 'bid' ? 'ld' : ''} ${G.out[i] && G.phase === 'bid' ? 'off' : ''}"><p><i>${w.emo}</i><b>${esc(w.name)}</b>${coin(w.money)}</p>${faces(w, i, 1)}<small>${G.phase === 'bid' ? (G.lead === i ? `даёт ${G.price}` : said[i] && G.out[i] ? 'пас' : G.out[i] ? '' : G.turn === i ? 'думает' : '') : G.rule === 'seal' && G.phase === 'sold' && G.bids[i] >= 0 && !BidEng.full({ ...G, P: G.P.map((q, z) => (z === i ? { ...q, team: q.team.slice(0, -1) } : q)) }, i) ? `ставил ${G.bids[i]}` : ''}</small></div>` : '')).join('')}</div>`; }
  function lotV() {
    const p = G.lot, L = G.last, dark = G.rule === 'dark' && G.phase === 'bid', w = Math.min(150, Math.round((el.clientHeight || 700) * 0.19)), P2 = G.pair, card = (x, z) => K().card({ ...base(x), r: x.q }, z, base(x).pos[0]), mine = P2 ? 0 : BidEng.pairsWith(G.P[cfg.duo && G.phase === 'bid' ? G.turn : 0].team, p), note = S().pool === 'form' && FORM[p.name] ? FORM[p.name][1] : '';
    const stamp = L && G.phase !== 'free' ? `<em class="au-st ${L.i < 0 ? 'no' : cfg.duo || L.i === 0 ? 'me' : 'op'}">${L.i < 0 ? 'Никто не взял' : `${esc(G.P[L.i].name)}: ${L.luck ? 'по жребию' : L.price}`}</em>` : G.phase === 'free' ? `<em class="au-st me">${esc(G.P[L.i].name)}: даром</em>` : '';
    if (P2) return `<div class="au-lot two ${ent ? 'in' : ''}"><div class="a">${card(P2[0], w)}</div><s>или</s><div class="b">${card(P2[1], Math.round(w * 0.74))}</div>${stamp}</div><p class="au-i"><b>${pos(P2[0])}: ${esc(P2[0].name)}</b><span>Кто уступит, получит: ${esc(P2[1].name.split(' ').slice(-1)[0])}, ${P2[1].q}</span></p>`;
    return `<div class="au-lot ${ent ? 'in' : ''} ${dark ? 'dk' : ''}">${dark ? K().hid(base(p), w) : card(p, w)}${stamp}</div><p class="au-i"><b>${dark ? pos(p) || 'Игрок' : esc(p.name)}</b><span>${dark ? `${esc(base(p).club || 'Легенда')}, ${esc(base(p).nat)}` : note ? esc(note) : `${esc(base(p).club || '')}${base(p).nat ? `, ${esc(base(p).nat)}` : ''}`}</span>${mine && !L ? `<u>Пара с твоими: +${mine * BidEng.PAIR}</u>` : ''}</p>`;
  }
  function ctrl() {
    const w = G.P[0], ph = G.phase; if (ph === 'sold' || ph === 'free') return '';
    if (ph === 'bid') { const i = G.turn, h = G.P[i].hum, mo = G.P[cfg.duo ? i : 0].money, lim = (x) => !h || G.price + x > G.P[i].money; return `${cfg.duo ? `<p class="au-tn">Ходит <b>${esc(G.P[i].name)}</b></p>` : ''}<div class="au-bt">${[1, 2, 5].map((x) => b(`bid:${x}`, `+${x}`, h ? 'go' : '', lim(x) ? 'disabled' : '')).join('')}${b('pass', 'Пас', '', h ? '' : 'disabled')}</div>${G.out[0] && !cfg.duo && mo < G.price + 1 ? '<p class="x9-p c">Не хватает монет</p>' : ''}`; }
    if (ph === 'dutch') return `<div class="au-bt n${cfg.duo ? 2 : 1}">${G.P.map((q, i) => (q.hum ? b(`take:${i}`, `${cfg.duo ? `${esc(q.name)}: ` : 'Беру за '}<span>${G.price}</span>`, `go p${i}`, G.out[i] || q.money < G.price ? 'disabled' : '') : '')).join('')}</div>`;
    const i = G.P.findIndex((p, k) => p.hum && G.bids[k] < 0); if (i < 0) return '<p class="x9-p c">Открываем конверты</p>'; const M = G.P[i].money, left = G.slots - G.P[i].team.length;
    if (cfg.duo && cover === i) return `<p class="au-tn">Передай телефон: ставит <b>${esc(G.P[i].name)}</b></p>${b('ready', 'Я готов', 'go')}`;
    val = Math.min(val, M); return `<div class="au-sl"><button data-au="v:-1" aria-label="Меньше">−</button><div><strong>${val}</strong><small>осталось ${M}, мест ${left}</small></div><button data-au="v:1" aria-label="Больше">+</button></div><input type="range" min="0" max="${M}" value="${val}" aria-label="Ставка">${b('seal', val ? `Поставить ${val}` : 'Пропустить', 'go')}`;
  }
  function price() { if (G.phase === 'seal' || G.phase === 'free') return ''; if (G.phase === 'dutch') return `<div class="au-pr d"><b style="--u:${G.price / BidEng.DUTCH}">${G.price}</b></div>`; if (G.phase === 'sold') return ''; return `<div class="au-pr"><b>${G.price}</b><small>${G.lead < 0 ? 'ставок нет' : esc(G.P[G.lead].name)}</small></div>`; }
  function draw() {
    if (!el || !G || view !== 'game') return; if (ent) said = []; const w = G.P[0], n = G.rule === 'team' ? G.k + 1 : G.P[0].team.length;
    frame(RULE[G.rule].t, G.rule === 'team' ? `Позиция ${Math.min(11, n)} из 11` : `Лот ${G.k + 1}`, `${rivals()}<section class="au-c">${lotV()}${price()}</section><div class="au-me ${G.phase === 'bid' && G.turn === 0 ? 'on' : ''}"><p><i>${w.emo}</i><b>${esc(w.name)}</b>${coin(w.money)}</p>${faces(w, 0, cfg.duo || G.slots > 5)}</div>`, ctrl(), `gm ${G.slots > 5 ? 'tm' : ''}`); ent = 0;
  }

  // ---------- итог ----------
  function done() {
    if (G.rule === 'team') { view = 'vs'; return drVs(); } const T = BidEng.table(G), w = T[0], tie = T[1] && T[1].s === w.s && T[1].m === w.m, pl = T.findIndex((x) => x.i === 0); fin = { T, tie, win: !tie && w.i === 0, pl }; pay(fin.win, pl); view = 'res'; drRes();
  }
  function pay(win, pl) {
    const s = S(), P0 = MODE_PAY.auction; fin.r = null; if (cfg.duo) { Sound.play('goal'); return; } if (win) { s.w[cfg.rule] = (s.w[cfg.rule] || 0) + 1; Store.d.auction = Store.d.auction || { wins: 0 }; Store.d.auction.wins++; Profile.bump('auction', 25); }
    fin.r = ModePay.sum(ModePay.play(win ? (cfg.n > 2 ? P0.win4 : P0.win) : cfg.n > 2 && pl === 1 ? P0.second : P0.lose), win ? ModePay.once('au:' + cfg.rule, cfg.rule === 'team' ? P0.firstTeam : P0.first) : null); if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(win, 'act:auction-bot')); Store.save(true); Sound.play(win ? 'goal' : 'lose'); if (win && typeof confetti === 'function') confetti();
  }
  function drRes() {
    const best = (w) => w.team.slice().sort((a, c) => (c.p.q - 78) / (c.c + 2) - (a.p.q - 78) / (a.c + 2))[0], f = fin, w0 = G.P[f.T[0].i];
    frame(f.tie ? 'Ничья' : cfg.duo ? `Победа: ${esc(w0.name)}` : f.win ? 'Ты победил!' : `${f.pl + 1}-е место`, RULE[cfg.rule].t, `${ModePay.html(f.r)}<div class="au-rs">${f.T.map((x, k) => { const w = G.P[x.i], bb = best(w); return `<section class="${x.i === 0 ? 'me' : ''}"><p><s>${k + 1}</s><i>${w.emo}</i><b>${esc(w.name)}</b><strong>${x.s}</strong></p>${faces(w, -1, 0)}<small>${x.pairs ? `Пары: +${x.pairs * BidEng.PAIR}. ` : ''}Лучшая покупка: ${esc(bb.p.name)} за ${bb.c}</small></section>`; }).join('')}</div>`, `${ModePay.btn()}${b('begin', 'Ещё раз', 'go')}${b('menu', 'Другие торги', 'dim')}`);
  }
  // состав из купленных: лоты шли с нападения к воротам
  const teamOf = (i) => { const xi = Array(11).fill(null); G.P[i].team.forEach((x, k) => { xi[G.lots[k].slot] = base(x.p); }); return { form: '4-3-3', sys: 'new', xi, name: G.P[i].name, emo: G.P[i].emo }; };
  function drVs() {
    const A = teamOf(0), O = teamOf(1), r = (x) => XD.teamRating(x.xi), st = (i) => G.P[i].team.filter((x, k) => x.p === G.lots[k][0]).length;
    frame('Составы готовы', 'Теперь матч 11 на 11', `<div class="x9-vs"><div><i class="x9-em">${A.emo}</i><b>${esc(A.name)}</b><strong>${r(A)}</strong><small>звёзд: ${st(0)}</small></div><s>против</s><div><i class="x9-em">${O.emo}</i><b>${esc(O.name)}</b><strong>${r(O)}</strong><small>звёзд: ${st(1)}</small></div></div><h3>Твоя команда</h3>${K().pitch({ form: '4-3-3' }, A.xi.map((p) => p.name))}`, `${b('match', 'Играть матч', 'go')}${b('menu', 'Бросить', 'dim')}`);
  }
  function match() {
    const g = G; el.hidden = true; const show = () => { if (el) el.hidden = false; try { if (TG && TG.BackButton) TG.BackButton.show(); } catch (e) { /* не в Telegram */ } };
    const ok = Match11.open({ me: 0, T: [teamOf(0), teamOf(1)], seed: (Math.random() * 1e9) >>> 0, level: S().ch === 'calm' ? 'normal' : 'hard', knock: true, nosave: 1, title: 'Аукцион', leave: () => { show(); if (G === g) drVs(); }, end: (r) => { show(); if (G !== g) return; const c = (a) => a.filter(Boolean).length, w = r.score[0] > r.score[1] || (r.pens && r.score[0] === r.score[1] && c(r.pens.a) > c(r.pens.b)); fin = { win: w, r9: r, pl: w ? 0 : 1 }; pay(w, fin.pl); view = 'res'; drMt(); } }); if (!ok) { show(); drVs(); }
  }
  function drMt() { const r = fin.r9, p = r.pens ? [r.pens.a, r.pens.b].map((a) => a.filter(Boolean).length) : null; frame(fin.win ? 'Победа!' : 'Поражение', RULE.team.t, `<div class="x9-res ${fin.win ? 'w' : ''}"><small>${esc(G.P[1].name)}</small><strong>${r.score.join(':')}</strong>${p ? `<small>по пенальти ${p.join(':')}</small>` : ''}</div>${ModePay.html(fin.r)}${K().pitch({ form: '4-3-3' }, teamOf(0).xi.map((q) => q.name))}`, `${ModePay.btn()}${b('begin', 'Ещё раз', 'go')}${b('menu', 'Другие торги', 'dim')}`); }

  function input(e) { const i = e.target; if (i.dataset.nm) { Store.d.duel[i.dataset.nm] = i.value.trim().slice(0, 14); Store.save(); } else if (i.type === 'range') { val = +i.value; const s = el.querySelector('.au-sl strong'), q = el.querySelector('[data-au=seal]'); s.textContent = val; q.textContent = val ? `Поставить ${val}` : 'Пропустить'; } }
  function click(e) {
    const x = e.target.closest('[data-au]'); if (!x || x.disabled) return; const [a, v] = x.dataset.au.split(':'), s = S(); if (a !== 'bid') Sound.play('tap');
    if (a === 'back') back(); else if (a === 'close') close(); else if (a === 'menu') go('menu'); else if (a === 'stay') stay(); else if (['who', 'ch', 'rule', 'pool'].includes(a)) { s[a] = v; Store.save(); drMenu(); } else if (a === 'begin') begin(); else if (a === 'match') match(); else if (!G) return;
    else if (a === 'bid') { if (G.P[G.turn] && G.P[G.turn].hum && BidEng.bid(G, G.turn, +v)) { Sound.play('token'); haptic('tap'); after(); } } else if (a === 'pass') { const i = G.turn; if (G.P[i] && G.P[i].hum && BidEng.pass(G, i)) { said[i] = 'Пас'; after(); } } else if (a === 'take') { stop(); if (BidEng.take(G, +v)) after(); else step(); }
    else if (a === 'v') { const i = G.P.findIndex((p, k) => p.hum && G.bids[k] < 0); val = Math.max(0, Math.min(G.P[i].money, val + +v)); draw(); } else if (a === 'ready') { cover = -1; draw(); } else if (a === 'seal') { const i = G.P.findIndex((p, k) => p.hum && G.bids[k] < 0); BidEng.seal(G, i, val); val = 1; const n = G.P.findIndex((p, k) => p.hum && G.bids[k] < 0); if (cfg.duo && n >= 0 && G.phase === 'seal') cover = n; after(); }
  }
  return { start, back, close, next: () => nextLot(), bind: () => {}, get isOpen() { return !!el; }, get dbg() { return G; } };
})();
