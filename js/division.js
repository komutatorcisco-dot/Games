// Дивизионы (5.11): главный режим, где растут трофеи. Матч 11 на 11 «Моим составом» против живого игрока; 10 дивизионов
// (10 → 1, первый — «Элита»). Победа даёт очки дивизиона и трофеи; ниже начала своего дивизиона не опускаешься.
// Раз в неделю — награда по лучшему дивизиону недели: паки, лаймовые очки, монеты.
// Живой соперник: перед матчем экран «ты против него» с личными встречами, после матча реванш (до двух подряд), серия побед.
// s.tag — случайная метка игрока для личных встреч (не Telegram-номер), s.hh = { метка: [имя, победы, ничьи, поражения, когда] }, s.row — серия, s.f5 — последние пять.
// Сохранение: Store.d.div = { pts, w, dr, l, best, week, wbest, prize, live, last }.
'use strict';

const Division = (() => {
  const START = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2750]; // очки начала дивизиона 10 … 1
  const PTS = { win: 30, draw: 10, loss: -15 };
  const TIER = (i) => (i >= 9 ? 'elite' : i >= 6 ? 'gold' : i >= 3 ? 'silver' : 'bronze');
  // недельная награда по лучшему дивизиону: [уровни паков 0…4, лаймовых очков, монет]. 31.12: паки вместо злых мячей
  const WEEK = [[[1], 50, 200], [[1, 0], 70, 300], [[1, 1], 90, 400], [[2, 0], 120, 500], [[2, 1], 150, 650], [[3], 180, 800], [[3, 1], 220, 1000], [[3, 2], 260, 1200], [[3, 3], 320, 1500], [[4, 1], 400, 2000]];
  const S = () => { const d = Store.d; if (!d.div || typeof d.div !== 'object') d.div = { pts: 0, w: 0, dr: 0, l: 0, best: 0, week: '', wbest: 0, prize: null, live: 0, last: null }; return d.div; };
  const idx = (p = S().pts) => { let i = 0; while (i < START.length - 1 && p >= START[i + 1]) i++; return i; };
  const num = (i) => 10 - i;
  const name = (i) => (i >= 9 ? 'Элита' : `Дивизион ${num(i)}`);
  const diff = (i) => (i < 3 ? 0 : i < 7 ? 1 : 2);
  const tro = (res, i) => (res === 'win' ? 20 + i * 3 : res === 'draw' ? 8 : 0);
  const wk = () => (typeof Release !== 'undefined' && Release.weekKey ? Release.weekKey() : new Date().toISOString().slice(0, 10));

  // новая неделя: награда за лучший дивизион прошлой недели ждёт, пока её заберут
  function week() {
    const s = S(), w = wk();
    if (s.week !== w) { if (s.week) s.prize = { week: s.week, i: s.wbest }; s.week = w; s.wbest = idx(); Store.save(); }
    return s;
  }
  function claimWeek() {
    const s = week(), p = s.prize; if (!p) return;
    const [packs, lime, coins] = WEEK[p.i]; s.prize = null; Store.save();
    if (typeof Rewards !== 'undefined') Rewards.givePacks(packs.slice().reverse(), true);
    if (typeof Lime !== 'undefined') Lime.add(lime, 'road');
    Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(coins, 'game');
    Sound.play('goal'); haptic('ok'); toast(`Награда недели: ${lime} лаймовых очков, ${coins * Eco.K()} монет`);
    if (typeof Rewards !== 'undefined') setTimeout(() => Rewards.openPacks(), 700);
  }

  // ---- матч 11 на 11 своим составом (js/match11.js). Соперник — только живой игрок, который тоже нажал «Играть»; ботов нет.
  // Матч с компьютером, начатый в старой версии, можно доиграть с того же места.
  const LV = ['easy', 'normal', 'hard'];
  // 02.01: матч идёт на приказах (js/ordeng.js), сила состава на шансы не влияет. Правила у обоих одни, поэтому старая версия игры с новой не встретится
  const VER = () => M11.V * 10 + 2 + Ord.V;
  const mine = (me) => ({ form: me.form, sys: me.sys, xi: me.xi, dk: Orders.deck(), name: (Store.d.user || {}).nick || 'Ты', emo: (Store.d.user || {}).emoji || '⚽' });
  const done = (score, quit) => { result(score, quit); if (typeof FCM !== 'undefined') FCM.open('div'); };
  function match(me, opp, seed, rec) { // начатый раньше матч с компьютером
    const s = S(); s.live = Date.now(); s.lastOpp = opp.uid || 0; s.m11 = { me, opp, seed, rec: rec || null, i: idx() }; Store.save();
    const ok = Match11.open({ me: 0, T: [me, { ...opp.team, name: opp.nick, emo: opp.emo }], seed, level: LV[diff(idx())], rec, save: (r) => { if (s.m11) { s.m11.rec = r; s.live = Date.now(); Store.save(true); } }, leave: () => { Store.save(); }, note, end: (r) => { s.m11 = null; done(r.score); } });
    if (!ok) { s.m11 = null; s.live = 0; Store.save(); }
  }
  // ---- личные встречи и серия ----
  const tag = () => { const s = S(); if (!s.tag) { s.tag = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); Store.save(); } return s.tag; };
  const duelOf = (t) => (S().hh || {})[t] || null;
  function meet(op, res) {
    const s = S(); s.row = res === 'win' ? (s.row | 0) + 1 : 0; s.rowB = Math.max(s.rowB | 0, s.row); s.f5 = [...(s.f5 || []), res[0]].slice(-5);
    if (!op || !op.tag) return; const H = s.hh = s.hh || {}, x = H[op.tag] = H[op.tag] || ['', 0, 0, 0, 0]; x[0] = op.name; x[{ win: 1, draw: 2, loss: 3 }[res]]++; x[4] = Date.now();
    const K = Object.keys(H); if (K.length > 30) delete H[K.sort((a, b) => H[a][4] - H[b][4])[0]];
  }
  const meets = (x) => { if (!x) return 'Первая встреча'; const n = x[1] + x[2] + x[3]; return `Личные встречи ${x[1]}:${x[3]}${x[2] ? `, ничьих ${x[2]}` : ''}${n >= 3 && x[1] < x[3] ? '. Пора отомстить' : ''}`; };
  const medal = (i, w) => `<img src="img/div/d${Math.max(0, Math.min(9, i | 0))}-192.webp?v=5" alt="" style="width:${w}px;height:${w}px">`;
  // «ты против него»: значок дивизиона, имя, рейтинг, серия, три лучших игрока
  function versus(A, B, x) {
    const top = (t) => t.xi.slice().sort((a, b) => b.r - a.r).slice(0, 3).map((p) => { const c = Cards.all().find((k) => k.name === p.name || k.n0 === p.name), id = (c && c.face) || p.face, u = c && c.faceUrl ? c.faceUrl : id && /^[\w-]+$/.test(String(id)) ? faceSrc(id) : ''; return u ? `<img src="${esc(u)}" alt="">` : ''; }).join('');
    const side = (t, c) => `<section class="v9 ${c}"><div class="f">${top(t)}</div><header>${medal(t.i, 62)}<b>${esc(t.name)}</b>${t.r ? `<u>${t.r | 0}</u>` : ''}</header></section>`;
    return `<div class="vs9">${side(A, 'a')}${side(B, 'b')}<i class="ln"></i><img class="vs" src="img/i3/vs.webp?v=2" alt="VS">${x ? `<p><small>Личные встречи</small>${x[1]} : ${x[3]}</p>` : ''}</div>`;
  }
  // экран поиска: серия, последние матчи
  const info = () => { const s = S(), L = s.f5 || [], T = { w: 'В', d: 'Н', l: 'П' }; return L.length ? `<div class="sr9"><span>${L.map((c) => `<i class="${c}">${T[c]}</i>`).join('')}</span>${s.row > 1 ? `<b>${s.row} ${plural(s.row, 'победа', 'победы', 'побед')} подряд</b>` : ''}</div>` : ''; };
  let vs = null;
  const shut = () => { if (!vs) return; const e = vs; vs = null; clearInterval(e.tm); if (typeof Online !== 'undefined') Online.stop(); e.classList.remove('in'); setTimeout(() => e.remove(), 250); };
  const play = () => { if (vs || Match11.isOpen) return; if (S().m11) return search(); Orders.gate(search); };
  async function search() {
    if (vs || Match11.isOpen) return; const old = S().m11;
    if (old && old.me && old.opp) { try { await Squad.loadPos(); } catch (e) { /* рейтинги уже в сохранении */ } return match(old.me, old.opp, old.seed, old.rec); }
    const V = vs = document.createElement('div'); V.className = 'dvs';
    V.innerHTML = '<div class="dvs-find"><i class="dvs-radar"></i><b>Собираем состав…</b></div>';
    document.body.appendChild(V); requestAnimationFrame(() => V.classList.add('in'));
    let me; try { me = await Squad.team(); } catch (e) { toast('Нет связи, попробуй ещё раз'); return shut(); }
    if (vs !== V) return; if (me.cubs) toast(`Не хватает карточек: на ${me.cubs} ${plural(me.cubs, 'месте', 'местах', 'местах')} ребята из академии`);
    const T = { ...mine(me), r: me.r };
    if (typeof Board === 'undefined' || !Board.ready()) { toast('Дивизионы работают в Telegram: открой игру через бота @JacksonGamesbot'); return shut(); }
    Online.open(V, { game: 'div', title: name(idx()), auto: 'rnd', live: true, back: shut, pic: medal(idx(), 78), info: info(),
      vs: (o) => { const d = o.data || {}; return Match11.valid(d) ? versus({ ...T, i: idx(), row: S().row | 0 }, { xi: d.xi, name: o.nick, i: d.i, row: d.row | 0, r: d.r | 0 || '' }, duelOf(String(d.tag || '').slice(0, 12))) : ''; },
      hello: () => ({ v: VER(), form: me.form, sys: me.sys, xi: me.xi, dk: T.dk, i: idx(), row: S().row | 0, r: me.r, tag: tag() }),
      onReady: (L) => { const d = L.op.data || {}; if (d.v !== VER() || !Match11.valid(d)) { L.close(); toast('У соперника старая версия игры. Поищи ещё раз'); return shut(); }
        const s = S(), op = { form: d.form, sys: d.sys === 'classic' ? 'classic' : 'new', xi: d.xi, dk: Ord.deck(d.dk), name: L.op.nick, emo: L.op.emo, tag: /^[a-z0-9]{6,12}$/.test(d.tag) ? d.tag : '' }; vs = null; V.remove(); game(T, op, L, L.seed, 0); } });
  }
  // матч с живым соперником; k — который это реванш подряд (не больше двух)
  function game(T, op, L, seed, k) {
    const s = S(), stat = (r) => CStat.add(r, { k: 'Дивизионы', n: op.name }), fin = (score, quit) => { s.live = s.live || Date.now(); const d = result(score, quit); if (d) meet(op, outcome(score)); Store.save(); }; s.live = Date.now(); Store.save();
    const ok = Match11.open({ me: L.host ? 0 : 1, T: L.host ? [T, op] : [op, T], seed, level: LV[diff(idx())], link: L, ord: 1, note,
      leave: () => { s.live = Date.now(); fin([0, 3], true); CStat.quit({ k: 'Дивизионы', n: op.name }); if (typeof FCM !== 'undefined') FCM.open('div'); }, end: (r) => { s.live = Date.now(); CStat.S(); fin(r.score); stat(r); if (typeof FCM !== 'undefined') FCM.open('div'); },
      rematch: k < 2 ? (r) => { s.live = Date.now(); CStat.S(); fin(r.score); stat(r); game(T, op, r.link, r.seed, k + 1); } : null });
    if (!ok) { s.live = 0; L.close(); }
  }
  // монеты за матч (25.12): победа, ничья, поражение — в ECON.earn.match, за каждый матч (01.01: лимита в день нет), за сдачу онлайн — ничего
  const outcome = (score) => (score[0] > score[1] ? 'win' : score[0] === score[1] ? 'draw' : 'loss');
  const pay = (score) => ECON.earn.match[outcome(score)] / ECON.earn.k * Eco.K();
  const note = (score) => { return `${PTS[outcome(score)] > 0 ? '+' : '−'}${Math.abs(PTS[outcome(score)])} очков · +${Eco.fmt(pay(score))} монет`; };
  // результат матча дивизиона
  function result(score, quit) {
    const s = S(); if (!s.live || Date.now() - s.live > 30 * 60e3) { s.live = 0; return false; }
    s.live = 0;
    const res = outcome(score), got = quit ? 0 : pay(score);
    const i0 = idx(), p0 = s.pts, floor = START[i0];
    s.pts = Math.max(floor, s.pts + PTS[res]);
    if (res === 'win' && typeof WLeague !== 'undefined') WLeague.won(); // отбор в Викенд-лигу
    if (res === 'win') s.w++; else if (res === 'draw') s.dr++; else s.l++;
    const i1 = idx(); s.best = Math.max(s.best, i1); week(); s.wbest = Math.max(s.wbest, i1);
    const t = tro(res, i0);
    if (got) { Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(Math.round(got / Eco.K()), 'match'); }
    s.last = { res, score, coins: got, dp: s.pts - p0, tro: t, up: i1 > i0, i: i1, at: Date.now() };
    if (i1 > i0 && typeof Notify !== 'undefined') setTimeout(() => Notify.division(name(i1)), 1500);
    Store.save();
    if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(res === 'win', 'div:match', t));
    return true;
  }
  // соперники, с которыми играл чаще всего
  const rivals = () => Object.values(S().hh || {}).filter((x) => x[1] + x[2] + x[3] > 1).sort((a, b) => (b[1] + b[2] + b[3]) - (a[1] + a[2] + a[3]) || b[4] - a[4]).slice(0, 5);
  return { info, mine, versus, tag, duelOf, ver: VER, rivals, S, START, WEEK, idx, num, name, tier: TIER, diff, week, claimWeek, play, result, PTS, tro };
})();
