// Дивизионы (5.11): главный режим, где растут трофеи. Матч 11 на 11 «Моим составом» против живого игрока; 10 дивизионов
// (10 → 1, первый — «Элита»). Победа даёт очки дивизиона и трофеи; ниже начала своего дивизиона не опускаешься.
// Раз в неделю — награда по лучшему дивизиону недели: паки, лаймовые очки, монеты.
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
  const mine = (me) => ({ form: me.form, sys: me.sys, xi: me.xi, name: (Store.d.user || {}).nick || 'Ты', emo: (Store.d.user || {}).emoji || '⚽' });
  const done = (score, quit) => { result(score, quit); if (typeof FCM !== 'undefined') FCM.open('div'); };
  function match(me, opp, seed, rec) { // начатый раньше матч с компьютером
    const s = S(); s.live = Date.now(); s.lastOpp = opp.uid || 0; s.m11 = { me, opp, seed, rec: rec || null, i: idx() }; Store.save();
    const ok = Match11.open({ me: 0, T: [me, { ...opp.team, name: opp.nick, emo: opp.emo }], seed, level: LV[diff(idx())], rec, save: (r) => { if (s.m11) { s.m11.rec = r; s.live = Date.now(); Store.save(true); } }, leave: () => { Store.save(); }, note, end: (r) => { s.m11 = null; done(r.score); } });
    if (!ok) { s.m11 = null; s.live = 0; Store.save(); }
  }
  let vs = null;
  const shut = () => { if (!vs) return; const e = vs; vs = null; clearInterval(e.tm); if (typeof Online !== 'undefined') Online.stop(); e.classList.remove('in'); setTimeout(() => e.remove(), 250); };
  async function play() {
    if (vs || Match11.isOpen) return; const old = S().m11;
    if (old && old.me && old.opp) { try { await Squad.loadPos(); } catch (e) { /* рейтинги уже в сохранении */ } return match(old.me, old.opp, old.seed, old.rec); }
    const V = vs = document.createElement('div'); V.className = 'dvs';
    V.innerHTML = '<div class="dvs-find"><i class="dvs-radar"></i><b>Собираем состав…</b></div>';
    document.body.appendChild(V); requestAnimationFrame(() => V.classList.add('in'));
    let me; try { me = await Squad.team(); } catch (e) { toast('Нет связи, попробуй ещё раз'); return shut(); }
    if (vs !== V) return; if (me.cubs) toast(`Не хватает карточек: на ${me.cubs} ${plural(me.cubs, 'месте', 'местах', 'местах')} ребята из академии`);
    const T = { ...mine(me), r: me.r };
    if (typeof Board === 'undefined' || !Board.ready()) { toast('Дивизионы работают в Telegram: открой игру через бота @JacksonGamesbot'); return shut(); }
    Online.open(V, { game: 'div', title: name(idx()), auto: 'rnd', live: true, back: shut,
      hello: () => ({ v: M11.V, form: me.form, sys: me.sys, xi: me.xi }),
      onReady: (L) => { const d = L.op.data || {}; if (d.v !== M11.V || !Match11.valid(d)) { L.close(); toast('У соперника старая версия игры. Поищи ещё раз'); return shut(); }
        const s = S(), op = { form: d.form, sys: d.sys === 'classic' ? 'classic' : 'new', xi: d.xi, name: L.op.nick, emo: L.op.emo }; s.live = Date.now(); Store.save(); vs = null; V.remove();
        const ok = Match11.open({ me: L.host ? 0 : 1, T: L.host ? [T, op] : [op, T], seed: L.seed, level: LV[diff(idx())], link: L, leave: () => { s.live = Date.now(); done([0, 3], true); }, note, end: (r) => { s.live = Date.now(); done(r.score); } }); if (!ok) { s.live = 0; L.close(); } } });
  }
  // монеты за матч (25.12): победа, ничья, поражение — в ECON.earn.match; первые perDay матчей в день, за сдачу онлайн — ничего
  const today = () => { const s = S(), d = Day.key(); if (!s.cn || s.cn.d !== d) s.cn = { d, n: 0 }; return s.cn; };
  const outcome = (score) => (score[0] > score[1] ? 'win' : score[0] === score[1] ? 'draw' : 'loss');
  const pay = (score) => (today().n < ECON.earn.match.perDay ? ECON.earn.match[outcome(score)] / ECON.earn.k * Eco.K() : 0);
  const note = (score) => { const c = pay(score), M = ECON.earn.match.perDay; return c ? `+${Eco.fmt(c)} монет · матч ${today().n + 1} из ${M} сегодня` : `Монеты за ${M} матчей сегодня уже получены`; };
  // результат матча дивизиона
  function result(score, quit) {
    const s = S(); if (!s.live || Date.now() - s.live > 30 * 60e3) { s.live = 0; return false; }
    s.live = 0;
    const res = outcome(score), got = quit ? 0 : pay(score);
    const i0 = idx(), p0 = s.pts, floor = START[i0];
    s.pts = Math.max(floor, s.pts + PTS[res]);
    if (res === 'win') s.w++; else if (res === 'draw') s.dr++; else s.l++;
    const i1 = idx(); s.best = Math.max(s.best, i1); week(); s.wbest = Math.max(s.wbest, i1);
    const t = tro(res, i0);
    if (got) { today().n++; Coins.last = { x: innerWidth / 2, y: innerHeight / 2 }; Coins.add(Math.round(got / Eco.K()), 'match'); }
    s.last = { res, score, coins: got, dp: s.pts - p0, tro: t, up: i1 > i0, i: i1, at: Date.now() };
    if (i1 > i0 && typeof Notify !== 'undefined') setTimeout(() => Notify.division(name(i1)), 1500);
    Store.save();
    if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(res === 'win', 'div:match', t));
    return true;
  }
  return { S, START, WEEK, idx, num, name, tier: TIER, diff, week, claimWeek, play, result, PTS, tro };
})();
