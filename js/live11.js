// Матч с живым соперником своим составом на приказах: Викенд-лига (js/wleague.js) и товарищеский с другом.
// Правила и версия те же, что в дивизионах. Каждый режим ищет соперника только внутри себя.
'use strict';
const Live11 = (() => {
  let box = null;
  const shut = () => { if (!box) return; const e = box; box = null; if (typeof Online !== 'undefined') Online.stop(); e.classList.remove('in'); setTimeout(() => e.remove(), 250); };
  const back = () => { if (!box) return false; shut(); return true; };
  // o: { game, title, host — сразу создать комнату, code — войти в комнату, more — что добавить на экран ожидания, info, note(счёт), rematch, start(op), end(r, op), quit(op) }
  const open = (o) => { if (box || Match11.isOpen) return; Orders.gate(() => go(o)); };
  async function go(o) {
    if (box || Match11.isOpen) return; const V = box = document.createElement('div'); V.className = 'dvs';
    V.innerHTML = '<div class="dvs-find"><i class="dvs-radar"></i><b>Собираем состав…</b></div>'; document.body.appendChild(V); requestAnimationFrame(() => V.classList.add('in'));
    let me; try { me = await Squad.team(); } catch (e) { toast('Нет связи, попробуй ещё раз'); return shut(); }
    if (box !== V) return; if (me.cubs) toast(`Не хватает карточек: на ${me.cubs} ${plural(me.cubs, 'месте', 'местах', 'местах')} ребята из академии`);
    if (typeof Board === 'undefined' || !Board.ready()) { toast('Играть с людьми можно в Telegram: открой игру через бота @JacksonGamesbot'); return shut(); }
    const D = Division, T = { ...D.mine(me), r: me.r }, room = o.host || o.code;
    Online.open(V, { game: o.game, title: o.title, auto: room ? '' : 'rnd', live: true, room: !!room, host: !!o.host && !o.code, join: o.code || '', more: o.more || '', back: shut, info: o.info || '', text: o.text,
      vs: (L) => { const d = L.data || {}; return Match11.valid(d) ? D.versus({ ...T, i: D.idx(), row: 0 }, { xi: d.xi, name: L.nick, i: d.i, row: 0, r: d.r | 0 }, D.duelOf(String(d.tag || '').slice(0, 12))) : ''; },
      hello: () => ({ v: D.ver(), m: o.game, form: me.form, sys: me.sys, xi: me.xi, dk: T.dk, i: D.idx(), row: 0, r: me.r, tag: D.tag() }),
      onReady: (L) => { const d = L.op.data || {}; if (d.v !== D.ver() || d.m !== o.game || !Match11.valid(d)) { L.close(); toast('У соперника другая версия игры'); return shut(); }
        const op = { form: d.form, sys: d.sys === 'classic' ? 'classic' : 'new', xi: d.xi, dk: Ord.deck(d.dk), name: L.op.nick, emo: L.op.emo }; box = null; V.remove(); game(o, T, op, L, L.seed); } });
  }
  function game(o, T, op, L, seed) {
    if (o.start) o.start(op);
    const ok = Match11.open({ me: L.host ? 0 : 1, T: L.host ? [T, op] : [op, T], seed, level: 'normal', link: L, ord: 1, title: o.title, note: o.note, leave: () => o.quit(op), end: (r) => o.end(r, op), rematch: o.rematch ? (r) => { o.end(r, op, true); game(o, T, op, r.link, r.seed); } : null });
    if (!ok) { L.close(); if (o.fail) o.fail(); }
  }
  return { open, back, shut, get isOpen() { return !!box; } };
})();

// Товарищеский: комната создаётся сразу, остаётся отправить ссылку другу. Очки не меняются, реванш сколько угодно.
const Friendly = (() => {
  const more = '<div class="fr9"><small>Друг уже позвал тебя? Введи его код</small><div><input id="on-code" maxlength="5" placeholder="КОД" autocomplete="off" autocapitalize="characters"><button class="btn" data-on="join">Войти</button></div><button class="btn ghost" data-on="pc">Сыграть с компьютером</button></div>';
  const open = (code) => Live11.open({ game: 'fr', title: 'Товарищеский', host: !code, code, more, rematch: true, text: 'Сыграем 11 на 11? Заходи в мою комнату', note: () => 'Товарищеский матч, очки дивизиона не меняются',
    end: (r, op, re) => { const w = r.score[0] > r.score[1]; CStat.add(r, { k: 'Товарищеский', n: op.name }); if (typeof Rewards !== 'undefined') safe('rewards', () => Rewards.onEnd(w, 'squad')); if (typeof Track !== 'undefined') safe('track', () => Track.end(w, 'act:squad')); Store.save(true); if (!re && typeof FCM !== 'undefined') FCM.open('match'); },
    quit: (op) => { CStat.quit({ k: 'Товарищеский', n: op.name }); if (typeof FCM !== 'undefined') FCM.open('match'); } });
  return { open };
})();
